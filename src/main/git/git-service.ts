// 🌿 Git service.
//
// 💡 Reads status and history and performs the mutations the Source
// Control panel offers (stage, unstage, discard, commit) plus
// fetch / pull (fast-forward only) / push. Everything runs through
// the shared process runner with credential prompting disabled, so
// authentication always comes from the user's own Git setup. Paths
// handed to mutations are re-validated against the workspace
// boundary in Main and always passed after `--`.

import { GIT_OPERATION_LIMIT_LIMITS } from "../../shared/git-operation-limit-info.ts";
import { runProcess } from "../process/process-runner.ts";
import { assertWorkspacePath } from "../workspace/path-security.ts";

export type GitStatusEntry = {
  relativePath: string;
  originalPath?: string;
  indexStatus: string;
  worktreeStatus: string;
  kind: "tracked" | "renamed" | "unmerged" | "untracked" | "ignored";
};

export type GitStatus = {
  isRepository: boolean;
  branch: string | null;
  upstream: string | null;
  ahead: number;
  behind: number;
  entries: GitStatusEntry[];
  truncated: boolean;
};

export type GitCommit = {
  hash: string;
  shortHash: string;
  subject: string;
  authorName: string;
  authorTime: number;
};

const GIT_BASE_ARGS = ["--no-optional-locks", "-c", "core.quotepath=false"];
const DEFAULT_LOG_LIMIT = GIT_OPERATION_LIMIT_LIMITS.logDefault;
const MAX_LOG_LIMIT = GIT_OPERATION_LIMIT_LIMITS.logMax;
const MAX_MUTATION_PATHS = GIT_OPERATION_LIMIT_LIMITS.mutationPaths;
const MAX_STATUS_ENTRIES = GIT_OPERATION_LIMIT_LIMITS.statusEntries;
const SYNC_TIMEOUT_MS = GIT_OPERATION_LIMIT_LIMITS.syncTimeoutMs;
const MAX_COMMIT_MESSAGE_CHARS =
  GIT_OPERATION_LIMIT_LIMITS.commitMessageChars;

async function runGit(
  root: string,
  args: string[],
  timeoutMs?: number,
): Promise<{ exitCode: number | null; stdout: string; stderr: string }> {
  return runProcess({
    command: "git",
    args: [...GIT_BASE_ARGS, ...args],
    cwd: root,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
  });
}

function emptyStatus(): GitStatus {
  return {
    isRepository: false,
    branch: null,
    upstream: null,
    ahead: 0,
    behind: 0,
    entries: [],
    truncated: false,
  };
}

/** 💡 Parses `git status --porcelain=v2 --branch` output. */
export function parseGitStatusPorcelainV2(output: string): GitStatus {
  const status = emptyStatus();
  for (const line of output.split("\n")) {
    if (line === "") continue;
    if (line.startsWith("# branch.head ")) {
      const head = line.slice("# branch.head ".length).trim();
      status.branch = head.startsWith("(") ? null : head;
      status.isRepository = true;
      continue;
    }
    if (line.startsWith("# branch.upstream ")) {
      status.upstream = line.slice("# branch.upstream ".length).trim();
      continue;
    }
    if (line.startsWith("# branch.ab ")) {
      const match = /\+(\d+) -(\d+)/.exec(line);
      if (match) {
        status.ahead = Number(match[1]);
        status.behind = Number(match[2]);
      }
      continue;
    }
    if (line.startsWith("# ")) {
      status.isRepository = true;
      continue;
    }
    const marker = line[0];
    if (marker === "?" || marker === "!") {
      status.isRepository = true;
      status.entries.push({
        relativePath: line.slice(2),
        indexStatus: marker,
        worktreeStatus: marker,
        kind: marker === "?" ? "untracked" : "ignored",
      });
      continue;
    }
    if (marker === "1" || marker === "2" || marker === "u") {
      const parts = line.split(" ");
      const xy = parts[1] ?? "..";
      status.isRepository = true;
      if (marker === "1") {
        status.entries.push({
          relativePath: parts.slice(8).join(" "),
          indexStatus: xy[0] ?? ".",
          worktreeStatus: xy[1] ?? ".",
          kind: "tracked",
        });
      } else if (marker === "2") {
        const rest = parts.slice(9).join(" ");
        const [renamedPath, originalPath] = rest.split("\t");
        status.entries.push({
          relativePath: renamedPath,
          ...(originalPath !== undefined ? { originalPath } : {}),
          indexStatus: xy[0] ?? ".",
          worktreeStatus: xy[1] ?? ".",
          kind: "renamed",
        });
      } else {
        status.entries.push({
          relativePath: parts.slice(10).join(" "),
          indexStatus: xy[0] ?? ".",
          worktreeStatus: xy[1] ?? ".",
          kind: "unmerged",
        });
      }
    }
  }
  if (status.entries.length > MAX_STATUS_ENTRIES) {
    status.entries = status.entries.slice(0, MAX_STATUS_ENTRIES);
    status.truncated = true;
  }
  return status;
}

