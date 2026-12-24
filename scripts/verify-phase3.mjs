// 🚀 Phase 3 verification: git, diagnostics, tasks, terminal,
// the language server and both debugger backends are wired from
// the services through IPC and the preload to the panes.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;

function check(condition, message) {
  if (condition) {
    console.log(`ok - ${message}`);
  } else {
    failures += 1;
    console.error(`FAIL - ${message}`);
  }
}

function requireTokens(rel, tokens) {
  const content = readFileSync(path.join(root, rel), "utf8");
  for (const token of tokens) {
    check(content.includes(token), `${rel} contains ${JSON.stringify(token)}`);
  }
}

requireTokens("src/main/process/process-runner.ts", [
  "runProcess",
  "shell: false",
  "timedOut",
  "stopped",
  "AbortSignal",
  "Failed to start",
  "A bare executable name is required.",
]);

requireTokens("src/main/git/git-service.ts", [
  "parseGitStatusPorcelainV2",
  "parseGitLog",
  "getGitStatus",
  "getGitLog",
  "stageFiles",
  "unstageFiles",
  "discardChanges",
  "commitChanges",
  "--porcelain=v2",
  "--no-optional-locks",
  "assertWorkspacePath",
  "fetchRemote",
  "pullChanges",
  "pushChanges",
  "GIT_TERMINAL_PROMPT",
]);

requireTokens("src/main/ipc/register-ipc.ts", [
  "git:status",
  "git:log",
  "git:stage",
  "git:unstage",
  "git:discard",
  "git:commit",
  "Invalid log limit.",
  "Invalid path list.",
  "git:fetch",
  "git:pull",
  "git:push",
  "lsp:open",
  "lsp:change",
  "lsp:close",
  "lsp:completion",
  "lsp:hover",
  "lsp:signatureHelp",
  "Invalid position.",
  "debug:start",
  "debug:adapters",
  "debug:stop",
  "debug:resume",
  "debug:setBreakpoints",
  "debug:frameVariables",
  "debug:variables",
  "Invalid debug session.",
]);

requireTokens("src/main/ipc/register-ipc.ts", [
  "tasks:list",
  "tasks:run",
  "tasks:stop",
]);

requireTokens("src/preload/preload.ts", [
  "git",
  "git:status",
  "git:log",
  "git:stage",
  "git:commit",
  "git:fetch",
  "git:pull",
  "git:push",
  "diagnostics:run",
  "tasks:list",
  "tasks:run",
  "tasks:stop",
  "terminal:start",
  "terminal:data",
  "terminal:exit",
  "lsp:open",
  "lsp:change",
  "lsp:close",
  "lsp:diagnostics",
  "lsp:completion",
  "lsp:hover",
  "lsp:signatureHelp",
  "debug:start",
  "debug:state",
  "debug:output",
  "DebugStateEvent",
  "DebugVariable",
  "LspDiagnosticsEvent",
  "LspCompletionItem",
  "LspHoverResult",
  "LspSignatureHelpResult",
  "GitStatus",
  "GitCommit",
]);

requireTokens("src/main/lsp/lsp-client.ts", [
  "LspClient",
  "encodeLspMessage",
  "LspMessageParser",
  "Content-Length",
  "initialize",
]);

requireTokens("src/main/lsp/lsp-service.ts", [
  "LspService",
  "lspService",
  "mapPublishDiagnostics",
  "typescript-language-server",
  "languageIdForPath",
  "mapCompletionResult",
  "mapHoverResult",
  "mapSignatureHelpResult",
  "textDocument/completion",
  "textDocument/hover",
  "textDocument/signatureHelp",
]);

requireTokens("src/renderer/components/ProblemsPanel.tsx", [
  "PROBLEMS",
  "lspDiagnostics",
  "onRunDiagnostics",
  "onJumpTo",
]);

requireTokens("src/main/process/pty-manager.ts", [
  "PtyManager",
  "node-pty",
  "loadModule",
  "DEFAULT_PTY_COLS",
]);

requireTokens("src/main/terminal/terminal-service.ts", [
  "TerminalService",
  "terminalService",
  "shellCandidates",
  '"pty"',
  '"pipe"',
  "powershell",
]);

requireTokens("src/main/debug/debug-service.ts", [
  "DebugService",
  "debugService",
  "--inspect-brk",
  "Debugger.setBreakpointByUrl",
  "mapCallFrame",
  "mapRemoteProperties",
  "fetchInspectorWsUrl",
]);

requireTokens("src/main/debug/dap-client.ts", [
  "DapClient",
  "LspMessageParser",
  "request_seq",
]);

requireTokens("src/main/debug/dap-debug-service.ts", [
  "DapDebugService",
  "dapDebugService",
  "configurationDone",
  "stackTrace",
]);

requireTokens("src/main/debug/debug-config.ts", [
  "parseDebugConfig",
  "loadDebugConfig",
  "adapterForPath",
  ".touwa/debug.json",
]);

requireTokens("src/main/debug/known-adapters.ts", [
  "KNOWN_DEBUG_ADAPTERS",
  "detectKnownAdapters",
  "detectedAdapterForPath",
  "python-debugpy",
  "go-dlv",
]);

requireTokens("src/renderer/components/DebugPanel.tsx", [
  "DebugPanel",
  "CALL STACK",
  "VARIABLES",
  "BREAKPOINTS",
  "onFrameVariables",
  "ADAPTERS",
  "onAdapters",
]);

requireTokens("src/renderer/components/types.ts", [
  "isLspLanguagePath",
  "monacoCompletionKind",
  "isDebuggablePath",
  "DebugVariable",
  "Diagnostic",
  "DiagnosticsResult",
]);

requireTokens("src/renderer/components/GitPanel.tsx", [
  "SOURCE CONTROL",
  "onLoadStatus",
  "onLoadLog",
  "onOpenFile",
  "onStage",
  "onUnstage",
  "onDiscard",
  "onCommit",
  "onFetch",
  "onPull",
  "onPush",
  "コミット",
  "プッシュ",
]);

requireTokens("src/main/tasks/tasks-service.ts", [
  "parseTasksFile",
  "loadTasks",
  "runTask",
  "stopTask",
  "tasks.json",
]);

requireTokens("src/renderer/components/TasksPanel.tsx", [
  "TASKS",
  "onListTasks",
  "onRunTask",
  "onStopTask",
  "■ 停止",
]);

requireTokens("src/main/process/session-manager.ts", [
  "SessionManager",
  "shell: false",
  "Failed to start",
  "onBinaryData",
]);

requireTokens("src/renderer/components/TerminalPanel.tsx", [
  "TERMINAL",
  "onStart",
  "onWrite",
  "onKill",
  "onData",
  "onExit",
]);

requireTokens("src/renderer/App.tsx", [
  "GitPanel",
  "ProblemsPanel",
  "Ctrl+Shift+G",
  "Ctrl+Shift+M",
  "problems",
  "TasksPanel",
  "tasks",
  "lspDiagnostics",
  "lspSyncChange",
  "window.touwa.lsp",
  "registerLspProviders",
  "registerCompletionItemProvider",
  "registerHoverProvider",
  "registerSignatureHelpProvider",
  "TerminalPanel",
  "terminal",
  "DebugPanel",
  "debug",
  "toggleBreakpoint",
  "GUTTER_GLYPH_MARGIN",
  "touwa-breakpoint",
]);

if (failures > 0) {
  console.error(`${failures} phase3 check(s) failed`);
  process.exit(1);
}
console.log("verify-phase3: all checks passed");
