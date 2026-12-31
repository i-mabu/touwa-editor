// 🧩 Extension Host 管理の分割ファイル 1/9（ExtensionTerminalInfo 〜 ExtensionDiagnosticLimitCounts）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  type ExtensionEventType,
} from "../../../shared/extension-api.ts";
import {
  type TaskDefinitionTypeInfo,
  type RunConfigurationFieldInfo,
  type DebugConfigurationTypeInfo,
} from "../../../shared/run-configuration-info.ts";
import {
  type LanguageInfo,
  type FileTypeInfo,
} from "../../../shared/language-info.ts";
import {
  type WorkbenchCommandDefinition,
} from "../../../shared/workbench-commands.ts";
import {
  type RegistrationFieldInfo,
  type BuiltinKeybindingInfo,
  type KeybindingSnippetRuleInfo,
  type KeybindingSnippetCategoryId,
} from "../../../shared/keybinding-snippet-info.ts";
import {
  type SettingValue,
} from "../../settings/settings-schema.ts";
import {
  type ThemeIconRuleInfo,
  type ThemeIconCategoryId,
} from "../../../shared/theme-icon-info.ts";
import {
  type EditorOperationRuleInfo,
  type EditorOperationCategoryId,
} from "../../../shared/editor-operation-info.ts";
import {
  type TabWorkspaceRuleInfo,
  type TabWorkspaceCategoryId,
} from "../../../shared/tab-workspace-info.ts";
import {
  type TabWorkspaceLimitRuleInfo,
  type TabWorkspaceLimitCategoryId,
} from "../../../shared/tab-workspace-limit-info.ts";
import {
  type SearchReplaceLimitRuleInfo,
  type SearchReplaceLimitCategoryId,
} from "../../../shared/search-replace-limit-info.ts";
import {
  type CommandLimitRuleInfo,
  type CommandLimitCategoryId,
} from "../../../shared/command-limit-info.ts";
import {
  type KeybindingSnippetLimitRuleInfo,
  type KeybindingSnippetLimitCategoryId,
} from "../../../shared/keybinding-snippet-limit-info.ts";
import {
  type ThemeIconLimitRuleInfo,
  type ThemeIconLimitCategoryId,
} from "../../../shared/theme-icon-limit-info.ts";
import {
  type DisplayLimitRuleInfo,
  type DisplayLimitCategoryId,
} from "../../../shared/display-limit-info.ts";
import {
  type EditorOperationLimitRuleInfo,
  type EditorOperationLimitCategoryId,
} from "../../../shared/editor-operation-limit-info.ts";
import {
  type WorkbenchOperationRuleInfo,
  type WorkbenchOperationCategoryId,
} from "../../../shared/workbench-operation-info.ts";
import {
  type WorkbenchOperationLimitRuleInfo,
  type WorkbenchOperationLimitCategoryId,
} from "../../../shared/workbench-operation-limit-info.ts";
import {
  type LanguageLimitRuleInfo,
  type LanguageLimitCategoryId,
} from "../../../shared/language-limit-info.ts";
import {
  type SettingLimitRuleInfo,
  type SettingLimitCategoryId,
} from "../../../shared/setting-limit-info.ts";
import {
  type ExtensionLimitRuleInfo,
  type ExtensionLimitCategoryId,
} from "../../../shared/extension-limit-info.ts";
import {
  type GitLimitRuleInfo,
  type GitLimitCategoryId,
} from "../../../shared/git-limit-info.ts";
import {
  type WorkspaceLimitRuleInfo,
  type WorkspaceLimitCategoryId,
} from "../../../shared/workspace-limit-info.ts";
import {
  type EditorTabLimitRuleInfo,
  type EditorTabLimitCategoryId,
} from "../../../shared/editor-tab-limit-info.ts";
import {
  type RunConfigurationLimitRuleInfo,
  type RunConfigurationLimitCategoryId,
} from "../../../shared/run-configuration-limit-info.ts";
import {
  type LanguageServerLimitRuleInfo,
  type LanguageServerLimitCategoryId,
} from "../../../shared/language-server-limit-info.ts";
import {
  type FileWatcherLimitRuleInfo,
  type FileWatcherLimitCategoryId,
} from "../../../shared/file-watcher-limit-info.ts";
import {
  type ProcessExecutionLimitRuleInfo,
  type ProcessExecutionLimitCategoryId,
} from "../../../shared/process-execution-limit-info.ts";
import {
  type EventSubscriptionLimitRuleInfo,
  type EventSubscriptionLimitCategoryId,
} from "../../../shared/event-subscription-limit-info.ts";
import {
  type IpcRequestLimitRuleInfo,
  type IpcRequestLimitCategoryId,
} from "../../../shared/ipc-request-limit-info.ts";
import {
  type TypecheckExecutionLimitRuleInfo,
  type TypecheckExecutionLimitCategoryId,
} from "../../../shared/typecheck-execution-limit-info.ts";
import {
  type GitOperationLimitRuleInfo,
  type GitOperationLimitCategoryId,
} from "../../../shared/git-operation-limit-info.ts";
import {
  type DebugAdapterDetectionLimitRuleInfo,
  type DebugAdapterDetectionLimitCategoryId,
} from "../../../shared/debug-adapter-detection-limit-info.ts";
import {
  type PermissionLimitRuleInfo,
  type PermissionLimitCategoryId,
} from "../../../shared/permission-limit-info.ts";
import {
  type ManifestLimitRuleInfo,
  type ManifestLimitCategoryId,
} from "../../../shared/manifest-limit-info.ts";
import {
  type CompatibilityLimitRuleInfo,
  type CompatibilityLimitCategoryId,
} from "../../../shared/compatibility-limit-info.ts";
import {
  type ActivationLimitRuleInfo,
  type ActivationLimitCategoryId,
} from "../../../shared/activation-limit-info.ts";
import {
  type SettingCategoryId,
  type SettingTypeId,
  type SettingScopeId,
} from "../../../shared/setting-info.ts";
import {
  type DisplaySurfaceInfo,
  type DisplayCategoryId,
} from "../../../shared/display-info.ts";
import {
  type EditorTabOperationInfo,
  type EditorTabCategoryId,
} from "../../../shared/editor-tab-info.ts";
import {
  type WorkbenchOperationInfo,
  type WorkbenchCategoryId,
} from "../../../shared/workbench-info.ts";
import {
  type PermissionInfo,
  type PermissionCategoryId,
} from "../../../shared/permission-info.ts";
import {
  type ManifestDeclarationInfo,
  type ManifestCategoryId,
} from "../../../shared/manifest-info.ts";
import {
  type CompatibilityRuleInfo,
  type CompatibilityCategoryId,
} from "../../../shared/compatibility-info.ts";
import {
  type ActivationRuleInfo,
  type ActivationCategoryId,
} from "../../../shared/activation-info.ts";
import {
  type IsolationRuleInfo,
  type IsolationCategoryId,
} from "../../../shared/isolation-info.ts";
import {
  type IsolationLimitRuleInfo,
  type IsolationLimitCategoryId,
} from "../../../shared/isolation-limit-info.ts";
import {
  type ResponseRuleInfo,
  type ResponseCategoryId,
} from "../../../shared/response-info.ts";
import {
  type ResponseLimitRuleInfo,
  type ResponseLimitCategoryId,
} from "../../../shared/response-limit-info.ts";
import {
  type FileOperationRuleInfo,
  type FileOperationCategoryId,
} from "../../../shared/file-operation-info.ts";
import {
  type FileOperationLimitRuleInfo,
  type FileOperationLimitCategoryId,
} from "../../../shared/file-operation-limit-info.ts";
import {
  type SearchLimitRuleInfo,
  type SearchLimitCategoryId,
} from "../../../shared/search-limit-info.ts";
import {
  type LanguageFeatureLimitRuleInfo,
  type LanguageFeatureLimitCategoryId,
} from "../../../shared/language-feature-limit-info.ts";
import {
  type DiagnosticLimitRuleInfo,
  type DiagnosticLimitCategoryId,
} from "../../../shared/diagnostic-limit-info.ts";
import {
  type SearchRuleInfo,
  type SearchCategoryId,
} from "../../../shared/search-info.ts";
import {
  type LanguageFeatureRuleInfo,
  type LanguageFeatureCategoryId,
} from "../../../shared/language-feature-info.ts";
import {
  type DiagnosticRuleInfo,
  type DiagnosticCategoryId,
} from "../../../shared/diagnostic-info.ts";
import {
  type DebugExecutionRuleInfo,
  type DebugExecutionCategoryId,
} from "../../../shared/debug-execution-info.ts";
import {
  type TerminalRuleInfo,
  type TerminalCategoryId,
} from "../../../shared/terminal-info.ts";
import {
  type OutputRuleInfo,
  type OutputCategoryId,
} from "../../../shared/output-info.ts";
import {
  type NotificationRuleInfo,
  type NotificationCategoryId,
} from "../../../shared/notification-info.ts";
import {
  type ProgressRuleInfo,
  type ProgressCategoryId,
} from "../../../shared/progress-info.ts";
import {
  type QuickPickRuleInfo,
  type QuickPickCategoryId,
} from "../../../shared/quickpick-info.ts";
import {
  type InputBoxRuleInfo,
  type InputBoxCategoryId,
} from "../../../shared/inputbox-info.ts";
import {
  type StatusBarRuleInfo,
  type StatusBarCategoryId,
} from "../../../shared/statusbar-info.ts";
import {
  type TreeViewRuleInfo,
  type TreeViewCategoryId,
} from "../../../shared/treeview-info.ts";
import {
  type WebviewRuleInfo,
  type WebviewCategoryId,
} from "../../../shared/webview-info.ts";
import {
  type ConfigurationSecretsRuleInfo,
  type ConfigurationSecretsCategoryId,
} from "../../../shared/configuration-secrets-info.ts";
import {
  type CommandRuleInfo,
  type CommandCategoryId,
} from "../../../shared/command-info.ts";
import {
  type TaskExecutionRuleInfo,
  type TaskExecutionCategoryId,
} from "../../../shared/task-execution-info.ts";
import {
  type StorageRuleInfo,
  type StorageCategoryId,
} from "../../../shared/storage-info.ts";
import {
  type StorageLimitRuleInfo,
  type StorageLimitCategoryId,
} from "../../../shared/storage-limit-info.ts";
import {
  type StartupRuleInfo,
  type StartupCategoryId,
} from "../../../shared/startup-info.ts";
import {
  type StartupLimitRuleInfo,
  type StartupLimitCategoryId,
} from "../../../shared/startup-limit-info.ts";

/** 💡 拡張が作成したターミナルの情報。 */
export type ExtensionTerminalInfo = {
  id: string;
  name: string;
  shell: string;
  mode: "pty" | "pipe";
};

/** 💡 拡張APIから開始するデバッグのブレークポイント。 */
export type ExtensionBreakpoint = {
  relativePath: string;
  line: number;
};

/**
 * 💡 ターミナル・デバッグの実体は所有ウィンドウ側（IPC）が持つため、
 * 💡 マネージャーへはサービスとして注入する。未注入の環境では
 * 💡 terminal.create / debug.start は使えない（fail-closed）。
 */
export type ExtensionHostServices = {
  createTerminal: (options: {
    name: string;
    extensionId: string;
    scope: "user" | "workspace";
    workspaceRoot: string;
    onData: (text: string) => void;
    onExit: () => void;
  }) => Promise<Omit<ExtensionTerminalInfo, "name">>;
  writeTerminal: (id: string, data: string) => boolean;
  disposeTerminal: (id: string) => boolean;
  startDebugging: (options: {
    workspaceRoot: string;
    relativePath: string;
    breakpoints: ExtensionBreakpoint[];
    // 💡 拡張が提供した adapter 型の構成だけが指定する。
    // 💡 実在と拡張子の一致は所有ウィンドウ側で検証する。
    adapterId?: string | null;
  }) => Promise<{ backend: string }>;
  stopDebugging: () => Promise<boolean>;
  // 💡 本体設定の実効値。未注入の環境では設定参照を使えない。
  getAppSettings?: (options: {
    workspaceRoot: string | null;
  }) => Promise<Record<string, SettingValue>>;
  // 💡 本体バージョン。未注入の環境では本体情報を参照できない。
  getAppVersion?: () => string;
  // 💡 所有ウィンドウのターミナル一覧。未注入の環境では参照できない。
  getTerminals?: (options: {
    workspaceRoot: string;
  }) => Promise<unknown>;
  // 💡 所有ウィンドウのデバッグセッション状態。未注入では参照できない。
  getDebugSession?: (options: {
    workspaceRoot: string;
  }) => Promise<unknown>;
  // 💡 所有ウィンドウの問題（tsc・言語サーバー）。未注入では参照できない。
  // 💡 拡張の診断はマネージャーが所有ウィンドウ分を合わせて返す。
  getProblems?: (options: {
    workspaceRoot: string;
  }) => Promise<unknown>;
  // 💡 拡張起動後にワークスペースが切り替わっていないか確かめる。
  assertWorkspaceCurrent?: (options: {
    workspaceRoot: string;
  }) => Promise<void> | void;
};

