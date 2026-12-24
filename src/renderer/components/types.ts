// 📐 Renderer-side shared types and path helpers.
//
// 🧩 The wire types themselves live in the preload bridge (the IPC
// contract); this module re-exports them for the components and
// adds the small classification helpers the UI needs.

export type {
  DebugAdapterStatus,
  DebugBreakpoint,
  DebugFrame,
  DebugOutputEvent,
  DebugStateEvent,
  DebugVariable,
  Diagnostic,
  DiagnosticsResult,
  ExtensionHostState,
  ExtensionInfo,
  ExtensionNotification,
  ExtensionOutputChange,
  ExtensionOutputChannel,
  ExtensionStatusBarChange,
  ExtensionStatusBarItem,
  ExtensionTreeItem,
  ExtensionTreeView,
  ExtensionTreeViewChange,
  ExtensionWebviewChange,
  ExtensionWebviewMessage,
  ExtensionWebviewPanel,
  ExtensionDiagnostic,
  ExtensionDiagnosticCollection,
  ExtensionDiagnosticsChange,
  ExtensionsListResult,
  FileEntry,
  FileSnapshot,
  GitCommit,
  GitStatus,
  GitStatusEntry,
  LspCompletionItem,
  LspDiagnosticsEvent,
  LspHoverResult,
  LspRange,
  LspSignatureHelpResult,
  ReplaceResult,
  SearchMatch,
  SearchOptions,
  SearchResult,
  SettingValue,
  SettingsLoadResult,
  TaskDef,
  TaskRunResult,
  TaskStopResult,
  TasksListResult,
  TerminalDataEvent,
  TerminalExitEvent,
  TerminalStartResult,
  WorkspaceChangeEvent,
  WorkspaceOpenResult,
} from "../../preload/preload.ts";

function extensionOf(relativePath: string): string {
  const dot = relativePath.lastIndexOf(".");
  return dot === -1 ? "" : relativePath.slice(dot).toLowerCase();
}

// 💡 Files the panel prefills: built-in Node.js/TypeScript plus the
// auto-detected known adapters (Python, Go). Manual-adapter files
// can still be typed in by hand.
const DEBUGGABLE_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".mts",
  ".py",
  ".go",
]);

export function isDebuggablePath(relativePath: string): boolean {
  return DEBUGGABLE_EXTENSIONS.has(extensionOf(relativePath));
}

const LSP_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
]);

export function isLspLanguagePath(relativePath: string): boolean {
  return LSP_EXTENSIONS.has(extensionOf(relativePath));
}

// 💡 LSP CompletionItemKind (1-25) to Monaco CompletionItemKind.
// Unknown or missing kinds fall back to Text (18).
const COMPLETION_KIND_MAP: Record<number, number> = {
  1: 18, // Text
  2: 0, // Method
  3: 1, // Function
  4: 2, // Constructor
  5: 3, // Field
  6: 4, // Variable
  7: 5, // Class
  8: 7, // Interface
  9: 8, // Module
  10: 9, // Property
  11: 12, // Unit
  12: 13, // Value
  13: 15, // Enum
  14: 17, // Keyword
  15: 26, // Snippet
  16: 19, // Color
  17: 20, // File
  18: 21, // Reference
  19: 22, // Folder
  20: 16, // EnumMember
  21: 14, // Constant
  22: 6, // Struct
  23: 10, // Event
  24: 11, // Operator
  25: 23, // TypeParameter
};

export function monacoCompletionKind(kind: number | null): number {
  if (kind === null) return 18;
  return COMPLETION_KIND_MAP[kind] ?? 18;
}

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  ".ts": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".tsx": "typescript",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "javascript",
  ".json": "json",
  ".css": "css",
  ".html": "html",
  ".md": "markdown",
  ".markdown": "markdown",
  ".py": "python",
  ".rs": "rust",
  ".go": "go",
  ".yml": "yaml",
  ".yaml": "yaml",
  ".xml": "xml",
  ".sh": "shell",
  ".sql": "sql",
};

export function languageForPath(relativePath: string): string {
  return LANGUAGE_BY_EXTENSION[extensionOf(relativePath)] ?? "plaintext";
}
