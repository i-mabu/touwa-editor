// 🧩 Extension Host 管理の分割ファイル 2/9（ExtensionDiagnosticLimitSelfInfo 〜 asIconAssociations）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  type ChildProcess,
} from "node:child_process";
import {
  randomUUID,
} from "node:crypto";
import {
  existsSync,
} from "node:fs";
import {
  readFile,
  mkdir,
  writeFile,
  copyFile,
  rename,
  realpath,
} from "node:fs/promises";
import path from "node:path";
import {
  fileURLToPath,
} from "node:url";
import {
  type ExtensionEventType,
} from "../../../shared/extension-api.ts";
import {
  assertWorkspacePath,
} from "../../workspace/path-security.ts";
import {
  type ExtensionStorage,
} from "../extension-storage.ts";
import {
  parseJsonFileText,
} from "../../json-file.ts";
import {
  type ExtensionInfo,
} from "../extensions-service.ts";
import {
  type RegistrationFieldInfo,
  KEYBINDING_SNIPPET_LIMITS,
  builtinKeybindingInfos,
} from "../../../shared/keybinding-snippet-info.ts";
import {
  THEME_ICON_LIMITS,
  THEME_COLOR_KEYS as THEME_COLOR_KEY_LIST,
  EDITOR_COLOR_KEYS as EDITOR_COLOR_KEY_LIST,
  APPEARANCE_RESOURCE_FIELDS,
  REQUIRED_THEME_COLOR_KEYS,
} from "../../../shared/theme-icon-info.ts";
import {
  TAB_WORKSPACE_LIMIT_LIMITS,
} from "../../../shared/tab-workspace-limit-info.ts";
import {
  SEARCH_REPLACE_LIMIT_LIMITS,
} from "../../../shared/search-replace-limit-info.ts";
import {
  COMMAND_LIMIT_LIMITS,
} from "../../../shared/command-limit-info.ts";
import {
  KEYBINDING_SNIPPET_LIMIT_LIMITS,
} from "../../../shared/keybinding-snippet-limit-info.ts";
import {
  THEME_ICON_LIMIT_LIMITS,
} from "../../../shared/theme-icon-limit-info.ts";
import {
  DISPLAY_LIMIT_LIMITS,
} from "../../../shared/display-limit-info.ts";
import {
  EDITOR_OPERATION_LIMIT_LIMITS,
} from "../../../shared/editor-operation-limit-info.ts";
import {
  WORKBENCH_OPERATION_LIMIT_LIMITS,
} from "../../../shared/workbench-operation-limit-info.ts";
import {
  LANGUAGE_LIMIT_LIMITS,
} from "../../../shared/language-limit-info.ts";
import {
  SETTING_LIMIT_LIMITS,
} from "../../../shared/setting-limit-info.ts";
import {
  EXTENSION_LIMIT_LIMITS,
} from "../../../shared/extension-limit-info.ts";
import {
  GIT_LIMIT_LIMITS,
} from "../../../shared/git-limit-info.ts";
import {
  WORKSPACE_LIMIT_LIMITS,
} from "../../../shared/workspace-limit-info.ts";
import {
  EDITOR_TAB_LIMIT_LIMITS,
} from "../../../shared/editor-tab-limit-info.ts";
import {
  RUN_CONFIGURATION_LIMIT_LIMITS,
} from "../../../shared/run-configuration-limit-info.ts";
import {
  LANGUAGE_SERVER_LIMIT_LIMITS,
} from "../../../shared/language-server-limit-info.ts";
import {
  FILE_WATCHER_LIMIT_LIMITS,
} from "../../../shared/file-watcher-limit-info.ts";
import {
  PROCESS_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/process-execution-limit-info.ts";
import {
  EVENT_SUBSCRIPTION_LIMIT_LIMITS,
} from "../../../shared/event-subscription-limit-info.ts";
import {
  IPC_REQUEST_LIMIT_LIMITS,
} from "../../../shared/ipc-request-limit-info.ts";
import {
  TYPECHECK_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/typecheck-execution-limit-info.ts";
import {
  GIT_OPERATION_LIMIT_LIMITS,
} from "../../../shared/git-operation-limit-info.ts";
import {
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS,
} from "../../../shared/debug-adapter-detection-limit-info.ts";
import {
  PERMISSION_LIMIT_LIMITS,
} from "../../../shared/permission-limit-info.ts";
import {
  MANIFEST_LIMIT_LIMITS,
} from "../../../shared/manifest-limit-info.ts";
import {
  COMPATIBILITY_LIMIT_LIMITS,
} from "../../../shared/compatibility-limit-info.ts";
import {
  ACTIVATION_LIMIT_LIMITS,
} from "../../../shared/activation-limit-info.ts";
import {
  DISPLAY_LIMITS,
} from "../../../shared/display-info.ts";
import {
  EDITOR_TAB_LIMITS,
} from "../../../shared/editor-tab-info.ts";
import {
  WORKBENCH_LIMITS,
} from "../../../shared/workbench-info.ts";
import {
  ACTIVATION_LIMITS,
} from "../../../shared/activation-info.ts";
import {
  ISOLATION_LIMIT_LIMITS,
} from "../../../shared/isolation-limit-info.ts";
import {
  RESPONSE_LIMITS,
} from "../../../shared/response-info.ts";
import {
  RESPONSE_LIMIT_LIMITS,
} from "../../../shared/response-limit-info.ts";
import {
  FILE_OPERATION_LIMITS,
} from "../../../shared/file-operation-info.ts";
import {
  FILE_OPERATION_LIMIT_LIMITS,
} from "../../../shared/file-operation-limit-info.ts";
import {
  LANGUAGE_FEATURE_LIMIT_LIMITS,
} from "../../../shared/language-feature-limit-info.ts";
import {
  DIAGNOSTIC_LIMIT_LIMITS,
} from "../../../shared/diagnostic-limit-info.ts";
import {
  type TaskExecutionLimitRuleInfo,
  type TaskExecutionLimitCategoryId,
  TASK_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/task-execution-limit-info.ts";
import {
  type DebugExecutionLimitRuleInfo,
  type DebugExecutionLimitCategoryId,
  DEBUG_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/debug-execution-limit-info.ts";
import {
  SEARCH_LIMITS,
} from "../../../shared/search-info.ts";
import {
  LANGUAGE_FEATURE_LIMITS,
} from "../../../shared/language-feature-info.ts";
import {
  DIAGNOSTIC_LIMITS,
} from "../../../shared/diagnostic-info.ts";
import {
  DEBUG_EXECUTION_LIMITS,
} from "../../../shared/debug-execution-info.ts";
import {
  TERMINAL_LIMITS,
} from "../../../shared/terminal-info.ts";
import {
  type TerminalLimitRuleInfo,
  type TerminalLimitCategoryId,
  TERMINAL_LIMIT_LIMITS,
} from "../../../shared/terminal-limit-info.ts";
import {
  type OutputLimitRuleInfo,
  type OutputLimitCategoryId,
  OUTPUT_LIMIT_LIMITS,
} from "../../../shared/output-limit-info.ts";
import {
  type NotificationLimitRuleInfo,
  type NotificationLimitCategoryId,
  NOTIFICATION_LIMIT_LIMITS,
} from "../../../shared/notification-limit-info.ts";
import {
  type ProgressLimitRuleInfo,
  type ProgressLimitCategoryId,
  PROGRESS_LIMIT_LIMITS,
} from "../../../shared/progress-limit-info.ts";
import {
  type QuickPickLimitRuleInfo,
  type QuickPickLimitCategoryId,
  QUICKPICK_LIMIT_LIMITS,
} from "../../../shared/quickpick-limit-info.ts";
import {
  type InputBoxLimitRuleInfo,
  type InputBoxLimitCategoryId,
  INPUTBOX_LIMIT_LIMITS,
} from "../../../shared/inputbox-limit-info.ts";
import {
  STATUSBAR_LIMITS,
} from "../../../shared/statusbar-info.ts";
import {
  type StatusBarLimitRuleInfo,
  type StatusBarLimitCategoryId,
  STATUSBAR_LIMIT_LIMITS,
} from "../../../shared/statusbar-limit-info.ts";
import {
  TREEVIEW_LIMITS,
} from "../../../shared/treeview-info.ts";
import {
  type TreeViewLimitRuleInfo,
  type TreeViewLimitCategoryId,
  TREEVIEW_LIMIT_LIMITS,
} from "../../../shared/treeview-limit-info.ts";
import {
  WEBVIEW_LIMITS,
} from "../../../shared/webview-info.ts";
import {
  type WebviewLimitRuleInfo,
  type WebviewLimitCategoryId,
  WEBVIEW_LIMIT_LIMITS,
} from "../../../shared/webview-limit-info.ts";
import {
  type ConfigurationSecretsLimitRuleInfo,
  type ConfigurationSecretsLimitCategoryId,
  CONFIGURATION_SECRETS_LIMIT_LIMITS,
} from "../../../shared/configuration-secrets-limit-info.ts";
import {
  TASK_EXECUTION_LIMITS,
} from "../../../shared/task-execution-info.ts";
import {
  STORAGE_LIMIT_LIMITS,
} from "../../../shared/storage-limit-info.ts";
import {
  STARTUP_LIMIT_LIMITS,
} from "../../../shared/startup-limit-info.ts";
import {
  type ExtensionColorTheme,
  type ExtensionColorThemeRegistration,
  type ExtensionColorThemesChange,
  type ExtensionCompletionItem,
  type ExtensionDebugConfigurationProvider,
  type ExtensionDebugConfigurationProvidersChange,
  type ExtensionDebugConfigurationType,
  type ExtensionDefinitionLocation,
  type ExtensionDiagnostic,
  type ExtensionDiagnosticCollection,
  type ExtensionDiagnosticsChange,
  type ExtensionEditorRange,
  type ExtensionEditorSelection,
  type ExtensionFileWatcher,
  type ExtensionHostServices,
  type ExtensionHover,
  type ExtensionIconThemeRegistration,
  type ExtensionIconThemesChange,
  type ExtensionInputBoxRequest,
  type ExtensionKeybindingRegistration,
  type ExtensionKeybindingsChange,
  type ExtensionLanguageProvider,
  type ExtensionLanguageProviderKind,
  type ExtensionLanguageProvidersChange,
  type ExtensionOutputChange,
  type ExtensionOutputChannel,
  type ExtensionProgressItem,
  type ExtensionQuickPickItem,
  type ExtensionQuickPickRequest,
  type ExtensionSnippet,
  type ExtensionSnippetRegistration,
  type ExtensionSnippetsChange,
  type ExtensionStatusBarChange,
  type ExtensionStatusBarItem,
  type ExtensionTaskProvider,
  type ExtensionTaskProvidersChange,
  type ExtensionTaskType,
  type ExtensionTerminalInfo,
  type ExtensionTokenColor,
  type ExtensionTreeItem,
  type ExtensionTreeView,
  type ExtensionTreeViewChange,
  type ExtensionWebviewChange,
  type ExtensionWebviewMessage,
  type ExtensionWebviewPanel,
  type ExtensionWorkbenchTaskResult,
  type StoredExtensionKeybinding,
  type StoredExtensionKeybindingRegistration,
  type StoredExtensionProvidedDebugConfiguration,
  type StoredExtensionProvidedTask,
  type StoredExtensionTreeItem,
  type StoredExtensionTreeView,
} from "./part-01.ts";
import {
  requireWorkspaceRoot,
} from "./part-03.ts";

/**
 * 💡 この拡張自身の診断の表示可否と件数・上限・宣言・登録の件数。
 * 💡 診断の本文・コレクション名・対象パス・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionDiagnosticLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseDiagnosticInfo: boolean;
  canUseDiagnosticLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canPublishDiagnostics: boolean;
  collectionCount: number;
  diagnosticCount: number;
  maxDiagnosticsInCollection: number;
  errorCount: number;
  warningCount: number;
  informationCount: number;
  hintCount: number;
  collectionsPerExtension: number;
  diagnosticsPerCollection: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 タスク実行制限まわりの規則の一覧。 */
export type ExtensionTaskExecutionLimitRuleListResult = {
  rules: TaskExecutionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 タスク実行制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTaskExecutionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: TaskExecutionLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 タスク実行制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTaskExecutionLimitCounts = {
  total: number;
  byCategory: Record<TaskExecutionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のタスクの提供・実行可否と件数・上限・宣言・登録の
 * 💡 件数。コマンド文字列・引数の値・出力・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionTaskExecutionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseTaskExecutionInfo: boolean;
  canUseTaskExecutionLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canProvideTasks: boolean;
  canRunWorkbenchTasks: boolean;
  providerCount: number;
  providedTaskCount: number;
  runningProvidedTaskCount: number;
  runningWorkbenchTaskCount: number;
  lastResultCount: number;
  providersPerExtension: number;
  providedTasksTotal: number;
  runningWorkbenchTasksPerExtension: number;
  timeoutMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 デバッグ実行制限まわりの規則の一覧。 */
export type ExtensionDebugExecutionLimitRuleListResult = {
  rules: DebugExecutionLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 デバッグ実行制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionDebugExecutionLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: DebugExecutionLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 デバッグ実行制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionDebugExecutionLimitCounts = {
  total: number;
  byCategory: Record<DebugExecutionLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のデバッグの開始・提供・参照可否と件数・上限・宣言・
 * 💡 登録の件数。コマンド文字列・引数の値・変数の値・出力・他の拡張の
 * 💡 状態は含めない。参照のみで上限は変更できない。
 */
export type ExtensionDebugExecutionLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseDebugExecutionInfo: boolean;
  canUseDebugExecutionLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canStartDebugging: boolean;
  canProvideConfigurations: boolean;
  canReadSession: boolean;
  providerCount: number;
  providedConfigurationCount: number;
  debugging: boolean;
  providersPerExtension: number;
  providedConfigurationsTotal: number;
  breakpoints: number;
  dapRequestTimeoutMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ターミナル制限まわりの規則の一覧。 */
export type ExtensionTerminalLimitRuleListResult = {
  rules: TerminalLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ターミナル制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTerminalLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: TerminalLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ターミナル制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTerminalLimitCounts = {
  total: number;
  byCategory: Record<TerminalLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のターミナルの作成・参照可否と件数・上限・宣言・
 * 💡 登録の件数。出力・入力・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionTerminalLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseTerminalInfo: boolean;
  canUseTerminalLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canCreateTerminal: boolean;
  canReadTerminals: boolean;
  terminalCount: number;
  ptyCount: number;
  pipeCount: number;
  terminalsPerExtension: number;
  sendTextChars: number;
  killGraceMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 出力制限まわりの規則の一覧。 */
export type ExtensionOutputLimitRuleListResult = {
  rules: OutputLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 出力制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionOutputLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: OutputLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 出力制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionOutputLimitCounts = {
  total: number;
  byCategory: Record<OutputLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の出力の書き込み・参照可否と件数・上限・宣言・
 * 💡 登録の件数。本文・チャンネル名・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionOutputLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseOutputInfo: boolean;
  canUseOutputLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canWriteOutput: boolean;
  channelCount: number;
  visibleCount: number;
  retainedChars: number;
  channelsPerExtension: number;
  nameChars: number;
  appendChars: number;
  retainedCharsPerChannel: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 通知制限まわりの規則の一覧。 */
export type ExtensionNotificationLimitRuleListResult = {
  rules: NotificationLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 通知制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionNotificationLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: NotificationLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 通知制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionNotificationLimitCounts = {
  total: number;
  byCategory: Record<NotificationLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の通知の表示・参照可否と件数・上限・宣言・
 * 💡 登録の件数。本文・ボタン表示名・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionNotificationLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseNotificationInfo: boolean;
  canUseNotificationLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canNotify: boolean;
  pendingCount: number;
  pendingActionCount: number;
  messageChars: number;
  actions: number;
  actionTitleChars: number;
  pendingPerExtension: number;
  timeoutMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 進捗制限まわりの規則の一覧。 */
export type ExtensionProgressLimitRuleListResult = {
  rules: ProgressLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 進捗制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionProgressLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: ProgressLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 進捗制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionProgressLimitCounts = {
  total: number;
  byCategory: Record<ProgressLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の進捗の表示・参照可否と件数・上限・宣言・
 * 💡 登録の件数。タイトル・メッセージ・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionProgressLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseProgressInfo: boolean;
  canUseProgressLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canReportProgress: boolean;
  activeCount: number;
  cancellableCount: number;
  cancelledCount: number;
  determinateCount: number;
  itemsPerExtension: number;
  titleChars: number;
  messageChars: number;
  percentMax: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 クイックピック制限まわりの規則の一覧。 */
export type ExtensionQuickPickLimitRuleListResult = {
  rules: QuickPickLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 クイックピック制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionQuickPickLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: QuickPickLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 クイックピック制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionQuickPickLimitCounts = {
  total: number;
  byCategory: Record<QuickPickLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のクイックピックの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数。タイトル・項目・他の拡張の状態は含めない。
 * 💡 参照のみで上限は変更できない。
 */
export type ExtensionQuickPickLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseQuickPickInfo: boolean;
  canUseQuickPickLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canShowQuickPick: boolean;
  pendingCount: number;
  pendingItemCount: number;
  canPickMany: boolean;
  items: number;
  labelChars: number;
  descriptionChars: number;
  detailChars: number;
  placeHolderChars: number;
  valueChars: number;
  pendingPerWindow: number;
  timeoutMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 入力ボックス制限まわりの規則の一覧。 */
export type ExtensionInputBoxLimitRuleListResult = {
  rules: InputBoxLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 入力ボックス制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionInputBoxLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: InputBoxLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 入力ボックス制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionInputBoxLimitCounts = {
  total: number;
  byCategory: Record<InputBoxLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の入力ボックスの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数。案内文・初期値・入力結果・他の拡張の
 * 💡 状態は含めない。参照のみで上限は変更できない。
 */
export type ExtensionInputBoxLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseInputBoxInfo: boolean;
  canUseInputBoxLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canShowInputBox: boolean;
  pendingCount: number;
  pendingPassword: boolean;
  promptChars: number;
  placeHolderChars: number;
  initialValueChars: number;
  resultChars: number;
  pendingPerWindow: number;
  timeoutMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ステータスバー制限まわりの規則の一覧。 */
export type ExtensionStatusBarLimitRuleListResult = {
  rules: StatusBarLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ステータスバー制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionStatusBarLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: StatusBarLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ステータスバー制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionStatusBarLimitCounts = {
  total: number;
  byCategory: Record<StatusBarLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のステータスバーの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数。表示文字列・ツールチップ・コマンド名・他の拡張の
 * 💡 状態は含めない。参照のみで上限は変更できない。
 */
export type ExtensionStatusBarLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseStatusBarInfo: boolean;
  canUseStatusBarLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canCreateStatusBarItem: boolean;
  itemCount: number;
  visibleCount: number;
  commandItemCount: number;
  itemsPerExtension: number;
  textChars: number;
  tooltipChars: number;
  commandChars: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 ツリービュー制限まわりの規則の一覧。 */
export type ExtensionTreeViewLimitRuleListResult = {
  rules: TreeViewLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 ツリービュー制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionTreeViewLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: TreeViewLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 ツリービュー制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionTreeViewLimitCounts = {
  total: number;
  byCategory: Record<TreeViewLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のツリービューの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数。タイトル・項目名・説明・ツールチップ・
 * 💡 コマンド名・引数・他の拡張の状態は含めない。参照のみで
 * 💡 上限は変更できない。
 */
export type ExtensionTreeViewLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseTreeViewInfo: boolean;
  canUseTreeViewLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canCreateTreeView: boolean;
  viewCount: number;
  visibleCount: number;
  totalItemCount: number;
  commandItemCount: number;
  maxDepth: number;
  viewsPerExtension: number;
  titleChars: number;
  items: number;
  depth: number;
  labelChars: number;
  descriptionChars: number;
  tooltipChars: number;
  commandArgs: number;
  commandArgChars: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 Webview制限まわりの規則の一覧。 */
export type ExtensionWebviewLimitRuleListResult = {
  rules: WebviewLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 Webview制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionWebviewLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: { id: WebviewLimitCategoryId; description: string }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 Webview制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionWebviewLimitCounts = {
  total: number;
  byCategory: Record<WebviewLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身のWebviewの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数。タイトル・HTML本文・メッセージ本文・
 * 💡 他の拡張の状態は含めない。参照のみで上限は変更できない。
 */
export type ExtensionWebviewLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseWebviewInfo: boolean;
  canUseWebviewLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canCreateWebviewPanel: boolean;
  panelCount: number;
  visibleCount: number;
  totalDocumentChars: number;
  panelsPerExtension: number;
  titleChars: number;
  htmlChars: number;
  messageChars: number;
  messageDepth: number;
  messageKeys: number;
  messageKeyChars: number;
  messagesPerWindow: number;
  messageWindowMs: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 設定・シークレット制限まわりの規則の一覧。 */
export type ExtensionConfigurationSecretsLimitRuleListResult = {
  rules: ConfigurationSecretsLimitRuleInfo[];
  truncated: boolean;
  total: number;
};

/** 💡 設定・シークレット制限まわりの形式の情報。分類の説明と上限つき。 */
export type ExtensionConfigurationSecretsLimitFormatInfo = {
  fields: RegistrationFieldInfo[];
  categories: {
    id: ConfigurationSecretsLimitCategoryId; description: string;
  }[];
  maxRulesReturned: number;
  maxRuleIdChars: number;
};

/** 💡 設定・シークレット制限まわりの規則の件数集計。分類別と上限の合計。 */
export type ExtensionConfigurationSecretsLimitCounts = {
  total: number;
  byCategory: Record<ConfigurationSecretsLimitCategoryId, number>;
  totalLimits: number;
  totalExamples: number;
};

/**
 * 💡 この拡張自身の設定・シークレットの参照可否と件数・上限・
 * 💡 宣言・登録の件数。設定値・シークレット値・キー・
 * 💡 他の拡張の状態は含めない。参照のみで上限は変更できない。
 */
export type ExtensionConfigurationSecretsLimitSelfInfo = {
  scope: "user" | "workspace";
  ready: boolean;
  running: boolean;
  hasWorkspace: boolean;
  canUseConfigurationSecretsInfo: boolean;
  canUseConfigurationSecretsLimitInfo: boolean;
  ruleCount: number;
  categoryCount: number;
  canUseConfiguration: boolean;
  canUseSecrets: boolean;
  storageAvailable: boolean;
  cipherAvailable: boolean | null;
  configurationCount: number | null;
  secretCount: number | null;
  keyChars: number;
  configurationEntries: number;
  configurationValueChars: number;
  configurationDepth: number;
  configurationKeysPerLevel: number;
  secretEntries: number;
  secretValueChars: number;
  declaredCommandCount: number;
  registeredCommandCount: number;
  capabilityCount: number;
};

/** 💡 エディタ操作の種類。アプリが決めたものだけを受け付ける。 */
export type ExtensionEditorRequestKind =
  | "getActive"
  | "editActive"
  | "setSelection"
  | "revealLine"
  | "listTabs"
  | "activateTab"
  | "openFile"
  | "executeCommand";

/**
 * 💡 所有ウィンドウへのエディタ操作要求。workspaceRoot は Main 側で
 * 💡 ワークスペースの切り替わりを確かめるためだけに使い、所有
 * 💡 ウィンドウへ渡す前に取り除く。
 */
export type ExtensionEditorRequest = {
  requestId: number;
  extensionId: string;
  scope: "user" | "workspace";
  workspaceRoot: string | null;
  kind: ExtensionEditorRequestKind;
  text: string | null;
  range: ExtensionEditorRange | null;
  line: number | null;
  relativePath: string | null;
  column: number | null;
  commandId: string | null;
};

/** 💡 エディタ操作の結果。対象が無い場合は applied が false になる。 */
export type ExtensionEditorEditResult = {
  applied: boolean;
  selection: ExtensionEditorSelection | null;
};

export type StoredExtensionFileWatcher = ExtensionFileWatcher & {
  matcher: RegExp;
  ignoreCreate: boolean;
  ignoreChange: boolean;
  ignoreDelete: boolean;
  eventTimes: number[];
};

/** 💡 通知のボタン。実行できるのはマニフェスト宣言済みコマンドだけ。 */
export type ExtensionNotificationAction = {
  title: string;
  command: string;
};

/** 💡 拡張の実行状態。パネル表示とコマンド実行可否に使う。 */
export type ExtensionHostState = {
  enabled: boolean;
  running: boolean;
  registeredCommands: string[];
  terminals: ExtensionTerminalInfo[];
  debugging: boolean;
  statusBarItems: ExtensionStatusBarItem[];
  progressItems: ExtensionProgressItem[];
  outputChannels: ExtensionOutputChannel[];
  treeViews: ExtensionTreeView[];
  webviewPanels: ExtensionWebviewPanel[];
  diagnosticCollections: ExtensionDiagnosticCollection[];
  fileWatchers: ExtensionFileWatcher[];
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

/** 💡 拡張から届く通知。所有ウィンドウへそのまま渡す。 */
export type ExtensionNotification = {
  // 💡 ボタン付き通知の識別子。ボタンが無い通知は 0。
  id: number;
  extensionId: string;
  scope: "user" | "workspace";
  severity: "information" | "warning" | "error";
  message: string;
  actions: ExtensionNotificationAction[];
};

export type RunningExtension = {
  key: string;
  info: ExtensionInfo;
  ownerId: number;
  workspaceRoot: string | null;
  child: ChildProcess;
  registeredCommands: Set<string>;
  terminals: Map<string, ExtensionTerminalInfo>;
  debugging: boolean;
  statusBarItems: Map<string, ExtensionStatusBarItem>;
  eventSubscriptions: Map<ExtensionEventType, number>;
  nextStatusBarId: number;
  outputChannels: Map<string, ExtensionOutputChannel>;
  nextOutputId: number;
  treeViews: Map<string, StoredExtensionTreeView>;
  nextTreeViewId: number;
  webviewPanels: Map<string, ExtensionWebviewPanel>;
  nextWebviewId: number;
  webviewMessageTimes: Map<string, number[]>;
  diagnosticCollections: Map<string, ExtensionDiagnosticCollection>;
  nextDiagnosticsId: number;
  fileWatchers: Map<string, StoredExtensionFileWatcher>;
  nextFileWatcherId: number;
  languageProviders: Map<string, ExtensionLanguageProvider>;
  nextLanguageProviderId: number;
  languageRequestTimes: number[];
  taskProviders: Map<string, ExtensionTaskProvider>;
  nextTaskProviderId: number;
  providedTasks: Map<string, StoredExtensionProvidedTask>;
  runningProvidedTasks: Map<string, string>;
  debugConfigurationProviders: Map<
    string,
    ExtensionDebugConfigurationProvider
  >;
  nextDebugConfigurationProviderId: number;
  providedDebugConfigurations: Map<
    string,
    StoredExtensionProvidedDebugConfiguration
  >;
  providedWorkRequestTimes: number[];
  snippetRegistrations: Map<string, ExtensionSnippetRegistration>;
  nextSnippetRegistrationId: number;
  keybindingRegistrations: Map<
    string,
    StoredExtensionKeybindingRegistration
  >;
  nextKeybindingRegistrationId: number;
  colorThemeRegistrations: Map<string, ExtensionColorThemeRegistration>;
  nextColorThemeRegistrationId: number;
  iconThemeRegistrations: Map<string, ExtensionIconThemeRegistration>;
  nextIconThemeRegistrationId: number;
  searchTimes: number[];
  services: ExtensionHostServices | null;
  storage: ExtensionStorage | null;
  logs: string[];
  error: string | null;
  ready: boolean;
  nextRequestId: number;
  pendingInvokes: Map<
    number,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timer: NodeJS.Timeout;
    }
  >;
  onNotification: (notification: ExtensionNotification) => void;
  onStatusBarChange: (change: ExtensionStatusBarChange) => void;
  onQuickPick: ((request: ExtensionQuickPickRequest | null) => void) | null;
  onInputBox: ((request: ExtensionInputBoxRequest | null) => void) | null;
  onProgress: ((items: ExtensionProgressItem[]) => void) | null;
  onOutputChange: (change: ExtensionOutputChange) => void;
  onTreeViewChange: (change: ExtensionTreeViewChange) => void;
  onWebviewChange: (change: ExtensionWebviewChange) => void;
  onWebviewMessage: (message: ExtensionWebviewMessage) => void;
  onDiagnosticsChange: (change: ExtensionDiagnosticsChange) => void;
  onLanguageProvidersChange: (
    change: ExtensionLanguageProvidersChange,
  ) => void;
  onTaskProvidersChange: (change: ExtensionTaskProvidersChange) => void;
  onDebugConfigurationProvidersChange: (
    change: ExtensionDebugConfigurationProvidersChange,
  ) => void;
  onSnippetsChange: (change: ExtensionSnippetsChange) => void;
  onKeybindingsChange: (change: ExtensionKeybindingsChange) => void;
  onColorThemesChange: (change: ExtensionColorThemesChange) => void;
  onIconThemesChange: (change: ExtensionIconThemesChange) => void;
  onEditorRequest: ((request: ExtensionEditorRequest) => void) | null;
  editorRequestTimes: number[];
  workbenchOperationTimes: number[];
  runningWorkbenchTasks: Map<string, Promise<void>>;
  lastWorkbenchTaskResults: Map<string, ExtensionWorkbenchTaskResult>;
  workbenchTasksDisposed: boolean;
  pendingEditorRequests: Map<
    number,
    {
      kind: ExtensionEditorRequestKind;
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timer: NodeJS.Timeout;
    }
  >;
  pendingNotifications: Map<
    number,
    {
      actions: ExtensionNotificationAction[];
      resolve: (value: unknown) => void;
      timer: NodeJS.Timeout;
    }
  >;
  progressItems: Map<number, ExtensionProgressItem>;
  pendingInputBox: {
    requestId: number;
    password: boolean;
    resolve: (value: unknown) => void;
    timer: NodeJS.Timeout;
  } | null;
  pendingQuickPick: {
    requestId: number;
    canPickMany: boolean;
    items: (ExtensionQuickPickItem & {
      value: string | number | boolean | null;
    })[];
    resolve: (value: unknown) => void;
    timer: NodeJS.Timeout;
  } | null;
};

export const ACTIVATION_TIMEOUT_MS = ACTIVATION_LIMITS.activationTimeoutMs;

export const INVOKE_TIMEOUT_MS = ACTIVATION_LIMITS.invokeTimeoutMs;

export const MAX_LOGS = ACTIVATION_LIMITS.maxLogs;

export const MAX_LOG_CHARS = ACTIVATION_LIMITS.maxLogChars;

export const MAX_NOTIFICATION_CHARS = DISPLAY_LIMITS.notificationMessageChars;

export const MAX_WRITE_CHARS = FILE_OPERATION_LIMITS.writeChars;

export const MAX_ENABLED_IDS = ACTIVATION_LIMITS.maxEnabledIds;

export const MAX_TERMINALS_PER_EXTENSION = TERMINAL_LIMITS.terminalsPerExtension;

export const MAX_TERMINAL_NAME_CHARS = TERMINAL_LIMITS.nameChars;

export const MAX_TERMINAL_TEXT_CHARS = TERMINAL_LIMITS.sendTextChars;

export const MAX_BREAKPOINTS = DEBUG_EXECUTION_LIMITS.breakpoints;

export const MAX_BREAKPOINT_LINE = DEBUG_EXECUTION_LIMITS.breakpointLineMax;

export const MAX_PATH_CHARS = EDITOR_TAB_LIMITS.pathChars;

export const MAX_STATUS_BAR_ITEMS_PER_EXTENSION =
  STATUSBAR_LIMITS.itemsPerExtension;

export const MAX_STATUS_BAR_TEXT_CHARS = STATUSBAR_LIMITS.textChars;

export const MAX_STATUS_BAR_TOOLTIP_CHARS = STATUSBAR_LIMITS.tooltipChars;

export const MAX_EVENT_SUBSCRIPTIONS_PER_TYPE =
  EVENT_SUBSCRIPTION_LIMIT_LIMITS.subscriptionsPerType;

export const MAX_COMMAND_CHARS = STATUSBAR_LIMITS.commandChars;

export const MAX_QUICK_PICK_ITEMS = DISPLAY_LIMITS.quickPickItems;

export const MAX_QUICK_PICK_LABEL_CHARS = DISPLAY_LIMITS.quickPickLabelChars;

export const MAX_QUICK_PICK_DESCRIPTION_CHARS =
  DISPLAY_LIMITS.quickPickDescriptionChars;

export const MAX_QUICK_PICK_DETAIL_CHARS = DISPLAY_LIMITS.quickPickDetailChars;

export const MAX_QUICK_PICK_PLACEHOLDER_CHARS =
  DISPLAY_LIMITS.quickPickPlaceHolderChars;

export const MAX_QUICK_PICK_VALUE_CHARS = DISPLAY_LIMITS.quickPickValueChars;

export const QUICK_PICK_TIMEOUT_MS = DISPLAY_LIMITS.quickPickTimeoutMs;

export const MAX_INPUT_BOX_PROMPT_CHARS = DISPLAY_LIMITS.inputBoxPromptChars;

export const MAX_INPUT_BOX_PLACEHOLDER_CHARS = DISPLAY_LIMITS.inputBoxPlaceHolderChars;

export const MAX_INPUT_BOX_VALUE_CHARS = DISPLAY_LIMITS.inputBoxInitialValueChars;

export const MAX_INPUT_BOX_RESULT_CHARS = DISPLAY_LIMITS.inputBoxResultChars;

export const INPUT_BOX_TIMEOUT_MS = DISPLAY_LIMITS.inputBoxTimeoutMs;

export const MAX_PROGRESS_ITEMS_PER_EXTENSION =
  DISPLAY_LIMITS.progressItemsPerExtension;

export const MAX_PROGRESS_TITLE_CHARS = DISPLAY_LIMITS.progressTitleChars;

export const MAX_PROGRESS_MESSAGE_CHARS = DISPLAY_LIMITS.progressMessageChars;

export const MAX_OUTPUT_CHANNELS_PER_EXTENSION =
  DISPLAY_LIMITS.outputChannelsPerExtension;

export const MAX_OUTPUT_NAME_CHARS = DISPLAY_LIMITS.outputNameChars;

export const MAX_OUTPUT_APPEND_CHARS = DISPLAY_LIMITS.outputAppendChars;

export const MAX_OUTPUT_TEXT_CHARS = DISPLAY_LIMITS.outputRetainedChars;

export const MAX_NOTIFICATION_ACTIONS = DISPLAY_LIMITS.notificationActions;

export const MAX_NOTIFICATION_ACTION_TITLE_CHARS =
  DISPLAY_LIMITS.notificationActionTitleChars;

export const MAX_PENDING_NOTIFICATIONS_PER_EXTENSION =
  DISPLAY_LIMITS.pendingNotificationsPerExtension;

export const NOTIFICATION_TIMEOUT_MS = DISPLAY_LIMITS.notificationTimeoutMs;

export const MAX_TREE_VIEWS_PER_EXTENSION = TREEVIEW_LIMITS.viewsPerExtension;

export const MAX_TREE_TITLE_CHARS = TREEVIEW_LIMITS.titleChars;

export const MAX_TREE_ITEMS = TREEVIEW_LIMITS.items;

export const MAX_TREE_DEPTH = TREEVIEW_LIMITS.depth;

export const MAX_TREE_LABEL_CHARS = TREEVIEW_LIMITS.labelChars;

export const MAX_TREE_DESCRIPTION_CHARS = TREEVIEW_LIMITS.descriptionChars;

export const MAX_TREE_TOOLTIP_CHARS = TREEVIEW_LIMITS.tooltipChars;

export const MAX_TREE_COMMAND_ARGS = TREEVIEW_LIMITS.commandArgs;

export const MAX_TREE_COMMAND_ARG_CHARS = TREEVIEW_LIMITS.commandArgChars;

export const MAX_WEBVIEW_PANELS_PER_EXTENSION =
  WEBVIEW_LIMITS.panelsPerExtension;

export const MAX_WEBVIEW_TITLE_CHARS = WEBVIEW_LIMITS.titleChars;

export const MAX_WEBVIEW_HTML_CHARS = WEBVIEW_LIMITS.htmlChars;

export const MAX_WEBVIEW_MESSAGE_CHARS = WEBVIEW_LIMITS.messageChars;

export const MAX_WEBVIEW_MESSAGE_DEPTH = WEBVIEW_LIMITS.messageDepth;

export const MAX_WEBVIEW_MESSAGE_KEYS = WEBVIEW_LIMITS.messageKeys;

export const MAX_WEBVIEW_MESSAGES_PER_WINDOW = WEBVIEW_LIMITS.messagesPerWindow;

export const WEBVIEW_MESSAGE_WINDOW_MS = WEBVIEW_LIMITS.messageWindowMs;

export const MAX_WEBVIEW_MESSAGE_KEY_CHARS = WEBVIEW_LIMITS.messageKeyChars;

export const MAX_DIAGNOSTIC_COLLECTIONS_PER_EXTENSION =
  DIAGNOSTIC_LIMITS.collectionsPerExtension;

export const MAX_DIAGNOSTICS_PER_COLLECTION =
  DIAGNOSTIC_LIMITS.diagnosticsPerCollection;

export const MAX_DIAGNOSTIC_NAME_CHARS = DIAGNOSTIC_LIMITS.collectionNameChars;

export const MAX_DIAGNOSTIC_MESSAGE_CHARS = DIAGNOSTIC_LIMITS.messageChars;

export const MAX_DIAGNOSTIC_SOURCE_CHARS = DIAGNOSTIC_LIMITS.sourceChars;

export const MAX_DIAGNOSTIC_CODE_CHARS = DIAGNOSTIC_LIMITS.codeChars;

export const MAX_DIAGNOSTIC_POSITION = DIAGNOSTIC_LIMITS.positionMax;

export const MAX_FILE_WATCHERS_PER_EXTENSION =
  FILE_WATCHER_LIMIT_LIMITS.watchersPerExtension;

export const MAX_GLOB_PATTERN_CHARS = SEARCH_LIMITS.globPatternChars;

export const MAX_WATCHER_EVENTS_PER_WINDOW =
  RESPONSE_LIMITS.watcherEventsPerWindow;

export const WATCHER_EVENT_WINDOW_MS = RESPONSE_LIMITS.watcherWindowMs;

export const MAX_SEARCH_RESULTS = SEARCH_LIMITS.resultsMax;

export const DEFAULT_SEARCH_RESULTS = SEARCH_LIMITS.resultsDefault;

export const MAX_SEARCH_QUERY_CHARS = SEARCH_LIMITS.queryChars;

export const MAX_SEARCH_LINE_CHARS = SEARCH_LIMITS.lineChars;

export const MAX_SEARCHES_PER_WINDOW = SEARCH_LIMITS.searchesPerWindow;

export const SEARCH_WINDOW_MS = SEARCH_LIMITS.searchWindowMs;

export const MAX_LANGUAGE_PROVIDERS_PER_EXTENSION =
  LANGUAGE_FEATURE_LIMITS.providersPerExtension;

export const MAX_LANGUAGE_IDS_PER_PROVIDER =
  LANGUAGE_FEATURE_LIMITS.languageIdsPerProvider;

export const MAX_TRIGGER_CHARACTERS = LANGUAGE_FEATURE_LIMITS.triggerCharacters;

export const MAX_COMPLETION_ITEMS_PER_PROVIDER =
  LANGUAGE_FEATURE_LIMITS.completionItemsPerProvider;

export const MAX_COMPLETION_ITEMS_TOTAL =
  LANGUAGE_FEATURE_LIMITS.completionItemsTotal;

export const MAX_COMPLETION_LABEL_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionLabelChars;

export const MAX_COMPLETION_DETAIL_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionDetailChars;

export const MAX_COMPLETION_DOCUMENTATION_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionDocumentationChars;

export const MAX_COMPLETION_INSERT_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionInsertChars;

export const MAX_HOVER_CONTENTS_CHARS =
  LANGUAGE_FEATURE_LIMITS.hoverContentsChars;

export const MAX_DEFINITIONS_PER_PROVIDER =
  LANGUAGE_FEATURE_LIMITS.definitionsPerProvider;

export const MAX_LANGUAGE_WORD_CHARS = LANGUAGE_FEATURE_LIMITS.wordChars;

export const MAX_LANGUAGE_LINE_CHARS = LANGUAGE_FEATURE_LIMITS.lineChars;

export const MAX_LANGUAGE_REQUESTS_PER_WINDOW =
  LANGUAGE_FEATURE_LIMITS.requestsPerWindow;

export const LANGUAGE_REQUEST_WINDOW_MS = LANGUAGE_FEATURE_LIMITS.requestWindowMs;

export const LANGUAGE_REQUEST_TIMEOUT_MS = LANGUAGE_FEATURE_LIMITS.requestTimeoutMs;

export const LANGUAGE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_+.#-]{0,63}$/;

export const MAX_TASK_PROVIDERS_PER_EXTENSION =
  TASK_EXECUTION_LIMITS.providersPerExtension;

export const MAX_DEBUG_CONFIGURATION_PROVIDERS_PER_EXTENSION =
  DEBUG_EXECUTION_LIMITS.providersPerExtension;

export const MAX_PROVIDED_TASKS_PER_PROVIDER =
  TASK_EXECUTION_LIMITS.providedTasksPerProvider;

export const MAX_PROVIDED_TASKS_TOTAL = TASK_EXECUTION_LIMITS.providedTasksTotal;

export const MAX_PROVIDED_DEBUG_CONFIGURATIONS_PER_PROVIDER =
  DEBUG_EXECUTION_LIMITS.providedConfigurationsPerProvider;

export const MAX_PROVIDED_DEBUG_CONFIGURATIONS_TOTAL =
  DEBUG_EXECUTION_LIMITS.providedConfigurationsTotal;

export const MAX_PROVIDED_LABEL_CHARS = TASK_EXECUTION_LIMITS.providedLabelChars;

export const MAX_PROVIDED_DETAIL_CHARS = TASK_EXECUTION_LIMITS.detailChars;

export const MAX_PROVIDED_TASK_ARGS = TASK_EXECUTION_LIMITS.providedArgs;

export const MAX_PROVIDED_TASK_ARG_CHARS =
  TASK_EXECUTION_LIMITS.providedArgChars;

export const MAX_PROVIDED_WORK_REQUESTS_PER_WINDOW =
  RESPONSE_LIMITS.providedWorkRequestsPerWindow;

export const PROVIDED_WORK_WINDOW_MS = RESPONSE_LIMITS.providedWorkWindowMs;

export const PROVIDED_WORK_TIMEOUT_MS = RESPONSE_LIMITS.providedWorkTimeoutMs;

export const NPM_SCRIPT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,63}$/;

export const DEBUG_ADAPTER_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

// 💡 アプリが決めた実行形ごとの対象拡張子。ここに無い形は受け付けない。
export const TASK_PROGRAM_EXTENSIONS: Record<string, readonly string[]> = {
  node: [".js", ".mjs", ".cjs"],
  python: [".py"],
};

export const DEBUG_PROGRAM_EXTENSIONS: Record<string, readonly string[]> = {
  node: [".js", ".mjs", ".cjs", ".ts", ".mts"],
  python: [".py"],
  go: [".go"],
};

export const MAX_SNIPPET_REGISTRATIONS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.snippetRegistrationsPerExtension;

export const MAX_SNIPPETS_PER_REGISTRATION =
  KEYBINDING_SNIPPET_LIMITS.snippetsPerRegistration;

export const MAX_SNIPPETS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.snippetsPerExtension;

export const MAX_SNIPPET_LABEL_CHARS = KEYBINDING_SNIPPET_LIMITS.snippetLabelChars;

export const MAX_SNIPPET_PREFIX_CHARS =
  KEYBINDING_SNIPPET_LIMITS.snippetPrefixChars;

export const MAX_SNIPPET_BODY_CHARS = KEYBINDING_SNIPPET_LIMITS.snippetBodyChars;

export const MAX_SNIPPET_DESCRIPTION_CHARS =
  KEYBINDING_SNIPPET_LIMITS.snippetDescriptionChars;

export const MAX_SNIPPET_DETAIL_CHARS =
  KEYBINDING_SNIPPET_LIMITS.snippetDetailChars;

export const SNIPPET_PREFIX_PATTERN = /^[^\s\u0000-\u001f\u007f]{1,64}$/;

export const MAX_KEYBINDING_REGISTRATIONS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.keybindingRegistrationsPerExtension;

export const MAX_KEYBINDINGS_PER_REGISTRATION =
  KEYBINDING_SNIPPET_LIMITS.keybindingsPerRegistration;

export const MAX_KEYBINDINGS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.keybindingsPerExtension;

export const MAX_KEYBINDING_KEY_CHARS =
  KEYBINDING_SNIPPET_LIMITS.keybindingKeyChars;

export const MAX_KEYBINDING_ARGS = KEYBINDING_SNIPPET_LIMITS.keybindingArgs;

export const MAX_KEYBINDING_ARG_CHARS =
  KEYBINDING_SNIPPET_LIMITS.keybindingArgChars;

export const MAX_THEME_REGISTRATIONS_PER_EXTENSION =
  THEME_ICON_LIMITS.themeRegistrationsPerExtension;

export const MAX_THEMES_PER_REGISTRATION = THEME_ICON_LIMITS.themesPerRegistration;

export const MAX_THEMES_PER_EXTENSION = THEME_ICON_LIMITS.themesPerExtension;

export const MAX_THEME_LABEL_CHARS = THEME_ICON_LIMITS.themeLabelChars;

export const MAX_TOKEN_COLORS_PER_THEME = THEME_ICON_LIMITS.tokenColorsPerTheme;

export const MAX_ICON_THEME_REGISTRATIONS_PER_EXTENSION =
  THEME_ICON_LIMITS.iconThemeRegistrationsPerExtension;

export const MAX_ICON_THEMES_PER_REGISTRATION =
  THEME_ICON_LIMITS.iconThemesPerRegistration;

export const MAX_ICON_THEMES_PER_EXTENSION = THEME_ICON_LIMITS.iconThemesPerExtension;

export const MAX_ICONS_PER_THEME = THEME_ICON_LIMITS.iconsPerTheme;

export const MAX_ICON_ASSOCIATIONS = THEME_ICON_LIMITS.iconAssociations;

export const MAX_ICON_GLYPH_CODE_POINTS = THEME_ICON_LIMITS.iconGlyphCodePoints;

export const MAX_EDITOR_TEXT_CHARS = EDITOR_TAB_LIMIT_LIMITS.textChars;

export const MAX_EDITOR_POSITION = EDITOR_TAB_LIMIT_LIMITS.maxPosition;

export const MAX_PENDING_EDITOR_REQUESTS_PER_EXTENSION =
  EDITOR_TAB_LIMIT_LIMITS.pendingRequestsPerExtension;

export const MAX_EDITOR_REQUESTS_PER_WINDOW =
  EDITOR_TAB_LIMIT_LIMITS.requestsPerWindow;

export const EDITOR_REQUEST_WINDOW_MS =
  EDITOR_TAB_LIMIT_LIMITS.requestWindowMs;

export const EDITOR_REQUEST_TIMEOUT_MS =
  EDITOR_TAB_LIMIT_LIMITS.requestTimeoutMs;

export const MAX_TABS_RETURNED = EDITOR_TAB_LIMIT_LIMITS.tabsReturned;

export const MAX_EDITOR_TAB_LIMIT_RULES_RETURNED =
  EDITOR_TAB_LIMIT_LIMITS.rulesReturned;

export const MAX_EDITOR_TAB_LIMIT_RULE_ID_CHARS =
  EDITOR_TAB_LIMIT_LIMITS.ruleIdChars;

export const MAX_EDITOR_TAB_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_WORKBENCH_COMMAND_ID_CHARS = WORKBENCH_LIMITS.commandIdChars;

export const MAX_SETTING_KEY_CHARS = WORKBENCH_LIMITS.settingKeyChars;

export const MAX_TERMINALS_RETURNED = WORKBENCH_LIMITS.terminalsReturned;

export const MAX_WORKBENCH_TASK_LABEL_CHARS = WORKBENCH_LIMITS.taskLabelChars;

export const MAX_WORKBENCH_TASK_OUTPUT_CHARS = WORKBENCH_LIMITS.taskOutputChars;

export const MAX_RUNNING_WORKBENCH_TASKS_PER_EXTENSION =
  WORKBENCH_LIMITS.runningTasksPerExtension;

export const MAX_WORKBENCH_OPERATIONS_PER_WINDOW =
  WORKBENCH_LIMITS.operationsPerWindow;

export const MAX_DEBUG_FRAMES_RETURNED = WORKBENCH_LIMITS.debugFramesReturned;

export const MAX_GIT_ENTRIES_RETURNED =
  GIT_LIMIT_LIMITS.statusEntriesReturned;

export const MAX_GIT_LOG_LIMIT = GIT_LIMIT_LIMITS.logMax;

export const DEFAULT_GIT_LOG_LIMIT = GIT_LIMIT_LIMITS.logDefault;

export const MAX_GIT_LIMIT_RULES_RETURNED =
  GIT_LIMIT_LIMITS.rulesReturned;

export const MAX_GIT_LIMIT_RULE_ID_CHARS =
  GIT_LIMIT_LIMITS.ruleIdChars;

export const MAX_GIT_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_PROBLEMS_RETURNED = WORKBENCH_LIMITS.problemsReturned;

export const MAX_PROBLEM_MESSAGE_CHARS = WORKBENCH_LIMITS.problemMessageChars;

export const MAX_PROBLEM_SOURCE_CHARS = WORKBENCH_LIMITS.problemSourceChars;

export const MAX_PROBLEM_CODE_CHARS = WORKBENCH_LIMITS.problemCodeChars;

export const MAX_WORKSPACE_NAME_CHARS =
  WORKSPACE_LIMIT_LIMITS.nameChars;

export const MAX_WORKSPACE_ROOT_ENTRIES =
  WORKSPACE_LIMIT_LIMITS.rootEntriesMax;

export const DEFAULT_WORKSPACE_ROOT_ENTRIES =
  WORKSPACE_LIMIT_LIMITS.rootEntriesDefault;

export const MAX_WORKSPACE_EXTENSIONS =
  WORKSPACE_LIMIT_LIMITS.extensionsReturned;

export const MAX_WORKSPACE_TOP_DIRECTORIES =
  WORKSPACE_LIMIT_LIMITS.topDirectoriesReturned;

export const MAX_WORKSPACE_EXTENSION_CHARS =
  WORKSPACE_LIMIT_LIMITS.extensionChars;

export const MAX_WORKSPACE_LIMIT_RULES_RETURNED =
  WORKSPACE_LIMIT_LIMITS.rulesReturned;

export const MAX_WORKSPACE_LIMIT_RULE_ID_CHARS =
  WORKSPACE_LIMIT_LIMITS.ruleIdChars;

export const MAX_WORKSPACE_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_ENABLED_EXTENSIONS_RETURNED =
  EXTENSION_LIMIT_LIMITS.enabledReturned;

export const MAX_EXTENSION_ID_CHARS =
  EXTENSION_LIMIT_LIMITS.extensionIdChars;

export const MAX_EXTENSION_TEXT_CHARS =
  EXTENSION_LIMIT_LIMITS.textChars;

export const MAX_EXTENSION_LIMIT_RULES_RETURNED =
  EXTENSION_LIMIT_LIMITS.rulesReturned;

export const MAX_EXTENSION_LIMIT_RULE_ID_CHARS =
  EXTENSION_LIMIT_LIMITS.ruleIdChars;

export const MAX_EXTENSION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_LANGUAGES_RETURNED = LANGUAGE_LIMIT_LIMITS.languagesReturned;

export const MAX_LANGUAGE_ID_CHARS = LANGUAGE_LIMIT_LIMITS.languageIdChars;

export const MAX_LANGUAGE_PATH_CHARS = LANGUAGE_LIMIT_LIMITS.pathChars;

export const MAX_LANGUAGE_DETECTIONS = LANGUAGE_LIMIT_LIMITS.detections;

export const MAX_LANGUAGE_LIMIT_RULES_RETURNED =
  LANGUAGE_LIMIT_LIMITS.rulesReturned;

export const MAX_LANGUAGE_LIMIT_RULE_ID_CHARS =
  LANGUAGE_LIMIT_LIMITS.ruleIdChars;

export const MAX_LANGUAGE_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_RUN_CONFIGURATION_RETURNED =
  RUN_CONFIGURATION_LIMIT_LIMITS.returned;

export const MAX_DEBUG_ADAPTER_ID_CHARS =
  RUN_CONFIGURATION_LIMIT_LIMITS.adapterIdChars;

export const MAX_RUN_CONFIGURATION_LIMIT_RULES_RETURNED =
  RUN_CONFIGURATION_LIMIT_LIMITS.rulesReturned;

export const MAX_RUN_CONFIGURATION_LIMIT_RULE_ID_CHARS =
  RUN_CONFIGURATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_RUN_CONFIGURATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_LANGUAGE_SERVER_LIMIT_RULES_RETURNED =
  LANGUAGE_SERVER_LIMIT_LIMITS.rulesReturned;

export const MAX_LANGUAGE_SERVER_LIMIT_RULE_ID_CHARS =
  LANGUAGE_SERVER_LIMIT_LIMITS.ruleIdChars;

export const MAX_LANGUAGE_SERVER_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_FILE_WATCHER_LIMIT_RULES_RETURNED =
  FILE_WATCHER_LIMIT_LIMITS.rulesReturned;

export const MAX_FILE_WATCHER_LIMIT_RULE_ID_CHARS =
  FILE_WATCHER_LIMIT_LIMITS.ruleIdChars;

export const MAX_FILE_WATCHER_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_PROCESS_EXECUTION_LIMIT_RULES_RETURNED =
  PROCESS_EXECUTION_LIMIT_LIMITS.rulesReturned;

export const MAX_PROCESS_EXECUTION_LIMIT_RULE_ID_CHARS =
  PROCESS_EXECUTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_PROCESS_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_EVENT_SUBSCRIPTION_LIMIT_RULES_RETURNED =
  EVENT_SUBSCRIPTION_LIMIT_LIMITS.rulesReturned;

export const MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_ID_CHARS =
  EVENT_SUBSCRIPTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_IPC_REQUEST_LIMIT_RULES_RETURNED =
  IPC_REQUEST_LIMIT_LIMITS.rulesReturned;

export const MAX_IPC_REQUEST_LIMIT_RULE_ID_CHARS =
  IPC_REQUEST_LIMIT_LIMITS.ruleIdChars;

export const MAX_IPC_REQUEST_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_TYPECHECK_EXECUTION_LIMIT_RULES_RETURNED =
  TYPECHECK_EXECUTION_LIMIT_LIMITS.rulesReturned;

export const MAX_TYPECHECK_EXECUTION_LIMIT_RULE_ID_CHARS =
  TYPECHECK_EXECUTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_TYPECHECK_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_GIT_OPERATION_LIMIT_RULES_RETURNED =
  GIT_OPERATION_LIMIT_LIMITS.rulesReturned;

export const MAX_GIT_OPERATION_LIMIT_RULE_ID_CHARS =
  GIT_OPERATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_GIT_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULES_RETURNED =
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS.rulesReturned;

export const MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_ID_CHARS =
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_KEYBINDING_SNIPPET_RETURNED = 100;

export const MAX_SNIPPET_LANGUAGE_COUNTS = 50;

export const MAX_THEME_INFO_RETURNED = 100;

export const MAX_THEME_INFO_ID_CHARS = 256;

export const MAX_ICON_INFO_RETURNED = 100;

export const MAX_SETTING_DEFINITIONS_RETURNED =
  SETTING_LIMIT_LIMITS.definitionsReturned;

export const MAX_SETTING_DEFINITION_TEXT_CHARS =
  SETTING_LIMIT_LIMITS.definitionTextChars;

export const MAX_SETTING_LIMIT_RULES_RETURNED =
  SETTING_LIMIT_LIMITS.rulesReturned;

export const MAX_SETTING_LIMIT_RULE_ID_CHARS =
  SETTING_LIMIT_LIMITS.ruleIdChars;

export const MAX_SETTING_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_DISPLAY_SURFACES_RETURNED =
  DISPLAY_LIMIT_LIMITS.rulesReturned;

export const MAX_DISPLAY_SURFACE_ID_CHARS =
  DISPLAY_LIMIT_LIMITS.ruleIdChars;

export const MAX_DISPLAY_TEXT_CHARS = 512;

export const MAX_DISPLAY_LIMIT_RULES_RETURNED =
  DISPLAY_LIMIT_LIMITS.rulesReturned;

export const MAX_DISPLAY_LIMIT_RULE_ID_CHARS =
  DISPLAY_LIMIT_LIMITS.ruleIdChars;

export const MAX_DISPLAY_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_EDITOR_OPERATION_LIMIT_RULES_RETURNED =
  EDITOR_OPERATION_LIMIT_LIMITS.rulesReturned;

export const MAX_EDITOR_OPERATION_LIMIT_RULE_ID_CHARS =
  EDITOR_OPERATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_EDITOR_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_EDITOR_TAB_OPERATIONS_RETURNED = 100;

export const MAX_EDITOR_TAB_OPERATION_ID_CHARS = 64;

export const MAX_EDITOR_TAB_TEXT_CHARS = 512;

export const MAX_WORKBENCH_OPERATIONS_RETURNED = 100;

export const MAX_WORKBENCH_OPERATION_ID_CHARS = 64;

export const MAX_WORKBENCH_TEXT_CHARS = 512;

export const MAX_PERMISSIONS_RETURNED = 100;

export const MAX_PERMISSION_ID_CHARS = 64;

export const MAX_PERMISSION_TEXT_CHARS = 512;

export const MAX_MANIFEST_DECLARATIONS_RETURNED = 100;

export const MAX_MANIFEST_DECLARATION_ID_CHARS = 64;

export const MAX_MANIFEST_TEXT_CHARS = 512;

export const MAX_COMPATIBILITY_RULES_RETURNED = 100;

export const MAX_COMPATIBILITY_RULE_ID_CHARS = 64;

export const MAX_COMPATIBILITY_TEXT_CHARS = 512;

export const MAX_COMPATIBILITY_ISSUES_RETURNED =
  COMPATIBILITY_LIMIT_LIMITS.issuesReturned;

export const MAX_ACTIVATION_RULES_RETURNED = 100;

export const MAX_ACTIVATION_RULE_ID_CHARS = 64;

export const MAX_ACTIVATION_TEXT_CHARS = 512;

export const MAX_ACTIVATION_EVENTS_RETURNED =
  ACTIVATION_LIMIT_LIMITS.activationEventsReturned;

export const MAX_ISOLATION_RULES_RETURNED = ISOLATION_LIMIT_LIMITS.rulesReturned;

export const MAX_ISOLATION_RULE_ID_CHARS = ISOLATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_ISOLATION_TEXT_CHARS = 512;

export const MAX_STARTUP_RULES_RETURNED = STARTUP_LIMIT_LIMITS.rulesReturned;

export const MAX_STARTUP_RULE_ID_CHARS = STARTUP_LIMIT_LIMITS.ruleIdChars;

export const MAX_STARTUP_TEXT_CHARS = 512;

export const MAX_RESPONSE_RULES_RETURNED =
  RESPONSE_LIMIT_LIMITS.rulesReturned;

export const MAX_RESPONSE_RULE_ID_CHARS =
  RESPONSE_LIMIT_LIMITS.ruleIdChars;

export const MAX_RESPONSE_TEXT_CHARS = 512;

export const MAX_STORAGE_RULES_RETURNED =
  STORAGE_LIMIT_LIMITS.rulesReturned;

export const MAX_STORAGE_RULE_ID_CHARS =
  STORAGE_LIMIT_LIMITS.ruleIdChars;

export const MAX_STORAGE_TEXT_CHARS = 512;

export const MAX_FILE_OPERATION_RULES_RETURNED =
  FILE_OPERATION_LIMIT_LIMITS.rulesReturned;

export const MAX_FILE_OPERATION_RULE_ID_CHARS =
  FILE_OPERATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_FILE_OPERATION_TEXT_CHARS = 512;

export const MAX_SEARCH_RULES_RETURNED =
  SEARCH_REPLACE_LIMIT_LIMITS.rulesReturned;

export const MAX_SEARCH_RULE_ID_CHARS =
  SEARCH_REPLACE_LIMIT_LIMITS.ruleIdChars;

export const MAX_SEARCH_TEXT_CHARS = 512;

export const MAX_LANGUAGE_FEATURE_RULES_RETURNED =
  LANGUAGE_FEATURE_LIMIT_LIMITS.rulesReturned;

export const MAX_LANGUAGE_FEATURE_RULE_ID_CHARS =
  LANGUAGE_FEATURE_LIMIT_LIMITS.ruleIdChars;

export const MAX_LANGUAGE_FEATURE_TEXT_CHARS = 512;

export const MAX_DIAGNOSTIC_RULES_RETURNED =
  DIAGNOSTIC_LIMIT_LIMITS.rulesReturned;

export const MAX_DIAGNOSTIC_RULE_ID_CHARS =
  DIAGNOSTIC_LIMIT_LIMITS.ruleIdChars;

export const MAX_DIAGNOSTIC_TEXT_CHARS = 512;

export const MAX_TASK_EXECUTION_RULES_RETURNED =
  TASK_EXECUTION_LIMIT_LIMITS.rulesReturned;

export const MAX_TASK_EXECUTION_RULE_ID_CHARS =
  TASK_EXECUTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_TASK_EXECUTION_TEXT_CHARS = 512;

export const MAX_DEBUG_EXECUTION_RULES_RETURNED =
  DEBUG_EXECUTION_LIMIT_LIMITS.rulesReturned;

export const MAX_DEBUG_EXECUTION_RULE_ID_CHARS =
  DEBUG_EXECUTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_DEBUG_EXECUTION_TEXT_CHARS = 512;

export const MAX_TERMINAL_RULES_RETURNED =
  TERMINAL_LIMIT_LIMITS.rulesReturned;

export const MAX_TERMINAL_RULE_ID_CHARS =
  TERMINAL_LIMIT_LIMITS.ruleIdChars;

export const MAX_TERMINAL_RULE_TEXT_CHARS = 512;

export const MAX_OUTPUT_RULES_RETURNED =
  OUTPUT_LIMIT_LIMITS.rulesReturned;

export const MAX_OUTPUT_RULE_ID_CHARS =
  OUTPUT_LIMIT_LIMITS.ruleIdChars;

export const MAX_OUTPUT_RULE_TEXT_CHARS = 512;

export const MAX_NOTIFICATION_LIMIT_RULES_RETURNED =
  NOTIFICATION_LIMIT_LIMITS.rulesReturned;

export const MAX_NOTIFICATION_LIMIT_RULE_ID_CHARS =
  NOTIFICATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_NOTIFICATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_NOTIFICATION_RULES_RETURNED =
  NOTIFICATION_LIMIT_LIMITS.rulesReturned;

export const MAX_NOTIFICATION_RULE_ID_CHARS =
  NOTIFICATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_NOTIFICATION_RULE_TEXT_CHARS = 512;

export const MAX_PROGRESS_LIMIT_RULES_RETURNED =
  PROGRESS_LIMIT_LIMITS.rulesReturned;

export const MAX_PROGRESS_LIMIT_RULE_ID_CHARS =
  PROGRESS_LIMIT_LIMITS.ruleIdChars;

export const MAX_PROGRESS_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_PROGRESS_RULES_RETURNED =
  PROGRESS_LIMIT_LIMITS.rulesReturned;

export const MAX_PROGRESS_RULE_ID_CHARS =
  PROGRESS_LIMIT_LIMITS.ruleIdChars;

export const MAX_PROGRESS_RULE_TEXT_CHARS = 512;

export const MAX_QUICKPICK_LIMIT_RULES_RETURNED =
  QUICKPICK_LIMIT_LIMITS.rulesReturned;

export const MAX_QUICKPICK_LIMIT_RULE_ID_CHARS =
  QUICKPICK_LIMIT_LIMITS.ruleIdChars;

export const MAX_QUICKPICK_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_QUICKPICK_RULES_RETURNED =
  QUICKPICK_LIMIT_LIMITS.rulesReturned;

export const MAX_QUICKPICK_RULE_ID_CHARS =
  QUICKPICK_LIMIT_LIMITS.ruleIdChars;

export const MAX_QUICKPICK_RULE_TEXT_CHARS = 512;

export const MAX_INPUTBOX_LIMIT_RULES_RETURNED =
  INPUTBOX_LIMIT_LIMITS.rulesReturned;

export const MAX_INPUTBOX_LIMIT_RULE_ID_CHARS =
  INPUTBOX_LIMIT_LIMITS.ruleIdChars;

export const MAX_INPUTBOX_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_INPUTBOX_RULES_RETURNED =
  INPUTBOX_LIMIT_LIMITS.rulesReturned;

export const MAX_INPUTBOX_RULE_ID_CHARS =
  INPUTBOX_LIMIT_LIMITS.ruleIdChars;

export const MAX_INPUTBOX_RULE_TEXT_CHARS = 512;

export const MAX_STATUSBAR_LIMIT_RULES_RETURNED =
  STATUSBAR_LIMIT_LIMITS.rulesReturned;

export const MAX_STATUSBAR_LIMIT_RULE_ID_CHARS =
  STATUSBAR_LIMIT_LIMITS.ruleIdChars;

export const MAX_STATUSBAR_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_STATUSBAR_RULES_RETURNED =
  STATUSBAR_LIMIT_LIMITS.rulesReturned;

export const MAX_STATUSBAR_RULE_ID_CHARS =
  STATUSBAR_LIMIT_LIMITS.ruleIdChars;

export const MAX_STATUSBAR_RULE_TEXT_CHARS = 512;

export const MAX_TREEVIEW_LIMIT_RULES_RETURNED =
  TREEVIEW_LIMIT_LIMITS.rulesReturned;

export const MAX_TREEVIEW_LIMIT_RULE_ID_CHARS =
  TREEVIEW_LIMIT_LIMITS.ruleIdChars;

export const MAX_TREEVIEW_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_TREEVIEW_RULES_RETURNED =
  TREEVIEW_LIMIT_LIMITS.rulesReturned;

export const MAX_TREEVIEW_RULE_ID_CHARS =
  TREEVIEW_LIMIT_LIMITS.ruleIdChars;

export const MAX_TREEVIEW_RULE_TEXT_CHARS = 512;

export const MAX_WEBVIEW_LIMIT_RULES_RETURNED =
  WEBVIEW_LIMIT_LIMITS.rulesReturned;

export const MAX_WEBVIEW_LIMIT_RULE_ID_CHARS =
  WEBVIEW_LIMIT_LIMITS.ruleIdChars;

export const MAX_WEBVIEW_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_WEBVIEW_RULES_RETURNED =
  WEBVIEW_LIMIT_LIMITS.rulesReturned;

export const MAX_WEBVIEW_RULE_ID_CHARS =
  WEBVIEW_LIMIT_LIMITS.ruleIdChars;

export const MAX_WEBVIEW_RULE_TEXT_CHARS = 512;

export const MAX_CONFIGURATION_SECRETS_LIMIT_RULES_RETURNED =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.rulesReturned;

export const MAX_CONFIGURATION_SECRETS_LIMIT_RULE_ID_CHARS =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.ruleIdChars;

export const MAX_CONFIGURATION_SECRETS_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_CONFIGURATION_SECRETS_RULES_RETURNED =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.rulesReturned;

export const MAX_CONFIGURATION_SECRETS_RULE_ID_CHARS =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.ruleIdChars;

export const MAX_CONFIGURATION_SECRETS_RULE_TEXT_CHARS = 512;

export const MAX_COMMAND_RULES_RETURNED =
  COMMAND_LIMIT_LIMITS.rulesReturned;

export const MAX_COMMAND_RULE_ID_CHARS =
  COMMAND_LIMIT_LIMITS.ruleIdChars;

export const MAX_COMMAND_LIMIT_RULES_RETURNED =
  COMMAND_LIMIT_LIMITS.rulesReturned;

export const MAX_COMMAND_LIMIT_RULE_ID_CHARS =
  COMMAND_LIMIT_LIMITS.ruleIdChars;

export const MAX_COMMAND_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_COMMAND_RULE_TEXT_CHARS = 512;

export const MAX_KEYBINDING_SNIPPET_RULES_RETURNED =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.rulesReturned;

export const MAX_KEYBINDING_SNIPPET_RULE_ID_CHARS =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.ruleIdChars;

export const MAX_KEYBINDING_SNIPPET_LIMIT_RULES_RETURNED =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.rulesReturned;

export const MAX_KEYBINDING_SNIPPET_LIMIT_RULE_ID_CHARS =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.ruleIdChars;

export const MAX_KEYBINDING_SNIPPET_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_KEYBINDING_SNIPPET_RULE_TEXT_CHARS = 512;

export const MAX_THEME_ICON_RULES_RETURNED =
  THEME_ICON_LIMIT_LIMITS.rulesReturned;

export const MAX_THEME_ICON_RULE_ID_CHARS =
  THEME_ICON_LIMIT_LIMITS.ruleIdChars;

export const MAX_THEME_ICON_LIMIT_RULES_RETURNED =
  THEME_ICON_LIMIT_LIMITS.rulesReturned;

export const MAX_THEME_ICON_LIMIT_RULE_ID_CHARS =
  THEME_ICON_LIMIT_LIMITS.ruleIdChars;

export const MAX_THEME_ICON_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_THEME_ICON_RULE_TEXT_CHARS = 512;

export const MAX_EDITOR_OPERATION_RULES_RETURNED =
  EDITOR_OPERATION_LIMIT_LIMITS.rulesReturned;

export const MAX_EDITOR_OPERATION_RULE_ID_CHARS =
  EDITOR_OPERATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_EDITOR_OPERATION_RULE_TEXT_CHARS = 512;

export const MAX_TAB_WORKSPACE_LIMIT_RULES_RETURNED =
  TAB_WORKSPACE_LIMIT_LIMITS.rulesReturned;

export const MAX_TAB_WORKSPACE_LIMIT_RULE_ID_CHARS =
  TAB_WORKSPACE_LIMIT_LIMITS.ruleIdChars;

export const MAX_TAB_WORKSPACE_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_TAB_WORKSPACE_RULES_RETURNED =
  TAB_WORKSPACE_LIMIT_LIMITS.rulesReturned;

export const MAX_TAB_WORKSPACE_RULE_ID_CHARS =
  TAB_WORKSPACE_LIMIT_LIMITS.ruleIdChars;

export const MAX_TAB_WORKSPACE_RULE_TEXT_CHARS = 512;

export const MAX_WORKBENCH_OPERATION_RULES_RETURNED =
  WORKBENCH_OPERATION_LIMIT_LIMITS.rulesReturned;

export const MAX_WORKBENCH_OPERATION_RULE_ID_CHARS =
  WORKBENCH_OPERATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_WORKBENCH_OPERATION_LIMIT_RULES_RETURNED =
  WORKBENCH_OPERATION_LIMIT_LIMITS.rulesReturned;

export const MAX_WORKBENCH_OPERATION_LIMIT_RULE_ID_CHARS =
  WORKBENCH_OPERATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_WORKBENCH_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_WORKBENCH_OPERATION_RULE_TEXT_CHARS = 512;

export const MAX_PERMISSION_LIMIT_RULES_RETURNED =
  PERMISSION_LIMIT_LIMITS.rulesReturned;

export const MAX_PERMISSION_LIMIT_RULE_ID_CHARS = PERMISSION_LIMIT_LIMITS.ruleIdChars;

export const MAX_PERMISSION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_MANIFEST_LIMIT_RULES_RETURNED =
  MANIFEST_LIMIT_LIMITS.rulesReturned;

export const MAX_MANIFEST_LIMIT_RULE_ID_CHARS = MANIFEST_LIMIT_LIMITS.ruleIdChars;

export const MAX_MANIFEST_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_COMPATIBILITY_LIMIT_RULES_RETURNED =
  COMPATIBILITY_LIMIT_LIMITS.rulesReturned;

export const MAX_COMPATIBILITY_LIMIT_RULE_ID_CHARS =
  COMPATIBILITY_LIMIT_LIMITS.ruleIdChars;

export const MAX_COMPATIBILITY_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_ACTIVATION_LIMIT_RULES_RETURNED =
  ACTIVATION_LIMIT_LIMITS.rulesReturned;

export const MAX_ACTIVATION_LIMIT_RULE_ID_CHARS =
  ACTIVATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_ACTIVATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_ISOLATION_LIMIT_RULES_RETURNED =
  ISOLATION_LIMIT_LIMITS.rulesReturned;

export const MAX_ISOLATION_LIMIT_RULE_ID_CHARS =
  ISOLATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_ISOLATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_STARTUP_LIMIT_RULES_RETURNED =
  STARTUP_LIMIT_LIMITS.rulesReturned;

export const MAX_STARTUP_LIMIT_RULE_ID_CHARS =
  STARTUP_LIMIT_LIMITS.ruleIdChars;

export const MAX_STARTUP_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_RESPONSE_LIMIT_RULES_RETURNED =
  RESPONSE_LIMIT_LIMITS.rulesReturned;

export const MAX_RESPONSE_LIMIT_RULE_ID_CHARS =
  RESPONSE_LIMIT_LIMITS.ruleIdChars;

export const MAX_RESPONSE_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_STORAGE_LIMIT_RULES_RETURNED =
  STORAGE_LIMIT_LIMITS.rulesReturned;

export const MAX_STORAGE_LIMIT_RULE_ID_CHARS =
  STORAGE_LIMIT_LIMITS.ruleIdChars;

export const MAX_STORAGE_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_FILE_OPERATION_LIMIT_RULES_RETURNED =
  FILE_OPERATION_LIMIT_LIMITS.rulesReturned;

export const MAX_FILE_OPERATION_LIMIT_RULE_ID_CHARS =
  FILE_OPERATION_LIMIT_LIMITS.ruleIdChars;

export const MAX_FILE_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_SEARCH_LIMIT_RULES_RETURNED =
  SEARCH_REPLACE_LIMIT_LIMITS.rulesReturned;

export const MAX_SEARCH_LIMIT_RULE_ID_CHARS =
  SEARCH_REPLACE_LIMIT_LIMITS.ruleIdChars;

export const MAX_SEARCH_REPLACE_LIMIT_RULES_RETURNED =
  SEARCH_REPLACE_LIMIT_LIMITS.rulesReturned;

export const MAX_SEARCH_REPLACE_LIMIT_RULE_ID_CHARS =
  SEARCH_REPLACE_LIMIT_LIMITS.ruleIdChars;

export const MAX_SEARCH_REPLACE_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_SEARCH_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_LANGUAGE_FEATURE_LIMIT_RULES_RETURNED =
  LANGUAGE_FEATURE_LIMIT_LIMITS.rulesReturned;

export const MAX_LANGUAGE_FEATURE_LIMIT_RULE_ID_CHARS =
  LANGUAGE_FEATURE_LIMIT_LIMITS.ruleIdChars;

export const MAX_LANGUAGE_FEATURE_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_DIAGNOSTIC_LIMIT_RULES_RETURNED =
  DIAGNOSTIC_LIMIT_LIMITS.rulesReturned;

export const MAX_DIAGNOSTIC_LIMIT_RULE_ID_CHARS =
  DIAGNOSTIC_LIMIT_LIMITS.ruleIdChars;

export const MAX_DIAGNOSTIC_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_TASK_EXECUTION_LIMIT_RULES_RETURNED =
  TASK_EXECUTION_LIMIT_LIMITS.rulesReturned;

export const MAX_TASK_EXECUTION_LIMIT_RULE_ID_CHARS =
  TASK_EXECUTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_TASK_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_DEBUG_EXECUTION_LIMIT_RULES_RETURNED =
  DEBUG_EXECUTION_LIMIT_LIMITS.rulesReturned;

export const MAX_DEBUG_EXECUTION_LIMIT_RULE_ID_CHARS =
  DEBUG_EXECUTION_LIMIT_LIMITS.ruleIdChars;

export const MAX_DEBUG_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_TERMINAL_LIMIT_RULES_RETURNED =
  TERMINAL_LIMIT_LIMITS.rulesReturned;

export const MAX_TERMINAL_LIMIT_RULE_ID_CHARS =
  TERMINAL_LIMIT_LIMITS.ruleIdChars;

export const MAX_TERMINAL_LIMIT_RULE_TEXT_CHARS = 512;

export const MAX_OUTPUT_LIMIT_RULES_RETURNED =
  OUTPUT_LIMIT_LIMITS.rulesReturned;

export const MAX_OUTPUT_LIMIT_RULE_ID_CHARS =
  OUTPUT_LIMIT_LIMITS.ruleIdChars;

export const MAX_OUTPUT_LIMIT_RULE_TEXT_CHARS = 512;

export const WORKBENCH_OPERATION_WINDOW_MS = WORKBENCH_LIMITS.operationWindowMs;

export const APPEARANCE_LOCAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

export const HEX_COLOR_PATTERN =
  /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export const TOKEN_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export const ICON_EXTENSION_PATTERN = /^[a-z0-9][a-z0-9._+-]{0,63}$/;

// 💡 画面色・エディタ色の許可キーと外部リソース指定は共有カタログが正本。
export const THEME_COLOR_KEYS = new Set(THEME_COLOR_KEY_LIST);

export const EDITOR_COLOR_KEYS = new Set(EDITOR_COLOR_KEY_LIST);

// 💡 本体が使うキー。正規化後の形で、拡張の登録を受け付けない。
// 💡 正本は共有カタログで、meta 形も同じく予約する。
export const RESERVED_KEYBINDINGS = new Set(
  builtinKeybindingInfos().flatMap((binding) =>
    binding.key.startsWith("ctrl+")
      ? [binding.key, `meta+${binding.key.slice("ctrl+".length)}`]
      : [binding.key],
  ),
);

export const KEYBINDING_MODIFIERS: Record<string, string> = {
  ctrl: "ctrl",
  control: "ctrl",
  alt: "alt",
  option: "alt",
  shift: "shift",
  meta: "meta",
  cmd: "meta",
  command: "meta",
};

export const KEYBINDING_NAMED_KEYS = new Set([
  "tab",
  "enter",
  "escape",
  "space",
  "backspace",
  "delete",
  "insert",
  "home",
  "end",
  "pageup",
  "pagedown",
  "up",
  "down",
  "left",
  "right",
  ",",
  ".",
  "/",
  ";",
  "'",
  "[",
  "]",
  "-",
  "=",
  "`",
  "\\",
]);

export const running = new Map<string, RunningExtension>();

// 💡 要求 ID の採番状態。分割先からも同じカウンタを進めるため共有ホルダーに置く。
export const extensionRequestIdState = {
  nextQuickPickRequestId: 1,
  nextInputBoxRequestId: 1,
  nextProgressId: 1,
  nextNotificationId: 1,
  nextEditorRequestId: 1,
};

export const lastErrors = new Map<string, string>();

/** 💡 拡張の同一性キー。同じ ID でもスコープが違えば別物として扱う。 */
export function extensionKey(
  scope: "user" | "workspace",
  id: string,
): string {
  return `${scope}:${id}`;
}

export async function readEnabledFile(
  filePath: string,
): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = parseJsonFileText(
      await readFile(filePath, "utf8"),
    );
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed) &&
      Array.isArray((parsed as { enabled?: unknown }).enabled)
    ) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // 💡 ファイルが無い・壊れている場合は呼び出し側で代替を試す。
  }
  return null;
}

/**
 * 💡 有効化済み拡張 ID の保存ファイルを読む。本体が壊れていれば
 * 💡 バックアップ（.bak）から復旧し、それも駄目なら空として扱う。
 */
export async function loadEnabledExtensions(
  filePath: string,
): Promise<Set<string>> {
  const parsed =
    (await readEnabledFile(filePath)) ??
    (await readEnabledFile(`${filePath}.bak`));
  if (parsed === null) return new Set();
  return new Set(
    (parsed.enabled as unknown[])
      .filter((entry): entry is string => typeof entry === "string")
      .slice(0, MAX_ENABLED_IDS),
  );
}

// 💡 同じ保存ファイルへの書き込みを直列化し、並行更新の消失を防ぐ。
export const enabledWriteQueues = new Map<string, Promise<unknown>>();

/**
 * 💡 有効化済み拡張 ID を保存する。一時ファイル＋rename で原子的に
 * 💡 書き、直前の内容を .bak に残す。未知フィールドは保持する。
 */
export function saveEnabledExtensions(
  filePath: string,
  enabled: ReadonlySet<string>,
): Promise<void> {
  const previous = enabledWriteQueues.get(filePath) ?? Promise.resolve();
  const run = previous.then(async () => {
    await mkdir(path.dirname(filePath), { recursive: true });
    const existing = (await readEnabledFile(filePath)) ?? {};
    const next = { ...existing, enabled: [...enabled].sort() };
    const tempPath = `${filePath}.touwa-tmp-${process.pid}-${randomUUID()}`;
    await writeFile(tempPath, JSON.stringify(next, null, 2) + "\n", "utf8");
    try {
      await copyFile(filePath, `${filePath}.bak`);
    } catch {
      // 💡 初回保存など、退避する既存ファイルが無い場合はそのまま進む。
    }
    await rename(tempPath, filePath);
  });
  enabledWriteQueues.set(
    filePath,
    run.catch(() => undefined),
  );
  return run;
}

/**
 * 💡 拡張を起動してよいかを判定し、駄目な理由を日本語で返す。
 * 💡 起動可なら null。既定は無効で、ここを通っても有効化が前提。
 */
export function extensionStartBlocker(info: ExtensionInfo): string | null {
  if (!info.compatible) {
    return (
      info.compatibilityIssues[0] ??
      "互換でない拡張は実行できません。"
    );
  }
  if (info.unknownCapabilities.length > 0) {
    return `未知の権限（${info.unknownCapabilities.join(", ")}）を宣言する拡張は実行できません。`;
  }
  if (info.main === null || info.main.trim() === "") {
    return "マニフェストに main（入口ファイル）が宣言されていません。";
  }
  if (!/\.(js|cjs)$/i.test(info.main)) {
    return "拡張の入口は .js / .cjs ファイルで指定してください。";
  }
  return null;
}

/** 💡 入口ファイルを拡張フォルダーの内側へ解決し、外なら拒否する。 */
export async function resolveExtensionEntry(
  extensionDir: string,
  main: string,
): Promise<string> {
  const dirReal = await realpath(extensionDir);
  const entryReal = await realpath(path.join(dirReal, main));
  if (
    entryReal !== dirReal &&
    !entryReal.startsWith(dirReal + path.sep)
  ) {
    throw new Error("拡張の入口が拡張フォルダーの外を指しています。");
  }
  return entryReal;
}

export function hostScriptPath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  // 💡 ビルド後は main と同じフォルダー、ソース実行時は1階層上の
  // 💡 extensions/ に extension-host がある（分割で深くなった分）。
  const candidates = [
    path.join(here, "extension-host.js"),
    path.join(here, "..", "extension-host.js"),
    path.join(here, "extension-host.ts"),
    path.join(here, "..", "extension-host.ts"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return candidates[2];
}

export function pushLog(entry: RunningExtension, text: string): void {
  entry.logs.push(text.slice(0, MAX_LOG_CHARS));
  if (entry.logs.length > MAX_LOGS) entry.logs.shift();
}

export function requireCapability(
  entry: RunningExtension,
  capability: string,
): void {
  if (!entry.info.capabilities.includes(capability)) {
    throw new Error(
      `権限 ${capability} が宣言されていないため実行できません。`,
    );
  }
}

/** 💡 保管が注入されていない環境では設定・秘密情報を使えない。 */
export function requireStorage(entry: RunningExtension): ExtensionStorage {
  if (entry.storage === null) {
    throw new Error("この環境では拡張の設定・秘密情報保管を利用できません。");
  }
  return entry.storage;
}

export function requireServices(
  entry: RunningExtension,
): ExtensionHostServices {
  if (entry.services === null) {
    throw new Error(
      "この環境ではターミナル／デバッグAPIを利用できません。",
    );
  }
  return entry.services;
}

/** 💡 自分が作成したターミナルだけを操作できるようにする。 */
export function requireOwnedTerminal(
  entry: RunningExtension,
  id: unknown,
): ExtensionTerminalInfo {
  const terminal =
    typeof id === "string" ? entry.terminals.get(id) : undefined;
  if (terminal === undefined) {
    throw new Error("この拡張が作成したターミナルではありません。");
  }
  return terminal;
}

/** 💡 自分が作成したステータスバー項目だけを操作できるようにする。 */
export function requireOwnedStatusBarItem(
  entry: RunningExtension,
  id: unknown,
): ExtensionStatusBarItem {
  const item =
    typeof id === "string" ? entry.statusBarItems.get(id) : undefined;
  if (item === undefined) {
    throw new Error("この拡張が作成したステータスバー項目ではありません。");
  }
  return item;
}

/** 💡 ステータスバー表示文字列から制御文字を除き、上限で切る。 */
export function sanitizeStatusBarText(value: unknown, maxChars: number): string {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .slice(0, maxChars);
}

/**
 * 💡 クリックで実行できるのは、マニフェスト宣言済みで `commands`
 * 💡 権限も宣言したコマンドだけ。それ以外は拒否する（fail-closed）。
 */
export function asDeclaredCommand(
  entry: RunningExtension,
  value: unknown,
  label: string,
): string {
  if (
    typeof value !== "string" ||
    value === "" ||
    value.length > MAX_COMMAND_CHARS ||
    !entry.info.capabilities.includes("commands") ||
    !entry.info.commands.some((declared) => declared.command === value)
  ) {
    throw new Error(
      `${label}のコマンドは、マニフェストに宣言済みのコマンドだけを指定できます。`,
    );
  }
  return value;
}

export function asStatusBarCommand(
  entry: RunningExtension,
  value: unknown,
): string | null {
  if (value === undefined || value === null || value === "") return null;
  return asDeclaredCommand(entry, value, "ステータスバー項目");
}

/** 💡 通知ボタンを検証する。コマンドは宣言済みのものだけ受け付ける。 */
export function asNotificationActions(
  entry: RunningExtension,
  value: unknown,
): ExtensionNotificationAction[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_NOTIFICATION_ACTIONS) {
    throw new Error(
      `通知のボタンは最大 ${MAX_NOTIFICATION_ACTIONS} 個までです。`,
    );
  }
  return value.map((action) => {
    if (typeof action !== "object" || action === null) {
      throw new Error("通知のボタンには title と command が必要です。");
    }
    const record = action as Record<string, unknown>;
    const title = sanitizeStatusBarText(
      record.title,
      MAX_NOTIFICATION_ACTION_TITLE_CHARS,
    ).trim();
    if (title === "") {
      throw new Error("通知のボタンには title と command が必要です。");
    }
    return {
      title,
      command: asDeclaredCommand(entry, record.command, "通知のボタン"),
    };
  });
}

/** 💡 ボタン付き通知を閉じ、待っている拡張へ結果を返す。 */
export function settleNotification(
  entry: RunningExtension,
  notificationId: number,
  result: unknown,
): boolean {
  const pending = entry.pendingNotifications.get(notificationId);
  if (pending === undefined) return false;
  entry.pendingNotifications.delete(notificationId);
  clearTimeout(pending.timer);
  pending.resolve(result);
  return true;
}

/** 💡 自分が作成した出力チャンネルだけを操作できるようにする。 */
export function requireOwnedOutputChannel(
  entry: RunningExtension,
  id: unknown,
): ExtensionOutputChannel {
  const channel =
    typeof id === "string" ? entry.outputChannels.get(id) : undefined;
  if (channel === undefined) {
    throw new Error("この拡張が作成した出力チャンネルではありません。");
  }
  return channel;
}

/** 💡 出力チャンネルの現在形を所有ウィンドウへ知らせる。 */
export function notifyOutputChange(entry: RunningExtension): void {
  try {
    entry.onOutputChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      channels: [...entry.outputChannels.values()].map((channel) => ({
        ...channel,
      })),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 出力本文から制御文字（改行・タブ以外）を除く。 */
export function sanitizeOutputText(value: unknown): string {
  return String(value ?? "").replace(
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,
    " ",
  );
}

/** 💡 出力本文を上限内に収める。超過分は古い行から落とす。 */
export function trimOutputText(text: string): string {
  if (text.length <= MAX_OUTPUT_TEXT_CHARS) return text;
  const cut = text.slice(text.length - MAX_OUTPUT_TEXT_CHARS);
  const newline = cut.indexOf("\n");
  return newline === -1 ? cut : cut.slice(newline + 1);
}

/** 💡 自分が作成したツリービューだけを操作できるようにする。 */
export function requireOwnedTreeView(
  entry: RunningExtension,
  id: unknown,
): StoredExtensionTreeView {
  const view = typeof id === "string" ? entry.treeViews.get(id) : undefined;
  if (view === undefined) {
    throw new Error("この拡張が作成したツリービューではありません。");
  }
  return view;
}

/** 💡 commandArgs を落とした表示用ツリー項目へ変換する。 */
export function publicTreeItem(item: StoredExtensionTreeItem): ExtensionTreeItem {
  return {
    id: item.id,
    label: item.label,
    description: item.description,
    tooltip: item.tooltip,
    expanded: item.expanded,
    command: item.command,
    children: item.children.map(publicTreeItem),
  };
}

export function publicTreeView(view: StoredExtensionTreeView): ExtensionTreeView {
  return {
    id: view.id,
    title: view.title,
    visible: view.visible,
    items: view.items.map(publicTreeItem),
  };
}

/** 💡 ツリービューの現在形を所有ウィンドウへ知らせる。 */
export function notifyTreeViewChange(entry: RunningExtension): void {
  try {
    entry.onTreeViewChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      views: [...entry.treeViews.values()].map(publicTreeView),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/**
 * 💡 ツリー項目を再帰的に検証する。項目数・深さ・文字数に上限を設け、
 * 💡 クリックで実行できるのは宣言済みコマンドだけにする。
 */
export function asTreeItems(
  entry: RunningExtension,
  value: unknown,
): StoredExtensionTreeItem[] {
  if (!Array.isArray(value)) {
    throw new Error("ツリービューの項目は配列で指定してください。");
  }
  let count = 0;
  let nextId = 1;
  const convert = (
    items: unknown[],
    depth: number,
  ): StoredExtensionTreeItem[] => {
    if (depth > MAX_TREE_DEPTH) {
      throw new Error(
        `ツリービューの深さは最大 ${MAX_TREE_DEPTH} 段までです。`,
      );
    }
    return items.map((item) => {
      count += 1;
      if (count > MAX_TREE_ITEMS) {
        throw new Error(
          `ツリービューの項目は最大 ${MAX_TREE_ITEMS} 件までです。`,
        );
      }
      if (typeof item !== "object" || item === null) {
        throw new Error("ツリービューの項目には label が必要です。");
      }
      const record = item as Record<string, unknown>;
      if (typeof record.label !== "string") {
        throw new Error("ツリービューの項目には label が必要です。");
      }
      const label = sanitizeStatusBarText(
        record.label,
        MAX_TREE_LABEL_CHARS,
      ).trim();
      if (label === "") {
        throw new Error("ツリービューの項目には label が必要です。");
      }
      if (
        record.expanded !== undefined &&
        typeof record.expanded !== "boolean"
      ) {
        throw new Error("ツリービュー項目の expanded が不正です。");
      }
      const command =
        record.command === undefined ||
        record.command === null ||
        record.command === ""
          ? null
          : asDeclaredCommand(entry, record.command, "ツリービュー項目");
      const rawArgs = record.commandArgs ?? [];
      if (
        !Array.isArray(rawArgs) ||
        rawArgs.length > MAX_TREE_COMMAND_ARGS ||
        rawArgs.some(
          (arg) =>
            arg !== null &&
            typeof arg !== "boolean" &&
            typeof arg !== "number" &&
            typeof arg !== "string",
        ) ||
        rawArgs.some(
          (arg) =>
            (typeof arg === "string" &&
              arg.length > MAX_TREE_COMMAND_ARG_CHARS) ||
            (typeof arg === "number" && !Number.isFinite(arg)),
        )
      ) {
        throw new Error("ツリービュー項目の commandArgs が不正です。");
      }
      const children = record.children ?? [];
      if (!Array.isArray(children)) {
        throw new Error("ツリービュー項目の children が不正です。");
      }
      const id = `item-${nextId}`;
      nextId += 1;
      return {
        id,
        label,
        description: sanitizeStatusBarText(
          record.description,
          MAX_TREE_DESCRIPTION_CHARS,
        ),
        tooltip: sanitizeStatusBarText(
          record.tooltip,
          MAX_TREE_TOOLTIP_CHARS,
        ),
        expanded: record.expanded === true,
        command,
        commandArgs: rawArgs as (string | number | boolean | null)[],
        children: convert(children, depth + 1),
      };
    });
  };
  return convert(value, 1);
}

/** 💡 項目IDでツリー項目を探す。 */
export function findTreeItem(
  items: StoredExtensionTreeItem[],
  itemId: string,
): StoredExtensionTreeItem | null {
  for (const item of items) {
    if (item.id === itemId) return item;
    const found = findTreeItem(item.children, itemId);
    if (found !== null) return found;
  }
  return null;
}

/** 💡 自分が作成した Webview パネルだけを操作できるようにする。 */
export function requireOwnedWebviewPanel(
  entry: RunningExtension,
  id: unknown,
): ExtensionWebviewPanel {
  const panel =
    typeof id === "string" ? entry.webviewPanels.get(id) : undefined;
  if (panel === undefined) {
    throw new Error("この拡張が作成した Webview パネルではありません。");
  }
  return panel;
}

/** 💡 Webview パネルの現在形を所有ウィンドウへ知らせる。 */
export function notifyWebviewChange(entry: RunningExtension): void {
  try {
    entry.onWebviewChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      panels: [...entry.webviewPanels.values()].map((panel) => ({
        ...panel,
      })),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

// 💡 Webview へ組み込む CSP。外部リソース・接続・フォーム送信・
// 💡 フレーム埋め込みをすべて遮断し、インラインのスクリプトと
// 💡 スタイル、data: の画像・フォントだけを許可する。
export const WEBVIEW_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; " +
  "style-src 'unsafe-inline'; img-src data:; font-src data:; " +
  "media-src data:; connect-src 'none'; form-action 'none'; " +
  "base-uri 'none'; frame-src 'none'; object-src 'none'";

// 💡 Webview 内へ組み込むブリッジ。親ウィンドウとのメッセージ交換は
// 💡 印つきの形だけを通し、リンク遷移とフォーム送信は止める。
// 💡 Node アクセスや親 DOM への経路は一切渡さない。
export const WEBVIEW_BRIDGE = `<script>
"use strict";
(() => {
  const listeners = new Set();
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    const data = event.data;
    if (!data || data.__touwaWebview !== true) return;
    for (const listener of [...listeners]) {
      try { listener(data.message); } catch {}
    }
  });
  document.addEventListener("click", (event) => {
    const anchor = event.target && event.target.closest
      ? event.target.closest("a") : null;
    if (anchor) event.preventDefault();
  }, true);
  document.addEventListener("submit", (event) => {
    event.preventDefault();
  }, true);
  Object.defineProperty(window, "touwaWebview", {
    value: Object.freeze({
      postMessage: (message) => {
        window.parent.postMessage(
          { __touwaWebview: true, message }, "*");
      },
      onMessage: (listener) => {
        if (typeof listener !== "function") {
          throw new Error("onMessage の受け手は関数で指定してください。");
        }
        listeners.add(listener);
        return Object.freeze({
          dispose: () => { listeners.delete(listener); },
        });
      },
    }),
  });
})();
</script>`;

export function escapeWebviewTitle(title: string): string {
  return title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 💡 拡張が渡した本文断片を、CSP とブリッジつきの文書へ組み立てる。
 * 💡 HTML の上限はここで検証し、超えたら拒否する（fail-closed）。
 */
export function asWebviewDocument(title: string, value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Webview パネルの html は文字列で指定してください。");
  }
  if (value.length > MAX_WEBVIEW_HTML_CHARS) {
    throw new Error(
      `Webview パネルの html は最大 ${MAX_WEBVIEW_HTML_CHARS} 文字までです。`,
    );
  }
  return (
    "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
    `<meta http-equiv="Content-Security-Policy" content="${WEBVIEW_CSP}">` +
    '<meta name="referrer" content="no-referrer">' +
    `<title>${escapeWebviewTitle(title)}</title></head><body>` +
    value +
    WEBVIEW_BRIDGE +
    "</body></html>"
  );
}

/**
 * 💡 Webview とのメッセージを検証する。通すのは単純な JSON 値だけで、
 * 💡 深さ・キー数・全体の大きさに上限を設ける。検証済みの複製を返す。
 */
export function asWebviewMessage(value: unknown): unknown {
  let keys = 0;
  const convert = (input: unknown, depth: number): unknown => {
    if (depth > MAX_WEBVIEW_MESSAGE_DEPTH) {
      throw new Error("Webview のメッセージが深すぎます。");
    }
    if (
      input === null ||
      typeof input === "boolean" ||
      typeof input === "string"
    ) {
      return input;
    }
    if (typeof input === "number") {
      if (!Number.isFinite(input)) {
        throw new Error("Webview のメッセージが不正です。");
      }
      return input;
    }
    if (Array.isArray(input)) {
      return input.map((item) => convert(item, depth + 1));
    }
    if (typeof input === "object") {
      const record = input as Record<string, unknown>;
      const result: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(record)) {
        keys += 1;
        if (keys > MAX_WEBVIEW_MESSAGE_KEYS || key.length > MAX_WEBVIEW_MESSAGE_KEY_CHARS) {
          throw new Error("Webview のメッセージが大きすぎます。");
        }
        // 💡 プロトタイプ汚染につながるキーは通さない。
        if (
          key === "__proto__" ||
          key === "constructor" ||
          key === "prototype"
        ) {
          throw new Error("Webview のメッセージが不正です。");
        }
        result[key] = convert(item, depth + 1);
      }
      return result;
    }
    throw new Error(
      "Webview のメッセージは単純な JSON 値だけを指定できます。",
    );
  };
  const converted = convert(value, 0);
  if (JSON.stringify(converted).length > MAX_WEBVIEW_MESSAGE_CHARS) {
    throw new Error("Webview のメッセージが大きすぎます。");
  }
  return converted;
}

/** 💡 Webview からのメッセージ頻度をパネルごとに制限する。 */
export function checkWebviewMessageRate(
  entry: RunningExtension,
  panelId: string,
): boolean {
  const now = Date.now();
  const times = (entry.webviewMessageTimes.get(panelId) ?? []).filter(
    (time) => now - time < WEBVIEW_MESSAGE_WINDOW_MS,
  );
  if (times.length >= MAX_WEBVIEW_MESSAGES_PER_WINDOW) {
    entry.webviewMessageTimes.set(panelId, times);
    return false;
  }
  times.push(now);
  entry.webviewMessageTimes.set(panelId, times);
  return true;
}

/**
 * 💡 ワークスペース内の相対パスに対する glob を検証し、正規表現へ変換する。
 * 💡 使えるのは `*`（区切りを跨がない）、`**`（跨ぐ）、`?` だけで、
 * 💡 絶対パス・`..`・波括弧展開などは受け付けない（fail-closed）。
 */
export function asGlobMatcher(value: unknown): { pattern: string; matcher: RegExp } {
  const pattern =
    value === undefined || value === null || value === ""
      ? "**/*"
      : value;
  if (
    typeof pattern !== "string" ||
    pattern.length > MAX_GLOB_PATTERN_CHARS ||
    pattern.includes("\\") ||
    pattern.includes("\0") ||
    /[\u0000-\u001f\u007f{}[\]]/.test(pattern) ||
    path.isAbsolute(pattern) ||
    /^[a-zA-Z]:/.test(pattern)
  ) {
    throw new Error("ファイル監視・検索のパターンが不正です。");
  }
  const segments = pattern.split("/");
  if (
    segments.some(
      (segment) => segment === "" || segment === "." || segment === "..",
    )
  ) {
    throw new Error(
      "ファイル監視・検索のパターンはワークスペース内の相対パターンで指定してください。",
    );
  }
  let source = "^";
  segments.forEach((segment, index) => {
    if (segment === "**") {
      if (index > 0 && segments[index - 1] !== "**") source += "/";
      source += index === segments.length - 1 ? "(?:[^/]+/)*[^/]+" : "(?:[^/]+/)*";
      return;
    }
    if (index > 0 && segments[index - 1] !== "**") source += "/";
    for (const char of segment) {
      if (char === "*") source += "[^/]*";
      else if (char === "?") source += "[^/]";
      else source += char.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  });
  source += "$";
  return { pattern, matcher: new RegExp(source) };
}

/** 💡 自分が作成したファイル監視だけを操作できるようにする。 */
export function requireOwnedFileWatcher(
  entry: RunningExtension,
  id: unknown,
): StoredExtensionFileWatcher {
  const watcher =
    typeof id === "string" ? entry.fileWatchers.get(id) : undefined;
  if (watcher === undefined) {
    throw new Error("この拡張が作成したファイル監視ではありません。");
  }
  return watcher;
}

/** 💡 検索・監視の結果上限を検証する。 */
export function asMaxResults(value: unknown): number {
  if (value === undefined || value === null) return DEFAULT_SEARCH_RESULTS;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_SEARCH_RESULTS
  ) {
    throw new Error(
      `検索結果の上限は1〜${MAX_SEARCH_RESULTS}件で指定してください。`,
    );
  }
  return value;
}

/** 💡 自分が作成した診断コレクションだけを操作できるようにする。 */
export function requireOwnedDiagnosticCollection(
  entry: RunningExtension,
  id: unknown,
): ExtensionDiagnosticCollection {
  const collection =
    typeof id === "string" ? entry.diagnosticCollections.get(id) : undefined;
  if (collection === undefined) {
    throw new Error("この拡張が作成した診断コレクションではありません。");
  }
  return collection;
}

/** 💡 診断コレクションの現在形を所有ウィンドウへ知らせる。 */
export function notifyDiagnosticsChange(entry: RunningExtension): void {
  try {
    entry.onDiagnosticsChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      collections: [...entry.diagnosticCollections.values()].map(
        (collection) => ({
          ...collection,
          diagnostics: collection.diagnostics.map((item) => ({ ...item })),
        }),
      ),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/**
 * 💡 ワークスペース内の相対パスを検証し、正規化して返す。絶対パス・
 * 💡 ワークスペース外・実在するシンボリックリンク経由の外向きは拒否する。
 */
export async function asWorkspaceRelativePath(
  entry: RunningExtension,
  value: unknown,
  label: string,
): Promise<string> {
  const root = requireWorkspaceRoot(entry);
  if (
    typeof value !== "string" ||
    value === "" ||
    value.length > MAX_PATH_CHARS ||
    value.includes("\0") ||
    path.isAbsolute(value) ||
    /^[a-zA-Z]:[\\/]/.test(value)
  ) {
    throw new Error(`${label}のパスはワークスペース内の相対パスで指定してください。`);
  }
  const normalized = value.split("\\").join("/");
  const segments = normalized.split("/");
  if (
    segments.some(
      (segment) => segment === "" || segment === "." || segment === "..",
    )
  ) {
    throw new Error(`${label}のパスはワークスペース内の相対パスで指定してください。`);
  }
  let candidate: string;
  try {
    candidate = assertWorkspacePath(root, normalized);
  } catch {
    throw new Error(`${label}のパスがワークスペースの外を指しています。`);
  }
  // 💡 実在する場合は実パスでも境界内かを確認する（リンク経由の脱出防止）。
  try {
    const [realRoot, realCandidate] = await Promise.all([
      realpath(path.resolve(root)),
      realpath(candidate),
    ]);
    if (
      realCandidate !== realRoot &&
      !realCandidate.startsWith(realRoot + path.sep)
    ) {
      throw new Error(`${label}のパスがワークスペースの外を指しています。`);
    }
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("ワークスペースの外")
    ) {
      throw error;
    }
    // 💡 まだ存在しないファイルへの指定は字句検証だけで通す。
  }
  return normalized;
}

/** 💡 診断対象の相対パスを検証する。 */
export async function asDiagnosticRelativePath(
  entry: RunningExtension,
  value: unknown,
): Promise<string> {
  return asWorkspaceRelativePath(entry, value, "診断情報");
}

export function asDiagnosticPosition(value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DIAGNOSTIC_POSITION
  ) {
    throw new Error(`診断情報の ${label} が不正です。`);
  }
  return value;
}

/** 💡 診断情報の配列を検証する。件数・文字数・重要度に上限を設ける。 */
export function asDiagnostics(
  collection: ExtensionDiagnosticCollection,
  relativePath: string,
  value: unknown,
): ExtensionDiagnostic[] {
  if (!Array.isArray(value) || value.length > MAX_DIAGNOSTICS_PER_COLLECTION) {
    throw new Error(
      `診断情報は最大 ${MAX_DIAGNOSTICS_PER_COLLECTION} 件までです。`,
    );
  }
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("診断情報には message が必要です。");
    }
    const record = item as Record<string, unknown>;
    if (typeof record.message !== "string" || record.message.trim() === "") {
      throw new Error("診断情報には message が必要です。");
    }
    if (record.message.length > MAX_DIAGNOSTIC_MESSAGE_CHARS) {
      throw new Error("診断情報の message が長すぎます。");
    }
    const severity = record.severity ?? "error";
    if (
      severity !== "error" &&
      severity !== "warning" &&
      severity !== "information" &&
      severity !== "hint"
    ) {
      throw new Error("診断情報の severity が不正です。");
    }
    const line = asDiagnosticPosition(record.line ?? 1, "line");
    const column = asDiagnosticPosition(record.column ?? 1, "column");
    const endLine =
      record.endLine === undefined
        ? line
        : asDiagnosticPosition(record.endLine, "endLine");
    const endColumn =
      record.endColumn === undefined
        ? column
        : asDiagnosticPosition(record.endColumn, "endColumn");
    if (endLine < line || (endLine === line && endColumn < column)) {
      throw new Error("診断情報の範囲が不正です。");
    }
    const source =
      record.source === undefined
        ? collection.name
        : sanitizeStatusBarText(record.source, MAX_DIAGNOSTIC_SOURCE_CHARS);
    const code =
      record.code === undefined
        ? ""
        : sanitizeStatusBarText(record.code, MAX_DIAGNOSTIC_CODE_CHARS);
    if (
      (record.source !== undefined && typeof record.source !== "string") ||
      (record.code !== undefined && typeof record.code !== "string")
    ) {
      throw new Error("診断情報の source / code が不正です。");
    }
    return {
      relativePath,
      line,
      column,
      endLine,
      endColumn,
      severity,
      message: sanitizeOutputText(record.message).trim(),
      source,
      code,
    };
  });
}

/** 💡 自分が登録した言語機能プロバイダーだけを操作できるようにする。 */
export function requireOwnedLanguageProvider(
  entry: RunningExtension,
  id: unknown,
): ExtensionLanguageProvider {
  const provider =
    typeof id === "string" ? entry.languageProviders.get(id) : undefined;
  if (provider === undefined) {
    throw new Error("この拡張が登録した言語機能プロバイダーではありません。");
  }
  return provider;
}

/** 💡 言語機能プロバイダーの現在形を所有ウィンドウへ知らせる。 */
export function notifyLanguageProvidersChange(entry: RunningExtension): void {
  try {
    entry.onLanguageProvidersChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      providers: [...entry.languageProviders.values()].map((provider) => ({
        ...provider,
        languages: [...provider.languages],
        triggerCharacters: [...provider.triggerCharacters],
      })),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 言語機能の種類だけを受け付ける（fail-closed）。 */
export function asLanguageProviderKind(
  value: unknown,
): ExtensionLanguageProviderKind {
  if (value !== "completion" && value !== "hover" && value !== "definition") {
    throw new Error("言語機能の種類が不正です。");
  }
  return value;
}

/** 💡 対象言語IDの一覧を検証する。`*` は全言語を表す。 */
export function asLanguageIds(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_LANGUAGE_IDS_PER_PROVIDER
  ) {
    throw new Error(
      `言語機能の対象言語は1〜${MAX_LANGUAGE_IDS_PER_PROVIDER}件で指定してください。`,
    );
  }
  const languages: string[] = [];
  for (const language of value) {
    if (
      typeof language !== "string" ||
      (language !== "*" && !LANGUAGE_ID_PATTERN.test(language))
    ) {
      throw new Error("言語機能の対象言語が不正です。");
    }
    if (!languages.includes(language)) languages.push(language);
  }
  return languages;
}

/** 💡 補完のトリガー文字を検証する。制御文字は受け付けない。 */
export function asTriggerCharacters(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_TRIGGER_CHARACTERS) {
    throw new Error(
      `補完のトリガー文字は最大 ${MAX_TRIGGER_CHARACTERS} 件までです。`,
    );
  }
  const triggers: string[] = [];
  for (const trigger of value) {
    if (
      typeof trigger !== "string" ||
      trigger.length === 0 ||
      trigger.length > LANGUAGE_FEATURE_LIMITS.triggerCharacterChars ||
      /[\u0000-\u001f\u007f]/.test(trigger)
    ) {
      throw new Error("補完のトリガー文字が不正です。");
    }
    if (!triggers.includes(trigger)) triggers.push(trigger);
  }
  return triggers;
}

// 💡 補完候補の種類。名前でも LSP の数値（1〜25）でも受け付け、
// 💡 所有ウィンドウへは名前で渡す。未知の種類は text に落とす。
export const COMPLETION_KIND_NAMES = [
  "text",
  "method",
  "function",
  "constructor",
  "field",
  "variable",
  "class",
  "interface",
  "module",
  "property",
  "unit",
  "value",
  "enum",
  "keyword",
  "snippet",
  "color",
  "file",
  "reference",
  "folder",
  "enumMember",
  "constant",
  "struct",
  "event",
  "operator",
  "typeParameter",
] as const;

export function asCompletionKind(value: unknown): string {
  if (typeof value === "number" && Number.isInteger(value)) {
    return COMPLETION_KIND_NAMES[value - 1] ?? "text";
  }
  if (
    typeof value === "string" &&
    (COMPLETION_KIND_NAMES as readonly string[]).includes(value)
  ) {
    return value;
  }
  return "text";
}

/** 💡 補完候補の配列を検証する。件数と表示文字列に上限を設ける。 */
export function asCompletionItems(value: unknown): ExtensionCompletionItem[] {
  const items =
    Array.isArray(value)
      ? value
      : typeof value === "object" &&
          value !== null &&
          Array.isArray((value as { items?: unknown }).items)
        ? ((value as { items: unknown[] }).items as unknown[])
        : null;
  if (items === null || items.length > MAX_COMPLETION_ITEMS_PER_PROVIDER) {
    throw new Error(
      `補完候補は最大 ${MAX_COMPLETION_ITEMS_PER_PROVIDER} 件までです。`,
    );
  }
  return items.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("補完候補には label が必要です。");
    }
    const record = item as Record<string, unknown>;
    if (typeof record.label !== "string") {
      throw new Error("補完候補には label が必要です。");
    }
    const label = sanitizeStatusBarText(
      record.label,
      MAX_COMPLETION_LABEL_CHARS,
    ).trim();
    if (label === "") {
      throw new Error("補完候補には label が必要です。");
    }
    for (const field of [
      "detail",
      "documentation",
      "insertText",
      "filterText",
      "sortText",
    ]) {
      if (record[field] !== undefined && typeof record[field] !== "string") {
        throw new Error(`補完候補の ${field} が不正です。`);
      }
    }
    return {
      label,
      kind: asCompletionKind(record.kind),
      detail: sanitizeStatusBarText(
        record.detail,
        MAX_COMPLETION_DETAIL_CHARS,
      ),
      documentation: sanitizeOutputText(record.documentation ?? "").slice(
        0,
        MAX_COMPLETION_DOCUMENTATION_CHARS,
      ),
      insertText:
        record.insertText === undefined
          ? label
          : sanitizeOutputText(record.insertText).slice(
              0,
              MAX_COMPLETION_INSERT_CHARS,
            ),
      filterText: sanitizeStatusBarText(
        record.filterText ?? label,
        MAX_COMPLETION_LABEL_CHARS,
      ),
      sortText: sanitizeStatusBarText(
        record.sortText ?? label,
        MAX_COMPLETION_LABEL_CHARS,
      ),
    };
  });
}

/** 💡 ホバーの範囲を検証する。範囲が無ければ null。 */
export function asLanguageRange(
  value: unknown,
): ExtensionHover["range"] {
  if (value === undefined || value === null) return null;
  if (typeof value !== "object") {
    throw new Error("言語機能の範囲が不正です。");
  }
  const record = value as Record<string, unknown>;
  if (
    (record.startLine ?? record.line) === undefined ||
    (record.startColumn ?? record.column) === undefined
  ) {
    throw new Error("言語機能の範囲には line と column が必要です。");
  }
  const startLine = asDiagnosticPosition(record.startLine ?? record.line, "line");
  const startColumn = asDiagnosticPosition(
    record.startColumn ?? record.column,
    "column",
  );
  const endLine =
    record.endLine === undefined
      ? startLine
      : asDiagnosticPosition(record.endLine, "endLine");
  const endColumn =
    record.endColumn === undefined
      ? startColumn
      : asDiagnosticPosition(record.endColumn, "endColumn");
  if (endLine < startLine || (endLine === startLine && endColumn < startColumn)) {
    throw new Error("言語機能の範囲が不正です。");
  }
  return { startLine, startColumn, endLine, endColumn };
}

/** 💡 ホバーの戻り値を検証する。文字列・配列・オブジェクトを受け付ける。 */
export function asHover(value: unknown): ExtensionHover | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const contents = sanitizeOutputText(value)
      .slice(0, MAX_HOVER_CONTENTS_CHARS)
      .trim();
    return contents === "" ? null : { contents, range: null };
  }
  if (typeof value !== "object") {
    throw new Error("ホバーの戻り値が不正です。");
  }
  const record = value as Record<string, unknown>;
  const raw = record.contents;
  const parts =
    typeof raw === "string"
      ? [raw]
      : Array.isArray(raw) &&
          raw.every((part) => typeof part === "string")
        ? (raw as string[])
        : null;
  if (parts === null) {
    throw new Error("ホバーの contents が不正です。");
  }
  const contents = sanitizeOutputText(parts.join("\n\n"))
    .slice(0, MAX_HOVER_CONTENTS_CHARS)
    .trim();
  if (contents === "") return null;
  return { contents, range: asLanguageRange(record.range) };
}

/**
 * 💡 定義位置の配列を検証する。ワークスペース外のパスは
 * 💡 1件でも含まれていれば全体を拒否する（fail-closed）。
 */
export async function asDefinitionLocations(
  entry: RunningExtension,
  value: unknown,
): Promise<ExtensionDefinitionLocation[]> {
  if (value === null || value === undefined) return [];
  const items = Array.isArray(value) ? value : [value];
  if (items.length > MAX_DEFINITIONS_PER_PROVIDER) {
    throw new Error(
      `定義位置は最大 ${MAX_DEFINITIONS_PER_PROVIDER} 件までです。`,
    );
  }
  const locations: ExtensionDefinitionLocation[] = [];
  for (const item of items) {
    if (typeof item !== "object" || item === null) {
      throw new Error("定義位置には relativePath が必要です。");
    }
    const record = item as Record<string, unknown>;
    const relativePath = await asWorkspaceRelativePath(
      entry,
      record.relativePath,
      "定義位置",
    );
    const range = asLanguageRange(record);
    if (range === null) {
      throw new Error("定義位置には line が必要です。");
    }
    locations.push({
      relativePath,
      line: range.startLine,
      column: range.startColumn,
      endLine: range.endLine,
      endColumn: range.endColumn,
    });
  }
  return locations;
}

/** 💡 自分が登録したタスクプロバイダーだけを操作できるようにする。 */
export function requireOwnedTaskProvider(
  entry: RunningExtension,
  id: unknown,
): ExtensionTaskProvider {
  const provider =
    typeof id === "string" ? entry.taskProviders.get(id) : undefined;
  if (provider === undefined) {
    throw new Error("この拡張が登録したタスクプロバイダーではありません。");
  }
  return provider;
}

/** 💡 タスクプロバイダーの現在形を所有ウィンドウへ知らせる。 */
export function notifyTaskProvidersChange(entry: RunningExtension): void {
  try {
    entry.onTaskProvidersChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      providers: [...entry.taskProviders.values()].map((provider) => ({
        ...provider,
      })),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 アプリが決めたタスクの形だけを受け付ける（fail-closed）。 */
export function asTaskType(value: unknown): ExtensionTaskType {
  if (
    value !== "workspace" &&
    value !== "npm" &&
    value !== "node" &&
    value !== "python"
  ) {
    throw new Error(
      "タスクの種類は workspace / npm / node / python のいずれかで指定してください。",
    );
  }
  return value;
}

/** 💡 自分が登録したデバッグ構成プロバイダーだけを操作できるようにする。 */
export function requireOwnedDebugConfigurationProvider(
  entry: RunningExtension,
  id: unknown,
): ExtensionDebugConfigurationProvider {
  const provider =
    typeof id === "string"
      ? entry.debugConfigurationProviders.get(id)
      : undefined;
  if (provider === undefined) {
    throw new Error(
      "この拡張が登録したデバッグ構成プロバイダーではありません。",
    );
  }
  return provider;
}

/** 💡 デバッグ構成プロバイダーの現在形を所有ウィンドウへ知らせる。 */
export function notifyDebugConfigurationProvidersChange(
  entry: RunningExtension,
): void {
  try {
    entry.onDebugConfigurationProvidersChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      providers: [...entry.debugConfigurationProviders.values()].map(
        (provider) => ({ ...provider }),
      ),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 アプリが決めたデバッグ構成の形だけを受け付ける（fail-closed）。 */
export function asDebugConfigurationType(
  value: unknown,
): ExtensionDebugConfigurationType {
  if (
    value !== "node" &&
    value !== "python" &&
    value !== "go" &&
    value !== "adapter"
  ) {
    throw new Error(
      "デバッグ構成の種類は node / python / go / adapter のいずれかで指定してください。",
    );
  }
  return value;
}

/** 💡 自分が登録したスニペット一式だけを操作できるようにする。 */
export function requireOwnedSnippetRegistration(
  entry: RunningExtension,
  id: unknown,
): ExtensionSnippetRegistration {
  const registration =
    typeof id === "string" ? entry.snippetRegistrations.get(id) : undefined;
  if (registration === undefined) {
    throw new Error("この拡張が登録したスニペットではありません。");
  }
  return registration;
}

/** 💡 スニペットの現在形を所有ウィンドウへ知らせる。 */
export function notifySnippetsChange(entry: RunningExtension): void {
  try {
    entry.onSnippetsChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      registrations: [...entry.snippetRegistrations.values()].map(
        (registration) => ({
          ...registration,
          languages: [...registration.languages],
          snippets: registration.snippets.map((snippet) => ({
            ...snippet,
          })),
        }),
      ),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/**
 * 💡 スニペットの配列を検証する。件数・文字数に上限を設け、
 * 💡 同じ登録内での prefix の重なりは拒否する（fail-closed）。
 */
export function asSnippets(value: unknown): ExtensionSnippet[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_SNIPPETS_PER_REGISTRATION
  ) {
    throw new Error(
      `スニペットは1〜${MAX_SNIPPETS_PER_REGISTRATION}件で指定してください。`,
    );
  }
  const prefixes = new Set<string>();
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("スニペットには prefix と body が必要です。");
    }
    const record = item as Record<string, unknown>;
    const rawPrefix = record.prefix ?? record.label;
    if (
      typeof rawPrefix !== "string" ||
      rawPrefix.length > MAX_SNIPPET_PREFIX_CHARS ||
      !SNIPPET_PREFIX_PATTERN.test(rawPrefix)
    ) {
      throw new Error("スニペットの prefix が不正です。");
    }
    if (prefixes.has(rawPrefix)) {
      throw new Error(`スニペットの prefix が重なっています: ${rawPrefix}`);
    }
    prefixes.add(rawPrefix);
    const label =
      record.label === undefined
        ? rawPrefix
        : typeof record.label === "string"
          ? sanitizeStatusBarText(
              record.label,
              MAX_SNIPPET_LABEL_CHARS,
            ).trim()
          : "";
    if (label === "") {
      throw new Error("スニペットの label が不正です。");
    }
    const rawBody = record.body ?? record.insertText;
    const body =
      typeof rawBody === "string"
        ? rawBody
        : Array.isArray(rawBody) &&
            rawBody.every((line) => typeof line === "string")
          ? (rawBody as string[]).join("\n")
          : null;
    if (
      body === null ||
      body === "" ||
      body.length > MAX_SNIPPET_BODY_CHARS ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body)
    ) {
      throw new Error("スニペットの body が不正です。");
    }
    for (const field of ["description", "detail"]) {
      if (record[field] !== undefined && typeof record[field] !== "string") {
        throw new Error(`スニペットの ${field} が不正です。`);
      }
    }
    const description = sanitizeStatusBarText(
      record.description,
      MAX_SNIPPET_DESCRIPTION_CHARS,
    );
    return {
      label,
      prefix: rawPrefix,
      body,
      description,
      detail:
        record.detail === undefined
          ? description
          : sanitizeStatusBarText(
              record.detail,
              MAX_SNIPPET_DETAIL_CHARS,
            ),
    };
  });
}

/** 💡 自分が登録したキーバインド一式だけを操作できるようにする。 */
export function requireOwnedKeybindingRegistration(
  entry: RunningExtension,
  id: unknown,
): StoredExtensionKeybindingRegistration {
  const registration =
    typeof id === "string"
      ? entry.keybindingRegistrations.get(id)
      : undefined;
  if (registration === undefined) {
    throw new Error("この拡張が登録したキーバインドではありません。");
  }
  return registration;
}

/** 💡 args を落とした表示用キーバインド登録へ変換する。 */
export function publicKeybindingRegistration(
  registration: StoredExtensionKeybindingRegistration,
): ExtensionKeybindingRegistration {
  return {
    id: registration.id,
    bindings: registration.bindings.map((binding) => ({
      id: binding.id,
      key: binding.key,
      command: binding.command,
      when: binding.when,
    })),
  };
}

/** 💡 キーバインドの現在形を所有ウィンドウへ知らせる。 */
export function notifyKeybindingsChange(entry: RunningExtension): void {
  try {
    entry.onKeybindingsChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      registrations: [...entry.keybindingRegistrations.values()].map(
        publicKeybindingRegistration,
      ),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/**
 * 💡 キーの指定を正規化する。修飾キー＋1キーの形だけを受け付け、
 * 💡 本体が使うキーと、修飾なしの通常キーは拒否する（fail-closed）。
 */
export function asKeybindingKey(value: unknown, allowReserved = false): string {
  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    value.length > MAX_KEYBINDING_KEY_CHARS
  ) {
    throw new Error("キーバインドの key が不正です。");
  }
  const parts = value
    .trim()
    .toLowerCase()
    .split("+")
    .map((part) => part.trim());
  if (parts.some((part) => part === "") ||
    parts.length > KEYBINDING_SNIPPET_LIMITS.keybindingKeyParts) {
    throw new Error("キーバインドの key が不正です。");
  }
  const modifiers = new Set<string>();
  let key: string | null = null;
  for (const part of parts) {
    const modifier = KEYBINDING_MODIFIERS[part];
    if (modifier !== undefined) {
      if (key !== null || modifiers.has(modifier)) {
        throw new Error("キーバインドの key が不正です。");
      }
      modifiers.add(modifier);
      continue;
    }
    if (key !== null) {
      throw new Error("キーバインドの key が不正です。");
    }
    key = part === "esc" ? "escape" : part;
  }
  if (
    key === null ||
    !(
      /^[a-z0-9]$/.test(key) ||
      /^f([1-9]|1[0-2])$/.test(key) ||
      KEYBINDING_NAMED_KEYS.has(key)
    )
  ) {
    throw new Error("キーバインドの key が不正です。");
  }
  const isFunctionKey = /^f([1-9]|1[0-2])$/.test(key);
  if (
    !isFunctionKey &&
    !modifiers.has("ctrl") &&
    !modifiers.has("meta") &&
    !modifiers.has("alt")
  ) {
    throw new Error(
      "キーバインドには ctrl / meta / alt のいずれかが必要です（ファンクションキーを除く）。",
    );
  }
  const ordered = ["ctrl", "meta", "alt", "shift"].filter((modifier) =>
    modifiers.has(modifier),
  );
  const normalized = [...ordered, key].join("+");
  if (!allowReserved && RESERVED_KEYBINDINGS.has(normalized)) {
    throw new Error(
      `キーバインド ${normalized} は本体が使うため登録できません。`,
    );
  }
  return normalized;
}

/**
 * 💡 キーバインドの配列を検証する。実行できるのは宣言済みコマンド
 * 💡 だけで、同じ拡張内でのキーの重なりは拒否する。
 */
export function asKeybindings(
  entry: RunningExtension,
  value: unknown,
  registrationId: string,
): StoredExtensionKeybinding[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_KEYBINDINGS_PER_REGISTRATION
  ) {
    throw new Error(
      `キーバインドは1〜${MAX_KEYBINDINGS_PER_REGISTRATION}件で指定してください。`,
    );
  }
  const existing = new Set<string>();
  for (const registration of entry.keybindingRegistrations.values()) {
    for (const binding of registration.bindings) {
      existing.add(binding.key);
    }
  }
  return value.map((item, index) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("キーバインドには key と command が必要です。");
    }
    const record = item as Record<string, unknown>;
    const key = asKeybindingKey(record.key);
    if (existing.has(key)) {
      throw new Error(`キーバインドが重なっています: ${key}`);
    }
    existing.add(key);
    const when = record.when ?? "editorFocus";
    if (when !== "always" && when !== "editorFocus") {
      throw new Error(
        "キーバインドの when は always / editorFocus のいずれかで指定してください。",
      );
    }
    const rawArgs = record.args ?? [];
    if (
      !Array.isArray(rawArgs) ||
      rawArgs.length > MAX_KEYBINDING_ARGS ||
      rawArgs.some(
        (arg) =>
          arg !== null &&
          typeof arg !== "boolean" &&
          typeof arg !== "number" &&
          typeof arg !== "string",
      ) ||
      rawArgs.some(
        (arg) =>
          (typeof arg === "string" &&
            arg.length > MAX_KEYBINDING_ARG_CHARS) ||
          (typeof arg === "number" && !Number.isFinite(arg)),
      )
    ) {
      throw new Error("キーバインドの args が不正です。");
    }
    return {
      id: `${registrationId}-${index}`,
      key,
      command: asDeclaredCommand(entry, record.command, "キーバインド"),
      when,
      args: rawArgs as (string | number | boolean | null)[],
    };
  });
}

/** 💡 自分が登録したカラーテーマ一式だけを操作できるようにする。 */
export function requireOwnedColorThemeRegistration(
  entry: RunningExtension,
  id: unknown,
): ExtensionColorThemeRegistration {
  const registration =
    typeof id === "string"
      ? entry.colorThemeRegistrations.get(id)
      : undefined;
  if (registration === undefined) {
    throw new Error("この拡張が登録したカラーテーマではありません。");
  }
  return registration;
}

/** 💡 カラーテーマ登録を所有ウィンドウへ渡す形へ写す。 */
export function publicColorThemeRegistration(
  registration: ExtensionColorThemeRegistration,
): ExtensionColorThemeRegistration {
  return {
    id: registration.id,
    themes: registration.themes.map((theme) => ({
      ...theme,
      colors: { ...theme.colors },
      editorColors: { ...theme.editorColors },
      tokenColors: theme.tokenColors.map((rule) => ({ ...rule })),
    })),
  };
}

/** 💡 カラーテーマの現在形を所有ウィンドウへ知らせる。 */
export function notifyColorThemesChange(entry: RunningExtension): void {
  try {
    entry.onColorThemesChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      registrations: [...entry.colorThemeRegistrations.values()].map(
        publicColorThemeRegistration,
      ),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 自分が登録したアイコンテーマ一式だけを操作できるようにする。 */
export function requireOwnedIconThemeRegistration(
  entry: RunningExtension,
  id: unknown,
): ExtensionIconThemeRegistration {
  const registration =
    typeof id === "string" ? entry.iconThemeRegistrations.get(id) : undefined;
  if (registration === undefined) {
    throw new Error("この拡張が登録したアイコンテーマではありません。");
  }
  return registration;
}

/** 💡 アイコンテーマ登録を所有ウィンドウへ渡す形へ写す。 */
export function publicIconThemeRegistration(
  registration: ExtensionIconThemeRegistration,
): ExtensionIconThemeRegistration {
  return {
    id: registration.id,
    themes: registration.themes.map((theme) => ({
      ...theme,
      icons: theme.icons.map((icon) => ({
        ...icon,
        extensions: [...icon.extensions],
        fileNames: [...icon.fileNames],
        languages: [...icon.languages],
      })),
    })),
  };
}

/** 💡 アイコンテーマの現在形を所有ウィンドウへ知らせる。 */
export function notifyIconThemesChange(entry: RunningExtension): void {
  try {
    entry.onIconThemesChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      registrations: [...entry.iconThemeRegistrations.values()].map(
        publicIconThemeRegistration,
      ),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 外部リソース指定と未知フィールドを拒否する（fail-closed）。 */
export function rejectAppearanceFields(
  record: Record<string, unknown>,
  allowed: readonly string[],
  label: string,
): void {
  for (const field of APPEARANCE_RESOURCE_FIELDS) {
    if (record[field] !== undefined) {
      throw new Error(
        `${label}では ${field} を指定できません。外部リソースは読み込みません。`,
      );
    }
  }
  for (const field of Object.keys(record)) {
    if (!allowed.includes(field)) {
      throw new Error(`${label}の ${field} は指定できません。`);
    }
  }
}

/** 💡 テーマの表示名を検証する。 */
export function asAppearanceLabel(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`${label}の label が不正です。`);
  }
  const text = sanitizeStatusBarText(value, MAX_THEME_LABEL_CHARS).trim();
  if (text === "") {
    throw new Error(`${label}の label が不正です。`);
  }
  return text;
}

/** 💡 16進色だけを受け付け、#RRGGBB / #RRGGBBAA へ正規化する。 */
export function asHexColor(value: unknown, label: string): string {
  if (typeof value !== "string" || !HEX_COLOR_PATTERN.test(value)) {
    throw new Error(`${label}の色は16進表記で指定してください。`);
  }
  const hex = value.slice(1).toUpperCase();
  if (hex.length === 3 || hex.length === 4) {
    return `#${[...hex].map((digit) => digit + digit).join("")}`;
  }
  return `#${hex}`;
}

/** 💡 色の対応表を許可キーと16進色だけで検証する。 */
export function asColorMap(
  value: unknown,
  allowed: ReadonlySet<string>,
  label: string,
): Record<string, string> {
  if (value === undefined) return {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label}が不正です。`);
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > allowed.size) {
    throw new Error(`${label}の色が多すぎます。`);
  }
  const colors: Record<string, string> = {};
  for (const [key, color] of entries) {
    if (!allowed.has(key)) {
      throw new Error(`${label}の ${key} は指定できません。`);
    }
    colors[key] = asHexColor(color, `${label}の ${key}`);
  }
  return colors;
}

/** 💡 トークン色の配列を検証する。書体は決められた語だけ。 */
export function asTokenColors(value: unknown): ExtensionTokenColor[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_TOKEN_COLORS_PER_THEME) {
    throw new Error(
      `トークン色は最大 ${MAX_TOKEN_COLORS_PER_THEME} 件までです。`,
    );
  }
  const allowedStyles = ["italic", "bold", "underline", "strikethrough"];
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("トークン色には token が必要です。");
    }
    const record = item as Record<string, unknown>;
    rejectAppearanceFields(
      record,
      ["token", "foreground", "background", "fontStyle"],
      "トークン色",
    );
    if (
      typeof record.token !== "string" ||
      !TOKEN_PATTERN.test(record.token)
    ) {
      throw new Error("トークン色の token が不正です。");
    }
    const foreground =
      record.foreground === undefined
        ? ""
        : asHexColor(record.foreground, "トークン色の foreground");
    const background =
      record.background === undefined
        ? ""
        : asHexColor(record.background, "トークン色の background");
    let fontStyle = "";
    if (record.fontStyle !== undefined) {
      if (typeof record.fontStyle !== "string") {
        throw new Error("トークン色の fontStyle が不正です。");
      }
      const styles = record.fontStyle.trim().split(/\s+/).filter(Boolean);
      if (
        styles.length > allowedStyles.length ||
        styles.some((style) => !allowedStyles.includes(style)) ||
        new Set(styles).size !== styles.length
      ) {
        throw new Error("トークン色の fontStyle が不正です。");
      }
      fontStyle = allowedStyles
        .filter((style) => styles.includes(style))
        .join(" ");
    }
    if (foreground === "" && background === "" && fontStyle === "") {
      throw new Error(
        "トークン色には foreground / background / fontStyle のいずれかが必要です。",
      );
    }
    return { token: record.token, foreground, background, fontStyle };
  });
}

/**
 * 💡 カラーテーマの配列を検証する。id はスコープ＋拡張IDで名前空間化し、
 * 💡 同じ拡張内での重なりと組み込みテーマとの衝突を拒否する。
 */
export function asColorThemes(
  entry: RunningExtension,
  value: unknown,
): ExtensionColorTheme[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_THEMES_PER_REGISTRATION
  ) {
    throw new Error(
      `カラーテーマは1〜${MAX_THEMES_PER_REGISTRATION}件で指定してください。`,
    );
  }
  const existing = new Set<string>();
  for (const registration of entry.colorThemeRegistrations.values()) {
    for (const theme of registration.themes) existing.add(theme.id);
  }
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("カラーテーマには id と label と colors が必要です。");
    }
    const record = item as Record<string, unknown>;
    rejectAppearanceFields(
      record,
      [
        "id",
        "label",
        "colorScheme",
        "monacoBase",
        "colors",
        "editorColors",
        "tokenColors",
      ],
      "カラーテーマ",
    );
    if (
      typeof record.id !== "string" ||
      !APPEARANCE_LOCAL_ID_PATTERN.test(record.id)
    ) {
      throw new Error("カラーテーマの id が不正です。");
    }
    const id = `extension:${entry.info.scope}:${entry.info.id}:${record.id}`;
    if (existing.has(id)) {
      throw new Error(`カラーテーマの id が重なっています: ${record.id}`);
    }
    existing.add(id);
    const colorScheme = record.colorScheme ?? "dark";
    if (colorScheme !== "dark" && colorScheme !== "light") {
      throw new Error(
        "カラーテーマの colorScheme は dark / light のいずれかで指定してください。",
      );
    }
    const monacoBase =
      record.monacoBase ?? (colorScheme === "light" ? "vs" : "vs-dark");
    if (
      monacoBase !== "vs" &&
      monacoBase !== "vs-dark" &&
      monacoBase !== "hc-black"
    ) {
      throw new Error("カラーテーマの monacoBase が不正です。");
    }
    if (
      (colorScheme === "light" && monacoBase !== "vs") ||
      (colorScheme === "dark" && monacoBase === "vs")
    ) {
      throw new Error("カラーテーマの colorScheme と monacoBase が合いません。");
    }
    const colors = asColorMap(record.colors, THEME_COLOR_KEYS, "テーマ色");
    for (const key of REQUIRED_THEME_COLOR_KEYS) {
      if (colors[key] === undefined) {
        throw new Error(`カラーテーマの colors.${key} が必要です。`);
      }
    }
    return {
      id,
      label: asAppearanceLabel(record.label, "カラーテーマ"),
      colorScheme,
      monacoBase,
      colors,
      editorColors: asColorMap(
        record.editorColors,
        EDITOR_COLOR_KEYS,
        "エディタ色",
      ),
      tokenColors: asTokenColors(record.tokenColors),
    };
  });
}

/** 💡 アイコンの対応付け（拡張子・ファイル名・言語）を検証する。 */
export function asIconAssociations(
  value: unknown,
  kind: "extensions" | "fileNames" | "languages",
): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_ICON_ASSOCIATIONS) {
    throw new Error(
      `アイコンの ${kind} は最大 ${MAX_ICON_ASSOCIATIONS} 件までです。`,
    );
  }
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      throw new Error(`アイコンの ${kind} が不正です。`);
    }
    let normalized: string;
    if (kind === "extensions") {
      normalized = item.replace(/^\./, "").toLowerCase();
      if (!ICON_EXTENSION_PATTERN.test(normalized)) {
        throw new Error("アイコンの extensions が不正です。");
      }
    } else if (kind === "languages") {
      normalized = item;
      if (!LANGUAGE_ID_PATTERN.test(normalized)) {
        throw new Error("アイコンの languages が不正です。");
      }
    } else {
      normalized = item;
      if (
        normalized === "" ||
        normalized.length > 128 ||
        normalized.includes("/") ||
        normalized.includes("\\") ||
        /[\u0000-\u001f\u007f]/.test(normalized)
      ) {
        throw new Error("アイコンの fileNames が不正です。");
      }
    }
    const duplicateKey =
      kind === "fileNames" ? normalized.toLowerCase() : normalized;
    if (
      result.some(
        (existing) =>
          (kind === "fileNames" ? existing.toLowerCase() : existing) ===
          duplicateKey,
      )
    ) {
      throw new Error(`アイコンの ${kind} が重なっています: ${item}`);
    }
    result.push(normalized);
  }
  return result;
}
