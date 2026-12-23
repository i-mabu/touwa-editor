// 🛡️ Workspace boundary checks.
//
// 💡 Every file operation in Main funnels through here. Two levels of
// defence are applied:
//
// 💡 1. A lexical check: the candidate path is resolved against the
//    workspace root and must stay inside it.
// 💡 2. For paths that already exist, a realpath check: symlinks inside
//    the workspace must not lead outside it.

import { realpath } from "node:fs/promises";
import path from "node:path";

function isInsideOrEqual(root: string, candidate: string): boolean {
  return candidate === root || candidate.startsWith(`${root}${path.sep}`);
}

/**
 * Resolves `relativePath` against `workspaceRoot` lexically and
 * returns the absolute candidate path. Rejects absolute paths, empty
 * paths, NUL bytes and anything that escapes the root.
 */
export function assertWorkspacePath(
  workspaceRoot: string,
  relativePath: string,
): string {
  if (
    typeof relativePath !== "string" ||
    relativePath.length === 0 ||
    relativePath.includes("\0") ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error("A relative workspace path is required.");
  }
  const root = path.resolve(workspaceRoot);
  const candidate = path.resolve(root, relativePath);
  if (!isInsideOrEqual(root, candidate)) {
    throw new Error("Path is outside the workspace.");
  }
  return candidate;
}

/**
 * Like {@link assertWorkspacePath}, but for a path that must already
 * exist: the realpath of the candidate must also stay inside the
 * realpath of the workspace root, so a symlink cannot smuggle the
 * operation outside.
 */
export async function assertExistingWorkspacePath(
  workspaceRoot: string,
  relativePath: string,
): Promise<string> {
  const candidate = assertWorkspacePath(workspaceRoot, relativePath);
  const [realRoot, realCandidate] = await Promise.all([
    realpath(path.resolve(workspaceRoot)),
    realpath(candidate),
  ]);
  if (!isInsideOrEqual(realRoot, realCandidate)) {
    throw new Error("Resolved path is outside the workspace.");
  }
  return candidate;
}

/**
 * Checks the parent directory of a not-yet-existing target: the
 * parent must exist and its realpath must stay inside the workspace,
 * so creating a file through a symlinked parent cannot escape.
 */
export async function assertNewWorkspacePath(
  workspaceRoot: string,
  relativePath: string,
): Promise<string> {
  const candidate = assertWorkspacePath(workspaceRoot, relativePath);
  const root = path.resolve(workspaceRoot);
  const [realRoot, realParent] = await Promise.all([
    realpath(root),
    realpath(path.dirname(candidate)),
  ]);
  if (!isInsideOrEqual(realRoot, realParent)) {
    throw new Error("Resolved path is outside the workspace.");
  }
  return candidate;
}
