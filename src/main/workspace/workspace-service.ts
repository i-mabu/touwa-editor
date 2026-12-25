// 📂 Workspace file service.
//
// 💡 All reads and writes the editor performs on the user's folder go
// through this module. Paths are validated by path-security.ts before
// any filesystem access, writes are atomic (temporary file + rename)
// and conflict-aware (the caller passes the mtime it opened the file
// at; a mismatch means the file changed on disk in the meantime).

import { createHash, randomBytes } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  assertExistingWorkspacePath,
  assertNewWorkspacePath,
  assertWorkspacePath,
} from "./path-security.ts";
import {
  FILE_OPERATION_LIMITS,
  FILE_OPERATION_SKIPPED_DIRS,
} from "../../shared/file-operation-info.ts";
import { SEARCH_LIMITS } from "../../shared/search-info.ts";
import { WORKSPACE_LIMIT_LIMITS } from "../../shared/workspace-limit-info.ts";

export type FileEntry = {
  name: string;
  relativePath: string;
  kind: "file" | "directory";
  size?: number;
  mtimeMs?: number;
};

export type FileSnapshot = {
  content: string;
  mtimeMs: number;
  size: number;
  hash: string;
};

export type SearchMatch = {
  relativePath: string;
  line: number;
  column: number;
  lineText: string;
};

export type SearchOptions = {
  caseSensitive?: boolean;
  regex?: boolean;
};

export type SearchResult = {
  matches: SearchMatch[];
  truncated: boolean;
  filesSearched: number;
};

export type ReplaceResult = {
  filesChanged: number;
  totalReplacements: number;
  skipped: string[];
};

/** 💡 Files larger than this are refused, on read, stat and write. */
export const MAX_FILE_SIZE = FILE_OPERATION_LIMITS.readFileBytes;

const MAX_LIST_ENTRIES = WORKSPACE_LIMIT_LIMITS.listEntries;
const MAX_SEARCH_FILES = SEARCH_LIMITS.filesScanned;
const MAX_SEARCH_MATCHES = SEARCH_LIMITS.matchesCollected;
const MAX_SEARCH_FILE_BYTES = SEARCH_LIMITS.fileBytes;
const MAX_WALK_DEPTH = FILE_OPERATION_LIMITS.walkDepth;

/** 💡 Directories the file walk never descends into. */
// 💡 除外フォルダーは大小を畳んで比べる（Node_Modules 等も除外）。
const SKIPPED_DIRS = new Set(
  FILE_OPERATION_SKIPPED_DIRS.map((name) => name.toLowerCase()),
);

function toPosix(relativePath: string): string {
  return relativePath.split(path.sep).join("/");
}

function isHiddenName(name: string): boolean {
  return name.startsWith(".");
}

function hashContent(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function snapshotOf(content: string, mtimeMs: number): FileSnapshot {
  return {
    content,
    mtimeMs,
    size: Buffer.byteLength(content, "utf8"),
    hash: hashContent(content),
  };
}

/**
 * Paths that must never be created, renamed or deleted through the
 * editor: the workspace root itself is handled by the callers, here
 * the `.git` internals are protected.
 */
function refuseProtectedPath(relativePath: string): void {
  const segments = relativePath.split(/[\\/]+/).filter((s) => s.length > 0);
  // 💡 大小を区別しないファイルシステムでは `.GIT` も同じ実体になる。
  if (segments[0]?.toLowerCase() === ".git") {
    throw new Error("Protected paths cannot be changed.");
  }
}

/**
 * 💡 テキストファイルを復号する。UTF-16（BOM付き）は読み取り、
 * 💡 UTF-8として不正なバイト列（Shift_JIS等）は置換文字で開いて
 * 💡 保存時に壊す前に、明示エラーで拒否する。
 */
export function decodeWorkspaceText(buffer: Buffer): string {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(buffer.subarray(2));
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(buffer.subarray(2));
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new Error(
      "このファイルはUTF-8として読めません。文字コードを変換してから開いてください。",
    );
  }
}

// 📋 Listing

