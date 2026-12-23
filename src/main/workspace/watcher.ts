// 👁️ Workspace file watcher.
//
// 💡 Reports external changes to files inside the workspace so open
// tabs can be flagged. On Windows and macOS fs.watch is recursive;
// on Linux it is not, so the root and its immediate subdirectories
// are watched individually (deeper changes are still caught by the
// renderer's periodic stat polling).

import { watch, type FSWatcher } from "node:fs";
import { readdirSync } from "node:fs";
import path from "node:path";

export type WorkspaceChange = { relativePath: string };

const DEBOUNCE_MS = 250;

function isWatchedRelative(relativePath: string): boolean {
  const segments = relativePath.split("/");
  for (const segment of segments) {
    if (segment.startsWith(".")) return false;
    if (segment.includes(".touwa-tmp-")) return false;
    if (segment === "node_modules" || segment === ".git") return false;
  }
  return true;
}

export function createWorkspaceWatcher(
  root: string,
  onChange: (change: WorkspaceChange) => void,
): { close: () => void } {
  const watchers: FSWatcher[] = [];
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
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
      }, DEBOUNCE_MS),
    );
  }

  function addWatch(absoluteDir: string, relativeDir: string): void {
    try {
      const watcher = watch(absoluteDir, (_event, filename) => {
        if (filename === null) return;
        const name = filename.toString();
        const relative = relativeDir === "" ? name : `${relativeDir}/${name}`;
        report(relative.split(path.sep).join("/"));
      });
      watcher.on("error", () => undefined);
      watchers.push(watcher);
    } catch {
      // 💡 A directory that disappears mid-setup is not fatal.
    }
  }

  const recursive =
    process.platform === "win32" || process.platform === "darwin";
  if (recursive) {
    try {
      const watcher = watch(root, { recursive: true }, (_event, filename) => {
        if (filename === null) return;
        report(filename.toString().split(path.sep).join("/"));
      });
      watcher.on("error", () => undefined);
      watchers.push(watcher);
    } catch {
      addWatch(root, "");
    }
  } else {
    addWatch(root, "");
    try {
      for (const entry of readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith(".")) continue;
        if (entry.name === "node_modules") continue;
        addWatch(path.join(root, entry.name), entry.name);
      }
    } catch {
      // 💡 Root listing failed; the root watch alone still reports.
    }
  }

  return {
    close(): void {
      closed = true;
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      for (const watcher of watchers) {
        try {
          watcher.close();
        } catch {
          // 💡 Already closed.
        }
      }
    },
  };
}
