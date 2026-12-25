// 👁️ Workspace file watcher.
//
// 💡 Reports external changes to files inside the workspace so open
// tabs can be flagged. On Windows and macOS fs.watch is recursive;
// on Linux it is not, so every directory is watched individually,
// walking the tree at startup and following directories as they are
// created, renamed or removed. The walk is capped (depth and count)
// and never descends into heavy or hidden directories or through
// symlinks, so node_modules-sized trees cannot exhaust file
// descriptors; anything beyond the caps is still caught by the
// renderer's periodic stat polling.

import { watch, type FSWatcher } from "node:fs";
import { lstatSync, readdirSync } from "node:fs";
import path from "node:path";
import { FILE_WATCHER_LIMIT_LIMITS } from "../../shared/file-watcher-limit-info.ts";

export type WorkspaceChange = { relativePath: string };

export type WorkspaceWatcherOptions = {
  /** 💡 Force the per-directory walk even where recursive watch exists. */
  manualRecursive?: boolean;
  maxWatchedDirs?: number;
  maxDepth?: number;
  debounceMs?: number;
};

const DEBOUNCE_MS = FILE_WATCHER_LIMIT_LIMITS.debounceMs;
/** 💡 Same depth limit as the workspace file walk. */
export const MAX_WATCH_DEPTH = FILE_WATCHER_LIMIT_LIMITS.watchDepth;
/** 💡 Hard cap on per-directory watchers on non-recursive platforms. */
export const MAX_WATCHED_DIRS = FILE_WATCHER_LIMIT_LIMITS.watchedDirs;

/** 💡 Directories the watcher never descends into. */
const SKIPPED_DIRS = new Set([
  ".git",
  "node_modules",
  "out",
  "dist",
  "release",
  ".touwa",
]);

function isSkippedName(name: string): boolean {
  return name.startsWith(".") || SKIPPED_DIRS.has(name);
}

function isWatchedRelative(relativePath: string): boolean {
  const segments = relativePath.split("/");
  for (const segment of segments) {
    if (isSkippedName(segment)) return false;
    if (segment.includes(".touwa-tmp-")) return false;
  }
  return true;
}

export function createWorkspaceWatcher(
  root: string,
  onChange: (change: WorkspaceChange) => void,
  options: WorkspaceWatcherOptions = {},
): { close: () => void } {
  const debounceMs = options.debounceMs ?? DEBOUNCE_MS;
  const maxDepth = options.maxDepth ?? MAX_WATCH_DEPTH;
  const maxWatchedDirs = options.maxWatchedDirs ?? MAX_WATCHED_DIRS;
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  // 💡 Per-directory watchers keyed by posix relative dir ("" = root).
  const dirWatchers = new Map<string, FSWatcher>();
  let closed = false;

  function report(relativePath: string): void {
    if (closed || relativePath === "" || !isWatchedRelative(relativePath)) {
      return;
    }
    const pending = timers.get(relativePath);
    if (pending) clearTimeout(pending);
    timers.set(
      relativePath,
      setTimeout(() => {
        timers.delete(relativePath);
        if (!closed) onChange({ relativePath });
      }, debounceMs),
    );
  }

  function closeWatcher(relativeDir: string): void {
    const watcher = dirWatchers.get(relativeDir);
    if (!watcher) return;
    dirWatchers.delete(relativeDir);
    try {
      watcher.close();
    } catch {
      // 💡 Already closed.
    }
  }

  // 💡 Drop the watcher for a removed directory and everything below it.
  function removeWatchTree(relativeDir: string): void {
    for (const key of [...dirWatchers.keys()]) {
      if (key === relativeDir || key.startsWith(`${relativeDir}/`)) {
        closeWatcher(key);
      }
    }
  }

  function depthOf(relativeDir: string): number {
    return relativeDir === "" ? 0 : relativeDir.split("/").length;
  }

  function addWatch(absoluteDir: string, relativeDir: string): boolean {
    if (closed || dirWatchers.has(relativeDir)) return false;
    if (dirWatchers.size >= maxWatchedDirs) return false;
    try {
      const watcher = watch(absoluteDir, (_event, filename) => {
        if (filename === null) return;
        const name = filename.toString();
        const relative = relativeDir === "" ? name : `${relativeDir}/${name}`;
        const posix = relative.split(path.sep).join("/");
        report(posix);
        syncChild(path.join(absoluteDir, name), posix);
      });
      watcher.on("error", () => closeWatcher(relativeDir));
      dirWatchers.set(relativeDir, watcher);
      return true;
    } catch {
      // 💡 A directory that disappears mid-setup is not fatal.
      return false;
    }
  }

  // 💡 Watch a directory and, recursively, the directories below it.
  // With reportExisting, files already inside (a directory that was
  // created or moved in with content) are reported as changes.
  function addWatchTree(
    absoluteDir: string,
    relativeDir: string,
    reportExisting: boolean,
  ): void {
    if (depthOf(relativeDir) > maxDepth) return;
    if (!addWatch(absoluteDir, relativeDir)) return;
    let entries;
    try {
      entries = readdirSync(absoluteDir, { withFileTypes: true });
    } catch {
      return; // 💡 Vanished or unreadable; the parent watch still reports.
    }
    for (const entry of entries) {
      if (isSkippedName(entry.name)) continue;
      const relative =
        relativeDir === "" ? entry.name : `${relativeDir}/${entry.name}`;
      // 💡 Dirent.isDirectory() is false for symlinks, so a linked
      // directory is never followed outside the workspace.
      if (entry.isDirectory()) {
        addWatchTree(path.join(absoluteDir, entry.name), relative, reportExisting);
      } else if (reportExisting && entry.isFile()) {
        report(relative);
      }
    }
  }

  // 💡 Follow directory creation/removal seen by a parent watcher.
  function syncChild(absolutePath: string, relativePath: string): void {
    if (closed || !isWatchedRelative(relativePath)) return;
    let info;
    try {
      info = lstatSync(absolutePath);
    } catch {
      removeWatchTree(relativePath);
      return;
    }
    if (info.isDirectory()) {
      if (!dirWatchers.has(relativePath)) {
        addWatchTree(absolutePath, relativePath, true);
      }
    } else {
      // 💡 Replaced by a file or symlink: stop watching the old tree.
      removeWatchTree(relativePath);
    }
  }

  const recursive =
    !options.manualRecursive &&
    (process.platform === "win32" || process.platform === "darwin");
  if (recursive) {
    try {
      const watcher = watch(root, { recursive: true }, (_event, filename) => {
        if (filename === null) return;
        report(filename.toString().split(path.sep).join("/"));
      });
      watcher.on("error", () => closeWatcher(""));
      dirWatchers.set("", watcher);
    } catch {
      addWatchTree(root, "", false);
    }
  } else {
    addWatchTree(root, "", false);
  }

  return {
    close(): void {
      closed = true;
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      for (const key of [...dirWatchers.keys()]) closeWatcher(key);
    },
  };
}