/** 💡 拡張がステータスバーへ表示する項目。 */
export type ExtensionStatusBarItem = {
  id: string;
  text: string;
  tooltip: string;
  visible: boolean;
  // 💡 クリックで実行するコマンド。マニフェスト宣言済みのものだけ。
  command: string | null;
};

/** 💡 クイックピックの候補。所有ウィンドウへ渡すのは表示用だけ。 */
export type ExtensionQuickPickItem = {
  label: string;
  description: string;
  detail: string;
};

/**
 * 💡 クイックピックの表示要求。候補の value は Main 側だけに保持し、
 * 💡 所有ウィンドウへは表示文字列と添字だけを渡す。
 */
export type ExtensionQuickPickRequest = {
  requestId: number;
  extensionId: string;
  scope: "user" | "workspace";
  placeHolder: string;
  canPickMany: boolean;
  items: ExtensionQuickPickItem[];
};

/**
 * 💡 入力ボックスの表示要求。初期値は拡張が指定したものだけで、
 * 💡 入力結果は要求した拡張だけへ返し、ログへは残さない。
 */
export type ExtensionInputBoxRequest = {
  requestId: number;
  extensionId: string;
  scope: "user" | "workspace";
  prompt: string;
  placeHolder: string;
  value: string;
  password: boolean;
};

/** 💡 進捗表示の現在形。所有ウィンドウへそのまま渡す。 */
export type ExtensionProgressItem = {
  id: number;
  extensionId: string;
  scope: "user" | "workspace";
  title: string;
  message: string;
  // 💡 0〜100 の累計。increment 未指定の間は null（不定）。
  percent: number | null;
  cancellable: boolean;
  cancelled: boolean;
};

/** 💡 ステータスバー項目の変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionStatusBarChange = {
  extensionId: string;
  scope: "user" | "workspace";
  items: ExtensionStatusBarItem[];
};

/**
 * 💡 拡張へ届けるイベント。相対パスなど最小限の情報だけで、
 * 💡 本文・絶対パス・秘密情報は含めない。
 */
export type ExtensionEvent = {
  type: ExtensionEventType;
  relativePath?: string;
  newRelativePath?: string;
  hasWorkspace?: boolean;
};

/** 💡 拡張ごとの出力チャンネル。内容は拡張ごとに分離し上限で切る。 */
export type ExtensionOutputChannel = {
  id: string;
  name: string;
  text: string;
  visible: boolean;
};

/** 💡 出力チャンネルの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionOutputChange = {
  extensionId: string;
  scope: "user" | "workspace";
  channels: ExtensionOutputChannel[];
};

/** 💡 ツリービューの項目。commandArgs は Main 側だけに保持する。 */
export type ExtensionTreeItem = {
  id: string;
  label: string;
  description: string;
  tooltip: string;
  expanded: boolean;
  // 💡 クリックで実行するコマンド。マニフェスト宣言済みのものだけ。
  command: string | null;
  children: ExtensionTreeItem[];
};

export type StoredExtensionTreeItem = ExtensionTreeItem & {
  commandArgs: (string | number | boolean | null)[];
  children: StoredExtensionTreeItem[];
};

/** 💡 拡張ごとのツリービュー。項目は上限内で検証済みのものだけ。 */
export type ExtensionTreeView = {
  id: string;
  title: string;
  visible: boolean;
  items: ExtensionTreeItem[];
};

export type StoredExtensionTreeView = Omit<ExtensionTreeView, "items"> & {
  items: StoredExtensionTreeItem[];
};

/** 💡 ツリービューの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionTreeViewChange = {
  extensionId: string;
  scope: "user" | "workspace";
  views: ExtensionTreeView[];
};

/**
 * 💡 拡張ごとの Webview パネル。所有ウィンドウへ渡すのは Main が
 * 💡 CSP とブリッジを組み込んだ文書だけで、拡張が渡した HTML は
 * 💡 本文断片としてその中へ入る。外部リソースは CSP で遮断する。
 */
export type ExtensionWebviewPanel = {
  id: string;
  title: string;
  visible: boolean;
  document: string;
};

/** 💡 Webview パネルの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionWebviewChange = {
  extensionId: string;
  scope: "user" | "workspace";
  panels: ExtensionWebviewPanel[];
};

/**
 * 💡 拡張から Webview へのメッセージ。検証済みの単純な JSON 値だけを
 * 💡 所有ウィンドウへ渡し、表示中の iframe へ転送させる。
 */
export type ExtensionWebviewMessage = {
  extensionId: string;
  scope: "user" | "workspace";
  panelId: string;
  message: unknown;
};

/** 💡 拡張が表示する診断情報の重要度。 */
export type ExtensionDiagnosticSeverity =
  | "error"
  | "warning"
  | "information"
  | "hint";

/** 💡 拡張が表示する診断情報1件。パスはワークスペース内の相対パスだけ。 */
export type ExtensionDiagnostic = {
  relativePath: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  severity: ExtensionDiagnosticSeverity;
  message: string;
  source: string;
  code: string;
};

/** 💡 拡張ごとの診断コレクション。他拡張の診断とは分離する。 */
export type ExtensionDiagnosticCollection = {
  id: string;
  name: string;
  diagnostics: ExtensionDiagnostic[];
};

/** 💡 診断情報の変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionDiagnosticsChange = {
  extensionId: string;
  scope: "user" | "workspace";
  collections: ExtensionDiagnosticCollection[];
};

/** 💡 拡張が作成したファイル監視。対象はワークスペース内だけ。 */
export type ExtensionFileWatcher = {
  id: string;
  pattern: string;
};

/** 💡 ファイル監視へ届ける変化の種類。 */
export type ExtensionFileWatcherKind = "create" | "change" | "delete";

/** 💡 拡張が提供できる言語機能の種類。 */
export type ExtensionLanguageProviderKind =
  | "completion"
  | "hover"
  | "definition";

/** 💡 拡張が登録した言語機能プロバイダー。対象は言語IDで絞る。 */
export type ExtensionLanguageProvider = {
  id: string;
  kind: ExtensionLanguageProviderKind;
  languages: string[];
  triggerCharacters: string[];
};

/** 💡 言語機能プロバイダーの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionLanguageProvidersChange = {
  extensionId: string;
  scope: "user" | "workspace";
  providers: ExtensionLanguageProvider[];
};

/**
 * 💡 言語機能の要求。拡張へ渡すのは相対パス・言語ID・現在行・
 * 💡 カーソル位置の単語だけで、本文全体や絶対パスは含めない。
 */
export type ExtensionLanguageRequest = {
  languageId: string;
  relativePath: string;
  line: number;
  column: number;
  word: string;
  lineText: string;
};

/** 💡 拡張が返す補完候補1件。表示文字列は上限で切ってある。 */
export type ExtensionCompletionItem = {
  label: string;
  kind: string;
  detail: string;
  documentation: string;
  insertText: string;
  filterText: string;
  sortText: string;
};

/** 💡 拡張が返すホバー。contents は表示用テキストだけ。 */
export type ExtensionHover = {
  contents: string;
  range: {
    startLine: number;
    startColumn: number;
    endLine: number;
    endColumn: number;
  } | null;
};

/** 💡 拡張が返す定義位置。パスはワークスペース内の相対パスだけ。 */
export type ExtensionDefinitionLocation = {
  relativePath: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
};

/** 💡 言語機能の集約結果。種類ごとに使う項目だけが埋まる。 */
export type ExtensionLanguageResult = {
  completions: ExtensionCompletionItem[];
  hovers: ExtensionHover[];
  definitions: ExtensionDefinitionLocation[];
};

/**
 * 💡 拡張が提供できるタスクの形。実行コマンドはアプリが決め、
 * 💡 拡張はコマンド文字列を指定できない。
 * 💡 workspace は `.touwa/tasks.json` のラベル参照、npm は
 * 💡 スクリプト名、node / python はワークスペース内のファイル。
 */
export type ExtensionTaskType = "workspace" | "npm" | "node" | "python";

/** 💡 拡張が登録したタスクプロバイダー。 */
export type ExtensionTaskProvider = {
  id: string;
  type: ExtensionTaskType;
};

/** 💡 タスクプロバイダーの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionTaskProvidersChange = {
  extensionId: string;
  scope: "user" | "workspace";
  providers: ExtensionTaskProvider[];
};

/**
 * 💡 拡張が提供したタスク1件（表示用）。実行に使う定義そのものは
 * 💡 Main 側だけに保持し、所有ウィンドウは id だけを指定する。
 */
export type ExtensionProvidedTask = {
  id: string;
  extensionId: string;
  scope: "user" | "workspace";
  type: ExtensionTaskType;
  label: string;
  detail: string;
};

export type StoredExtensionProvidedTask = ExtensionProvidedTask & {
  taskLabel: string | null;
  script: string | null;
  program: string | null;
  args: string[];
};

/**
 * 💡 拡張が提供できるデバッグ構成の形。後端とコマンドはアプリが
 * 💡 決め、拡張はコマンド文字列を指定できない。adapter は
 * 💡 `.touwa/debug.json` のアダプター id 参照。
 */
export type ExtensionDebugConfigurationType =
  | "node"
  | "python"
  | "go"
  | "adapter";

/** 💡 拡張が登録したデバッグ構成プロバイダー。 */
export type ExtensionDebugConfigurationProvider = {
  id: string;
  type: ExtensionDebugConfigurationType;
};

/** 💡 デバッグ構成プロバイダーの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionDebugConfigurationProvidersChange = {
  extensionId: string;
  scope: "user" | "workspace";
  providers: ExtensionDebugConfigurationProvider[];
};

/**
 * 💡 拡張が提供したデバッグ構成1件（表示用）。実行に使う定義は
 * 💡 Main 側だけに保持し、所有ウィンドウは id だけを指定する。
 */
export type ExtensionProvidedDebugConfiguration = {
  id: string;
  extensionId: string;
  scope: "user" | "workspace";
  type: ExtensionDebugConfigurationType;
  name: string;
  detail: string;
  program: string;
};

export type StoredExtensionProvidedDebugConfiguration =
  ExtensionProvidedDebugConfiguration & {
    adapterId: string | null;
  };

/** 💡 拡張が提供するスニペット1件。本文は Monaco のスニペット記法。 */
export type ExtensionSnippet = {
  label: string;
  prefix: string;
  body: string;
  description: string;
  detail: string;
};

/** 💡 拡張が登録したスニペット一式。対象は言語IDで絞る。 */
export type ExtensionSnippetRegistration = {
  id: string;
  languages: string[];
  snippets: ExtensionSnippet[];
};

/** 💡 スニペットの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionSnippetsChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionSnippetRegistration[];
};

/** 💡 キーバインドが有効な場面。アプリが決めた値だけを受け付ける。 */
export type ExtensionKeybindingWhen = "always" | "editorFocus";

/**
 * 💡 拡張が提供するキーバインド1件（表示用）。実行できるのは
 * 💡 マニフェスト宣言済みコマンドだけで、args は Main 側だけに保持する。
 */
export type ExtensionKeybinding = {
  id: string;
  key: string;
  command: string;
  when: ExtensionKeybindingWhen;
};

export type StoredExtensionKeybinding = ExtensionKeybinding & {
  args: (string | number | boolean | null)[];
};

/** 💡 拡張が登録したキーバインド一式。 */
export type ExtensionKeybindingRegistration = {
  id: string;
  bindings: ExtensionKeybinding[];
};

export type StoredExtensionKeybindingRegistration = {
  id: string;
  bindings: StoredExtensionKeybinding[];
};

/** 💡 キーバインドの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionKeybindingsChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionKeybindingRegistration[];
};

/** 💡 拡張が提供するカラーテーマのトークン色1件。 */
export type ExtensionTokenColor = {
  token: string;
  foreground: string;
  background: string;
  fontStyle: string;
};

