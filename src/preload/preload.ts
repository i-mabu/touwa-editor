// 🌉 Preload bridge.
//
// 🧩 Exposes exactly one global, `window.touwa`, with a typed function
// per IPC channel. No raw ipcRenderer, no Node.js APIs and no
// generic channel access ever reach the renderer.

import { contextBridge, ipcRenderer } from "electron";

// 📐 Shared types (the IPC contract)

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
  caseSensitive: boolean;
  regex: boolean;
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

export type WorkspaceOpenResult = {
  root: string;
  entries: FileEntry[];
};

export type WorkspaceChangeEvent = { relativePath: string };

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

export type Diagnostic = {
  relativePath: string;
  line: number;
  column: number;
  severity: "error" | "warning" | "information" | "hint";
  code: string;
  message: string;
  source: string;
};

export type DiagnosticsResult = {
  available: boolean;
  reason: string | null;
  diagnostics: Diagnostic[];
  truncated: boolean;
};

export type TaskDef = {
  label: string;
  command: string;
  args: string[];
  cwd: string;
};

export type TasksListResult = {
  tasks: TaskDef[];
  error: string | null;
};

export type TaskRunResult = {
  label: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  stopped: boolean;
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  durationMs: number;
};

export type TaskStopResult = {
  label: string;
  stopped: boolean;
};

export type ExtensionInfo = {
  id: string;
  name: string;
  displayName: string;
  version: string;
  description: string;
  publisher: string;
  scope: "user" | "workspace";
  folder: string;
  main: string | null;
  activationEvents: string[];
  commands: { command: string; title: string }[];
  capabilities: string[];
  unknownCapabilities: string[];
  engineRequirement: string | null;
  apiVersionRequirement: string | null;
  compatibilityStatus: "compatible" | "legacy" | "incompatible";
  compatibilityIssues: string[];
  compatible: boolean;
  host: ExtensionHostState;
};

export type ExtensionHostState = {
  enabled: boolean;
  running: boolean;
  registeredCommands: string[];
  terminals: { id: string; name: string; shell: string; mode: "pty" | "pipe" }[];
  debugging: boolean;
  statusBarItems: ExtensionStatusBarItem[];
  progressItems: ExtensionProgressItem[];
  outputChannels: ExtensionOutputChannel[];
  treeViews: ExtensionTreeView[];
  webviewPanels: ExtensionWebviewPanel[];
  diagnosticCollections: ExtensionDiagnosticCollection[];
  fileWatchers: { id: string; pattern: string }[];
  languageProviders: ExtensionLanguageProvider[];
  taskProviders: ExtensionTaskProvider[];
  debugConfigurationProviders: ExtensionDebugConfigurationProvider[];
  snippetRegistrations: ExtensionSnippetRegistration[];
  keybindingRegistrations: ExtensionKeybindingRegistration[];
  colorThemeRegistrations: ExtensionColorThemeRegistration[];
  iconThemeRegistrations: ExtensionIconThemeRegistration[];
  eventSubscriptions: string[];
  error: string | null;
  logs: string[];
};

export type ExtensionStatusBarItem = {
  id: string;
  text: string;
  tooltip: string;
  visible: boolean;
  command: string | null;
};

export type ExtensionQuickPickRequest = {
  requestId: number;
  extensionId: string;
  scope: "user" | "workspace";
  placeHolder: string;
  canPickMany: boolean;
  items: { label: string; description: string; detail: string }[];
};

export type ExtensionInputBoxRequest = {
  requestId: number;
  extensionId: string;
  scope: "user" | "workspace";
  prompt: string;
  placeHolder: string;
  value: string;
  password: boolean;
};

export type ExtensionEditorRange = {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
};

export type ExtensionEditorRequest = {
  requestId: number;
  extensionId: string;
  scope: "user" | "workspace";
  kind:
    | "getActive"
    | "editActive"
    | "setSelection"
    | "revealLine"
    | "listTabs"
    | "activateTab"
    | "openFile"
    | "executeCommand";
  text: string | null;
  range: ExtensionEditorRange | null;
  line: number | null;
  relativePath: string | null;
  column: number | null;
  commandId: string | null;
};

export type ExtensionProgressItem = {
  id: number;
  extensionId: string;
  scope: "user" | "workspace";
  title: string;
  message: string;
  percent: number | null;
  cancellable: boolean;
  cancelled: boolean;
};

