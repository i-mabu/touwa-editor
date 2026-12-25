// 🌲 Explorer pane: a lazily loaded file tree.
//
// 💡 Directories fetch their children on first expansion. A context
// menu offers New File / New Folder / Rename / Delete; the actual
// prompts, validation and IPC calls live in App.

import { useEffect, useState } from "react";
import {
  languageForPath,
  type ExtensionFileIcon,
  type ExtensionIconTheme,
  type FileEntry,
} from "./types.ts";
import { FileIcon, Icon } from "./icons.tsx";

type ExplorerProps = {
  entries: FileEntry[];
  iconTheme?: ExtensionIconTheme | null;
  activePath: string | null;
  onOpenFile: (entry: FileEntry) => void;
  onListDir: (relativeDir: string) => Promise<FileEntry[]>;
  onCreateFile: (dir: string) => void;
  onCreateDir: (dir: string) => void;
  onRename: (entry: FileEntry) => void;
  onDelete: (entry: FileEntry) => void;
};

type MenuState = { x: number; y: number; entry: FileEntry | null };

/** 💡 選択中のアイコンテーマから、ファイル・フォルダーに合うアイコンを選ぶ。 */
function iconForEntry(
  theme: ExtensionIconTheme | null | undefined,
  entry: FileEntry,
): ExtensionFileIcon | null {
  if (!theme) return null;
  const name = entry.name.toLowerCase();
  if (entry.kind === "directory") {
    return (
      theme.icons.find(
        (icon) =>
          icon.folder &&
          icon.fileNames.some((fileName) => fileName.toLowerCase() === name),
      ) ??
      theme.icons.find((icon) => icon.defaultFolder) ??
      null
    );
  }
  const byFileName = theme.icons.find(
    (icon) =>
      !icon.folder &&
      icon.fileNames.some((fileName) => fileName.toLowerCase() === name),
  );
  if (byFileName) return byFileName;
  const byExtension = theme.icons
    .filter((icon) => !icon.folder)
    .flatMap((icon) =>
      icon.extensions.map((extension) => ({ icon, extension })),
    )
    .filter(({ extension }) => name.endsWith(`.${extension}`))
    .sort((a, b) => b.extension.length - a.extension.length)[0]?.icon;
  if (byExtension) return byExtension;
  const language = languageForPath(entry.relativePath);
  return (
    theme.icons.find(
      (icon) => !icon.folder && icon.languages.includes(language),
    ) ??
    theme.icons.find((icon) => icon.defaultFile) ??
    null
  );
}

function TreeNode({
  entry,
  depth,
  activePath,
  iconTheme,
  onOpenFile,
  onListDir,
  openMenu,
}: {
  entry: FileEntry;
  depth: number;
  activePath: string | null;
  iconTheme?: ExtensionIconTheme | null;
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
        <span
          className={
            "tree-icon" + (entry.kind === "directory" && expanded ? " open" : "")
          }
        >
          {entry.kind === "directory" ? (
            <Icon name="chevron-right" size={14} />
          ) : null}
        </span>
        {(() => {
          const icon = iconForEntry(iconTheme, entry);
          if (icon) {
            return (
              <span
                className="tree-file-icon"
                title={icon.label}
                style={icon.color === "" ? undefined : { color: icon.color }}
              >
                {icon.glyph}
              </span>
            );
          }
          return entry.kind === "directory" ? (
            <span className="tree-folder-icon">
              <Icon name="folder-open" size={15} />
            </span>
          ) : (
            <FileIcon name={entry.name} />
          );
        })()}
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
              iconTheme={iconTheme}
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
  iconTheme,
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
            className="icon-button"
            title="New File"
            aria-label="New File"
            onClick={(event) => {
              event.stopPropagation();
              onCreateFile("");
            }}
          >
            <Icon name="new-file" size={16} />
          </button>
          <button
            className="icon-button"
            title="New Folder"
            aria-label="New Folder"
            onClick={(event) => {
              event.stopPropagation();
              onCreateDir("");
            }}
          >
            <Icon name="new-folder" size={16} />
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
            iconTheme={iconTheme}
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
