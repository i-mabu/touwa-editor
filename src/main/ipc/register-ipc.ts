// 🔌 IPC registration.
//
// 💡 One handler per channel. Every argument is validated at runtime
// in Main — the renderer's types are never trusted — and every
// workspace operation is scoped to the workspace that the sending
// window opened. Terminals and the debug session are owned by the
// window that started them and are torn down when it goes away.

import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  safeStorage,
  type WebContents,
} from "electron";
import path from "node:path";
import { adapterForPath, loadDebugConfig } from "../debug/debug-config.ts";
import { dapDebugService } from "../debug/dap-debug-service.ts";
import {
  detectKnownAdapters,
  detectedAdapterForPath,
  noDebuggerMessage,
} from "../debug/known-adapters.ts";
import {
  debugService,
  isDebuggablePath,
  type DebugBreakpoint,
  type DebugFrame,
  type DebugHandlers,
} from "../debug/debug-service.ts";
import {
  runDiagnostics,
  type Diagnostic,
} from "../diagnostics/diagnostics-service.ts";
import {
  emitExtensionEvent,
  extensionKey,
  invokeExtensionCommand,
  invokeLanguageProviders,
  listExtensionDebugConfigurations,
  listExtensionTasks,
  runExtensionTask,
  startExtensionDebugConfiguration,
  stopExtensionTask,
  invokeStatusBarItem,
  invokeTreeItem,
  invokeKeybinding,
  deliverWebviewMessage,
  cancelProgress,
  resolveEditorRequest,
  resolveInputBox,
  resolveNotification,
  resolveQuickPick,
  loadEnabledExtensions,
  saveEnabledExtensions,
  startExtension,
  stateOf,
  stopExtension,
  stopExtensionsForOwner,
  type ExtensionBreakpoint,
  type ExtensionHostServices,
  type ExtensionInputBoxRequest,
  type ExtensionNotification,
  type ExtensionOutputChange,
  type ExtensionProgressItem,
  type ExtensionQuickPickRequest,
  type ExtensionStatusBarChange,
  type ExtensionTreeViewChange,
  type ExtensionWebviewChange,
  type ExtensionWebviewMessage,
  type ExtensionDiagnosticsChange,
  type ExtensionEditorRequest,
  type ExtensionLanguageProviderKind,
  type ExtensionLanguageProvidersChange,
  type ExtensionTaskProvidersChange,
  type ExtensionDebugConfigurationProvidersChange,
  type ExtensionSnippetsChange,
  type ExtensionKeybindingsChange,
  type ExtensionColorThemesChange,
  type ExtensionIconThemesChange,
} from "../extensions/extension-host-manager.ts";
import { createExtensionStorage } from "../extensions/extension-storage.ts";
import {
  scanExtensions,
  type ExtensionInfo,
} from "../extensions/extensions-service.ts";
import {
  commitChanges,
  discardChanges,
  fetchRemote,
  getGitLog,
  getGitStatus,
  pullChanges,
  pushChanges,
  stageFiles,
  unstageFiles,
} from "../git/git-service.ts";
import { lspService } from "../lsp/lsp-service.ts";
import {
  getEffectiveSettings,
  setUserSetting,
} from "../settings/settings-service.ts";
import { loadTasks, runTask, stopTask } from "../tasks/tasks-service.ts";
import { terminalService } from "../terminal/terminal-service.ts";
import {
  createWorkspaceEntry,
  deleteWorkspaceEntry,
  listDirectory,
  listWorkspace,
  listWorkspaceFiles,
  readWorkspaceFile,
  renameWorkspaceEntry,
  replaceInWorkspace,
  searchWorkspace,
  statWorkspaceFile,
  writeWorkspaceFile,
  type SearchOptions,
} from "../workspace/workspace-service.ts";
import { IPC_REQUEST_LIMIT_LIMITS } from "../../shared/ipc-request-limit-info.ts";
import {
  createWorkspaceWatcher,
  type WorkspaceChange,
} from "../workspace/watcher.ts";

const MAX_MUTATION_PATHS = IPC_REQUEST_LIMIT_LIMITS.mutationPaths;
const MAX_LOG_LIMIT = IPC_REQUEST_LIMIT_LIMITS.logLimit;
const MAX_BREAKPOINTS = IPC_REQUEST_LIMIT_LIMITS.breakpoints;
const MAX_LINE = IPC_REQUEST_LIMIT_LIMITS.maxLine;
const MAX_COLUMN = IPC_REQUEST_LIMIT_LIMITS.maxColumn;
const MAX_DOCUMENT_CHARS = IPC_REQUEST_LIMIT_LIMITS.documentChars;
const MAX_COMMIT_MESSAGE = IPC_REQUEST_LIMIT_LIMITS.commitMessageChars;

// 💡 所有ウィンドウごとのターミナル状態。出力や入力は保持しない。
type TerminalOwnerInfo = {
  ownerId: number;
  name: string;
  shell: string;
  mode: "pty" | "pipe";
  source: "user" | "extension";
  extensionId: string | null;
  scope: "user" | "workspace" | null;
};

type SenderState = {
  root: string | null;
  watcher: { close: () => void } | null;
  // 💡 拡張API（workbench.problems）へ返す問題の控え。所有ウィンドウ
  // 💡 ごとに分け、ワークスペース切替で捨てる。
  tscProblems: Diagnostic[];
  lspProblems: Map<string, Diagnostic[]>;
};