export type ExtensionStatusBarChange = {
  extensionId: string;
  scope: "user" | "workspace";
  items: ExtensionStatusBarItem[];
};

export type ExtensionOutputChannel = {
  id: string;
  name: string;
  text: string;
  visible: boolean;
};

export type ExtensionOutputChange = {
  extensionId: string;
  scope: "user" | "workspace";
  channels: ExtensionOutputChannel[];
};

export type ExtensionTreeItem = {
  id: string;
  label: string;
  description: string;
  tooltip: string;
  expanded: boolean;
  command: string | null;
  children: ExtensionTreeItem[];
};

export type ExtensionTreeView = {
  id: string;
  title: string;
  visible: boolean;
  items: ExtensionTreeItem[];
};

export type ExtensionTreeViewChange = {
  extensionId: string;
  scope: "user" | "workspace";
  views: ExtensionTreeView[];
};

export type ExtensionWebviewPanel = {
  id: string;
  title: string;
  visible: boolean;
  document: string;
};

export type ExtensionWebviewChange = {
  extensionId: string;
  scope: "user" | "workspace";
  panels: ExtensionWebviewPanel[];
};

export type ExtensionWebviewMessage = {
  extensionId: string;
  scope: "user" | "workspace";
  panelId: string;
  message: unknown;
};

export type ExtensionDiagnostic = {
  relativePath: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  severity: "error" | "warning" | "information" | "hint";
  message: string;
  source: string;
  code: string;
};

export type ExtensionDiagnosticCollection = {
  id: string;
  name: string;
  diagnostics: ExtensionDiagnostic[];
};

export type ExtensionDiagnosticsChange = {
  extensionId: string;
  scope: "user" | "workspace";
  collections: ExtensionDiagnosticCollection[];
};

export type ExtensionLanguageProvider = {
  id: string;
  kind: "completion" | "hover" | "definition";
  languages: string[];
  triggerCharacters: string[];
};

export type ExtensionLanguageProvidersChange = {
  extensionId: string;
  scope: "user" | "workspace";
  providers: ExtensionLanguageProvider[];
};

export type ExtensionLanguageRequest = {
  languageId: string;
  relativePath: string;
  line: number;
  column: number;
  word: string;
  lineText: string;
};

export type ExtensionLanguageResult = {
  completions: {
    label: string;
    kind: string;
    detail: string;
    documentation: string;
    insertText: string;
    filterText: string;
    sortText: string;
  }[];
  hovers: {
    contents: string;
    range: {
      startLine: number;
      startColumn: number;
      endLine: number;
      endColumn: number;
    } | null;
  }[];
  definitions: {
    relativePath: string;
    line: number;
    column: number;
    endLine: number;
    endColumn: number;
  }[];
};

export type ExtensionTaskProvider = {
  id: string;
  type: "workspace" | "npm" | "node" | "python";
};

export type ExtensionTaskProvidersChange = {
  extensionId: string;
  scope: "user" | "workspace";
  providers: ExtensionTaskProvider[];
};

export type ExtensionProvidedTask = {
  id: string;
  extensionId: string;
  scope: "user" | "workspace";
  type: "workspace" | "npm" | "node" | "python";
  label: string;
  detail: string;
};

export type ExtensionDebugConfigurationProvider = {
  id: string;
  type: "node" | "python" | "go" | "adapter";
};

export type ExtensionDebugConfigurationProvidersChange = {
  extensionId: string;
  scope: "user" | "workspace";
  providers: ExtensionDebugConfigurationProvider[];
};

export type ExtensionProvidedDebugConfiguration = {
  id: string;
  extensionId: string;
  scope: "user" | "workspace";
  type: "node" | "python" | "go" | "adapter";
  name: string;
  detail: string;
  program: string;
};

export type ExtensionSnippet = {
  label: string;
  prefix: string;
  body: string;
  description: string;
  detail: string;
};

export type ExtensionSnippetRegistration = {
  id: string;
  languages: string[];
  snippets: ExtensionSnippet[];
};

export type ExtensionSnippetsChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionSnippetRegistration[];
};

export type ExtensionKeybinding = {
  id: string;
  key: string;
  command: string;
  when: "always" | "editorFocus";
};

export type ExtensionKeybindingRegistration = {
  id: string;
  bindings: ExtensionKeybinding[];
};

export type ExtensionKeybindingsChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionKeybindingRegistration[];
};