/** 💡 Parses the unit-separated `git log` format used by getGitLog. */
export function parseGitLog(output: string): GitCommit[] {
  const commits: GitCommit[] = [];
  for (const line of output.split("\n")) {
    if (line === "") continue;
    const [hash, shortHash, subject, authorName, authorTime] =
      line.split("\u001f");
    if (hash === undefined || shortHash === undefined) continue;
    commits.push({
      hash,
      shortHash,
      subject: subject ?? "",
      authorName: authorName ?? "",
      authorTime: Number(authorTime ?? 0) || 0,
    });
  }
  return commits;
}

export async function getGitStatus(root: string): Promise<GitStatus> {
  let result;
  try {
    result = await runGit(root, [
      "status",
      "--porcelain=v2",
      "--branch",
      "--ignored=matching",
      "--untracked-files=normal",
    ]);
  } catch {
    return emptyStatus();
  }
  if (result.exitCode !== 0) return emptyStatus();
  return parseGitStatusPorcelainV2(result.stdout);
}

export async function getGitLog(
  root: string,
  limit: number = DEFAULT_LOG_LIMIT,
): Promise<GitCommit[]> {
  const clamped = Math.max(
    1,
    Math.min(MAX_LOG_LIMIT, Math.floor(limit) || DEFAULT_LOG_LIMIT),
  );
  let result;
  try {
    result = await runGit(root, [
      "log",
      `-n${clamped}`,
      "--format=%H%x1f%h%x1f%s%x1f%an%x1f%at",
    ]);
  } catch {
    return [];
  }
  if (result.exitCode !== 0) return [];
  return parseGitLog(result.stdout);
}

function validateMutationPaths(root: string, paths: string[]): string[] {
  if (!Array.isArray(paths) || paths.length === 0) {
    throw new Error("No paths were given.");
  }
  if (paths.length > MAX_MUTATION_PATHS) {
    throw new Error("Too many paths.");
  }
  for (const relativePath of paths) {
    if (typeof relativePath !== "string") {
      throw new Error("Invalid path list.");
    }
    // 💡 Lexical boundary re-validation; the return value (an absolute
    // path) is deliberately not used — git receives the relative
    // paths after `--`.
    assertWorkspacePath(root, relativePath);
  }
  return paths;
}

async function mutate(
  root: string,
  args: string[],
  failureLabel: string,
): Promise<GitStatus> {
  const result = await runGit(root, args);
  if (result.exitCode !== 0) {
    throw new Error(
      `${failureLabel}: ${(result.stderr || result.stdout).trim()}`,
    );
  }
  return getGitStatus(root);
}

export async function stageFiles(
  root: string,
  paths: string[],
): Promise<GitStatus> {
  const valid = validateMutationPaths(root, paths);
  return mutate(root, ["add", "--", ...valid], "git add failed");
}

export async function unstageFiles(
  root: string,
  paths: string[],
): Promise<GitStatus> {
  const valid = validateMutationPaths(root, paths);
  const head = await runGit(root, ["rev-parse", "--verify", "HEAD"]);
  if (head.exitCode === 0) {
    return mutate(
      root,
      ["restore", "--staged", "--", ...valid],
      "git unstage failed",
    );
  }
  // 💡 No commits yet: there is no HEAD to restore from, so the index
  // entries are removed instead, which returns the files to
  // untracked.
  return mutate(
    root,
    ["rm", "--cached", "-r", "--", ...valid],
    "git unstage failed",
  );
}

export async function discardChanges(
  root: string,
  paths: string[],
): Promise<GitStatus> {
  const valid = validateMutationPaths(root, paths);
  return mutate(
    root,
    ["restore", "--worktree", "--", ...valid],
    "git restore failed",
  );
}

export async function commitChanges(
  root: string,
  message: string,
): Promise<GitStatus> {
  if (typeof message !== "string" || message.trim().length === 0) {
    throw new Error("A commit message is required.");
  }
  if (message.length > MAX_COMMIT_MESSAGE_CHARS) {
    throw new Error("Commit message is too long.");
  }
  return mutate(root, ["commit", "-m", message], "git commit failed");
}

export async function fetchRemote(root: string): Promise<GitStatus> {
  const result = await runGit(root, ["fetch", "--prune"], SYNC_TIMEOUT_MS);
  if (result.exitCode !== 0) {
    throw new Error(`git fetch failed: ${result.stderr.trim()}`);
  }
  return getGitStatus(root);
}

export async function pullChanges(root: string): Promise<GitStatus> {
  const result = await runGit(root, ["pull", "--ff-only"], SYNC_TIMEOUT_MS);
  if (result.exitCode !== 0) {
    throw new Error(
      `git pull failed: ${(result.stderr || result.stdout).trim()}`,
    );
  }
  return getGitStatus(root);
}

export async function pushChanges(root: string): Promise<GitStatus> {
  const status = await getGitStatus(root);
  let args: string[];
  if (status.upstream) {
    args = ["push"];
  } else if (status.branch) {
    args = ["push", "-u", "origin", status.branch];
  } else {
    throw new Error("git push failed: no current branch.");
  }
  const result = await runGit(root, args, SYNC_TIMEOUT_MS);
  if (result.exitCode !== 0) {
    throw new Error(
      `git push failed: ${(result.stderr || result.stdout).trim()}`,
    );
  }
  return getGitStatus(root);
}
