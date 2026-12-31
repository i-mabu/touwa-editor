// 🧩 Phase 4 verification: extension detection and the settings
// system are wired from the services through IPC to the panes.

import { readFileSync, readdirSync } from "node:fs";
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
  // 💡 分割モジュールは複数ファイルの連結で検査する。
  const files = Array.isArray(rel) ? rel : [rel];
  const content = files
    .map((file) => readFileSync(path.join(root, file), "utf8"))
    .join("\n");
  for (const token of tokens) {
    check(
      content.includes(token),
      `${files.join(" + ")} contains ${JSON.stringify(token)}`,
    );
  }
}

// 💡 Extension Host 管理はファサード＋分割ファイル群で1モジュール。
const extensionHostManagerFiles = [
  "src/main/extensions/extension-host-manager.ts",
  ...readdirSync(
    path.join(root, "src/main/extensions/extension-host-manager"),
  )
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => `src/main/extensions/extension-host-manager/${name}`),
];

requireTokens("src/main/extensions/extensions-service.ts", [
  "scanExtensions",
  "parseExtensionManifest",
  "KNOWN_CAPABILITIES",
  "EXTENSION_API_VERSION",
  "compatibilityStatus",
  "compatibilityIssues",
]);

requireTokens("src/shared/extension-api.ts", [
  "EXTENSION_API_VERSION",
  "EXTENSION_CAPABILITIES",
  "evaluateVersionRange",
  "evaluateExtensionCompatibility",
]);

requireTokens("src/main/extensions/extension-host.ts", [
  "createContext",
  "codeGeneration",
  "__touwaBootstrap",
  "registerCommand",
  "createTerminal",
  "startDebugging",
  "createStatusBarItem",
  "showQuickPick",
  "showInputBox",
  "withProgress",
  "createOutputChannel",
  "createWebviewPanel",
  "getConfiguration",
  "secrets",
  "createDiagnosticCollection",
  "createFileSystemWatcher",
  "findFiles",
  "searchText",
  "registerCompletionItemProvider",
  "registerHoverProvider",
  "registerDefinitionProvider",
  "registerTaskProvider",
  "registerDebugConfigurationProvider",
  "registerSnippets",
  "registerKeybindings",
  "registerColorThemes",
  "registerFileIconThemes",
  "showWarningMessage",
  "showErrorMessage",
  "onDidSaveTextDocument",
  "onDidChangeWorkspace",
]);

requireTokens(extensionHostManagerFiles, [
  "startExtension",
  "stopExtension",
  "invokeExtensionCommand",
  "extensionStartBlocker",
  "loadEnabledExtensions",
  "terminal.create",
  "debug.start",
  "workspace.events",
  "statusbar",
  "quickpick",
  "invokeStatusBarItem",
  "resolveQuickPick",
  "inputbox",
  "progress",
  "resolveInputBox",
  "cancelProgress",
  "output",
  "treeview",
  "invokeTreeItem",
  "webview",
  "deliverWebviewMessage",
  "configuration",
  "secrets",
  "diagnostics",
  "workspace.watch",
  "workspace.search",
  "languages",
  "invokeLanguageProviders",
  "tasks",
  "debug.configurations",
  "listExtensionTasks",
  "runExtensionTask",
  "listExtensionDebugConfigurations",
  "startExtensionDebugConfiguration",
  "snippets",
  "keybindings",
  "invokeKeybinding",
  "themes.registerColorThemes",
  "icons.registerFileIconThemes",
  "resolveNotification",
  "emitExtensionEvent",
  "ExtensionHostServices",
]);

requireTokens("src/main/extensions/extension-storage.ts", [
  "createExtensionStorage",
  "asExtensionStorageKey",
]);

requireTokens("src/main/ipc/register-ipc.ts", [
  "safeStorage",
  "extension-storage",
  "extensions:list",
  "extensions:setEnabled",
  "extensions:runCommand",
  "extensions:notification",
  "extensions:statusBar",
  "extensions:runStatusBarItem",
  "extensions:quickPick",
  "extensions:quickPickResult",
  "extensions:inputBox",
  "extensions:inputBoxResult",
  "extensions:progress",
  "extensions:progressCancel",
  "extensions:output",
  "extensions:treeView",
  "extensions:runTreeItem",
  "extensions:webview",
  "extensions:webviewMessage",
  "extensions:diagnostics",
  "extensions:languageProviders",
  "extensions:languageRequest",
  "extensions:taskProviders",
  "extensions:listTasks",
  "extensions:runTask",
  "extensions:stopTask",
  "extensions:debugConfigurationProviders",
  "extensions:listDebugConfigurations",
  "extensions:startDebugConfiguration",
  "extensions:snippets",
  "extensions:keybindings",
  "extensions:runKeybinding",
  "extensions:colorThemes",
  "extensions:iconThemes",
  "extensions:notificationResult",
  "settings:get",
  "settings:set",
]);

requireTokens("src/preload/preload.ts", [
  "extensions",
  "settings",
  "onTaskProvidersChange",
  "listTasks",
  "runTask",
  "onDebugConfigurationProvidersChange",
  "listDebugConfigurations",
  "startDebugConfiguration",
  "onSnippetsChange",
  "onKeybindingsChange",
  "runKeybinding",
  "onColorThemesChange",
  "onIconThemesChange",
]);

requireTokens("src/renderer/components/ExtensionsPanel.tsx", [
  "ExtensionsPanel",
  'sandbox="allow-scripts"',
  "extensionApiVersion",
  "apiVersionRequirement",
  "compatibilityIssues",
  "有効化",
  "registeredCommands",
]);

requireTokens("src/renderer/components/SettingsPanel.tsx", ["SettingsPanel"]);

requireTokens("src/renderer/components/ProblemsPanel.tsx", [
  "ProblemsPanel",
  "extensionDiagnostics",
]);

requireTokens("src/renderer/components/ExtensionInputBox.tsx", [
  "ExtensionInputBox",
  "password",
]);

requireTokens("src/renderer/components/ExtensionProgress.tsx", [
  "ExtensionProgress",
  "cancellable",
]);

requireTokens("src/renderer/App.tsx", [
  "extensions",
  "registerDefinitionProvider",
  "registerEditorOpener",
  "onLanguageProvidersChange",
  "onSnippetsChange",
  "onKeybindingsChange",
  "runKeybinding",
  "onColorThemesChange",
  "onIconThemesChange",
  "InsertAsSnippet",
  "settings",
  "resolveColorTheme",
  "dataset.colorTheme",
  "theme={activeColorThemeId}",
  "EXTENSION_THEME_CSS_VARIABLES",
  "workbench.iconTheme",
]);

requireTokens("src/shared/color-themes.ts", [
  "COLOR_THEMES",
  "touwa-dark",
  "touwa-light",
  "touwa-high-contrast",
  "resolveColorTheme",
]);

requireTokens("src/renderer/monaco-setup.ts", ["defineTheme"]);

requireTokens("src/renderer/styles.css", [
  "--touwa-bg",
  'data-color-theme="touwa-light"',
  'data-color-theme="touwa-high-contrast"',
]);

requireTokens("src/main/settings/settings-schema.ts", [
  "SETTING_DEFS",
  "validateSettingValue",
]);

requireTokens("src/main/settings/settings-service.ts", [
  "getEffectiveSettings",
  "setUserSetting",
  "parseSettingsFile",
]);

if (failures > 0) {
  console.error(`${failures} phase4 check(s) failed`);
  process.exit(1);
}
console.log("verify-phase4: all checks passed");