export type ExtensionTokenColor = {
  token: string;
  foreground: string;
  background: string;
  fontStyle: string;
};

export type ExtensionColorTheme = {
  id: string;
  label: string;
  colorScheme: "dark" | "light";
  monacoBase: "vs" | "vs-dark" | "hc-black";
  colors: Record<string, string>;
  editorColors: Record<string, string>;
  tokenColors: ExtensionTokenColor[];
};

export type ExtensionColorThemeRegistration = {
  id: string;
  themes: ExtensionColorTheme[];
};

export type ExtensionColorThemesChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionColorThemeRegistration[];
};

export type ExtensionFileIcon = {
  id: string;
  label: string;
  glyph: string;
  color: string;
  extensions: string[];
  fileNames: string[];
  languages: string[];
  folder: boolean;
  defaultFile: boolean;
  defaultFolder: boolean;
};

export type ExtensionIconTheme = {
  id: string;
  label: string;
  icons: ExtensionFileIcon[];
};

export type ExtensionIconThemeRegistration = {
  id: string;
  themes: ExtensionIconTheme[];
};

export type ExtensionIconThemesChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionIconThemeRegistration[];
};

export type ExtensionNotification = {
  id: number;
  extensionId: string;
  scope: "user" | "workspace";
  severity: "information" | "warning" | "error";
  message: string;
  actions: { title: string; command: string }[];
};

export type ExtensionsListResult = {
  extensions: ExtensionInfo[];
  errors: string[];
  appVersion: string;
  extensionApiVersion: string;
};

export type SettingValue = boolean | number | string;

export type SettingsLoadResult = {
  effective: Record<string, SettingValue>;
  errors: { user: string | null; workspace: string | null };
};

export type TerminalStartResult = {
  id: string;
  shell: string;
  mode: "pty" | "pipe";
};

export type TerminalDataEvent = {
  id: string;
  stream: "stdout" | "stderr";
  text: string;
};

export type TerminalExitEvent = {
  id: string;
  exitCode: number | null;
  signal: string | null;
};

export type LspRange = {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
};

export type LspCompletionItem = {
  label: string;
  kind: number | null;
  detail: string;
  documentation: string;
  insertText: string;
  range: LspRange | null;
};

export type LspHoverResult = {
  contents: string;
  range: LspRange | null;
};

export type LspSignatureHelpResult = {
  signatures: {
    label: string;
    documentation: string;
    parameters: { label: string; documentation: string }[];
  }[];
  activeSignature: number;
  activeParameter: number;
};

export type LspDiagnosticsEvent = {
  relativePath: string;
  diagnostics: Diagnostic[];
};

export type DebugBreakpoint = { relativePath: string; line: number };

export type DebugAdapterStatus = {
  id: string;
  label: string;
  extensions: string[];
  mode: "auto" | "manual";
  detectedCommand: string | null;
  hint: string;
};

export type DebugFrame = {
  id: number;
  name: string;
  relativePath: string;
  line: number;
  column: number;
};

export type DebugVariable = {
  name: string;
  value: string;
  type: string;
  variablesReference: number;
};

export type DebugStateEvent = {
  status: "running" | "paused" | "terminated";
  reason?: string;
  frames?: DebugFrame[];
};

export type DebugOutputEvent = {
  stream: "stdout" | "stderr";
  text: string;
};

// 🌉 The bridge