async function listOneDirectory(
  root: string,
  absoluteDir: string,
  relativeDir: string,
): Promise<FileEntry[]> {
  const names = await readdir(absoluteDir);
  const entries: FileEntry[] = [];
  await Promise.all(
    names.map(async (name) => {
      if (isHiddenName(name)) return;
      const absolute = path.join(absoluteDir, name);
      let info;
      try {
        // 💡 stat (not lstat): a symlink is listed with the kind of its
        // target. Opening it is still guarded by the realpath check.
        info = await stat(absolute);
      } catch {
        return; // Broken symlink or a race with a delete: skip it.
      }
      const kind = info.isDirectory() ? "directory" : "file";
      entries.push({
        name,
        relativePath: toPosix(
          relativeDir === "" ? name : path.join(relativeDir, name),
        ),
        kind,
        ...(kind === "file" ? { size: info.size, mtimeMs: info.mtimeMs } : {}),
      });
    }),
  );
  entries.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return entries.slice(0, MAX_LIST_ENTRIES);
}

/** 💡 Lists one directory level of the workspace ("" is the root). */
export async function listDirectory(
  root: string,
  relativeDir: string,
): Promise<FileEntry[]> {
  if (relativeDir === "") {
    return listOneDirectory(root, path.resolve(root), "");
  }
  const absolute = await assertExistingWorkspacePath(root, relativeDir);
  return listOneDirectory(root, absolute, relativeDir);
}

/** 💡 Lists the workspace root level. */
export async function listWorkspace(root: string): Promise<FileEntry[]> {
  return listDirectory(root, "");
}

/**
 * Walks the workspace and collects the relative paths of all files,
 * honouring the skip rules shared by listing, search and Quick Open.
 */
async function walkFiles(
  root: string,
  limit: number,
): Promise<{ files: string[]; truncated: boolean }> {
  const files: string[] = [];
  let truncated = false;
  async function visit(
    absoluteDir: string,
    relativeDir: string,
    depth: number,
  ) {
    if (depth > MAX_WALK_DEPTH) return;
    let names: string[];
    try {
      names = await readdir(absoluteDir);
    } catch {
      return;
    }
    names.sort((a, b) => a.localeCompare(b));
    for (const name of names) {
      if (isHiddenName(name)) continue;
      const absolute = path.join(absoluteDir, name);
      let info;
      try {
        info = await stat(absolute);
      } catch {
        continue;
      }
      const relative = relativeDir === "" ? name : `${relativeDir}/${name}`;
      if (info.isDirectory()) {
        if (!SKIPPED_DIRS.has(name.toLowerCase())) {
          await visit(absolute, relative, depth + 1);
        }
      } else if (info.isFile()) {
        if (files.length >= limit) {
          truncated = true;
          return;
        }
        files.push(relative);
      }
    }
  }
  await visit(path.resolve(root), "", 0);
  return { files, truncated };
}

/** 🎨 Lists every file in the workspace (used by Quick Open). */
export async function listWorkspaceFiles(root: string): Promise<string[]> {
  const { files } = await walkFiles(root, MAX_SEARCH_FILES);
  return files;
}

/**
 * 💡 ワークスペース内のファイル一覧と、上限で切れたかどうかを返す。
 * 💡 除外規則（隠しファイル・依存フォルダー等）は一覧・検索と共通。
 */
export async function listWorkspaceFilesWithTruncation(
  root: string,
): Promise<{ files: string[]; truncated: boolean }> {
  return walkFiles(root, MAX_SEARCH_FILES);
}

// 📖 Reading and writing

export async function readWorkspaceFile(
  root: string,
  relativePath: string,
): Promise<FileSnapshot> {
  const absolute = await assertExistingWorkspacePath(root, relativePath);
  const info = await stat(absolute);
  if (!info.isFile()) throw new Error("Path is not a file.");
  if (info.size > MAX_FILE_SIZE) {
    throw new Error("File is too large to open.");
  }
  const content = decodeWorkspaceText(await readFile(absolute));
  return snapshotOf(content, info.mtimeMs);
}

/**
 * Stats a file and returns its snapshot. The content is read so the
 * hash covers exactly what the editor would open; the size limit is
 * applied first so a huge file is refused instead of read fully.
 */
export async function statWorkspaceFile(
  root: string,
  relativePath: string,
): Promise<FileSnapshot> {
  return readWorkspaceFile(root, relativePath);
}

async function writeAtomic(
  absolutePath: string,
  content: string,
): Promise<void> {
  const dir = path.dirname(absolutePath);
  const base = path.basename(absolutePath);
  const suffix = randomBytes(6).toString("hex");
  const temp = path.join(dir, `.${base}.touwa-tmp-${process.pid}-${suffix}`);
  await writeFile(temp, content, "utf8");
  try {
    await rename(temp, absolutePath);
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined);
    throw error;
  }
}