/**
 * 💡 拡張が提供するカラーテーマ1件。色は検証済みの16進表記だけで、
 * 💡 CSS・URL・ファイルパス等の外部リソースは受け付けない。id は
 * 💡 スコープ＋拡張IDで名前空間化した設定保存用の形。
 */
export type ExtensionColorTheme = {
  id: string;
  label: string;
  colorScheme: "dark" | "light";
  monacoBase: "vs" | "vs-dark" | "hc-black";
  colors: Record<string, string>;
  editorColors: Record<string, string>;
  tokenColors: ExtensionTokenColor[];
};

/** 💡 拡張が登録したカラーテーマ一式。 */
export type ExtensionColorThemeRegistration = {
  id: string;
  themes: ExtensionColorTheme[];
};

/** 💡 カラーテーマの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionColorThemesChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionColorThemeRegistration[];
};

/**
 * 💡 拡張が提供するファイルアイコン1件。画像ファイルやSVGではなく、
 * 💡 検証済みの短いグリフと16進色だけを受け付ける。
 */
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

/** 💡 拡張が提供するファイルアイコンテーマ1件。 */
export type ExtensionIconTheme = {
  id: string;
  label: string;
  icons: ExtensionFileIcon[];
};

/** 💡 拡張が登録したファイルアイコンテーマ一式。 */
export type ExtensionIconThemeRegistration = {
  id: string;
  themes: ExtensionIconTheme[];
};

/** 💡 ファイルアイコンテーマの変化。所有ウィンドウへそのまま渡す。 */
export type ExtensionIconThemesChange = {
  extensionId: string;
  scope: "user" | "workspace";
  registrations: ExtensionIconThemeRegistration[];
};

/** 💡 エディタ内の範囲。行・列とも1始まりで、終了位置を含む形で表す。 */
export type ExtensionEditorRange = {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
};

/** 💡 現在の選択範囲。text は上限で切った場合に textTruncated が立つ。 */
export type ExtensionEditorSelection = ExtensionEditorRange & {
  text: string;
  textTruncated: boolean;
};

/**
 * 💡 現在開いているエディタの情報。パスはワークスペース内の相対パス
 * 💡 だけで、本文全体や絶対パスは含めない。
 */
export type ExtensionActiveEditor = {
  relativePath: string;
  languageId: string;
  lineCount: number;
  isDirty: boolean;
  selection: ExtensionEditorSelection;
};

/** 💡 開いているタブ1件の情報。本文や絶対パスは含めない。 */
export type ExtensionTabInfo = {
  relativePath: string;
  languageId: string;
  isDirty: boolean;
  isActive: boolean;
  groupIndex: number;
  tabIndex: number;
};

/** 💡 開いているタブの一覧。上限で切った場合に truncated が立つ。 */
export type ExtensionTabsResult = {
  tabs: ExtensionTabInfo[];
  truncated: boolean;
};

/** 💡 タブ操作の結果。対象が無い場合は applied が false になる。 */
export type ExtensionTabOperationResult = {
  applied: boolean;
  tab: ExtensionTabInfo | null;
};

/** 💡 拡張へ公開する本体コマンド1件。 */
export type ExtensionWorkbenchCommand = WorkbenchCommandDefinition;

/** 💡 本体コマンド実行の結果。対象が無い場合は applied が false。 */
export type ExtensionWorkbenchCommandResult = {
  applied: boolean;
  command: ExtensionWorkbenchCommand | null;
};

/** 💡 本体設定の参照結果。変更はできない。 */
export type ExtensionAppSettings = Record<string, SettingValue>;

/** 💡 所有ウィンドウのターミナル1件の状態。出力や入力は含めない。 */
export type ExtensionWorkbenchTerminal = {
  id: string;
  name: string;
  shell: string;
  mode: "pty" | "pipe";
  source: "user" | "extension";
  ownedByExtension: boolean;
  running: true;
};

/** 💡 所有ウィンドウのターミナル一覧。上限で切ると truncated が立つ。 */
export type ExtensionWorkbenchTerminalsResult = {
  terminals: ExtensionWorkbenchTerminal[];
  truncated: boolean;
};

/** 💡 ワークスペースタスクの実行結果。出力は上限で切る。 */
export type ExtensionWorkbenchTaskResult = {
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
  error: string | null;
};

/** 💡 ワークスペースタスク1件の状態。command や args は含めない。 */
export type ExtensionWorkbenchTask = {
  label: string;
  running: boolean;
  lastResult: ExtensionWorkbenchTaskResult | null;
};

/** 💡 ワークスペースタスクの一覧と読み込みエラー。 */
export type ExtensionWorkbenchTasksResult = {
  tasks: ExtensionWorkbenchTask[];
  error: string | null;
};

/** 💡 デバッグセッションの呼び出しフレーム1件。本文は含めない。 */
export type ExtensionDebugFrame = {
  name: string;
  relativePath: string;
  line: number;
  column: number;
};

/** 💡 所有ウィンドウのデバッグセッション状態。変数の値は含めない。 */
export type ExtensionDebugSession = {
  active: boolean;
  backend: "builtin" | "dap" | null;
  status: "idle" | "running" | "paused" | "terminated";
  reason: string | null;
  relativePath: string | null;
  ownedByExtension: boolean;
  frames: ExtensionDebugFrame[];
  framesTruncated: boolean;
};

/** 💡 Git の変更1件。パスはワークスペース内の相対パスだけ。 */
export type ExtensionGitStatusEntry = {
  relativePath: string;
  originalPath: string | null;
  indexStatus: string;
  worktreeStatus: string;
  kind: "tracked" | "renamed" | "unmerged" | "untracked" | "ignored";
};

/** 💡 Git の状態。参照のみで、書き込み操作は提供しない。 */
export type ExtensionGitStatus = {
  isRepository: boolean;
  branch: string | null;
  upstream: string | null;
  ahead: number;
  behind: number;
  entries: ExtensionGitStatusEntry[];
  truncated: boolean;
};

/** 💡 Git のコミット1件。メールアドレスは含めない。 */
export type ExtensionGitCommit = {
  hash: string;
  shortHash: string;
  subject: string;
  authorName: string;
  authorTime: number;
};

/** 💡 Git の履歴。新しい順に上限件数まで返す。 */
export type ExtensionGitLogResult = {
  commits: ExtensionGitCommit[];
};

/** 💡 ワークスペース検索の一致1件。本文は一致行だけを上限で切る。 */
export type ExtensionSearchMatch = {
  relativePath: string;
  line: number;
  column: number;
  lineText: string;
};

/** 💡 ワークスペース検索の結果。置換は含まない。 */
export type ExtensionSearchResult = {
  matches: ExtensionSearchMatch[];
  truncated: boolean;
  filesSearched: number;
  filesMatched: number;
};

/** 💡 ファイル名検索の結果。 */
export type ExtensionFindFilesResult = {
  files: string[];
  truncated: boolean;
};

/** 💡 問題（診断）1件。パスはワークスペース内の相対パスだけ。 */
export type ExtensionProblem = {
  relativePath: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  severity: ExtensionDiagnosticSeverity;
  message: string;
  source: string;
  code: string;
};

/** 💡 問題の一覧。上限で切ると truncated が立つ。 */
export type ExtensionProblemsResult = {
  problems: ExtensionProblem[];
  truncated: boolean;
  total: number;
};

/** 💡 問題の重要度別・発生元別の件数。 */
export type ExtensionProblemCounts = {
  total: number;
  bySeverity: Record<ExtensionDiagnosticSeverity, number>;
  bySource: { source: string; count: number }[];
};

/** 💡 ワークスペース内の項目1件。本文と絶対パスは含めない。 */
export type ExtensionWorkspaceEntry = {
  name: string;
  relativePath: string;
  kind: "file" | "directory";
  size: number | null;
  mtimeMs: number | null;
};

/**
 * 💡 ワークスペースの概要。フォルダー名と相対パスだけを返し、
 * 💡 絶対パス・本文・隠しファイルは含めない。参照のみ。
 */
export type ExtensionWorkspaceInfo = {
  name: string;
  rootEntries: ExtensionWorkspaceEntry[];
  rootEntriesTruncated: boolean;
  rootFileCount: number;
  rootDirectoryCount: number;
  fileCount: number;
  filesTruncated: boolean;
  maxDepth: number;
  extensions: { extension: string; count: number }[];
  topLevelDirectories: { name: string; fileCount: number }[];
};

/** 💡 拡張1件の公開情報。設定値・秘密情報・フォルダーは含めない。 */
export type ExtensionPublicInfo = {
  id: string;
  name: string;
  displayName: string;
  version: string;
  description: string;
  publisher: string;
  scope: "user" | "workspace";
  capabilities: string[];
  commands: { command: string; title: string }[];
  activationEvents: string[];
  engineRequirement: string | null;
  apiVersionRequirement: string | null;
  compatibilityStatus: string;
  isSelf: boolean;
  running: boolean;
  ready: boolean;
  registeredCommandCount: number;
};