export function registerIpc(options: { userDataPath: string }): void {
  const userSettingsPath = path.join(options.userDataPath, "settings.json");
  const userExtensionsDir = path.join(options.userDataPath, "extensions");
  const enabledExtensionsPath = path.join(
    options.userDataPath,
    "extensions-enabled.json",
  );
  // 💡 設定・秘密情報は拡張ごとに分離してユーザーデータへ保管する。
  // 💡 秘密情報は OS の安全な保管で暗号化できる場合だけ保存し、
  // 💡 Linux の平文バックエンド（basic_text）では拒否する。
  const extensionStorage = createExtensionStorage({
    directory: path.join(options.userDataPath, "extension-storage"),
    cipher: {
      isAvailable: () => {
        if (!safeStorage.isEncryptionAvailable()) return false;
        if (process.platform === "linux") {
          const backend = safeStorage.getSelectedStorageBackend();
          return backend !== "basic_text" && backend !== "unknown";
        }
        return true;
      },
      encrypt: (plainText) => safeStorage.encryptString(plainText),
      decrypt: (cipherText) => safeStorage.decryptString(cipherText),
    },
  });

  const senders = new Map<number, SenderState>();
  const terminalOwners = new Map<string, TerminalOwnerInfo>();
  const lspDocOwners = new Map<string, Set<number>>();
  let debugOwner: number | null = null;
  let debugBackend: "builtin" | "dap" | null = null;
  // 💡 拡張API（workbench.debug）へ返すセッション状態の控え。
  // 💡 変数の値や出力は保持しない。
  let debugStatus: "idle" | "running" | "paused" | "terminated" = "idle";
  let debugReason: string | null = null;
  let debugFrames: DebugFrame[] = [];
  let debugScript: string | null = null;

  function resetDebugSessionState(): void {
    debugStatus = "idle";
    debugReason = null;
    debugFrames = [];
    debugScript = null;
  }

  function stateFor(sender: WebContents): SenderState {
    let state = senders.get(sender.id);
    if (state) return state;
    state = { root: null, watcher: null, tscProblems: [], lspProblems: new Map() };
    senders.set(sender.id, state);
    const senderId = sender.id;
    sender.once("destroyed", () => {
      const current = senders.get(senderId);
      if (current) {
        current.watcher?.close();
        senders.delete(senderId);
      }
      for (const [terminalId, owner] of [...terminalOwners]) {
        if (owner.ownerId === senderId) {
          terminalService.kill(terminalId);
          terminalOwners.delete(terminalId);
        }
      }
      for (const [relativePath, owners] of [...lspDocOwners]) {
        if (owners.delete(senderId) && owners.size === 0) {
          lspDocOwners.delete(relativePath);
          if (current?.root) {
            void lspService.closeDocument(current.root, relativePath);
          }
        }
      }
      stopExtensionsForOwner(senderId);
      if (debugOwner === senderId) {
        debugOwner = null;
        if (debugBackend === "dap") void dapDebugService.stop();
        else void debugService.stop();
        debugBackend = null;
        resetDebugSessionState();
      }
    });
    return state;
  }

  function requireRoot(sender: WebContents): string {
    const state = stateFor(sender);
    if (state.root === null) throw new Error("No workspace is open.");
    return state.root;
  }

  function sendTo(senderId: number, channel: string, payload: unknown): void {
    for (const window of BrowserWindow.getAllWindows()) {
      if (window.webContents.id === senderId && !window.isDestroyed()) {
        window.webContents.send(channel, payload);
      }
    }
  }

  // ✅ Argument validation helpers

  function asPath(value: unknown): string {
    if (typeof value !== "string") throw new Error("Invalid path.");
    return value;
  }

  function asSearchOptions(value: unknown): SearchOptions {
    if (typeof value !== "object" || value === null) {
      return { caseSensitive: false, regex: false };
    }
    const record = value as Record<string, unknown>;
    return {
      caseSensitive: record.caseSensitive === true,
      regex: record.regex === true,
    };
  }

  function asPathList(value: unknown): string[] {
    if (
      !Array.isArray(value) ||
      value.length > MAX_MUTATION_PATHS ||
      value.some((entry) => typeof entry !== "string")
    ) {
      throw new Error("Invalid path list.");
    }
    return value as string[];
  }

  function asLogLimit(value: unknown): number {
    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > MAX_LOG_LIMIT
    ) {
      throw new Error("Invalid log limit.");
    }
    return value;
  }

  function asPosition(
    line: unknown,
    column: unknown,
  ): { line: number; column: number } {
    if (
      typeof line !== "number" ||
      !Number.isInteger(line) ||
      line < 1 ||
      line > MAX_LINE ||
      typeof column !== "number" ||
      !Number.isInteger(column) ||
      column < 1 ||
      column > MAX_COLUMN
    ) {
      throw new Error("Invalid position.");
    }
    return { line, column };
  }

  function asBreakpoints(value: unknown): DebugBreakpoint[] {
    if (!Array.isArray(value) || value.length > MAX_BREAKPOINTS) {
      throw new Error("Invalid breakpoints.");
    }
    return value.map((entry) => {
      if (typeof entry !== "object" || entry === null) {
        throw new Error("Invalid breakpoints.");
      }
      const record = entry as Record<string, unknown>;
      if (
        typeof record.relativePath !== "string" ||
        typeof record.line !== "number" ||
        !Number.isInteger(record.line) ||
        record.line < 1 ||
        record.line > MAX_LINE
      ) {
        throw new Error("Invalid breakpoints.");
      }
      return { relativePath: record.relativePath, line: record.line };
    });
  }

  function asLines(value: unknown): number[] {
    if (
      !Array.isArray(value) ||
      value.length > MAX_BREAKPOINTS ||
      value.some(
        (entry) =>
          typeof entry !== "number" ||
          !Number.isInteger(entry) ||
          entry < 1 ||
          entry > MAX_LINE,
      )
    ) {
      throw new Error("Invalid breakpoints.");
    }
    return value as number[];
  }

  function asDocumentText(value: unknown): string {
    if (typeof value !== "string" || value.length > MAX_DOCUMENT_CHARS) {
      throw new Error("Invalid document text.");
    }
    return value;
  }

  // 📂 Workspace and files

  ipcMain.handle("workspace:open", async (event) => {
    const state = stateFor(event.sender);
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory"],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const root = result.filePaths[0];
    // 💡 List first, then swap the watcher, so a folder that cannot be
    // read never replaces a working workspace.
    const entries = await listWorkspace(root);
    state.watcher?.close();
    state.root = root;
    state.tscProblems = [];
    state.lspProblems.clear();
    const sender = event.sender;
    state.watcher = createWorkspaceWatcher(root, (change: WorkspaceChange) => {
      if (!sender.isDestroyed()) sender.send("workspace:changed", change);
      emitExtensionEvent(sender.id, {
        type: "didChangeFiles",
        relativePath: change.relativePath,
      });
    });
    emitExtensionEvent(sender.id, {
      type: "didChangeWorkspace",
      hasWorkspace: true,
    });
    return { root, entries };
  });

  ipcMain.handle("workspace:list", async (event) =>
    listWorkspace(requireRoot(event.sender)),
  );

  ipcMain.handle("workspace:listDir", async (event, relativeDir: unknown) =>
    listDirectory(requireRoot(event.sender), asPath(relativeDir)),
  );

  ipcMain.handle(
    "workspace:search",
    async (event, query: unknown, options: unknown) => {
      if (typeof query !== "string") throw new Error("Invalid query.");
      return searchWorkspace(
        requireRoot(event.sender),
        query,
        asSearchOptions(options),
      );
    },
  );

  ipcMain.handle(
    "workspace:replace",
    async (event, query: unknown, replacement: unknown, options: unknown) => {
      if (typeof query !== "string" || typeof replacement !== "string") {
        throw new Error("Invalid query.");
      }
      const result = await replaceInWorkspace(
        requireRoot(event.sender),
        query,
        replacement,
        asSearchOptions(options),
      );
      if (result.filesChanged > 0) {
        emitExtensionEvent(event.sender.id, { type: "didChangeFiles" });
      }
      return result;
    },
  );

  ipcMain.handle("workspace:files", async (event) =>
    listWorkspaceFiles(requireRoot(event.sender)),
  );

  ipcMain.handle(
    "workspace:create",
    async (event, relativePath: unknown, kind: unknown) => {
      if (kind !== "file" && kind !== "directory") {
        throw new Error("Invalid entry kind.");
      }
      const entry = await createWorkspaceEntry(
        requireRoot(event.sender),
        asPath(relativePath),
        kind,
      );
      emitExtensionEvent(event.sender.id, {
        type: "didCreateFiles",
        relativePath: asPath(relativePath),
      });
      return entry;
    },
  );

  ipcMain.handle(
    "workspace:rename",
    async (event, relativePath: unknown, newRelativePath: unknown) => {
      const entry = await renameWorkspaceEntry(
        requireRoot(event.sender),
        asPath(relativePath),
        asPath(newRelativePath),
      );
      emitExtensionEvent(event.sender.id, {
        type: "didRenameFiles",
        relativePath: asPath(relativePath),
        newRelativePath: asPath(newRelativePath),
      });
      return entry;
    },
  );

  ipcMain.handle("workspace:delete", async (event, relativePath: unknown) => {
    await deleteWorkspaceEntry(requireRoot(event.sender), asPath(relativePath));
    emitExtensionEvent(event.sender.id, {
      type: "didDeleteFiles",
      relativePath: asPath(relativePath),
    });
  });

  ipcMain.handle("file:read", async (event, relativePath: unknown) =>
    readWorkspaceFile(requireRoot(event.sender), asPath(relativePath)),
  );

  ipcMain.handle("file:stat", async (event, relativePath: unknown) =>
    statWorkspaceFile(requireRoot(event.sender), asPath(relativePath)),
  );

  ipcMain.handle(
    "file:write",
    async (
      event,
      relativePath: unknown,
      content: unknown,
      expected: unknown,
    ) => {
      if (typeof content !== "string") {
        throw new Error("Invalid file content.");
      }
      let expectedMtimeMs: number | undefined;
      if (typeof expected === "number") expectedMtimeMs = expected;
      else if (expected !== null && expected !== undefined) {
        throw new Error("Invalid expected mtime.");
      }
      const snapshot = await writeWorkspaceFile(
        requireRoot(event.sender),
        asPath(relativePath),
        content,
        expectedMtimeMs,
      );
      emitExtensionEvent(event.sender.id, {
        type: "didSaveTextDocument",
        relativePath: asPath(relativePath),
      });
      return snapshot;
    },
  );

  // 🌿 Git

  ipcMain.handle("git:status", async (event) =>
    getGitStatus(requireRoot(event.sender)),
  );

  ipcMain.handle("git:log", async (event, limit: unknown) =>
    getGitLog(requireRoot(event.sender), asLogLimit(limit)),
  );

  ipcMain.handle("git:stage", async (event, paths: unknown) =>
    stageFiles(requireRoot(event.sender), asPathList(paths)),
  );

  ipcMain.handle("git:unstage", async (event, paths: unknown) =>
    unstageFiles(requireRoot(event.sender), asPathList(paths)),
  );

  ipcMain.handle("git:discard", async (event, paths: unknown) =>
    discardChanges(requireRoot(event.sender), asPathList(paths)),
  );

  ipcMain.handle("git:commit", async (event, message: unknown) => {
    if (typeof message !== "string" || message.length > MAX_COMMIT_MESSAGE) {
      throw new Error("Invalid commit message.");
    }
    return commitChanges(requireRoot(event.sender), message);
  });

  ipcMain.handle("git:fetch", async (event) =>
    fetchRemote(requireRoot(event.sender)),
  );

  ipcMain.handle("git:pull", async (event) =>
    pullChanges(requireRoot(event.sender)),
  );

  ipcMain.handle("git:push", async (event) =>
    pushChanges(requireRoot(event.sender)),
  );

  // 🩺 Diagnostics, tasks, extensions, settings

  ipcMain.handle("diagnostics:run", async (event) => {
    const result = await runDiagnostics(requireRoot(event.sender));
    // 💡 問題の参照APIへ返すため、所有ウィンドウごとに控える。
    stateFor(event.sender).tscProblems = result.diagnostics;
    return result;
  });

  ipcMain.handle("tasks:list", async (event) =>
    loadTasks(requireRoot(event.sender)),
  );

  ipcMain.handle("tasks:run", async (event, label: unknown) => {
    if (typeof label !== "string") throw new Error("Invalid task label.");
    return runTask(requireRoot(event.sender), label);
  });

  ipcMain.handle("tasks:stop", async (event, label: unknown) => {
    if (typeof label !== "string") throw new Error("Invalid task label.");
    requireRoot(event.sender);
    return stopTask(label);
  });

  // 🧩 Extension Host: 明示的に有効化された拡張だけを子プロセスで実行する。
  // 💡 terminal.create / debug.start の実体は所有ウィンドウの
  // 💡 ターミナル・デバッグ所有権と同じ経路で扱う。
  function extensionServices(sender: WebContents): ExtensionHostServices {
    const senderId = sender.id;
    return {
      createTerminal: async ({
        name,
        extensionId,
        scope,
        workspaceRoot,
        onData,
        onExit,
      }) => {
        const result = await terminalService.start(workspaceRoot, {
          onData: (dataEvent) => {
            onData(dataEvent.text);
            if (!sender.isDestroyed()) {
              sender.send("terminal:data", dataEvent);
            }
          },
          onExit: (exitEvent) => {
            terminalOwners.delete(exitEvent.id);
            onExit();
            if (!sender.isDestroyed()) {
              sender.send("terminal:exit", exitEvent);
            }
          },
        });
        terminalOwners.set(result.id, {
          ownerId: senderId,
          name,
          shell: result.shell,
          mode: result.mode,
          source: "extension",
          extensionId,
          scope,
        });
        return result;
      },
      writeTerminal: (id, data) => {
        if (terminalOwners.get(id)?.ownerId !== senderId) return false;
        return terminalService.write(id, data);
      },
      disposeTerminal: (id) => {
        if (terminalOwners.get(id)?.ownerId !== senderId) return false;
        terminalOwners.delete(id);
        return terminalService.kill(id);
      },
      startDebugging: async ({
        workspaceRoot,
        relativePath,
        breakpoints,
        adapterId,
      }) => {
        // 💡 拡張起動後にワークスペースが切り替わっていたら開始しない。
        if (stateFor(sender).root !== workspaceRoot) {
          throw new Error(
            "ワークスペースが切り替わっているためデバッグを開始できません。",
          );
        }
        const backend = await startDebugSession(
          sender,
          workspaceRoot,
          relativePath,
          breakpoints as ExtensionBreakpoint[],
          adapterId ?? null,
        );
        return { backend };
      },
      stopDebugging: () => stopDebugSession(sender),
      getAppVersion: () => app.getVersion(),
      getAppSettings: async ({ workspaceRoot }) => {
        // 💡 拡張起動後にワークスペースが切り替わっていたら参照しない。
        if (stateFor(sender).root !== workspaceRoot) {
          throw new Error(
            "ワークスペースが切り替わっているため本体設定を参照できません。",
          );
        }
        const result = await getEffectiveSettings(
          userSettingsPath,
          workspaceRoot,
        );
        return result.effective;
      },
      getTerminals: async ({ workspaceRoot }) => {
        // 💡 拡張起動後にワークスペースが切り替わっていたら参照しない。
        if (stateFor(sender).root !== workspaceRoot) {
          throw new Error(
            "ワークスペースが切り替わっているためターミナルを参照できません。",
          );
        }
        return [...terminalOwners.entries()]
          .filter(([, owner]) => owner.ownerId === senderId)
          .map(([id, owner]) => ({
            id,
            name: owner.name,
            shell: owner.shell,
            mode: owner.mode,
            source: owner.source,
            extensionId: owner.extensionId,
            scope: owner.scope,
          }));
      },
      getDebugSession: async ({ workspaceRoot }) => {
        // 💡 拡張起動後にワークスペースが切り替わっていたら参照しない。
        // 💡 他のウィンドウが所有するセッションも見せない。
        if (stateFor(sender).root !== workspaceRoot) {
          throw new Error(
            "ワークスペースが切り替わっているためデバッグセッションを参照できません。",
          );
        }
        if (debugOwner !== senderId || debugBackend === null) {
          return {
            active: false,
            backend: null,
            status: "idle",
            reason: null,
            relativePath: null,
            frames: [],
          };
        }
        return {
          active:
            debugStatus !== "terminated" && activeDebugService().running,
          backend: debugBackend,
          status: debugStatus,
          reason: debugReason,
          relativePath: debugScript,
          frames: debugFrames.map((frame) => ({
            name: frame.name,
            relativePath: frame.relativePath,
            line: frame.line,
            column: frame.column,
          })),
        };
      },
      getProblems: async ({ workspaceRoot }) => {
        // 💡 拡張起動後にワークスペースが切り替わっていたら参照しない。
        // 💡 他のウィンドウの問題も見せない。拡張の診断はマネージャー側。
        const state = stateFor(sender);
        if (state.root !== workspaceRoot) {
          throw new Error(
            "ワークスペースが切り替わっているため問題を参照できません。",
          );
        }
        return [
          ...state.tscProblems,
          ...[...state.lspProblems.values()].flat(),
        ].map((problem) => ({ ...problem }));
      },
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        if (stateFor(sender).root !== workspaceRoot) {
          throw new Error(
            "ワークスペースが切り替わっているためワークベンチを参照・実行できません。",
          );
        }
      },
    };
  }

  function extensionStartOptions(
    sender: WebContents,
    info: ExtensionInfo,
    extensionDir: string,
  ) {
    return {
      info,
      extensionDir,
      workspaceRoot: stateFor(sender).root,
      ownerId: sender.id,
      onNotification: (notification: ExtensionNotification) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:notification", notification);
        }
      },
      onStatusBarChange: (change: ExtensionStatusBarChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:statusBar", change);
        }
      },
      onQuickPick: (request: ExtensionQuickPickRequest | null) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:quickPick", request);
        }
      },
      onInputBox: (request: ExtensionInputBoxRequest | null) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:inputBox", request);
        }
      },
      onProgress: (items: ExtensionProgressItem[]) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:progress", items);
        }
      },
      onOutputChange: (change: ExtensionOutputChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:output", change);
        }
      },
      onTreeViewChange: (change: ExtensionTreeViewChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:treeView", change);
        }
      },
      onWebviewChange: (change: ExtensionWebviewChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:webview", change);
        }
      },
      onWebviewMessage: (message: ExtensionWebviewMessage) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:webviewMessageOut", message);
        }
      },
      onDiagnosticsChange: (change: ExtensionDiagnosticsChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:diagnostics", change);
        }
      },
      onLanguageProvidersChange: (
        change: ExtensionLanguageProvidersChange,
      ) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:languageProviders", change);
        }
      },
      onTaskProvidersChange: (change: ExtensionTaskProvidersChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:taskProviders", change);
        }
      },
      onDebugConfigurationProvidersChange: (
        change: ExtensionDebugConfigurationProvidersChange,
      ) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:debugConfigurationProviders", change);
        }
      },
      onSnippetsChange: (change: ExtensionSnippetsChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:snippets", change);
        }
      },
      onKeybindingsChange: (change: ExtensionKeybindingsChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:keybindings", change);
        }
      },
      onColorThemesChange: (change: ExtensionColorThemesChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:colorThemes", change);
        }
      },
      onIconThemesChange: (change: ExtensionIconThemesChange) => {
        if (!sender.isDestroyed()) {
          sender.send("extensions:iconThemes", change);
        }
      },
      onEditorRequest: (request: ExtensionEditorRequest) => {
        // 💡 拡張起動後にワークスペースが切り替わっていたら操作しない。
        // 💡 workspaceRoot 自体は所有ウィンドウへ渡さない。
        const { workspaceRoot, ...publicRequest } = request;
        if (stateFor(sender).root !== workspaceRoot || sender.isDestroyed()) {
          resolveEditorRequest(
            sender.id,
            request.requestId,
            request.kind === "getActive"
              ? null
              : request.kind === "listTabs"
                ? { tabs: [], truncated: false }
                : request.kind === "executeCommand"
                  ? { applied: false, commandId: null }
                  : request.kind === "activateTab" ||
                      request.kind === "openFile"
                    ? { applied: false, tab: null }
                  : { applied: false, selection: null },
          );
          return;
        }
        sender.send("extensions:editorRequest", publicRequest);
      },
      services: extensionServices(sender),
      storage: extensionStorage,
    };
  }
  async function listExtensionsWithHostState(sender: WebContents) {
    const state = stateFor(sender);
    const locations: { scope: "user" | "workspace"; dir: string }[] = [
      { scope: "user", dir: userExtensionsDir },
    ];
    if (state.root !== null) {
      locations.push({
        scope: "workspace" as const,
        dir: path.join(state.root, ".touwa", "extensions"),
      });
    }
    const result = await scanExtensions(locations, app.getVersion());
    const enabled = await loadEnabledExtensions(enabledExtensionsPath);
    const extensions = [];
    for (const info of result.extensions) {
      const key = extensionKey(info.scope, info.id);
      const isEnabled = enabled.has(key);
      // 💡 以前に明示的に有効化された拡張は、再起動後も自動で起動する。
      if (isEnabled && !stateOf(key, true).running) {
        const base =
          info.scope === "user"
            ? userExtensionsDir
            : path.join(state.root as string, ".touwa", "extensions");
        try {
          await startExtension(
            extensionStartOptions(
              sender,
              info,
              path.join(base, info.folder),
            ),
          );
        } catch {
          // 💡 起動失敗は stateOf の error としてパネルへ表示する。
        }
      }
      extensions.push({ ...info, host: stateOf(key, isEnabled) });
    }
    return { ...result, extensions };
  }

  function asExtensionRef(
    scope: unknown,
    id: unknown,
  ): { scope: "user" | "workspace"; id: string } {
    if (scope !== "user" && scope !== "workspace") {
      throw new Error("Invalid extension scope.");
    }
    if (typeof id !== "string" || id.length === 0 || id.length > 256) {
      throw new Error("Invalid extension id.");
    }
    return { scope, id };
  }

  ipcMain.handle("extensions:list", async (event) =>
    listExtensionsWithHostState(event.sender),
  );

  ipcMain.handle(
    "extensions:setEnabled",
    async (event, scope: unknown, id: unknown, enabled: unknown) => {
      const ref = asExtensionRef(scope, id);
      if (typeof enabled !== "boolean") {
        throw new Error("Invalid enabled flag.");
      }
      const sender = event.sender;
      const state = stateFor(sender);
      const key = extensionKey(ref.scope, ref.id);
      const enabledSet = await loadEnabledExtensions(enabledExtensionsPath);
      if (!enabled) {
        enabledSet.delete(key);
        await saveEnabledExtensions(enabledExtensionsPath, enabledSet);
        stopExtension(ref.scope, ref.id);
        return listExtensionsWithHostState(sender);
      }
      const listed = await listExtensionsWithHostState(sender);
      const info = listed.extensions.find(
        (candidate: ExtensionInfo) =>
          candidate.scope === ref.scope && candidate.id === ref.id,
      );
      if (!info) throw new Error("拡張が見つかりません。");
      const base =
        ref.scope === "user"
          ? userExtensionsDir
          : path.join(requireRoot(sender), ".touwa", "extensions");
      await startExtension(
        extensionStartOptions(sender, info, path.join(base, info.folder)),
      );
      enabledSet.add(key);
      await saveEnabledExtensions(enabledExtensionsPath, enabledSet);
      return listExtensionsWithHostState(sender);
    },
  );

  ipcMain.handle(
    "extensions:runCommand",
    async (event, scope: unknown, id: unknown, command: unknown) => {
      const ref = asExtensionRef(scope, id);
      if (typeof command !== "string" || command.length > 256) {
        throw new Error("Invalid command.");
      }
      stateFor(event.sender);
      return invokeExtensionCommand(ref.scope, ref.id, command);
    },
  );

  ipcMain.handle(
    "extensions:runStatusBarItem",
    async (event, scope: unknown, id: unknown, itemId: unknown) => {
      const ref = asExtensionRef(scope, id);
      if (typeof itemId !== "string" || itemId.length > 64) {
        throw new Error("Invalid status bar item.");
      }
      // 💡 実行できるのは項目に結び付いた宣言済みコマンドだけ。
      return invokeStatusBarItem(event.sender.id, ref.scope, ref.id, itemId);
    },
  );

  ipcMain.handle(
    "extensions:runTreeItem",
    async (
      event,
      scope: unknown,
      id: unknown,
      viewId: unknown,
      itemId: unknown,
    ) => {
      const ref = asExtensionRef(scope, id);
      if (
        typeof viewId !== "string" ||
        viewId.length > 64 ||
        typeof itemId !== "string" ||
        itemId.length > 64
      ) {
        throw new Error("Invalid tree view item.");
      }
      // 💡 実行できるのは項目に結び付いた宣言済みコマンドだけ。
      return invokeTreeItem(
        event.sender.id,
        ref.scope,
        ref.id,
        viewId,
        itemId,
      );
    },
  );

  ipcMain.handle(
    "extensions:webviewMessage",
    async (
      event,
      scope: unknown,
      id: unknown,
      panelId: unknown,
      message: unknown,
    ) => {
      const ref = asExtensionRef(scope, id);
      if (typeof panelId !== "string" || panelId.length > 64) {
        throw new Error("Invalid webview panel.");
      }
      // 💡 形・所有・頻度の検証は Main の deliverWebviewMessage が行う。
      return deliverWebviewMessage(
        event.sender.id,
        ref.scope,
        ref.id,
        panelId,
        message,
      );
    },
  );

  ipcMain.handle(
    "extensions:quickPickResult",
    async (event, requestId: unknown, indices: unknown) => {
      if (
        typeof requestId !== "number" ||
        !Number.isInteger(requestId) ||
        requestId < 1
      ) {
        throw new Error("Invalid quick pick request.");
      }
      if (
        indices !== null &&
        (!Array.isArray(indices) ||
          indices.length > 200 ||
          indices.some(
            (index) => typeof index !== "number" || !Number.isInteger(index),
          ))
      ) {
        throw new Error("Invalid quick pick selection.");
      }
      return resolveQuickPick(
        event.sender.id,
        requestId,
        indices as number[] | null,
      );
    },
  );

  ipcMain.handle(
    "extensions:inputBoxResult",
    async (event, requestId: unknown, value: unknown) => {
      if (
        typeof requestId !== "number" ||
        !Number.isInteger(requestId) ||
        requestId < 1
      ) {
        throw new Error("Invalid input box request.");
      }
      if (value !== null && (typeof value !== "string" || value.length > 4096)) {
        throw new Error("Invalid input box value.");
      }
      // 💡 入力値は要求した拡張だけへ返し、ログへは残さない。
      return resolveInputBox(
        event.sender.id,
        requestId,
        value as string | null,
      );
    },
  );

  ipcMain.handle(
    "extensions:editorResult",
    async (event, requestId: unknown, result: unknown) => {
      if (
        typeof requestId !== "number" ||
        !Number.isInteger(requestId) ||
        requestId < 1
      ) {
        throw new Error("Invalid editor request.");
      }
      // 💡 結果の形と所有ウィンドウの検証は Main 側で行う。
      return resolveEditorRequest(event.sender.id, requestId, result);
    },
  );

  ipcMain.handle(
    "extensions:notificationResult",
    async (event, notificationId: unknown, actionIndex: unknown) => {
      if (
        typeof notificationId !== "number" ||
        !Number.isInteger(notificationId) ||
        notificationId < 1
      ) {
        throw new Error("Invalid notification id.");
      }
      if (
        actionIndex !== null &&
        (typeof actionIndex !== "number" ||
          !Number.isInteger(actionIndex) ||
          actionIndex < 0 ||
          actionIndex > 3)
      ) {
        throw new Error("Invalid notification action.");
      }
      // 💡 実行できるのは通知に結び付いた宣言済みコマンドだけ。
      return resolveNotification(
        event.sender.id,
        notificationId,
        actionIndex as number | null,
      );
    },
  );

  ipcMain.handle(
    "extensions:progressCancel",
    async (event, progressId: unknown) => {
      if (
        typeof progressId !== "number" ||
        !Number.isInteger(progressId) ||
        progressId < 1
      ) {
        throw new Error("Invalid progress id.");
      }
      return cancelProgress(event.sender.id, progressId);
    },
  );

  ipcMain.handle(
    "extensions:languageRequest",
    async (event, kind: unknown, request: unknown) => {
      if (
        kind !== "completion" &&
        kind !== "hover" &&
        kind !== "definition"
      ) {
        throw new Error("Invalid language request kind.");
      }
      if (typeof request !== "object" || request === null) {
        throw new Error("Invalid language request.");
      }
      const record = request as Record<string, unknown>;
      if (
        typeof record.languageId !== "string" ||
        record.languageId.length > 64 ||
        typeof record.relativePath !== "string" ||
        record.relativePath.length > 1024 ||
        typeof record.line !== "number" ||
        typeof record.column !== "number" ||
        typeof record.word !== "string" ||
        record.word.length > 1024 ||
        typeof record.lineText !== "string" ||
        record.lineText.length > 8192
      ) {
        throw new Error("Invalid language request.");
      }
      // 💡 対象の絞り込み・頻度・結果の検証は Main 側で行う。
      return invokeLanguageProviders(
        event.sender.id,
        kind as ExtensionLanguageProviderKind,
        {
          languageId: record.languageId,
          relativePath: record.relativePath,
          line: record.line,
          column: record.column,
          word: record.word,
          lineText: record.lineText,
        },
      );
    },
  );


  ipcMain.handle("extensions:listTasks", async (event) => {
    requireRoot(event.sender);
    return listExtensionTasks(event.sender.id);
  });

  ipcMain.handle(
    "extensions:runTask",
    async (event, scope: unknown, id: unknown, taskId: unknown) => {
      const ref = asExtensionRef(scope, id);
      if (typeof taskId !== "string" || taskId.length > 128) {
        throw new Error("Invalid extension task.");
      }
      requireRoot(event.sender);
      // 💡 実行できるのは Main 側に保持した検証済み定義だけ。
      return runExtensionTask(event.sender.id, ref.scope, ref.id, taskId);
    },
  );

  ipcMain.handle(
    "extensions:stopTask",
    async (event, scope: unknown, id: unknown, taskId: unknown) => {
      const ref = asExtensionRef(scope, id);
      if (typeof taskId !== "string" || taskId.length > 128) {
        throw new Error("Invalid extension task.");
      }
      requireRoot(event.sender);
      return stopExtensionTask(event.sender.id, ref.scope, ref.id, taskId);
    },
  );

  ipcMain.handle("extensions:listDebugConfigurations", async (event) => {
    requireRoot(event.sender);
    return listExtensionDebugConfigurations(event.sender.id);
  });

  ipcMain.handle(
    "extensions:startDebugConfiguration",
    async (
      event,
      scope: unknown,
      id: unknown,
      configurationId: unknown,
      breakpoints: unknown,
    ) => {
      const ref = asExtensionRef(scope, id);
      if (
        typeof configurationId !== "string" ||
        configurationId.length > 128
      ) {
        throw new Error("Invalid extension debug configuration.");
      }
      requireRoot(event.sender);
      // 💡 開始できるのは Main 側に保持した検証済み定義だけ。
      return startExtensionDebugConfiguration(
        event.sender.id,
        ref.scope,
        ref.id,
        configurationId,
        asBreakpoints(breakpoints),
      );
    },
  );

  ipcMain.handle(
    "extensions:runKeybinding",
    async (
      event,
      scope: unknown,
      id: unknown,
      registrationId: unknown,
      bindingId: unknown,
    ) => {
      const ref = asExtensionRef(scope, id);
      if (
        typeof registrationId !== "string" ||
        registrationId.length > 64 ||
        typeof bindingId !== "string" ||
        bindingId.length > 64
      ) {
        throw new Error("Invalid keybinding.");
      }
      // 💡 実行できるのはキーバインドに結び付いた宣言済みコマンドだけ。
      return invokeKeybinding(
        event.sender.id,
        ref.scope,
        ref.id,
        registrationId,
        bindingId,
      );
    },
  );

  ipcMain.handle("settings:get", async (event) =>
    getEffectiveSettings(userSettingsPath, stateFor(event.sender).root),
  );

  ipcMain.handle(
    "settings:set",
    async (event, key: unknown, value: unknown) => {
      if (typeof key !== "string") throw new Error("Invalid setting key.");
      if (
        typeof value !== "boolean" &&
        typeof value !== "number" &&
        typeof value !== "string"
      ) {
        throw new Error("Invalid setting value.");
      }
      return setUserSetting(
        userSettingsPath,
        stateFor(event.sender).root,
        key,
        value,
      );
    },
  );

  // 📌 ⌨️ Terminal

  ipcMain.handle("terminal:start", async (event) => {
    const root = requireRoot(event.sender);
    const sender = event.sender;
    const senderId = sender.id;
    const result = await terminalService.start(root, {
      onData: (dataEvent) => {
        if (!sender.isDestroyed()) sender.send("terminal:data", dataEvent);
      },
      onExit: (exitEvent) => {
        terminalOwners.delete(exitEvent.id);
        if (!sender.isDestroyed()) sender.send("terminal:exit", exitEvent);
      },
    });
    terminalOwners.set(result.id, {
      ownerId: senderId,
      name: "Terminal",
      shell: result.shell,
      mode: result.mode,
      source: "user",
      extensionId: null,
      scope: null,
    });
    return result;
  });

  ipcMain.handle(
    "terminal:write",
    async (event, id: unknown, data: unknown) => {
      if (typeof id !== "string" || typeof data !== "string") return false;
      if (terminalOwners.get(id)?.ownerId !== event.sender.id) return false;
      return terminalService.write(id, data);
    },
  );

  ipcMain.handle("terminal:kill", async (event, id: unknown) => {
    if (typeof id !== "string") return false;
    if (terminalOwners.get(id)?.ownerId !== event.sender.id) return false;
    return terminalService.kill(id);
  });

  // 🔤 Language server

  lspService.onDiagnostics((relativePath, diagnostics) => {
    const owners = lspDocOwners.get(relativePath);
    if (!owners) return;
    for (const senderId of owners) {
      // 💡 問題の参照APIへ返すため、所有ウィンドウごとに控える。
      const state = senders.get(senderId);
      if (state) {
        if (diagnostics.length === 0) state.lspProblems.delete(relativePath);
        else state.lspProblems.set(relativePath, diagnostics);
      }
      sendTo(senderId, "lsp:diagnostics", { relativePath, diagnostics });
    }
  });

  function trackLspDoc(senderId: number, relativePath: string): void {
    let owners = lspDocOwners.get(relativePath);
    if (!owners) {
      owners = new Set();
      lspDocOwners.set(relativePath, owners);
    }
    owners.add(senderId);
  }

  ipcMain.handle(
    "lsp:open",
    async (event, relativePath: unknown, text: unknown) => {
      const root = requireRoot(event.sender);
      const validPath = asPath(relativePath);
      trackLspDoc(event.sender.id, validPath);
      await lspService.openDocument(root, validPath, asDocumentText(text));
    },
  );

  ipcMain.handle(
    "lsp:change",
    async (event, relativePath: unknown, text: unknown) => {
      const root = requireRoot(event.sender);
      await lspService.changeDocument(
        root,
        asPath(relativePath),
        asDocumentText(text),
      );
    },
  );

  ipcMain.handle("lsp:close", async (event, relativePath: unknown) => {
    const root = requireRoot(event.sender);
    const validPath = asPath(relativePath);
    const owners = lspDocOwners.get(validPath);
    if (owners) {
      owners.delete(event.sender.id);
      if (owners.size === 0) lspDocOwners.delete(validPath);
    }
    await lspService.closeDocument(root, validPath);
  });

  ipcMain.handle(
    "lsp:completion",
    async (event, relativePath: unknown, line: unknown, column: unknown) => {
      const root = requireRoot(event.sender);
      const position = asPosition(line, column);
      return lspService.completion(
        root,
        asPath(relativePath),
        position.line,
        position.column,
      );
    },
  );

  ipcMain.handle(
    "lsp:hover",
    async (event, relativePath: unknown, line: unknown, column: unknown) => {
      const root = requireRoot(event.sender);
      const position = asPosition(line, column);
      return lspService.hover(
        root,
        asPath(relativePath),
        position.line,
        position.column,
      );
    },
  );

  ipcMain.handle(
    "lsp:signatureHelp",
    async (event, relativePath: unknown, line: unknown, column: unknown) => {
      const root = requireRoot(event.sender);
      const position = asPosition(line, column);
      return lspService.signatureHelp(
        root,
        asPath(relativePath),
        position.line,
        position.column,
      );
    },
  );

  // 🐛 Debugger

  function activeDebugService(): typeof debugService | typeof dapDebugService {
    return debugBackend === "dap" ? dapDebugService : debugService;
  }

  function requireDebugOwner(sender: WebContents): void {
    if (debugOwner !== sender.id || debugBackend === null) {
      throw new Error("Invalid debug session.");
    }
  }

  // 💡 デバッグ開始の正本。debug:start IPC と拡張API（debug.start）の
  // 💡 両方がここを通り、後端選択・境界検証・所有権を共有する。
  async function startDebugSession(
    sender: WebContents,
    root: string,
    script: string,
    validBreakpoints: DebugBreakpoint[],
    adapterId: string | null = null,
  ): Promise<"builtin" | "dap"> {
    if (debugService.running || dapDebugService.running) {
      throw new Error("デバッグセッションが既に実行中です。");
    }
    const handlers: DebugHandlers = {
      onState: (state) => {
        debugStatus = state.status;
        debugReason = state.reason ?? null;
        debugFrames = state.status === "paused" ? (state.frames ?? []) : [];
        if (!sender.isDestroyed()) sender.send("debug:state", state);
      },
      onOutput: (stream, text) => {
        if (!sender.isDestroyed()) {
          sender.send("debug:output", { stream, text });
        }
      },
    };
    const config = await loadDebugConfig(root);
    if (config.error !== null) throw new Error(config.error);
    // 💡 Precedence: a workspace-defined adapter wins, then the
    // built-in Node.js debugger, then a detected known adapter
    // (Python/debugpy, Go/dlv).
    // 💡 拡張が提供した adapter 型の構成は、debug.json に実在し
    // 💡 拡張子も合うアダプターだけを受け付ける。
    let specifiedAdapter = null;
    if (adapterId !== null) {
      specifiedAdapter =
        config.adapters.find(
          (candidate) =>
            candidate.id === adapterId &&
            candidate.extensions.includes(
              path.extname(script).toLowerCase(),
            ),
        ) ?? null;
      if (specifiedAdapter === null) {
        throw new Error(
          `.touwa/debug.json にアダプター ${adapterId} が無いか、対象ファイルの拡張子に合いません。`,
        );
      }
    }
    const adapter =
      specifiedAdapter ??
      adapterForPath(config.adapters, script) ??
      (isDebuggablePath(script)
        ? null
        : await detectedAdapterForPath(script));
    let backend: "builtin" | "dap";
    debugScript = script;
    debugStatus = "running";
    debugReason = null;
    debugFrames = [];
    try {
      if (adapter !== null) {
        await dapDebugService.start(
          root,
          adapter,
          script,
          validBreakpoints,
          handlers,
        );
        backend = "dap";
      } else if (isDebuggablePath(script)) {
        await debugService.start(root, script, validBreakpoints, handlers);
        backend = "builtin";
      } else {
        throw new Error(noDebuggerMessage(script));
      }
    } catch (error) {
      resetDebugSessionState();
      throw error;
    }
    debugBackend = backend;
    debugOwner = sender.id;
    return backend;
  }

  async function stopDebugSession(sender: WebContents): Promise<boolean> {
    if (debugOwner !== sender.id || debugBackend === null) return false;
    await activeDebugService().stop();
    debugOwner = null;
    debugBackend = null;
    resetDebugSessionState();
    return true;
  }

  ipcMain.handle(
    "debug:start",
    async (event, relativePath: unknown, breakpoints: unknown) => {
      const root = requireRoot(event.sender);
      await startDebugSession(
        event.sender,
        root,
        asPath(relativePath),
        asBreakpoints(breakpoints),
      );
    },
  );

  ipcMain.handle("debug:adapters", async (event) => {
    requireRoot(event.sender);
    return detectKnownAdapters();
  });

  ipcMain.handle("debug:stop", async (event) => {
    requireDebugOwner(event.sender);
    await stopDebugSession(event.sender);
  });

  ipcMain.handle("debug:resume", async (event) => {
    requireDebugOwner(event.sender);
    await activeDebugService().resume();
  });

  ipcMain.handle("debug:stepOver", async (event) => {
    requireDebugOwner(event.sender);
    await activeDebugService().stepOver();
  });

  ipcMain.handle("debug:stepInto", async (event) => {
    requireDebugOwner(event.sender);
    await activeDebugService().stepInto();
  });

  ipcMain.handle("debug:stepOut", async (event) => {
    requireDebugOwner(event.sender);
    await activeDebugService().stepOut();
  });

  ipcMain.handle("debug:pause", async (event) => {
    requireDebugOwner(event.sender);
    await activeDebugService().pause();
  });

  ipcMain.handle(
    "debug:setBreakpoints",
    async (event, relativePath: unknown, lines: unknown) => {
      requireDebugOwner(event.sender);
      await activeDebugService().setBreakpoints(
        asPath(relativePath),
        asLines(lines),
      );
    },
  );

  ipcMain.handle("debug:frameVariables", async (event, frameIndex: unknown) => {
    requireDebugOwner(event.sender);
    if (
      typeof frameIndex !== "number" ||
      !Number.isInteger(frameIndex) ||
      frameIndex < 0
    ) {
      throw new Error("Invalid frame index.");
    }
    return activeDebugService().frameVariables(frameIndex);
  });

  ipcMain.handle("debug:variables", async (event, reference: unknown) => {
    requireDebugOwner(event.sender);
    if (
      typeof reference !== "number" ||
      !Number.isInteger(reference) ||
      reference < 0
    ) {
      throw new Error("Invalid variables reference.");
    }
    return activeDebugService().variables(reference);
  });
}
