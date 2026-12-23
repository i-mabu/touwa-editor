// 🌲 Explorer pane: a lazily loaded file tree.
//
// 💡 Directories fetch their children on first expansion. A context
// menu offers New File / New Folder / Rename / Delete; the actual
// prompts, validation and IPC calls live in App.

import { useEffect, useState } from "react";
import type { FileEntry } from "./types.ts";

type ExplorerProps = {
  entries: FileEntry[];
  activePath: string | null;
  onOpenFile: (entry: FileEntry) => void;
  onListDir: (relativeDir: string) => Promise<FileEntry[]>;
  onCreateFile: (dir: string) => void;
  onCreateDir: (dir: string) => void;
  onRename: (entry: FileEntry) => void;
  onDelete: (entry: FileEntry) => void;
};

type MenuState = { x: number; y: number; entry: FileEntry | null };

function TreeNode({
  entry,
  depth,
  activePath,
  onOpenFile,
  onListDir,
  openMenu,
}: {
  entry: FileEntry;
  depth: number;
  activePath: string | null;
  onOpenFile: (entry: FileEntry) => void;
  onListDir: (relativeDir: string) => Promise<FileEntry[]>;
  openMenu: (event: React.MouseEvent, entry: FileEntry) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [children, setChildren] = useState<FileEntry[] | null>(null);

  const toggle = (): void => {
    if (entry.kind === "file") {
      onOpenFile(entry);
      return;
    }
    if (!expanded && children === null) {
      void onListDir(entry.relativePath)
        .then((loaded) => setChildren(loaded))
        .catch(() => setChildren([]));
    }
    setExpanded((current) => !current);
  };

  return (
    <div className="tree-node">
      <div
        className={
          "tree-row" + (activePath === entry.relativePath ? " active" : "")
        }
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={toggle}
        onContextMenu={(event) => openMenu(event, entry)}
      >
        <span className="tree-icon">
          {entry.kind === "directory" ? (expanded ? "▾" : "▸") : "·"}
        </span>
        <span className="tree-name">{entry.name}</span>
      </div>
      {entry.kind === "directory" && expanded && (
        <div className="tree-children">
          {children === null && <div className="tree-note">読み込み中…</div>}
          {children !== null && children.length === 0 && (
            <div
              className="tree-note"
              style={{ paddingLeft: `${22 + depth * 14}px` }}
            >
              （空）
            </div>
          )}
          {children?.map((child) => (
            <TreeNode
              key={child.relativePath}
              entry={child}
              depth={depth + 1}
              activePath={activePath}
              onOpenFile={onOpenFile}
              onListDir={onListDir}
              openMenu={openMenu}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function Explorer({
  entries,
  activePath,
  onOpenFile,
  onListDir,
  onCreateFile,
  onCreateDir,
  onRename,
  onDelete,
}: ExplorerProps) {
  const [menu, setMenu] = useState<MenuState | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (): void => setMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menu]);

  const openMenu = (event: React.MouseEvent, entry: FileEntry | null): void => {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ x: event.clientX, y: event.clientY, entry });
  };

  const menuDir = (entry: FileEntry | null): string => {
    if (entry === null) return "";
    if (entry.kind === "directory") return entry.relativePath;
    const slash = entry.relativePath.lastIndexOf("/");
    return slash === -1 ? "" : entry.relativePath.slice(0, slash);
  };

  return (
    <div className="explorer" onContextMenu={(event) => openMenu(event, null)}>
      <div className="pane-header">
        <span>EXPLORER</span>
        <span className="pane-actions">
          <button
            title="New File"
            onClick={(event) => {
              event.stopPropagation();
              onCreateFile("");
            }}
          >
            ＋🗎
          </button>
          <button
            title="New Folder"
            onClick={(event) => {
              event.stopPropagation();
              onCreateDir("");
            }}
          >
            ＋🗀
          </button>
        </span>
      </div>
      {entries.length === 0 && (
        <p className="empty-note">ファイルがありません</p>
      )}
      <div className="tree">
        {entries.map((entry) => (
          <TreeNode
            key={entry.relativePath}
            entry={entry}
            depth={0}
            activePath={activePath}
            onOpenFile={onOpenFile}
            onListDir={onListDir}
            openMenu={openMenu}
          />
        ))}
      </div>
      {menu && (
        <div
          className="context-menu"
          style={{ left: menu.x, top: menu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            onClick={() => {
              onCreateFile(menuDir(menu.entry));
              setMenu(null);
            }}
          >
            New File
          </button>
          <button
            onClick={() => {
              onCreateDir(menuDir(menu.entry));
              setMenu(null);
            }}
          >
            New Folder
          </button>
          {menu.entry && (
            <>
              <button
                onClick={() => {
                  onRename(menu.entry as FileEntry);
                  setMenu(null);
                }}
              >
                Rename
              </button>
              <button
                onClick={() => {
                  onDelete(menu.entry as FileEntry);
                  setMenu(null);
                }}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