/** 💡 有効な拡張の一覧。所有ウィンドウで実行中のものだけ。 */
export type ExtensionEnabledResult = {
  extensions: ExtensionPublicInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 本体の公開情報。設定値や絶対パスは含めない。 */
export type ExtensionAppInfo = {
  name: string;
  version: string;
  extensionApiVersion: string;
  capabilities: { id: string; since: string; description: string }[];
};

/** 💡 対応言語の一覧。 */
export type ExtensionLanguageListResult = {
  languages: LanguageInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ファイル種別の一覧。 */
export type ExtensionFileTypeListResult = {
  fileTypes: FileTypeInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 タスク定義の対応形式の一覧。定義ファイルの項目説明つき。 */
export type ExtensionTaskDefinitionTypeListResult = {
  types: TaskDefinitionTypeInfo[];
  truncated: boolean;
  total: number;
  definitionFile: string;
  fileFields: RunConfigurationFieldInfo[];
};

/**
 * 💡 タスク定義1件の公開情報。コマンド文字列・引数の値・作業
 * 💡 フォルダー・対象ファイル・スクリプト名は含めない。
 */
export type ExtensionTaskDefinitionInfo = {
  source: "workspace" | "extension";
  type: ExtensionTaskType;
  label: string;
  detail: string;
  extensionId: string | null;
  scope: "user" | "workspace" | null;
  argCount: number;
  hasCustomCwd: boolean;
  running: boolean;
};

/** 💡 タスク定義の一覧。tasks.json が不正なら error に理由が入る。 */
export type ExtensionTaskDefinitionListResult = {
  definitions: ExtensionTaskDefinitionInfo[];
  truncated: boolean;
  total: number;
  error: string | null;
};

/** 💡 タスク定義の件数集計。 */
export type ExtensionTaskDefinitionCounts = {
  total: number;
  bySource: { workspace: number; extension: number };
  byType: Record<ExtensionTaskType, number>;
  running: number;
  error: string | null;
};

/** 💡 デバッグ構成の対応形式の一覧。定義ファイルの項目説明つき。 */
export type ExtensionDebugConfigurationTypeListResult = {
  types: DebugConfigurationTypeInfo[];
  truncated: boolean;
  total: number;
  definitionFile: string;
  fileFields: RunConfigurationFieldInfo[];
};

/**
 * 💡 デバッグアダプター1件の公開情報。コマンド文字列・引数の値・
 * 💡 起動引数の値は含めない。
 */
export type ExtensionDebugAdapterInfo = {
  source: "builtin" | "workspace";
  id: string;
  label: string;
  extensions: string[];
  mode: "auto" | "manual" | "workspace";
  available: boolean;
  hint: string;
  argCount: number;
  hasLaunch: boolean;
  launchKeyCount: number;
};

/** 💡 デバッグアダプターの一覧。debug.json が不正なら error に理由が入る。 */
export type ExtensionDebugAdapterListResult = {
  adapters: ExtensionDebugAdapterInfo[];
  truncated: boolean;
  total: number;
  error: string | null;
};

/**
 * 💡 デバッグ構成1件の公開情報。対象ファイルとアダプター id は
 * 💡 含めない。
 */
export type ExtensionDebugConfigurationInfo = {
  source: "extension";
  extensionId: string;
  scope: "user" | "workspace";
  type: ExtensionDebugConfigurationType;
  name: string;
  detail: string;
  hasAdapter: boolean;
};

/** 💡 デバッグ構成の一覧。拡張が提供し取得済みの分だけ。 */
export type ExtensionDebugConfigurationListResult = {
  configurations: ExtensionDebugConfigurationInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 デバッグ構成とアダプターの件数集計。 */
export type ExtensionDebugConfigurationCounts = {
  total: number;
  byType: Record<ExtensionDebugConfigurationType, number>;
  adapters: {
    total: number;
    builtin: number;
    workspace: number;
    available: number;
  };
  error: string | null;
};

/**
 * 💡 キー割り当て1件の公開情報。拡張分の args の値は含めず件数だけを
 * 💡 返す。組み込み分は extensionId / scope が null。
 */
export type ExtensionKeybindingInfo = {
  source: "builtin" | "extension";
  key: string;
  displayKey: string;
  command: string;
  title: string;
  when: ExtensionKeybindingWhen;
  extensionId: string | null;
  scope: "user" | "workspace" | null;
  argCount: number;
  reserved: boolean;
};

/** 💡 キー割り当ての一覧。拡張分は所有ウィンドウの登録済み分だけ。 */
export type ExtensionKeybindingListResult = {
  bindings: ExtensionKeybindingInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 キー割り当ての登録形式の情報。修飾キー・when・項目説明つき。 */
export type ExtensionKeybindingFormatInfo = {
  modifiers: { id: string; aliases: string[] }[];
  whenValues: { id: ExtensionKeybindingWhen; description: string }[];
  fields: RegistrationFieldInfo[];
  builtin: BuiltinKeybindingInfo[];
};

/** 💡 キー割り当ての件数集計。 */
export type ExtensionKeybindingCounts = {
  total: number;
  bySource: { builtin: number; extension: number };
  byWhen: Record<ExtensionKeybindingWhen, number>;
  registrations: number;
};

/**
 * 💡 スニペット1件の公開情報。本文は含めず、文字数とタブストップの
 * 💡 有無だけを返す。
 */
export type ExtensionSnippetInfo = {
  source: "extension";
  extensionId: string;
  scope: "user" | "workspace";
  languages: string[];
  label: string;
  prefix: string;
  description: string;
  detail: string;
  bodyLength: number;
  hasTabstops: boolean;
};

/** 💡 スニペットの一覧。所有ウィンドウの登録済み分だけ。 */
export type ExtensionSnippetListResult = {
  snippets: ExtensionSnippetInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 スニペットの登録形式の情報。項目説明つき。 */
export type ExtensionSnippetFormatInfo = {
  fields: RegistrationFieldInfo[];
  maxRegistrationsPerExtension: number;
  maxSnippetsPerRegistration: number;
  maxSnippetsPerExtension: number;
};

/** 💡 スニペットの件数集計。対象言語別（最大50件）つき。 */
export type ExtensionSnippetCounts = {
  total: number;
  registrations: number;
  byLanguage: { language: string; count: number }[];
};

/**
 * 💡 カラーテーマ1件の公開情報。id は設定へ保存する形（拡張分は
 * 💡 名前空間化済み）で、色の値は一覧では件数だけを返す。
 */
export type ExtensionColorThemeInfo = {
  source: "builtin" | "extension";
  id: string;
  localId: string;
  label: string;
  colorScheme: "dark" | "light";
  monacoBase: "vs" | "vs-dark" | "hc-black";
  extensionId: string | null;
  scope: "user" | "workspace" | null;
  isDefault: boolean;
  colorCount: number;
  editorColorCount: number;
  tokenColorCount: number;
};

/** 💡 カラーテーマ1件の詳細。検証済みの16進色だけを含む。 */
export type ExtensionColorThemeDetail = ExtensionColorThemeInfo & {
  colors: Record<string, string>;
  editorColors: Record<string, string>;
  tokenColors: ExtensionTokenColor[];
};

/** 💡 カラーテーマの一覧。拡張分は所有ウィンドウの登録済み分だけ。 */
export type ExtensionColorThemeListResult = {
  themes: ExtensionColorThemeInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 カラーテーマの登録形式の情報。許可キーと上限つき。 */
export type ExtensionColorThemeFormatInfo = {
  fields: RegistrationFieldInfo[];
  colorSchemes: { id: "dark" | "light"; description: string }[];
  monacoBases: {
    id: "vs" | "vs-dark" | "hc-black";
    description: string;
  }[];
  colorKeys: string[];
  requiredColorKeys: string[];
  editorColorKeys: string[];
  maxRegistrationsPerExtension: number;
  maxThemesPerRegistration: number;
  maxThemesPerExtension: number;
  maxTokenColorsPerTheme: number;
};

/** 💡 カラーテーマの件数集計。 */
export type ExtensionColorThemeCounts = {
  total: number;
  bySource: { builtin: number; extension: number };
  byColorScheme: { dark: number; light: number };
  registrations: number;
};

/** 💡 現在選択中のカラーテーマ。利用できない場合は theme が null。 */
export type ExtensionCurrentColorTheme = {
  id: string;
  available: boolean;
  theme: ExtensionColorThemeInfo | null;
};

/**
 * 💡 ファイルアイコンテーマ1件の公開情報。id は設定へ保存する形
 * 💡 （拡張分は名前空間化済み）で、一覧では件数だけを返す。
 */
export type ExtensionIconThemeInfo = {
  source: "builtin" | "extension";
  id: string;
  localId: string;
  label: string;
  extensionId: string | null;
  scope: "user" | "workspace" | null;
  isDefault: boolean;
  iconCount: number;
  extensionAssociationCount: number;
  fileNameAssociationCount: number;
  languageAssociationCount: number;
  folderIconCount: number;
  hasDefaultFile: boolean;
  hasDefaultFolder: boolean;
};

/** 💡 ファイルアイコンテーマ1件の詳細。アイコンは上限で切る。 */
export type ExtensionIconThemeDetail = ExtensionIconThemeInfo & {
  icons: ExtensionFileIcon[];
  iconsTruncated: boolean;
};

/** 💡 アイコンテーマの一覧。拡張分は所有ウィンドウの登録済み分だけ。 */
export type ExtensionIconThemeListResult = {
  themes: ExtensionIconThemeInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 アイコンテーマの登録形式の情報。上限つき。 */
export type ExtensionIconThemeFormatInfo = {
  fields: RegistrationFieldInfo[];
  maxRegistrationsPerExtension: number;
  maxThemesPerRegistration: number;
  maxThemesPerExtension: number;
  maxIconsPerTheme: number;
  maxAssociationsPerIcon: number;
  maxGlyphCodePoints: number;
};

/** 💡 アイコンテーマの件数集計。 */
export type ExtensionIconThemeCounts = {
  total: number;
  bySource: { builtin: number; extension: number };
  registrations: number;
};

/** 💡 現在選択中のアイコンテーマ。利用できない場合は theme が null。 */
export type ExtensionCurrentIconTheme = {
  id: string;
  available: boolean;
  theme: ExtensionIconThemeInfo | null;
};

/**
 * 💡 設定項目1件の定義情報。現在値は含めず、型・既定値・説明・
 * 💡 制約だけを返す。変更経路は提供しない。
 */
export type ExtensionSettingDefinitionInfo = {
  key: string;
  title: string;
  description: string;
  category: SettingCategoryId;
  type: SettingTypeId;
  default: SettingValue;
  min: number | null;
  max: number | null;
  maxLength: number | null;
  values: string[];
  pattern: string | null;
  scope: SettingScopeId;
  workspaceAllowed: boolean;
};

/** 💡 設定項目の定義の一覧。 */
export type ExtensionSettingDefinitionListResult = {
  definitions: ExtensionSettingDefinitionInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 設定項目の定義形式の情報。型・範囲・分類の説明つき。 */
export type ExtensionSettingDefinitionFormatInfo = {
  fields: RegistrationFieldInfo[];
  types: { id: SettingTypeId; description: string }[];
  scopes: { id: SettingScopeId; description: string }[];
  categories: { id: SettingCategoryId; description: string }[];
  maxDefinitionsReturned: number;
  maxKeyChars: number;
};

/** 💡 設定項目の定義の件数集計。型・範囲・分類別。 */
export type ExtensionSettingDefinitionCounts = {
  total: number;
  byType: Record<SettingTypeId, number>;
  byScope: Record<SettingScopeId, number>;
  byCategory: Record<SettingCategoryId, number>;
};

/**
 * 💡 表示系1件の情報。上限と形式に、この拡張の現在の使用件数を
 * 💡 付けて返す。参照のみで表示・変更はできない。
 */
export type ExtensionDisplaySurfaceInfo = DisplaySurfaceInfo & {
  currentCount: number;
};

/** 💡 表示系の一覧。 */
export type ExtensionDisplaySurfaceListResult = {
  surfaces: ExtensionDisplaySurfaceInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 表示系の形式の情報。分類の説明と上限つき。 */
export type ExtensionDisplayFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: DisplayCategoryId; description: string }[];
  maxSurfacesReturned: number;
  maxSurfaceIdChars: number;
};

/** 💡 表示系の件数集計。分類別と上限の合計。 */
export type ExtensionDisplayCounts = {
  total: number;
  byCategory: Record<DisplayCategoryId, number>;
  totalLimits: number;
};

/**
 * 💡 エディター・タブ操作1件の情報。上限と形式に、この拡張の現在の
 * 💡 応答待ち件数を付けて返す。参照のみで操作はできない。
 */
export type ExtensionEditorTabOperationInfo = EditorTabOperationInfo & {
  currentCount: number;
};

/** 💡 エディター・タブ操作の一覧。 */
export type ExtensionEditorTabOperationListResult = {
  operations: ExtensionEditorTabOperationInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 エディター・タブ操作の形式の情報。分類の説明と上限つき。 */
export type ExtensionEditorTabFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: EditorTabCategoryId; description: string }[];
  maxOperationsReturned: number;
  maxOperationIdChars: number;
};

/** 💡 エディター・タブ操作の件数集計。分類別と上限の合計。 */
export type ExtensionEditorTabCounts = {
  total: number;
  byCategory: Record<EditorTabCategoryId, number>;
  totalLimits: number;
};

/**
 * 💡 ワークベンチ操作1件の情報。上限と形式に、この拡張の現在の
 * 💡 関連件数を付けて返す。参照のみで操作はできない。
 */
export type ExtensionWorkbenchOperationInfo = WorkbenchOperationInfo & {
  currentCount: number;
};

/** 💡 ワークベンチ操作の一覧。 */
export type ExtensionWorkbenchOperationListResult = {
  operations: ExtensionWorkbenchOperationInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ワークベンチ操作の形式の情報。分類の説明と上限つき。 */
export type ExtensionWorkbenchFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: WorkbenchCategoryId; description: string }[];
  maxOperationsReturned: number;
  maxOperationIdChars: number;
};

/** 💡 ワークベンチ操作の件数集計。分類別と上限の合計。 */
export type ExtensionWorkbenchCounts = {
  total: number;
  byCategory: Record<WorkbenchCategoryId, number>;
  totalLimits: number;
};

/**
 * 💡 権限1件の情報。カタログの内容に、この拡張が宣言しているかを
 * 💡 付けて返す。参照のみで付与・剥奪はできない。
 */
export type ExtensionPermissionInfo = PermissionInfo & {
  declared: boolean;
};

/** 💡 権限の一覧。 */
export type ExtensionPermissionListResult = {
  permissions: ExtensionPermissionInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 権限の形式の情報。分類の説明と上限つき。 */
export type ExtensionPermissionFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: PermissionCategoryId; description: string }[];
  maxPermissionsReturned: number;
  maxPermissionIdChars: number;
};

/** 💡 権限の件数集計。分類別・導入版別とこの拡張の宣言件数。 */
export type ExtensionPermissionCounts = {
  total: number;
  byCategory: Record<PermissionCategoryId, number>;
  bySince: Record<string, number>;
  declaredCount: number;
};

/**
 * 💡 マニフェスト宣言1項目の情報。形式と上限に、この拡張で値が
 * 💡 入っているかと現在の件数を付けて返す。参照のみで変更はできない。
 */
export type ExtensionManifestDeclarationInfo = ManifestDeclarationInfo & {
  declared: boolean;
  currentCount: number;
};

/** 💡 マニフェスト宣言項目の一覧。 */
export type ExtensionManifestListResult = {
  declarations: ExtensionManifestDeclarationInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 マニフェスト宣言の形式の情報。分類の説明と上限つき。 */
export type ExtensionManifestFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ManifestCategoryId; description: string }[];
  maxDeclarationsReturned: number;
  maxDeclarationIdChars: number;
};

/** 💡 マニフェスト宣言の件数集計。分類別・必須別とこの拡張の宣言件数。 */
export type ExtensionManifestCounts = {
  total: number;
  byCategory: Record<ManifestCategoryId, number>;
  requiredCount: number;
  declaredCount: number;
  totalLimits: number;
};

/** 💡 互換判定の規則の一覧。 */
export type ExtensionCompatibilityListResult = {
  rules: CompatibilityRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 互換判定の形式の情報。分類の説明と上限つき。 */
export type ExtensionCompatibilityFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: CompatibilityCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 互換判定の規則の件数集計。分類別と上限の合計。 */
export type ExtensionCompatibilityCounts = {
  total: number;
  byCategory: Record<CompatibilityCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の互換判定結果。本体版は注入された値だけを使い、
 * 💡 未注入の環境では参照できない（fail-closed）。参照のみで変更はできない。
 */
export type ExtensionCompatibilitySelfInfo = {
  appVersion: string;
  extensionApiVersion: string;
  engineRequirement: string | null;
  apiVersionRequirement: string | null;
  compatible: boolean;
  status: string;
  issues: string[];
};

/** 💡 有効化まわりの規則の一覧。 */
export type ExtensionActivationListResult = {
  rules: ActivationRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 有効化まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionActivationFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ActivationCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 有効化まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionActivationCounts = {
  total: number;
  byCategory: Record<ActivationCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の有効化状態。入口の場所・ログ本文・他の拡張の
 * 💡 状態は含めない。参照のみで有効化・無効化はできない。
 */
export type ExtensionActivationSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  activationEvents: string[];
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
  compatible: boolean;
  compatibilityStatus: string;
  startBlocker: string | null;
};

/** 💡 隔離まわりの規則の一覧。 */
export type ExtensionIsolationListResult = {
  rules: IsolationRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 隔離まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionIsolationFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: IsolationCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 隔離まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionIsolationCounts = {
  total: number;
  byCategory: Record<IsolationCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の隔離状態。入口の場所・ログ本文・他の拡張の
 * 💡 状態は含めない。参照のみで隔離の形は変更できない。
 */
export type ExtensionIsolationSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  isolationMode: string;
  codeGeneration: string;
  requireScope: string;
  processAccess: boolean;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 起動制限まわりの規則の一覧。 */
export type ExtensionStartupListResult = {
  rules: StartupRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 起動制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionStartupFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: StartupCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 起動制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionStartupCounts = {
  total: number;
  byCategory: Record<StartupCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の起動状態。入口の場所・ログ本文・他の拡張の
 * 💡 状態は含めない。参照のみで起動条件や上限は変更できない。
 */
export type ExtensionStartupSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  startBlocker: string | null;
  activationTimeoutMs: number;
  entryBytes: number;
  logCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 応答制限まわりの規則の一覧。 */
export type ExtensionResponseListResult = {
  rules: ResponseRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 応答制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionResponseFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ResponseCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 応答制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionResponseCounts = {
  total: number;
  byCategory: Record<ResponseCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の応答待ち状態。応答の本文・他の拡張の状態は
 * 💡 含めない。参照のみで応答条件や上限は変更できない。
 */
export type ExtensionResponseSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  invokeTimeoutMs: number;
  pendingInvokeCount: number;
  pendingEditorRequestCount: number;
  pendingNotificationCount: number;
  pendingModalCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 保存制限まわりの規則の一覧。 */
export type ExtensionStorageListResult = {
  rules: StorageRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 保存制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionStorageFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: StorageCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 保存制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionStorageCounts = {
  total: number;
  byCategory: Record<StorageCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の保存状態。キー・値・保管場所・他の拡張の状態は
 * 💡 含めない。参照のみで保存条件や上限は変更できない。
 */
export type ExtensionStorageSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  storageAvailable: boolean;
  cipherAvailable: boolean | null;
  configurationCount: number | null;
  secretCount: number | null;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ファイル操作制限まわりの規則の一覧。 */
export type ExtensionFileOperationListResult = {
  rules: FileOperationRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ファイル操作制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionFileOperationFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: FileOperationCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ファイル操作制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionFileOperationCounts = {
  total: number;
  byCategory: Record<FileOperationCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のファイル操作可否。ワークスペースの場所・本文・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionFileOperationSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canRead: boolean;
  canWrite: boolean;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 検索制限まわりの規則の一覧。 */
export type ExtensionSearchListResult = {
  rules: SearchRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 検索制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionSearchFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: SearchCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 検索制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionSearchCounts = {
  total: number;
  byCategory: Record<SearchCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の検索可否。ワークスペースの場所・検索結果の本文・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionSearchSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canSearch: boolean;
  canWorkbenchSearch: boolean;
  recentSearchCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 言語機能制限まわりの規則の一覧。 */
export type ExtensionLanguageFeatureListResult = {
  rules: LanguageFeatureRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 言語機能制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionLanguageFeatureFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: LanguageFeatureCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 言語機能制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionLanguageFeatureCounts = {
  total: number;
  byCategory: Record<LanguageFeatureCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の言語機能の提供状況。ワークスペースの場所・文書本文・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionLanguageFeatureSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canProvideLanguageFeatures: boolean;
  providerCount: number;
  completionProviderCount: number;
  hoverProviderCount: number;
  definitionProviderCount: number;
  recentRequestCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 診断制限まわりの規則の一覧。 */
export type ExtensionDiagnosticListResult = {
  rules: DiagnosticRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 診断制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionDiagnosticFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: DiagnosticCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 診断制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionDiagnosticCounts = {
  total: number;
  byCategory: Record<DiagnosticCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の診断状況。コレクション名・診断の本文・対象パス・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionDiagnosticSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canPublishDiagnostics: boolean;
  collectionCount: number;
  diagnosticCount: number;
  maxDiagnosticsInCollection: number;
  errorCount: number;
  warningCount: number;
  informationCount: number;
  hintCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 タスク実行制限まわりの規則の一覧。 */
export type ExtensionTaskExecutionListResult = {
  rules: TaskExecutionRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 タスク実行制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTaskExecutionFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: TaskExecutionCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 タスク実行制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTaskExecutionCounts = {
  total: number;
  byCategory: Record<TaskExecutionCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のタスク実行状況。コマンド文字列・引数の値・出力・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionTaskExecutionSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canProvideTasks: boolean;
  canRunWorkbenchTasks: boolean;
  providerCount: number;
  providedTaskCount: number;
  runningProvidedTaskCount: number;
  runningWorkbenchTaskCount: number;
  lastResultCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 デバッグ実行制限まわりの規則の一覧。 */
export type ExtensionDebugExecutionListResult = {
  rules: DebugExecutionRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 デバッグ実行制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionDebugExecutionFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: DebugExecutionCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 デバッグ実行制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionDebugExecutionCounts = {
  total: number;
  byCategory: Record<DebugExecutionCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のデバッグ実行状況。コマンド文字列・引数の値・
 * 💡 変数の値・出力・他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionDebugExecutionSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canStartDebugging: boolean;
  canProvideConfigurations: boolean;
  canReadSession: boolean;
  providerCount: number;
  providedConfigurationCount: number;
  debugging: boolean;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ターミナル制限まわりの規則の一覧。 */
export type ExtensionTerminalListResult = {
  rules: TerminalRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ターミナル制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTerminalFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: TerminalCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ターミナル制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTerminalCounts = {
  total: number;
  byCategory: Record<TerminalCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のターミナル状況。出力・入力・他の拡張の状態は
 * 💡 含めない。参照のみで制限は変更できない。
 */
export type ExtensionTerminalSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canCreateTerminal: boolean;
  canReadTerminals: boolean;
  terminalCount: number;
  ptyCount: number;
  pipeCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 出力制限まわりの規則の一覧。 */
export type ExtensionOutputListResult = {
  rules: OutputRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 出力制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionOutputFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: OutputCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 出力制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionOutputCounts = {
  total: number;
  byCategory: Record<OutputCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の出力状況。本文・チャンネル名・他の拡張の状態は
 * 💡 含めない。参照のみで制限は変更できない。
 */
export type ExtensionOutputSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canWriteOutput: boolean;
  channelCount: number;
  visibleCount: number;
  retainedChars: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 通知制限まわりの規則の一覧。 */
export type ExtensionNotificationListResult = {
  rules: NotificationRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 通知制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionNotificationFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: NotificationCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 通知制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionNotificationCounts = {
  total: number;
  byCategory: Record<NotificationCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の通知状況。本文・ボタン表示名・他の拡張の状態は
 * 💡 含めない。参照のみで制限は変更できない。
 */
export type ExtensionNotificationSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canNotify: boolean;
  pendingCount: number;
  pendingActionCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 進捗制限まわりの規則の一覧。 */
export type ExtensionProgressListResult = {
  rules: ProgressRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 進捗制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionProgressFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ProgressCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 進捗制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionProgressCounts = {
  total: number;
  byCategory: Record<ProgressCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の進捗状況。タイトル・メッセージ・他の拡張の状態は
 * 💡 含めない。参照のみで制限は変更できない。
 */
export type ExtensionProgressSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canReportProgress: boolean;
  activeCount: number;
  cancellableCount: number;
  cancelledCount: number;
  determinateCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 クイックピック制限まわりの規則の一覧。 */
export type ExtensionQuickPickListResult = {
  rules: QuickPickRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 クイックピック制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionQuickPickFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: QuickPickCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 クイックピック制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionQuickPickCounts = {
  total: number;
  byCategory: Record<QuickPickCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のクイックピック状況。候補の表示文字列・value・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionQuickPickSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canShowQuickPick: boolean;
  pendingCount: number;
  pendingItemCount: number;
  canPickMany: boolean;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 入力ボックス制限まわりの規則の一覧。 */
export type ExtensionInputBoxListResult = {
  rules: InputBoxRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 入力ボックス制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionInputBoxFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: InputBoxCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 入力ボックス制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionInputBoxCounts = {
  total: number;
  byCategory: Record<InputBoxCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の入力ボックス状況。初期値・入力結果・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionInputBoxSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canShowInputBox: boolean;
  pendingCount: number;
  pendingPassword: boolean;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ステータスバー制限まわりの規則の一覧。 */
export type ExtensionStatusBarListResult = {
  rules: StatusBarRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ステータスバー制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionStatusBarFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: StatusBarCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ステータスバー制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionStatusBarCounts = {
  total: number;
  byCategory: Record<StatusBarCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のステータスバー状況。表示文字列・ツールチップ・
 * 💡 コマンド名・他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionStatusBarSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canCreateStatusBarItem: boolean;
  itemCount: number;
  visibleCount: number;
  commandItemCount: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ツリービュー制限まわりの規則の一覧。 */
export type ExtensionTreeViewListResult = {
  rules: TreeViewRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ツリービュー制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTreeViewFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: TreeViewCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ツリービュー制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTreeViewCounts = {
  total: number;
  byCategory: Record<TreeViewCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のツリービュー状況。タイトル・ラベル・説明・
 * 💡 ツールチップ・コマンド名・引数・他の拡張の状態は含めない。
 * 💡 参照のみで制限は変更できない。
 */
export type ExtensionTreeViewSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canCreateTreeView: boolean;
  viewCount: number;
  visibleCount: number;
  totalItemCount: number;
  commandItemCount: number;
  maxDepth: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 Webview 制限まわりの規則の一覧。 */
export type ExtensionWebviewListResult = {
  rules: WebviewRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 Webview 制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionWebviewFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: WebviewCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 Webview 制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionWebviewCounts = {
  total: number;
  byCategory: Record<WebviewCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の Webview 状況。タイトル・HTML・メッセージ本文・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionWebviewSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canCreateWebviewPanel: boolean;
  panelCount: number;
  visibleCount: number;
  totalDocumentChars: number;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 設定・シークレット制限まわりの規則の一覧。 */
export type ExtensionConfigurationSecretsListResult = {
  rules: ConfigurationSecretsRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 設定・シークレット制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionConfigurationSecretsFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ConfigurationSecretsCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 設定・シークレット制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionConfigurationSecretsCounts = {
  total: number;
  byCategory: Record<ConfigurationSecretsCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の設定・シークレット状況。設定値・シークレット値・
 * 💡 キー・他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionConfigurationSecretsSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseConfiguration: boolean;
  canUseSecrets: boolean;
  storageAvailable: boolean;
  cipherAvailable: boolean | null;
  configurationCount: number | null;
  secretCount: number | null;
  registeredCommandCount: number;
  declaredCommandCount: number;
  capabilityCount: number;
};

/** 💡 コマンド制限まわりの規則の一覧。 */
export type ExtensionCommandListResult = {
  rules: CommandRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 コマンド制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionCommandFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: CommandCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 コマンド制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionCommandCounts = {
  total: number;
  byCategory: Record<CommandCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のコマンド状況。コマンドID・表示名・引数の値・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionCommandSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canRegisterCommands: boolean;
  canExecuteWorkbenchCommands: boolean;
  declaredCommandCount: number;
  registeredCommandCount: number;
  unregisteredCommandCount: number;
  workbenchCommandCount: number;
  capabilityCount: number;
};

/** 💡 キーバインド・スニペット制限まわりの規則の一覧。 */
export type ExtensionKeybindingSnippetListResult = {
  rules: KeybindingSnippetRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 キーバインド・スニペット制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionKeybindingSnippetFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: KeybindingSnippetCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 キーバインド・スニペット制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionKeybindingSnippetCounts = {
  total: number;
  byCategory: Record<KeybindingSnippetCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のキーバインド・スニペット登録状況。キー・コマンドID・
 * 💡 引数の値・prefix・本文・他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionKeybindingSnippetSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canRegisterKeybindings: boolean;
  canRegisterSnippets: boolean;
  declaredCommandCount: number;
  keybindingRegistrationCount: number;
  keybindingCount: number;
  snippetRegistrationCount: number;
  snippetCount: number;
  builtinKeybindingCount: number;
  capabilityCount: number;
};

/** 💡 テーマ・アイコン制限まわりの規則の一覧。 */
export type ExtensionThemeIconListResult = {
  rules: ThemeIconRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 テーマ・アイコン制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionThemeIconFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ThemeIconCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 テーマ・アイコン制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionThemeIconCounts = {
  total: number;
  byCategory: Record<ThemeIconCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のテーマ・アイコン登録状況。id・表示名・色・グリフ・
 * 💡 対応付け・他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionThemeIconSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canRegisterColorThemes: boolean;
  canRegisterIconThemes: boolean;
  colorThemeRegistrationCount: number;
  colorThemeCount: number;
  iconThemeRegistrationCount: number;
  iconThemeCount: number;
  iconCount: number;
  builtinColorThemeCount: number;
  builtinIconThemeCount: number;
  capabilityCount: number;
};

/** 💡 エディタ操作制限まわりの規則の一覧。 */
export type ExtensionEditorOperationListResult = {
  rules: EditorOperationRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 エディタ操作制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionEditorOperationFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: EditorOperationCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 エディタ操作制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionEditorOperationCounts = {
  total: number;
  byCategory: Record<EditorOperationCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のエディタ操作の要求状況。相対パス・本文・選択内容・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionEditorOperationSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseEditor: boolean;
  canUseTabs: boolean;
  pendingRequestCount: number;
  editorOperationCount: number;
  capabilityCount: number;
};

/** 💡 タブ・ワークスペース制限まわりの規則の一覧。 */
export type ExtensionTabWorkspaceListResult = {
  rules: TabWorkspaceRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 タブ・ワークスペース制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTabWorkspaceFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: TabWorkspaceCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 タブ・ワークスペース制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTabWorkspaceCounts = {
  total: number;
  byCategory: Record<TabWorkspaceCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のタブ・ワークスペースの要求状況。本文・絶対パス・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionTabWorkspaceSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseTabs: boolean;
  canUseWorkspace: boolean;
  pendingRequestCount: number;
  tabOperationCount: number;
  capabilityCount: number;
};

/** 💡 ワークスペース・ファイル制限まわりの規則の一覧。 */
export type ExtensionTabWorkspaceLimitRuleListResult = {
  rules: TabWorkspaceLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ワークスペース・ファイル制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTabWorkspaceLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: TabWorkspaceLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ワークスペース・ファイル制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTabWorkspaceLimitCounts = {
  total: number;
  byCategory: Record<TabWorkspaceLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のワークスペース・ファイルの参照可否と件数・上限・
 * 💡 宣言・登録の件数。ファイルパス・内容・ワークスペース名・
 * 💡 他の拡張の状態は含めない。参照のみで上限は変更できない。
 */
export type ExtensionTabWorkspaceLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseTabWorkspaceInfo: boolean;
  canUseTabWorkspaceLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canUseTabs: boolean;
  canUseWorkspace: boolean;
  pendingRequestCount: number;
  tabOperationCount: number;
  tabsReturned: number;
  pathChars: number;
  languageIdChars: number;
  maxGroupIndex: number;
  maxPosition: number;
  workspaceNameChars: number;
  workspaceRootEntriesDefault: number;
  workspaceRootEntriesMax: number;
  workspaceExtensionsReturned: number;
  workspaceTopDirectoriesReturned: number;
  pendingRequestsPerExtension: number;
  requestsPerWindow: number;
  requestWindowMs: number;
  requestTimeoutMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 検索・置換制限まわりの規則の一覧。 */
export type ExtensionSearchReplaceLimitRuleListResult = {
  rules: SearchReplaceLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 検索・置換制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionSearchReplaceLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: SearchReplaceLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 検索・置換制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionSearchReplaceLimitCounts = {
  total: number;
  byCategory: Record<SearchReplaceLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の検索・置換の参照可否と件数・上限・宣言・登録の件数。
 * 💡 検索語・置換文字列・ファイルパス・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionSearchReplaceLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseSearchInfo: boolean;
  canUseSearchLimitInfo: boolean;
  canUseSearchReplaceLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canSearch: boolean;
  canWorkbenchSearch: boolean;
  canUseEditor: boolean;
  recentSearchCount: number;
  pendingRequestCount: number;
  queryChars: number;
  globPatternChars: number;
  resultsDefault: number;
  resultsMax: number;
  lineChars: number;
  searchesPerWindow: number;
  searchWindowMs: number;
  filesScanned: number;
  matchesCollected: number;
  fileBytes: number;
  walkDepth: number;
  skippedDirCount: number;
  replacementTextChars: number;
  maxPosition: number;
  pathChars: number;
  pendingRequestsPerExtension: number;
  requestsPerWindow: number;
  requestWindowMs: number;
  requestTimeoutMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 コマンド制限まわりの規則の一覧。 */
export type ExtensionCommandLimitRuleListResult = {
  rules: CommandLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 コマンド制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionCommandLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: CommandLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 コマンド制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionCommandLimitCounts = {
  total: number;
  byCategory: Record<CommandLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のコマンドの参照可否と件数・上限・宣言・登録の件数。
 * 💡 コマンド名・表示名・引数・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionCommandLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseCommandInfo: boolean;
  canUseCommandLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canRegisterCommands: boolean;
  canExecuteWorkbenchCommands: boolean;
  unregisteredCommandCount: number;
  workbenchCommandCount: number;
  declaredCommands: number;
  statusBarCommandChars: number;
  workbenchCommands: number;
  workbenchCommandIdChars: number;
  invokeTimeoutMs: number;
  keybindingArgs: number;
  keybindingArgChars: number;
  treeCommandArgs: number;
  treeCommandArgChars: number;
  notificationActions: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 キーバインド・スニペット制限まわりの規則の一覧。 */
export type ExtensionKeybindingSnippetLimitRuleListResult = {
  rules: KeybindingSnippetLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 キーバインド・スニペット制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionKeybindingSnippetLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: KeybindingSnippetLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 キーバインド・スニペット制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionKeybindingSnippetLimitCounts = {
  total: number;
  byCategory: Record<KeybindingSnippetLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のキーバインド・スニペットの参照可否と件数・
 * 💡 上限・宣言・登録の件数。キー・コマンドID・引数の値・
 * 💡 prefix・本文・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionKeybindingSnippetLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseKeybindingSnippetInfo: boolean;
  canUseKeybindingSnippetLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canRegisterKeybindings: boolean;
  canRegisterSnippets: boolean;
  canRegisterCommands: boolean;
  declaredCommandCount: number;
  keybindingRegistrationCount: number;
  keybindingCount: number;
  keybindingRegistrationRemaining: number;
  keybindingRemaining: number;
  snippetRegistrationCount: number;
  snippetCount: number;
  snippetRegistrationRemaining: number;
  snippetRemaining: number;
  builtinKeybindingCount: number;
  builtinKeybindings: number;
  keybindingRegistrationsPerExtension: number;
  keybindingsPerRegistration: number;
  keybindingsPerExtension: number;
  keybindingKeyChars: number;
  keybindingKeyParts: number;
  keybindingWhenValues: number;
  keybindingArgs: number;
  keybindingArgChars: number;
  snippetRegistrationsPerExtension: number;
  snippetsPerRegistration: number;
  snippetsPerExtension: number;
  snippetLanguagesPerRegistration: number;
  snippetLabelChars: number;
  snippetPrefixChars: number;
  snippetBodyChars: number;
  snippetDescriptionChars: number;
  snippetDetailChars: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 テーマ・アイコン制限まわりの規則の一覧。 */
export type ExtensionThemeIconLimitRuleListResult = {
  rules: ThemeIconLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 テーマ・アイコン制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionThemeIconLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: ThemeIconLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 テーマ・アイコン制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionThemeIconLimitCounts = {
  total: number;
  byCategory: Record<ThemeIconLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のテーマ・アイコンの参照可否と件数・
 * 💡 上限・宣言・登録の件数。テーマ・アイコンの id・表示名・
 * 💡 色・グリフ・対応付け・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionThemeIconLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseThemeIconInfo: boolean;
  canUseThemeIconLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canRegisterColorThemes: boolean;
  canRegisterIconThemes: boolean;
  colorThemeRegistrationCount: number;
  colorThemeCount: number;
  colorThemeRegistrationRemaining: number;
  colorThemeRemaining: number;
  iconThemeRegistrationCount: number;
  iconThemeCount: number;
  iconThemeRegistrationRemaining: number;
  iconThemeRemaining: number;
  iconCount: number;
  builtinColorThemeCount: number;
  builtinIconThemeCount: number;
  builtinColorThemes: number;
  builtinIconThemes: number;
  colorSchemeValues: number;
  monacoBaseValues: number;
  themeRegistrationsPerExtension: number;
  themesPerRegistration: number;
  themesPerExtension: number;
  themeIdChars: number;
  themeLabelChars: number;
  themeColorKeys: number;
  requiredThemeColorKeys: number;
  editorColorKeys: number;
  tokenColorsPerTheme: number;
  tokenChars: number;
  fontStyleValues: number;
  iconThemeRegistrationsPerExtension: number;
  iconThemesPerRegistration: number;
  iconThemesPerExtension: number;
  iconsPerTheme: number;
  iconIdChars: number;
  iconLabelChars: number;
  iconGlyphCodePoints: number;
  iconAssociations: number;
  iconExtensionChars: number;
  iconFileNameChars: number;
  defaultIconsPerKind: number;
  resourceFields: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 表示制限まわりの規則の一覧。 */
export type ExtensionDisplayLimitRuleListResult = {
  rules: DisplayLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 表示制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionDisplayLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: DisplayLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 表示制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionDisplayLimitCounts = {
  total: number;
  byCategory: Record<DisplayLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の表示の参照可否と件数・上限。
 * 💡 表示本文・候補・入力値・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionDisplayLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseDisplayInfo: boolean;
  canUseDisplayLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  surfaceCount: number;
  canUseNotifications: boolean;
  canUseOutput: boolean;
  canUseStatusBar: boolean;
  canUseQuickPick: boolean;
  canUseInputBox: boolean;
  canUseProgress: boolean;
  canUseTreeView: boolean;
  canUseWebview: boolean;
  pendingNotificationCount: number;
  pendingNotificationRemaining: number;
  outputChannelCount: number;
  outputChannelRemaining: number;
  statusBarItemCount: number;
  statusBarItemRemaining: number;
  pendingQuickPickCount: number;
  pendingInputBoxCount: number;
  progressItemCount: number;
  progressItemRemaining: number;
  treeViewCount: number;
  treeViewRemaining: number;
  webviewPanelCount: number;
  webviewPanelRemaining: number;
  notificationMessageChars: number;
  notificationActions: number;
  notificationActionTitleChars: number;
  pendingNotificationsPerExtension: number;
  notificationTimeoutMs: number;
  outputChannelsPerExtension: number;
  outputNameChars: number;
  outputAppendChars: number;
  outputRetainedChars: number;
  statusBarItemsPerExtension: number;
  statusBarTextChars: number;
  statusBarTooltipChars: number;
  quickPickItems: number;
  quickPickLabelChars: number;
  quickPickDescriptionChars: number;
  quickPickDetailChars: number;
  quickPickPlaceHolderChars: number;
  quickPickValueChars: number;
  quickPickTimeoutMs: number;
  inputBoxPromptChars: number;
  inputBoxPlaceHolderChars: number;
  inputBoxInitialValueChars: number;
  inputBoxResultChars: number;
  inputBoxTimeoutMs: number;
  progressItemsPerExtension: number;
  progressTitleChars: number;
  progressMessageChars: number;
  treeViewsPerExtension: number;
  treeTitleChars: number;
  treeItems: number;
  treeDepth: number;
  treeLabelChars: number;
  treeDescriptionChars: number;
  treeTooltipChars: number;
  treeCommandArgs: number;
  treeCommandArgChars: number;
  webviewPanelsPerExtension: number;
  webviewTitleChars: number;
  webviewHtmlChars: number;
  webviewMessageChars: number;
  webviewMessageDepth: number;
  webviewMessageKeys: number;
  webviewMessagesPerWindow: number;
  webviewMessageWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 エディタ操作制限まわりの規則の一覧。 */
export type ExtensionEditorOperationLimitRuleListResult = {
  rules: EditorOperationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 エディタ操作制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionEditorOperationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: EditorOperationLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 エディタ操作制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionEditorOperationLimitCounts = {
  total: number;
  byCategory: Record<EditorOperationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のエディタ操作の参照可否と件数・上限。
 * 💡 相対パス・本文・選択内容・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionEditorOperationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseEditorOperationInfo: boolean;
  canUseEditorOperationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  editorOperationInfoRuleCount: number;
  canUseEditor: boolean;
  canUseTabs: boolean;
  pendingRequestCount: number;
  pendingRequestRemaining: number;
  editorOperationCount: number;
  textChars: number;
  maxPosition: number;
  pathChars: number;
  languageIdChars: number;
  pendingRequestsPerExtension: number;
  requestsPerWindow: number;
  requestWindowMs: number;
  requestTimeoutMs: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ワークベンチ操作制限まわりの規則の一覧。 */
export type ExtensionWorkbenchOperationRuleListResult = {
  rules: WorkbenchOperationRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ワークベンチ操作制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionWorkbenchOperationFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: WorkbenchOperationCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ワークベンチ操作制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionWorkbenchOperationCounts = {
  total: number;
  byCategory: Record<WorkbenchOperationCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のワークベンチ操作の利用可否。本文・絶対パス・
 * 💡 他の拡張の状態は含めない。参照のみで制限は変更できない。
 */
export type ExtensionWorkbenchOperationSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseCommands: boolean;
  canUseSettings: boolean;
  canUseTerminals: boolean;
  canUseTasks: boolean;
  canUseDebug: boolean;
  canUseGit: boolean;
  canUseSearch: boolean;
  canUseProblems: boolean;
  canUseWorkspace: boolean;
  operationCount: number;
  builtinCommandCount: number;
  capabilityCount: number;
};

/** 💡 ワークベンチ操作制限まわりの規則の一覧。 */
export type ExtensionWorkbenchOperationLimitRuleListResult = {
  rules: WorkbenchOperationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ワークベンチ操作制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionWorkbenchOperationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: WorkbenchOperationLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ワークベンチ操作制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionWorkbenchOperationLimitCounts = {
  total: number;
  byCategory: Record<WorkbenchOperationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のワークベンチ操作の参照可否と件数・上限。
 * 💡 コマンド名・パス・本文・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionWorkbenchOperationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseWorkbenchOperationInfo: boolean;
  canUseWorkbenchOperationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  workbenchOperationInfoRuleCount: number;
  canUseCommands: boolean;
  canUseSettings: boolean;
  canUseTerminals: boolean;
  canUseTasks: boolean;
  canUseDebug: boolean;
  canUseGit: boolean;
  canUseSearch: boolean;
  canUseProblems: boolean;
  canUseWorkspace: boolean;
  operationCount: number;
  builtinCommandCount: number;
  commandIdChars: number;
  settingKeyChars: number;
  terminalsReturned: number;
  runningTasksPerExtension: number;
  gitLogMax: number;
  searchResultsMax: number;
  problemsReturned: number;
  workspaceRootEntriesMax: number;
  pathChars: number;
  maxPosition: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 言語制限まわりの規則の一覧。 */
export type ExtensionLanguageLimitRuleListResult = {
  rules: LanguageLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 言語制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionLanguageLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: LanguageLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 言語制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionLanguageLimitCounts = {
  total: number;
  byCategory: Record<LanguageLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の言語の参照可否と件数・上限。
 * 💡 パス・本文・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionLanguageLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseLanguages: boolean;
  canUseLanguageLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  languageCount: number;
  fileTypeCount: number;
  syntaxHighlightingCount: number;
  languageServerCount: number;
  debuggableCount: number;
  languagesReturned: number;
  languageIdChars: number;
  pathChars: number;
  detections: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 設定制限まわりの規則の一覧。 */
export type ExtensionSettingLimitRuleListResult = {
  rules: SettingLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 設定制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionSettingLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: SettingLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 設定制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionSettingLimitCounts = {
  total: number;
  byCategory: Record<SettingLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の設定の参照可否と件数・上限。
 * 💡 現在値・パス・本文・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionSettingLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseSettings: boolean;
  canUseSettingDefinitions: boolean;
  canUseSettingLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  definitionCount: number;
  typeCount: number;
  scopeCount: number;
  settingCategoryCount: number;
  editorDefinitionCount: number;
  workbenchDefinitionCount: number;
  bothScopeCount: number;
  userScopeCount: number;
  definitionsReturned: number;
  keyChars: number;
  definitionTextChars: number;
  valuesReturned: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 拡張制限まわりの規則の一覧。 */
export type ExtensionExtensionLimitRuleListResult = {
  rules: ExtensionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 拡張制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionExtensionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: ExtensionLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 拡張制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionExtensionLimitCounts = {
  total: number;
  byCategory: Record<ExtensionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の拡張情報の参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionExtensionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseExtensions: boolean;
  canUseExtensionLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  scopeCount: number;
  enabledReturned: number;
  extensionIdChars: number;
  textChars: number;
  nameChars: number;
  versionChars: number;
  publisherChars: number;
  capabilitiesReturned: number;
  commandsReturned: number;
  commandTitleChars: number;
  activationEventsReturned: number;
  activationEventChars: number;
  requirementChars: number;
  compatibilityStatusChars: number;
  appVersionChars: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 Git制限まわりの規則の一覧。 */
export type ExtensionGitLimitRuleListResult = {
  rules: GitLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 Git制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionGitLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: GitLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 Git制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionGitLimitCounts = {
  total: number;
  byCategory: Record<GitLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のGit参照の可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionGitLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseGit: boolean;
  canUseGitLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  statusEntriesReturned: number;
  logDefault: number;
  logMax: number;
  labelChars: number;
  subjectChars: number;
  authorNameChars: number;
  pathChars: number;
  statusCodeChars: number;
  hashMinChars: number;
  hashMaxChars: number;
  shortHashMinChars: number;
  shortHashMaxChars: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ワークスペース制限まわりの規則の一覧。 */
export type ExtensionWorkspaceLimitRuleListResult = {
  rules: WorkspaceLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ワークスペース制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionWorkspaceLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: WorkspaceLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ワークスペース制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionWorkspaceLimitCounts = {
  total: number;
  byCategory: Record<WorkspaceLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のワークスペース参照の可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionWorkspaceLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseWorkspace: boolean;
  canUseWorkspaceLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  rootEntriesDefault: number;
  rootEntriesMax: number;
  nameChars: number;
  extensionsReturned: number;
  topDirectoriesReturned: number;
  listEntries: number;
  filesScanned: number;
  walkDepth: number;
  skippedDirCount: number;
  extensionChars: number;
  pathChars: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 エディター・タブ制限まわりの規則の一覧。 */
export type ExtensionEditorTabLimitRuleListResult = {
  rules: EditorTabLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 エディター・タブ制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionEditorTabLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: EditorTabLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 エディター・タブ制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionEditorTabLimitCounts = {
  total: number;
  byCategory: Record<EditorTabLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のエディター・タブ操作の可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionEditorTabLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseEditor: boolean;
  canUseTabs: boolean;
  canUseEditorTabLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  textChars: number;
  maxPosition: number;
  pendingRequestsPerExtension: number;
  requestsPerWindow: number;
  requestWindowMs: number;
  requestTimeoutMs: number;
  tabsReturned: number;
  pathChars: number;
  languageIdChars: number;
  maxGroupIndex: number;
  pendingRequestCount: number;
  pendingRequestRemaining: number;
  requestCountInWindow: number;
  requestRemainingInWindow: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 実行構成制限まわりの規則の一覧。 */
export type ExtensionRunConfigurationLimitRuleListResult = {
  rules: RunConfigurationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 実行構成制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionRunConfigurationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: RunConfigurationLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 実行構成制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionRunConfigurationLimitCounts = {
  total: number;
  byCategory: Record<RunConfigurationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の実行構成の参照可否と件数・上限。
 * 💡 パス・コマンド・引数の値・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionRunConfigurationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseTaskDefinitions: boolean;
  canUseDebugConfigurations: boolean;
  canUseRunConfigurationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  returned: number;
  taskTypes: number;
  debugTypes: number;
  taskProvidersPerExtension: number;
  debugProvidersPerExtension: number;
  providedTasksPerProvider: number;
  providedTasksTotal: number;
  providedConfigurationsPerProvider: number;
  providedConfigurationsTotal: number;
  taskLabelChars: number;
  workspaceTaskLabelChars: number;
  debugNameChars: number;
  detailChars: number;
  scriptChars: number;
  programPathChars: number;
  providedArgs: number;
  providedArgChars: number;
  workspaceTasks: number;
  workspaceArgs: number;
  workspaceArgChars: number;
  workspaceAdapters: number;
  adapterIdChars: number;
  adapterArgs: number;
  adapterArgChars: number;
  adapterExtensions: number;
  launchKeys: number;
  launchJsonChars: number;
  taskProviderCount: number;
  taskProviderRemaining: number;
  providedTaskCount: number;
  debugProviderCount: number;
  debugProviderRemaining: number;
  providedConfigurationCount: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 言語サーバー制限まわりの規則の一覧。 */
export type ExtensionLanguageServerLimitRuleListResult = {
  rules: LanguageServerLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 言語サーバー制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionLanguageServerLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: LanguageServerLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 言語サーバー制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionLanguageServerLimitCounts = {
  total: number;
  byCategory: Record<LanguageServerLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の言語サーバーの参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionLanguageServerLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseLanguageFeatureLimitInfo: boolean;
  canUseLanguageLimitInfo: boolean;
  canUseLanguageServerLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  serversPerWorkspace: number;
  serverSearchDepth: number;
  bufferBytes: number;
  requestTimeoutMs: number;
  shutdownTimeoutMs: number;
  completionItems: number;
  requestMethods: number;
  diagnosticSeverities: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ファイル監視制限まわりの規則の一覧。 */
export type ExtensionFileWatcherLimitRuleListResult = {
  rules: FileWatcherLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ファイル監視制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionFileWatcherLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: FileWatcherLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ファイル監視制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionFileWatcherLimitCounts = {
  total: number;
  byCategory: Record<FileWatcherLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のファイル監視の参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionFileWatcherLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseWorkspaceWatch: boolean;
  canUseFileOperationLimitInfo: boolean;
  canUseSearchLimitInfo: boolean;
  canUseFileWatcherLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  watcherCount: number;
  watcherRemaining: number;
  watchersPerExtension: number;
  eventKinds: number;
  ignoreFlags: number;
  globPatternChars: number;
  watcherEventsPerWindow: number;
  watcherWindowMs: number;
  watchDepth: number;
  watchedDirs: number;
  debounceMs: number;
  skippedDirs: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 プロセス実行制限まわりの規則の一覧。 */
export type ExtensionProcessExecutionLimitRuleListResult = {
  rules: ProcessExecutionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 プロセス実行制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionProcessExecutionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: ProcessExecutionLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 プロセス実行制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionProcessExecutionLimitCounts = {
  total: number;
  byCategory: Record<ProcessExecutionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のプロセス実行の参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionProcessExecutionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseTasks: boolean;
  canUseTaskExecutionLimitInfo: boolean;
  canUseDebugExecutionLimitInfo: boolean;
  canUseProcessExecutionLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  maxArgs: number;
  maxArgChars: number;
  defaultTimeoutMs: number;
  maxTimeoutMs: number;
  killGraceMs: number;
  defaultOutputBytes: number;
  maxOutputBytes: number;
  outputStreams: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 イベント購読制限まわりの規則の一覧。 */
export type ExtensionEventSubscriptionLimitRuleListResult = {
  rules: EventSubscriptionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 イベント購読制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionEventSubscriptionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: EventSubscriptionLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 イベント購読制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionEventSubscriptionLimitCounts = {
  total: number;
  byCategory: Record<EventSubscriptionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のイベント購読の参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionEventSubscriptionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseWorkspaceEvents: boolean;
  canUseFileWatcherLimitInfo: boolean;
  canUseProcessExecutionLimitInfo: boolean;
  canUseEventSubscriptionLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  eventTypes: number;
  subscriptionsPerType: number;
  maxSubscriptions: number;
  subscribedTypeCount: number;
  subscriptionCount: number;
  remainingSubscriptions: number;
  payloadFields: number;
  pathChars: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 IPCリクエスト制限まわりの規則の一覧。 */
export type ExtensionIpcRequestLimitRuleListResult = {
  rules: IpcRequestLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 IPCリクエスト制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionIpcRequestLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: IpcRequestLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 IPCリクエスト制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionIpcRequestLimitCounts = {
  total: number;
  byCategory: Record<IpcRequestLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のIPCリクエストの参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionIpcRequestLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseProcessExecutionLimitInfo: boolean;
  canUseEventSubscriptionLimitInfo: boolean;
  canUseIpcRequestLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  mutationPaths: number;
  mutationOperations: number;
  logLimit: number;
  commitMessageChars: number;
  breakpoints: number;
  maxLine: number;
  maxColumn: number;
  documentChars: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 型チェック実行制限まわりの規則の一覧。 */
export type ExtensionTypecheckExecutionLimitRuleListResult = {
  rules: TypecheckExecutionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 型チェック実行制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTypecheckExecutionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: TypecheckExecutionLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 型チェック実行制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTypecheckExecutionLimitCounts = {
  total: number;
  byCategory: Record<TypecheckExecutionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の型チェック実行の参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionTypecheckExecutionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseEventSubscriptionLimitInfo: boolean;
  canUseIpcRequestLimitInfo: boolean;
  canUseTypecheckExecutionLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  requiredFiles: number;
  commandArguments: number;
  timeoutMs: number;
  maxOutputBytes: number;
  outputStreams: number;
  diagnosticsReturned: number;
  parsePatterns: number;
  severities: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 Git操作実行制限まわりの規則の一覧。 */
export type ExtensionGitOperationLimitRuleListResult = {
  rules: GitOperationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 Git操作実行制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionGitOperationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: GitOperationLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 Git操作実行制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionGitOperationLimitCounts = {
  total: number;
  byCategory: Record<GitOperationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のGit操作実行の参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionGitOperationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseGitLimitInfo: boolean;
  canUseTypecheckExecutionLimitInfo: boolean;
  canUseGitOperationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  baseArguments: number;
  statusEntries: number;
  statusEntryKinds: number;
  logDefault: number;
  logMax: number;
  logFields: number;
  mutationPaths: number;
  mutationOperations: number;
  commitMessageChars: number;
  syncTimeoutMs: number;
  syncOperations: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 デバッグアダプタ検出制限まわりの規則の一覧。 */
export type ExtensionDebugAdapterDetectionLimitRuleListResult = {
  rules: DebugAdapterDetectionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 デバッグアダプタ検出制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionDebugAdapterDetectionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: DebugAdapterDetectionLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 デバッグアダプタ検出制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionDebugAdapterDetectionLimitCounts = {
  total: number;
  byCategory: Record<DebugAdapterDetectionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のGit操作実行の参照可否と件数・上限。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionDebugAdapterDetectionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseDebugExecutionLimitInfo: boolean;
  canUseRunConfigurationLimitInfo: boolean;
  canUseDebugAdapterDetectionLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  capabilityCatalogCount: number;
  catalogEntries: number;
  autoAdapters: number;
  manualAdapters: number;
  adapterModes: number;
  extensionsPerAdapter: number;
  totalExtensions: number;
  candidatesPerAdapter: number;
  candidateArgs: number;
  launchKeys: number;
  detectionCacheMs: number;
  defaultPathExtEntries: number;
  operationCountInWindow: number;
  operationRemainingInWindow: number;
  operationsPerWindow: number;
  operationWindowMs: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 権限制限まわりの規則の一覧。 */
export type ExtensionPermissionLimitRuleListResult = {
  rules: PermissionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 権限制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionPermissionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: PermissionLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 権限制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionPermissionLimitCounts = {
  total: number;
  byCategory: Record<PermissionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の権限の宣言件数。他の拡張の状態は含めない。
 * 💡 参照のみで権限の付与・剥奪はできない。
 */
export type ExtensionPermissionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUsePermissionInfo: boolean;
  canUsePermissionLimitInfo: boolean;
  catalogCount: number;
  categoryCount: number;
  namespaceCount: number;
  workbenchDeclaredCount: number;
  otherDeclaredCount: number;
  capabilityCount: number;
};

/** 💡 宣言制限まわりの規則の一覧。 */
export type ExtensionManifestLimitRuleListResult = {
  rules: ManifestLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 宣言制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionManifestLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ManifestLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 宣言制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionManifestLimitCounts = {
  total: number;
  byCategory: Record<ManifestLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の宣言件数。他の拡張の状態は含めない。
 * 💡 参照のみで宣言は変更できない。
 */
export type ExtensionManifestLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseManifestInfo: boolean;
  canUseManifestLimitInfo: boolean;
  declarationCount: number;
  requiredCount: number;
  declaredCount: number;
  activationEventCount: number;
  commandCount: number;
  capabilityCount: number;
};

/** 💡 互換制限まわりの規則の一覧。 */
export type ExtensionCompatibilityLimitRuleListResult = {
  rules: CompatibilityLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 互換制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionCompatibilityLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: CompatibilityLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 互換制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionCompatibilityLimitCounts = {
  total: number;
  byCategory: Record<CompatibilityLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の互換要件・理由の件数。他の拡張の状態は含めない。
 * 💡 参照のみで判定は変更できない。
 */
export type ExtensionCompatibilityLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseCompatibilityInfo: boolean;
  canUseCompatibilityLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  targetCount: number;
  declaredRequirementCount: number;
  issueCount: number;
  capabilityCount: number;
};

/** 💡 起動制限まわりの規則の一覧。 */
export type ExtensionActivationLimitRuleListResult = {
  rules: ActivationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 起動制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionActivationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ActivationLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 起動制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionActivationLimitCounts = {
  total: number;
  byCategory: Record<ActivationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の宣言・登録の件数。他の拡張の状態は含めない。
 * 💡 参照のみで起動条件は変更できない。
 */
export type ExtensionActivationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseActivationInfo: boolean;
  canUseActivationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  compatible: boolean;
  activationEventCount: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 隔離制限まわりの規則の一覧。 */
export type ExtensionIsolationLimitRuleListResult = {
  rules: IsolationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 隔離制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionIsolationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: IsolationLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 隔離制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionIsolationLimitCounts = {
  total: number;
  byCategory: Record<IsolationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の隔離の形と宣言・登録の件数。他の拡張の状態は
 * 💡 含めない。参照のみで隔離の形は変更できない。
 */
export type ExtensionIsolationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseIsolationInfo: boolean;
  canUseIsolationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  isolationMode: string;
  codeGeneration: string;
  requireScope: string;
  processAccess: boolean;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 起動制限まわりの規則の一覧。 */
export type ExtensionStartupLimitRuleListResult = {
  rules: StartupLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 起動制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionStartupLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: StartupLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 起動制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionStartupLimitCounts = {
  total: number;
  byCategory: Record<StartupLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の起動状態と宣言・登録・ログの件数。他の拡張の
 * 💡 状態は含めない。参照のみで起動条件や上限は変更できない。
 */
export type ExtensionStartupLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseStartupInfo: boolean;
  canUseStartupLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  startBlocker: string | null;
  activationTimeoutMs: number;
  entryBytes: number;
  logCount: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 応答制限まわりの規則の一覧。 */
export type ExtensionResponseLimitRuleListResult = {
  rules: ResponseLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 応答制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionResponseLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ResponseLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 応答制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionResponseLimitCounts = {
  total: number;
  byCategory: Record<ResponseLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の応答待ち状態と宣言・登録の件数。他の拡張の
 * 💡 状態は含めない。参照のみで応答条件や上限は変更できない。
 */
export type ExtensionResponseLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseResponseInfo: boolean;
  canUseResponseLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  invokeTimeoutMs: number;
  pendingInvokeCount: number;
  pendingEditorRequestCount: number;
  pendingNotificationCount: number;
  pendingModalCount: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 保存制限まわりの規則の一覧。 */
export type ExtensionStorageLimitRuleListResult = {
  rules: StorageLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 保存制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionStorageLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: StorageLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 保存制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionStorageLimitCounts = {
  total: number;
  byCategory: Record<StorageLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の保存状態と宣言・登録の件数。キー・値・保管場所・
 * 💡 他の拡張の状態は含めない。参照のみで保存条件や上限は変更できない。
 */
export type ExtensionStorageLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseStorageInfo: boolean;
  canUseStorageLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  storageAvailable: boolean;
  cipherAvailable: boolean | null;
  configurationCount: number | null;
  secretCount: number | null;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ファイル操作制限まわりの規則の一覧。 */
export type ExtensionFileOperationLimitRuleListResult = {
  rules: FileOperationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ファイル操作制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionFileOperationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: FileOperationLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ファイル操作制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionFileOperationLimitCounts = {
  total: number;
  byCategory: Record<FileOperationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のファイル操作可否と上限・宣言・登録の件数。
 * 💡 絶対パス・本文・他の拡張の状態は含めない。参照のみで境界や
 * 💡 上限は変更できない。
 */
export type ExtensionFileOperationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseFileOperationInfo: boolean;
  canUseFileOperationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canRead: boolean;
  canWrite: boolean;
  readFileBytes: number;
  writeChars: number;
  writeBytes: number;
  listFiles: number;
  walkDepth: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 検索制限まわりの規則の一覧。 */
export type ExtensionSearchLimitRuleListResult = {
  rules: SearchLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 検索制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionSearchLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: SearchLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 検索制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionSearchLimitCounts = {
  total: number;
  byCategory: Record<SearchLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の検索可否と上限・直近の検索回数・宣言・登録の件数。
 * 💡 検索結果の本文・絶対パス・他の拡張の状態は含めない。参照のみで
 * 💡 上限は変更できない。
 */
export type ExtensionSearchLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseSearchInfo: boolean;
  canUseSearchLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canSearch: boolean;
  canWorkbenchSearch: boolean;
  recentSearchCount: number;
  queryChars: number;
  resultsMax: number;
  searchesPerWindow: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 言語機能制限まわりの規則の一覧。 */
export type ExtensionLanguageFeatureLimitRuleListResult = {
  rules: LanguageFeatureLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 言語機能制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionLanguageFeatureLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: LanguageFeatureLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 言語機能制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionLanguageFeatureLimitCounts = {
  total: number;
  byCategory: Record<LanguageFeatureLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の言語機能の提供可否と件数・上限・直近の要求回数・
 * 💡 宣言・登録の件数。文書本文・絶対パス・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionLanguageFeatureLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseLanguageFeatureInfo: boolean;
  canUseLanguageFeatureLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canProvideLanguageFeatures: boolean;
  providerCount: number;
  completionProviderCount: number;
  hoverProviderCount: number;
  definitionProviderCount: number;
  recentRequestCount: number;
  providersPerExtension: number;
  completionItemsTotal: number;
  requestsPerWindow: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 診断制限まわりの規則の一覧。 */
export type ExtensionDiagnosticLimitRuleListResult = {
  rules: DiagnosticLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 診断制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionDiagnosticLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: DiagnosticLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 診断制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionDiagnosticLimitCounts = {
  total: number;
  byCategory: Record<DiagnosticLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};