/**
 * Writes a file atomically. When `expectedMtimeMs` is given, the
 * write is refused if the file on disk no longer matches it (the
 * file changed since it was opened). The size limit is measured in
 * UTF-8 bytes, not characters.
 */
export async function writeWorkspaceFile(
  root: string,
  relativePath: string,
  content: string,
  expectedMtimeMs?: number,
): Promise<FileSnapshot> {
  if (
    typeof content !== "string" ||
    Buffer.byteLength(content, "utf8") > FILE_OPERATION_LIMITS.writeBytes
  ) {
    throw new Error("Invalid file content: file is too large.");
  }
  const lexical = assertWorkspacePath(root, relativePath);
  let absolute = lexical;
  let currentMtime: number | null = null;
  try {
    absolute = await assertExistingWorkspacePath(root, relativePath);
    currentMtime = (await stat(absolute)).mtimeMs;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    // 💡 New file: the parent directory must resolve inside the root.
    absolute = await assertNewWorkspacePath(root, relativePath);
  }
  if (expectedMtimeMs !== undefined) {
    if (currentMtime === null || currentMtime !== expectedMtimeMs) {
      throw new Error(
        "File changed on disk since it was opened. Reload before saving.",
      );
    }
  }
  await writeAtomic(absolute, content);
  const info = await stat(absolute);
  return snapshotOf(content, info.mtimeMs);
}

// 🔍 Search and replace

function buildMatcher(
  query: string,
  options: SearchOptions,
): { regex: RegExp | null; needle: string } {
  if (
    typeof query !== "string" ||
    query.length < 1 ||
    query.length > SEARCH_LIMITS.queryChars
  ) {
    throw new Error(
      `Search query must be 1 to ${SEARCH_LIMITS.queryChars} characters.`,
    );
  }
  if (options.regex) {
    return {
      regex: new RegExp(query, options.caseSensitive ? "g" : "gi"),
      needle: query,
    };
  }
  return { regex: null, needle: query };
}

function findLineMatches(
  lineText: string,
  matcher: { regex: RegExp | null; needle: string },
  caseSensitive: boolean,
): number[] {
  const columns: number[] = [];
  if (matcher.regex) {
    matcher.regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = matcher.regex.exec(lineText)) !== null) {
      columns.push(match.index + 1);
      if (match[0].length === 0) matcher.regex.lastIndex += 1;
    }
    return columns;
  }
  const haystack = caseSensitive ? lineText : lineText.toLowerCase();
  const needle = caseSensitive ? matcher.needle : matcher.needle.toLowerCase();
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    columns.push(index + 1);
    index = haystack.indexOf(needle, index + Math.max(needle.length, 1));
  }
  return columns;
}

export async function searchWorkspace(
  root: string,
  query: string,
  options: SearchOptions = {},
): Promise<SearchResult> {
  const matcher = buildMatcher(query, options);
  const caseSensitive = options.caseSensitive === true;
  const { files } = await walkFiles(root, MAX_SEARCH_FILES);
  const matches: SearchMatch[] = [];
  let filesSearched = 0;
  let truncated = false;
  for (const relativePath of files) {
    if (matches.length >= MAX_SEARCH_MATCHES) {
      truncated = true;
      break;
    }
    let content: string;
    try {
      const absolute = await assertExistingWorkspacePath(root, relativePath);
      const info = await stat(absolute);
      if (info.size > MAX_SEARCH_FILE_BYTES) continue;
      content = decodeWorkspaceText(await readFile(absolute));
    } catch {
      continue;
    }
    if (content.includes("\0")) continue; // Binary file: not searchable.
    filesSearched += 1;
    // 💡 CRLFファイルでも行末に `\r` を残さない。
    const lines = content
      .split("\n")
      .map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
    for (let i = 0; i < lines.length; i += 1) {
      for (const column of findLineMatches(lines[i], matcher, caseSensitive)) {
        if (matches.length >= MAX_SEARCH_MATCHES) {
          truncated = true;
          break;
        }
        matches.push({
          relativePath,
          line: i + 1,
          column,
          lineText: lines[i],
        });
      }
      if (truncated) break;
    }
  }
  return { matches, truncated, filesSearched };
}

