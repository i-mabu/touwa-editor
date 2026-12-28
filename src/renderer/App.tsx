// 🖥️ Touwa Editor workbench.
//
// 💡 Layout follows VS Code: a slim title bar with a centered
// search box, an icon activity bar (explorer / search / source
// control / debug / extensions, settings pinned to the bottom),
// one sidebar pane at a time, up to two editor groups with tabs
// and breadcrumbs, a bottom panel (problems / tasks / terminal)
// and a status bar. All file, git, process and debug work
// goes through the preload bridge; this component owns only UI
// state — tabs, panes, breakpoints and settings application.

import { Editor, type OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CommandPalette,
  type PaletteCommand,
} from "./components/CommandPalette.tsx";
import { DebugPanel } from "./components/DebugPanel.tsx";
import { Explorer } from "./components/Explorer.tsx";
import { ExtensionInputBox } from "./components/ExtensionInputBox.tsx";
import { ExtensionProgress } from "./components/ExtensionProgress.tsx";
import { ExtensionQuickPick } from "./components/ExtensionQuickPick.tsx";
import { ExtensionsPanel } from "./components/ExtensionsPanel.tsx";
import { GitPanel } from "./components/GitPanel.tsx";
import { ProblemsPanel } from "./components/ProblemsPanel.tsx";
import { QuickOpen } from "./components/QuickOpen.tsx";
import { SearchPanel } from "./components/SearchPanel.tsx";
import { SettingsPanel } from "./components/SettingsPanel.tsx";
import { TasksPanel } from "./components/TasksPanel.tsx";
import { TerminalPanel } from "./components/TerminalPanel.tsx";
import { FileIcon, Icon, type IconName } from "./components/icons.tsx";
import { displayErrorMessage } from "./state/error-message.ts";
import {
  extensionCompletionKind,
  isDebuggablePath,
  isLspLanguagePath,
  languageForPath,
  monacoCompletionKind,
  type DebugBreakpoint,
  type Diagnostic,
  type ExtensionColorTheme,
  type ExtensionIconTheme,
  type FileEntry,
  type SettingsLoadResult,
} from "./components/types.ts";
import {
  COLOR_THEMES,
  DEFAULT_ICON_THEME_ID,
  resolveColorTheme,
} from "../shared/color-themes.ts";
import { isWorkbenchCommandId } from "../shared/workbench-commands.ts";
import { EDITOR_TAB_LIMITS } from "../shared/editor-tab-info.ts";
import {
  activateNextTab,
  activateTab,
  activeGroup,
  activeTab,
  closeGroup,
  closeTab,
  closeTabsForPath,
  createTab,
  emptyGroups,
  findTab,
  isDirty,
  markTabExternalChanged,
  markTabSaved,
  openTabInGroup,
  reloadTab,
  renameTabs,
  splitActiveTabRight,
  updateTabContent,
  type GroupsState,
  type TabState,
} from "./state/tabs.ts";

type PaneId =
  | "explorer"
  | "search"
  | "git"
  | "debug"
  | "extensions"
  | "settings";

// 💡 VS Code と同じく、問題・タスク・ターミナルは下部パネルに置く。
type PanelId = "problems" | "tasks" | "terminal";

type EditorInstance = Parameters<OnMount>[0];
// 💡 monaco-editor 0.58では@monaco-editor/react経由の型推論が切れるため、本体の型を正とする
type MonacoApi = typeof Monaco;

type PendingJump = {
  relativePath: string;
  line: number;
  column: number;
  nonce: number;
};

const ACTIVITY: { id: PaneId; icon: IconName; title: string }[] = [
  { id: "explorer", icon: "files", title: "Explorer (Ctrl+Shift+E)" },
  { id: "search", icon: "search", title: "Search (Ctrl+Shift+F)" },
  { id: "git", icon: "source-control", title: "Source Control (Ctrl+Shift+G)" },
  { id: "debug", icon: "debug", title: "Run and Debug (Ctrl+Shift+D)" },
  { id: "extensions", icon: "extensions", title: "Extensions (Ctrl+Shift+X)" },
];

const PANEL_TABS: { id: PanelId; title: string }[] = [
  { id: "problems", title: "Problems" },
  { id: "tasks", title: "Tasks" },
  { id: "terminal", title: "Terminal" },
];

function errorMessage(error: unknown): string {
  return displayErrorMessage(error);
}

function baseNameOf(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] ?? path;
}

function joinPath(dir: string, name: string): string {
  return dir === "" ? name : `${dir}/${name}`;
}

function dirNameOf(relativePath: string): string {
  const slash = relativePath.lastIndexOf("/");
  return slash === -1 ? "" : relativePath.slice(0, slash);
}

function validEntryName(name: string | null): name is string {
  return (
    name !== null &&
    name !== "" &&
    name !== "." &&
    name !== ".." &&
    !name.includes("/") &&
    !name.includes("\\")
  );
}

type ProvidedColorTheme = ExtensionColorTheme & {
  extensionId: string;
  scope: "user" | "workspace";
};

type ProvidedIconTheme = ExtensionIconTheme & {
  extensionId: string;
  scope: "user" | "workspace";
};

// 💡 拡張テーマの色キーを画面のCSS変数へ対応付ける。
const EXTENSION_THEME_CSS_VARIABLES: Record<string, string> = {
  background: "--touwa-bg",
  surface: "--touwa-surface",
  surfaceAlt: "--touwa-surface-alt",
  surfaceRaised: "--touwa-surface-raised",
  surfaceCard: "--touwa-surface-card",
  border: "--touwa-border",
  text: "--touwa-text",
  textStrong: "--touwa-text-strong",
  muted: "--touwa-muted",
  muted2: "--touwa-muted-2",
  faint: "--touwa-faint",
  accent: "--touwa-accent",
  hover: "--touwa-hover",
  buttonBackground: "--touwa-button-bg",
  buttonBorder: "--touwa-button-border",
  editorBackground: "--touwa-editor-bg",
  error: "--touwa-error",
  warning: "--touwa-warning",
  success: "--touwa-success",
  info: "--touwa-info",
  ignored: "--touwa-ignored",
  terminalBackground: "--touwa-terminal-bg",
  statusBackground: "--touwa-status-bg",
  statusText: "--touwa-status-text",
  statusHover: "--touwa-status-hover",
  bannerBackground: "--touwa-banner-bg",
  bannerText: "--touwa-banner-text",
  variableName: "--touwa-var-name",
  variableValue: "--touwa-var-value",
  breakpoint: "--touwa-breakpoint",
  pausedLine: "--touwa-paused-line",
  overlay: "--touwa-overlay",
  shadow: "--touwa-shadow",
};

/** 💡 設定用IDをMonacoが扱いやすい安定した内部名へ変換する。 */
function monacoThemeIdFor(themeId: string): string {
  let hash = 5381;
  for (const char of themeId) {
    hash = ((hash << 5) + hash + char.codePointAt(0)!) >>> 0;
  }
  return `touwa-extension-theme-${hash.toString(36)}`;
}