function subscribe<T>(
  channel: string,
  callback: (event: T) => void,
): () => void {
  const listener = (_event: unknown, payload: T): void => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api = {
  workspace: {
    open: (): Promise<WorkspaceOpenResult | null> =>
      ipcRenderer.invoke("workspace:open"),
    list: (): Promise<FileEntry[]> => ipcRenderer.invoke("workspace:list"),
    listDir: (relativeDir: string): Promise<FileEntry[]> =>
      ipcRenderer.invoke("workspace:listDir", relativeDir),
    search: (query: string, options: SearchOptions): Promise<SearchResult> =>
      ipcRenderer.invoke("workspace:search", query, options),
    replace: (
      query: string,
      replacement: string,
      options: SearchOptions,
    ): Promise<ReplaceResult> =>
      ipcRenderer.invoke("workspace:replace", query, replacement, options),
    files: (): Promise<string[]> => ipcRenderer.invoke("workspace:files"),
    create: (
      relativePath: string,
      kind: "file" | "directory",
    ): Promise<FileEntry> =>
      ipcRenderer.invoke("workspace:create", relativePath, kind),
    rename: (
      relativePath: string,
      newRelativePath: string,
    ): Promise<FileEntry> =>
      ipcRenderer.invoke("workspace:rename", relativePath, newRelativePath),
    delete: (relativePath: string): Promise<void> =>
      ipcRenderer.invoke("workspace:delete", relativePath),
    onChanged: (
      callback: (event: WorkspaceChangeEvent) => void,
    ): (() => void) => subscribe("workspace:changed", callback),
  },
  file: {
    read: (relativePath: string): Promise<FileSnapshot> =>
      ipcRenderer.invoke("file:read", relativePath),
    stat: (relativePath: string): Promise<FileSnapshot> =>
      ipcRenderer.invoke("file:stat", relativePath),
    write: (
      relativePath: string,
      content: string,
      expectedMtimeMs?: number,
    ): Promise<FileSnapshot> =>
      ipcRenderer.invoke(
        "file:write",
        relativePath,
        content,
        expectedMtimeMs ?? null,
      ),
  },
  git: {
    status: (): Promise<GitStatus> => ipcRenderer.invoke("git:status"),
    log: (limit: number): Promise<GitCommit[]> =>
      ipcRenderer.invoke("git:log", limit),
    stage: (paths: string[]): Promise<GitStatus> =>
      ipcRenderer.invoke("git:stage", paths),
    unstage: (paths: string[]): Promise<GitStatus> =>
      ipcRenderer.invoke("git:unstage", paths),
    discard: (paths: string[]): Promise<GitStatus> =>
      ipcRenderer.invoke("git:discard", paths),
    commit: (message: string): Promise<GitStatus> =>
      ipcRenderer.invoke("git:commit", message),
    fetch: (): Promise<GitStatus> => ipcRenderer.invoke("git:fetch"),
    pull: (): Promise<GitStatus> => ipcRenderer.invoke("git:pull"),
    push: (): Promise<GitStatus> => ipcRenderer.invoke("git:push"),
  },
  diagnostics: {
    run: (): Promise<DiagnosticsResult> =>
      ipcRenderer.invoke("diagnostics:run"),
  },
  tasks: {
    list: (): Promise<TasksListResult> => ipcRenderer.invoke("tasks:list"),
    run: (label: string): Promise<TaskRunResult> =>
      ipcRenderer.invoke("tasks:run", label),
    stop: (label: string): Promise<TaskStopResult> =>
      ipcRenderer.invoke("tasks:stop", label),
  },
  extensions: {
    list: (): Promise<ExtensionsListResult> =>
      ipcRenderer.invoke("extensions:list"),
    setEnabled: (
      scope: "user" | "workspace",
      id: string,
      enabled: boolean,
    ): Promise<ExtensionsListResult> =>
      ipcRenderer.invoke("extensions:setEnabled", scope, id, enabled),
    runCommand: (
      scope: "user" | "workspace",
      id: string,
      command: string,
    ): Promise<unknown> =>
      ipcRenderer.invoke("extensions:runCommand", scope, id, command),
    onNotification: (
      callback: (event: ExtensionNotification) => void,
    ): (() => void) => subscribe("extensions:notification", callback),
    onStatusBarChange: (
      callback: (event: ExtensionStatusBarChange) => void,
    ): (() => void) => subscribe("extensions:statusBar", callback),
    runStatusBarItem: (
      scope: "user" | "workspace",
      id: string,
      itemId: string,
    ): Promise<unknown> =>
      ipcRenderer.invoke("extensions:runStatusBarItem", scope, id, itemId),
    onQuickPick: (
      callback: (event: ExtensionQuickPickRequest | null) => void,
    ): (() => void) => subscribe("extensions:quickPick", callback),
    quickPickResult: (
      requestId: number,
      indices: number[] | null,
    ): Promise<boolean> =>
      ipcRenderer.invoke("extensions:quickPickResult", requestId, indices),
    onInputBox: (
      callback: (event: ExtensionInputBoxRequest | null) => void,
    ): (() => void) => subscribe("extensions:inputBox", callback),
    inputBoxResult: (
      requestId: number,
      value: string | null,
    ): Promise<boolean> =>
      ipcRenderer.invoke("extensions:inputBoxResult", requestId, value),
    onEditorRequest: (
      callback: (event: ExtensionEditorRequest) => void,
    ): (() => void) => subscribe("extensions:editorRequest", callback),
    editorResult: (
      requestId: number,
      result: unknown,
    ): Promise<boolean> =>
      ipcRenderer.invoke("extensions:editorResult", requestId, result),
    onProgress: (
      callback: (event: ExtensionProgressItem[]) => void,
    ): (() => void) => subscribe("extensions:progress", callback),
    cancelProgress: (progressId: number): Promise<boolean> =>
      ipcRenderer.invoke("extensions:progressCancel", progressId),
    onOutputChange: (
      callback: (event: ExtensionOutputChange) => void,
    ): (() => void) => subscribe("extensions:output", callback),
    onTreeViewChange: (
      callback: (event: ExtensionTreeViewChange) => void,
    ): (() => void) => subscribe("extensions:treeView", callback),
    runTreeItem: (
      scope: "user" | "workspace",
      id: string,
      viewId: string,
      itemId: string,
    ): Promise<unknown> =>
      ipcRenderer.invoke(
        "extensions:runTreeItem",
        scope,
        id,
        viewId,
        itemId,
      ),
    onWebviewChange: (
      callback: (event: ExtensionWebviewChange) => void,
    ): (() => void) => subscribe("extensions:webview", callback),
    onWebviewMessage: (
      callback: (event: ExtensionWebviewMessage) => void,
    ): (() => void) => subscribe("extensions:webviewMessageOut", callback),
    webviewMessage: (
      scope: "user" | "workspace",
      id: string,
      panelId: string,
      message: unknown,
    ): Promise<boolean> =>
      ipcRenderer.invoke(
        "extensions:webviewMessage",
        scope,
        id,
        panelId,
        message,
      ),
    onDiagnosticsChange: (
      callback: (event: ExtensionDiagnosticsChange) => void,
    ): (() => void) => subscribe("extensions:diagnostics", callback),
    onLanguageProvidersChange: (
      callback: (event: ExtensionLanguageProvidersChange) => void,
    ): (() => void) =>
      subscribe("extensions:languageProviders", callback),
    languageRequest: (
      kind: "completion" | "hover" | "definition",
      request: ExtensionLanguageRequest,
    ): Promise<ExtensionLanguageResult> =>
      ipcRenderer.invoke("extensions:languageRequest", kind, request),
    onTaskProvidersChange: (
      callback: (event: ExtensionTaskProvidersChange) => void,
    ): (() => void) => subscribe("extensions:taskProviders", callback),
    listTasks: (): Promise<ExtensionProvidedTask[]> =>
      ipcRenderer.invoke("extensions:listTasks"),
    runTask: (
      scope: "user" | "workspace",
      id: string,
      taskId: string,
    ): Promise<TaskRunResult> =>
      ipcRenderer.invoke("extensions:runTask", scope, id, taskId),
    stopTask: (
      scope: "user" | "workspace",
      id: string,
      taskId: string,
    ): Promise<boolean> =>
      ipcRenderer.invoke("extensions:stopTask", scope, id, taskId),
    onDebugConfigurationProvidersChange: (
      callback: (
        event: ExtensionDebugConfigurationProvidersChange,
      ) => void,
    ): (() => void) =>
      subscribe("extensions:debugConfigurationProviders", callback),
    listDebugConfigurations: (): Promise<
      ExtensionProvidedDebugConfiguration[]
    > => ipcRenderer.invoke("extensions:listDebugConfigurations"),
    startDebugConfiguration: (
      scope: "user" | "workspace",
      id: string,
      configurationId: string,
      breakpoints: DebugBreakpoint[],
    ): Promise<{ backend: string; name: string; program: string }> =>
      ipcRenderer.invoke(
        "extensions:startDebugConfiguration",
        scope,
        id,
        configurationId,
        breakpoints,
      ),
    onSnippetsChange: (
      callback: (event: ExtensionSnippetsChange) => void,
    ): (() => void) => subscribe("extensions:snippets", callback),
    onKeybindingsChange: (
      callback: (event: ExtensionKeybindingsChange) => void,
    ): (() => void) => subscribe("extensions:keybindings", callback),
    onColorThemesChange: (
      callback: (event: ExtensionColorThemesChange) => void,
    ): (() => void) => subscribe("extensions:colorThemes", callback),
    onIconThemesChange: (
      callback: (event: ExtensionIconThemesChange) => void,
    ): (() => void) => subscribe("extensions:iconThemes", callback),
    runKeybinding: (
      scope: "user" | "workspace",
      id: string,
      registrationId: string,
      bindingId: string,
    ): Promise<unknown> =>
      ipcRenderer.invoke(
        "extensions:runKeybinding",
        scope,
        id,
        registrationId,
        bindingId,
      ),
    notificationResult: (
      notificationId: number,
      actionIndex: number | null,
    ): Promise<boolean> =>
      ipcRenderer.invoke(
        "extensions:notificationResult",
        notificationId,
        actionIndex,
      ),
  },
  settings: {
    get: (): Promise<SettingsLoadResult> => ipcRenderer.invoke("settings:get"),
    set: (key: string, value: SettingValue): Promise<SettingsLoadResult> =>
      ipcRenderer.invoke("settings:set", key, value),
  },
  terminal: {
    start: (): Promise<TerminalStartResult> =>
      ipcRenderer.invoke("terminal:start"),
    write: (id: string, data: string): Promise<boolean> =>
      ipcRenderer.invoke("terminal:write", id, data),
    kill: (id: string): Promise<boolean> =>
      ipcRenderer.invoke("terminal:kill", id),
    onData: (callback: (event: TerminalDataEvent) => void): (() => void) =>
      subscribe("terminal:data", callback),
    onExit: (callback: (event: TerminalExitEvent) => void): (() => void) =>
      subscribe("terminal:exit", callback),
  },
  lsp: {
    open: (relativePath: string, text: string): Promise<void> =>
      ipcRenderer.invoke("lsp:open", relativePath, text),
    change: (relativePath: string, text: string): Promise<void> =>
      ipcRenderer.invoke("lsp:change", relativePath, text),
    close: (relativePath: string): Promise<void> =>
      ipcRenderer.invoke("lsp:close", relativePath),
    completion: (
      relativePath: string,
      line: number,
      column: number,
    ): Promise<LspCompletionItem[]> =>
      ipcRenderer.invoke("lsp:completion", relativePath, line, column),
    hover: (
      relativePath: string,
      line: number,
      column: number,
    ): Promise<LspHoverResult | null> =>
      ipcRenderer.invoke("lsp:hover", relativePath, line, column),
    signatureHelp: (
      relativePath: string,
      line: number,
      column: number,
    ): Promise<LspSignatureHelpResult | null> =>
      ipcRenderer.invoke("lsp:signatureHelp", relativePath, line, column),
    onDiagnostics: (
      callback: (event: LspDiagnosticsEvent) => void,
    ): (() => void) => subscribe("lsp:diagnostics", callback),
  },
  debug: {
    start: (
      relativePath: string,
      breakpoints: DebugBreakpoint[],
    ): Promise<void> =>
      ipcRenderer.invoke("debug:start", relativePath, breakpoints),
    adapters: (): Promise<DebugAdapterStatus[]> =>
      ipcRenderer.invoke("debug:adapters"),
    stop: (): Promise<void> => ipcRenderer.invoke("debug:stop"),
    resume: (): Promise<void> => ipcRenderer.invoke("debug:resume"),
    stepOver: (): Promise<void> => ipcRenderer.invoke("debug:stepOver"),
    stepInto: (): Promise<void> => ipcRenderer.invoke("debug:stepInto"),
    stepOut: (): Promise<void> => ipcRenderer.invoke("debug:stepOut"),
    pause: (): Promise<void> => ipcRenderer.invoke("debug:pause"),
    setBreakpoints: (relativePath: string, lines: number[]): Promise<void> =>
      ipcRenderer.invoke("debug:setBreakpoints", relativePath, lines),
    frameVariables: (frameIndex: number): Promise<DebugVariable[]> =>
      ipcRenderer.invoke("debug:frameVariables", frameIndex),
    variables: (variablesReference: number): Promise<DebugVariable[]> =>
      ipcRenderer.invoke("debug:variables", variablesReference),
    onState: (callback: (event: DebugStateEvent) => void): (() => void) =>
      subscribe("debug:state", callback),
    onOutput: (callback: (event: DebugOutputEvent) => void): (() => void) =>
      subscribe("debug:output", callback),
  },
};

export type TouwaApi = typeof api;

contextBridge.exposeInMainWorld("touwa", api);