function replaceAll(
  content: string,
  matcher: { regex: RegExp | null; needle: string },
  replacement: string,
  caseSensitive: boolean,
): { text: string; count: number } {
  if (matcher.regex) {
    matcher.regex.lastIndex = 0;
    const found = content.match(matcher.regex);
    if (!found) return { text: content, count: 0 };
    matcher.regex.lastIndex = 0;
    // 💡 Regex mode keeps substitution semantics ($1 etc.).
    return {
      text: content.replace(matcher.regex, replacement),
      count: found.length,
    };
  }
  // 💡 Plain-text mode is always literal: $ patterns in the replacement
  // are never interpreted, in either case mode.
  const haystack = caseSensitive ? content : content.toLowerCase();
  const needle = caseSensitive ? matcher.needle : matcher.needle.toLowerCase();
  let count = 0;
  let result = "";
  let cursor = 0;
  let index = haystack.indexOf(needle, cursor);
  while (index !== -1) {
    result += content.slice(cursor, index) + replacement;
    count += 1;
    cursor = index + needle.length;
    index = haystack.indexOf(needle, cursor);
  }
  if (count === 0) return { text: content, count: 0 };
  return { text: result + content.slice(cursor), count };
}

/**
 * Replaces across the whole workspace. The target files are found by
 * walking the workspace directly — never from the (capped) search
 * results — so files past the search cap are still replaced. Files
 * that change between the scan and the write are reported as
 * skipped instead of being overwritten.
 */
export async function replaceInWorkspace(
  root: string,
  query: string,
  replacement: string,
  options: SearchOptions = {},
): Promise<ReplaceResult> {
  if (typeof replacement !== "string") {
    throw new Error("Invalid replacement.");
  }
  const matcher = buildMatcher(query, options);
  const caseSensitive = options.caseSensitive === true;
  const { files } = await walkFiles(root, MAX_SEARCH_FILES);
  let filesChanged = 0;
  let totalReplacements = 0;
  const skipped: string[] = [];
  for (const relativePath of files) {
    let before: FileSnapshot;
    try {
      const absolute = await assertExistingWorkspacePath(root, relativePath);
      const info = await stat(absolute);
      if (info.size > MAX_SEARCH_FILE_BYTES) continue;
      const content = decodeWorkspaceText(await readFile(absolute));
      if (content.includes("\0")) continue;
      before = snapshotOf(content, info.mtimeMs);
    } catch {
      continue;
    }
    const { text, count } = replaceAll(
      before.content,
      matcher,
      replacement,
      caseSensitive,
    );
    if (count === 0) continue;
    try {
      await writeWorkspaceFile(root, relativePath, text, before.mtimeMs);
      filesChanged += 1;
      totalReplacements += count;
    } catch {
      skipped.push(relativePath);
    }
  }
  return { filesChanged, totalReplacements, skipped };
}

// 🛠️ Create, rename, delete

export async function createWorkspaceEntry(
  root: string,
  relativePath: string,
  kind: "file" | "directory",
): Promise<FileEntry> {
  refuseProtectedPath(relativePath);
  const absolute = await assertNewWorkspacePath(root, relativePath);
  if (kind === "directory") {
    await mkdir(absolute);
  } else {
    try {
      await writeFile(absolute, "", { flag: "wx" });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") {
        throw new Error("Entry already exists.");
      }
      throw error;
    }
  }
  return {
    name: path.basename(absolute),
    relativePath: toPosix(path.relative(path.resolve(root), absolute)),
    kind,
  };
}

export async function renameWorkspaceEntry(
  root: string,
  relativePath: string,
  newRelativePath: string,
): Promise<FileEntry> {
  if (relativePath === "" || relativePath === ".") {
    throw new Error("The workspace root cannot be changed.");
  }
  refuseProtectedPath(relativePath);
  refuseProtectedPath(newRelativePath);
  const from = await assertExistingWorkspacePath(root, relativePath);
  const to = await assertNewWorkspacePath(root, newRelativePath);
  const info = await stat(from);
  try {
    await stat(to);
    // 💡 大小文字だけの変更は、同じ実体を指す場合に限り許可する。
    const [realFrom, realTo] = await Promise.all([
      realpath(from),
      realpath(to),
    ]);
    if (realFrom !== realTo || from === to) {
      throw new Error("Entry already exists.");
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  await rename(from, to);
  return {
    name: path.basename(to),
    relativePath: toPosix(path.relative(path.resolve(root), to)),
    kind: info.isDirectory() ? "directory" : "file",
  };
}

export async function deleteWorkspaceEntry(
  root: string,
  relativePath: string,
): Promise<void> {
  if (relativePath === "" || relativePath === ".") {
    throw new Error("The workspace root cannot be deleted.");
  }
  refuseProtectedPath(relativePath);
  const absolute = await assertExistingWorkspacePath(root, relativePath);
  await rm(absolute, { recursive: true, force: false });
}