export default function App() {
  const [root, setRoot] = useState<string | null>(null);
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [groups, setGroups] = useState<GroupsState>(() => emptyGroups());
  const [pane, setPane] = useState<PaneId>("explorer");
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [panelTab, setPanelTab] = useState<PanelId | null>(null);
  const [panelHeight, setPanelHeight] = useState(220);
  const [gitBranch, setGitBranch] = useState<string | null>(null);
  const [gitChangeCount, setGitChangeCount] = useState(0);
  // 🧩 拡張からの通知。VS Code と同じく右下トーストで出す。
  const [notifications, setNotifications] = useState<
    Parameters<Parameters<typeof window.touwa.extensions.onNotification>[0]>[0][]
  >([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickOpenOpen, setQuickOpenOpen] = useState(false);
  const [quickOpenFiles, setQuickOpenFiles] = useState<string[]>([]);
  const [status, setStatus] = useState("Ready");
  const [cursor, setCursor] = useState("Ln 1, Col 1");
  const [explorerKey, setExplorerKey] = useState(0);
  const [settings, setSettings] = useState<SettingsLoadResult | null>(null);
  const [lspDiagnostics, setLspDiagnostics] = useState<
    Map<string, Diagnostic[]>
  >(new Map());
  // 🧩 拡張の診断情報（拡張キーごと）。Problems へ統合して表示する。
  const [extensionDiagnostics, setExtensionDiagnostics] = useState<
    Map<string, Diagnostic[]>
  >(new Map());
  const [breakpoints, setBreakpoints] = useState<Map<string, number[]>>(
    new Map(),
  );
  const [pausedLocation, setPausedLocation] = useState<{
    relativePath: string;
    line: number;
  } | null>(null);
  const [pendingJump, setPendingJump] = useState<PendingJump | null>(null);
  // 🧩 拡張がステータスバーへ表示する項目（拡張キーごと）。
  const [extensionStatusItems, setExtensionStatusItems] = useState<
    Map<
      string,
      {
        id: string;
        scope: "user" | "workspace";
        extensionId: string;
        text: string;
        tooltip: string;
        command: string | null;
      }[]
    >
  >(new Map());
  // 🧩 拡張が表示を要求したクイックピック（同時に1件だけ）。
  const [extensionQuickPick, setExtensionQuickPick] = useState<
    Parameters<
      Parameters<typeof window.touwa.extensions.onQuickPick>[0]
    >[0]
  >(null);
  // 🧩 拡張が表示を要求した入力ボックス（同時に1件だけ）。
  const [extensionInputBox, setExtensionInputBox] = useState<
    Parameters<
      Parameters<typeof window.touwa.extensions.onInputBox>[0]
    >[0]
  >(null);
  // 🧩 拡張の進捗表示（非モーダル、複数可）。
  const [extensionProgress, setExtensionProgress] = useState<
    Parameters<
      Parameters<typeof window.touwa.extensions.onProgress>[0]
    >[0]
  >([]);
  // 🧩 拡張が登録したカラーテーマ（拡張キーごと）。
  const [extensionColorThemes, setExtensionColorThemes] = useState<
    Map<string, ProvidedColorTheme[]>
  >(new Map());
  // 🧩 拡張が登録したファイルアイコンテーマ（拡張キーごと）。
  const [extensionIconThemes, setExtensionIconThemes] = useState<
    Map<string, ProvidedIconTheme[]>
  >(new Map());

  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const breakpointsRef = useRef(breakpoints);
  breakpointsRef.current = breakpoints;
  const pausedLocationRef = useRef(pausedLocation);
  pausedLocationRef.current = pausedLocation;
  const pendingJumpRef = useRef(pendingJump);
  pendingJumpRef.current = pendingJump;
  const paletteOpenRef = useRef(paletteOpen);
  paletteOpenRef.current = paletteOpen;
  const quickOpenOpenRef = useRef(quickOpenOpen);
  quickOpenOpenRef.current = quickOpenOpen;
  // 🧩 拡張から実行できる本体コマンド。実体は後段のコマンド一覧で、
  // 💡 ここでは参照だけを持ち、実行時に許可リストで再確認する。
  const workbenchCommandsRef = useRef<PaletteCommand[]>([]);

  const editorsRef = useRef(new Map<string, EditorInstance>());
  const monacoRef = useRef<MonacoApi | null>(null);
  const breakpointCollectionsRef = useRef(
    new Map<string, Monaco.editor.IEditorDecorationsCollection>(),
  );
  const pausedCollectionsRef = useRef(
    new Map<string, Monaco.editor.IEditorDecorationsCollection>(),
  );
  const savingTabsRef = useRef(new Set<string>());
  const debugActiveRef = useRef(false);
  const lspTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const lspProvidersRegisteredRef = useRef(false);
  // 🧩 拡張が登録した言語機能（拡張キーごと）と、Monaco への登録。
  const extensionLanguageProvidersRef = useRef(
    new Map<
      string,
      Parameters<
        Parameters<
          typeof window.touwa.extensions.onLanguageProvidersChange
        >[0]
      >[0]["providers"]
    >(),
  );
  const extensionLanguageDisposablesRef = useRef<{ dispose: () => void }[]>(
    [],
  );
  // 🧩 拡張が登録したスニペット（拡張キーごと）と Monaco への登録。
  const extensionSnippetsRef = useRef(
    new Map<
      string,
      Parameters<
        Parameters<typeof window.touwa.extensions.onSnippetsChange>[0]
      >[0]["registrations"]
    >(),
  );
  const extensionSnippetDisposablesRef = useRef<{ dispose: () => void }[]>(
    [],
  );
  // 🧩 拡張が登録したキーバインド（拡張キーごと）。
  const extensionKeybindingsRef = useRef(
    new Map<
      string,
      {
        scope: "user" | "workspace";
        extensionId: string;
        registrations: Parameters<
          Parameters<typeof window.touwa.extensions.onKeybindingsChange>[0]
        >[0]["registrations"];
      }
    >(),
  );

  const currentTab = activeTab(groups);
  const unsavedCount = groups.groups
    .flatMap((group) => group.tabs)
    .filter((tab) => isDirty(tab)).length;

  // 📂 Files and tabs

  const refreshRootEntries = useCallback(async (): Promise<void> => {
    try {
      setEntries(await window.touwa.workspace.list());
    } catch {
      // 💡 The workspace may have been closed; keep the old listing.
    }
  }, []);

  const openFile = useCallback(
    async (
      relativePath: string,
      line?: number,
      column?: number,
    ): Promise<void> => {
      const existing = findTab(groupsRef.current, relativePath);
      if (existing) {
        setGroups((state) =>
          activateTab(state, existing.group.id, existing.tab.id),
        );
      } else {
        try {
          const snapshot = await window.touwa.file.read(relativePath);
          const tab = createTab(relativePath, snapshot.content, snapshot);
          setGroups((state) => openTabInGroup(state, state.activeGroupId, tab));
          if (isLspLanguagePath(relativePath)) {
            void window.touwa.lsp
              .open(relativePath, snapshot.content)
              .catch(() => undefined);
          }
        } catch (error) {
          setStatus(errorMessage(error));
          return;
        }
      }
      if (line !== undefined) {
        setPendingJump({
          relativePath,
          line,
          column: column ?? 1,
          nonce: Date.now(),
        });
      }
    },
    [],
  );

  const openWorkspace = useCallback(async (): Promise<void> => {
    try {
      const result = await window.touwa.workspace.open();
      if (result === null) return;
      setRoot(result.root);
      setEntries(result.entries);
      setGroups(emptyGroups());
      setLspDiagnostics(new Map());
      setExtensionDiagnostics(new Map());
      setBreakpoints(new Map());
      setPausedLocation(null);
      setExplorerKey((key) => key + 1);
      setStatus(`Opened ${result.root}`);
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }, []);

  const saveTab = useCallback(
    async (tab: TabState, force = false): Promise<boolean> => {
      if (savingTabsRef.current.has(tab.id)) return false;
      savingTabsRef.current.add(tab.id);
      try {
        const snapshot = await window.touwa.file.write(
          tab.relativePath,
          tab.content,
          force ? undefined : (tab.savedMtimeMs ?? undefined),
        );
        setGroups((state) =>
          markTabSaved(state, tab.id, snapshot, tab.content),
        );
        setStatus(`Saved ${tab.relativePath}`);
        return true;
      } catch (error) {
        const message = errorMessage(error);
        if (message.includes("changed on disk")) {
          setGroups((state) => markTabExternalChanged(state, tab.id));
          setStatus(
            `Conflict: ${tab.relativePath} changed on disk. Reload or overwrite.`,
          );
        } else {
          setStatus(message);
        }
        return false;
      } finally {
        savingTabsRef.current.delete(tab.id);
      }
    },
    [],
  );

  const saveActive = useCallback(async (): Promise<void> => {
    const tab = activeTab(groupsRef.current);
    if (!tab) return;
    if (tab.externalChanged) {
      setStatus("Reload or overwrite before saving.");
      return;
    }
    await saveTab(tab);
  }, [saveTab]);

  const saveAll = useCallback(async (): Promise<void> => {
    const tabs = groupsRef.current.groups.flatMap((group) => group.tabs);
    let saved = 0;
    for (const tab of tabs) {
      if (isDirty(tab) && !tab.externalChanged) {
        if (await saveTab(tab)) saved += 1;
      }
    }
    setStatus(`Saved ${saved} file(s)`);
  }, [saveTab]);

  const reloadActive = useCallback(async (): Promise<void> => {
    const tab = activeTab(groupsRef.current);
    if (!tab) return;
    if (
      isDirty(tab) &&
      !window.confirm("未保存の変更を破棄してディスクの内容で再読込しますか？")
    ) {
      return;
    }
    try {
      const snapshot = await window.touwa.file.read(tab.relativePath);
      setGroups((state) =>
        reloadTab(state, tab.id, snapshot.content, snapshot),
      );
      if (isLspLanguagePath(tab.relativePath)) {
        void window.touwa.lsp
          .change(tab.relativePath, snapshot.content)
          .catch(() => undefined);
      }
      setStatus(`Reloaded ${tab.relativePath}`);
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }, []);

  const overwriteActive = useCallback(async (): Promise<void> => {
    const tab = activeTab(groupsRef.current);
    if (!tab) return;
    if (!window.confirm("ディスク上の変更を上書きして保存しますか？")) return;
    await saveTab(tab, true);
  }, [saveTab]);

  const closeTabById = useCallback((groupId: string, tabId: string): void => {
    const state = groupsRef.current;
    const group = state.groups.find((entry) => entry.id === groupId);
    const tab = group?.tabs.find((entry) => entry.id === tabId);
    if (!tab) return;
    if (
      isDirty(tab) &&
      !window.confirm(`「${tab.name}」には未保存の変更があります。閉じますか？`)
    ) {
      return;
    }
    const stillOpen = state.groups.some(
      (entry) =>
        entry.id !== groupId &&
        entry.tabs.some((other) => other.relativePath === tab.relativePath),
    );
    setGroups((current) => closeTab(current, groupId, tabId));
    if (!stillOpen && isLspLanguagePath(tab.relativePath)) {
      void window.touwa.lsp.close(tab.relativePath).catch(() => undefined);
    }
  }, []);

  const closeActiveTab = useCallback((): void => {
    const state = groupsRef.current;
    const group = activeGroup(state);
    const tab = activeTab(state);
    if (group && tab) closeTabById(group.id, tab.id);
  }, [closeTabById]);

  // 🧭 Explorer mutations

  const afterExplorerChange = useCallback(async (): Promise<void> => {
    await refreshRootEntries();
    setExplorerKey((key) => key + 1);
  }, [refreshRootEntries]);

  const createEntry = useCallback(
    (dir: string, kind: "file" | "directory"): void => {
      const name = window.prompt(
        kind === "file" ? "New file name" : "New folder name",
      );
      if (!validEntryName(name)) {
        if (name !== null) setStatus("Enter a single file or folder name.");
        return;
      }
      const relativePath = joinPath(dir, name);
      void window.touwa.workspace
        .create(relativePath, kind)
        .then(async () => {
          await afterExplorerChange();
          if (kind === "file") await openFile(relativePath);
        })
        .catch((error: unknown) => setStatus(errorMessage(error)));
    },
    [afterExplorerChange, openFile],
  );

  const renameEntry = useCallback(
    (entry: FileEntry): void => {
      const name = window.prompt("Rename to", entry.name);
      if (!validEntryName(name)) {
        if (name !== null) setStatus("Enter a single file or folder name.");
        return;
      }
      const newPath = joinPath(dirNameOf(entry.relativePath), name);
      void window.touwa.workspace
        .rename(entry.relativePath, newPath)
        .then(async () => {
          setGroups((state) => renameTabs(state, entry.relativePath, newPath));
          setBreakpoints((current) => {
            const next = new Map<string, number[]>();
            for (const [path, lines] of current) {
              const renamed =
                path === entry.relativePath
                  ? newPath
                  : path.startsWith(`${entry.relativePath}/`)
                    ? newPath + path.slice(entry.relativePath.length)
                    : path;
              next.set(renamed, lines);
            }
            return next;
          });
          if (isLspLanguagePath(entry.relativePath)) {
            void window.touwa.lsp
              .close(entry.relativePath)
              .catch(() => undefined);
            const moved = findTab(groupsRef.current, newPath);
            if (moved && isLspLanguagePath(newPath)) {
              void window.touwa.lsp
                .open(newPath, moved.tab.content)
                .catch(() => undefined);
            }
          }
          await afterExplorerChange();
        })
        .catch((error: unknown) => setStatus(errorMessage(error)));
    },
    [afterExplorerChange],
  );

  const deleteEntry = useCallback(
    (entry: FileEntry): void => {
      const message =
        entry.kind === "directory"
          ? `「${entry.relativePath}」と中身をすべて削除しますか？`
          : `「${entry.relativePath}」を削除しますか？`;
      if (!window.confirm(message)) return;
      void window.touwa.workspace
        .delete(entry.relativePath)
        .then(async () => {
          setGroups((state) => closeTabsForPath(state, entry.relativePath));
          await afterExplorerChange();
        })
        .catch((error: unknown) => setStatus(errorMessage(error)));
    },
    [afterExplorerChange],
  );

  // 🔤 Language server sync and providers

  const lspSyncChange = useCallback(
    (relativePath: string, text: string): void => {
      if (!isLspLanguagePath(relativePath)) return;
      const existing = lspTimersRef.current.get(relativePath);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        lspTimersRef.current.delete(relativePath);
        void window.touwa.lsp.change(relativePath, text).catch(() => undefined);
      }, 400);
      lspTimersRef.current.set(relativePath, timer);
    },
    [],
  );

  const lspSyncNow = useCallback(
    async (relativePath: string, text: string): Promise<void> => {
      if (!isLspLanguagePath(relativePath)) return;
      const existing = lspTimersRef.current.get(relativePath);
      if (existing) {
        clearTimeout(existing);
        lspTimersRef.current.delete(relativePath);
      }
      await window.touwa.lsp.change(relativePath, text).catch(() => undefined);
    },
    [],
  );

  const pathForModel = useCallback(
    (model: Monaco.editor.ITextModel): string | null => {
      for (const group of groupsRef.current.groups) {
        const editor = editorsRef.current.get(group.id);
        if (editor && editor.getModel() === model) {
          const tab = group.tabs.find(
            (entry) => entry.id === group.activeTabId,
          );
          if (tab) return tab.relativePath;
        }
      }
      return null;
    },
    [],
  );

  const registerLspProviders = useCallback(
    (monaco: MonacoApi): void => {
      if (lspProvidersRegisteredRef.current) return;
      lspProvidersRegisteredRef.current = true;

      // 🧩 定義へ移動で別ファイルを開くときは、タブとして開く。
      // 💡 モデルURIは相対パスそのものなので、そのまま開ける。
      monaco.editor.registerEditorOpener({
        openCodeEditor: (_source, resource, selectionOrPosition) => {
          const relativePath = decodeURIComponent(
            resource.path.replace(/^\//, ""),
          );
          if (
            relativePath === "" ||
            relativePath.startsWith("../") ||
            relativePath.includes("/../")
          ) {
            return false;
          }
          const position =
            selectionOrPosition && "startLineNumber" in selectionOrPosition
              ? {
                  line: selectionOrPosition.startLineNumber,
                  column: selectionOrPosition.startColumn,
                }
              : selectionOrPosition && "lineNumber" in selectionOrPosition
                ? {
                    line: selectionOrPosition.lineNumber,
                    column: selectionOrPosition.column,
                  }
                : { line: 1, column: 1 };
          void openFile(relativePath, position.line, position.column);
          return true;
        },
      });

      // 🎨 Monaco's built-in TypeScript/JavaScript intelligence is
      // turned off so the workspace language server is the single
      // source of completions, hovers and signature help.
      const ts = (
        monaco.languages as unknown as {
          typescript?: {
            typescriptDefaults: {
              setModeConfiguration: (config: Record<string, boolean>) => void;
            };
            javascriptDefaults: {
              setModeConfiguration: (config: Record<string, boolean>) => void;
            };
          };
        }
      ).typescript;
      if (ts) {
        const configuration: Record<string, boolean> = {
          completionItems: false,
          hovers: false,
          signatureHelp: false,
          definitions: true,
          references: true,
          documentHighlights: true,
          documentSymbols: true,
          rename: true,
          linkedEditing: true,
          occurrences: true,
          codeActions: true,
          inlayHints: true,
          diagnostics: false,
          documentRangeFormattingEdits: true,
          documentFormattingEdits: true,
          onTypeFormattingEdits: true,
          selectionRanges: true,
          colors: true,
          foldingRanges: true,
          suggestionActions: true,
          tokens: true,
          implementations: true,
        };
        ts.typescriptDefaults.setModeConfiguration(configuration);
        ts.javascriptDefaults.setModeConfiguration(configuration);
      }

      const languages = [
        "typescript",
        "javascript",
        "typescriptreact",
        "javascriptreact",
      ];
      for (const language of languages) {
        monaco.languages.registerCompletionItemProvider(language, {
          triggerCharacters: [".", '"', "'"],
          provideCompletionItems: async (model, position) => {
            const relativePath = pathForModel(model);
            if (relativePath === null) return { suggestions: [] };
            await lspSyncNow(relativePath, model.getValue());
            const items = await window.touwa.lsp
              .completion(relativePath, position.lineNumber, position.column)
              .catch(() => []);
            const word = model.getWordUntilPosition(position);
            const fallbackRange = {
              startLineNumber: position.lineNumber,
              startColumn: word.startColumn,
              endLineNumber: position.lineNumber,
              endColumn: word.endColumn,
            };
            return {
              suggestions: items.map((item) => ({
                label: item.label,
                kind: monacoCompletionKind(
                  item.kind,
                ) as Monaco.languages.CompletionItemKind,
                detail: item.detail,
                documentation: item.documentation,
                insertText: item.insertText,
                range: item.range
                  ? {
                      startLineNumber: item.range.startLine,
                      startColumn: item.range.startColumn,
                      endLineNumber: item.range.endLine,
                      endColumn: item.range.endColumn,
                    }
                  : fallbackRange,
              })),
              incomplete: true,
            };
          },
        });
        monaco.languages.registerHoverProvider(language, {
          provideHover: async (model, position) => {
            const relativePath = pathForModel(model);
            if (relativePath === null) return null;
            await lspSyncNow(relativePath, model.getValue());
            const hover = await window.touwa.lsp
              .hover(relativePath, position.lineNumber, position.column)
              .catch(() => null);
            if (hover === null || hover.contents === "") return null;
            return {
              contents: [{ value: hover.contents }],
              range: hover.range
                ? new monaco.Range(
                    hover.range.startLine,
                    hover.range.startColumn,
                    hover.range.endLine,
                    hover.range.endColumn,
                  )
                : undefined,
            };
          },
        });
        monaco.languages.registerSignatureHelpProvider(language, {
          signatureHelpTriggerCharacters: ["(", ","],
          provideSignatureHelp: async (model, position) => {
            const relativePath = pathForModel(model);
            if (relativePath === null) return null;
            await lspSyncNow(relativePath, model.getValue());
            const help = await window.touwa.lsp
              .signatureHelp(relativePath, position.lineNumber, position.column)
              .catch(() => null);
            if (help === null) return null;
            return {
              value: {
                signatures: help.signatures.map((signature) => ({
                  label: signature.label,
                  documentation: signature.documentation,
                  parameters: signature.parameters.map((parameter) => ({
                    label: parameter.label,
                    documentation: parameter.documentation,
                  })),
                })),
                activeSignature: help.activeSignature,
                activeParameter: help.activeParameter,
              },
              dispose: () => undefined,
            };
          },
        });
      }
    },
    [lspSyncNow, openFile, pathForModel],
  );

  // 🧩 拡張の言語機能を Monaco へ登録し直す。プロバイダーの増減で
  // 💡 トリガー文字も変わるため、毎回作り直す。要求は相対パス・
  // 💡 現在行・単語だけを Main へ渡し、結果の検証は Main が行う。
  const syncExtensionLanguageProviders = useCallback((): void => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const disposable of extensionLanguageDisposablesRef.current) {
      disposable.dispose();
    }
    extensionLanguageDisposablesRef.current = [];
    const providers = [
      ...extensionLanguageProvidersRef.current.values(),
    ].flat();
    if (providers.length === 0) return;
    const knownLanguages = [
      "typescript",
      "javascript",
      "json",
      "css",
      "html",
      "markdown",
      "python",
      "rust",
      "go",
      "yaml",
      "xml",
      "shell",
      "sql",
      "plaintext",
    ];
    const languages = new Set<string>();
    for (const provider of providers) {
      for (const language of provider.languages) {
        if (language === "*") {
          for (const known of knownLanguages) languages.add(known);
        } else {
          languages.add(language);
        }
      }
    }
    const requestFor = (
      model: Monaco.editor.ITextModel,
      position: Monaco.Position,
      languageId: string,
    ) => {
      const relativePath = pathForModel(model);
      if (relativePath === null) return null;
      return {
        languageId,
        relativePath,
        line: position.lineNumber,
        column: position.column,
        word: model.getWordAtPosition(position)?.word ?? "",
        lineText: model.getLineContent(position.lineNumber).slice(0, 1024),
      };
    };
    for (const language of languages) {
      const forLanguage = providers.filter(
        (provider) =>
          provider.languages.includes("*") ||
          provider.languages.includes(language),
      );
      if (forLanguage.some((provider) => provider.kind === "completion")) {
        const triggerCharacters = [
          ...new Set(
            forLanguage
              .filter((provider) => provider.kind === "completion")
              .flatMap((provider) => provider.triggerCharacters),
          ),
        ];
        extensionLanguageDisposablesRef.current.push(
          monaco.languages.registerCompletionItemProvider(language, {
            triggerCharacters,
            provideCompletionItems: async (model, position) => {
              const request = requestFor(model, position, language);
              if (request === null) return { suggestions: [] };
              const result = await window.touwa.extensions
                .languageRequest("completion", request)
                .catch(() => null);
              if (result === null) return { suggestions: [] };
              const word = model.getWordUntilPosition(position);
              const range = {
                startLineNumber: position.lineNumber,
                startColumn: word.startColumn,
                endLineNumber: position.lineNumber,
                endColumn: word.endColumn,
              };
              return {
                suggestions: result.completions.map((item) => ({
                  label: item.label,
                  kind: extensionCompletionKind(
                    item.kind,
                  ) as Monaco.languages.CompletionItemKind,
                  detail: item.detail,
                  documentation: item.documentation,
                  insertText: item.insertText,
                  filterText: item.filterText,
                  sortText: item.sortText,
                  range,
                })),
                incomplete: true,
              };
            },
          }),
        );
      }
      if (forLanguage.some((provider) => provider.kind === "hover")) {
        extensionLanguageDisposablesRef.current.push(
          monaco.languages.registerHoverProvider(language, {
            provideHover: async (model, position) => {
              const request = requestFor(model, position, language);
              if (request === null) return null;
              const result = await window.touwa.extensions
                .languageRequest("hover", request)
                .catch(() => null);
              if (result === null || result.hovers.length === 0) {
                return null;
              }
              const range = result.hovers.find(
                (hover) => hover.range !== null,
              )?.range;
              return {
                contents: result.hovers.map((hover) => ({
                  value: hover.contents,
                })),
                range: range
                  ? new monaco.Range(
                      range.startLine,
                      range.startColumn,
                      range.endLine,
                      range.endColumn,
                    )
                  : undefined,
              };
            },
          }),
        );
      }
      if (forLanguage.some((provider) => provider.kind === "definition")) {
        extensionLanguageDisposablesRef.current.push(
          monaco.languages.registerDefinitionProvider(language, {
            provideDefinition: async (model, position) => {
              const request = requestFor(model, position, language);
              if (request === null) return null;
              const result = await window.touwa.extensions
                .languageRequest("definition", request)
                .catch(() => null);
              if (result === null || result.definitions.length === 0) {
                return null;
              }
              return result.definitions.map((location) => ({
                uri: monaco.Uri.parse(location.relativePath),
                range: new monaco.Range(
                  location.line,
                  location.column,
                  location.endLine,
                  location.endColumn,
                ),
              }));
            },
          }),
        );
      }
    }
  }, [pathForModel]);

  // 🧩 拡張のスニペットを Monaco の補完（Snippet 種類）へ登録し直す。
  // 💡 本文はスニペット記法として展開され、対象言語で絞る。
  const syncExtensionSnippets = useCallback((): void => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const disposable of extensionSnippetDisposablesRef.current) {
      disposable.dispose();
    }
    extensionSnippetDisposablesRef.current = [];
    const registrations = [...extensionSnippetsRef.current.values()].flat();
    if (registrations.length === 0) return;
    const knownLanguages = [
      "typescript",
      "javascript",
      "json",
      "css",
      "html",
      "markdown",
      "python",
      "rust",
      "go",
      "yaml",
      "xml",
      "shell",
      "sql",
      "plaintext",
    ];
    const languages = new Set<string>();
    for (const registration of registrations) {
      for (const language of registration.languages) {
        if (language === "*") {
          for (const known of knownLanguages) languages.add(known);
        } else {
          languages.add(language);
        }
      }
    }
    for (const language of languages) {
      const snippets = registrations
        .filter(
          (registration) =>
            registration.languages.includes("*") ||
            registration.languages.includes(language),
        )
        .flatMap((registration) => registration.snippets);
      if (snippets.length === 0) continue;
      extensionSnippetDisposablesRef.current.push(
        monaco.languages.registerCompletionItemProvider(language, {
          provideCompletionItems: (model, position) => {
            const word = model.getWordUntilPosition(position);
            const range = {
              startLineNumber: position.lineNumber,
              startColumn: word.startColumn,
              endLineNumber: position.lineNumber,
              endColumn: word.endColumn,
            };
            return {
              suggestions: snippets.map((snippet) => ({
                label: snippet.label,
                kind: monaco.languages.CompletionItemKind.Snippet,
                detail: snippet.detail,
                documentation: snippet.description,
                insertText: snippet.body,
                insertTextRules:
                  monaco.languages.CompletionItemInsertTextRule
                    .InsertAsSnippet,
                filterText: snippet.prefix,
                sortText: snippet.prefix,
                range,
              })),
            };
          },
        }),
      );
    }
  }, []);

  // 🧩 拡張のカラーテーマをMonacoへ登録し直す。色はMainで検証済み。
  const syncExtensionColorThemes = useCallback((): void => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const theme of [...extensionColorThemes.values()].flat()) {
      const base =
        COLOR_THEMES.find((candidate) => candidate.monacoBase === theme.monacoBase) ??
        COLOR_THEMES[0];
      const accent = theme.colors.accent;
      monaco.editor.defineTheme(monacoThemeIdFor(theme.id), {
        base: theme.monacoBase,
        inherit: true,
        rules: theme.tokenColors.map((rule) => ({
          token: rule.token,
          ...(rule.foreground === "" ? {} : { foreground: rule.foreground }),
          ...(rule.background === "" ? {} : { background: rule.background }),
          ...(rule.fontStyle === "" ? {} : { fontStyle: rule.fontStyle }),
        })),
        colors: {
          ...base.monacoColors,
          "editor.background": theme.colors.editorBackground,
          "editor.foreground": theme.colors.editorForeground,
          "editorCursor.foreground": accent,
          ...(accent.length === 7
            ? { "editor.selectionBackground": `${accent}55` }
            : {}),
          ...(theme.colors.surfaceRaised
            ? { "editorWidget.background": theme.colors.surfaceRaised }
            : {}),
          ...(theme.colors.border
            ? { "editorWidget.border": theme.colors.border }
            : {}),
          ...theme.editorColors,
        },
      });
    }
  }, [extensionColorThemes]);

  useEffect(() => {
    syncExtensionColorThemes();
  }, [syncExtensionColorThemes]);

  // 🐛 Breakpoints and decorations

  const toggleBreakpoint = useCallback(
    (relativePath: string, line: number): void => {
      setBreakpoints((current) => {
        const next = new Map(current);
        const lines = next.get(relativePath) ?? [];
        const updated = lines.includes(line)
          ? lines.filter((entry) => entry !== line)
          : [...lines, line].sort((a, b) => a - b);
        if (updated.length === 0) next.delete(relativePath);
        else next.set(relativePath, updated);
        if (debugActiveRef.current) {
          void window.touwa.debug
            .setBreakpoints(relativePath, updated)
            .catch(() => undefined);
        }
        return next;
      });
    },
    [],
  );

  const refreshDecorations = useCallback((): void => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const group of groupsRef.current.groups) {
      const editor = editorsRef.current.get(group.id);
      if (!editor) continue;
      const tab = group.tabs.find((entry) => entry.id === group.activeTabId);
      if (!tab) continue;
      let collection = breakpointCollectionsRef.current.get(group.id);
      if (!collection) {
        collection = editor.createDecorationsCollection();
        breakpointCollectionsRef.current.set(group.id, collection);
      }
      const lines = breakpointsRef.current.get(tab.relativePath) ?? [];
      collection.set(
        lines.map((line) => ({
          range: new monaco.Range(line, 1, line, 1),
          options: {
            glyphMarginClassName: "touwa-breakpoint",
            glyphMarginHoverMessage: { value: "ブレークポイント" },
          },
        })),
      );
      let paused = pausedCollectionsRef.current.get(group.id);
      if (!paused) {
        paused = editor.createDecorationsCollection();
        pausedCollectionsRef.current.set(group.id, paused);
      }
      const pausedHere = pausedLocationRef.current;
      paused.set(
        pausedHere && pausedHere.relativePath === tab.relativePath
          ? [
              {
                range: new monaco.Range(pausedHere.line, 1, pausedHere.line, 1),
                options: { isWholeLine: true, className: "touwa-paused-line" },
              },
            ]
          : [],
      );
    }
  }, []);

  useEffect(() => {
    refreshDecorations();
  }, [breakpoints, pausedLocation, groups, refreshDecorations]);

  useEffect(
    () =>
      window.touwa.extensions.onStatusBarChange((change) => {
        setExtensionStatusItems((current) => {
          const next = new Map(current);
          const key = `${change.scope}:${change.extensionId}`;
          const visible = change.items
            .filter((item) => item.visible && item.text !== "")
            .map((item) => ({
              id: item.id,
              scope: change.scope,
              extensionId: change.extensionId,
              text: item.text,
              tooltip: item.tooltip,
              command: item.command,
            }));
          if (visible.length === 0) next.delete(key);
          else next.set(key, visible);
          return next;
        });
      }),
    [],
  );

  useEffect(
    () =>
      window.touwa.extensions.onQuickPick((request) => {
        setExtensionQuickPick(request);
      }),
    [],
  );

  useEffect(
    () =>
      window.touwa.extensions.onInputBox((request) => {
        setExtensionInputBox(request);
      }),
    [],
  );

  // 🧩 拡張からのエディタ・タブ操作。対象はこのウィンドウだけで、
  // 💡 編集はタブの内容へ反映する（保存は利用者の保存操作に委ね、
  // 💡 既存の境界検証を通る経路だけがファイルへ書く）。ファイルを開く
  // 💡 ときも読み込みは既存の境界検証を通る経路だけを使う。
  useEffect(
    () =>
      window.touwa.extensions.onEditorRequest((request) => {
        const empty =
          request.kind === "getActive"
            ? null
            : request.kind === "listTabs"
              ? { tabs: [], truncated: false }
              : request.kind === "executeCommand"
                ? { applied: false, commandId: null }
                : request.kind === "activateTab" ||
                    request.kind === "openFile"
                  ? { applied: false, tab: null }
                : { applied: false, selection: null };
        const reply = (result: unknown): void => {
          void window.touwa.extensions
            .editorResult(request.requestId, result)
            .catch(() => undefined);
        };
        const tabInfoOf = (
          groupIndex: number,
          tabIndex: number,
          tab: TabState,
          isActive: boolean,
        ) => ({
          relativePath: tab.relativePath,
          languageId: languageForPath(tab.relativePath),
          isDirty: tab.content !== tab.savedContent,
          isActive,
          groupIndex,
          tabIndex,
        });
        if (request.kind === "executeCommand" && request.commandId) {
          // 💡 Main 側の検証に加え、ここでも許可リストと実在を
          // 💡 確かめてから実行する（保存・テーマ変更等は含まない）。
          const command = isWorkbenchCommandId(request.commandId)
            ? workbenchCommandsRef.current.find(
                (candidate) => candidate.id === request.commandId,
              )
            : undefined;
          if (!command) {
            reply(empty);
            return;
          }
          command.run();
          reply({ applied: true, commandId: command.id });
          return;
        }
        if (request.kind === "listTabs") {
          const state = groupsRef.current;
          const all = state.groups.flatMap((entry, groupIndex) =>
            entry.tabs.map((tab, tabIndex) =>
              tabInfoOf(
                groupIndex,
                tabIndex,
                tab,
                entry.id === state.activeGroupId &&
                  tab.id === entry.activeTabId,
              ),
            ),
          );
          reply({
            tabs: all.slice(0, 200),
            truncated: all.length > 200,
          });
          return;
        }
        if (request.kind === "activateTab" && request.relativePath) {
          const state = groupsRef.current;
          const found = findTab(state, request.relativePath);
          if (!found) {
            reply(empty);
            return;
          }
          setGroups((current) =>
            activateTab(current, found.group.id, found.tab.id),
          );
          reply({
            applied: true,
            tab: tabInfoOf(
              state.groups.indexOf(found.group),
              found.group.tabs.indexOf(found.tab),
              found.tab,
              true,
            ),
          });
          return;
        }
        if (request.kind === "openFile" && request.relativePath) {
          const relativePath = request.relativePath;
          void (async () => {
            const state = groupsRef.current;
            const found = findTab(state, relativePath);
            if (found) {
              setGroups((current) =>
                activateTab(current, found.group.id, found.tab.id),
              );
              reply({
                applied: true,
                tab: tabInfoOf(
                  state.groups.indexOf(found.group),
                  found.group.tabs.indexOf(found.tab),
                  found.tab,
                  true,
                ),
              });
            } else {
              try {
                const snapshot =
                  await window.touwa.file.read(relativePath);
                const opened = createTab(
                  relativePath,
                  snapshot.content,
                  snapshot,
                );
                const group = activeGroup(groupsRef.current);
                const groupIndex =
                  groupsRef.current.groups.indexOf(group);
                const tabIndex = group.tabs.length;
                setGroups((current) =>
                  openTabInGroup(current, current.activeGroupId, opened),
                );
                if (isLspLanguagePath(relativePath)) {
                  void window.touwa.lsp
                    .open(relativePath, snapshot.content)
                    .catch(() => undefined);
                }
                reply({
                  applied: true,
                  tab: tabInfoOf(
                    groupIndex,
                    tabIndex,
                    opened,
                    true,
                  ),
                });
              } catch {
                reply(empty);
                return;
              }
            }
            if (request.line !== null) {
              setPendingJump({
                relativePath,
                line: request.line,
                column: request.column ?? 1,
                nonce: Date.now(),
              });
            }
          })();
          return;
        }
        const group = activeGroup(groupsRef.current);
        const tab = group?.tabs.find(
          (entry) => entry.id === group.activeTabId,
        );
        const editor = group ? editorsRef.current.get(group.id) : undefined;
        const monaco = monacoRef.current;
        const model = editor?.getModel() ?? null;
        if (!tab || !editor || !monaco || !model) {
          void window.touwa.extensions
            .editorResult(request.requestId, empty)
            .catch(() => undefined);
          return;
        }
        const selectionOf = () => {
          const selection =
            editor.getSelection() ?? new monaco.Selection(1, 1, 1, 1);
          const text = model.getValueInRange(selection);
          return {
            startLine: selection.startLineNumber,
            startColumn: selection.startColumn,
            endLine: selection.endLineNumber,
            endColumn: selection.endColumn,
            text: text.slice(0, EDITOR_TAB_LIMITS.textChars),
            textTruncated: text.length > EDITOR_TAB_LIMITS.textChars,
          };
        };
        let result: unknown = empty;
        if (request.kind === "getActive") {
          result = {
            relativePath: tab.relativePath,
            languageId: languageForPath(tab.relativePath),
            lineCount: model.getLineCount(),
            isDirty: model.getValue() !== tab.savedContent,
            selection: selectionOf(),
          };
        } else if (request.kind === "editActive" && request.text !== null) {
          const range =
            request.range === null
              ? (editor.getSelection() ?? new monaco.Selection(1, 1, 1, 1))
              : model.validateRange(
                  new monaco.Range(
                    request.range.startLine,
                    request.range.startColumn,
                    request.range.endLine,
                    request.range.endColumn,
                  ),
                );
          editor.pushUndoStop();
          const applied = editor.executeEdits("touwa-extension", [
            { range, text: request.text, forceMoveMarkers: true },
          ]);
          editor.pushUndoStop();
          editor.focus();
          result = { applied, selection: applied ? selectionOf() : null };
        } else if (request.kind === "setSelection" && request.range !== null) {
          const range = model.validateRange(
            new monaco.Range(
              request.range.startLine,
              request.range.startColumn,
              request.range.endLine,
              request.range.endColumn,
            ),
          );
          editor.setSelection(range);
          editor.revealRangeInCenterIfOutsideViewport(range);
          editor.focus();
          result = { applied: true, selection: selectionOf() };
        } else if (request.kind === "revealLine" && request.line !== null) {
          const line = Math.min(
            Math.max(1, request.line),
            model.getLineCount(),
          );
          editor.revealLineInCenter(line);
          editor.focus();
          result = { applied: true, selection: selectionOf() };
        }
        void window.touwa.extensions
          .editorResult(request.requestId, result)
          .catch(() => undefined);
      }),
    [],
  );

  useEffect(
    () =>
      window.touwa.extensions.onProgress((items) => {
        setExtensionProgress(items);
      }),
    [],
  );

  // 🧩 拡張通知は拡張パネルを開いていなくても右下トーストで出す。
  useEffect(
    () =>
      window.touwa.extensions.onNotification((event) => {
        setNotifications((current) => [event, ...current].slice(0, 5));
      }),
    [],
  );

  // 🌿 ステータスバーとアクティビティバーのバッジ用にブランチと変更数を持つ。
  useEffect(() => {
    if (root === null) {
      setGitBranch(null);
      setGitChangeCount(0);
      return;
    }
    let cancelled = false;
    const refresh = (): void => {
      void window.touwa.git
        .status()
        .then((status) => {
          if (cancelled) return;
          setGitBranch(status.branch);
          setGitChangeCount(
            status.entries.filter((entry) => entry.kind !== "ignored").length,
          );
        })
        .catch(() => {
          if (!cancelled) {
            setGitBranch(null);
            setGitChangeCount(0);
          }
        });
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [root]);

  useEffect(
    () =>
      window.touwa.extensions.onLanguageProvidersChange((change) => {
        const key = `${change.scope}:${change.extensionId}`;
        if (change.providers.length === 0) {
          extensionLanguageProvidersRef.current.delete(key);
        } else {
          extensionLanguageProvidersRef.current.set(key, change.providers);
        }
        syncExtensionLanguageProviders();
      }),
    [syncExtensionLanguageProviders],
  );

  useEffect(
    () =>
      window.touwa.extensions.onSnippetsChange((change) => {
        const key = `${change.scope}:${change.extensionId}`;
        if (change.registrations.length === 0) {
          extensionSnippetsRef.current.delete(key);
        } else {
          extensionSnippetsRef.current.set(key, change.registrations);
        }
        syncExtensionSnippets();
      }),
    [syncExtensionSnippets],
  );

  useEffect(
    () =>
      window.touwa.extensions.onKeybindingsChange((change) => {
        const key = `${change.scope}:${change.extensionId}`;
        if (change.registrations.length === 0) {
          extensionKeybindingsRef.current.delete(key);
        } else {
          extensionKeybindingsRef.current.set(key, {
            scope: change.scope,
            extensionId: change.extensionId,
            registrations: change.registrations,
          });
        }
      }),
    [],
  );

  useEffect(
    () =>
      window.touwa.extensions.onColorThemesChange((change) => {
        const key = `${change.scope}:${change.extensionId}`;
        setExtensionColorThemes((current) => {
          const next = new Map(current);
          const themes = change.registrations.flatMap((registration) =>
            registration.themes.map((theme) => ({
              ...theme,
              extensionId: change.extensionId,
              scope: change.scope,
            })),
          );
          if (themes.length === 0) next.delete(key);
          else next.set(key, themes);
          return next;
        });
      }),
    [],
  );

  useEffect(
    () =>
      window.touwa.extensions.onIconThemesChange((change) => {
        const key = `${change.scope}:${change.extensionId}`;
        setExtensionIconThemes((current) => {
          const next = new Map(current);
          const themes = change.registrations.flatMap((registration) =>
            registration.themes.map((theme) => ({
              ...theme,
              extensionId: change.extensionId,
              scope: change.scope,
            })),
          );
          if (themes.length === 0) next.delete(key);
          else next.set(key, themes);
          return next;
        });
      }),
    [],
  );

  // 🧩 有効化済み拡張を起動し、登録済みの言語機能・スニペット・
  // 💡 キーバインドを取り込む。
  useEffect(() => {
    void window.touwa.extensions
      .list()
      .then((result) => {
        for (const extension of result.extensions) {
          const key = `${extension.scope}:${extension.id}`;
          if (extension.host.languageProviders.length > 0) {
            extensionLanguageProvidersRef.current.set(
              key,
              extension.host.languageProviders,
            );
          }
          if (extension.host.snippetRegistrations.length > 0) {
            extensionSnippetsRef.current.set(
              key,
              extension.host.snippetRegistrations,
            );
          }
          if (extension.host.keybindingRegistrations.length > 0) {
            extensionKeybindingsRef.current.set(key, {
              scope: extension.scope,
              extensionId: extension.id,
              registrations: extension.host.keybindingRegistrations,
            });
          }
        }
        const colorThemes = new Map<string, ProvidedColorTheme[]>();
        const iconThemes = new Map<string, ProvidedIconTheme[]>();
        for (const extension of result.extensions) {
          const key = `${extension.scope}:${extension.id}`;
          const providedColorThemes =
            extension.host.colorThemeRegistrations.flatMap((registration) =>
              registration.themes.map((theme) => ({
                ...theme,
                extensionId: extension.id,
                scope: extension.scope,
              })),
            );
          if (providedColorThemes.length > 0) {
            colorThemes.set(key, providedColorThemes);
          }
          const providedIconThemes =
            extension.host.iconThemeRegistrations.flatMap((registration) =>
              registration.themes.map((theme) => ({
                ...theme,
                extensionId: extension.id,
                scope: extension.scope,
              })),
            );
          if (providedIconThemes.length > 0) {
            iconThemes.set(key, providedIconThemes);
          }
        }
        setExtensionColorThemes(colorThemes);
        setExtensionIconThemes(iconThemes);
        syncExtensionLanguageProviders();
        syncExtensionSnippets();
      })
      .catch(() => undefined);
  }, [syncExtensionLanguageProviders, syncExtensionSnippets]);

  // 🖱️ Editor wiring

  const applyPendingJump = useCallback((groupId: string): void => {
    const jump = pendingJumpRef.current;
    if (!jump) return;
    const group = groupsRef.current.groups.find(
      (entry) => entry.id === groupId,
    );
    const tab = group?.tabs.find((entry) => entry.id === group.activeTabId);
    if (!tab || tab.relativePath !== jump.relativePath) return;
    const editor = editorsRef.current.get(groupId);
    if (!editor) return;
    editor.revealLineInCenter(jump.line);
    editor.setPosition({ lineNumber: jump.line, column: jump.column });
    editor.focus();
    setPendingJump(null);
  }, []);

  useEffect(() => {
    if (!pendingJump) return;
    const found = findTab(groupsRef.current, pendingJump.relativePath);
    if (found) applyPendingJump(found.group.id);
  }, [pendingJump, groups, applyPendingJump]);

  const handleEditorMount = useCallback(
    (groupId: string): OnMount =>
      (editor, monaco) => {
        editorsRef.current.set(groupId, editor);
        monacoRef.current = monaco;
        registerLspProviders(monaco);
        syncExtensionLanguageProviders();
        syncExtensionSnippets();
        syncExtensionColorThemes();
        editor.onDidChangeCursorPosition((event) => {
          setCursor(
            `Ln ${event.position.lineNumber}, Col ${event.position.column}`,
          );
        });
        editor.onMouseDown((event) => {
          if (
            event.target.type ===
            monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN
          ) {
            const line = event.target.position?.lineNumber;
            const group = groupsRef.current.groups.find(
              (entry) => entry.id === groupId,
            );
            const tab = group?.tabs.find(
              (entry) => entry.id === group.activeTabId,
            );
            if (line !== undefined && tab) {
              toggleBreakpoint(tab.relativePath, line);
            }
          }
        });
        editor.onDidDispose(() => {
          editorsRef.current.delete(groupId);
          breakpointCollectionsRef.current.delete(groupId);
          pausedCollectionsRef.current.delete(groupId);
        });
        refreshDecorations();
        applyPendingJump(groupId);
      },
    [
      registerLspProviders,
      syncExtensionLanguageProviders,
      syncExtensionSnippets,
      syncExtensionColorThemes,
      toggleBreakpoint,
      refreshDecorations,
      applyPendingJump,
    ],
  );

  const handleEditorChange = useCallback(
    (groupId: string) =>
      (value: string | undefined): void => {
        if (value === undefined) return;
        const group = groupsRef.current.groups.find(
          (entry) => entry.id === groupId,
        );
        const tab = group?.tabs.find((entry) => entry.id === group.activeTabId);
        if (!tab || value === tab.content) return;
        setGroups((state) => updateTabContent(state, tab.id, value));
        lspSyncChange(tab.relativePath, value);
      },
    [lspSyncChange],
  );

  // 📡 Subscriptions: watcher, polling, LSP, debug

  const checkExternal = useCallback(async (tab: TabState): Promise<void> => {
    const snapshot = await window.touwa.file
      .stat(tab.relativePath)
      .catch(() => null);
    if (snapshot === null) return;
    const current = findTab(groupsRef.current, tab.relativePath)?.tab;
    if (!current) return;
    if (
      snapshot.mtimeMs === current.savedMtimeMs &&
      snapshot.hash === current.savedHash
    ) {
      return;
    }
    if (isDirty(current)) {
      setGroups((state) => markTabExternalChanged(state, current.id));
    } else {
      setGroups((state) =>
        reloadTab(state, current.id, snapshot.content, snapshot),
      );
    }
  }, []);

  useEffect(() => {
    const offChanged = window.touwa.workspace.onChanged(({ relativePath }) => {
      void refreshRootEntries();
      const found = findTab(groupsRef.current, relativePath);
      if (found) void checkExternal(found.tab);
    });
    const offDiagnostics = window.touwa.lsp.onDiagnostics((event) => {
      setLspDiagnostics((current) => {
        const next = new Map(current);
        next.set(event.relativePath, event.diagnostics);
        return next;
      });
    });
    const offExtensionDiagnostics =
      window.touwa.extensions.onDiagnosticsChange((event) => {
        setExtensionDiagnostics((current) => {
          const next = new Map(current);
          next.set(
            `${event.scope}:${event.extensionId}`,
            event.collections.flatMap((collection) =>
              collection.diagnostics.map((item) => ({
                relativePath: item.relativePath,
                line: item.line,
                column: item.column,
                severity: item.severity,
                code: item.code,
                message: item.message,
                source: item.source || collection.name,
              })),
            ),
          );
          return next;
        });
      });
    const offDebugState = window.touwa.debug.onState((event) => {
      debugActiveRef.current = event.status !== "terminated";
      if (
        event.status === "paused" &&
        event.frames &&
        event.frames.length > 0
      ) {
        const frame = event.frames[0];
        if (frame.relativePath !== "") {
          setPausedLocation({
            relativePath: frame.relativePath,
            line: frame.line,
          });
          void openFile(frame.relativePath, frame.line, frame.column);
        }
      } else if (event.status !== "paused") {
        setPausedLocation(null);
      }
    });
    const interval = setInterval(() => {
      for (const tab of groupsRef.current.groups.flatMap(
        (group) => group.tabs,
      )) {
        void checkExternal(tab);
      }
    }, 5000);
    return () => {
      offChanged();
      offDiagnostics();
      offExtensionDiagnostics();
      offDebugState();
      clearInterval(interval);
    };
  }, [checkExternal, openFile, refreshRootEntries]);

  // ⚙️ Settings

  // 💡 Load even before a folder opens so the user color theme
  // applies from startup; reload on workspace switch for the
  // workspace layer.
  useEffect(() => {
    void window.touwa.settings
      .get()
      .then(setSettings)
      .catch(() => setSettings(null));
  }, [root]);

  const effective = settings?.effective ?? {};
  const fontSizeValue = effective["editor.fontSize"];
  const fontSize = typeof fontSizeValue === "number" ? fontSizeValue : 14;
  const tabSizeValue = effective["editor.tabSize"];
  const tabSize = typeof tabSizeValue === "number" ? tabSizeValue : 2;
  const fontFamilyValue = effective["editor.fontFamily"];
  const fontFamily =
    typeof fontFamilyValue === "string" && fontFamilyValue !== ""
      ? fontFamilyValue
      : undefined;
  const wordWrap: "on" | "off" =
    effective["editor.wordWrap"] === "on" ? "on" : "off";
  const minimapEnabled = effective["editor.minimap.enabled"] === true;
  const providedColorThemes = useMemo(
    () => [...extensionColorThemes.values()].flat(),
    [extensionColorThemes],
  );
  const providedIconThemes = useMemo(
    () => [...extensionIconThemes.values()].flat(),
    [extensionIconThemes],
  );
  const selectedColorThemeId =
    typeof effective["workbench.colorTheme"] === "string"
      ? effective["workbench.colorTheme"]
      : "touwa-dark";
  const extensionColorTheme =
    providedColorThemes.find((theme) => theme.id === selectedColorThemeId) ??
    null;
  const colorTheme =
    extensionColorTheme === null
      ? resolveColorTheme(selectedColorThemeId)
      : (COLOR_THEMES.find(
          (theme) => theme.monacoBase === extensionColorTheme.monacoBase,
        ) ?? COLOR_THEMES[0]);
  const activeColorThemeId =
    extensionColorTheme === null
      ? colorTheme.id
      : monacoThemeIdFor(extensionColorTheme.id);
  const selectedIconThemeId =
    typeof effective["workbench.iconTheme"] === "string"
      ? effective["workbench.iconTheme"]
      : DEFAULT_ICON_THEME_ID;
  const activeIconTheme =
    providedIconThemes.find((theme) => theme.id === selectedIconThemeId) ??
    null;

  // 🎨 Mirror the active theme onto the document for the CSS
  // variables; Monaco receives the matching id through the theme prop.
  // 💡 拡張テーマは検証済みの色だけをCSS変数へ上書きし、切替・無効化
  // 💡 時は上書きを外して組み込みテーマへ戻す。
  useEffect(() => {
    const rootElement = document.documentElement;
    rootElement.dataset.colorTheme = colorTheme.id;
    rootElement.style.colorScheme =
      extensionColorTheme?.colorScheme ?? colorTheme.colorScheme;
    if (extensionColorTheme !== null) {
      for (const [key, variable] of Object.entries(
        EXTENSION_THEME_CSS_VARIABLES,
      )) {
        const color = extensionColorTheme.colors[key];
        if (color !== undefined) rootElement.style.setProperty(variable, color);
      }
      syncExtensionColorThemes();
      monacoRef.current?.editor.setTheme(activeColorThemeId);
    }
    return () => {
      for (const variable of Object.values(EXTENSION_THEME_CSS_VARIABLES)) {
        rootElement.style.removeProperty(variable);
      }
    };
  }, [
    activeColorThemeId,
    colorTheme,
    extensionColorTheme,
    syncExtensionColorThemes,
  ]);

  // 🎛️ Commands and keyboard

  const showPane = useCallback((id: PaneId): void => {
    setPane(id);
    setSidebarVisible(true);
  }, []);

  const showPanel = useCallback((id: PanelId): void => {
    setPanelTab(id);
  }, []);

  const togglePanel = useCallback((id: PanelId): void => {
    setPanelTab((current) => (current === id ? null : id));
  }, []);

  const openQuickOpen = useCallback(async (): Promise<void> => {
    if (root === null) {
      setStatus("Open a folder first");
      return;
    }
    try {
      setQuickOpenFiles(await window.touwa.workspace.files());
      setQuickOpenOpen(true);
    } catch (error) {
      setStatus(errorMessage(error));
    }
  }, [root]);

  const goToLine = useCallback((): void => {
    const group = activeGroup(groupsRef.current);
    if (!group) return;
    const editor = editorsRef.current.get(group.id);
    if (!editor) return;
    editor.focus();
    void editor.getAction("editor.action.gotoLine")?.run();
  }, []);

  const commands = useMemo<PaletteCommand[]>(
    () => [
      {
        id: "open-folder",
        title: "File: Open Folder",
        run: () => void openWorkspace(),
      },
      {
        id: "quick-open",
        title: "Go to File...",
        shortcut: "Ctrl+P",
        run: () => void openQuickOpen(),
      },
      {
        id: "go-to-line",
        title: "Go to Line...",
        shortcut: "Ctrl+G",
        run: goToLine,
      },
      {
        id: "save",
        title: "File: Save",
        shortcut: "Ctrl+S",
        run: () => void saveActive(),
      },
      {
        id: "save-all",
        title: "File: Save All",
        shortcut: "Ctrl+Shift+S",
        run: () => void saveAll(),
      },
      {
        id: "close-tab",
        title: "View: Close Editor",
        shortcut: "Ctrl+W",
        run: closeActiveTab,
      },
      {
        id: "split-right",
        title: "View: Split Editor Right",
        run: () => setGroups((state) => splitActiveTabRight(state)),
      },
      {
        id: "toggle-sidebar",
        title: "View: Toggle Sidebar",
        shortcut: "Ctrl+B",
        run: () => setSidebarVisible((visible) => !visible),
      },
      {
        id: "toggle-panel",
        title: "View: Toggle Panel",
        shortcut: "Ctrl+J",
        run: () =>
          setPanelTab((current) => (current === null ? "problems" : null)),
      },
      {
        id: "show-explorer",
        title: "View: Show Explorer",
        shortcut: "Ctrl+Shift+E",
        run: () => showPane("explorer"),
      },
      {
        id: "show-search",
        title: "View: Show Search",
        shortcut: "Ctrl+Shift+F",
        run: () => showPane("search"),
      },
      {
        id: "show-git",
        title: "View: Show Source Control",
        shortcut: "Ctrl+Shift+G",
        run: () => showPane("git"),
      },
      {
        id: "show-problems",
        title: "View: Show Problems",
        shortcut: "Ctrl+Shift+M",
        run: () => showPanel("problems"),
      },
      {
        id: "show-tasks",
        title: "View: Show Tasks",
        run: () => showPanel("tasks"),
      },
      {
        id: "show-terminal",
        title: "View: Show Terminal",
        shortcut: "Ctrl+`",
        run: () => togglePanel("terminal"),
      },
      {
        id: "show-debug",
        title: "View: Show Debug",
        shortcut: "Ctrl+Shift+D",
        run: () => showPane("debug"),
      },
      {
        id: "show-extensions",
        title: "View: Show Extensions",
        shortcut: "Ctrl+Shift+X",
        run: () => showPane("extensions"),
      },
      {
        id: "show-settings",
        title: "Preferences: Open Settings",
        shortcut: "Ctrl+,",
        run: () => showPane("settings"),
      },
      ...COLOR_THEMES.map((theme) => ({
        id: `color-theme-${theme.id}`,
        title: `Preferences: Color Theme — ${theme.label}`,
        run: () => {
          void window.touwa.settings
            .set("workbench.colorTheme", theme.id)
            .then(setSettings)
            .catch((error: unknown) => setStatus(errorMessage(error)));
        },
      })),
      ...providedColorThemes.map((theme) => ({
        id: `color-theme-${theme.id}`,
        title: `Preferences: Color Theme — ${theme.label}（${theme.extensionId}）`,
        run: () => {
          void window.touwa.settings
            .set("workbench.colorTheme", theme.id)
            .then(setSettings)
            .catch((error: unknown) => setStatus(errorMessage(error)));
        },
      })),
      {
        id: "icon-theme-default",
        title: "Preferences: File Icon Theme — Touwa Default",
        run: () => {
          void window.touwa.settings
            .set("workbench.iconTheme", DEFAULT_ICON_THEME_ID)
            .then(setSettings)
            .catch((error: unknown) => setStatus(errorMessage(error)));
        },
      },
      ...providedIconThemes.map((theme) => ({
        id: `icon-theme-${theme.id}`,
        title: `Preferences: File Icon Theme — ${theme.label}（${theme.extensionId}）`,
        run: () => {
          void window.touwa.settings
            .set("workbench.iconTheme", theme.id)
            .then(setSettings)
            .catch((error: unknown) => setStatus(errorMessage(error)));
        },
      })),
      {
        id: "reload",
        title: "File: Reload from Disk",
        run: () => void reloadActive(),
      },
    ],
    [
      openWorkspace,
      openQuickOpen,
      goToLine,
      saveActive,
      saveAll,
      closeActiveTab,
      showPane,
      showPanel,
      togglePanel,
      reloadActive,
      providedColorThemes,
      providedIconThemes,
    ],
  );

  workbenchCommandsRef.current = commands;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (paletteOpenRef.current || quickOpenOpenRef.current) return;
      if (event.key === "F1") {
        event.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if (!event.ctrlKey && !event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === "p" && !event.shiftKey) {
        event.preventDefault();
        void openQuickOpen();
      } else if (key === "s" && event.shiftKey) {
        event.preventDefault();
        void saveAll();
      } else if (key === "s") {
        event.preventDefault();
        void saveActive();
      } else if (key === "w") {
        event.preventDefault();
        closeActiveTab();
      } else if (key === "b") {
        event.preventDefault();
        setSidebarVisible((visible) => !visible);
      } else if (key === "tab") {
        event.preventDefault();
        setGroups((state) => activateNextTab(state, event.shiftKey ? -1 : 1));
      } else if (key === "e" && event.shiftKey) {
        event.preventDefault();
        showPane("explorer");
      } else if (key === "f" && event.shiftKey) {
        event.preventDefault();
        showPane("search");
      } else if (key === "g" && event.shiftKey) {
        event.preventDefault();
        showPane("git");
      } else if (key === "m" && event.shiftKey) {
        event.preventDefault();
        showPanel("problems");
      } else if (key === "j") {
        event.preventDefault();
        setPanelTab((current) => (current === null ? "problems" : null));
      } else if (key === "g") {
        event.preventDefault();
        goToLine();
      } else if (key === "d" && event.shiftKey) {
        event.preventDefault();
        showPane("debug");
      } else if (key === "x" && event.shiftKey) {
        event.preventDefault();
        showPane("extensions");
      } else if (key === ",") {
        event.preventDefault();
        showPane("settings");
      } else if (key === "`") {
        event.preventDefault();
        togglePanel("terminal");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openQuickOpen, saveAll, saveActive, closeActiveTab, showPane, showPanel, togglePanel, goToLine]);

  // 🧩 拡張のキーバインド。本体が使うキーは Main 側で登録を拒否して
  // 💡 いるため競合しない。複数拡張で重なった場合は先に登録された
  // 💡 ものが優先され、実行は Main 側で再検証される。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (paletteOpenRef.current || quickOpenOpenRef.current) return;
      if (event.repeat) return;
      const named: Record<string, string> = {
        " ": "space",
        esc: "escape",
        arrowup: "up",
        arrowdown: "down",
        arrowleft: "left",
        arrowright: "right",
      };
      const rawKey = event.key.toLowerCase();
      const key = named[rawKey] ?? rawKey;
      const modifiers = [
        event.ctrlKey ? "ctrl" : null,
        event.metaKey ? "meta" : null,
        event.altKey ? "alt" : null,
        event.shiftKey ? "shift" : null,
      ].filter((modifier) => modifier !== null);
      const chord = [...modifiers, key].join("+");
      const active = document.activeElement;
      const inEditor =
        active instanceof HTMLElement &&
        active.closest(".monaco-editor") !== null;
      const inFormField =
        active instanceof HTMLElement &&
        !inEditor &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable);
      if (inFormField) return;
      for (const entry of extensionKeybindingsRef.current.values()) {
        for (const registration of entry.registrations) {
          for (const binding of registration.bindings) {
            if (binding.key !== chord) continue;
            if (binding.when === "editorFocus" && !inEditor) continue;
            event.preventDefault();
            void window.touwa.extensions
              .runKeybinding(
                entry.scope,
                entry.extensionId,
                registration.id,
                binding.id,
              )
              .then(() => setStatus(`Ran ${binding.command}`))
              .catch((error: unknown) =>
                setStatus(errorMessage(error)),
              );
            return;
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // 🎨 Layout

  const diagnosticCounts = useMemo(() => {
    let errors = 0;
    let warnings = 0;
    const all = [
      ...[...lspDiagnostics.values()].flat(),
      ...[...extensionDiagnostics.values()].flat(),
    ];
    for (const diagnostic of all) {
      if (diagnostic.severity === "error") errors += 1;
      else if (diagnostic.severity === "warning") warnings += 1;
    }
    return { errors, warnings };
  }, [lspDiagnostics, extensionDiagnostics]);

  // 💡 サッシュのドラッグでサイドバー幅とパネル高さを変える。
  const startResize = (
    event: React.MouseEvent,
    kind: "sidebar" | "panel",
  ): void => {
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = sidebarWidth;
    const startHeight = panelHeight;
    const onMove = (move: MouseEvent): void => {
      if (kind === "sidebar") {
        setSidebarWidth(
          Math.min(520, Math.max(170, startWidth + move.clientX - startX)),
        );
      } else {
        setPanelHeight(
          Math.min(560, Math.max(90, startHeight + startY - move.clientY)),
        );
      }
    };
    const onUp = (): void => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  // 💡 パネル開閉やリサイズでエディタ領域が変わったら Monaco を再配置する。
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      for (const editor of editorsRef.current.values()) {
        editor.layout();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [panelTab, panelHeight, sidebarWidth, sidebarVisible]);

  const answerNotification = (
    notification: (typeof notifications)[number],
    actionIndex: number | null,
  ): void => {
    setNotifications((current) =>
      current.filter((entry) => entry !== notification),
    );
    if (notification.id === 0) return;
    void window.touwa.extensions
      .notificationResult(notification.id, actionIndex)
      .catch((error: unknown) => setStatus(errorMessage(error)));
  };

  const allBreakpoints = (): DebugBreakpoint[] =>
    [...breakpointsRef.current.entries()].flatMap(([relativePath, lines]) =>
      lines.map((line) => ({ relativePath, line })),
    );

  return (
    <div className="app">
      <header className="titlebar">
        <div className="titlebar-left">
          <span className="app-logo" title="Touwa Editor">
            <Icon name="logo" size={18} />
          </span>
          <button
            className="icon-button"
            title="Open Folder"
            aria-label="Open Folder"
            onClick={() => void openWorkspace()}
          >
            <Icon name="folder-open" size={16} />
          </button>
        </div>
        <button
          className="titlebar-search"
          title="Go to File (Ctrl+P)"
          onClick={() => void openQuickOpen()}
        >
          <Icon name="search" size={13} />
          <span>
            {root !== null ? baseNameOf(root) : "Touwa Editor"}
          </span>
        </button>
        <div className="titlebar-actions">
          <button
            className="icon-button"
            title="Split Right"
            aria-label="Split Right"
            onClick={() => setGroups((state) => splitActiveTabRight(state))}
          >
            <Icon name="split" size={16} />
          </button>
          <button
            className="icon-button"
            title="Command Palette (F1)"
            aria-label="Command Palette"
            onClick={() => setPaletteOpen(true)}
          >
            <Icon name="terminal" size={16} />
          </button>
          <button
            className={
              "icon-button" + (sidebarVisible ? " toggled" : "")
            }
            title="Toggle Sidebar (Ctrl+B)"
            aria-label="Toggle Sidebar"
            onClick={() => setSidebarVisible((visible) => !visible)}
          >
            <Icon name="layout-sidebar" size={16} />
          </button>
          <button
            className={"icon-button" + (panelTab !== null ? " toggled" : "")}
            title="Toggle Panel (Ctrl+J)"
            aria-label="Toggle Panel"
            onClick={() =>
              setPanelTab((current) =>
                current === null ? "problems" : null,
              )
            }
          >
            <Icon name="layout-panel" size={16} />
          </button>
        </div>
      </header>
      <div className="workbench">
        <nav className="activity">
          {ACTIVITY.map((item) => (
            <button
              key={item.id}
              title={item.title}
              aria-label={item.title}
              className={
                pane === item.id && sidebarVisible
                  ? "activity-button active"
                  : "activity-button"
              }
              onClick={() => {
                if (pane === item.id && sidebarVisible) {
                  setSidebarVisible(false);
                } else {
                  showPane(item.id);
                }
              }}
            >
              <Icon name={item.icon} size={24} />
              {item.id === "git" && gitChangeCount > 0 && (
                <span className="activity-badge">{gitChangeCount}</span>
              )}
            </button>
          ))}
          <div className="activity-spacer" />
          <button
            title="Settings (Ctrl+,)"
            aria-label="Settings"
            className={
              pane === "settings" && sidebarVisible
                ? "activity-button active"
                : "activity-button"
            }
            onClick={() => {
              if (pane === "settings" && sidebarVisible) {
                setSidebarVisible(false);
              } else {
                showPane("settings");
              }
            }}
          >
            <Icon name="gear" size={24} />
          </button>
        </nav>
        {sidebarVisible && (
          <>
          <aside
            className="sidebar"
            style={{ flexBasis: sidebarWidth, width: sidebarWidth }}
          >
            {pane === "explorer" &&
              (root !== null ? (
                <Explorer
                  key={explorerKey}
                  entries={entries}
                  iconTheme={activeIconTheme}
                  activePath={currentTab?.relativePath ?? null}
                  onOpenFile={(entry) => void openFile(entry.relativePath)}
                  onListDir={(dir) => window.touwa.workspace.listDir(dir)}
                  onCreateFile={(dir) => createEntry(dir, "file")}
                  onCreateDir={(dir) => createEntry(dir, "directory")}
                  onRename={renameEntry}
                  onDelete={deleteEntry}
                />
              ) : (
                <div>
                  <div className="pane-header">
                    <span>EXPLORER</span>
                  </div>
                  <p className="empty-note">
                    フォルダーが開かれていません。ファイルを見るにはワークスペースを開いてください。
                  </p>
                  <button
                    className="wide-button"
                    onClick={() => void openWorkspace()}
                  >
                    フォルダーを開く
                  </button>
                </div>
              ))}
            {pane === "search" && (
              <SearchPanel
                hasWorkspace={root !== null}
                onOpenFolder={() => void openWorkspace()}
                onSearch={(query, options) =>
                  window.touwa.workspace.search(query, options)
                }
                onReplaceAll={(query, replacement, options) =>
                  window.touwa.workspace.replace(query, replacement, options)
                }
                onOpenMatch={(match) =>
                  void openFile(match.relativePath, match.line, match.column)
                }
              />
            )}
            {pane === "git" && (
              <GitPanel
                hasWorkspace={root !== null}
                onOpenFolder={() => void openWorkspace()}
                onLoadStatus={() => window.touwa.git.status()}
                onLoadLog={(limit) => window.touwa.git.log(limit)}
                onOpenFile={(path) => void openFile(path)}
                onStage={(paths) => window.touwa.git.stage(paths)}
                onUnstage={(paths) => window.touwa.git.unstage(paths)}
                onDiscard={(paths) => window.touwa.git.discard(paths)}
                onCommit={(message) => window.touwa.git.commit(message)}
                onFetch={() => window.touwa.git.fetch()}
                onPull={() => window.touwa.git.pull()}
                onPush={() => window.touwa.git.push()}
              />
            )}
            {pane === "debug" && (
              <DebugPanel
                activePath={currentTab?.relativePath ?? null}
                onStart={async (script) => {
                  await window.touwa.debug.start(script, allBreakpoints());
                }}
                onAdapters={() => window.touwa.debug.adapters()}
                onStop={() => window.touwa.debug.stop()}
                onResume={() => window.touwa.debug.resume()}
                onStepOver={() => window.touwa.debug.stepOver()}
                onStepInto={() => window.touwa.debug.stepInto()}
                onStepOut={() => window.touwa.debug.stepOut()}
                onPause={() => window.touwa.debug.pause()}
                onState={(callback) => window.touwa.debug.onState(callback)}
                onOutput={(callback) => window.touwa.debug.onOutput(callback)}
                onFrameVariables={(frameIndex) =>
                  window.touwa.debug.frameVariables(frameIndex)
                }
                onVariables={(reference) =>
                  window.touwa.debug.variables(reference)
                }
                breakpoints={breakpoints}
                onOpenFile={(path, line) => void openFile(path, line)}
                onListExtensionDebugConfigurations={() =>
                  window.touwa.extensions.listDebugConfigurations()
                }
                onStartExtensionDebugConfiguration={async (
                  configuration,
                ) => {
                  await window.touwa.extensions.startDebugConfiguration(
                    configuration.scope,
                    configuration.extensionId,
                    configuration.id,
                    allBreakpoints(),
                  );
                }}
                onDebugConfigurationProvidersChange={(callback) =>
                  window.touwa.extensions.onDebugConfigurationProvidersChange(
                    callback,
                  )
                }
              />
            )}
            {pane === "extensions" && (
              <ExtensionsPanel
                onList={() => window.touwa.extensions.list()}
                onSetEnabled={(scope, id, enabled) =>
                  window.touwa.extensions.setEnabled(scope, id, enabled)
                }
                onRunCommand={(scope, id, command) =>
                  window.touwa.extensions.runCommand(scope, id, command)
                }
                onShowMessage={(extensionId, message) =>
                  setNotifications((current) =>
                    [
                      {
                        id: 0,
                        extensionId,
                        scope: "user" as const,
                        severity: "information" as const,
                        message,
                        actions: [],
                      },
                      ...current,
                    ].slice(0, 5),
                  )
                }
                onOutputChange={(callback) =>
                  window.touwa.extensions.onOutputChange(callback)
                }
                onTreeViewChange={(callback) =>
                  window.touwa.extensions.onTreeViewChange(callback)
                }
                onRunTreeItem={(scope, id, viewId, itemId) =>
                  window.touwa.extensions.runTreeItem(
                    scope,
                    id,
                    viewId,
                    itemId,
                  )
                }
                onWebviewChange={(callback) =>
                  window.touwa.extensions.onWebviewChange(callback)
                }
                onWebviewMessage={(callback) =>
                  window.touwa.extensions.onWebviewMessage(callback)
                }
                onWebviewMessageFromPanel={(scope, id, panelId, message) =>
                  window.touwa.extensions.webviewMessage(
                    scope,
                    id,
                    panelId,
                    message,
                  )
                }
              />
            )}
            {pane === "settings" && (
              <SettingsPanel
                result={settings}
                extensionColorThemes={providedColorThemes}
                extensionIconThemes={providedIconThemes}
                onSet={async (key, value) => {
                  setSettings(await window.touwa.settings.set(key, value));
                }}
                onReload={async () => {
                  setSettings(await window.touwa.settings.get());
                }}
              />
            )}
          </aside>
          <div
            className="sash sash-vertical"
            onMouseDown={(event) => startResize(event, "sidebar")}
          />
          </>
        )}
        <div className="editor-column">
        <main className="editor-area">
          {groups.groups.map((group) => {
            const groupTab =
              group.tabs.find((tab) => tab.id === group.activeTabId) ?? null;
            return (
              <section
                key={group.id}
                className={
                  "editor-group" +
                  (group.id === groups.activeGroupId ? " active" : "")
                }
                onMouseDown={() =>
                  setGroups((state) =>
                    state.activeGroupId === group.id
                      ? state
                      : { ...state, activeGroupId: group.id },
                  )
                }
              >
                <div className="tabs">
                  {group.tabs.map((tab) => (
                    <div
                      key={tab.id}
                      className={
                        "tab" + (tab.id === group.activeTabId ? " active" : "")
                      }
                      onClick={() =>
                        setGroups((state) =>
                          activateTab(state, group.id, tab.id),
                        )
                      }
                      onMouseDown={(event) => {
                        if (event.button === 1) {
                          event.preventDefault();
                          closeTabById(group.id, tab.id);
                        }
                      }}
                    >
                      <FileIcon name={tab.name} />
                      <span className="tab-name" title={tab.relativePath}>
                        {tab.name}
                      </span>
                      {tab.externalChanged && (
                        <span className="tab-conflict" title="外部で変更">
                          <Icon name="warning" size={12} />
                        </span>
                      )}
                      <span className="tab-action">
                        {isDirty(tab) && (
                          <span className="tab-dirty" title="未保存">
                            ●
                          </span>
                        )}
                        <button
                          className="tab-close"
                          title="Close"
                          aria-label={`Close ${tab.name}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            closeTabById(group.id, tab.id);
                          }}
                        >
                          <Icon name="close" size={13} />
                        </button>
                      </span>
                    </div>
                  ))}
                  {groups.groups.length > 1 && (
                    <button
                      className="group-close"
                      title="Close Group"
                      onClick={() =>
                        setGroups((state) => closeGroup(state, group.id))
                      }
                    >
                      ×
                    </button>
                  )}
                </div>
                {groupTab && (
                  <div className="breadcrumbs" title={groupTab.relativePath}>
                    {groupTab.relativePath.split("/").map((segment, index, all) => (
                      <span key={`${index}-${segment}`} className="breadcrumb">
                        {index === all.length - 1 && (
                          <FileIcon name={segment} />
                        )}
                        <span>{segment}</span>
                        {index < all.length - 1 && (
                          <Icon name="chevron-right" size={12} />
                        )}
                      </span>
                    ))}
                  </div>
                )}
                {groupTab?.externalChanged && (
                  <div className="conflict-banner">
                    <span>
                      このファイルは外部で変更されました。未保存の変更があります。
                    </span>
                    <button onClick={() => void reloadActive()}>再読込</button>
                    <button onClick={() => void overwriteActive()}>
                      上書き保存
                    </button>
                  </div>
                )}
                {groupTab ? (
                  <div className="editor-host">
                  <Editor
                    path={groupTab.relativePath}
                    language={languageForPath(groupTab.relativePath)}
                    value={groupTab.content}
                    theme={activeColorThemeId}
                    onChange={handleEditorChange(group.id)}
                    onMount={handleEditorMount(group.id)}
                    options={{
                      fontSize,
                      fontFamily,
                      tabSize,
                      wordWrap,
                      minimap: { enabled: minimapEnabled },
                      glyphMargin: true,
                      automaticLayout: true,
                      multiCursorModifier: "ctrlCmd",
                      find: {
                        addExtraSpaceOnTop: false,
                        autoFindInSelection: "never",
                        seedSearchStringFromSelection: "selection",
                      },
                    }}
                  />
                  </div>
                ) : (
                  <div className="welcome">
                    <div className="welcome-columns">
                      <div className="welcome-start">
                        <h1>Touwa Editor</h1>
                        <p className="welcome-subtitle">
                          Editing evolved
                        </p>
                        <h2>Start</h2>
                        <button
                          className="welcome-link"
                          onClick={() => void openWorkspace()}
                        >
                          <Icon name="folder-open" size={16} /> Open Folder...
                        </button>
                        <button
                          className="welcome-link"
                          onClick={() => void openQuickOpen()}
                        >
                          <Icon name="files" size={16} /> Go to File...
                        </button>
                        <button
                          className="welcome-link"
                          onClick={() => setPaletteOpen(true)}
                        >
                          <Icon name="terminal" size={16} /> Command Palette...
                        </button>
                        <button
                          className="welcome-link"
                          onClick={() => showPane("settings")}
                        >
                          <Icon name="gear" size={16} /> Settings
                        </button>
                      </div>
                      <div className="welcome-shortcuts">
                        <h2>Keyboard Shortcuts</h2>
                        <table>
                          <tbody>
                            <tr><td>Go to File</td><td><kbd>Ctrl</kbd>+<kbd>P</kbd></td></tr>
                            <tr><td>Command Palette</td><td><kbd>F1</kbd></td></tr>
                            <tr><td>Search</td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd></td></tr>
                            <tr><td>Source Control</td><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>G</kbd></td></tr>
                            <tr><td>Terminal</td><td><kbd>Ctrl</kbd>+<kbd>`</kbd></td></tr>
                            <tr><td>Toggle Sidebar</td><td><kbd>Ctrl</kbd>+<kbd>B</kbd></td></tr>
                            <tr><td>Toggle Panel</td><td><kbd>Ctrl</kbd>+<kbd>J</kbd></td></tr>
                            <tr><td>Settings</td><td><kbd>Ctrl</kbd>+<kbd>,</kbd></td></tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </main>
        {panelTab !== null && (
          <section className="bottom-panel" style={{ height: panelHeight }}>
            <div
              className="sash sash-horizontal"
              onMouseDown={(event) => startResize(event, "panel")}
            />
            <div className="panel-header">
              {PANEL_TABS.map((tab) => (
                <button
                  key={tab.id}
                  className={
                    "panel-tab" + (panelTab === tab.id ? " active" : "")
                  }
                  onClick={() => setPanelTab(tab.id)}
                >
                  {tab.title}
                  {tab.id === "problems" &&
                    diagnosticCounts.errors + diagnosticCounts.warnings > 0 && (
                      <span className="panel-count">
                        {diagnosticCounts.errors + diagnosticCounts.warnings}
                      </span>
                    )}
                </button>
              ))}
              <button
                className="icon-button panel-close"
                title="Close Panel"
                aria-label="Close Panel"
                onClick={() => setPanelTab(null)}
              >
                <Icon name="close" size={14} />
              </button>
            </div>
            <div className="panel-body">
          {panelTab === "problems" && (
            <ProblemsPanel
              hasWorkspace={root !== null}
              onOpenFolder={() => void openWorkspace()}
              lspDiagnostics={lspDiagnostics}
              extensionDiagnostics={[...extensionDiagnostics.values()].flat()}
              onRunDiagnostics={() => window.touwa.diagnostics.run()}
              onJumpTo={(path, line, column) =>
                void openFile(path, line, column)
              }
            />
          )}
          {panelTab === "tasks" && (
            <TasksPanel
              hasWorkspace={root !== null}
              onOpenFolder={() => void openWorkspace()}
              onListTasks={() => window.touwa.tasks.list()}
              onRunTask={(label) => window.touwa.tasks.run(label)}
              onStopTask={(label) => window.touwa.tasks.stop(label)}
              onListExtensionTasks={() =>
                window.touwa.extensions.listTasks()
              }
              onRunExtensionTask={(task) =>
                window.touwa.extensions.runTask(
                  task.scope,
                  task.extensionId,
                  task.id,
                )
              }
              onStopExtensionTask={(task) =>
                window.touwa.extensions.stopTask(
                  task.scope,
                  task.extensionId,
                  task.id,
                )
              }
              onTaskProvidersChange={(callback) =>
                window.touwa.extensions.onTaskProvidersChange(callback)
              }
            />
          )}
          {panelTab === "terminal" && (
            <TerminalPanel
              hasWorkspace={root !== null}
              onOpenFolder={() => void openWorkspace()}
              onStart={() => window.touwa.terminal.start()}
              onWrite={(id, data) => window.touwa.terminal.write(id, data)}
              onKill={(id) => window.touwa.terminal.kill(id)}
              onData={(callback) => window.touwa.terminal.onData(callback)}
              onExit={(callback) => window.touwa.terminal.onExit(callback)}
            />
          )}
            </div>
          </section>
        )}
        </div>
      </div>
      <footer className="statusbar">
        {gitBranch !== null && (
          <button
            className="status-item"
            title="Source Control"
            onClick={() => showPane("git")}
          >
            <Icon name="branch" size={13} /> {gitBranch}
            {gitChangeCount > 0 ? ` (${gitChangeCount})` : ""}
          </button>
        )}
        <button
          className="status-item"
          title="Problems (Ctrl+Shift+M)"
          onClick={() => showPanel("problems")}
        >
          <Icon name="error" size={13} /> {diagnosticCounts.errors}{" "}
          <Icon name="warning" size={13} /> {diagnosticCounts.warnings}
        </button>
        <span className="status-message">{status}</span>
        {[...extensionStatusItems.entries()].flatMap(([key, items]) =>
          items.map((item) =>
            item.command !== null ? (
              <button
                key={`${key}:${item.id}`}
                className="extension-status-item"
                title={item.tooltip || item.command}
                onClick={() => {
                  void window.touwa.extensions
                    .runStatusBarItem(item.scope, item.extensionId, item.id)
                    .then(() => setStatus(`Ran ${item.command}`))
                    .catch((error: unknown) =>
                      setStatus(errorMessage(error)),
                    );
                }}
              >
                {item.text}
              </button>
            ) : (
              <span
                key={`${key}:${item.id}`}
                className="extension-status-item"
                title={item.tooltip || undefined}
              >
                {item.text}
              </span>
            ),
          ),
        )}
        {unsavedCount > 0 && (
          <span className="status-item">{unsavedCount} unsaved</span>
        )}
        <span className="status-item">{cursor}</span>
        <span className="status-item">Spaces: {tabSize}</span>
        <span className="status-item">UTF-8</span>
        {currentTab && (
          <span className="status-item">
            {languageForPath(currentTab.relativePath)}
          </span>
        )}
      </footer>
      {paletteOpen && (
        <CommandPalette
          commands={commands}
          onClose={() => setPaletteOpen(false)}
        />
      )}
      {extensionQuickPick !== null && (
        <ExtensionQuickPick
          key={extensionQuickPick.requestId}
          request={extensionQuickPick}
          onResult={(indices) => {
            const requestId = extensionQuickPick.requestId;
            setExtensionQuickPick(null);
            void window.touwa.extensions
              .quickPickResult(requestId, indices)
              .catch((error: unknown) => setStatus(errorMessage(error)));
          }}
        />
      )}
      {extensionInputBox !== null && (
        <ExtensionInputBox
          key={extensionInputBox.requestId}
          request={extensionInputBox}
          onResult={(value) => {
            const requestId = extensionInputBox.requestId;
            setExtensionInputBox(null);
            void window.touwa.extensions
              .inputBoxResult(requestId, value)
              .catch((error: unknown) => setStatus(errorMessage(error)));
          }}
        />
      )}
      {notifications.length > 0 && (
        <div className="toast-stack" role="status">
          {notifications.map((notification, position) => (
            <div
              key={`${notification.id}-${position}`}
              className={`toast toast-${notification.severity}`}
            >
              <span className="toast-icon">
                <Icon
                  name={
                    notification.severity === "error"
                      ? "error"
                      : notification.severity === "warning"
                        ? "warning"
                        : "problems"
                  }
                  size={16}
                />
              </span>
              <div className="toast-body">
                <p>
                  <strong>{notification.extensionId}</strong>
                  {": "}
                  {notification.message}
                </p>
                {notification.actions.length > 0 && (
                  <span className="toast-actions">
                    {notification.actions.map((action, actionIndex) => (
                      <button
                        key={`${action.command}-${actionIndex}`}
                        onClick={() =>
                          answerNotification(notification, actionIndex)
                        }
                      >
                        {action.title}
                      </button>
                    ))}
                  </span>
                )}
              </div>
              <button
                className="icon-button"
                title="Dismiss"
                aria-label="Dismiss notification"
                onClick={() => answerNotification(notification, null)}
              >
                <Icon name="close" size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
      <ExtensionProgress
        items={extensionProgress}
        onCancel={(progressId) => {
          void window.touwa.extensions
            .cancelProgress(progressId)
            .catch((error: unknown) => setStatus(errorMessage(error)));
        }}
      />
      {quickOpenOpen && (
        <QuickOpen
          files={quickOpenFiles}
          onOpen={(path) => void openFile(path)}
          onClose={() => setQuickOpenOpen(false)}
        />
      )}
    </div>
  );
}
