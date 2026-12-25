// 🧩 Extension Host の管理（Main 側）。
//
// 💡 明示的に有効化された拡張だけを、拡張ごとの子プロセスで起動する。
// 💡 互換でない拡張・未知の権限を宣言する拡張・入口が拡張フォルダーの
// 💡 外を指す拡張は起動しない（fail-closed）。拡張からの API 呼び出しは
// 💡 ここで権限とワークスペース境界を検証してから実行する。

import { fork, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import {
  copyFile,
  mkdir,
  readFile,
  realpath,
  rename,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  EXTENSION_API_VERSION,
  EXTENSION_CAPABILITIES,
  isKnownExtensionEventType,
  type ExtensionEventType,
} from "../../shared/extension-api.ts";
import {
  assertExistingWorkspacePath,
  assertWorkspacePath,
} from "../workspace/path-security.ts";
import {
  listWorkspace,
  listWorkspaceFiles,
  listWorkspaceFilesWithTruncation,
  readWorkspaceFile,
  searchWorkspace,
  writeWorkspaceFile,
} from "../workspace/workspace-service.ts";
import {
  isTaskRunning,
  loadTasks,
  runTask,
  runTaskDefinition,
  stopTask,
  type TaskRunResult,
} from "../tasks/tasks-service.ts";
import { getGitLog, getGitStatus } from "../git/git-service.ts";
import { loadDebugConfig } from "../debug/debug-config.ts";
import {
  KNOWN_DEBUG_ADAPTERS,
  detectKnownAdapters,
} from "../debug/known-adapters.ts";
import {
  DEBUG_ADAPTER_FILE,
  TASK_DEFINITION_FILE,
  debugAdapterFileFields,
  debugConfigurationTypeInfos,
  taskDefinitionFileFields,
  taskDefinitionTypeInfos,
  type DebugConfigurationTypeInfo,
  type RunConfigurationFieldInfo,
  type TaskDefinitionTypeInfo,
} from "../../shared/run-configuration-info.ts";
import {
  asExtensionStorageKey,
  type ExtensionStorage,
} from "./extension-storage.ts";
import { parseJsonFileText } from "../json-file.ts";
import type { ExtensionInfo } from "./extensions-service.ts";
import {
  LANGUAGE_INFOS,
  detectLanguage,
  fileNameOfPath,
  fileTypeInfoForId,
  fileTypeInfos,
  languageInfoForId,
  type FileTypeInfo,
  type LanguageDetection,
  type LanguageInfo,
} from "../../shared/language-info.ts";
import {
  WORKBENCH_COMMANDS,
  isWorkbenchCommandId,
  type WorkbenchCommandDefinition,
} from "../../shared/workbench-commands.ts";
import {
  KEYBINDING_MODIFIER_ALIASES,
  KEYBINDING_SNIPPET_CATEGORY_VALUES,
  KEYBINDING_SNIPPET_LIMITS,
  KEYBINDING_SNIPPET_RULES,
  KEYBINDING_SNIPPET_RULE_FIELDS,
  keybindingSnippetRuleForId,
  KEYBINDING_REGISTRATION_FIELDS,
  KEYBINDING_WHEN_VALUES,
  SNIPPET_REGISTRATION_FIELDS,
  builtinKeybindingInfos,
  type BuiltinKeybindingInfo,
  type KeybindingSnippetCategoryId,
  type KeybindingSnippetRuleInfo,
  type RegistrationFieldInfo,
} from "../../shared/keybinding-snippet-info.ts";
import {
  SETTING_DEFS,
  settingDef,
  validateSettingValue,
  type SettingValue,
} from "../settings/settings-schema.ts";
import {
  COLOR_THEMES,
  DEFAULT_COLOR_THEME_ID,
  DEFAULT_ICON_THEME_ID,
  isColorThemeSettingId,
  isIconThemeSettingId,
} from "../../shared/color-themes.ts";
import {
  APPEARANCE_RESOURCE_FIELDS,
  COLOR_SCHEME_VALUES,
  COLOR_THEME_REGISTRATION_FIELDS,
  EDITOR_COLOR_KEYS as EDITOR_COLOR_KEY_LIST,
  ICON_THEME_REGISTRATION_FIELDS,
  MONACO_BASE_VALUES,
  REQUIRED_THEME_COLOR_KEYS,
  THEME_COLOR_KEYS as THEME_COLOR_KEY_LIST,
  THEME_ICON_CATEGORY_VALUES,
  THEME_ICON_LIMITS,
  THEME_ICON_RULES,
  THEME_ICON_RULE_FIELDS,
  builtinIconThemeInfos,
  themeIconRuleForId,
  type ThemeIconCategoryId,
  type ThemeIconRuleInfo,
} from "../../shared/theme-icon-info.ts";
import {
  EDITOR_OPERATION_CATEGORY_VALUES,
  EDITOR_OPERATION_LIMITS,
  EDITOR_OPERATION_RULES,
  EDITOR_OPERATION_RULE_FIELDS,
  editorOperationRuleForId,
  type EditorOperationCategoryId,
  type EditorOperationRuleInfo,
} from "../../shared/editor-operation-info.ts";
import {
  TAB_WORKSPACE_CATEGORY_VALUES,
  TAB_WORKSPACE_LIMITS,
  TAB_WORKSPACE_RULES,
  TAB_WORKSPACE_RULE_FIELDS,
  tabWorkspaceRuleForId,
  type TabWorkspaceCategoryId,
  type TabWorkspaceRuleInfo,
} from "../../shared/tab-workspace-info.ts";
import {
  TAB_WORKSPACE_LIMIT_CATEGORY_VALUES,
  TAB_WORKSPACE_LIMIT_LIMITS,
  TAB_WORKSPACE_LIMIT_RULES,
  TAB_WORKSPACE_LIMIT_RULE_FIELDS,
  tabWorkspaceLimitRuleForId,
  type TabWorkspaceLimitCategoryId,
  type TabWorkspaceLimitRuleInfo,
} from "../../shared/tab-workspace-limit-info.ts";
import {
  SEARCH_REPLACE_LIMIT_CATEGORY_VALUES,
  SEARCH_REPLACE_LIMIT_LIMITS,
  SEARCH_REPLACE_LIMIT_RULES,
  SEARCH_REPLACE_LIMIT_RULE_FIELDS,
  searchReplaceLimitRuleForId,
  type SearchReplaceLimitCategoryId,
  type SearchReplaceLimitRuleInfo,
} from "../../shared/search-replace-limit-info.ts";
import {
  COMMAND_LIMIT_CATEGORY_VALUES,
  COMMAND_LIMIT_LIMITS,
  COMMAND_LIMIT_RULES,
  COMMAND_LIMIT_RULE_FIELDS,
  commandLimitRuleForId,
  type CommandLimitCategoryId,
  type CommandLimitRuleInfo,
} from "../../shared/command-limit-info.ts";
import {
  KEYBINDING_SNIPPET_LIMIT_CATEGORY_VALUES,
  KEYBINDING_SNIPPET_LIMIT_LIMITS,
  KEYBINDING_SNIPPET_LIMIT_RULES,
  KEYBINDING_SNIPPET_LIMIT_RULE_FIELDS,
  keybindingSnippetLimitRuleForId,
  type KeybindingSnippetLimitCategoryId,
  type KeybindingSnippetLimitRuleInfo,
} from "../../shared/keybinding-snippet-limit-info.ts";
import {
  THEME_ICON_LIMIT_CATEGORY_VALUES,
  THEME_ICON_LIMIT_LIMITS,
  THEME_ICON_LIMIT_RULES,
  THEME_ICON_LIMIT_RULE_FIELDS,
  themeIconLimitRuleForId,
  type ThemeIconLimitCategoryId,
  type ThemeIconLimitRuleInfo,
} from "../../shared/theme-icon-limit-info.ts";
import {
  DISPLAY_LIMIT_CATEGORY_VALUES,
  DISPLAY_LIMIT_LIMITS,
  DISPLAY_LIMIT_RULES,
  DISPLAY_LIMIT_RULE_FIELDS,
  displayLimitRuleForId,
  type DisplayLimitCategoryId,
  type DisplayLimitRuleInfo,
} from "../../shared/display-limit-info.ts";
import {
  EDITOR_OPERATION_LIMIT_CATEGORY_VALUES,
  EDITOR_OPERATION_LIMIT_LIMITS,
  EDITOR_OPERATION_LIMIT_RULES,
  EDITOR_OPERATION_LIMIT_RULE_FIELDS,
  editorOperationLimitRuleForId,
  type EditorOperationLimitCategoryId,
  type EditorOperationLimitRuleInfo,
} from "../../shared/editor-operation-limit-info.ts";
import {
  WORKBENCH_OPERATION_CATEGORY_VALUES,
  WORKBENCH_OPERATION_LIMITS,
  WORKBENCH_OPERATION_RULES,
  WORKBENCH_OPERATION_RULE_FIELDS,
  workbenchOperationRuleForId,
  type WorkbenchOperationCategoryId,
  type WorkbenchOperationRuleInfo,
} from "../../shared/workbench-operation-info.ts";
import {
  WORKBENCH_OPERATION_LIMIT_CATEGORY_VALUES,
  WORKBENCH_OPERATION_LIMIT_LIMITS,
  WORKBENCH_OPERATION_LIMIT_RULES,
  WORKBENCH_OPERATION_LIMIT_RULE_FIELDS,
  workbenchOperationLimitRuleForId,
  type WorkbenchOperationLimitCategoryId,
  type WorkbenchOperationLimitRuleInfo,
} from "../../shared/workbench-operation-limit-info.ts";
import {
  LANGUAGE_LIMIT_CATEGORY_VALUES,
  LANGUAGE_LIMIT_LIMITS,
  LANGUAGE_LIMIT_RULES,
  LANGUAGE_LIMIT_RULE_FIELDS,
  languageLimitRuleForId,
  type LanguageLimitCategoryId,
  type LanguageLimitRuleInfo,
} from "../../shared/language-limit-info.ts";
import {
  SETTING_LIMIT_CATEGORY_VALUES,
  SETTING_LIMIT_LIMITS,
  SETTING_LIMIT_RULES,
  SETTING_LIMIT_RULE_FIELDS,
  settingLimitRuleForId,
  type SettingLimitCategoryId,
  type SettingLimitRuleInfo,
} from "../../shared/setting-limit-info.ts";
import {
  EXTENSION_LIMIT_CATEGORY_VALUES,
  EXTENSION_LIMIT_LIMITS,
  EXTENSION_LIMIT_RULES,
  EXTENSION_LIMIT_RULE_FIELDS,
  extensionLimitRuleForId,
  type ExtensionLimitCategoryId,
  type ExtensionLimitRuleInfo,
} from "../../shared/extension-limit-info.ts";
import {
  GIT_LIMIT_CATEGORY_VALUES,
  GIT_LIMIT_LIMITS,
  GIT_LIMIT_RULES,
  GIT_LIMIT_RULE_FIELDS,
  gitLimitRuleForId,
  type GitLimitCategoryId,
  type GitLimitRuleInfo,
} from "../../shared/git-limit-info.ts";
import {
  WORKSPACE_LIMIT_CATEGORY_VALUES,
  WORKSPACE_LIMIT_LIMITS,
  WORKSPACE_LIMIT_RULES,
  WORKSPACE_LIMIT_RULE_FIELDS,
  workspaceLimitRuleForId,
  type WorkspaceLimitCategoryId,
  type WorkspaceLimitRuleInfo,
} from "../../shared/workspace-limit-info.ts";
import {
  EDITOR_TAB_LIMIT_CATEGORY_VALUES,
  EDITOR_TAB_LIMIT_LIMITS,
  EDITOR_TAB_LIMIT_RULES,
  EDITOR_TAB_LIMIT_RULE_FIELDS,
  editorTabLimitRuleForId,
  type EditorTabLimitCategoryId,
  type EditorTabLimitRuleInfo,
} from "../../shared/editor-tab-limit-info.ts";
import {
  RUN_CONFIGURATION_LIMIT_CATEGORY_VALUES,
  RUN_CONFIGURATION_LIMIT_LIMITS,
  RUN_CONFIGURATION_LIMIT_RULES,
  RUN_CONFIGURATION_LIMIT_RULE_FIELDS,
  runConfigurationLimitRuleForId,
  type RunConfigurationLimitCategoryId,
  type RunConfigurationLimitRuleInfo,
} from "../../shared/run-configuration-limit-info.ts";
import {
  LANGUAGE_SERVER_LIMIT_CATEGORY_VALUES,
  LANGUAGE_SERVER_LIMIT_LIMITS,
  LANGUAGE_SERVER_LIMIT_RULES,
  LANGUAGE_SERVER_LIMIT_RULE_FIELDS,
  languageServerLimitRuleForId,
  type LanguageServerLimitCategoryId,
  type LanguageServerLimitRuleInfo,
} from "../../shared/language-server-limit-info.ts";
import {
  FILE_WATCHER_LIMIT_CATEGORY_VALUES,
  FILE_WATCHER_LIMIT_LIMITS,
  FILE_WATCHER_LIMIT_RULES,
  FILE_WATCHER_LIMIT_RULE_FIELDS,
  fileWatcherLimitRuleForId,
  type FileWatcherLimitCategoryId,
  type FileWatcherLimitRuleInfo,
} from "../../shared/file-watcher-limit-info.ts";
import {
  PROCESS_EXECUTION_LIMIT_CATEGORY_VALUES,
  PROCESS_EXECUTION_LIMIT_LIMITS,
  PROCESS_EXECUTION_LIMIT_RULES,
  PROCESS_EXECUTION_LIMIT_RULE_FIELDS,
  processExecutionLimitRuleForId,
  type ProcessExecutionLimitCategoryId,
  type ProcessExecutionLimitRuleInfo,
} from "../../shared/process-execution-limit-info.ts";
import {
  EVENT_SUBSCRIPTION_LIMIT_CATEGORY_VALUES,
  EVENT_SUBSCRIPTION_LIMIT_LIMITS,
  EVENT_SUBSCRIPTION_LIMIT_RULES,
  EVENT_SUBSCRIPTION_LIMIT_RULE_FIELDS,
  eventSubscriptionLimitRuleForId,
  type EventSubscriptionLimitCategoryId,
  type EventSubscriptionLimitRuleInfo,
} from "../../shared/event-subscription-limit-info.ts";
import {
  IPC_REQUEST_LIMIT_CATEGORY_VALUES,
  IPC_REQUEST_LIMIT_LIMITS,
  IPC_REQUEST_LIMIT_RULES,
  IPC_REQUEST_LIMIT_RULE_FIELDS,
  ipcRequestLimitRuleForId,
  type IpcRequestLimitCategoryId,
  type IpcRequestLimitRuleInfo,
} from "../../shared/ipc-request-limit-info.ts";
import {
  TYPECHECK_EXECUTION_LIMIT_CATEGORY_VALUES,
  TYPECHECK_EXECUTION_LIMIT_LIMITS,
  TYPECHECK_EXECUTION_LIMIT_RULES,
  TYPECHECK_EXECUTION_LIMIT_RULE_FIELDS,
  typecheckExecutionLimitRuleForId,
  type TypecheckExecutionLimitCategoryId,
  type TypecheckExecutionLimitRuleInfo,
} from "../../shared/typecheck-execution-limit-info.ts";
import {
  GIT_OPERATION_LIMIT_CATEGORY_VALUES,
  GIT_OPERATION_LIMIT_LIMITS,
  GIT_OPERATION_LIMIT_RULES,
  GIT_OPERATION_LIMIT_RULE_FIELDS,
  gitOperationLimitRuleForId,
  type GitOperationLimitCategoryId,
  type GitOperationLimitRuleInfo,
} from "../../shared/git-operation-limit-info.ts";
import {
  DEBUG_ADAPTER_DETECTION_LIMIT_CATEGORY_VALUES,
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS,
  DEBUG_ADAPTER_DETECTION_LIMIT_RULES,
  DEBUG_ADAPTER_DETECTION_LIMIT_RULE_FIELDS,
  debugAdapterDetectionLimitRuleForId,
  type DebugAdapterDetectionLimitCategoryId,
  type DebugAdapterDetectionLimitRuleInfo,
} from "../../shared/debug-adapter-detection-limit-info.ts";
import {
  PERMISSION_LIMIT_CATEGORY_VALUES,
  PERMISSION_LIMIT_LIMITS,
  PERMISSION_LIMIT_RULES,
  PERMISSION_LIMIT_RULE_FIELDS,
  permissionLimitRuleForId,
  type PermissionLimitCategoryId,
  type PermissionLimitRuleInfo,
} from "../../shared/permission-limit-info.ts";
import {
  MANIFEST_LIMIT_CATEGORY_VALUES,
  MANIFEST_LIMIT_LIMITS,
  MANIFEST_LIMIT_RULES,
  MANIFEST_LIMIT_RULE_FIELDS,
  manifestLimitRuleForId,
  type ManifestLimitCategoryId,
  type ManifestLimitRuleInfo,
} from "../../shared/manifest-limit-info.ts";
import {
  COMPATIBILITY_LIMIT_CATEGORY_VALUES,
  COMPATIBILITY_LIMIT_LIMITS,
  COMPATIBILITY_LIMIT_RULES,
  COMPATIBILITY_LIMIT_RULE_FIELDS,
  compatibilityLimitRuleForId,
  type CompatibilityLimitCategoryId,
  type CompatibilityLimitRuleInfo,
} from "../../shared/compatibility-limit-info.ts";
import {
  ACTIVATION_LIMIT_CATEGORY_VALUES,
  ACTIVATION_LIMIT_LIMITS,
  ACTIVATION_LIMIT_RULES,
  ACTIVATION_LIMIT_RULE_FIELDS,
  activationLimitRuleForId,
  type ActivationLimitCategoryId,
  type ActivationLimitRuleInfo,
} from "../../shared/activation-limit-info.ts";
import {
  SETTING_CATEGORY_VALUES,
  SETTING_DEFINITION_FIELDS,
  SETTING_SCOPE_VALUES,
  SETTING_TYPE_VALUES,
  settingCategoryOf,
  type SettingCategoryId,
  type SettingScopeId,
  type SettingTypeId,
} from "../../shared/setting-info.ts";
import {
  DISPLAY_CATEGORY_VALUES,
  DISPLAY_LIMITS,
  DISPLAY_SURFACES,
  DISPLAY_SURFACE_FIELDS,
  displaySurfaceForId,
  type DisplayCategoryId,
  type DisplayLimitInfo,
  type DisplaySurfaceInfo,
} from "../../shared/display-info.ts";
import {
  EDITOR_TAB_CATEGORY_VALUES,
  EDITOR_TAB_LIMITS,
  EDITOR_TAB_OPERATIONS,
  EDITOR_TAB_OPERATION_FIELDS,
  editorTabOperationForId,
  type EditorTabCategoryId,
  type EditorTabLimitInfo,
  type EditorTabOperationInfo,
} from "../../shared/editor-tab-info.ts";
import {
  WORKBENCH_CATEGORY_VALUES,
  WORKBENCH_LIMITS,
  WORKBENCH_OPERATIONS,
  WORKBENCH_OPERATION_FIELDS,
  workbenchOperationForId,
  type WorkbenchCategoryId,
  type WorkbenchLimitInfo,
  type WorkbenchOperationInfo,
} from "../../shared/workbench-info.ts";
import {
  PERMISSIONS,
  PERMISSION_CATEGORY_VALUES,
  PERMISSION_FIELDS,
  permissionForId,
  type PermissionCategoryId,
  type PermissionInfo,
} from "../../shared/permission-info.ts";
import {
  MANIFEST_CATEGORY_VALUES,
  MANIFEST_DECLARATIONS,
  MANIFEST_DECLARATION_FIELDS,
  manifestDeclarationForId,
  type ManifestCategoryId,
  type ManifestDeclarationInfo,
} from "../../shared/manifest-info.ts";
import {
  COMPATIBILITY_CATEGORY_VALUES,
  COMPATIBILITY_RULES,
  COMPATIBILITY_RULE_FIELDS,
  compatibilityRuleForId,
  type CompatibilityCategoryId,
  type CompatibilityRuleInfo,
} from "../../shared/compatibility-info.ts";
import {
  ACTIVATION_CATEGORY_VALUES,
  ACTIVATION_LIMITS,
  ACTIVATION_RULES,
  ACTIVATION_RULE_FIELDS,
  activationRuleForId,
  type ActivationCategoryId,
  type ActivationRuleInfo,
} from "../../shared/activation-info.ts";
import {
  ISOLATION_CATEGORY_VALUES,
  ISOLATION_LIMITS,
  ISOLATION_RULES,
  ISOLATION_RULE_FIELDS,
  isolationRuleForId,
  type IsolationCategoryId,
  type IsolationRuleInfo,
} from "../../shared/isolation-info.ts";
import {
  ISOLATION_LIMIT_CATEGORY_VALUES,
  ISOLATION_LIMIT_LIMITS,
  ISOLATION_LIMIT_RULES,
  ISOLATION_LIMIT_RULE_FIELDS,
  isolationLimitRuleForId,
  type IsolationLimitCategoryId,
  type IsolationLimitRuleInfo,
} from "../../shared/isolation-limit-info.ts";
import {
  RESPONSE_CATEGORY_VALUES,
  RESPONSE_LIMITS,
  RESPONSE_RULES,
  RESPONSE_RULE_FIELDS,
  responseRuleForId,
  type ResponseCategoryId,
  type ResponseRuleInfo,
} from "../../shared/response-info.ts";
import {
  RESPONSE_LIMIT_CATEGORY_VALUES,
  RESPONSE_LIMIT_LIMITS,
  RESPONSE_LIMIT_RULES,
  RESPONSE_LIMIT_RULE_FIELDS,
  responseLimitRuleForId,
  type ResponseLimitCategoryId,
  type ResponseLimitRuleInfo,
} from "../../shared/response-limit-info.ts";
import {
  FILE_OPERATION_CATEGORY_VALUES,
  FILE_OPERATION_LIMITS,
  FILE_OPERATION_RULES,
  FILE_OPERATION_RULE_FIELDS,
  fileOperationRuleForId,
  type FileOperationCategoryId,
  type FileOperationRuleInfo,
} from "../../shared/file-operation-info.ts";
import {
  FILE_OPERATION_LIMIT_CATEGORY_VALUES,
  FILE_OPERATION_LIMIT_LIMITS,
  FILE_OPERATION_LIMIT_RULES,
  FILE_OPERATION_LIMIT_RULE_FIELDS,
  fileOperationLimitRuleForId,
  type FileOperationLimitCategoryId,
  type FileOperationLimitRuleInfo,
} from "../../shared/file-operation-limit-info.ts";
import {
  SEARCH_LIMIT_CATEGORY_VALUES,
  SEARCH_LIMIT_LIMITS,
  SEARCH_LIMIT_RULES,
  SEARCH_LIMIT_RULE_FIELDS,
  searchLimitRuleForId,
  type SearchLimitCategoryId,
  type SearchLimitRuleInfo,
} from "../../shared/search-limit-info.ts";
import {
  LANGUAGE_FEATURE_LIMIT_CATEGORY_VALUES,
  LANGUAGE_FEATURE_LIMIT_LIMITS,
  LANGUAGE_FEATURE_LIMIT_RULES,
  LANGUAGE_FEATURE_LIMIT_RULE_FIELDS,
  languageFeatureLimitRuleForId,
  type LanguageFeatureLimitCategoryId,
  type LanguageFeatureLimitRuleInfo,
} from "../../shared/language-feature-limit-info.ts";
import {
  DIAGNOSTIC_LIMIT_CATEGORY_VALUES,
  DIAGNOSTIC_LIMIT_LIMITS,
  DIAGNOSTIC_LIMIT_RULES,
  DIAGNOSTIC_LIMIT_RULE_FIELDS,
  diagnosticLimitRuleForId,
  type DiagnosticLimitCategoryId,
  type DiagnosticLimitRuleInfo,
} from "../../shared/diagnostic-limit-info.ts";
import {
  TASK_EXECUTION_LIMIT_CATEGORY_VALUES,
  TASK_EXECUTION_LIMIT_LIMITS,
  TASK_EXECUTION_LIMIT_RULES,
  TASK_EXECUTION_LIMIT_RULE_FIELDS,
  taskExecutionLimitRuleForId,
  type TaskExecutionLimitCategoryId,
  type TaskExecutionLimitRuleInfo,
} from "../../shared/task-execution-limit-info.ts";
import {
  DEBUG_EXECUTION_LIMIT_CATEGORY_VALUES,
  DEBUG_EXECUTION_LIMIT_LIMITS,
  DEBUG_EXECUTION_LIMIT_RULES,
  DEBUG_EXECUTION_LIMIT_RULE_FIELDS,
  debugExecutionLimitRuleForId,
  type DebugExecutionLimitCategoryId,
  type DebugExecutionLimitRuleInfo,
} from "../../shared/debug-execution-limit-info.ts";
import {
  SEARCH_CATEGORY_VALUES,
  SEARCH_LIMITS,
  SEARCH_RULES,
  SEARCH_RULE_FIELDS,
  searchRuleForId,
  type SearchCategoryId,
  type SearchRuleInfo,
} from "../../shared/search-info.ts";
import {
  LANGUAGE_FEATURE_CATEGORY_VALUES,
  LANGUAGE_FEATURE_LIMITS,
  LANGUAGE_FEATURE_RULES,
  LANGUAGE_FEATURE_RULE_FIELDS,
  languageFeatureRuleForId,
  type LanguageFeatureCategoryId,
  type LanguageFeatureRuleInfo,
} from "../../shared/language-feature-info.ts";
import {
  DIAGNOSTIC_CATEGORY_VALUES,
  DIAGNOSTIC_LIMITS,
  DIAGNOSTIC_RULES,
  DIAGNOSTIC_RULE_FIELDS,
  diagnosticRuleForId,
  type DiagnosticCategoryId,
  type DiagnosticRuleInfo,
} from "../../shared/diagnostic-info.ts";
import {
  DEBUG_EXECUTION_CATEGORY_VALUES,
  DEBUG_EXECUTION_LIMITS,
  DEBUG_EXECUTION_RULES,
  DEBUG_EXECUTION_RULE_FIELDS,
  debugExecutionRuleForId,
  type DebugExecutionCategoryId,
  type DebugExecutionRuleInfo,
} from "../../shared/debug-execution-info.ts";
import {
  TERMINAL_CATEGORY_VALUES,
  TERMINAL_LIMITS,
  TERMINAL_RULES,
  TERMINAL_RULE_FIELDS,
  terminalRuleForId,
  type TerminalCategoryId,
  type TerminalRuleInfo,
} from "../../shared/terminal-info.ts";
import {
  TERMINAL_LIMIT_CATEGORY_VALUES,
  TERMINAL_LIMIT_LIMITS,
  TERMINAL_LIMIT_RULES,
  TERMINAL_LIMIT_RULE_FIELDS,
  terminalLimitRuleForId,
  type TerminalLimitCategoryId,
  type TerminalLimitRuleInfo,
} from "../../shared/terminal-limit-info.ts";
import {
  OUTPUT_CATEGORY_VALUES,
  OUTPUT_RULES,
  OUTPUT_RULE_FIELDS,
  outputRuleForId,
  type OutputCategoryId,
  type OutputRuleInfo,
} from "../../shared/output-info.ts";
import {
  OUTPUT_LIMIT_CATEGORY_VALUES,
  OUTPUT_LIMIT_LIMITS,
  OUTPUT_LIMIT_RULES,
  OUTPUT_LIMIT_RULE_FIELDS,
  outputLimitRuleForId,
  type OutputLimitCategoryId,
  type OutputLimitRuleInfo,
} from "../../shared/output-limit-info.ts";
import {
  NOTIFICATION_CATEGORY_VALUES,
  NOTIFICATION_RULES,
  NOTIFICATION_RULE_FIELDS,
  notificationRuleForId,
  type NotificationCategoryId,
  type NotificationRuleInfo,
} from "../../shared/notification-info.ts";
import {
  NOTIFICATION_LIMIT_CATEGORY_VALUES,
  NOTIFICATION_LIMIT_LIMITS,
  NOTIFICATION_LIMIT_RULES,
  NOTIFICATION_LIMIT_RULE_FIELDS,
  notificationLimitRuleForId,
  type NotificationLimitCategoryId,
  type NotificationLimitRuleInfo,
} from "../../shared/notification-limit-info.ts";
import {
  PROGRESS_CATEGORY_VALUES,
  PROGRESS_RULES,
  PROGRESS_RULE_FIELDS,
  progressRuleForId,
  type ProgressCategoryId,
  type ProgressRuleInfo,
} from "../../shared/progress-info.ts";
import {
  PROGRESS_LIMIT_CATEGORY_VALUES,
  PROGRESS_LIMIT_LIMITS,
  PROGRESS_LIMIT_RULES,
  PROGRESS_LIMIT_RULE_FIELDS,
  progressLimitRuleForId,
  type ProgressLimitCategoryId,
  type ProgressLimitRuleInfo,
} from "../../shared/progress-limit-info.ts";
import {
  QUICKPICK_CATEGORY_VALUES,
  QUICKPICK_RULES,
  QUICKPICK_RULE_FIELDS,
  quickPickRuleForId,
  type QuickPickCategoryId,
  type QuickPickRuleInfo,
} from "../../shared/quickpick-info.ts";
import {
  QUICKPICK_LIMIT_CATEGORY_VALUES,
  QUICKPICK_LIMIT_LIMITS,
  QUICKPICK_LIMIT_RULES,
  QUICKPICK_LIMIT_RULE_FIELDS,
  quickPickLimitRuleForId,
  type QuickPickLimitCategoryId,
  type QuickPickLimitRuleInfo,
} from "../../shared/quickpick-limit-info.ts";
import {
  INPUTBOX_CATEGORY_VALUES,
  INPUTBOX_RULES,
  INPUTBOX_RULE_FIELDS,
  inputBoxRuleForId,
  type InputBoxCategoryId,
  type InputBoxRuleInfo,
} from "../../shared/inputbox-info.ts";
import {
  INPUTBOX_LIMIT_CATEGORY_VALUES,
  INPUTBOX_LIMIT_LIMITS,
  INPUTBOX_LIMIT_RULES,
  INPUTBOX_LIMIT_RULE_FIELDS,
  inputBoxLimitRuleForId,
  type InputBoxLimitCategoryId,
  type InputBoxLimitRuleInfo,
} from "../../shared/inputbox-limit-info.ts";
import {
  STATUSBAR_CATEGORY_VALUES,
  STATUSBAR_LIMITS,
  STATUSBAR_RULES,
  STATUSBAR_RULE_FIELDS,
  statusBarRuleForId,
  type StatusBarCategoryId,
  type StatusBarRuleInfo,
} from "../../shared/statusbar-info.ts";
import {
  STATUSBAR_LIMIT_CATEGORY_VALUES,
  STATUSBAR_LIMIT_LIMITS,
  STATUSBAR_LIMIT_RULES,
  STATUSBAR_LIMIT_RULE_FIELDS,
  statusBarLimitRuleForId,
  type StatusBarLimitCategoryId,
  type StatusBarLimitRuleInfo,
} from "../../shared/statusbar-limit-info.ts";
import {
  TREEVIEW_CATEGORY_VALUES,
  TREEVIEW_LIMITS,
  TREEVIEW_RULES,
  TREEVIEW_RULE_FIELDS,
  treeViewRuleForId,
  type TreeViewCategoryId,
  type TreeViewRuleInfo,
} from "../../shared/treeview-info.ts";
import {
  TREEVIEW_LIMIT_CATEGORY_VALUES,
  TREEVIEW_LIMIT_LIMITS,
  TREEVIEW_LIMIT_RULES,
  TREEVIEW_LIMIT_RULE_FIELDS,
  treeViewLimitRuleForId,
  type TreeViewLimitCategoryId,
  type TreeViewLimitRuleInfo,
} from "../../shared/treeview-limit-info.ts";
import {
  WEBVIEW_CATEGORY_VALUES,
  WEBVIEW_LIMITS,
  WEBVIEW_RULES,
  WEBVIEW_RULE_FIELDS,
  webviewRuleForId,
  type WebviewCategoryId,
  type WebviewRuleInfo,
} from "../../shared/webview-info.ts";
import {
  WEBVIEW_LIMIT_CATEGORY_VALUES,
  WEBVIEW_LIMIT_LIMITS,
  WEBVIEW_LIMIT_RULES,
  WEBVIEW_LIMIT_RULE_FIELDS,
  webviewLimitRuleForId,
  type WebviewLimitCategoryId,
  type WebviewLimitRuleInfo,
} from "../../shared/webview-limit-info.ts";
import {
  CONFIGURATION_SECRETS_CATEGORY_VALUES,
  CONFIGURATION_SECRETS_RULES,
  CONFIGURATION_SECRETS_RULE_FIELDS,
  configurationSecretsRuleForId,
  type ConfigurationSecretsCategoryId,
  type ConfigurationSecretsRuleInfo,
} from "../../shared/configuration-secrets-info.ts";
import {
  CONFIGURATION_SECRETS_LIMIT_CATEGORY_VALUES,
  CONFIGURATION_SECRETS_LIMIT_LIMITS,
  CONFIGURATION_SECRETS_LIMIT_RULES,
  CONFIGURATION_SECRETS_LIMIT_RULE_FIELDS,
  configurationSecretsLimitRuleForId,
  type ConfigurationSecretsLimitCategoryId,
  type ConfigurationSecretsLimitRuleInfo,
} from "../../shared/configuration-secrets-limit-info.ts";
import {
  COMMAND_CATEGORY_VALUES,
  COMMAND_LIMITS,
  COMMAND_RULES,
  COMMAND_RULE_FIELDS,
  commandRuleForId,
  type CommandCategoryId,
  type CommandRuleInfo,
} from "../../shared/command-info.ts";
import {
  TASK_EXECUTION_CATEGORY_VALUES,
  TASK_EXECUTION_LIMITS,
  TASK_EXECUTION_RULES,
  TASK_EXECUTION_RULE_FIELDS,
  taskExecutionRuleForId,
  type TaskExecutionCategoryId,
  type TaskExecutionRuleInfo,
} from "../../shared/task-execution-info.ts";
import {
  STORAGE_CATEGORY_VALUES,
  STORAGE_RULES,
  STORAGE_RULE_FIELDS,
  storageRuleForId,
  type StorageCategoryId,
  type StorageRuleInfo,
} from "../../shared/storage-info.ts";
import {
  STORAGE_LIMIT_CATEGORY_VALUES,
  STORAGE_LIMIT_LIMITS,
  STORAGE_LIMIT_RULES,
  STORAGE_LIMIT_RULE_FIELDS,
  storageLimitRuleForId,
  type StorageLimitCategoryId,
  type StorageLimitRuleInfo,
} from "../../shared/storage-limit-info.ts";
import {
  STARTUP_CATEGORY_VALUES,
  STARTUP_LIMITS,
  STARTUP_RULES,
  STARTUP_RULE_FIELDS,
  startupRuleForId,
  type StartupCategoryId,
  type StartupRuleInfo,
} from "../../shared/startup-info.ts";
import {
  STARTUP_LIMIT_CATEGORY_VALUES,
  STARTUP_LIMIT_LIMITS,
  STARTUP_LIMIT_RULES,
  STARTUP_LIMIT_RULE_FIELDS,
  startupLimitRuleForId,
  type StartupLimitCategoryId,
  type StartupLimitRuleInfo,
} from "../../shared/startup-limit-info.ts";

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

type StoredExtensionTreeItem = ExtensionTreeItem & {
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

type StoredExtensionTreeView = Omit<ExtensionTreeView, "items"> & {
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

type StoredExtensionProvidedTask = ExtensionProvidedTask & {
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

type StoredExtensionProvidedDebugConfiguration =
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

type StoredExtensionKeybinding = ExtensionKeybinding & {
  args: (string | number | boolean | null)[];
};

/** 💡 拡張が登録したキーバインド一式。 */
export type ExtensionKeybindingRegistration = {
  id: string;
  bindings: ExtensionKeybinding[];
};

type StoredExtensionKeybindingRegistration = {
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

type StoredExtensionFileWatcher = ExtensionFileWatcher & {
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

type RunningExtension = {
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

const ACTIVATION_TIMEOUT_MS = ACTIVATION_LIMITS.activationTimeoutMs;
const INVOKE_TIMEOUT_MS = ACTIVATION_LIMITS.invokeTimeoutMs;
const MAX_LOGS = ACTIVATION_LIMITS.maxLogs;
const MAX_LOG_CHARS = ACTIVATION_LIMITS.maxLogChars;
const MAX_NOTIFICATION_CHARS = DISPLAY_LIMITS.notificationMessageChars;
const MAX_WRITE_CHARS = FILE_OPERATION_LIMITS.writeChars;
const MAX_ENABLED_IDS = ACTIVATION_LIMITS.maxEnabledIds;
const MAX_TERMINALS_PER_EXTENSION = TERMINAL_LIMITS.terminalsPerExtension;
const MAX_TERMINAL_NAME_CHARS = TERMINAL_LIMITS.nameChars;
const MAX_TERMINAL_TEXT_CHARS = TERMINAL_LIMITS.sendTextChars;
const MAX_BREAKPOINTS = DEBUG_EXECUTION_LIMITS.breakpoints;
const MAX_BREAKPOINT_LINE = DEBUG_EXECUTION_LIMITS.breakpointLineMax;
const MAX_PATH_CHARS = EDITOR_TAB_LIMITS.pathChars;
const MAX_STATUS_BAR_ITEMS_PER_EXTENSION =
  STATUSBAR_LIMITS.itemsPerExtension;
const MAX_STATUS_BAR_TEXT_CHARS = STATUSBAR_LIMITS.textChars;
const MAX_STATUS_BAR_TOOLTIP_CHARS = STATUSBAR_LIMITS.tooltipChars;
const MAX_EVENT_SUBSCRIPTIONS_PER_TYPE =
  EVENT_SUBSCRIPTION_LIMIT_LIMITS.subscriptionsPerType;
const MAX_COMMAND_CHARS = STATUSBAR_LIMITS.commandChars;
const MAX_QUICK_PICK_ITEMS = DISPLAY_LIMITS.quickPickItems;
const MAX_QUICK_PICK_LABEL_CHARS = DISPLAY_LIMITS.quickPickLabelChars;
const MAX_QUICK_PICK_DESCRIPTION_CHARS =
  DISPLAY_LIMITS.quickPickDescriptionChars;
const MAX_QUICK_PICK_DETAIL_CHARS = DISPLAY_LIMITS.quickPickDetailChars;
const MAX_QUICK_PICK_PLACEHOLDER_CHARS =
  DISPLAY_LIMITS.quickPickPlaceHolderChars;
const MAX_QUICK_PICK_VALUE_CHARS = DISPLAY_LIMITS.quickPickValueChars;
const QUICK_PICK_TIMEOUT_MS = DISPLAY_LIMITS.quickPickTimeoutMs;
const MAX_INPUT_BOX_PROMPT_CHARS = DISPLAY_LIMITS.inputBoxPromptChars;
const MAX_INPUT_BOX_PLACEHOLDER_CHARS = DISPLAY_LIMITS.inputBoxPlaceHolderChars;
const MAX_INPUT_BOX_VALUE_CHARS = DISPLAY_LIMITS.inputBoxInitialValueChars;
const MAX_INPUT_BOX_RESULT_CHARS = DISPLAY_LIMITS.inputBoxResultChars;
const INPUT_BOX_TIMEOUT_MS = DISPLAY_LIMITS.inputBoxTimeoutMs;
const MAX_PROGRESS_ITEMS_PER_EXTENSION =
  DISPLAY_LIMITS.progressItemsPerExtension;
const MAX_PROGRESS_TITLE_CHARS = DISPLAY_LIMITS.progressTitleChars;
const MAX_PROGRESS_MESSAGE_CHARS = DISPLAY_LIMITS.progressMessageChars;
const MAX_OUTPUT_CHANNELS_PER_EXTENSION =
  DISPLAY_LIMITS.outputChannelsPerExtension;
const MAX_OUTPUT_NAME_CHARS = DISPLAY_LIMITS.outputNameChars;
const MAX_OUTPUT_APPEND_CHARS = DISPLAY_LIMITS.outputAppendChars;
const MAX_OUTPUT_TEXT_CHARS = DISPLAY_LIMITS.outputRetainedChars;
const MAX_NOTIFICATION_ACTIONS = DISPLAY_LIMITS.notificationActions;
const MAX_NOTIFICATION_ACTION_TITLE_CHARS =
  DISPLAY_LIMITS.notificationActionTitleChars;
const MAX_PENDING_NOTIFICATIONS_PER_EXTENSION =
  DISPLAY_LIMITS.pendingNotificationsPerExtension;
const NOTIFICATION_TIMEOUT_MS = DISPLAY_LIMITS.notificationTimeoutMs;
const MAX_TREE_VIEWS_PER_EXTENSION = TREEVIEW_LIMITS.viewsPerExtension;
const MAX_TREE_TITLE_CHARS = TREEVIEW_LIMITS.titleChars;
const MAX_TREE_ITEMS = TREEVIEW_LIMITS.items;
const MAX_TREE_DEPTH = TREEVIEW_LIMITS.depth;
const MAX_TREE_LABEL_CHARS = TREEVIEW_LIMITS.labelChars;
const MAX_TREE_DESCRIPTION_CHARS = TREEVIEW_LIMITS.descriptionChars;
const MAX_TREE_TOOLTIP_CHARS = TREEVIEW_LIMITS.tooltipChars;
const MAX_TREE_COMMAND_ARGS = TREEVIEW_LIMITS.commandArgs;
const MAX_TREE_COMMAND_ARG_CHARS = TREEVIEW_LIMITS.commandArgChars;
const MAX_WEBVIEW_PANELS_PER_EXTENSION =
  WEBVIEW_LIMITS.panelsPerExtension;
const MAX_WEBVIEW_TITLE_CHARS = WEBVIEW_LIMITS.titleChars;
const MAX_WEBVIEW_HTML_CHARS = WEBVIEW_LIMITS.htmlChars;
const MAX_WEBVIEW_MESSAGE_CHARS = WEBVIEW_LIMITS.messageChars;
const MAX_WEBVIEW_MESSAGE_DEPTH = WEBVIEW_LIMITS.messageDepth;
const MAX_WEBVIEW_MESSAGE_KEYS = WEBVIEW_LIMITS.messageKeys;
const MAX_WEBVIEW_MESSAGES_PER_WINDOW = WEBVIEW_LIMITS.messagesPerWindow;
const WEBVIEW_MESSAGE_WINDOW_MS = WEBVIEW_LIMITS.messageWindowMs;
const MAX_WEBVIEW_MESSAGE_KEY_CHARS = WEBVIEW_LIMITS.messageKeyChars;
const MAX_DIAGNOSTIC_COLLECTIONS_PER_EXTENSION =
  DIAGNOSTIC_LIMITS.collectionsPerExtension;
const MAX_DIAGNOSTICS_PER_COLLECTION =
  DIAGNOSTIC_LIMITS.diagnosticsPerCollection;
const MAX_DIAGNOSTIC_NAME_CHARS = DIAGNOSTIC_LIMITS.collectionNameChars;
const MAX_DIAGNOSTIC_MESSAGE_CHARS = DIAGNOSTIC_LIMITS.messageChars;
const MAX_DIAGNOSTIC_SOURCE_CHARS = DIAGNOSTIC_LIMITS.sourceChars;
const MAX_DIAGNOSTIC_CODE_CHARS = DIAGNOSTIC_LIMITS.codeChars;
const MAX_DIAGNOSTIC_POSITION = DIAGNOSTIC_LIMITS.positionMax;
const MAX_FILE_WATCHERS_PER_EXTENSION =
  FILE_WATCHER_LIMIT_LIMITS.watchersPerExtension;
const MAX_GLOB_PATTERN_CHARS = SEARCH_LIMITS.globPatternChars;
const MAX_WATCHER_EVENTS_PER_WINDOW =
  RESPONSE_LIMITS.watcherEventsPerWindow;
const WATCHER_EVENT_WINDOW_MS = RESPONSE_LIMITS.watcherWindowMs;
const MAX_SEARCH_RESULTS = SEARCH_LIMITS.resultsMax;
const DEFAULT_SEARCH_RESULTS = SEARCH_LIMITS.resultsDefault;
const MAX_SEARCH_QUERY_CHARS = SEARCH_LIMITS.queryChars;
const MAX_SEARCH_LINE_CHARS = SEARCH_LIMITS.lineChars;
const MAX_SEARCHES_PER_WINDOW = SEARCH_LIMITS.searchesPerWindow;
const SEARCH_WINDOW_MS = SEARCH_LIMITS.searchWindowMs;
const MAX_LANGUAGE_PROVIDERS_PER_EXTENSION =
  LANGUAGE_FEATURE_LIMITS.providersPerExtension;
const MAX_LANGUAGE_IDS_PER_PROVIDER =
  LANGUAGE_FEATURE_LIMITS.languageIdsPerProvider;
const MAX_TRIGGER_CHARACTERS = LANGUAGE_FEATURE_LIMITS.triggerCharacters;
const MAX_COMPLETION_ITEMS_PER_PROVIDER =
  LANGUAGE_FEATURE_LIMITS.completionItemsPerProvider;
const MAX_COMPLETION_ITEMS_TOTAL =
  LANGUAGE_FEATURE_LIMITS.completionItemsTotal;
const MAX_COMPLETION_LABEL_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionLabelChars;
const MAX_COMPLETION_DETAIL_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionDetailChars;
const MAX_COMPLETION_DOCUMENTATION_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionDocumentationChars;
const MAX_COMPLETION_INSERT_CHARS =
  LANGUAGE_FEATURE_LIMITS.completionInsertChars;
const MAX_HOVER_CONTENTS_CHARS =
  LANGUAGE_FEATURE_LIMITS.hoverContentsChars;
const MAX_DEFINITIONS_PER_PROVIDER =
  LANGUAGE_FEATURE_LIMITS.definitionsPerProvider;
const MAX_LANGUAGE_WORD_CHARS = LANGUAGE_FEATURE_LIMITS.wordChars;
const MAX_LANGUAGE_LINE_CHARS = LANGUAGE_FEATURE_LIMITS.lineChars;
const MAX_LANGUAGE_REQUESTS_PER_WINDOW =
  LANGUAGE_FEATURE_LIMITS.requestsPerWindow;
const LANGUAGE_REQUEST_WINDOW_MS = LANGUAGE_FEATURE_LIMITS.requestWindowMs;
const LANGUAGE_REQUEST_TIMEOUT_MS = LANGUAGE_FEATURE_LIMITS.requestTimeoutMs;
const LANGUAGE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_+.#-]{0,63}$/;
const MAX_TASK_PROVIDERS_PER_EXTENSION =
  TASK_EXECUTION_LIMITS.providersPerExtension;
const MAX_DEBUG_CONFIGURATION_PROVIDERS_PER_EXTENSION =
  DEBUG_EXECUTION_LIMITS.providersPerExtension;
const MAX_PROVIDED_TASKS_PER_PROVIDER =
  TASK_EXECUTION_LIMITS.providedTasksPerProvider;
const MAX_PROVIDED_TASKS_TOTAL = TASK_EXECUTION_LIMITS.providedTasksTotal;
const MAX_PROVIDED_DEBUG_CONFIGURATIONS_PER_PROVIDER =
  DEBUG_EXECUTION_LIMITS.providedConfigurationsPerProvider;
const MAX_PROVIDED_DEBUG_CONFIGURATIONS_TOTAL =
  DEBUG_EXECUTION_LIMITS.providedConfigurationsTotal;
const MAX_PROVIDED_LABEL_CHARS = TASK_EXECUTION_LIMITS.providedLabelChars;
const MAX_PROVIDED_DETAIL_CHARS = TASK_EXECUTION_LIMITS.detailChars;
const MAX_PROVIDED_TASK_ARGS = TASK_EXECUTION_LIMITS.providedArgs;
const MAX_PROVIDED_TASK_ARG_CHARS =
  TASK_EXECUTION_LIMITS.providedArgChars;
const MAX_PROVIDED_WORK_REQUESTS_PER_WINDOW =
  RESPONSE_LIMITS.providedWorkRequestsPerWindow;
const PROVIDED_WORK_WINDOW_MS = RESPONSE_LIMITS.providedWorkWindowMs;
const PROVIDED_WORK_TIMEOUT_MS = RESPONSE_LIMITS.providedWorkTimeoutMs;
const NPM_SCRIPT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,63}$/;
const DEBUG_ADAPTER_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
// 💡 アプリが決めた実行形ごとの対象拡張子。ここに無い形は受け付けない。
const TASK_PROGRAM_EXTENSIONS: Record<string, readonly string[]> = {
  node: [".js", ".mjs", ".cjs"],
  python: [".py"],
};
const DEBUG_PROGRAM_EXTENSIONS: Record<string, readonly string[]> = {
  node: [".js", ".mjs", ".cjs", ".ts", ".mts"],
  python: [".py"],
  go: [".go"],
};
const MAX_SNIPPET_REGISTRATIONS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.snippetRegistrationsPerExtension;
const MAX_SNIPPETS_PER_REGISTRATION =
  KEYBINDING_SNIPPET_LIMITS.snippetsPerRegistration;
const MAX_SNIPPETS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.snippetsPerExtension;
const MAX_SNIPPET_LABEL_CHARS = KEYBINDING_SNIPPET_LIMITS.snippetLabelChars;
const MAX_SNIPPET_PREFIX_CHARS =
  KEYBINDING_SNIPPET_LIMITS.snippetPrefixChars;
const MAX_SNIPPET_BODY_CHARS = KEYBINDING_SNIPPET_LIMITS.snippetBodyChars;
const MAX_SNIPPET_DESCRIPTION_CHARS =
  KEYBINDING_SNIPPET_LIMITS.snippetDescriptionChars;
const MAX_SNIPPET_DETAIL_CHARS =
  KEYBINDING_SNIPPET_LIMITS.snippetDetailChars;
const SNIPPET_PREFIX_PATTERN = /^[^\s\u0000-\u001f\u007f]{1,64}$/;
const MAX_KEYBINDING_REGISTRATIONS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.keybindingRegistrationsPerExtension;
const MAX_KEYBINDINGS_PER_REGISTRATION =
  KEYBINDING_SNIPPET_LIMITS.keybindingsPerRegistration;
const MAX_KEYBINDINGS_PER_EXTENSION =
  KEYBINDING_SNIPPET_LIMITS.keybindingsPerExtension;
const MAX_KEYBINDING_KEY_CHARS =
  KEYBINDING_SNIPPET_LIMITS.keybindingKeyChars;
const MAX_KEYBINDING_ARGS = KEYBINDING_SNIPPET_LIMITS.keybindingArgs;
const MAX_KEYBINDING_ARG_CHARS =
  KEYBINDING_SNIPPET_LIMITS.keybindingArgChars;
const MAX_THEME_REGISTRATIONS_PER_EXTENSION =
  THEME_ICON_LIMITS.themeRegistrationsPerExtension;
const MAX_THEMES_PER_REGISTRATION = THEME_ICON_LIMITS.themesPerRegistration;
const MAX_THEMES_PER_EXTENSION = THEME_ICON_LIMITS.themesPerExtension;
const MAX_THEME_LABEL_CHARS = THEME_ICON_LIMITS.themeLabelChars;
const MAX_TOKEN_COLORS_PER_THEME = THEME_ICON_LIMITS.tokenColorsPerTheme;
const MAX_ICON_THEME_REGISTRATIONS_PER_EXTENSION =
  THEME_ICON_LIMITS.iconThemeRegistrationsPerExtension;
const MAX_ICON_THEMES_PER_REGISTRATION =
  THEME_ICON_LIMITS.iconThemesPerRegistration;
const MAX_ICON_THEMES_PER_EXTENSION = THEME_ICON_LIMITS.iconThemesPerExtension;
const MAX_ICONS_PER_THEME = THEME_ICON_LIMITS.iconsPerTheme;
const MAX_ICON_ASSOCIATIONS = THEME_ICON_LIMITS.iconAssociations;
const MAX_ICON_GLYPH_CODE_POINTS = THEME_ICON_LIMITS.iconGlyphCodePoints;
const MAX_EDITOR_TEXT_CHARS = EDITOR_TAB_LIMIT_LIMITS.textChars;
const MAX_EDITOR_POSITION = EDITOR_TAB_LIMIT_LIMITS.maxPosition;
const MAX_PENDING_EDITOR_REQUESTS_PER_EXTENSION =
  EDITOR_TAB_LIMIT_LIMITS.pendingRequestsPerExtension;
const MAX_EDITOR_REQUESTS_PER_WINDOW =
  EDITOR_TAB_LIMIT_LIMITS.requestsPerWindow;
const EDITOR_REQUEST_WINDOW_MS =
  EDITOR_TAB_LIMIT_LIMITS.requestWindowMs;
const EDITOR_REQUEST_TIMEOUT_MS =
  EDITOR_TAB_LIMIT_LIMITS.requestTimeoutMs;
const MAX_TABS_RETURNED = EDITOR_TAB_LIMIT_LIMITS.tabsReturned;
const MAX_EDITOR_TAB_LIMIT_RULES_RETURNED =
  EDITOR_TAB_LIMIT_LIMITS.rulesReturned;
const MAX_EDITOR_TAB_LIMIT_RULE_ID_CHARS =
  EDITOR_TAB_LIMIT_LIMITS.ruleIdChars;
const MAX_EDITOR_TAB_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_WORKBENCH_COMMAND_ID_CHARS = WORKBENCH_LIMITS.commandIdChars;
const MAX_SETTING_KEY_CHARS = WORKBENCH_LIMITS.settingKeyChars;
const MAX_TERMINALS_RETURNED = WORKBENCH_LIMITS.terminalsReturned;
const MAX_WORKBENCH_TASK_LABEL_CHARS = WORKBENCH_LIMITS.taskLabelChars;
const MAX_WORKBENCH_TASK_OUTPUT_CHARS = WORKBENCH_LIMITS.taskOutputChars;
const MAX_RUNNING_WORKBENCH_TASKS_PER_EXTENSION =
  WORKBENCH_LIMITS.runningTasksPerExtension;
const MAX_WORKBENCH_OPERATIONS_PER_WINDOW =
  WORKBENCH_LIMITS.operationsPerWindow;
const MAX_DEBUG_FRAMES_RETURNED = WORKBENCH_LIMITS.debugFramesReturned;
const MAX_GIT_ENTRIES_RETURNED =
  GIT_LIMIT_LIMITS.statusEntriesReturned;
const MAX_GIT_LOG_LIMIT = GIT_LIMIT_LIMITS.logMax;
const DEFAULT_GIT_LOG_LIMIT = GIT_LIMIT_LIMITS.logDefault;
const MAX_GIT_LIMIT_RULES_RETURNED =
  GIT_LIMIT_LIMITS.rulesReturned;
const MAX_GIT_LIMIT_RULE_ID_CHARS =
  GIT_LIMIT_LIMITS.ruleIdChars;
const MAX_GIT_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_PROBLEMS_RETURNED = WORKBENCH_LIMITS.problemsReturned;
const MAX_PROBLEM_MESSAGE_CHARS = WORKBENCH_LIMITS.problemMessageChars;
const MAX_PROBLEM_SOURCE_CHARS = WORKBENCH_LIMITS.problemSourceChars;
const MAX_PROBLEM_CODE_CHARS = WORKBENCH_LIMITS.problemCodeChars;
const MAX_WORKSPACE_NAME_CHARS =
  WORKSPACE_LIMIT_LIMITS.nameChars;
const MAX_WORKSPACE_ROOT_ENTRIES =
  WORKSPACE_LIMIT_LIMITS.rootEntriesMax;
const DEFAULT_WORKSPACE_ROOT_ENTRIES =
  WORKSPACE_LIMIT_LIMITS.rootEntriesDefault;
const MAX_WORKSPACE_EXTENSIONS =
  WORKSPACE_LIMIT_LIMITS.extensionsReturned;
const MAX_WORKSPACE_TOP_DIRECTORIES =
  WORKSPACE_LIMIT_LIMITS.topDirectoriesReturned;
const MAX_WORKSPACE_EXTENSION_CHARS =
  WORKSPACE_LIMIT_LIMITS.extensionChars;
const MAX_WORKSPACE_LIMIT_RULES_RETURNED =
  WORKSPACE_LIMIT_LIMITS.rulesReturned;
const MAX_WORKSPACE_LIMIT_RULE_ID_CHARS =
  WORKSPACE_LIMIT_LIMITS.ruleIdChars;
const MAX_WORKSPACE_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_ENABLED_EXTENSIONS_RETURNED =
  EXTENSION_LIMIT_LIMITS.enabledReturned;
const MAX_EXTENSION_ID_CHARS =
  EXTENSION_LIMIT_LIMITS.extensionIdChars;
const MAX_EXTENSION_TEXT_CHARS =
  EXTENSION_LIMIT_LIMITS.textChars;
const MAX_EXTENSION_LIMIT_RULES_RETURNED =
  EXTENSION_LIMIT_LIMITS.rulesReturned;
const MAX_EXTENSION_LIMIT_RULE_ID_CHARS =
  EXTENSION_LIMIT_LIMITS.ruleIdChars;
const MAX_EXTENSION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_LANGUAGES_RETURNED = LANGUAGE_LIMIT_LIMITS.languagesReturned;
const MAX_LANGUAGE_ID_CHARS = LANGUAGE_LIMIT_LIMITS.languageIdChars;
const MAX_LANGUAGE_PATH_CHARS = LANGUAGE_LIMIT_LIMITS.pathChars;
const MAX_LANGUAGE_DETECTIONS = LANGUAGE_LIMIT_LIMITS.detections;
const MAX_LANGUAGE_LIMIT_RULES_RETURNED =
  LANGUAGE_LIMIT_LIMITS.rulesReturned;
const MAX_LANGUAGE_LIMIT_RULE_ID_CHARS =
  LANGUAGE_LIMIT_LIMITS.ruleIdChars;
const MAX_LANGUAGE_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_RUN_CONFIGURATION_RETURNED =
  RUN_CONFIGURATION_LIMIT_LIMITS.returned;
const MAX_DEBUG_ADAPTER_ID_CHARS =
  RUN_CONFIGURATION_LIMIT_LIMITS.adapterIdChars;
const MAX_RUN_CONFIGURATION_LIMIT_RULES_RETURNED =
  RUN_CONFIGURATION_LIMIT_LIMITS.rulesReturned;
const MAX_RUN_CONFIGURATION_LIMIT_RULE_ID_CHARS =
  RUN_CONFIGURATION_LIMIT_LIMITS.ruleIdChars;
const MAX_RUN_CONFIGURATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_LANGUAGE_SERVER_LIMIT_RULES_RETURNED =
  LANGUAGE_SERVER_LIMIT_LIMITS.rulesReturned;
const MAX_LANGUAGE_SERVER_LIMIT_RULE_ID_CHARS =
  LANGUAGE_SERVER_LIMIT_LIMITS.ruleIdChars;
const MAX_LANGUAGE_SERVER_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_FILE_WATCHER_LIMIT_RULES_RETURNED =
  FILE_WATCHER_LIMIT_LIMITS.rulesReturned;
const MAX_FILE_WATCHER_LIMIT_RULE_ID_CHARS =
  FILE_WATCHER_LIMIT_LIMITS.ruleIdChars;
const MAX_FILE_WATCHER_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_PROCESS_EXECUTION_LIMIT_RULES_RETURNED =
  PROCESS_EXECUTION_LIMIT_LIMITS.rulesReturned;
const MAX_PROCESS_EXECUTION_LIMIT_RULE_ID_CHARS =
  PROCESS_EXECUTION_LIMIT_LIMITS.ruleIdChars;
const MAX_PROCESS_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_EVENT_SUBSCRIPTION_LIMIT_RULES_RETURNED =
  EVENT_SUBSCRIPTION_LIMIT_LIMITS.rulesReturned;
const MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_ID_CHARS =
  EVENT_SUBSCRIPTION_LIMIT_LIMITS.ruleIdChars;
const MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_IPC_REQUEST_LIMIT_RULES_RETURNED =
  IPC_REQUEST_LIMIT_LIMITS.rulesReturned;
const MAX_IPC_REQUEST_LIMIT_RULE_ID_CHARS =
  IPC_REQUEST_LIMIT_LIMITS.ruleIdChars;
const MAX_IPC_REQUEST_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_TYPECHECK_EXECUTION_LIMIT_RULES_RETURNED =
  TYPECHECK_EXECUTION_LIMIT_LIMITS.rulesReturned;
const MAX_TYPECHECK_EXECUTION_LIMIT_RULE_ID_CHARS =
  TYPECHECK_EXECUTION_LIMIT_LIMITS.ruleIdChars;
const MAX_TYPECHECK_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_GIT_OPERATION_LIMIT_RULES_RETURNED =
  GIT_OPERATION_LIMIT_LIMITS.rulesReturned;
const MAX_GIT_OPERATION_LIMIT_RULE_ID_CHARS =
  GIT_OPERATION_LIMIT_LIMITS.ruleIdChars;
const MAX_GIT_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULES_RETURNED =
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS.rulesReturned;
const MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_ID_CHARS =
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS.ruleIdChars;
const MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_KEYBINDING_SNIPPET_RETURNED = 100;
const MAX_SNIPPET_LANGUAGE_COUNTS = 50;
const MAX_THEME_INFO_RETURNED = 100;
const MAX_THEME_INFO_ID_CHARS = 256;
const MAX_ICON_INFO_RETURNED = 100;
const MAX_SETTING_DEFINITIONS_RETURNED =
  SETTING_LIMIT_LIMITS.definitionsReturned;
const MAX_SETTING_DEFINITION_TEXT_CHARS =
  SETTING_LIMIT_LIMITS.definitionTextChars;
const MAX_SETTING_LIMIT_RULES_RETURNED =
  SETTING_LIMIT_LIMITS.rulesReturned;
const MAX_SETTING_LIMIT_RULE_ID_CHARS =
  SETTING_LIMIT_LIMITS.ruleIdChars;
const MAX_SETTING_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_DISPLAY_SURFACES_RETURNED =
  DISPLAY_LIMIT_LIMITS.rulesReturned;
const MAX_DISPLAY_SURFACE_ID_CHARS =
  DISPLAY_LIMIT_LIMITS.ruleIdChars;
const MAX_DISPLAY_TEXT_CHARS = 512;
const MAX_DISPLAY_LIMIT_RULES_RETURNED =
  DISPLAY_LIMIT_LIMITS.rulesReturned;
const MAX_DISPLAY_LIMIT_RULE_ID_CHARS =
  DISPLAY_LIMIT_LIMITS.ruleIdChars;
const MAX_DISPLAY_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_EDITOR_OPERATION_LIMIT_RULES_RETURNED =
  EDITOR_OPERATION_LIMIT_LIMITS.rulesReturned;
const MAX_EDITOR_OPERATION_LIMIT_RULE_ID_CHARS =
  EDITOR_OPERATION_LIMIT_LIMITS.ruleIdChars;
const MAX_EDITOR_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_EDITOR_TAB_OPERATIONS_RETURNED = 100;
const MAX_EDITOR_TAB_OPERATION_ID_CHARS = 64;
const MAX_EDITOR_TAB_TEXT_CHARS = 512;
const MAX_WORKBENCH_OPERATIONS_RETURNED = 100;
const MAX_WORKBENCH_OPERATION_ID_CHARS = 64;
const MAX_WORKBENCH_TEXT_CHARS = 512;
const MAX_PERMISSIONS_RETURNED = 100;
const MAX_PERMISSION_ID_CHARS = 64;
const MAX_PERMISSION_TEXT_CHARS = 512;
const MAX_MANIFEST_DECLARATIONS_RETURNED = 100;
const MAX_MANIFEST_DECLARATION_ID_CHARS = 64;
const MAX_MANIFEST_TEXT_CHARS = 512;
const MAX_COMPATIBILITY_RULES_RETURNED = 100;
const MAX_COMPATIBILITY_RULE_ID_CHARS = 64;
const MAX_COMPATIBILITY_TEXT_CHARS = 512;
const MAX_COMPATIBILITY_ISSUES_RETURNED =
  COMPATIBILITY_LIMIT_LIMITS.issuesReturned;
const MAX_ACTIVATION_RULES_RETURNED = 100;
const MAX_ACTIVATION_RULE_ID_CHARS = 64;
const MAX_ACTIVATION_TEXT_CHARS = 512;
const MAX_ACTIVATION_EVENTS_RETURNED =
  ACTIVATION_LIMIT_LIMITS.activationEventsReturned;
const MAX_ISOLATION_RULES_RETURNED = ISOLATION_LIMIT_LIMITS.rulesReturned;
const MAX_ISOLATION_RULE_ID_CHARS = ISOLATION_LIMIT_LIMITS.ruleIdChars;
const MAX_ISOLATION_TEXT_CHARS = 512;
const MAX_STARTUP_RULES_RETURNED = STARTUP_LIMIT_LIMITS.rulesReturned;
const MAX_STARTUP_RULE_ID_CHARS = STARTUP_LIMIT_LIMITS.ruleIdChars;
const MAX_STARTUP_TEXT_CHARS = 512;
const MAX_RESPONSE_RULES_RETURNED =
  RESPONSE_LIMIT_LIMITS.rulesReturned;
const MAX_RESPONSE_RULE_ID_CHARS =
  RESPONSE_LIMIT_LIMITS.ruleIdChars;
const MAX_RESPONSE_TEXT_CHARS = 512;
const MAX_STORAGE_RULES_RETURNED =
  STORAGE_LIMIT_LIMITS.rulesReturned;
const MAX_STORAGE_RULE_ID_CHARS =
  STORAGE_LIMIT_LIMITS.ruleIdChars;
const MAX_STORAGE_TEXT_CHARS = 512;
const MAX_FILE_OPERATION_RULES_RETURNED =
  FILE_OPERATION_LIMIT_LIMITS.rulesReturned;
const MAX_FILE_OPERATION_RULE_ID_CHARS =
  FILE_OPERATION_LIMIT_LIMITS.ruleIdChars;
const MAX_FILE_OPERATION_TEXT_CHARS = 512;
const MAX_SEARCH_RULES_RETURNED =
  SEARCH_REPLACE_LIMIT_LIMITS.rulesReturned;
const MAX_SEARCH_RULE_ID_CHARS =
  SEARCH_REPLACE_LIMIT_LIMITS.ruleIdChars;
const MAX_SEARCH_TEXT_CHARS = 512;
const MAX_LANGUAGE_FEATURE_RULES_RETURNED =
  LANGUAGE_FEATURE_LIMIT_LIMITS.rulesReturned;
const MAX_LANGUAGE_FEATURE_RULE_ID_CHARS =
  LANGUAGE_FEATURE_LIMIT_LIMITS.ruleIdChars;
const MAX_LANGUAGE_FEATURE_TEXT_CHARS = 512;
const MAX_DIAGNOSTIC_RULES_RETURNED =
  DIAGNOSTIC_LIMIT_LIMITS.rulesReturned;
const MAX_DIAGNOSTIC_RULE_ID_CHARS =
  DIAGNOSTIC_LIMIT_LIMITS.ruleIdChars;
const MAX_DIAGNOSTIC_TEXT_CHARS = 512;
const MAX_TASK_EXECUTION_RULES_RETURNED =
  TASK_EXECUTION_LIMIT_LIMITS.rulesReturned;
const MAX_TASK_EXECUTION_RULE_ID_CHARS =
  TASK_EXECUTION_LIMIT_LIMITS.ruleIdChars;
const MAX_TASK_EXECUTION_TEXT_CHARS = 512;
const MAX_DEBUG_EXECUTION_RULES_RETURNED =
  DEBUG_EXECUTION_LIMIT_LIMITS.rulesReturned;
const MAX_DEBUG_EXECUTION_RULE_ID_CHARS =
  DEBUG_EXECUTION_LIMIT_LIMITS.ruleIdChars;
const MAX_DEBUG_EXECUTION_TEXT_CHARS = 512;
const MAX_TERMINAL_RULES_RETURNED =
  TERMINAL_LIMIT_LIMITS.rulesReturned;
const MAX_TERMINAL_RULE_ID_CHARS =
  TERMINAL_LIMIT_LIMITS.ruleIdChars;
const MAX_TERMINAL_RULE_TEXT_CHARS = 512;
const MAX_OUTPUT_RULES_RETURNED =
  OUTPUT_LIMIT_LIMITS.rulesReturned;
const MAX_OUTPUT_RULE_ID_CHARS =
  OUTPUT_LIMIT_LIMITS.ruleIdChars;
const MAX_OUTPUT_RULE_TEXT_CHARS = 512;
const MAX_NOTIFICATION_LIMIT_RULES_RETURNED =
  NOTIFICATION_LIMIT_LIMITS.rulesReturned;
const MAX_NOTIFICATION_LIMIT_RULE_ID_CHARS =
  NOTIFICATION_LIMIT_LIMITS.ruleIdChars;
const MAX_NOTIFICATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_NOTIFICATION_RULES_RETURNED =
  NOTIFICATION_LIMIT_LIMITS.rulesReturned;
const MAX_NOTIFICATION_RULE_ID_CHARS =
  NOTIFICATION_LIMIT_LIMITS.ruleIdChars;
const MAX_NOTIFICATION_RULE_TEXT_CHARS = 512;
const MAX_PROGRESS_LIMIT_RULES_RETURNED =
  PROGRESS_LIMIT_LIMITS.rulesReturned;
const MAX_PROGRESS_LIMIT_RULE_ID_CHARS =
  PROGRESS_LIMIT_LIMITS.ruleIdChars;
const MAX_PROGRESS_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_PROGRESS_RULES_RETURNED =
  PROGRESS_LIMIT_LIMITS.rulesReturned;
const MAX_PROGRESS_RULE_ID_CHARS =
  PROGRESS_LIMIT_LIMITS.ruleIdChars;
const MAX_PROGRESS_RULE_TEXT_CHARS = 512;
const MAX_QUICKPICK_LIMIT_RULES_RETURNED =
  QUICKPICK_LIMIT_LIMITS.rulesReturned;
const MAX_QUICKPICK_LIMIT_RULE_ID_CHARS =
  QUICKPICK_LIMIT_LIMITS.ruleIdChars;
const MAX_QUICKPICK_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_QUICKPICK_RULES_RETURNED =
  QUICKPICK_LIMIT_LIMITS.rulesReturned;
const MAX_QUICKPICK_RULE_ID_CHARS =
  QUICKPICK_LIMIT_LIMITS.ruleIdChars;
const MAX_QUICKPICK_RULE_TEXT_CHARS = 512;
const MAX_INPUTBOX_LIMIT_RULES_RETURNED =
  INPUTBOX_LIMIT_LIMITS.rulesReturned;
const MAX_INPUTBOX_LIMIT_RULE_ID_CHARS =
  INPUTBOX_LIMIT_LIMITS.ruleIdChars;
const MAX_INPUTBOX_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_INPUTBOX_RULES_RETURNED =
  INPUTBOX_LIMIT_LIMITS.rulesReturned;
const MAX_INPUTBOX_RULE_ID_CHARS =
  INPUTBOX_LIMIT_LIMITS.ruleIdChars;
const MAX_INPUTBOX_RULE_TEXT_CHARS = 512;
const MAX_STATUSBAR_LIMIT_RULES_RETURNED =
  STATUSBAR_LIMIT_LIMITS.rulesReturned;
const MAX_STATUSBAR_LIMIT_RULE_ID_CHARS =
  STATUSBAR_LIMIT_LIMITS.ruleIdChars;
const MAX_STATUSBAR_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_STATUSBAR_RULES_RETURNED =
  STATUSBAR_LIMIT_LIMITS.rulesReturned;
const MAX_STATUSBAR_RULE_ID_CHARS =
  STATUSBAR_LIMIT_LIMITS.ruleIdChars;
const MAX_STATUSBAR_RULE_TEXT_CHARS = 512;
const MAX_TREEVIEW_LIMIT_RULES_RETURNED =
  TREEVIEW_LIMIT_LIMITS.rulesReturned;
const MAX_TREEVIEW_LIMIT_RULE_ID_CHARS =
  TREEVIEW_LIMIT_LIMITS.ruleIdChars;
const MAX_TREEVIEW_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_TREEVIEW_RULES_RETURNED =
  TREEVIEW_LIMIT_LIMITS.rulesReturned;
const MAX_TREEVIEW_RULE_ID_CHARS =
  TREEVIEW_LIMIT_LIMITS.ruleIdChars;
const MAX_TREEVIEW_RULE_TEXT_CHARS = 512;
const MAX_WEBVIEW_LIMIT_RULES_RETURNED =
  WEBVIEW_LIMIT_LIMITS.rulesReturned;
const MAX_WEBVIEW_LIMIT_RULE_ID_CHARS =
  WEBVIEW_LIMIT_LIMITS.ruleIdChars;
const MAX_WEBVIEW_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_WEBVIEW_RULES_RETURNED =
  WEBVIEW_LIMIT_LIMITS.rulesReturned;
const MAX_WEBVIEW_RULE_ID_CHARS =
  WEBVIEW_LIMIT_LIMITS.ruleIdChars;
const MAX_WEBVIEW_RULE_TEXT_CHARS = 512;
const MAX_CONFIGURATION_SECRETS_LIMIT_RULES_RETURNED =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.rulesReturned;
const MAX_CONFIGURATION_SECRETS_LIMIT_RULE_ID_CHARS =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.ruleIdChars;
const MAX_CONFIGURATION_SECRETS_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_CONFIGURATION_SECRETS_RULES_RETURNED =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.rulesReturned;
const MAX_CONFIGURATION_SECRETS_RULE_ID_CHARS =
  CONFIGURATION_SECRETS_LIMIT_LIMITS.ruleIdChars;
const MAX_CONFIGURATION_SECRETS_RULE_TEXT_CHARS = 512;
const MAX_COMMAND_RULES_RETURNED =
  COMMAND_LIMIT_LIMITS.rulesReturned;
const MAX_COMMAND_RULE_ID_CHARS =
  COMMAND_LIMIT_LIMITS.ruleIdChars;
const MAX_COMMAND_LIMIT_RULES_RETURNED =
  COMMAND_LIMIT_LIMITS.rulesReturned;
const MAX_COMMAND_LIMIT_RULE_ID_CHARS =
  COMMAND_LIMIT_LIMITS.ruleIdChars;
const MAX_COMMAND_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_COMMAND_RULE_TEXT_CHARS = 512;
const MAX_KEYBINDING_SNIPPET_RULES_RETURNED =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.rulesReturned;
const MAX_KEYBINDING_SNIPPET_RULE_ID_CHARS =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.ruleIdChars;
const MAX_KEYBINDING_SNIPPET_LIMIT_RULES_RETURNED =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.rulesReturned;
const MAX_KEYBINDING_SNIPPET_LIMIT_RULE_ID_CHARS =
  KEYBINDING_SNIPPET_LIMIT_LIMITS.ruleIdChars;
const MAX_KEYBINDING_SNIPPET_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_KEYBINDING_SNIPPET_RULE_TEXT_CHARS = 512;
const MAX_THEME_ICON_RULES_RETURNED =
  THEME_ICON_LIMIT_LIMITS.rulesReturned;
const MAX_THEME_ICON_RULE_ID_CHARS =
  THEME_ICON_LIMIT_LIMITS.ruleIdChars;
const MAX_THEME_ICON_LIMIT_RULES_RETURNED =
  THEME_ICON_LIMIT_LIMITS.rulesReturned;
const MAX_THEME_ICON_LIMIT_RULE_ID_CHARS =
  THEME_ICON_LIMIT_LIMITS.ruleIdChars;
const MAX_THEME_ICON_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_THEME_ICON_RULE_TEXT_CHARS = 512;
const MAX_EDITOR_OPERATION_RULES_RETURNED =
  EDITOR_OPERATION_LIMIT_LIMITS.rulesReturned;
const MAX_EDITOR_OPERATION_RULE_ID_CHARS =
  EDITOR_OPERATION_LIMIT_LIMITS.ruleIdChars;
const MAX_EDITOR_OPERATION_RULE_TEXT_CHARS = 512;
const MAX_TAB_WORKSPACE_LIMIT_RULES_RETURNED =
  TAB_WORKSPACE_LIMIT_LIMITS.rulesReturned;
const MAX_TAB_WORKSPACE_LIMIT_RULE_ID_CHARS =
  TAB_WORKSPACE_LIMIT_LIMITS.ruleIdChars;
const MAX_TAB_WORKSPACE_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_TAB_WORKSPACE_RULES_RETURNED =
  TAB_WORKSPACE_LIMIT_LIMITS.rulesReturned;
const MAX_TAB_WORKSPACE_RULE_ID_CHARS =
  TAB_WORKSPACE_LIMIT_LIMITS.ruleIdChars;
const MAX_TAB_WORKSPACE_RULE_TEXT_CHARS = 512;
const MAX_WORKBENCH_OPERATION_RULES_RETURNED =
  WORKBENCH_OPERATION_LIMIT_LIMITS.rulesReturned;
const MAX_WORKBENCH_OPERATION_RULE_ID_CHARS =
  WORKBENCH_OPERATION_LIMIT_LIMITS.ruleIdChars;
const MAX_WORKBENCH_OPERATION_LIMIT_RULES_RETURNED =
  WORKBENCH_OPERATION_LIMIT_LIMITS.rulesReturned;
const MAX_WORKBENCH_OPERATION_LIMIT_RULE_ID_CHARS =
  WORKBENCH_OPERATION_LIMIT_LIMITS.ruleIdChars;
const MAX_WORKBENCH_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_WORKBENCH_OPERATION_RULE_TEXT_CHARS = 512;
const MAX_PERMISSION_LIMIT_RULES_RETURNED =
  PERMISSION_LIMIT_LIMITS.rulesReturned;
const MAX_PERMISSION_LIMIT_RULE_ID_CHARS = PERMISSION_LIMIT_LIMITS.ruleIdChars;
const MAX_PERMISSION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_MANIFEST_LIMIT_RULES_RETURNED =
  MANIFEST_LIMIT_LIMITS.rulesReturned;
const MAX_MANIFEST_LIMIT_RULE_ID_CHARS = MANIFEST_LIMIT_LIMITS.ruleIdChars;
const MAX_MANIFEST_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_COMPATIBILITY_LIMIT_RULES_RETURNED =
  COMPATIBILITY_LIMIT_LIMITS.rulesReturned;
const MAX_COMPATIBILITY_LIMIT_RULE_ID_CHARS =
  COMPATIBILITY_LIMIT_LIMITS.ruleIdChars;
const MAX_COMPATIBILITY_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_ACTIVATION_LIMIT_RULES_RETURNED =
  ACTIVATION_LIMIT_LIMITS.rulesReturned;
const MAX_ACTIVATION_LIMIT_RULE_ID_CHARS =
  ACTIVATION_LIMIT_LIMITS.ruleIdChars;
const MAX_ACTIVATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_ISOLATION_LIMIT_RULES_RETURNED =
  ISOLATION_LIMIT_LIMITS.rulesReturned;
const MAX_ISOLATION_LIMIT_RULE_ID_CHARS =
  ISOLATION_LIMIT_LIMITS.ruleIdChars;
const MAX_ISOLATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_STARTUP_LIMIT_RULES_RETURNED =
  STARTUP_LIMIT_LIMITS.rulesReturned;
const MAX_STARTUP_LIMIT_RULE_ID_CHARS =
  STARTUP_LIMIT_LIMITS.ruleIdChars;
const MAX_STARTUP_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_RESPONSE_LIMIT_RULES_RETURNED =
  RESPONSE_LIMIT_LIMITS.rulesReturned;
const MAX_RESPONSE_LIMIT_RULE_ID_CHARS =
  RESPONSE_LIMIT_LIMITS.ruleIdChars;
const MAX_RESPONSE_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_STORAGE_LIMIT_RULES_RETURNED =
  STORAGE_LIMIT_LIMITS.rulesReturned;
const MAX_STORAGE_LIMIT_RULE_ID_CHARS =
  STORAGE_LIMIT_LIMITS.ruleIdChars;
const MAX_STORAGE_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_FILE_OPERATION_LIMIT_RULES_RETURNED =
  FILE_OPERATION_LIMIT_LIMITS.rulesReturned;
const MAX_FILE_OPERATION_LIMIT_RULE_ID_CHARS =
  FILE_OPERATION_LIMIT_LIMITS.ruleIdChars;
const MAX_FILE_OPERATION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_SEARCH_LIMIT_RULES_RETURNED =
  SEARCH_REPLACE_LIMIT_LIMITS.rulesReturned;
const MAX_SEARCH_LIMIT_RULE_ID_CHARS =
  SEARCH_REPLACE_LIMIT_LIMITS.ruleIdChars;
const MAX_SEARCH_REPLACE_LIMIT_RULES_RETURNED =
  SEARCH_REPLACE_LIMIT_LIMITS.rulesReturned;
const MAX_SEARCH_REPLACE_LIMIT_RULE_ID_CHARS =
  SEARCH_REPLACE_LIMIT_LIMITS.ruleIdChars;
const MAX_SEARCH_REPLACE_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_SEARCH_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_LANGUAGE_FEATURE_LIMIT_RULES_RETURNED =
  LANGUAGE_FEATURE_LIMIT_LIMITS.rulesReturned;
const MAX_LANGUAGE_FEATURE_LIMIT_RULE_ID_CHARS =
  LANGUAGE_FEATURE_LIMIT_LIMITS.ruleIdChars;
const MAX_LANGUAGE_FEATURE_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_DIAGNOSTIC_LIMIT_RULES_RETURNED =
  DIAGNOSTIC_LIMIT_LIMITS.rulesReturned;
const MAX_DIAGNOSTIC_LIMIT_RULE_ID_CHARS =
  DIAGNOSTIC_LIMIT_LIMITS.ruleIdChars;
const MAX_DIAGNOSTIC_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_TASK_EXECUTION_LIMIT_RULES_RETURNED =
  TASK_EXECUTION_LIMIT_LIMITS.rulesReturned;
const MAX_TASK_EXECUTION_LIMIT_RULE_ID_CHARS =
  TASK_EXECUTION_LIMIT_LIMITS.ruleIdChars;
const MAX_TASK_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_DEBUG_EXECUTION_LIMIT_RULES_RETURNED =
  DEBUG_EXECUTION_LIMIT_LIMITS.rulesReturned;
const MAX_DEBUG_EXECUTION_LIMIT_RULE_ID_CHARS =
  DEBUG_EXECUTION_LIMIT_LIMITS.ruleIdChars;
const MAX_DEBUG_EXECUTION_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_TERMINAL_LIMIT_RULES_RETURNED =
  TERMINAL_LIMIT_LIMITS.rulesReturned;
const MAX_TERMINAL_LIMIT_RULE_ID_CHARS =
  TERMINAL_LIMIT_LIMITS.ruleIdChars;
const MAX_TERMINAL_LIMIT_RULE_TEXT_CHARS = 512;
const MAX_OUTPUT_LIMIT_RULES_RETURNED =
  OUTPUT_LIMIT_LIMITS.rulesReturned;
const MAX_OUTPUT_LIMIT_RULE_ID_CHARS =
  OUTPUT_LIMIT_LIMITS.ruleIdChars;
const MAX_OUTPUT_LIMIT_RULE_TEXT_CHARS = 512;
const WORKBENCH_OPERATION_WINDOW_MS = WORKBENCH_LIMITS.operationWindowMs;
const APPEARANCE_LOCAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const HEX_COLOR_PATTERN =
  /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const TOKEN_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const ICON_EXTENSION_PATTERN = /^[a-z0-9][a-z0-9._+-]{0,63}$/;
// 💡 画面色・エディタ色の許可キーと外部リソース指定は共有カタログが正本。
const THEME_COLOR_KEYS = new Set(THEME_COLOR_KEY_LIST);
const EDITOR_COLOR_KEYS = new Set(EDITOR_COLOR_KEY_LIST);
// 💡 本体が使うキー。正規化後の形で、拡張の登録を受け付けない。
// 💡 正本は共有カタログで、meta 形も同じく予約する。
const RESERVED_KEYBINDINGS = new Set(
  builtinKeybindingInfos().flatMap((binding) =>
    binding.key.startsWith("ctrl+")
      ? [binding.key, `meta+${binding.key.slice("ctrl+".length)}`]
      : [binding.key],
  ),
);
const KEYBINDING_MODIFIERS: Record<string, string> = {
  ctrl: "ctrl",
  control: "ctrl",
  alt: "alt",
  option: "alt",
  shift: "shift",
  meta: "meta",
  cmd: "meta",
  command: "meta",
};
const KEYBINDING_NAMED_KEYS = new Set([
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

const running = new Map<string, RunningExtension>();
let nextQuickPickRequestId = 1;
let nextInputBoxRequestId = 1;
let nextProgressId = 1;
let nextNotificationId = 1;
let nextEditorRequestId = 1;
const lastErrors = new Map<string, string>();

/** 💡 拡張の同一性キー。同じ ID でもスコープが違えば別物として扱う。 */
export function extensionKey(
  scope: "user" | "workspace",
  id: string,
): string {
  return `${scope}:${id}`;
}

async function readEnabledFile(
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
const enabledWriteQueues = new Map<string, Promise<unknown>>();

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

function hostScriptPath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const built = path.join(here, "extension-host.js");
  if (existsSync(built)) return built;
  return path.join(here, "extension-host.ts");
}

function pushLog(entry: RunningExtension, text: string): void {
  entry.logs.push(text.slice(0, MAX_LOG_CHARS));
  if (entry.logs.length > MAX_LOGS) entry.logs.shift();
}

function requireCapability(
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
function requireStorage(entry: RunningExtension): ExtensionStorage {
  if (entry.storage === null) {
    throw new Error("この環境では拡張の設定・秘密情報保管を利用できません。");
  }
  return entry.storage;
}

function requireServices(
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
function requireOwnedTerminal(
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
function requireOwnedStatusBarItem(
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
function sanitizeStatusBarText(value: unknown, maxChars: number): string {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .slice(0, maxChars);
}

/**
 * 💡 クリックで実行できるのは、マニフェスト宣言済みで `commands`
 * 💡 権限も宣言したコマンドだけ。それ以外は拒否する（fail-closed）。
 */
function asDeclaredCommand(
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

function asStatusBarCommand(
  entry: RunningExtension,
  value: unknown,
): string | null {
  if (value === undefined || value === null || value === "") return null;
  return asDeclaredCommand(entry, value, "ステータスバー項目");
}

/** 💡 通知ボタンを検証する。コマンドは宣言済みのものだけ受け付ける。 */
function asNotificationActions(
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
function settleNotification(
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
function requireOwnedOutputChannel(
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
function notifyOutputChange(entry: RunningExtension): void {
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
function sanitizeOutputText(value: unknown): string {
  return String(value ?? "").replace(
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,
    " ",
  );
}

/** 💡 出力本文を上限内に収める。超過分は古い行から落とす。 */
function trimOutputText(text: string): string {
  if (text.length <= MAX_OUTPUT_TEXT_CHARS) return text;
  const cut = text.slice(text.length - MAX_OUTPUT_TEXT_CHARS);
  const newline = cut.indexOf("\n");
  return newline === -1 ? cut : cut.slice(newline + 1);
}


/** 💡 自分が作成したツリービューだけを操作できるようにする。 */
function requireOwnedTreeView(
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
function publicTreeItem(item: StoredExtensionTreeItem): ExtensionTreeItem {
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

function publicTreeView(view: StoredExtensionTreeView): ExtensionTreeView {
  return {
    id: view.id,
    title: view.title,
    visible: view.visible,
    items: view.items.map(publicTreeItem),
  };
}

/** 💡 ツリービューの現在形を所有ウィンドウへ知らせる。 */
function notifyTreeViewChange(entry: RunningExtension): void {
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
function asTreeItems(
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
function findTreeItem(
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
function requireOwnedWebviewPanel(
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
function notifyWebviewChange(entry: RunningExtension): void {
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
const WEBVIEW_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; " +
  "style-src 'unsafe-inline'; img-src data:; font-src data:; " +
  "media-src data:; connect-src 'none'; form-action 'none'; " +
  "base-uri 'none'; frame-src 'none'; object-src 'none'";

// 💡 Webview 内へ組み込むブリッジ。親ウィンドウとのメッセージ交換は
// 💡 印つきの形だけを通し、リンク遷移とフォーム送信は止める。
// 💡 Node アクセスや親 DOM への経路は一切渡さない。
const WEBVIEW_BRIDGE = `<script>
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

function escapeWebviewTitle(title: string): string {
  return title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 💡 拡張が渡した本文断片を、CSP とブリッジつきの文書へ組み立てる。
 * 💡 HTML の上限はここで検証し、超えたら拒否する（fail-closed）。
 */
function asWebviewDocument(title: string, value: unknown): string {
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
function asWebviewMessage(value: unknown): unknown {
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
function checkWebviewMessageRate(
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
function asGlobMatcher(value: unknown): { pattern: string; matcher: RegExp } {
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
function requireOwnedFileWatcher(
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
function asMaxResults(value: unknown): number {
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
function requireOwnedDiagnosticCollection(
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
function notifyDiagnosticsChange(entry: RunningExtension): void {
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
async function asWorkspaceRelativePath(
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
async function asDiagnosticRelativePath(
  entry: RunningExtension,
  value: unknown,
): Promise<string> {
  return asWorkspaceRelativePath(entry, value, "診断情報");
}

function asDiagnosticPosition(value: unknown, label: string): number {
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
function asDiagnostics(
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
function requireOwnedLanguageProvider(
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
function notifyLanguageProvidersChange(entry: RunningExtension): void {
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
function asLanguageProviderKind(
  value: unknown,
): ExtensionLanguageProviderKind {
  if (value !== "completion" && value !== "hover" && value !== "definition") {
    throw new Error("言語機能の種類が不正です。");
  }
  return value;
}

/** 💡 対象言語IDの一覧を検証する。`*` は全言語を表す。 */
function asLanguageIds(value: unknown): string[] {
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
function asTriggerCharacters(value: unknown): string[] {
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
const COMPLETION_KIND_NAMES = [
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

function asCompletionKind(value: unknown): string {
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
function asCompletionItems(value: unknown): ExtensionCompletionItem[] {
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
function asLanguageRange(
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
function asHover(value: unknown): ExtensionHover | null {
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
async function asDefinitionLocations(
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
function requireOwnedTaskProvider(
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
function notifyTaskProvidersChange(entry: RunningExtension): void {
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
function asTaskType(value: unknown): ExtensionTaskType {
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
function requireOwnedDebugConfigurationProvider(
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
function notifyDebugConfigurationProvidersChange(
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
function asDebugConfigurationType(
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
function requireOwnedSnippetRegistration(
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
function notifySnippetsChange(entry: RunningExtension): void {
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
function asSnippets(value: unknown): ExtensionSnippet[] {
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
function requireOwnedKeybindingRegistration(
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
function publicKeybindingRegistration(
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
function notifyKeybindingsChange(entry: RunningExtension): void {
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
function asKeybindingKey(value: unknown, allowReserved = false): string {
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
function asKeybindings(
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
function requireOwnedColorThemeRegistration(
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
function publicColorThemeRegistration(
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
function notifyColorThemesChange(entry: RunningExtension): void {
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
function requireOwnedIconThemeRegistration(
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
function publicIconThemeRegistration(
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
function notifyIconThemesChange(entry: RunningExtension): void {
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
function rejectAppearanceFields(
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
function asAppearanceLabel(value: unknown, label: string): string {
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
function asHexColor(value: unknown, label: string): string {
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
function asColorMap(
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
function asTokenColors(value: unknown): ExtensionTokenColor[] {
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
function asColorThemes(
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
function asIconAssociations(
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

/** 💡 アイコンテーマ内のアイコン配列を検証する。 */
function asFileIcons(value: unknown): ExtensionFileIcon[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_ICONS_PER_THEME
  ) {
    throw new Error(
      `アイコンは1〜${MAX_ICONS_PER_THEME}件で指定してください。`,
    );
  }
  const ids = new Set<string>();
  const associations = new Set<string>();
  let defaultFiles = 0;
  let defaultFolders = 0;
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("アイコンには id と glyph が必要です。");
    }
    const record = item as Record<string, unknown>;
    rejectAppearanceFields(
      record,
      [
        "id",
        "label",
        "glyph",
        "color",
        "extensions",
        "fileNames",
        "languages",
        "folder",
        "defaultFile",
        "defaultFolder",
      ],
      "アイコン",
    );
    if (
      typeof record.id !== "string" ||
      !APPEARANCE_LOCAL_ID_PATTERN.test(record.id)
    ) {
      throw new Error("アイコンの id が不正です。");
    }
    if (ids.has(record.id)) {
      throw new Error(`アイコンの id が重なっています: ${record.id}`);
    }
    ids.add(record.id);
    if (typeof record.glyph !== "string") {
      throw new Error("アイコンの glyph が不正です。");
    }
    const glyph = record.glyph.trim();
    if (
      glyph === "" ||
      [...glyph].length > MAX_ICON_GLYPH_CODE_POINTS ||
      /[\u0000-\u001f\u007f<>&"'`\\/]/.test(glyph)
    ) {
      throw new Error("アイコンの glyph が不正です。");
    }
    for (const field of ["folder", "defaultFile", "defaultFolder"]) {
      if (record[field] !== undefined && typeof record[field] !== "boolean") {
        throw new Error(`アイコンの ${field} が不正です。`);
      }
    }
    const folder = record.folder === true;
    const defaultFile = record.defaultFile === true;
    const defaultFolder = record.defaultFolder === true;
    if (defaultFile && folder) {
      throw new Error("既定ファイルアイコンは folder にできません。");
    }
    if (defaultFolder && !folder) {
      throw new Error("既定フォルダーアイコンには folder: true が必要です。");
    }
    if (defaultFile) defaultFiles += 1;
    if (defaultFolder) defaultFolders += 1;
    if (defaultFiles > 1 || defaultFolders > 1) {
      throw new Error("既定アイコンはファイル・フォルダーとも1件までです。");
    }
    const extensions = asIconAssociations(record.extensions, "extensions");
    const fileNames = asIconAssociations(record.fileNames, "fileNames");
    const languages = asIconAssociations(record.languages, "languages");
    if (folder && (extensions.length > 0 || languages.length > 0)) {
      throw new Error(
        "フォルダーアイコンには extensions / languages を指定できません。",
      );
    }
    for (const [kind, values] of [
      ["extension", extensions],
      ["fileName", fileNames],
      ["language", languages],
    ] as const) {
      for (const association of values) {
        const key = `${folder ? "folder" : "file"}:${kind}:${
          kind === "fileName" ? association.toLowerCase() : association
        }`;
        if (associations.has(key)) {
          throw new Error(
            `アイコンの対応付けが重なっています: ${association}`,
          );
        }
        associations.add(key);
      }
    }
    return {
      id: record.id,
      label:
        record.label === undefined
          ? record.id
          : asAppearanceLabel(record.label, "アイコン"),
      glyph,
      color:
        record.color === undefined
          ? ""
          : asHexColor(record.color, "アイコンの color"),
      extensions,
      fileNames,
      languages,
      folder,
      defaultFile,
      defaultFolder,
    };
  });
}

/**
 * 💡 アイコンテーマの配列を検証する。id はスコープ＋拡張IDで
 * 💡 名前空間化し、同じ拡張内での重なりを拒否する。
 */
function asIconThemes(
  entry: RunningExtension,
  value: unknown,
): ExtensionIconTheme[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_ICON_THEMES_PER_REGISTRATION
  ) {
    throw new Error(
      `アイコンテーマは1〜${MAX_ICON_THEMES_PER_REGISTRATION}件で指定してください。`,
    );
  }
  const existing = new Set<string>();
  for (const registration of entry.iconThemeRegistrations.values()) {
    for (const theme of registration.themes) existing.add(theme.id);
  }
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("アイコンテーマには id と label と icons が必要です。");
    }
    const record = item as Record<string, unknown>;
    rejectAppearanceFields(record, ["id", "label", "icons"], "アイコンテーマ");
    if (
      typeof record.id !== "string" ||
      !APPEARANCE_LOCAL_ID_PATTERN.test(record.id)
    ) {
      throw new Error("アイコンテーマの id が不正です。");
    }
    const id = `extension:${entry.info.scope}:${entry.info.id}:${record.id}`;
    if (existing.has(id)) {
      throw new Error(`アイコンテーマの id が重なっています: ${record.id}`);
    }
    existing.add(id);
    return {
      id,
      label: asAppearanceLabel(record.label, "アイコンテーマ"),
      icons: asFileIcons(record.icons),
    };
  });
}

/**
 * 💡 実行形をアプリ側で決めるため、コマンド・作業フォルダー・
 * 💡 環境変数・シェル等の指定は受け付けない（黙って無視もしない）。
 */
function rejectExecutionFields(
  record: Record<string, unknown>,
  label: string,
): void {
  for (const field of ["command", "cwd", "env", "shell", "launch"]) {
    if (record[field] !== undefined) {
      throw new Error(
        `${label}では ${field} を指定できません。実行形はアプリが決めます。`,
      );
    }
  }
}

/** 💡 提供された表示名を検証する。省略時は既定名を使う。 */
function asProvidedLabel(
  value: unknown,
  fallback: string,
  label: string,
): string {
  if (value === undefined) return fallback;
  if (typeof value !== "string") {
    throw new Error(`${label}の名前が不正です。`);
  }
  const text = sanitizeStatusBarText(value, MAX_PROVIDED_LABEL_CHARS).trim();
  if (text === "") {
    throw new Error(`${label}の名前が不正です。`);
  }
  return text;
}

/** 💡 提供された説明文を検証する。表示文字列として上限で切る。 */
function asProvidedDetail(value: unknown, label: string): string {
  if (value === undefined) return "";
  if (typeof value !== "string") {
    throw new Error(`${label}の detail が不正です。`);
  }
  return sanitizeStatusBarText(value, MAX_PROVIDED_DETAIL_CHARS);
}

/** 💡 プログラムへ渡す引数を検証する。件数と文字数に上限を設ける。 */
function asProvidedTaskArgs(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_PROVIDED_TASK_ARGS) {
    throw new Error(
      `タスクの引数は最大 ${MAX_PROVIDED_TASK_ARGS} 件までです。`,
    );
  }
  return value.map((arg) => {
    if (
      typeof arg !== "string" ||
      arg.length > MAX_PROVIDED_TASK_ARG_CHARS ||
      /[\u0000-\u001f\u007f]/.test(arg)
    ) {
      throw new Error("タスクの引数が不正です。");
    }
    return arg;
  });
}

/**
 * 💡 タスク定義の配列を検証する。形はプロバイダーの種類で決まり、
 * 💡 プログラムのパスはワークスペース境界を通す。1件でも不正なら
 * 💡 プロバイダー全体を拒否する（fail-closed）。
 */
async function asProvidedTasks(
  entry: RunningExtension,
  provider: ExtensionTaskProvider,
  value: unknown,
): Promise<StoredExtensionProvidedTask[]> {
  if (value === null || value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length > MAX_PROVIDED_TASKS_PER_PROVIDER
  ) {
    throw new Error(
      `タスクはプロバイダーごとに最大 ${MAX_PROVIDED_TASKS_PER_PROVIDER} 件までです。`,
    );
  }
  const tasks: StoredExtensionProvidedTask[] = [];
  for (const [index, item] of value.entries()) {
    if (typeof item !== "object" || item === null) {
      throw new Error("タスク定義の形式が不正です。");
    }
    const record = item as Record<string, unknown>;
    rejectExecutionFields(record, "タスク");
    let taskLabel: string | null = null;
    let script: string | null = null;
    let program: string | null = null;
    let args: string[] = [];
    let fallbackLabel: string;
    if (provider.type === "workspace") {
      if (record.args !== undefined) {
        throw new Error("workspace タスクでは args を指定できません。");
      }
      if (
        typeof record.taskLabel !== "string" ||
        record.taskLabel === "" ||
        record.taskLabel.length > TASK_EXECUTION_LIMITS.taskLabelChars ||
        /[\u0000-\u001f\u007f]/.test(record.taskLabel)
      ) {
        throw new Error(
          "workspace タスクには .touwa/tasks.json の taskLabel が必要です。",
        );
      }
      taskLabel = record.taskLabel;
      fallbackLabel = taskLabel;
    } else if (provider.type === "npm") {
      if (record.args !== undefined) {
        throw new Error("npm タスクでは args を指定できません。");
      }
      if (
        typeof record.script !== "string" ||
        !NPM_SCRIPT_PATTERN.test(record.script)
      ) {
        throw new Error("npm タスクにはスクリプト名 script が必要です。");
      }
      script = record.script;
      fallbackLabel = `npm: ${script}`;
    } else {
      program = await asWorkspaceRelativePath(
        entry,
        record.program,
        "タスク",
      );
      const extensions = TASK_PROGRAM_EXTENSIONS[provider.type] ?? [];
      if (!extensions.includes(path.extname(program).toLowerCase())) {
        throw new Error(
          `${provider.type} タスクの program は ${extensions.join(" / ")} のファイルで指定してください。`,
        );
      }
      args = asProvidedTaskArgs(record.args);
      fallbackLabel = `${provider.type}: ${program}`;
    }
    tasks.push({
      id: `${provider.id}-${index}`,
      extensionId: entry.info.id,
      scope: entry.info.scope,
      type: provider.type,
      label: asProvidedLabel(record.label, fallbackLabel, "タスク"),
      detail: asProvidedDetail(record.detail, "タスク"),
      taskLabel,
      script,
      program,
      args,
    });
  }
  return tasks;
}

/**
 * 💡 デバッグ構成の配列を検証する。形はプロバイダーの種類で決まり、
 * 💡 プログラムのパスはワークスペース境界を通す。1件でも不正なら
 * 💡 プロバイダー全体を拒否する（fail-closed）。
 */
async function asProvidedDebugConfigurations(
  entry: RunningExtension,
  provider: ExtensionDebugConfigurationProvider,
  value: unknown,
): Promise<StoredExtensionProvidedDebugConfiguration[]> {
  if (value === null || value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length > MAX_PROVIDED_DEBUG_CONFIGURATIONS_PER_PROVIDER
  ) {
    throw new Error(
      `デバッグ構成はプロバイダーごとに最大 ${MAX_PROVIDED_DEBUG_CONFIGURATIONS_PER_PROVIDER} 件までです。`,
    );
  }
  const configurations: StoredExtensionProvidedDebugConfiguration[] = [];
  for (const [index, item] of value.entries()) {
    if (typeof item !== "object" || item === null) {
      throw new Error("デバッグ構成の形式が不正です。");
    }
    const record = item as Record<string, unknown>;
    rejectExecutionFields(record, "デバッグ構成");
    if (record.args !== undefined) {
      throw new Error("デバッグ構成では args を指定できません。");
    }
    const program = await asWorkspaceRelativePath(
      entry,
      record.program,
      "デバッグ構成",
    );
    let adapterId: string | null = null;
    if (provider.type === "adapter") {
      if (
        typeof record.adapter !== "string" ||
        !DEBUG_ADAPTER_ID_PATTERN.test(record.adapter)
      ) {
        throw new Error(
          "adapter デバッグ構成には .touwa/debug.json の adapter id が必要です。",
        );
      }
      adapterId = record.adapter;
      if (path.extname(program) === "") {
        throw new Error(
          "adapter デバッグ構成の program には拡張子が必要です。",
        );
      }
    } else {
      if (record.adapter !== undefined) {
        throw new Error(
          `${provider.type} デバッグ構成では adapter を指定できません。`,
        );
      }
      const extensions = DEBUG_PROGRAM_EXTENSIONS[provider.type] ?? [];
      if (!extensions.includes(path.extname(program).toLowerCase())) {
        throw new Error(
          `${provider.type} デバッグ構成の program は ${extensions.join(" / ")} のファイルで指定してください。`,
        );
      }
    }
    configurations.push({
      id: `${provider.id}-${index}`,
      extensionId: entry.info.id,
      scope: entry.info.scope,
      type: provider.type,
      name: asProvidedLabel(
        record.name,
        `${provider.type}: ${program}`,
        "デバッグ構成",
      ),
      detail: asProvidedDetail(record.detail, "デバッグ構成"),
      program,
      adapterId,
    });
  }
  return configurations;
}

/**
 * 💡 プロバイダーを1件呼び、応答を待つ。頻度と応答時間に上限を
 * 💡 設け、失敗は呼び出し側で結果から外す。
 */
async function requestProvidedWork(
  entry: RunningExtension,
  kind: "tasks" | "debugConfigurations",
  providerId: string,
): Promise<unknown> {
  const now = Date.now();
  entry.providedWorkRequestTimes = entry.providedWorkRequestTimes.filter(
    (time) => now - time < PROVIDED_WORK_WINDOW_MS,
  );
  if (
    entry.providedWorkRequestTimes.length >=
    MAX_PROVIDED_WORK_REQUESTS_PER_WINDOW
  ) {
    throw new Error("タスク・デバッグ構成の取得が頻繁すぎます。");
  }
  entry.providedWorkRequestTimes.push(now);
  return new Promise<unknown>((resolve, reject) => {
    const requestId = entry.nextRequestId;
    entry.nextRequestId += 1;
    const timer = setTimeout(() => {
      entry.pendingInvokes.delete(requestId);
      reject(
        new Error("タスク・デバッグ構成の応答がタイムアウトしました。"),
      );
    }, PROVIDED_WORK_TIMEOUT_MS);
    entry.pendingInvokes.set(requestId, { resolve, reject, timer });
    try {
      entry.child.send({
        type: "providedWorkRequest",
        requestId,
        providerId,
        kind,
      });
    } catch (error) {
      entry.pendingInvokes.delete(requestId);
      clearTimeout(timer);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

/** 💡 クイックピック候補を検証する。value は単純な値だけ受け付ける。 */
function asQuickPickItems(
  value: unknown,
): (ExtensionQuickPickItem & {
  value: string | number | boolean | null;
})[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_QUICK_PICK_ITEMS
  ) {
    throw new Error(
      `クイックピックの候補は1〜${MAX_QUICK_PICK_ITEMS}件で指定してください。`,
    );
  }
  return value.map((item) => {
    const record =
      typeof item === "string"
        ? { label: item }
        : typeof item === "object" && item !== null
          ? (item as Record<string, unknown>)
          : null;
    if (record === null || typeof record.label !== "string") {
      throw new Error("クイックピックの候補には label が必要です。");
    }
    const label = sanitizeStatusBarText(
      record.label,
      MAX_QUICK_PICK_LABEL_CHARS,
    ).trim();
    if (label === "") {
      throw new Error("クイックピックの候補には label が必要です。");
    }
    const rawValue = record.value === undefined ? label : record.value;
    if (
      rawValue !== null &&
      typeof rawValue !== "boolean" &&
      typeof rawValue !== "number" &&
      typeof rawValue !== "string"
    ) {
      throw new Error(
        "クイックピックの value は文字列・数値・真偽値・null だけを指定できます。",
      );
    }
    if (
      (typeof rawValue === "string" &&
        rawValue.length > MAX_QUICK_PICK_VALUE_CHARS) ||
      (typeof rawValue === "number" && !Number.isFinite(rawValue))
    ) {
      throw new Error("クイックピックの value が不正です。");
    }
    return {
      label,
      description: sanitizeStatusBarText(
        record.description,
        MAX_QUICK_PICK_DESCRIPTION_CHARS,
      ),
      detail: sanitizeStatusBarText(
        record.detail,
        MAX_QUICK_PICK_DETAIL_CHARS,
      ),
      value: rawValue,
    };
  });
}

/** 💡 表示中のクイックピックを閉じ、待っている拡張へ結果を返す。 */
function settleQuickPick(
  entry: RunningExtension,
  result: unknown,
): boolean {
  const pending = entry.pendingQuickPick;
  if (pending === null) return false;
  entry.pendingQuickPick = null;
  clearTimeout(pending.timer);
  try {
    entry.onQuickPick?.(null);
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
  pending.resolve(result);
  return true;
}


/** 💡 表示中の入力ボックスを閉じ、待っている拡張へ結果を返す。 */
function settleInputBox(
  entry: RunningExtension,
  result: unknown,
): boolean {
  const pending = entry.pendingInputBox;
  if (pending === null) return false;
  entry.pendingInputBox = null;
  clearTimeout(pending.timer);
  try {
    entry.onInputBox?.(null);
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
  pending.resolve(result);
  return true;
}

/** 💡 同じウィンドウでモーダル（クイックピック／入力ボックス）が表示中か。 */
function modalBusy(ownerId: number): boolean {
  for (const other of running.values()) {
    if (
      other.ownerId === ownerId &&
      (other.pendingQuickPick !== null || other.pendingInputBox !== null)
    ) {
      return true;
    }
  }
  return false;
}

/** 💡 自分が開始した進捗表示だけを操作できるようにする。 */
function requireOwnedProgress(
  entry: RunningExtension,
  id: unknown,
): ExtensionProgressItem {
  const item =
    typeof id === "number" ? entry.progressItems.get(id) : undefined;
  if (item === undefined) {
    throw new Error("この拡張が開始した進捗表示ではありません。");
  }
  return item;
}

/** 💡 所有ウィンドウの進捗表示一覧を配信する。 */
function notifyProgress(ownerId: number): void {
  const items: ExtensionProgressItem[] = [];
  let callback: RunningExtension["onProgress"] = null;
  for (const entry of running.values()) {
    if (entry.ownerId !== ownerId) continue;
    if (callback === null) callback = entry.onProgress;
    for (const item of entry.progressItems.values()) {
      items.push({ ...item });
    }
  }
  try {
    callback?.(items);
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 ステータスバー項目の現在形を所有ウィンドウへ知らせる。 */
function notifyStatusBarChange(entry: RunningExtension): void {
  try {
    entry.onStatusBarChange({
      extensionId: entry.info.id,
      scope: entry.info.scope,
      items: [...entry.statusBarItems.values()].map((item) => ({
        ...item,
      })),
    });
  } catch {
    // 💡 所有ウィンドウが閉じている場合はそのまま進む。
  }
}

/** 💡 購読できるイベント種別だけを受け付ける（fail-closed）。 */
function asExtensionEventType(value: unknown): ExtensionEventType {
  if (typeof value !== "string" || !isKnownExtensionEventType(value)) {
    throw new Error(`購読できないイベントです: ${String(value)}`);
  }
  return value;
}

/** 💡 ブレークポイント配列を本体と同じ上限で検証する。 */
function asBreakpoints(value: unknown): ExtensionBreakpoint[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_BREAKPOINTS) {
    throw new Error("ブレークポイントの指定が不正です。");
  }
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("ブレークポイントの指定が不正です。");
    }
    const record = item as Record<string, unknown>;
    if (
      typeof record.relativePath !== "string" ||
      record.relativePath === "" ||
      record.relativePath.length > MAX_PATH_CHARS ||
      typeof record.line !== "number" ||
      !Number.isInteger(record.line) ||
      record.line < 1 ||
      record.line > MAX_BREAKPOINT_LINE
    ) {
      throw new Error("ブレークポイントの指定が不正です。");
    }
    return { relativePath: record.relativePath, line: record.line };
  });
}

/**
 * 💡 拡張が作ったターミナルと、自分が開始したデバッグセッションを片付ける。
 * 💡 ステータスバー項目も消し、無効化・ホスト終了のどちらでも残さない。
 */
function cleanupEntryResources(entry: RunningExtension): void {
  // 💡 表示中のクイックピック・入力ボックスはキャンセルとして閉じる。
  settleQuickPick(entry, null);
  settleInputBox(entry, null);
  for (const notificationId of [...entry.pendingNotifications.keys()]) {
    settleNotification(entry, notificationId, null);
  }
  if (entry.outputChannels.size > 0) {
    entry.outputChannels.clear();
    notifyOutputChange(entry);
  }
  if (entry.treeViews.size > 0) {
    entry.treeViews.clear();
    notifyTreeViewChange(entry);
  }
  if (entry.webviewPanels.size > 0) {
    entry.webviewPanels.clear();
    entry.webviewMessageTimes.clear();
    notifyWebviewChange(entry);
  }
  if (entry.diagnosticCollections.size > 0) {
    entry.diagnosticCollections.clear();
    notifyDiagnosticsChange(entry);
  }
  if (entry.progressItems.size > 0) {
    entry.progressItems.clear();
    notifyProgress(entry.ownerId);
  }
  if (entry.statusBarItems.size > 0) {
    entry.statusBarItems.clear();
    notifyStatusBarChange(entry);
  }
  entry.eventSubscriptions.clear();
  entry.fileWatchers.clear();
  if (entry.languageProviders.size > 0) {
    entry.languageProviders.clear();
    notifyLanguageProvidersChange(entry);
  }
  entry.languageRequestTimes = [];
  if (entry.taskProviders.size > 0) {
    entry.taskProviders.clear();
    notifyTaskProvidersChange(entry);
  }
  entry.providedTasks.clear();
  // 💡 実行中の提供タスクは無効化・ホスト終了で止める。
  for (const label of entry.runningProvidedTasks.values()) {
    stopTask(label);
  }
  entry.runningProvidedTasks.clear();
  if (entry.debugConfigurationProviders.size > 0) {
    entry.debugConfigurationProviders.clear();
    notifyDebugConfigurationProvidersChange(entry);
  }
  entry.providedDebugConfigurations.clear();
  entry.providedWorkRequestTimes = [];
  if (entry.snippetRegistrations.size > 0) {
    entry.snippetRegistrations.clear();
    notifySnippetsChange(entry);
  }
  if (entry.keybindingRegistrations.size > 0) {
    entry.keybindingRegistrations.clear();
    notifyKeybindingsChange(entry);
  }
  if (entry.colorThemeRegistrations.size > 0) {
    entry.colorThemeRegistrations.clear();
    notifyColorThemesChange(entry);
  }
  if (entry.iconThemeRegistrations.size > 0) {
    entry.iconThemeRegistrations.clear();
    notifyIconThemesChange(entry);
  }
  entry.searchTimes = [];
  // 💡 応答待ちのエディタ操作は無効化・ホスト終了で打ち切る。
  for (const pending of entry.pendingEditorRequests.values()) {
    clearTimeout(pending.timer);
    pending.reject(
      new Error("拡張が停止したためエディタ操作を打ち切りました。"),
    );
  }
  entry.pendingEditorRequests.clear();
  entry.editorRequestTimes = [];
  // 💡 自分が開始したワークスペースタスクは無効化・ホスト終了で止める。
  entry.workbenchTasksDisposed = true;
  for (const label of entry.runningWorkbenchTasks.keys()) {
    stopTask(label);
  }
  entry.runningWorkbenchTasks.clear();
  entry.lastWorkbenchTaskResults.clear();
  entry.workbenchOperationTimes = [];
  const services = entry.services;
  if (services !== null) {
    for (const terminal of entry.terminals.values()) {
      try {
        services.disposeTerminal(terminal.id);
      } catch {
        // 💡 既に終了している場合はそのまま進む。
      }
    }
    if (entry.debugging) {
      entry.debugging = false;
      void services.stopDebugging().catch(() => false);
    }
  }
  entry.terminals.clear();
}

function requireWorkspaceRoot(entry: RunningExtension): string {
  if (entry.workspaceRoot === null) {
    throw new Error("ワークスペースが開かれていません。");
  }
  return entry.workspaceRoot;
}


/** 💡 エディタ範囲を検証する。行・列は1始まりで開始が終了以下。 */
function asEditorRange(
  value: unknown,
  label: string,
): ExtensionEditorRange {
  if (typeof value !== "object" || value === null) {
    throw new Error(`エディタ操作の ${label} が不正です。`);
  }
  const record = value as Record<string, unknown>;
  const range: ExtensionEditorRange = {
    startLine: record.startLine as number,
    startColumn: record.startColumn as number,
    endLine: record.endLine as number,
    endColumn: record.endColumn as number,
  };
  for (const position of Object.values(range)) {
    if (
      typeof position !== "number" ||
      !Number.isInteger(position) ||
      position < 1 ||
      position > MAX_EDITOR_POSITION
    ) {
      throw new Error(`エディタ操作の ${label} が不正です。`);
    }
  }
  if (
    range.startLine > range.endLine ||
    (range.startLine === range.endLine &&
      range.startColumn > range.endColumn)
  ) {
    throw new Error(`エディタ操作の ${label} の開始が終了より後です。`);
  }
  return range;
}

/** 💡 所有ウィンドウから返った選択範囲を検証する。不正なら null。 */
function asEditorSelection(
  value: unknown,
): ExtensionEditorSelection | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  let range: ExtensionEditorRange;
  try {
    range = asEditorRange(record, "selection");
  } catch {
    return null;
  }
  if (
    typeof record.text !== "string" ||
    record.text.length > MAX_EDITOR_TEXT_CHARS ||
    typeof record.textTruncated !== "boolean"
  ) {
    return null;
  }
  return { ...range, text: record.text, textTruncated: record.textTruncated };
}

/**
 * 💡 ワークスペース内の相対パスとして使える形か。絶対パス・ドライブ
 * 💡 指定・`..`・空要素・制御文字を含むものは受け付けない。
 */
function isWorkspaceRelativePath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value !== "" &&
    value.length <= MAX_PATH_CHARS &&
    !value.startsWith("/") &&
    !value.includes("\\") &&
    !/^[a-zA-Z]:/.test(value) &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(value) &&
    !value
      .split("/")
      .some((part) => part === "" || part === "." || part === "..")
  );
}

/** 💡 拡張が指定したタブ対象パスを検証する。不正なら例外。 */
function asTabRelativePath(value: unknown, label: string): string {
  if (!isWorkspaceRelativePath(value)) {
    throw new Error(
      `タブ操作の ${label} はワークスペース内の相対パスで指定してください。`,
    );
  }
  return value;
}

/** 💡 所有ウィンドウから返ったタブ情報を検証する。不正なら null。 */
function asTabInfo(value: unknown): ExtensionTabInfo | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (
    !isWorkspaceRelativePath(record.relativePath) ||
    typeof record.languageId !== "string" ||
    !LANGUAGE_ID_PATTERN.test(record.languageId) ||
    typeof record.isDirty !== "boolean" ||
    typeof record.isActive !== "boolean" ||
    typeof record.groupIndex !== "number" ||
    !Number.isInteger(record.groupIndex) ||
    record.groupIndex < 0 ||
    record.groupIndex > EDITOR_TAB_LIMIT_LIMITS.maxGroupIndex ||
    typeof record.tabIndex !== "number" ||
    !Number.isInteger(record.tabIndex) ||
    record.tabIndex < 0 ||
    record.tabIndex > MAX_EDITOR_POSITION
  ) {
    return null;
  }
  return {
    relativePath: record.relativePath,
    languageId: record.languageId,
    isDirty: record.isDirty,
    isActive: record.isActive,
    groupIndex: record.groupIndex,
    tabIndex: record.tabIndex,
  };
}

/** 💡 所有ウィンドウから返ったタブ一覧を検証する。不正なら空一覧。 */
function asTabsResult(value: unknown): ExtensionTabsResult {
  if (typeof value !== "object" || value === null) {
    return { tabs: [], truncated: false };
  }
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.tabs)) return { tabs: [], truncated: false };
  const tabs: ExtensionTabInfo[] = [];
  for (const entry of record.tabs.slice(0, MAX_TABS_RETURNED)) {
    const tab = asTabInfo(entry);
    if (tab === null) return { tabs: [], truncated: false };
    tabs.push(tab);
  }
  return {
    tabs,
    truncated:
      record.truncated === true || record.tabs.length > MAX_TABS_RETURNED,
  };
}

/** 💡 所有ウィンドウから返ったエディタ情報を検証する。不正なら null。 */
function asActiveEditor(value: unknown): ExtensionActiveEditor | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const relativePath = record.relativePath;
  if (!isWorkspaceRelativePath(relativePath)) {
    return null;
  }
  if (
    typeof record.languageId !== "string" ||
    !LANGUAGE_ID_PATTERN.test(record.languageId) ||
    typeof record.lineCount !== "number" ||
    !Number.isInteger(record.lineCount) ||
    record.lineCount < 1 ||
    record.lineCount > MAX_EDITOR_POSITION ||
    typeof record.isDirty !== "boolean"
  ) {
    return null;
  }
  const selection = asEditorSelection(record.selection);
  if (selection === null) return null;
  return {
    relativePath,
    languageId: record.languageId,
    lineCount: record.lineCount,
    isDirty: record.isDirty,
    selection,
  };
}

/**
 * 💡 エディタ操作を所有ウィンドウへ要求し、結果を待つ。対象は所有
 * 💡 ウィンドウの現在のエディタだけで、頻度・同時要求数・応答時間に
 * 💡 上限を設ける。編集はメモリ上のタブへの反映までで、ファイルへの
 * 💡 保存は利用者の保存操作（既存の境界検証を通る経路）に委ねる。
 */
function requestEditorOperation(
  entry: RunningExtension,
  kind: ExtensionEditorRequestKind,
  options: {
    capability: "editor" | "tabs" | "workbench.commands";
    text?: string | null;
    range?: ExtensionEditorRange | null;
    line?: number | null;
    relativePath?: string | null;
    column?: number | null;
    commandId?: string | null;
    allowNoWorkspace?: boolean;
  },
): Promise<unknown> {
  requireCapability(entry, options.capability);
  const workspaceRoot =
    options.allowNoWorkspace === true
      ? entry.workspaceRoot
      : requireWorkspaceRoot(entry);
  if (entry.onEditorRequest === null) {
    throw new Error("この環境ではエディタ操作を利用できません。");
  }
  if (
    entry.pendingEditorRequests.size >=
    MAX_PENDING_EDITOR_REQUESTS_PER_EXTENSION
  ) {
    throw new Error("エディタ操作の応答待ちが多すぎます。");
  }
  const now = Date.now();
  entry.editorRequestTimes = entry.editorRequestTimes.filter(
    (time) => now - time < EDITOR_REQUEST_WINDOW_MS,
  );
  if (entry.editorRequestTimes.length >= MAX_EDITOR_REQUESTS_PER_WINDOW) {
    throw new Error("エディタ操作が頻繁すぎます。");
  }
  entry.editorRequestTimes.push(now);
  const requestId = nextEditorRequestId;
  nextEditorRequestId += 1;
  return new Promise<unknown>((resolve, reject) => {
    const timer = setTimeout(() => {
      entry.pendingEditorRequests.delete(requestId);
      reject(new Error("エディタ操作の応答がタイムアウトしました。"));
    }, EDITOR_REQUEST_TIMEOUT_MS);
    timer.unref();
    entry.pendingEditorRequests.set(requestId, {
      kind,
      resolve,
      reject,
      timer,
    });
    try {
      entry.onEditorRequest?.({
        requestId,
        extensionId: entry.info.id,
        scope: entry.info.scope,
        workspaceRoot,
        kind,
        text: options.text ?? null,
        range: options.range ?? null,
        line: options.line ?? null,
        relativePath: options.relativePath ?? null,
        column: options.column ?? null,
        commandId: options.commandId ?? null,
      });
    } catch (error) {
      entry.pendingEditorRequests.delete(requestId);
      clearTimeout(timer);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

/**
 * 💡 本体設定の実効値を検証して返す。既知のキーだけを通し、値は
 * 💡 スキーマで検証する。変更経路は提供しない（参照のみ）。
 */
async function readAppSettings(
  entry: RunningExtension,
): Promise<ExtensionAppSettings> {
  requireCapability(entry, "workbench.settings");
  const services = entry.services;
  if (services === null || services.getAppSettings === undefined) {
    throw new Error("この環境では本体設定の参照を利用できません。");
  }
  const values = await services.getAppSettings({
    workspaceRoot: entry.workspaceRoot,
  });
  const settings: ExtensionAppSettings = {};
  for (const def of SETTING_DEFS) {
    const value = values[def.key];
    settings[def.key] =
      value === undefined ? def.default : validateSettingValue(def, value);
  }
  return settings;
}

/** 💡 ワークベンチ操作の権限・頻度・ワークスペースを検証する。 */
function requireWorkbenchOperation(
  entry: RunningExtension,
  capability:
    | "workbench.terminals"
    | "workbench.tasks"
    | "workbench.debug"
    | "workbench.git"
    | "workbench.search"
    | "workbench.problems"
    | "workbench.workspace"
    | "workbench.taskDefinitions"
    | "workbench.debugConfigurations",
): string {
  requireCapability(entry, capability);
  const workspaceRoot = requireWorkspaceRoot(entry);
  const now = Date.now();
  entry.workbenchOperationTimes = entry.workbenchOperationTimes.filter(
    (time) => now - time < WORKBENCH_OPERATION_WINDOW_MS,
  );
  if (
    entry.workbenchOperationTimes.length >=
    MAX_WORKBENCH_OPERATIONS_PER_WINDOW
  ) {
    throw new Error("ワークベンチ操作が頻繁すぎます。");
  }
  entry.workbenchOperationTimes.push(now);
  return workspaceRoot;
}

/**
 * 💡 所有ウィンドウ側の経路が無い環境や、拡張起動後にワークスペースが
 * 💡 切り替わった場合は操作しない（fail-closed）。
 */
async function assertCurrentWorkspace(
  entry: RunningExtension,
  workspaceRoot: string,
): Promise<void> {
  const services = entry.services;
  if (services === null || services.assertWorkspaceCurrent === undefined) {
    throw new Error(
      "この環境ではワークベンチの参照・実行を利用できません。",
    );
  }
  await services.assertWorkspaceCurrent({ workspaceRoot });
}

/** 💡 所有ウィンドウから返ったターミナル一覧を検証する。 */
async function listWorkbenchTerminals(
  entry: RunningExtension,
): Promise<ExtensionWorkbenchTerminalsResult> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.terminals",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const services = entry.services;
  if (services === null || services.getTerminals === undefined) {
    throw new Error(
      "この環境ではワークベンチの参照・実行を利用できません。",
    );
  }
  const raw = await services.getTerminals({ workspaceRoot });
  if (!Array.isArray(raw)) return { terminals: [], truncated: false };
  const terminals: ExtensionWorkbenchTerminal[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (terminals.length >= MAX_TERMINALS_RETURNED) break;
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    if (
      typeof record.id !== "string" ||
      record.id === "" ||
      record.id.length > WORKBENCH_LIMITS.terminalIdChars ||
      /[\u0000-\u001f\u007f]/.test(record.id) ||
      seen.has(record.id) ||
      typeof record.shell !== "string" ||
      record.shell.trim() === "" ||
      (record.mode !== "pty" && record.mode !== "pipe") ||
      (record.source !== "user" && record.source !== "extension")
    ) {
      continue;
    }
    seen.add(record.id);
    const name = sanitizeStatusBarText(
      record.name,
      MAX_TERMINAL_NAME_CHARS,
    ).trim();
    terminals.push({
      id: record.id,
      name: name === "" ? "Terminal" : name,
      shell: sanitizeStatusBarText(
        record.shell,
        WORKBENCH_LIMITS.terminalShellChars,
      ).trim(),
      mode: record.mode,
      source: record.source,
      ownedByExtension:
        record.source === "extension" &&
        record.extensionId === entry.info.id &&
        record.scope === entry.info.scope,
      running: true,
    });
  }
  return {
    terminals,
    truncated: raw.length > terminals.length,
  };
}

/** 💡 ワークスペースタスクのラベルを検証する。コマンド文字列は受けない。 */
function asWorkbenchTaskLabel(value: unknown): string {
  if (
    typeof value !== "string" ||
    value === "" ||
    value.length > MAX_WORKBENCH_TASK_LABEL_CHARS ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new Error("ワークスペースタスクのラベルが不正です。");
  }
  return value;
}

/** 💡 タスク結果の出力を上限で切り、拡張へ返せる形にする。 */
function asWorkbenchTaskResult(
  result: TaskRunResult,
): ExtensionWorkbenchTaskResult {
  const stdout = result.stdout.slice(0, MAX_WORKBENCH_TASK_OUTPUT_CHARS);
  const stderr = result.stderr.slice(0, MAX_WORKBENCH_TASK_OUTPUT_CHARS);
  return {
    label: result.label,
    exitCode: result.exitCode,
    signal: result.signal,
    timedOut: result.timedOut,
    stopped: result.stopped,
    stdout,
    stderr,
    stdoutTruncated:
      result.stdoutTruncated || stdout.length < result.stdout.length,
    stderrTruncated:
      result.stderrTruncated || stderr.length < result.stderr.length,
    durationMs: result.durationMs,
    error: null,
  };
}

/** 💡 ワークスペースタスクの一覧と実行状態を返す。定義の中身は含めない。 */
async function listWorkbenchTasks(
  entry: RunningExtension,
): Promise<ExtensionWorkbenchTasksResult> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.tasks");
  await assertCurrentWorkspace(entry, workspaceRoot);
  const { tasks, error } = await loadTasks(workspaceRoot);
  return {
    tasks: tasks.map((task) => ({
      label: task.label,
      running:
        isTaskRunning(task.label) ||
        entry.runningWorkbenchTasks.has(task.label),
      lastResult: entry.lastWorkbenchTaskResults.get(task.label) ?? null,
    })),
    error:
      error === null
        ? null
        : sanitizeStatusBarText(error, MAX_NOTIFICATION_CHARS),
  };
}

/**
 * 💡 ワークスペースタスクを実行する。拡張はラベルだけを指定でき、
 * 💡 定義は実行直前に読み直して既存のタスク実行経路（shell: false、
 * 💡 引数配列、ワークスペース境界検証）を通す。完了は待たずに開始を
 * 💡 返し、結果は一覧の lastResult で参照できる。
 */
async function runWorkbenchTask(
  entry: RunningExtension,
  value: unknown,
): Promise<{ label: string; started: true; running: true }> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.tasks");
  const label = asWorkbenchTaskLabel(value);
  await assertCurrentWorkspace(entry, workspaceRoot);
  if (
    entry.runningWorkbenchTasks.size >=
    MAX_RUNNING_WORKBENCH_TASKS_PER_EXTENSION
  ) {
    throw new Error(
      `同時に実行できるワークスペースタスクは拡張ごとに最大 ${MAX_RUNNING_WORKBENCH_TASKS_PER_EXTENSION} 件までです。`,
    );
  }
  if (entry.runningWorkbenchTasks.has(label) || isTaskRunning(label)) {
    throw new Error(`タスクは既に実行中です: ${label}`);
  }
  const { tasks, error } = await loadTasks(workspaceRoot);
  if (error !== null) throw new Error(error);
  const definition = tasks.find((task) => task.label === label);
  if (definition === undefined) {
    throw new Error(`ワークスペースタスクが見つかりません: ${label}`);
  }
  entry.lastWorkbenchTaskResults.delete(label);
  let promise: Promise<void> = Promise.resolve();
  promise = (async (): Promise<void> => {
    try {
      const result = await runTaskDefinition(workspaceRoot, definition);
      if (!entry.workbenchTasksDisposed) {
        entry.lastWorkbenchTaskResults.set(
          label,
          asWorkbenchTaskResult(result),
        );
      }
    } catch (taskError) {
      if (!entry.workbenchTasksDisposed) {
        entry.lastWorkbenchTaskResults.set(label, {
          label,
          exitCode: null,
          signal: null,
          timedOut: false,
          stopped: false,
          stdout: "",
          stderr: "",
          stdoutTruncated: false,
          stderrTruncated: false,
          durationMs: 0,
          error: sanitizeStatusBarText(
            taskError instanceof Error
              ? taskError.message
              : String(taskError),
            MAX_NOTIFICATION_CHARS,
          ),
        });
      }
    } finally {
      if (entry.runningWorkbenchTasks.get(label) === promise) {
        entry.runningWorkbenchTasks.delete(label);
      }
    }
  })();
  entry.runningWorkbenchTasks.set(label, promise);
  void promise;
  return { label, started: true, running: true };
}

/** 💡 自分が開始したワークスペースタスクだけを止める。 */
async function stopWorkbenchTask(
  entry: RunningExtension,
  value: unknown,
): Promise<{ label: string; stopped: boolean; running: boolean }> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.tasks");
  const label = asWorkbenchTaskLabel(value);
  await assertCurrentWorkspace(entry, workspaceRoot);
  const stopped = entry.runningWorkbenchTasks.has(label)
    ? stopTask(label).stopped
    : false;
  return {
    label,
    stopped,
    running:
      isTaskRunning(label) || entry.runningWorkbenchTasks.has(label),
  };
}

/** 💡 所有ウィンドウから返ったデバッグセッション状態を検証する。 */
async function getWorkbenchDebugSession(
  entry: RunningExtension,
): Promise<ExtensionDebugSession> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.debug");
  await assertCurrentWorkspace(entry, workspaceRoot);
  const services = entry.services;
  if (services === null || services.getDebugSession === undefined) {
    throw new Error(
      "この環境ではワークベンチの参照・実行を利用できません。",
    );
  }
  const idle: ExtensionDebugSession = {
    active: false,
    backend: null,
    status: "idle",
    reason: null,
    relativePath: null,
    ownedByExtension: false,
    frames: [],
    framesTruncated: false,
  };
  const raw = await services.getDebugSession({ workspaceRoot });
  if (typeof raw !== "object" || raw === null) return idle;
  const record = raw as Record<string, unknown>;
  const status =
    record.status === "running" ||
    record.status === "paused" ||
    record.status === "terminated"
      ? record.status
      : "idle";
  const active = record.active === true && status !== "idle";
  if (!active && status !== "terminated") return idle;
  const backend =
    record.backend === "builtin" || record.backend === "dap"
      ? record.backend
      : null;
  const reason =
    typeof record.reason === "string" && record.reason.trim() !== ""
      ? sanitizeStatusBarText(
        record.reason,
        WORKBENCH_LIMITS.debugReasonChars,
      ).trim()
      : null;
  const frames: ExtensionDebugFrame[] = [];
  const rawFrames = Array.isArray(record.frames) ? record.frames : [];
  for (const item of rawFrames) {
    if (frames.length >= MAX_DEBUG_FRAMES_RETURNED) break;
    if (typeof item !== "object" || item === null) continue;
    const frame = item as Record<string, unknown>;
    if (
      typeof frame.line !== "number" ||
      !Number.isInteger(frame.line) ||
      frame.line < 0 ||
      frame.line > MAX_EDITOR_POSITION ||
      typeof frame.column !== "number" ||
      !Number.isInteger(frame.column) ||
      frame.column < 0 ||
      frame.column > MAX_EDITOR_POSITION
    ) {
      continue;
    }
    frames.push({
      name: sanitizeStatusBarText(
        frame.name,
        WORKBENCH_LIMITS.debugFrameNameChars,
      ).trim(),
      relativePath: isWorkspaceRelativePath(frame.relativePath)
        ? frame.relativePath
        : "",
      line: frame.line,
      column: frame.column,
    });
  }
  return {
    active,
    backend: active || status === "terminated" ? backend : null,
    status,
    reason,
    relativePath: isWorkspaceRelativePath(record.relativePath)
      ? record.relativePath
      : null,
    ownedByExtension: active && entry.debugging,
    frames: status === "paused" ? frames : [],
    framesTruncated:
      status === "paused" && rawFrames.length > frames.length,
  };
}

/** 💡 Git の状態を参照する。ステージ・コミット等の書き込みはしない。 */
async function getWorkbenchGitStatus(
  entry: RunningExtension,
): Promise<ExtensionGitStatus> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.git");
  await assertCurrentWorkspace(entry, workspaceRoot);
  const status = await getGitStatus(workspaceRoot);
  const entries: ExtensionGitStatusEntry[] = [];
  let dropped = false;
  for (const item of status.entries) {
    if (entries.length >= MAX_GIT_ENTRIES_RETURNED) {
      dropped = true;
      break;
    }
    if (
      !isWorkspaceRelativePath(item.relativePath) ||
      item.indexStatus.length !== 1 ||
      item.worktreeStatus.length !== 1
    ) {
      dropped = true;
      continue;
    }
    entries.push({
      relativePath: item.relativePath,
      originalPath: isWorkspaceRelativePath(item.originalPath)
        ? item.originalPath
        : null,
      indexStatus: item.indexStatus,
      worktreeStatus: item.worktreeStatus,
      kind: item.kind,
    });
  }
  const label = (value: string | null): string | null => {
    if (value === null) return null;
    const text = sanitizeStatusBarText(
      value,
      GIT_LIMIT_LIMITS.labelChars,
    ).trim();
    return text === "" ? null : text;
  };
  return {
    isRepository: status.isRepository,
    branch: label(status.branch),
    upstream: label(status.upstream),
    ahead: Math.max(0, Math.floor(status.ahead) || 0),
    behind: Math.max(0, Math.floor(status.behind) || 0),
    entries,
    truncated: status.truncated || dropped,
  };
}

/** 💡 Git の履歴を参照する。件数は上限内で検証する。 */
async function getWorkbenchGitLog(
  entry: RunningExtension,
  value: unknown,
): Promise<ExtensionGitLogResult> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.git");
  let limit: number = DEFAULT_GIT_LOG_LIMIT;
  if (value !== null && value !== undefined) {
    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > MAX_GIT_LOG_LIMIT
    ) {
      throw new Error(
        `Git の履歴の件数は1から${MAX_GIT_LOG_LIMIT}までの整数で指定してください。`,
      );
    }
    limit = value;
  }
  await assertCurrentWorkspace(entry, workspaceRoot);
  const commits = await getGitLog(workspaceRoot, limit);
  return {
    commits: commits
      .filter(
        (commit) =>
          /^[0-9a-f]{7,64}$/i.test(commit.hash) &&
          /^[0-9a-f]{4,64}$/i.test(commit.shortHash),
      )
      .map((commit) => ({
        hash: commit.hash,
        shortHash: commit.shortHash,
        subject: sanitizeStatusBarText(
          commit.subject,
          GIT_LIMIT_LIMITS.subjectChars,
        ).trim(),
        authorName: sanitizeStatusBarText(
          commit.authorName,
          GIT_LIMIT_LIMITS.authorNameChars,
        ).trim(),
        authorTime:
          Number.isFinite(commit.authorTime) && commit.authorTime > 0
            ? Math.floor(commit.authorTime)
            : 0,
      })),
  };
}

/** 💡 単語境界か。単語全体一致の判定に使う。 */
function isWordCharacter(value: string | undefined): boolean {
  return value !== undefined && /[\p{L}\p{N}_]/u.test(value);
}

/**
 * 💡 ワークスペース検索を実行する。既存の検索経路（境界検証・除外
 * 💡 規則・件数上限）を通し、置換は提供しない。include / exclude は
 * 💡 既存の glob 規則、wholeWord は一致の前後が単語文字でないものだけ。
 */
async function runWorkbenchSearch(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionSearchResult> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.search");
  if (
    typeof args.query !== "string" ||
    args.query === "" ||
    args.query.length > MAX_SEARCH_QUERY_CHARS ||
    args.query.includes("\0")
  ) {
    throw new Error(
      `検索文字列は1〜${MAX_SEARCH_QUERY_CHARS}文字で指定してください。`,
    );
  }
  for (const flag of ["caseSensitive", "regex", "wholeWord"]) {
    if (args[flag] !== undefined && typeof args[flag] !== "boolean") {
      throw new Error("検索オプションが不正です。");
    }
  }
  const maxResults = asMaxResults(args.maxResults);
  const include =
    args.includePattern === undefined || args.includePattern === null
      ? null
      : asGlobMatcher(args.includePattern).matcher;
  const exclude =
    args.excludePattern === undefined || args.excludePattern === null
      ? null
      : asGlobMatcher(args.excludePattern).matcher;
  if (args.regex === true) {
    try {
      new RegExp(args.query);
    } catch {
      throw new Error("検索の正規表現が不正です。");
    }
  }
  await assertCurrentWorkspace(entry, workspaceRoot);
  const now = Date.now();
  entry.searchTimes = entry.searchTimes.filter(
    (time) => now - time < SEARCH_WINDOW_MS,
  );
  if (entry.searchTimes.length >= MAX_SEARCHES_PER_WINDOW) {
    throw new Error("検索が頻繁すぎます。少し待ってから実行してください。");
  }
  entry.searchTimes.push(now);
  const result = await searchWorkspace(workspaceRoot, args.query, {
    caseSensitive: args.caseSensitive === true,
    regex: args.regex === true,
  });
  const queryLength =
    args.regex === true ? null : args.query.length;
  const filtered = result.matches.filter((match) => {
    if (include !== null && !include.test(match.relativePath)) return false;
    if (exclude !== null && exclude.test(match.relativePath)) return false;
    if (args.wholeWord === true) {
      const start = match.column - 1;
      // 💡 正規表現では一致長が分からないため、単語文字の並びを一致とみなす。
      let end = start;
      while (isWordCharacter(match.lineText[end])) end += 1;
      const length = queryLength ?? Math.max(end - start, 1);
      if (
        isWordCharacter(match.lineText[start - 1]) ||
        isWordCharacter(match.lineText[start + length])
      ) {
        return false;
      }
    }
    return true;
  });
  const matches = filtered.slice(0, maxResults).map((match) => ({
    relativePath: match.relativePath,
    line: match.line,
    column: match.column,
    lineText: match.lineText.slice(0, MAX_SEARCH_LINE_CHARS),
  }));
  return {
    matches,
    truncated: result.truncated || filtered.length > matches.length,
    filesSearched: result.filesSearched,
    filesMatched: new Set(filtered.map((match) => match.relativePath)).size,
  };
}

/** 💡 ファイル名を glob で検索する。既存の一覧経路（除外規則）を通す。 */
async function runWorkbenchFindFiles(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionFindFilesResult> {
  const workspaceRoot = requireWorkbenchOperation(entry, "workbench.search");
  const { matcher } = asGlobMatcher(args.pattern);
  const maxResults = asMaxResults(args.maxResults);
  await assertCurrentWorkspace(entry, workspaceRoot);
  const files = (await listWorkspaceFiles(workspaceRoot)).filter((file) =>
    matcher.test(file),
  );
  return {
    files: files.slice(0, maxResults),
    truncated: files.length > maxResults,
  };
}

/** 💡 問題の重要度を検証する。未知の値は error として扱わない。 */
function asProblemSeverity(
  value: unknown,
): ExtensionDiagnosticSeverity | null {
  return value === "error" ||
    value === "warning" ||
    value === "information" ||
    value === "hint"
    ? value
    : null;
}

/**
 * 💡 所有ウィンドウの問題を集める。tsc・言語サーバー分は注入された
 * 💡 サービスから、拡張の診断は同じ所有ウィンドウの拡張分を合わせる。
 * 💡 絶対パス・不正な位置・上限を超える文字列は落とすか切る。
 */
async function collectProblems(
  entry: RunningExtension,
): Promise<ExtensionProblem[]> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.problems",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const services = entry.services;
  if (services === null || services.getProblems === undefined) {
    throw new Error(
      "この環境ではワークベンチの参照・実行を利用できません。",
    );
  }
  const problems: ExtensionProblem[] = [];
  const push = (raw: unknown, fallbackSource: string): void => {
    if (typeof raw !== "object" || raw === null) return;
    const record = raw as Record<string, unknown>;
    const severity = asProblemSeverity(record.severity);
    if (severity === null) return;
    const relativePath =
      record.relativePath === ""
        ? ""
        : isWorkspaceRelativePath(record.relativePath)
          ? record.relativePath
          : null;
    if (relativePath === null) return;
    const position = (value: unknown): number | null =>
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= MAX_EDITOR_POSITION
        ? value
        : null;
    const line = position(record.line);
    const column = position(record.column);
    if (line === null || column === null) return;
    const endLine = position(record.endLine) ?? line;
    const endColumn = position(record.endColumn) ?? column;
    const message = sanitizeStatusBarText(
      record.message,
      MAX_PROBLEM_MESSAGE_CHARS,
    ).trim();
    if (message === "") return;
    const source =
      sanitizeStatusBarText(record.source, MAX_PROBLEM_SOURCE_CHARS).trim() ||
      fallbackSource;
    problems.push({
      relativePath,
      line,
      column,
      endLine: Math.max(endLine, line),
      endColumn,
      severity,
      message,
      source,
      code: sanitizeStatusBarText(record.code, MAX_PROBLEM_CODE_CHARS).trim(),
    });
  };
  const raw = await services.getProblems({ workspaceRoot });
  if (Array.isArray(raw)) {
    for (const item of raw) push(item, "problems");
  }
  for (const other of running.values()) {
    if (other.ownerId !== entry.ownerId) continue;
    for (const collection of other.diagnosticCollections.values()) {
      for (const diagnostic of collection.diagnostics) {
        push(diagnostic, collection.name);
      }
    }
  }
  const order: Record<ExtensionDiagnosticSeverity, number> = {
    error: 0,
    warning: 1,
    information: 2,
    hint: 3,
  };
  problems.sort(
    (a, b) =>
      order[a.severity] - order[b.severity] ||
      a.relativePath.localeCompare(b.relativePath) ||
      a.line - b.line ||
      a.column - b.column,
  );
  return problems;
}

/** 💡 問題の一覧を絞り込んで返す。参照のみで変更はできない。 */
async function getWorkbenchProblems(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionProblemsResult> {
  let severity: ExtensionDiagnosticSeverity | null = null;
  if (args.severity !== undefined && args.severity !== null) {
    severity = asProblemSeverity(args.severity);
    if (severity === null) {
      throw new Error("問題の重要度が不正です。");
    }
  }
  let source: string | null = null;
  if (args.source !== undefined && args.source !== null) {
    if (
      typeof args.source !== "string" ||
      args.source === "" ||
      args.source.length > MAX_PROBLEM_SOURCE_CHARS ||
      /[\u0000-\u001f\u007f]/.test(args.source)
    ) {
      throw new Error("問題の発生元が不正です。");
    }
    source = args.source;
  }
  let relativePath: string | null = null;
  if (args.relativePath !== undefined && args.relativePath !== null) {
    if (!isWorkspaceRelativePath(args.relativePath)) {
      throw new Error(
        "問題のパスはワークスペース内の相対パスで指定してください。",
      );
    }
    relativePath = args.relativePath;
  }
  let maxResults: number = MAX_PROBLEMS_RETURNED;
  if (args.maxResults !== undefined && args.maxResults !== null) {
    if (
      typeof args.maxResults !== "number" ||
      !Number.isInteger(args.maxResults) ||
      args.maxResults < 1 ||
      args.maxResults > MAX_PROBLEMS_RETURNED
    ) {
      throw new Error(
        `問題の上限は1〜${MAX_PROBLEMS_RETURNED}件で指定してください。`,
      );
    }
    maxResults = args.maxResults;
  }
  const all = await collectProblems(entry);
  const filtered = all.filter(
    (problem) =>
      (severity === null || problem.severity === severity) &&
      (source === null || problem.source === source) &&
      (relativePath === null || problem.relativePath === relativePath),
  );
  return {
    problems: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/** 💡 問題の重要度別・発生元別の件数を返す。 */
async function getWorkbenchProblemCounts(
  entry: RunningExtension,
): Promise<ExtensionProblemCounts> {
  const all = await collectProblems(entry);
  const bySeverity: Record<ExtensionDiagnosticSeverity, number> = {
    error: 0,
    warning: 0,
    information: 0,
    hint: 0,
  };
  const sources = new Map<string, number>();
  for (const problem of all) {
    bySeverity[problem.severity] += 1;
    sources.set(problem.source, (sources.get(problem.source) ?? 0) + 1);
  }
  return {
    total: all.length,
    bySeverity,
    bySource: [...sources.entries()]
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source))
      .slice(0, WORKBENCH_LIMITS.problemSourcesReturned),
  };
}

/** 💡 ワークスペース項目の大きさ・更新時刻を返せる形へ整える。 */
function asWorkspaceEntry(raw: {
  name: string;
  relativePath: string;
  kind: "file" | "directory";
  size?: number;
  mtimeMs?: number;
}): ExtensionWorkspaceEntry | null {
  if (!isWorkspaceRelativePath(raw.relativePath)) return null;
  const name = sanitizeStatusBarText(
    raw.name,
    MAX_WORKSPACE_NAME_CHARS,
  ).trim();
  if (name === "") return null;
  const numberOrNull = (value: number | undefined): number | null =>
    value !== undefined && Number.isFinite(value) && value >= 0
      ? Math.floor(value)
      : null;
  return {
    name,
    relativePath: raw.relativePath,
    kind: raw.kind,
    size: raw.kind === "file" ? numberOrNull(raw.size) : null,
    mtimeMs: numberOrNull(raw.mtimeMs),
  };
}

/**
 * 💡 ワークスペースの概要を参照する。既存の一覧経路（境界検証・
 * 💡 除外規則・件数上限）を通し、絶対パスと本文は返さない。
 * 💡 深さはルート直下のファイルを0として数える。
 */
async function getWorkbenchWorkspaceInfo(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionWorkspaceInfo> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.workspace",
  );
  let maxEntries: number = DEFAULT_WORKSPACE_ROOT_ENTRIES;
  if (args.maxEntries !== undefined && args.maxEntries !== null) {
    if (
      typeof args.maxEntries !== "number" ||
      !Number.isInteger(args.maxEntries) ||
      args.maxEntries < 1 ||
      args.maxEntries > MAX_WORKSPACE_ROOT_ENTRIES
    ) {
      throw new Error(
        `ルート項目の上限は1〜${MAX_WORKSPACE_ROOT_ENTRIES}件で指定してください。`,
      );
    }
    maxEntries = args.maxEntries;
  }
  await assertCurrentWorkspace(entry, workspaceRoot);
  const rootEntriesAll = (await listWorkspace(workspaceRoot))
    .map((item) => asWorkspaceEntry(item))
    .filter((item): item is ExtensionWorkspaceEntry => item !== null);
  const { files, truncated } =
    await listWorkspaceFilesWithTruncation(workspaceRoot);
  const extensionCounts = new Map<string, number>();
  const directoryCounts = new Map<string, number>();
  let maxDepth = 0;
  for (const file of files) {
    if (!isWorkspaceRelativePath(file)) continue;
    const segments = file.split("/");
    maxDepth = Math.max(maxDepth, segments.length - 1);
    if (segments.length > 1) {
      const top = sanitizeStatusBarText(
        segments[0],
        MAX_WORKSPACE_NAME_CHARS,
      ).trim();
      if (top !== "") {
        directoryCounts.set(top, (directoryCounts.get(top) ?? 0) + 1);
      }
    }
    const base = segments[segments.length - 1];
    const dot = base.lastIndexOf(".");
    const rawExtension =
      dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
    const extension =
      rawExtension.length <= MAX_WORKSPACE_EXTENSION_CHARS &&
      /^[a-z0-9][a-z0-9._+-]*$/.test(rawExtension)
      ? rawExtension
      : "";
    extensionCounts.set(
      extension,
      (extensionCounts.get(extension) ?? 0) + 1,
    );
  }
  const byCountThenName = (
    a: { count: number },
    b: { count: number },
  ): number => b.count - a.count;
  return {
    name: sanitizeStatusBarText(
      path.basename(path.resolve(workspaceRoot)),
      MAX_WORKSPACE_NAME_CHARS,
    ).trim(),
    rootEntries: rootEntriesAll.slice(0, maxEntries),
    rootEntriesTruncated: rootEntriesAll.length > maxEntries,
    rootFileCount: rootEntriesAll.filter((item) => item.kind === "file")
      .length,
    rootDirectoryCount: rootEntriesAll.filter(
      (item) => item.kind === "directory",
    ).length,
    fileCount: files.length,
    filesTruncated: truncated,
    maxDepth,
    extensions: [...extensionCounts.entries()]
      .map(([extension, count]) => ({ extension, count }))
      .sort(
        (a, b) =>
          byCountThenName(a, b) || a.extension.localeCompare(b.extension),
      )
      .slice(0, MAX_WORKSPACE_EXTENSIONS),
    topLevelDirectories: [...directoryCounts.entries()]
      .map(([name, fileCount]) => ({ name, fileCount }))
      .sort(
        (a, b) =>
          b.fileCount - a.fileCount || a.name.localeCompare(b.name),
      )
      .slice(0, MAX_WORKSPACE_TOP_DIRECTORIES),
  };
}

/**
 * 💡 ワークスペース内の項目1件を参照する。存在しない・ワークスペース
 * 💡 外を指す場合は区別せず null を返し、外の有無を漏らさない。
 */
async function getWorkbenchWorkspaceEntry(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionWorkspaceEntry | null> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.workspace",
  );
  if (!isWorkspaceRelativePath(args.relativePath)) {
    throw new Error(
      "項目のパスはワークスペース内の相対パスで指定してください。",
    );
  }
  const relativePath = args.relativePath;
  await assertCurrentWorkspace(entry, workspaceRoot);
  let absolute: string;
  try {
    absolute = await assertExistingWorkspacePath(
      workspaceRoot,
      relativePath,
    );
  } catch {
    return null;
  }
  let info;
  try {
    info = await stat(absolute);
  } catch {
    return null;
  }
  if (!info.isFile() && !info.isDirectory()) return null;
  return asWorkspaceEntry({
    name: relativePath.split("/").pop() ?? "",
    relativePath,
    kind: info.isDirectory() ? "directory" : "file",
    size: info.size,
    mtimeMs: info.mtimeMs,
  });
}

/** 💡 ワークスペース不要の情報参照の権限と頻度を検証する。 */
function requireWorkbenchInfoOperation(
  entry: RunningExtension,
  capability: string,
): void {
  requireCapability(entry, capability);
  const now = Date.now();
  entry.workbenchOperationTimes = entry.workbenchOperationTimes.filter(
    (time) => now - time < WORKBENCH_OPERATION_WINDOW_MS,
  );
  if (
    entry.workbenchOperationTimes.length >=
    MAX_WORKBENCH_OPERATIONS_PER_WINDOW
  ) {
    throw new Error("ワークベンチ操作が頻繁すぎます。");
  }
  entry.workbenchOperationTimes.push(now);
}

/** 💡 マニフェスト情報から公開してよい項目だけを整える。 */
function asExtensionPublicInfo(
  requester: RunningExtension,
  target: RunningExtension,
): ExtensionPublicInfo {
  const clean = (value: string, max: number = MAX_EXTENSION_TEXT_CHARS): string =>
    sanitizeStatusBarText(value, max).trim();
  return {
    id: clean(target.info.id, MAX_EXTENSION_ID_CHARS),
    name: clean(target.info.name, EXTENSION_LIMIT_LIMITS.nameChars),
    displayName: clean(target.info.displayName, EXTENSION_LIMIT_LIMITS.nameChars),
    version: clean(target.info.version, EXTENSION_LIMIT_LIMITS.versionChars),
    description: clean(target.info.description),
    publisher: clean(target.info.publisher, EXTENSION_LIMIT_LIMITS.publisherChars),
    scope: target.info.scope,
    capabilities: target.info.capabilities.slice(
      0, EXTENSION_LIMIT_LIMITS.capabilitiesReturned),
    commands: target.info.commands.slice(
      0, EXTENSION_LIMIT_LIMITS.commandsReturned).map((command) => ({
      command: clean(command.command, MAX_EXTENSION_ID_CHARS),
      title: clean(
        command.title,
        EXTENSION_LIMIT_LIMITS.commandTitleChars,
      ),
    })),
    activationEvents: target.info.activationEvents
      .slice(0, EXTENSION_LIMIT_LIMITS.activationEventsReturned)
      .map((event) => clean(event, EXTENSION_LIMIT_LIMITS.activationEventChars)),
    engineRequirement:
      target.info.engineRequirement === null
        ? null
        : clean(
          target.info.engineRequirement,
          EXTENSION_LIMIT_LIMITS.requirementChars,
        ),
    apiVersionRequirement:
      target.info.apiVersionRequirement === null
        ? null
        : clean(
          target.info.apiVersionRequirement,
          EXTENSION_LIMIT_LIMITS.requirementChars,
        ),
    compatibilityStatus: clean(
      target.info.compatibilityStatus,
      EXTENSION_LIMIT_LIMITS.compatibilityStatusChars,
    ),
    isSelf: target.key === requester.key,
    running: true,
    ready: target.ready,
    registeredCommandCount: target.registeredCommands.size,
  };
}

/** 💡 拡張自身の公開情報を返す。 */
function getSelfExtension(entry: RunningExtension): ExtensionPublicInfo {
  requireWorkbenchInfoOperation(entry, "workbench.extensions");
  return asExtensionPublicInfo(entry, entry);
}

/** 💡 本体の版と権限カタログを返す。未注入なら使えない。 */
function getAppInfo(entry: RunningExtension): ExtensionAppInfo {
  requireWorkbenchInfoOperation(entry, "workbench.extensions");
  const services = entry.services;
  if (services === null || services.getAppVersion === undefined) {
    throw new Error("この環境では本体情報を参照できません。");
  }
  const version = services.getAppVersion();
  if (
    typeof version !== "string" ||
    version.trim() === "" ||
    version.length > EXTENSION_LIMIT_LIMITS.appVersionChars ||
    /[\u0000-\u001f\u007f]/.test(version)
  ) {
    throw new Error("この環境では本体情報を参照できません。");
  }
  return {
    name: "Touwa Editor",
    version: version.trim(),
    extensionApiVersion: EXTENSION_API_VERSION,
    capabilities: EXTENSION_CAPABILITIES.map((capability) => ({
      id: capability.id,
      since: capability.since,
      description: capability.description,
    })),
  };
}

/** 💡 所有ウィンドウで有効（実行中）な拡張だけを返す。 */
function getEnabledExtensions(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionEnabledResult {
  requireWorkbenchInfoOperation(entry, "workbench.extensions");
  let maxResults: number = MAX_ENABLED_EXTENSIONS_RETURNED;
  if (args.maxResults !== undefined && args.maxResults !== null) {
    if (
      typeof args.maxResults !== "number" ||
      !Number.isInteger(args.maxResults) ||
      args.maxResults < 1 ||
      args.maxResults > MAX_ENABLED_EXTENSIONS_RETURNED
    ) {
      throw new Error(
        `有効な拡張の上限は1〜${MAX_ENABLED_EXTENSIONS_RETURNED}件で指定してください。`,
      );
    }
    maxResults = args.maxResults;
  }
  const enabled = [...running.values()]
    .filter((target) => target.ownerId === entry.ownerId)
    .sort(
      (a, b) =>
        a.info.scope.localeCompare(b.info.scope) ||
        a.info.id.localeCompare(b.info.id),
    );
  return {
    extensions: enabled
      .slice(0, maxResults)
      .map((target) => asExtensionPublicInfo(entry, target)),
    truncated: enabled.length > maxResults,
    total: enabled.length,
  };
}

/** 💡 所有ウィンドウで有効な拡張1件を返す。無ければ null。 */
function getExtensionInfo(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionPublicInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.extensions");
  if (
    typeof args.id !== "string" ||
    args.id === "" ||
    args.id.length > MAX_EXTENSION_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(args.id) ||
    (args.scope !== null &&
      args.scope !== undefined &&
      args.scope !== "user" &&
      args.scope !== "workspace")
  ) {
    throw new Error("拡張IDまたはスコープが不正です。");
  }
  const matches = [...running.values()].filter(
    (target) =>
      target.ownerId === entry.ownerId &&
      target.info.id === args.id &&
      (args.scope === null ||
        args.scope === undefined ||
        target.info.scope === args.scope),
  );
  if (matches.length !== 1) return null;
  return asExtensionPublicInfo(entry, matches[0]);
}

/** 💡 一覧取得の上限を検証する。 */
function languageListLimit(value: unknown, label: string): number {
  if (value === undefined || value === null) return MAX_LANGUAGES_RETURNED;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_LANGUAGES_RETURNED
  ) {
    throw new Error(
      `${label}の上限は1〜${MAX_LANGUAGES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/** 💡 対応言語の公開情報を複製して返す。 */
function asLanguageInfo(language: LanguageInfo): LanguageInfo {
  return {
    ...language,
    aliases: [...language.aliases],
    extensions: [...language.extensions],
    fileNames: [...language.fileNames],
    languageServerLanguageIds: [...language.languageServerLanguageIds],
    debuggableExtensions: [...language.debuggableExtensions],
  };
}

/** 💡 対応言語の一覧を返す。参照のみ。 */
function getLanguages(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionLanguageListResult {
  requireWorkbenchInfoOperation(entry, "workbench.languages");
  const maxResults = languageListLimit(args.maxResults, "対応言語");
  return {
    languages: LANGUAGE_INFOS.slice(0, maxResults).map(asLanguageInfo),
    truncated: LANGUAGE_INFOS.length > maxResults,
    total: LANGUAGE_INFOS.length,
  };
}

/** 💡 言語IDまたは別名を検証し、対応言語1件を返す。 */
function getLanguage(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.languages");
  if (
    typeof args.id !== "string" ||
    args.id.trim() === "" ||
    args.id.length > MAX_LANGUAGE_ID_CHARS ||
    !LANGUAGE_ID_PATTERN.test(args.id.trim())
  ) {
    throw new Error("言語IDが不正です。");
  }
  const language = languageInfoForId(args.id);
  return language === null ? null : asLanguageInfo(language);
}

/** 💡 言語IDまたは別名が対応表にあるかを返す。 */
function isLanguageSupported(
  entry: RunningExtension,
  args: Record<string, unknown>,
): boolean {
  return getLanguage(entry, args) !== null;
}

/** 💡 ファイル種別の一覧を返す。参照のみ。 */
function getFileTypes(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionFileTypeListResult {
  requireWorkbenchInfoOperation(entry, "workbench.languages");
  const maxResults = languageListLimit(args.maxResults, "ファイル種別");
  const fileTypes = fileTypeInfos();
  return {
    fileTypes: fileTypes.slice(0, maxResults).map((fileType) => ({
      ...fileType,
      languageIds: [...fileType.languageIds],
      extensions: [...fileType.extensions],
    })),
    truncated: fileTypes.length > maxResults,
    total: fileTypes.length,
  };
}

/** 💡 ファイル種別IDを検証し、1件を返す。 */
function getFileType(
  entry: RunningExtension,
  args: Record<string, unknown>,
): FileTypeInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.languages");
  if (
    typeof args.id !== "string" ||
    args.id.trim() === "" ||
    args.id.length > MAX_LANGUAGE_ID_CHARS ||
    !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(args.id.trim())
  ) {
    throw new Error("ファイル種別IDが不正です。");
  }
  const fileType = fileTypeInfoForId(args.id);
  return fileType === null
    ? null
    : {
        ...fileType,
        languageIds: [...fileType.languageIds],
        extensions: [...fileType.extensions],
      };
}

/** 💡 判定対象のファイル名またはパスを検証する。本文や実ファイルは読まない。 */
function validatedLanguagePath(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    value.length > MAX_LANGUAGE_PATH_CHARS ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new Error(
      `判定するファイル名またはパスは${MAX_LANGUAGE_PATH_CHARS}文字以内で指定してください。`,
    );
  }
  const fileName = fileNameOfPath(value.trim());
  if (fileName === "" || fileName === "." || fileName === "..") {
    throw new Error("判定するファイル名が不正です。");
  }
  return value.trim();
}

/** 💡 ファイル名またはパスから言語とファイル種別を判定する。 */
function detectExtensionLanguage(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageDetection {
  requireWorkbenchInfoOperation(entry, "workbench.languages");
  return detectLanguage(validatedLanguagePath(args.path));
}

/** 💡 複数のファイル名またはパスをまとめて判定する。 */
function detectExtensionLanguages(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageDetection[] {
  requireWorkbenchInfoOperation(entry, "workbench.languages");
  if (
    !Array.isArray(args.paths) ||
    args.paths.length < 1 ||
    args.paths.length > MAX_LANGUAGE_DETECTIONS
  ) {
    throw new Error(
      `まとめて判定できる件数は1〜${MAX_LANGUAGE_DETECTIONS}件です。`,
    );
  }
  return args.paths.map((pathValue) =>
    detectLanguage(validatedLanguagePath(pathValue)),
  );
}

/** 💡 タスク・デバッグ情報の一覧上限を検証する。 */
function runConfigurationListLimit(value: unknown, label: string): number {
  if (value === undefined || value === null) {
    return MAX_RUN_CONFIGURATION_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_RUN_CONFIGURATION_RETURNED
  ) {
    throw new Error(
      `${label}の上限は1〜${MAX_RUN_CONFIGURATION_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/** 💡 由来の絞り込みを検証する。未指定は null（全件）。 */
function runConfigurationSource<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
): T | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`${label}の由来が不正です。`);
  }
  return value as T;
}

/** 💡 タスク定義の対応形式を返す。参照のみで実行はできない。 */
function getTaskDefinitionTypes(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTaskDefinitionTypeListResult {
  requireWorkbenchInfoOperation(entry, "workbench.taskDefinitions");
  const maxResults = runConfigurationListLimit(args.maxResults, "タスク定義の形式");
  const types = taskDefinitionTypeInfos();
  return {
    types: types.slice(0, maxResults),
    truncated: types.length > maxResults,
    total: types.length,
    definitionFile: TASK_DEFINITION_FILE,
    fileFields: taskDefinitionFileFields(),
  };
}

/**
 * 💡 タスク定義の公開情報を集める。ワークスペース分は tasks.json を
 * 💡 読み直し、拡張分は所有ウィンドウで取得済みの提供分だけを返す。
 * 💡 コマンド文字列・引数の値・作業フォルダー・対象ファイル・
 * 💡 スクリプト名は返さない。
 */
async function collectTaskDefinitions(
  entry: RunningExtension,
  workspaceRoot: string,
): Promise<{ definitions: ExtensionTaskDefinitionInfo[]; error: string | null }> {
  const { tasks, error } = await loadTasks(workspaceRoot);
  const definitions: ExtensionTaskDefinitionInfo[] = tasks.map((task) => ({
    source: "workspace",
    type: "workspace",
    label: sanitizeStatusBarText(task.label, MAX_WORKBENCH_TASK_LABEL_CHARS),
    detail: "",
    extensionId: null,
    scope: null,
    argCount: task.args.length,
    hasCustomCwd: task.cwd !== ".",
    running:
      isTaskRunning(task.label) ||
      entry.runningWorkbenchTasks.has(task.label),
  }));
  const provided: ExtensionTaskDefinitionInfo[] = [];
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    for (const task of target.providedTasks.values()) {
      provided.push({
        source: "extension",
        type: task.type,
        label: sanitizeStatusBarText(task.label, MAX_PROVIDED_LABEL_CHARS),
        detail: sanitizeStatusBarText(task.detail, MAX_PROVIDED_DETAIL_CHARS),
        extensionId: task.extensionId,
        scope: task.scope,
        argCount: task.args.length,
        hasCustomCwd: false,
        running: target.runningProvidedTasks.has(task.id),
      });
    }
  }
  provided.sort(
    (a, b) =>
      (a.extensionId ?? "").localeCompare(b.extensionId ?? "") ||
      a.label.localeCompare(b.label),
  );
  return {
    definitions: [...definitions, ...provided],
    error:
      error === null
        ? null
        : sanitizeStatusBarText(error, MAX_NOTIFICATION_CHARS),
  };
}

/** 💡 タスク定義の一覧を返す。参照のみで実行はできない。 */
async function getTaskDefinitions(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionTaskDefinitionListResult> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.taskDefinitions",
  );
  const maxResults = runConfigurationListLimit(args.maxResults, "タスク定義");
  const source = runConfigurationSource(
    args.source,
    ["workspace", "extension"] as const,
    "タスク定義",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const collected = await collectTaskDefinitions(entry, workspaceRoot);
  const filtered =
    source === null
      ? collected.definitions
      : collected.definitions.filter((item) => item.source === source);
  return {
    definitions: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
    error: source === "extension" ? null : collected.error,
  };
}

/**
 * 💡 ラベルでタスク定義1件を返す。無い・同ラベルが複数ある場合は
 * 💡 null（由来を指定すれば絞り込める）。
 */
async function getTaskDefinition(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionTaskDefinitionInfo | null> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.taskDefinitions",
  );
  const label = asWorkbenchTaskLabel(args.label);
  const source = runConfigurationSource(
    args.source,
    ["workspace", "extension"] as const,
    "タスク定義",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const collected = await collectTaskDefinitions(entry, workspaceRoot);
  const matches = collected.definitions.filter(
    (item) =>
      item.label === label && (source === null || item.source === source),
  );
  return matches.length === 1 ? matches[0] : null;
}

/** 💡 タスク定義の件数を由来・形式・実行状態で集計する。 */
async function getTaskDefinitionCounts(
  entry: RunningExtension,
): Promise<ExtensionTaskDefinitionCounts> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.taskDefinitions",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const collected = await collectTaskDefinitions(entry, workspaceRoot);
  const counts: ExtensionTaskDefinitionCounts = {
    total: collected.definitions.length,
    bySource: { workspace: 0, extension: 0 },
    byType: { workspace: 0, npm: 0, node: 0, python: 0 },
    running: 0,
    error: collected.error,
  };
  for (const item of collected.definitions) {
    counts.bySource[item.source] += 1;
    counts.byType[item.type] += 1;
    if (item.running) counts.running += 1;
  }
  return counts;
}

/** 💡 デバッグ構成の対応形式を返す。参照のみで開始はできない。 */
function getDebugConfigurationTypes(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDebugConfigurationTypeListResult {
  requireWorkbenchInfoOperation(entry, "workbench.debugConfigurations");
  const maxResults = runConfigurationListLimit(
    args.maxResults,
    "デバッグ構成の形式",
  );
  const types = debugConfigurationTypeInfos();
  return {
    types: types.slice(0, maxResults),
    truncated: types.length > maxResults,
    total: types.length,
    definitionFile: DEBUG_ADAPTER_FILE,
    fileFields: debugAdapterFileFields(),
  };
}

/**
 * 💡 デバッグアダプターの公開情報を集める。内蔵カタログは PATH の
 * 💡 検出有無だけ、ワークスペース分は debug.json を読み直す。
 * 💡 コマンド文字列・引数の値・起動引数の値は返さない。
 */
async function collectDebugAdapters(
  workspaceRoot: string,
): Promise<{ adapters: ExtensionDebugAdapterInfo[]; error: string | null }> {
  const detected = await detectKnownAdapters();
  const adapters: ExtensionDebugAdapterInfo[] = detected.map((status) => {
    const known = KNOWN_DEBUG_ADAPTERS.find(
      (candidate) => candidate.id === status.id,
    );
    const launchKeyCount = known ? Object.keys(known.launch).length : 0;
    return {
      source: "builtin",
      id: status.id,
      label: sanitizeStatusBarText(status.label, 128),
      extensions: [...status.extensions],
      mode: status.mode,
      available: status.detectedCommand !== null,
      hint: sanitizeStatusBarText(status.hint, MAX_NOTIFICATION_CHARS),
      argCount: 0,
      hasLaunch: launchKeyCount > 0,
      launchKeyCount,
    };
  });
  const { adapters: workspaceAdapters, error } =
    await loadDebugConfig(workspaceRoot);
  for (const adapter of workspaceAdapters) {
    const launchKeyCount = adapter.launch
      ? Object.keys(adapter.launch).length
      : 0;
    adapters.push({
      source: "workspace",
      id: sanitizeStatusBarText(adapter.id, MAX_DEBUG_ADAPTER_ID_CHARS),
      label: sanitizeStatusBarText(adapter.id, MAX_DEBUG_ADAPTER_ID_CHARS),
      extensions: [...adapter.extensions],
      mode: "workspace",
      available: true,
      hint: "",
      argCount: adapter.args.length,
      hasLaunch: launchKeyCount > 0,
      launchKeyCount,
    });
  }
  return {
    adapters,
    error:
      error === null
        ? null
        : sanitizeStatusBarText(error, MAX_NOTIFICATION_CHARS),
  };
}

/** 💡 デバッグアダプターの一覧を返す。参照のみで開始はできない。 */
async function getDebugAdapters(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionDebugAdapterListResult> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.debugConfigurations",
  );
  const maxResults = runConfigurationListLimit(
    args.maxResults,
    "デバッグアダプター",
  );
  const source = runConfigurationSource(
    args.source,
    ["builtin", "workspace"] as const,
    "デバッグアダプター",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const collected = await collectDebugAdapters(workspaceRoot);
  const filtered =
    source === null
      ? collected.adapters
      : collected.adapters.filter((item) => item.source === source);
  return {
    adapters: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
    error: source === "builtin" ? null : collected.error,
  };
}

/**
 * 💡 id でデバッグアダプター1件を返す。無い・同 id が複数ある場合は
 * 💡 null（由来を指定すれば絞り込める）。
 */
async function getDebugAdapter(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionDebugAdapterInfo | null> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.debugConfigurations",
  );
  if (
    typeof args.id !== "string" ||
    args.id === "" ||
    args.id.length > MAX_DEBUG_ADAPTER_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(args.id)
  ) {
    throw new Error("デバッグアダプター id が不正です。");
  }
  const source = runConfigurationSource(
    args.source,
    ["builtin", "workspace"] as const,
    "デバッグアダプター",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const collected = await collectDebugAdapters(workspaceRoot);
  const matches = collected.adapters.filter(
    (item) =>
      item.id === args.id && (source === null || item.source === source),
  );
  return matches.length === 1 ? matches[0] : null;
}

/**
 * 💡 デバッグ構成の公開情報を集める。所有ウィンドウで取得済みの
 * 💡 拡張提供分だけを返し、対象ファイルとアダプター id は返さない。
 */
function collectDebugConfigurations(
  entry: RunningExtension,
): ExtensionDebugConfigurationInfo[] {
  const configurations: ExtensionDebugConfigurationInfo[] = [];
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    for (const configuration of target.providedDebugConfigurations.values()) {
      configurations.push({
        source: "extension",
        extensionId: configuration.extensionId,
        scope: configuration.scope,
        type: configuration.type,
        name: sanitizeStatusBarText(
          configuration.name,
          MAX_PROVIDED_LABEL_CHARS,
        ),
        detail: sanitizeStatusBarText(
          configuration.detail,
          MAX_PROVIDED_DETAIL_CHARS,
        ),
        hasAdapter: configuration.adapterId !== null,
      });
    }
  }
  configurations.sort(
    (a, b) =>
      a.extensionId.localeCompare(b.extensionId) ||
      a.name.localeCompare(b.name),
  );
  return configurations;
}

/** 💡 デバッグ構成の一覧を返す。参照のみで開始はできない。 */
async function getDebugConfigurations(
  entry: RunningExtension,
  args: Record<string, unknown>,
): Promise<ExtensionDebugConfigurationListResult> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.debugConfigurations",
  );
  const maxResults = runConfigurationListLimit(args.maxResults, "デバッグ構成");
  const type = runConfigurationSource(
    args.type,
    ["node", "python", "go", "adapter"] as const,
    "デバッグ構成",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const collected = collectDebugConfigurations(entry);
  const filtered =
    type === null
      ? collected
      : collected.filter((item) => item.type === type);
  return {
    configurations: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/** 💡 デバッグ構成とアダプターの件数を集計する。 */
async function getDebugConfigurationCounts(
  entry: RunningExtension,
): Promise<ExtensionDebugConfigurationCounts> {
  const workspaceRoot = requireWorkbenchOperation(
    entry,
    "workbench.debugConfigurations",
  );
  await assertCurrentWorkspace(entry, workspaceRoot);
  const configurations = collectDebugConfigurations(entry);
  const collected = await collectDebugAdapters(workspaceRoot);
  const counts: ExtensionDebugConfigurationCounts = {
    total: configurations.length,
    byType: { node: 0, python: 0, go: 0, adapter: 0 },
    adapters: { total: collected.adapters.length, builtin: 0, workspace: 0, available: 0 },
    error: collected.error,
  };
  for (const item of configurations) {
    counts.byType[item.type] += 1;
  }
  for (const adapter of collected.adapters) {
    counts.adapters[adapter.source] += 1;
    if (adapter.available) counts.adapters.available += 1;
  }
  return counts;
}

/** 💡 キー割り当て・スニペット一覧の上限を検証する。 */
function keybindingSnippetListLimit(value: unknown, label: string): number {
  if (value === undefined || value === null) {
    return MAX_KEYBINDING_SNIPPET_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_KEYBINDING_SNIPPET_RETURNED
  ) {
    throw new Error(
      `${label}の上限は1〜${MAX_KEYBINDING_SNIPPET_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/** 💡 正規化後のキーを表示用の形にする。 */
function displayKeybindingKey(key: string): string {
  return key
    .split("+")
    .map((part) =>
      part.length === 1
        ? part.toUpperCase()
        : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join("+");
}

/**
 * 💡 キー割り当ての公開情報を集める。組み込み分は共有カタログ、
 * 💡 拡張分は所有ウィンドウで登録済みの分だけ。args の値は返さない。
 */
function collectKeybindings(
  entry: RunningExtension,
): ExtensionKeybindingInfo[] {
  const bindings: ExtensionKeybindingInfo[] =
    builtinKeybindingInfos().map((binding) => ({
      source: "builtin",
      key: binding.key,
      displayKey: binding.displayKey,
      command: binding.command,
      title: binding.title,
      when: binding.when,
      extensionId: null,
      scope: null,
      argCount: 0,
      reserved: true,
    }));
  const provided: ExtensionKeybindingInfo[] = [];
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    for (const registration of target.keybindingRegistrations.values()) {
      for (const binding of registration.bindings) {
        provided.push({
          source: "extension",
          key: binding.key,
          displayKey: displayKeybindingKey(binding.key),
          command: sanitizeStatusBarText(
            binding.command,
            MAX_EXTENSION_ID_CHARS,
          ),
          title: "",
          when: binding.when,
          extensionId: target.info.id,
          scope: target.info.scope,
          argCount: binding.args.length,
          reserved: false,
        });
      }
    }
  }
  provided.sort(
    (a, b) =>
      (a.extensionId ?? "").localeCompare(b.extensionId ?? "") ||
      a.key.localeCompare(b.key),
  );
  return [...bindings, ...provided];
}

/** 💡 キー割り当ての一覧を返す。参照のみで実行はできない。 */
function getKeybindings(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionKeybindingListResult {
  requireWorkbenchInfoOperation(entry, "workbench.keybindings");
  const maxResults = keybindingSnippetListLimit(args.maxResults, "キー割り当て");
  const source = runConfigurationSource(
    args.source,
    ["builtin", "extension"] as const,
    "キー割り当て",
  );
  const collected = collectKeybindings(entry);
  const filtered =
    source === null
      ? collected
      : collected.filter((item) => item.source === source);
  return {
    bindings: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 キーで割り当て1件を返す。無い・同じキーが複数ある場合は null
 * 💡 （由来を指定すれば絞り込める）。本体のキーも参照できる。
 */
function getKeybinding(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionKeybindingInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.keybindings");
  const key = asKeybindingKey(args.key, true);
  const source = runConfigurationSource(
    args.source,
    ["builtin", "extension"] as const,
    "キー割り当て",
  );
  const matches = collectKeybindings(entry).filter(
    (item) =>
      item.key === key && (source === null || item.source === source),
  );
  return matches.length === 1 ? matches[0] : null;
}

/** 💡 キー割り当ての登録形式と組み込み一覧を返す。 */
function getKeybindingFormat(
  entry: RunningExtension,
): ExtensionKeybindingFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.keybindings");
  return {
    modifiers: Object.entries(KEYBINDING_MODIFIER_ALIASES).map(
      ([id, aliases]) => ({ id, aliases: [...aliases] }),
    ),
    whenValues: KEYBINDING_WHEN_VALUES.map((value) => ({ ...value })),
    fields: KEYBINDING_REGISTRATION_FIELDS.map((field) => ({ ...field })),
    builtin: builtinKeybindingInfos(),
  };
}

/** 💡 キー割り当ての件数を由来・when で集計する。 */
function getKeybindingCounts(
  entry: RunningExtension,
): ExtensionKeybindingCounts {
  requireWorkbenchInfoOperation(entry, "workbench.keybindings");
  const collected = collectKeybindings(entry);
  const counts: ExtensionKeybindingCounts = {
    total: collected.length,
    bySource: { builtin: 0, extension: 0 },
    byWhen: { always: 0, editorFocus: 0 },
    registrations: 0,
  };
  for (const item of collected) {
    counts.bySource[item.source] += 1;
    counts.byWhen[item.when] += 1;
  }
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    counts.registrations += target.keybindingRegistrations.size;
  }
  return counts;
}

/**
 * 💡 スニペットの公開情報を集める。所有ウィンドウで登録済みの分だけ。
 * 💡 本文は返さず、文字数とタブストップの有無だけを返す。
 */
function collectSnippets(entry: RunningExtension): ExtensionSnippetInfo[] {
  const snippets: ExtensionSnippetInfo[] = [];
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    for (const registration of target.snippetRegistrations.values()) {
      for (const snippet of registration.snippets) {
        snippets.push({
          source: "extension",
          extensionId: target.info.id,
          scope: target.info.scope,
          languages: registration.languages.slice(0, 8),
          label: sanitizeStatusBarText(
            snippet.label,
            MAX_SNIPPET_LABEL_CHARS,
          ),
          prefix: sanitizeStatusBarText(
            snippet.prefix,
            MAX_SNIPPET_PREFIX_CHARS,
          ),
          description: sanitizeStatusBarText(
            snippet.description,
            MAX_SNIPPET_DESCRIPTION_CHARS,
          ),
          detail: sanitizeStatusBarText(
            snippet.detail,
            MAX_SNIPPET_DETAIL_CHARS,
          ),
          bodyLength: snippet.body.length,
          hasTabstops: /\$\d|\$\{\d/.test(snippet.body),
        });
      }
    }
  }
  snippets.sort(
    (a, b) =>
      a.extensionId.localeCompare(b.extensionId) ||
      a.prefix.localeCompare(b.prefix) ||
      a.label.localeCompare(b.label),
  );
  return snippets;
}

/** 💡 スニペットの一覧を返す。対象言語で絞り込める。参照のみ。 */
function getSnippets(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionSnippetListResult {
  requireWorkbenchInfoOperation(entry, "workbench.snippets");
  const maxResults = keybindingSnippetListLimit(args.maxResults, "スニペット");
  let language: string | null = null;
  if (args.language !== undefined && args.language !== null) {
    if (
      typeof args.language !== "string" ||
      args.language.trim() === "" ||
      args.language.length > MAX_LANGUAGE_ID_CHARS ||
      /[\u0000-\u001f\u007f]/.test(args.language)
    ) {
      throw new Error("スニペットの対象言語が不正です。");
    }
    language = args.language.trim();
  }
  const collected = collectSnippets(entry);
  const targetLanguage = language;
  const filtered =
    targetLanguage === null
      ? collected
      : collected.filter(
          (item) =>
            item.languages.includes("*") ||
            item.languages.includes(targetLanguage),
        );
  return {
    snippets: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/** 💡 スニペットの登録形式と上限を返す。 */
function getSnippetFormat(
  entry: RunningExtension,
): ExtensionSnippetFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.snippets");
  return {
    fields: SNIPPET_REGISTRATION_FIELDS.map((field) => ({ ...field })),
    maxRegistrationsPerExtension: MAX_SNIPPET_REGISTRATIONS_PER_EXTENSION,
    maxSnippetsPerRegistration: MAX_SNIPPETS_PER_REGISTRATION,
    maxSnippetsPerExtension: MAX_SNIPPETS_PER_EXTENSION,
  };
}

/** 💡 スニペットの件数を対象言語別に集計する。 */
function getSnippetCounts(entry: RunningExtension): ExtensionSnippetCounts {
  requireWorkbenchInfoOperation(entry, "workbench.snippets");
  const collected = collectSnippets(entry);
  const byLanguage = new Map<string, number>();
  for (const item of collected) {
    for (const language of item.languages) {
      byLanguage.set(language, (byLanguage.get(language) ?? 0) + 1);
    }
  }
  let registrations = 0;
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    registrations += target.snippetRegistrations.size;
  }
  return {
    total: collected.length,
    registrations,
    byLanguage: [...byLanguage.entries()]
      .map(([language, count]) => ({ language, count }))
      .sort(
        (a, b) =>
          b.count - a.count || a.language.localeCompare(b.language),
      )
      .slice(0, MAX_SNIPPET_LANGUAGE_COUNTS),
  };
}

/** 💡 テーマ情報の一覧上限を検証する。 */
function themeInfoListLimit(value: unknown, label: string): number {
  if (value === undefined || value === null) {
    return MAX_THEME_INFO_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_THEME_INFO_RETURNED
  ) {
    throw new Error(
      `${label}の上限は1〜${MAX_THEME_INFO_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/** 💡 テーマの識別子（設定保存形または拡張内の名前）を検証する。 */
function asThemeInfoId(value: unknown, label: string): string {
  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    value.length > MAX_THEME_INFO_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new Error(`${label}の id が不正です。`);
  }
  return value.trim();
}

/** 💡 名前空間化したテーマ id から拡張内の名前を取り出す。 */
function themeLocalId(id: string): string {
  return id.split(":").pop() ?? id;
}

type CollectedColorTheme = {
  info: ExtensionColorThemeInfo;
  colors: Record<string, string>;
  editorColors: Record<string, string>;
  tokenColors: ExtensionTokenColor[];
};

/**
 * 💡 カラーテーマの公開情報を集める。組み込み分は共有カタログ、
 * 💡 拡張分は所有ウィンドウで登録済みの分だけ。
 */
function collectColorThemes(
  entry: RunningExtension,
): CollectedColorTheme[] {
  const collected: CollectedColorTheme[] = COLOR_THEMES.map((theme) => ({
    info: {
      source: "builtin",
      id: theme.id,
      localId: theme.id,
      label: theme.label,
      colorScheme: theme.colorScheme,
      monacoBase: theme.monacoBase,
      extensionId: null,
      scope: null,
      isDefault: theme.id === DEFAULT_COLOR_THEME_ID,
      colorCount: 0,
      editorColorCount: Object.keys(theme.monacoColors).length,
      tokenColorCount: 0,
    },
    colors: {},
    editorColors: { ...theme.monacoColors },
    tokenColors: [],
  }));
  const provided: CollectedColorTheme[] = [];
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    for (const registration of target.colorThemeRegistrations.values()) {
      for (const theme of registration.themes) {
        provided.push({
          info: {
            source: "extension",
            id: theme.id,
            localId: themeLocalId(theme.id),
            label: sanitizeStatusBarText(theme.label, MAX_THEME_LABEL_CHARS),
            colorScheme: theme.colorScheme,
            monacoBase: theme.monacoBase,
            extensionId: target.info.id,
            scope: target.info.scope,
            isDefault: false,
            colorCount: Object.keys(theme.colors).length,
            editorColorCount: Object.keys(theme.editorColors).length,
            tokenColorCount: theme.tokenColors.length,
          },
          colors: { ...theme.colors },
          editorColors: { ...theme.editorColors },
          tokenColors: theme.tokenColors.map((token) => ({ ...token })),
        });
      }
    }
  }
  provided.sort(
    (a, b) =>
      (a.info.extensionId ?? "").localeCompare(b.info.extensionId ?? "") ||
      a.info.localId.localeCompare(b.info.localId),
  );
  return [...collected, ...provided];
}

/** 💡 カラーテーマの一覧を返す。参照のみで変更はできない。 */
function getColorThemes(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionColorThemeListResult {
  requireWorkbenchInfoOperation(entry, "workbench.colorThemes");
  const maxResults = themeInfoListLimit(args.maxResults, "カラーテーマ");
  const source = runConfigurationSource(
    args.source,
    ["builtin", "extension"] as const,
    "カラーテーマ",
  );
  const collected = collectColorThemes(entry).map((item) => item.info);
  const filtered =
    source === null
      ? collected
      : collected.filter((item) => item.source === source);
  return {
    themes: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 id でカラーテーマ1件の詳細を返す。設定保存形と拡張内の名前の
 * 💡 どちらでも引ける。無い・複数ある場合は null。
 */
function getColorTheme(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionColorThemeDetail | null {
  requireWorkbenchInfoOperation(entry, "workbench.colorThemes");
  const id = asThemeInfoId(args.id, "カラーテーマ");
  const source = runConfigurationSource(
    args.source,
    ["builtin", "extension"] as const,
    "カラーテーマ",
  );
  const matches = collectColorThemes(entry).filter(
    (item) =>
      (item.info.id === id || item.info.localId === id) &&
      (source === null || item.info.source === source),
  );
  if (matches.length !== 1) return null;
  const match = matches[0];
  return {
    ...match.info,
    colors: match.colors,
    editorColors: match.editorColors,
    tokenColors: match.tokenColors,
  };
}

/** 💡 カラーテーマの登録形式と許可キー・上限を返す。 */
function getColorThemeFormat(
  entry: RunningExtension,
): ExtensionColorThemeFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.colorThemes");
  return {
    fields: COLOR_THEME_REGISTRATION_FIELDS.map((field) => ({ ...field })),
    colorSchemes: COLOR_SCHEME_VALUES.map((value) => ({ ...value })),
    monacoBases: MONACO_BASE_VALUES.map((value) => ({ ...value })),
    colorKeys: [...THEME_COLOR_KEYS],
    requiredColorKeys: [...REQUIRED_THEME_COLOR_KEYS],
    editorColorKeys: [...EDITOR_COLOR_KEYS],
    maxRegistrationsPerExtension: MAX_THEME_REGISTRATIONS_PER_EXTENSION,
    maxThemesPerRegistration: MAX_THEMES_PER_REGISTRATION,
    maxThemesPerExtension: MAX_THEMES_PER_EXTENSION,
    maxTokenColorsPerTheme: MAX_TOKEN_COLORS_PER_THEME,
  };
}

/** 💡 カラーテーマの件数を由来・配色の向きで集計する。 */
function getColorThemeCounts(
  entry: RunningExtension,
): ExtensionColorThemeCounts {
  requireWorkbenchInfoOperation(entry, "workbench.colorThemes");
  const collected = collectColorThemes(entry);
  const counts: ExtensionColorThemeCounts = {
    total: collected.length,
    bySource: { builtin: 0, extension: 0 },
    byColorScheme: { dark: 0, light: 0 },
    registrations: 0,
  };
  for (const item of collected) {
    counts.bySource[item.info.source] += 1;
    counts.byColorScheme[item.info.colorScheme] += 1;
  }
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    counts.registrations += target.colorThemeRegistrations.size;
  }
  return counts;
}

/**
 * 💡 現在選択中のテーマ id を本体設定から読む。設定経路が無い環境
 * 💡 では参照できない（fail-closed）。変更経路は提供しない。
 */
async function readSelectedThemeId(
  entry: RunningExtension,
  key: "workbench.colorTheme" | "workbench.iconTheme",
): Promise<string> {
  const services = entry.services;
  if (services === null || services.getAppSettings === undefined) {
    throw new Error("この環境では選択中のテーマを参照できません。");
  }
  const values = await services.getAppSettings({
    workspaceRoot: entry.workspaceRoot,
  });
  const def = settingDef(key);
  const value = values[key];
  const resolved =
    def === undefined
      ? value
      : value === undefined
        ? def.default
        : validateSettingValue(def, value);
  return typeof resolved === "string" ? resolved : "";
}

/** 💡 現在選択中のカラーテーマを返す。 */
async function getCurrentColorTheme(
  entry: RunningExtension,
): Promise<ExtensionCurrentColorTheme> {
  requireWorkbenchInfoOperation(entry, "workbench.colorThemes");
  const id = await readSelectedThemeId(entry, "workbench.colorTheme");
  const theme = isColorThemeSettingId(id)
    ? (collectColorThemes(entry).find((item) => item.info.id === id)
        ?.info ?? null)
    : null;
  return { id, available: theme !== null, theme };
}

type CollectedIconTheme = {
  info: ExtensionIconThemeInfo;
  icons: ExtensionFileIcon[];
};

/**
 * 💡 ファイルアイコンテーマの公開情報を集める。組み込み分は共有
 * 💡 カタログ、拡張分は所有ウィンドウで登録済みの分だけ。
 */
function collectIconThemes(entry: RunningExtension): CollectedIconTheme[] {
  const collected: CollectedIconTheme[] = builtinIconThemeInfos().map(
    (theme) => ({
      info: {
        source: "builtin",
        id: theme.id,
        localId: theme.id,
        label: theme.label,
        extensionId: null,
        scope: null,
        isDefault: theme.id === DEFAULT_ICON_THEME_ID,
        iconCount: 0,
        extensionAssociationCount: 0,
        fileNameAssociationCount: 0,
        languageAssociationCount: 0,
        folderIconCount: 0,
        hasDefaultFile: true,
        hasDefaultFolder: true,
      },
      icons: [],
    }),
  );
  const provided: CollectedIconTheme[] = [];
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    for (const registration of target.iconThemeRegistrations.values()) {
      for (const theme of registration.themes) {
        provided.push({
          info: {
            source: "extension",
            id: theme.id,
            localId: themeLocalId(theme.id),
            label: sanitizeStatusBarText(theme.label, MAX_THEME_LABEL_CHARS),
            extensionId: target.info.id,
            scope: target.info.scope,
            isDefault: false,
            iconCount: theme.icons.length,
            extensionAssociationCount: theme.icons.reduce(
              (sum, icon) => sum + icon.extensions.length,
              0,
            ),
            fileNameAssociationCount: theme.icons.reduce(
              (sum, icon) => sum + icon.fileNames.length,
              0,
            ),
            languageAssociationCount: theme.icons.reduce(
              (sum, icon) => sum + icon.languages.length,
              0,
            ),
            folderIconCount: theme.icons.filter((icon) => icon.folder)
              .length,
            hasDefaultFile: theme.icons.some((icon) => icon.defaultFile),
            hasDefaultFolder: theme.icons.some(
              (icon) => icon.defaultFolder,
            ),
          },
          icons: theme.icons.map((icon) => ({
            ...icon,
            extensions: [...icon.extensions],
            fileNames: [...icon.fileNames],
            languages: [...icon.languages],
          })),
        });
      }
    }
  }
  provided.sort(
    (a, b) =>
      (a.info.extensionId ?? "").localeCompare(b.info.extensionId ?? "") ||
      a.info.localId.localeCompare(b.info.localId),
  );
  return [...collected, ...provided];
}

/** 💡 アイコンテーマの一覧を返す。参照のみで変更はできない。 */
function getIconThemes(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionIconThemeListResult {
  requireWorkbenchInfoOperation(entry, "workbench.iconThemes");
  const maxResults = themeInfoListLimit(args.maxResults, "アイコンテーマ");
  const source = runConfigurationSource(
    args.source,
    ["builtin", "extension"] as const,
    "アイコンテーマ",
  );
  const collected = collectIconThemes(entry).map((item) => item.info);
  const filtered =
    source === null
      ? collected
      : collected.filter((item) => item.source === source);
  return {
    themes: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 id でアイコンテーマ1件の詳細を返す。設定保存形と拡張内の名前の
 * 💡 どちらでも引ける。無い・複数ある場合は null。
 */
function getIconTheme(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionIconThemeDetail | null {
  requireWorkbenchInfoOperation(entry, "workbench.iconThemes");
  const id = asThemeInfoId(args.id, "アイコンテーマ");
  const source = runConfigurationSource(
    args.source,
    ["builtin", "extension"] as const,
    "アイコンテーマ",
  );
  const matches = collectIconThemes(entry).filter(
    (item) =>
      (item.info.id === id || item.info.localId === id) &&
      (source === null || item.info.source === source),
  );
  if (matches.length !== 1) return null;
  const match = matches[0];
  return {
    ...match.info,
    icons: match.icons.slice(0, MAX_ICON_INFO_RETURNED),
    iconsTruncated: match.icons.length > MAX_ICON_INFO_RETURNED,
  };
}

/** 💡 アイコンテーマの登録形式と上限を返す。 */
function getIconThemeFormat(
  entry: RunningExtension,
): ExtensionIconThemeFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.iconThemes");
  return {
    fields: ICON_THEME_REGISTRATION_FIELDS.map((field) => ({ ...field })),
    maxRegistrationsPerExtension: MAX_ICON_THEME_REGISTRATIONS_PER_EXTENSION,
    maxThemesPerRegistration: MAX_ICON_THEMES_PER_REGISTRATION,
    maxThemesPerExtension: MAX_ICON_THEMES_PER_EXTENSION,
    maxIconsPerTheme: MAX_ICONS_PER_THEME,
    maxAssociationsPerIcon: MAX_ICON_ASSOCIATIONS,
    maxGlyphCodePoints: MAX_ICON_GLYPH_CODE_POINTS,
  };
}

/** 💡 アイコンテーマの件数を由来で集計する。 */
function getIconThemeCounts(
  entry: RunningExtension,
): ExtensionIconThemeCounts {
  requireWorkbenchInfoOperation(entry, "workbench.iconThemes");
  const collected = collectIconThemes(entry);
  const counts: ExtensionIconThemeCounts = {
    total: collected.length,
    bySource: { builtin: 0, extension: 0 },
    registrations: 0,
  };
  for (const item of collected) {
    counts.bySource[item.info.source] += 1;
  }
  for (const target of running.values()) {
    if (target.ownerId !== entry.ownerId) continue;
    counts.registrations += target.iconThemeRegistrations.size;
  }
  return counts;
}

/** 💡 現在選択中のアイコンテーマを返す。 */
async function getCurrentIconTheme(
  entry: RunningExtension,
): Promise<ExtensionCurrentIconTheme> {
  requireWorkbenchInfoOperation(entry, "workbench.iconThemes");
  const id = await readSelectedThemeId(entry, "workbench.iconTheme");
  const theme = isIconThemeSettingId(id)
    ? (collectIconThemes(entry).find((item) => item.info.id === id)?.info ??
      null)
    : null;
  return { id, available: theme !== null, theme };
}

/** 💡 設定スキーマの定義を公開情報へ整える。現在値は含めない。 */
function asSettingDefinitionInfo(
  def: (typeof SETTING_DEFS)[number],
): ExtensionSettingDefinitionInfo {
  const category = settingCategoryOf(def.key);
  if (category === null) {
    throw new Error(`設定項目の分類が不正です: ${def.key}`);
  }
  return {
    key: def.key.slice(0, MAX_SETTING_KEY_CHARS),
    title: sanitizeStatusBarText(
      def.title,
      MAX_SETTING_DEFINITION_TEXT_CHARS,
    ).trim(),
    description: sanitizeStatusBarText(
      def.description,
      MAX_SETTING_DEFINITION_TEXT_CHARS,
    ).trim(),
    category,
    type: def.type,
    default: def.default,
    min: def.min ?? null,
    max: def.max ?? null,
    maxLength: def.maxLength ?? null,
    values: (def.values ?? []).slice(0, SETTING_LIMIT_LIMITS.valuesReturned),
    pattern:
      def.pattern === undefined
        ? null
        : def.pattern.source.slice(0, MAX_SETTING_DEFINITION_TEXT_CHARS),
    scope: def.scope,
    workspaceAllowed: def.scope === "both",
  };
}

/** 💡 設定項目の定義の一覧上限を検証する。 */
function settingDefinitionListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_SETTING_DEFINITIONS_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_SETTING_DEFINITIONS_RETURNED
  ) {
    throw new Error(
      `設定項目の定義の上限は1〜${MAX_SETTING_DEFINITIONS_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/** 💡 設定項目の定義の絞り込み値を検証する。未指定は null（全件）。 */
function settingDefinitionFilter<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
): T | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`設定項目の定義の${label}が不正です。`);
  }
  return value as T;
}

/**
 * 💡 設定項目の定義の一覧を返す。分類・範囲・型で絞り込める。
 * 💡 参照のみで現在値の変更はできない。
 */
function getSettingDefinitions(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionSettingDefinitionListResult {
  requireWorkbenchInfoOperation(entry, "workbench.settingDefinitions");
  const maxResults = settingDefinitionListLimit(args.maxResults);
  const category = settingDefinitionFilter(
    args.category,
    SETTING_CATEGORY_VALUES.map((value) => value.id),
    "分類",
  );
  const scope = settingDefinitionFilter(
    args.scope,
    SETTING_SCOPE_VALUES.map((value) => value.id),
    "範囲",
  );
  const type = settingDefinitionFilter(
    args.type,
    SETTING_TYPE_VALUES.map((value) => value.id),
    "型",
  );
  const filtered = SETTING_DEFS.map(asSettingDefinitionInfo).filter(
    (definition) =>
      (category === null || definition.category === category) &&
      (scope === null || definition.scope === scope) &&
      (type === null || definition.type === type),
  );
  return {
    definitions: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 キーで設定項目の定義1件を返す。未知のキーは null、形式が
 * 💡 不正なキーは拒否する。
 */
function getSettingDefinition(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionSettingDefinitionInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.settingDefinitions");
  const key = args.key;
  if (
    typeof key !== "string" ||
    key.trim() === "" ||
    key.length > MAX_SETTING_KEY_CHARS ||
    /[\u0000-\u001f\u007f]/.test(key)
  ) {
    throw new Error("設定項目のキーが不正です。");
  }
  const def = settingDef(key.trim());
  return def === undefined ? null : asSettingDefinitionInfo(def);
}

/** 💡 設定項目の定義形式と上限を返す。 */
function getSettingDefinitionFormat(
  entry: RunningExtension,
): ExtensionSettingDefinitionFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.settingDefinitions");
  return {
    fields: SETTING_DEFINITION_FIELDS.map((field) => ({ ...field })),
    types: SETTING_TYPE_VALUES.map((value) => ({ ...value })),
    scopes: SETTING_SCOPE_VALUES.map((value) => ({ ...value })),
    categories: SETTING_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxDefinitionsReturned: MAX_SETTING_DEFINITIONS_RETURNED,
    maxKeyChars: MAX_SETTING_KEY_CHARS,
  };
}

/** 💡 設定項目の定義の件数を型・範囲・分類で集計する。 */
function getSettingDefinitionCounts(
  entry: RunningExtension,
): ExtensionSettingDefinitionCounts {
  requireWorkbenchInfoOperation(entry, "workbench.settingDefinitions");
  const counts: ExtensionSettingDefinitionCounts = {
    total: SETTING_DEFS.length,
    byType: { number: 0, string: 0, boolean: 0, enum: 0 },
    byScope: { both: 0, user: 0 },
    byCategory: { editor: 0, workbench: 0 },
  };
  for (const def of SETTING_DEFS) {
    const definition = asSettingDefinitionInfo(def);
    counts.byType[definition.type] += 1;
    counts.byScope[definition.scope] += 1;
    counts.byCategory[definition.category] += 1;
  }
  return counts;
}

/** 💡 この拡張が現在使っている表示系の件数を返す。 */
function displayCurrentCount(
  entry: RunningExtension,
  surfaceId: string,
): number {
  switch (surfaceId) {
    case "notification":
      return entry.pendingNotifications.size;
    case "output":
      return entry.outputChannels.size;
    case "statusBar":
      return entry.statusBarItems.size;
    case "quickPick":
      return entry.pendingQuickPick === null ? 0 : 1;
    case "inputBox":
      return entry.pendingInputBox === null ? 0 : 1;
    case "progress":
      return entry.progressItems.size;
    case "treeView":
      return entry.treeViews.size;
    case "webview":
      return entry.webviewPanels.size;
    default:
      return 0;
  }
}

/** 💡 表示系の公開情報を複製し、現在の使用件数を付ける。 */
function asDisplaySurfaceInfo(
  entry: RunningExtension,
  surface: DisplaySurfaceInfo,
): ExtensionDisplaySurfaceInfo {
  return {
    id: surface.id.slice(0, MAX_DISPLAY_SURFACE_ID_CHARS),
    title: sanitizeStatusBarText(surface.title, MAX_DISPLAY_TEXT_CHARS).trim(),
    description: sanitizeStatusBarText(
      surface.description,
      MAX_DISPLAY_TEXT_CHARS,
    ).trim(),
    category: surface.category,
    capability: surface.capability,
    methods: surface.methods.slice(0, 16),
    limits: surface.limits.map(
      (entryLimit): DisplayLimitInfo => ({ ...entryLimit }),
    ),
    fields: surface.fields.map((field) => ({ ...field })),
    currentCount: displayCurrentCount(entry, surface.id),
  };
}

/** 💡 表示系の一覧上限を検証する。 */
function displaySurfaceListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_DISPLAY_SURFACES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DISPLAY_SURFACES_RETURNED
  ) {
    throw new Error(
      `表示系の上限は1〜${MAX_DISPLAY_SURFACES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 表示系の一覧を返す。分類で絞り込める。参照のみで
 * 💡 表示・変更はできない。
 */
function getDisplaySurfaces(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDisplaySurfaceListResult {
  requireWorkbenchInfoOperation(entry, "workbench.displayInfo");
  const maxResults = displaySurfaceListLimit(args.maxResults);
  let category: DisplayCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = DISPLAY_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as DisplayCategoryId)
    ) {
      throw new Error("表示系の分類が不正です。");
    }
    category = args.category as DisplayCategoryId;
  }
  const filtered = DISPLAY_SURFACES.filter(
    (surface) => category === null || surface.category === category,
  ).map((surface) => asDisplaySurfaceInfo(entry, surface));
  return {
    surfaces: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで表示系1件を返す。未知のIDは null、形式が不正なIDは
 * 💡 拒否する。
 */
function getDisplaySurface(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDisplaySurfaceInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.displayInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_DISPLAY_SURFACE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("表示系のIDが不正です。");
  }
  const surface = displaySurfaceForId(id.trim());
  return surface === null ? null : asDisplaySurfaceInfo(entry, surface);
}

/** 💡 表示系の形式と上限を返す。 */
function getDisplayFormat(
  entry: RunningExtension,
): ExtensionDisplayFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.displayInfo");
  return {
    fields: DISPLAY_SURFACE_FIELDS.map((field) => ({ ...field })),
    categories: DISPLAY_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxSurfacesReturned: MAX_DISPLAY_SURFACES_RETURNED,
    maxSurfaceIdChars: MAX_DISPLAY_SURFACE_ID_CHARS,
  };
}

/** 💡 表示系の件数を分類で集計する。 */
function getDisplayCounts(
  entry: RunningExtension,
): ExtensionDisplayCounts {
  requireWorkbenchInfoOperation(entry, "workbench.displayInfo");
  const counts: ExtensionDisplayCounts = {
    total: DISPLAY_SURFACES.length,
    byCategory: { message: 0, panel: 0, bar: 0, modal: 0, indicator: 0 },
    totalLimits: 0,
  };
  for (const surface of DISPLAY_SURFACES) {
    counts.byCategory[surface.category] += 1;
    counts.totalLimits += surface.limits.length;
  }
  return counts;
}

/** 💡 エディター・タブ操作の公開情報を複製し、現在の応答待ち件数を付ける。 */
function asEditorTabOperationInfo(
  entry: RunningExtension,
  operation: EditorTabOperationInfo,
): ExtensionEditorTabOperationInfo {
  return {
    id: operation.id.slice(0, MAX_EDITOR_TAB_OPERATION_ID_CHARS),
    title: sanitizeStatusBarText(
      operation.title,
      MAX_EDITOR_TAB_TEXT_CHARS,
    ).trim(),
    description: sanitizeStatusBarText(
      operation.description,
      MAX_EDITOR_TAB_TEXT_CHARS,
    ).trim(),
    category: operation.category,
    capability: operation.capability,
    methods: operation.methods.slice(0, 16),
    limits: operation.limits.map(
      (entryLimit): EditorTabLimitInfo => ({ ...entryLimit }),
    ),
    fields: operation.fields.map((field) => ({ ...field })),
    currentCount: entry.pendingEditorRequests.size,
  };
}

/** 💡 エディター・タブ操作の一覧上限を検証する。 */
function editorTabOperationListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_EDITOR_TAB_OPERATIONS_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_EDITOR_TAB_OPERATIONS_RETURNED
  ) {
    throw new Error(
      `エディター・タブ操作の上限は1〜${MAX_EDITOR_TAB_OPERATIONS_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 エディター・タブ操作の一覧を返す。分類で絞り込める。参照のみで
 * 💡 操作はできない。
 */
function getEditorTabOperations(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionEditorTabOperationListResult {
  requireWorkbenchInfoOperation(entry, "workbench.editorInfo");
  const maxResults = editorTabOperationListLimit(args.maxResults);
  let category: EditorTabCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = EDITOR_TAB_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as EditorTabCategoryId)
    ) {
      throw new Error("エディター・タブ操作の分類が不正です。");
    }
    category = args.category as EditorTabCategoryId;
  }
  const filtered = EDITOR_TAB_OPERATIONS.filter(
    (operation) => category === null || operation.category === category,
  ).map((operation) => asEditorTabOperationInfo(entry, operation));
  return {
    operations: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでエディター・タブ操作1件を返す。未知のIDは null、形式が
 * 💡 不正なIDは拒否する。
 */
function getEditorTabOperation(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionEditorTabOperationInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.editorInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_EDITOR_TAB_OPERATION_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("エディター・タブ操作のIDが不正です。");
  }
  const operation = editorTabOperationForId(id.trim());
  return operation === null
    ? null
    : asEditorTabOperationInfo(entry, operation);
}

/** 💡 エディター・タブ操作の形式と上限を返す。 */
function getEditorTabFormat(
  entry: RunningExtension,
): ExtensionEditorTabFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.editorInfo");
  return {
    fields: EDITOR_TAB_OPERATION_FIELDS.map((field) => ({ ...field })),
    categories: EDITOR_TAB_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxOperationsReturned: MAX_EDITOR_TAB_OPERATIONS_RETURNED,
    maxOperationIdChars: MAX_EDITOR_TAB_OPERATION_ID_CHARS,
  };
}

/** 💡 エディター・タブ操作の件数を分類で集計する。 */
function getEditorTabCounts(
  entry: RunningExtension,
): ExtensionEditorTabCounts {
  requireWorkbenchInfoOperation(entry, "workbench.editorInfo");
  const counts: ExtensionEditorTabCounts = {
    total: EDITOR_TAB_OPERATIONS.length,
    byCategory: { editor: 0, tabs: 0 },
    totalLimits: 0,
  };
  for (const operation of EDITOR_TAB_OPERATIONS) {
    counts.byCategory[operation.category] += 1;
    counts.totalLimits += operation.limits.length;
  }
  return counts;
}

/** 💡 この拡張が現在使っているワークベンチ操作の関連件数を返す。 */
function workbenchCurrentCount(
  entry: RunningExtension,
  operationId: string,
): number {
  switch (operationId) {
    case "executeCommand":
      return entry.pendingEditorRequests.size;
    case "getTasks":
    case "runTask":
    case "stopTask":
      return entry.runningWorkbenchTasks.size;
    default:
      return 0;
  }
}

/** 💡 ワークベンチ操作の公開情報を複製し、現在の関連件数を付ける。 */
function asWorkbenchOperationInfo(
  entry: RunningExtension,
  operation: WorkbenchOperationInfo,
): ExtensionWorkbenchOperationInfo {
  return {
    id: operation.id.slice(0, MAX_WORKBENCH_OPERATION_ID_CHARS),
    title: sanitizeStatusBarText(
      operation.title,
      MAX_WORKBENCH_TEXT_CHARS,
    ).trim(),
    description: sanitizeStatusBarText(
      operation.description,
      MAX_WORKBENCH_TEXT_CHARS,
    ).trim(),
    category: operation.category,
    capability: operation.capability,
    methods: operation.methods.slice(0, 16),
    limits: operation.limits.map(
      (entryLimit): WorkbenchLimitInfo => ({ ...entryLimit }),
    ),
    fields: operation.fields.map((field) => ({ ...field })),
    currentCount: workbenchCurrentCount(entry, operation.id),
  };
}

/** 💡 ワークベンチ操作の一覧上限を検証する。 */
function workbenchOperationListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_WORKBENCH_OPERATIONS_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_WORKBENCH_OPERATIONS_RETURNED
  ) {
    throw new Error(
      `ワークベンチ操作の上限は1〜${MAX_WORKBENCH_OPERATIONS_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ワークベンチ操作の一覧を返す。分類で絞り込める。参照のみで
 * 💡 操作はできない。
 */
function getWorkbenchOperations(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionWorkbenchOperationListResult {
  requireWorkbenchInfoOperation(entry, "workbench.operationInfo");
  const maxResults = workbenchOperationListLimit(args.maxResults);
  let category: WorkbenchCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = WORKBENCH_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as WorkbenchCategoryId)
    ) {
      throw new Error("ワークベンチ操作の分類が不正です。");
    }
    category = args.category as WorkbenchCategoryId;
  }
  const filtered = WORKBENCH_OPERATIONS.filter(
    (operation) => category === null || operation.category === category,
  ).map((operation) => asWorkbenchOperationInfo(entry, operation));
  return {
    operations: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでワークベンチ操作1件を返す。未知のIDは null、形式が
 * 💡 不正なIDは拒否する。
 */
function getWorkbenchOperation(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionWorkbenchOperationInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.operationInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_WORKBENCH_OPERATION_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ワークベンチ操作のIDが不正です。");
  }
  const operation = workbenchOperationForId(id.trim());
  return operation === null
    ? null
    : asWorkbenchOperationInfo(entry, operation);
}

/** 💡 ワークベンチ操作の形式と上限を返す。 */
function getWorkbenchFormat(
  entry: RunningExtension,
): ExtensionWorkbenchFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.operationInfo");
  return {
    fields: WORKBENCH_OPERATION_FIELDS.map((field) => ({ ...field })),
    categories: WORKBENCH_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxOperationsReturned: MAX_WORKBENCH_OPERATIONS_RETURNED,
    maxOperationIdChars: MAX_WORKBENCH_OPERATION_ID_CHARS,
  };
}

/** 💡 ワークベンチ操作の件数を分類で集計する。 */
function getWorkbenchCounts(
  entry: RunningExtension,
): ExtensionWorkbenchCounts {
  requireWorkbenchInfoOperation(entry, "workbench.operationInfo");
  const counts: ExtensionWorkbenchCounts = {
    total: WORKBENCH_OPERATIONS.length,
    byCategory: {
      commands: 0,
      settings: 0,
      terminals: 0,
      tasks: 0,
      debug: 0,
      git: 0,
      search: 0,
      problems: 0,
      workspace: 0,
    },
    totalLimits: 0,
  };
  for (const operation of WORKBENCH_OPERATIONS) {
    counts.byCategory[operation.category] += 1;
    counts.totalLimits += operation.limits.length;
  }
  return counts;
}

/** 💡 権限の公開情報を複製し、この拡張の宣言有無を付ける。 */
function asPermissionInfo(
  entry: RunningExtension,
  permission: PermissionInfo,
): ExtensionPermissionInfo {
  return {
    id: permission.id.slice(0, MAX_PERMISSION_ID_CHARS),
    since: permission.since,
    description: sanitizeStatusBarText(
      permission.description,
      MAX_PERMISSION_TEXT_CHARS,
    ).trim(),
    category: permission.category,
    namespace: permission.namespace,
    declared: entry.info.capabilities.includes(permission.id),
  };
}

/** 💡 権限の一覧上限を検証する。 */
function permissionListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_PERMISSIONS_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_PERMISSIONS_RETURNED
  ) {
    throw new Error(
      `権限の上限は1〜${MAX_PERMISSIONS_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 権限カタログの一覧を返す。分類・導入版・宣言有無で絞り込める。
 * 💡 参照のみで付与・剥奪はできない。
 */
function getPermissions(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionPermissionListResult {
  requireWorkbenchInfoOperation(entry, "workbench.permissionInfo");
  const maxResults = permissionListLimit(args.maxResults);
  let category: PermissionCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = PERMISSION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as PermissionCategoryId)
    ) {
      throw new Error("権限の分類が不正です。");
    }
    category = args.category as PermissionCategoryId;
  }
  let since: string | null = null;
  if (args.since !== undefined && args.since !== null) {
    if (
      typeof args.since !== "string" ||
      !/^\d+\.\d+\.\d+$/.test(args.since.trim())
    ) {
      throw new Error("権限の導入版が不正です。");
    }
    since = args.since.trim();
  }
  let declared: boolean | null = null;
  if (args.declared !== undefined && args.declared !== null) {
    if (typeof args.declared !== "boolean") {
      throw new Error("権限の宣言有無の指定が不正です。");
    }
    declared = args.declared;
  }
  const filtered = PERMISSIONS.filter(
    (permission) =>
      (category === null || permission.category === category) &&
      (since === null || permission.since === since) &&
      (declared === null ||
        entry.info.capabilities.includes(permission.id) === declared),
  ).map((permission) => asPermissionInfo(entry, permission));
  return {
    permissions: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで権限1件を返す。未知のIDは null、形式が不正なIDは拒否する。
 */
function getPermission(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionPermissionInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.permissionInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_PERMISSION_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("権限のIDが不正です。");
  }
  const permission = permissionForId(id.trim());
  return permission === null ? null : asPermissionInfo(entry, permission);
}

/** 💡 権限の形式と上限を返す。 */
function getPermissionFormat(
  entry: RunningExtension,
): ExtensionPermissionFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.permissionInfo");
  return {
    fields: PERMISSION_FIELDS.map((field) => ({ ...field })),
    categories: PERMISSION_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxPermissionsReturned: MAX_PERMISSIONS_RETURNED,
    maxPermissionIdChars: MAX_PERMISSION_ID_CHARS,
  };
}

/** 💡 権限の件数を分類・導入版で集計する。 */
function getPermissionCounts(
  entry: RunningExtension,
): ExtensionPermissionCounts {
  requireWorkbenchInfoOperation(entry, "workbench.permissionInfo");
  const counts: ExtensionPermissionCounts = {
    total: PERMISSIONS.length,
    byCategory: {
      contribution: 0,
      workspace: 0,
      window: 0,
      execution: 0,
      storage: 0,
      editor: 0,
      workbench: 0,
    },
    bySince: {},
    declaredCount: 0,
  };
  for (const permission of PERMISSIONS) {
    counts.byCategory[permission.category] += 1;
    counts.bySince[permission.since] =
      (counts.bySince[permission.since] ?? 0) + 1;
    if (entry.info.capabilities.includes(permission.id)) {
      counts.declaredCount += 1;
    }
  }
  return counts;
}

/** 💡 この拡張のマニフェストで宣言項目に値が入っている件数を返す。 */
function manifestCurrentCount(
  entry: RunningExtension,
  id: string,
): number {
  switch (id) {
    case "name":
    case "version":
      return 1;
    case "publisher":
      return entry.info.publisher === "" ? 0 : 1;
    case "displayName":
      return entry.info.displayName === entry.info.name ? 0 : 1;
    case "description":
      return entry.info.description === "" ? 0 : 1;
    case "main":
      return entry.info.main === null || entry.info.main.trim() === ""
        ? 0
        : 1;
    case "activationEvents":
      return entry.info.activationEvents.length;
    case "contributes.commands":
      return entry.info.commands.length;
    case "capabilities":
      return entry.info.capabilities.length;
    case "engines.touwa":
      return entry.info.engineRequirement === null ? 0 : 1;
    case "apiVersion":
      return entry.info.apiVersionRequirement === null ? 0 : 1;
    default:
      return 0;
  }
}

/** 💡 マニフェスト宣言項目の公開情報を複製し、宣言状況を付ける。 */
function asManifestDeclarationInfo(
  entry: RunningExtension,
  declaration: ManifestDeclarationInfo,
): ExtensionManifestDeclarationInfo {
  const currentCount = manifestCurrentCount(entry, declaration.id);
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_MANIFEST_TEXT_CHARS).trim();
  return {
    id: declaration.id.slice(0, MAX_MANIFEST_DECLARATION_ID_CHARS),
    title: clean(declaration.title),
    description: clean(declaration.description),
    category: declaration.category,
    type: declaration.type,
    required: declaration.required,
    pattern:
      declaration.pattern === null ? null : clean(declaration.pattern),
    limits: declaration.limits.map((limit) => ({ ...limit })),
    fields: declaration.fields.map((field) => ({ ...field })),
    declared: currentCount > 0,
    currentCount,
  };
}

/** 💡 マニフェスト宣言項目の一覧上限を検証する。 */
function manifestListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_MANIFEST_DECLARATIONS_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_MANIFEST_DECLARATIONS_RETURNED
  ) {
    throw new Error(
      `マニフェスト宣言項目の上限は1〜${MAX_MANIFEST_DECLARATIONS_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 マニフェスト宣言項目の一覧を返す。分類・必須・宣言有無で絞り込める。
 * 💡 参照のみで宣言は変更できない。
 */
function getManifestDeclarations(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionManifestListResult {
  requireWorkbenchInfoOperation(entry, "workbench.manifestInfo");
  const maxResults = manifestListLimit(args.maxResults);
  let category: ManifestCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = MANIFEST_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ManifestCategoryId)
    ) {
      throw new Error("マニフェスト宣言項目の分類が不正です。");
    }
    category = args.category as ManifestCategoryId;
  }
  let required: boolean | null = null;
  if (args.required !== undefined && args.required !== null) {
    if (typeof args.required !== "boolean") {
      throw new Error("マニフェスト宣言項目の必須指定が不正です。");
    }
    required = args.required;
  }
  let declared: boolean | null = null;
  if (args.declared !== undefined && args.declared !== null) {
    if (typeof args.declared !== "boolean") {
      throw new Error("マニフェスト宣言項目の宣言有無の指定が不正です。");
    }
    declared = args.declared;
  }
  const filtered = MANIFEST_DECLARATIONS.filter(
    (declaration) =>
      (category === null || declaration.category === category) &&
      (required === null || declaration.required === required) &&
      (declared === null ||
        manifestCurrentCount(entry, declaration.id) > 0 === declared),
  ).map((declaration) => asManifestDeclarationInfo(entry, declaration));
  return {
    declarations: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでマニフェスト宣言項目1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getManifestDeclaration(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionManifestDeclarationInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.manifestInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_MANIFEST_DECLARATION_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("マニフェスト宣言項目のIDが不正です。");
  }
  const declaration = manifestDeclarationForId(id.trim());
  return declaration === null
    ? null
    : asManifestDeclarationInfo(entry, declaration);
}

/** 💡 マニフェスト宣言の形式と上限を返す。 */
function getManifestFormat(
  entry: RunningExtension,
): ExtensionManifestFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.manifestInfo");
  return {
    fields: MANIFEST_DECLARATION_FIELDS.map((field) => ({ ...field })),
    categories: MANIFEST_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxDeclarationsReturned: MAX_MANIFEST_DECLARATIONS_RETURNED,
    maxDeclarationIdChars: MAX_MANIFEST_DECLARATION_ID_CHARS,
  };
}

/** 💡 マニフェスト宣言項目の件数を分類・必須で集計する。 */
function getManifestCounts(
  entry: RunningExtension,
): ExtensionManifestCounts {
  requireWorkbenchInfoOperation(entry, "workbench.manifestInfo");
  const counts: ExtensionManifestCounts = {
    total: MANIFEST_DECLARATIONS.length,
    byCategory: {
      identity: 0,
      entry: 0,
      contribution: 0,
      capability: 0,
      compatibility: 0,
    },
    requiredCount: 0,
    declaredCount: 0,
    totalLimits: 0,
  };
  for (const declaration of MANIFEST_DECLARATIONS) {
    counts.byCategory[declaration.category] += 1;
    if (declaration.required) counts.requiredCount += 1;
    if (manifestCurrentCount(entry, declaration.id) > 0) {
      counts.declaredCount += 1;
    }
    counts.totalLimits += declaration.limits.length;
  }
  return counts;
}

/** 💡 互換判定の規則の公開情報を複製する。 */
function asCompatibilityRuleInfo(
  rule: CompatibilityRuleInfo,
): CompatibilityRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_COMPATIBILITY_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_COMPATIBILITY_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 互換判定の規則の一覧上限を検証する。 */
function compatibilityListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_COMPATIBILITY_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_COMPATIBILITY_RULES_RETURNED
  ) {
    throw new Error(
      `互換判定の規則の上限は1〜${MAX_COMPATIBILITY_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 互換判定の規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで判定結果や宣言は変更できない。
 */
function getCompatibilityRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionCompatibilityListResult {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityInfo");
  const maxResults = compatibilityListLimit(args.maxResults);
  let category: CompatibilityCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = COMPATIBILITY_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as CompatibilityCategoryId)
    ) {
      throw new Error("互換判定の規則の分類が不正です。");
    }
    category = args.category as CompatibilityCategoryId;
  }
  const filtered = COMPATIBILITY_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asCompatibilityRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで互換判定の規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getCompatibilityRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): CompatibilityRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_COMPATIBILITY_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("互換判定の規則のIDが不正です。");
  }
  const rule = compatibilityRuleForId(id.trim());
  return rule === null ? null : asCompatibilityRuleInfo(rule);
}

/** 💡 互換判定の形式と上限を返す。 */
function getCompatibilityFormat(
  entry: RunningExtension,
): ExtensionCompatibilityFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityInfo");
  return {
    fields: COMPATIBILITY_RULE_FIELDS.map((field) => ({ ...field })),
    categories: COMPATIBILITY_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_COMPATIBILITY_RULES_RETURNED,
    maxRuleIdChars: MAX_COMPATIBILITY_RULE_ID_CHARS,
  };
}

/** 💡 互換判定の規則の件数を分類で集計する。 */
function getCompatibilityCounts(
  entry: RunningExtension,
): ExtensionCompatibilityCounts {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityInfo");
  const counts: ExtensionCompatibilityCounts = {
    total: COMPATIBILITY_RULES.length,
    byCategory: { target: 0, range: 0, status: 0 },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of COMPATIBILITY_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の互換判定結果を返す。本体版は注入された値だけを使い、
 * 💡 未注入・不正な環境では参照できない（fail-closed）。
 * 💡 他の拡張の判定結果は返さない。
 */
function getCompatibilitySelf(
  entry: RunningExtension,
): ExtensionCompatibilitySelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityInfo");
  const services = entry.services;
  if (services === null || services.getAppVersion === undefined) {
    throw new Error("この環境では互換判定の結果を参照できません。");
  }
  const version = services.getAppVersion();
  if (
    typeof version !== "string" ||
    version.trim() === "" ||
    version.length > 64 ||
    /[\u0000-\u001f\u007f]/.test(version)
  ) {
    throw new Error("この環境では互換判定の結果を参照できません。");
  }
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_COMPATIBILITY_TEXT_CHARS).trim();
  return {
    appVersion: version.trim(),
    extensionApiVersion: EXTENSION_API_VERSION,
    engineRequirement:
      entry.info.engineRequirement === null
        ? null
        : clean(entry.info.engineRequirement),
    apiVersionRequirement:
      entry.info.apiVersionRequirement === null
        ? null
        : clean(entry.info.apiVersionRequirement),
    compatible: entry.info.compatible,
    status: entry.info.compatibilityStatus,
    issues: entry.info.compatibilityIssues
      .slice(0, MAX_COMPATIBILITY_ISSUES_RETURNED)
      .map((issue) => clean(issue)),
  };
}


/** 💡 有効化まわりの規則の公開情報を複製する。 */
function asActivationRuleInfo(rule: ActivationRuleInfo): ActivationRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_ACTIVATION_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_ACTIVATION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 有効化まわりの規則の一覧上限を検証する。 */
function activationListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_ACTIVATION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_ACTIVATION_RULES_RETURNED
  ) {
    throw new Error(
      `有効化まわりの規則の上限は1〜${MAX_ACTIVATION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 有効化まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで有効化・無効化はできない。
 */
function getActivationRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionActivationListResult {
  requireWorkbenchInfoOperation(entry, "workbench.activationInfo");
  const maxResults = activationListLimit(args.maxResults);
  let category: ActivationCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = ACTIVATION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ActivationCategoryId)
    ) {
      throw new Error("有効化まわりの規則の分類が不正です。");
    }
    category = args.category as ActivationCategoryId;
  }
  const filtered = ACTIVATION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asActivationRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで有効化まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getActivationRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ActivationRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.activationInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_ACTIVATION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("有効化まわりの規則のIDが不正です。");
  }
  const rule = activationRuleForId(id.trim());
  return rule === null ? null : asActivationRuleInfo(rule);
}

/** 💡 有効化まわりの形式と上限を返す。 */
function getActivationFormat(
  entry: RunningExtension,
): ExtensionActivationFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.activationInfo");
  return {
    fields: ACTIVATION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: ACTIVATION_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_ACTIVATION_RULES_RETURNED,
    maxRuleIdChars: MAX_ACTIVATION_RULE_ID_CHARS,
  };
}

/** 💡 有効化まわりの規則の件数を分類で集計する。 */
function getActivationCounts(
  entry: RunningExtension,
): ExtensionActivationCounts {
  requireWorkbenchInfoOperation(entry, "workbench.activationInfo");
  const counts: ExtensionActivationCounts = {
    total: ACTIVATION_RULES.length,
    byCategory: { trigger: 0, gate: 0, lifecycle: 0, state: 0 },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of ACTIVATION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の有効化状態を返す。入口の場所・ログ本文・他の
 * 💡 拡張の状態は返さない。参照のみで有効化・無効化はできない。
 */
function getActivationSelf(
  entry: RunningExtension,
): ExtensionActivationSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.activationInfo");
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_ACTIVATION_TEXT_CHARS).trim();
  const blocker = extensionStartBlocker(entry.info);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    activationEvents: entry.info.activationEvents
      .slice(0, MAX_ACTIVATION_EVENTS_RETURNED)
      .map((event) => clean(event)),
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
    compatible: entry.info.compatible,
    compatibilityStatus: clean(entry.info.compatibilityStatus),
    startBlocker: blocker === null ? null : clean(blocker),
  };
}

/** 💡 隔離まわりの規則の公開情報を複製する。 */
function asIsolationRuleInfo(rule: IsolationRuleInfo): IsolationRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_ISOLATION_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_ISOLATION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 隔離まわりの規則の一覧上限を検証する。 */
function isolationListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_ISOLATION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_ISOLATION_RULES_RETURNED
  ) {
    throw new Error(
      `隔離まわりの規則の上限は1〜${MAX_ISOLATION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 隔離まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで隔離の形は変更できない。
 */
function getIsolationRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionIsolationListResult {
  requireWorkbenchInfoOperation(entry, "workbench.isolationInfo");
  const maxResults = isolationListLimit(args.maxResults);
  let category: IsolationCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = ISOLATION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as IsolationCategoryId)
    ) {
      throw new Error("隔離まわりの規則の分類が不正です。");
    }
    category = args.category as IsolationCategoryId;
  }
  const filtered = ISOLATION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asIsolationRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで隔離まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getIsolationRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): IsolationRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.isolationInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_ISOLATION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("隔離まわりの規則のIDが不正です。");
  }
  const rule = isolationRuleForId(id.trim());
  return rule === null ? null : asIsolationRuleInfo(rule);
}

/** 💡 隔離まわりの形式と上限を返す。 */
function getIsolationFormat(
  entry: RunningExtension,
): ExtensionIsolationFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.isolationInfo");
  return {
    fields: ISOLATION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: ISOLATION_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_ISOLATION_RULES_RETURNED,
    maxRuleIdChars: MAX_ISOLATION_RULE_ID_CHARS,
  };
}

/** 💡 隔離まわりの規則の件数を分類で集計する。 */
function getIsolationCounts(
  entry: RunningExtension,
): ExtensionIsolationCounts {
  requireWorkbenchInfoOperation(entry, "workbench.isolationInfo");
  const counts: ExtensionIsolationCounts = {
    total: ISOLATION_RULES.length,
    byCategory: { process: 0, context: 0, globals: 0, bridge: 0 },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of ISOLATION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の隔離状態を返す。入口の場所・ログ本文・他の
 * 💡 拡張の状態は返さない。参照のみで隔離の形は変更できない。
 */
function getIsolationSelf(
  entry: RunningExtension,
): ExtensionIsolationSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.isolationInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    isolationMode: "child-process+vm",
    codeGeneration: "disabled",
    requireScope: "touwa-only",
    processAccess: false,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 起動制限まわりの規則の公開情報を複製する。 */
function asStartupRuleInfo(rule: StartupRuleInfo): StartupRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_STARTUP_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_STARTUP_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 起動制限まわりの規則の一覧上限を検証する。 */
function startupListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_STARTUP_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_STARTUP_RULES_RETURNED
  ) {
    throw new Error(
      `起動制限まわりの規則の上限は1〜${MAX_STARTUP_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 起動制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで起動条件や上限は変更できない。
 */
function getStartupRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionStartupListResult {
  requireWorkbenchInfoOperation(entry, "workbench.startupInfo");
  const maxResults = startupListLimit(args.maxResults);
  let category: StartupCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = STARTUP_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as StartupCategoryId)
    ) {
      throw new Error("起動制限まわりの規則の分類が不正です。");
    }
    category = args.category as StartupCategoryId;
  }
  const filtered = STARTUP_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asStartupRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで起動制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getStartupRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): StartupRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.startupInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_STARTUP_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("起動制限まわりの規則のIDが不正です。");
  }
  const rule = startupRuleForId(id.trim());
  return rule === null ? null : asStartupRuleInfo(rule);
}

/** 💡 起動制限まわりの形式と上限を返す。 */
function getStartupFormat(
  entry: RunningExtension,
): ExtensionStartupFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.startupInfo");
  return {
    fields: STARTUP_RULE_FIELDS.map((field) => ({ ...field })),
    categories: STARTUP_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_STARTUP_RULES_RETURNED,
    maxRuleIdChars: MAX_STARTUP_RULE_ID_CHARS,
  };
}

/** 💡 起動制限まわりの規則の件数を分類で集計する。 */
function getStartupCounts(
  entry: RunningExtension,
): ExtensionStartupCounts {
  requireWorkbenchInfoOperation(entry, "workbench.startupInfo");
  const counts: ExtensionStartupCounts = {
    total: STARTUP_RULES.length,
    byCategory: { discovery: 0, gate: 0, launch: 0, failure: 0 },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of STARTUP_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の起動状態を返す。入口の場所・ログ本文・他の
 * 💡 拡張の状態は返さない。参照のみで起動条件は変更できない。
 */
function getStartupSelf(
  entry: RunningExtension,
): ExtensionStartupSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.startupInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    startBlocker: extensionStartBlocker(entry.info),
    activationTimeoutMs: STARTUP_LIMITS.activationTimeoutMs,
    entryBytes: STARTUP_LIMITS.entryBytes,
    logCount: entry.logs.length,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 応答制限まわりの規則の公開情報を複製する。 */
function asResponseRuleInfo(rule: ResponseRuleInfo): ResponseRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_RESPONSE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_RESPONSE_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 応答制限まわりの規則の一覧上限を検証する。 */
function responseListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_RESPONSE_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_RESPONSE_RULES_RETURNED
  ) {
    throw new Error(
      `応答制限まわりの規則の上限は1〜${MAX_RESPONSE_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 応答制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで応答条件や上限は変更できない。
 */
function getResponseRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionResponseListResult {
  requireWorkbenchInfoOperation(entry, "workbench.responseInfo");
  const maxResults = responseListLimit(args.maxResults);
  let category: ResponseCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = RESPONSE_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ResponseCategoryId)
    ) {
      throw new Error("応答制限まわりの規則の分類が不正です。");
    }
    category = args.category as ResponseCategoryId;
  }
  const filtered = RESPONSE_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asResponseRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで応答制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getResponseRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ResponseRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.responseInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_RESPONSE_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("応答制限まわりの規則のIDが不正です。");
  }
  const rule = responseRuleForId(id.trim());
  return rule === null ? null : asResponseRuleInfo(rule);
}

/** 💡 応答制限まわりの形式と上限を返す。 */
function getResponseFormat(
  entry: RunningExtension,
): ExtensionResponseFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.responseInfo");
  return {
    fields: RESPONSE_RULE_FIELDS.map((field) => ({ ...field })),
    categories: RESPONSE_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_RESPONSE_RULES_RETURNED,
    maxRuleIdChars: MAX_RESPONSE_RULE_ID_CHARS,
  };
}

/** 💡 応答制限まわりの規則の件数を分類で集計する。 */
function getResponseCounts(
  entry: RunningExtension,
): ExtensionResponseCounts {
  requireWorkbenchInfoOperation(entry, "workbench.responseInfo");
  const counts: ExtensionResponseCounts = {
    total: RESPONSE_RULES.length,
    byCategory: { timeout: 0, pending: 0, rate: 0, cancellation: 0 },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of RESPONSE_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の応答待ち状態を返す。応答の本文・他の拡張の
 * 💡 状態は返さない。参照のみで応答条件や上限は変更できない。
 */
function getResponseSelf(
  entry: RunningExtension,
): ExtensionResponseSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.responseInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    invokeTimeoutMs: RESPONSE_LIMITS.invokeTimeoutMs,
    pendingInvokeCount: entry.pendingInvokes.size,
    pendingEditorRequestCount: entry.pendingEditorRequests.size,
    pendingNotificationCount: entry.pendingNotifications.size,
    pendingModalCount:
      (entry.pendingQuickPick === null ? 0 : 1) +
      (entry.pendingInputBox === null ? 0 : 1),
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 保存制限まわりの規則の公開情報を複製する。 */
function asStorageRuleInfo(rule: StorageRuleInfo): StorageRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_STORAGE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_STORAGE_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 保存制限まわりの規則の一覧上限を検証する。 */
function storageListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_STORAGE_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_STORAGE_RULES_RETURNED
  ) {
    throw new Error(
      `保存制限まわりの規則の上限は1〜${MAX_STORAGE_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 保存制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで保存条件や上限は変更できない。
 */
function getStorageRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionStorageListResult {
  requireWorkbenchInfoOperation(entry, "workbench.storageInfo");
  const maxResults = storageListLimit(args.maxResults);
  let category: StorageCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = STORAGE_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as StorageCategoryId)
    ) {
      throw new Error("保存制限まわりの規則の分類が不正です。");
    }
    category = args.category as StorageCategoryId;
  }
  const filtered = STORAGE_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asStorageRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで保存制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getStorageRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): StorageRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.storageInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_STORAGE_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("保存制限まわりの規則のIDが不正です。");
  }
  const rule = storageRuleForId(id.trim());
  return rule === null ? null : asStorageRuleInfo(rule);
}

/** 💡 保存制限まわりの形式と上限を返す。 */
function getStorageFormat(
  entry: RunningExtension,
): ExtensionStorageFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.storageInfo");
  return {
    fields: STORAGE_RULE_FIELDS.map((field) => ({ ...field })),
    categories: STORAGE_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_STORAGE_RULES_RETURNED,
    maxRuleIdChars: MAX_STORAGE_RULE_ID_CHARS,
  };
}

/** 💡 保存制限まわりの規則の件数を分類で集計する。 */
function getStorageCounts(
  entry: RunningExtension,
): ExtensionStorageCounts {
  requireWorkbenchInfoOperation(entry, "workbench.storageInfo");
  const counts: ExtensionStorageCounts = {
    total: STORAGE_RULES.length,
    byCategory: { configuration: 0, secrets: 0, file: 0, access: 0 },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of STORAGE_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の保存状態を返す。キー・値・保管場所・他の拡張の
 * 💡 状態は返さない。参照のみで保存条件や上限は変更できない。
 */
async function getStorageSelf(
  entry: RunningExtension,
): Promise<ExtensionStorageSelfInfo> {
  requireWorkbenchInfoOperation(entry, "workbench.storageInfo");
  const base = {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
  if (entry.storage === null) {
    return {
      ...base,
      storageAvailable: false,
      cipherAvailable: null,
      configurationCount: null,
      secretCount: null,
    };
  }
  const counts = await entry.storage.counts(entry.key);
  return {
    ...base,
    storageAvailable: true,
    cipherAvailable: counts.cipherAvailable,
    configurationCount: counts.configurationCount,
    secretCount: counts.secretCount,
  };
}

/** 💡 ファイル操作制限まわりの規則の公開情報を複製する。 */
function asFileOperationRuleInfo(
  rule: FileOperationRuleInfo,
): FileOperationRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_FILE_OPERATION_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_FILE_OPERATION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ファイル操作制限まわりの規則の一覧上限を検証する。 */
function fileOperationListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_FILE_OPERATION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_FILE_OPERATION_RULES_RETURNED
  ) {
    throw new Error(
      `ファイル操作制限まわりの規則の上限は1〜${MAX_FILE_OPERATION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ファイル操作制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getFileOperationRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionFileOperationListResult {
  requireWorkbenchInfoOperation(entry, "workbench.fileOperationInfo");
  const maxResults = fileOperationListLimit(args.maxResults);
  let category: FileOperationCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = FILE_OPERATION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as FileOperationCategoryId)
    ) {
      throw new Error("ファイル操作制限まわりの規則の分類が不正です。");
    }
    category = args.category as FileOperationCategoryId;
  }
  const filtered = FILE_OPERATION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asFileOperationRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでファイル操作制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getFileOperationRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): FileOperationRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.fileOperationInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_FILE_OPERATION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ファイル操作制限まわりの規則のIDが不正です。");
  }
  const rule = fileOperationRuleForId(id.trim());
  return rule === null ? null : asFileOperationRuleInfo(rule);
}

/** 💡 ファイル操作制限まわりの形式と上限を返す。 */
function getFileOperationFormat(
  entry: RunningExtension,
): ExtensionFileOperationFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.fileOperationInfo");
  return {
    fields: FILE_OPERATION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: FILE_OPERATION_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_FILE_OPERATION_RULES_RETURNED,
    maxRuleIdChars: MAX_FILE_OPERATION_RULE_ID_CHARS,
  };
}

/** 💡 ファイル操作制限まわりの規則の件数を分類で集計する。 */
function getFileOperationCounts(
  entry: RunningExtension,
): ExtensionFileOperationCounts {
  requireWorkbenchInfoOperation(entry, "workbench.fileOperationInfo");
  const counts: ExtensionFileOperationCounts = {
    total: FILE_OPERATION_RULES.length,
    byCategory: { boundary: 0, read: 0, write: 0, list: 0, access: 0 },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of FILE_OPERATION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のファイル操作可否を返す。ワークスペースの場所・
 * 💡 本文・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getFileOperationSelf(
  entry: RunningExtension,
): ExtensionFileOperationSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.fileOperationInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canRead: entry.info.capabilities.includes("workspace.read"),
    canWrite: entry.info.capabilities.includes("workspace.write"),
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 検索制限まわりの規則の公開情報を複製する。 */
function asSearchRuleInfo(rule: SearchRuleInfo): SearchRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_SEARCH_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_SEARCH_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 検索制限まわりの規則の一覧上限を検証する。 */
function searchListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_SEARCH_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_SEARCH_RULES_RETURNED
  ) {
    throw new Error(
      `検索制限まわりの規則の上限は1〜${MAX_SEARCH_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 検索制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getSearchRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionSearchListResult {
  requireWorkbenchInfoOperation(entry, "workbench.searchInfo");
  const maxResults = searchListLimit(args.maxResults);
  let category: SearchCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = SEARCH_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as SearchCategoryId)
    ) {
      throw new Error("検索制限まわりの規則の分類が不正です。");
    }
    category = args.category as SearchCategoryId;
  }
  const filtered = SEARCH_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asSearchRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで検索制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getSearchRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): SearchRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.searchInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_SEARCH_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("検索制限まわりの規則のIDが不正です。");
  }
  const rule = searchRuleForId(id.trim());
  return rule === null ? null : asSearchRuleInfo(rule);
}

/** 💡 検索制限まわりの形式と上限を返す。 */
function getSearchFormat(
  entry: RunningExtension,
): ExtensionSearchFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.searchInfo");
  return {
    fields: SEARCH_RULE_FIELDS.map((field) => ({ ...field })),
    categories: SEARCH_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_SEARCH_RULES_RETURNED,
    maxRuleIdChars: MAX_SEARCH_RULE_ID_CHARS,
  };
}

/** 💡 検索制限まわりの規則の件数を分類で集計する。 */
function getSearchCounts(
  entry: RunningExtension,
): ExtensionSearchCounts {
  requireWorkbenchInfoOperation(entry, "workbench.searchInfo");
  const counts: ExtensionSearchCounts = {
    total: SEARCH_RULES.length,
    byCategory: {
      query: 0,
      pattern: 0,
      scope: 0,
      results: 0,
      rate: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of SEARCH_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の検索可否を返す。ワークスペースの場所・検索結果の
 * 💡 本文・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getSearchSelf(
  entry: RunningExtension,
): ExtensionSearchSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.searchInfo");
  const now = Date.now();
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canSearch: entry.info.capabilities.includes("workspace.search"),
    canWorkbenchSearch: entry.info.capabilities.includes("workbench.search"),
    recentSearchCount: entry.searchTimes.filter(
      (time) => now - time < SEARCH_WINDOW_MS,
    ).length,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 言語機能制限まわりの規則の公開情報を複製する。 */
function asLanguageFeatureRuleInfo(
  rule: LanguageFeatureRuleInfo,
): LanguageFeatureRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_LANGUAGE_FEATURE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_LANGUAGE_FEATURE_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 言語機能制限まわりの規則の一覧上限を検証する。 */
function languageFeatureListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_LANGUAGE_FEATURE_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_LANGUAGE_FEATURE_RULES_RETURNED
  ) {
    throw new Error(
      `言語機能制限まわりの規則の上限は1〜${MAX_LANGUAGE_FEATURE_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 言語機能制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getLanguageFeatureRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionLanguageFeatureListResult {
  requireWorkbenchInfoOperation(entry, "workbench.languageFeatureInfo");
  const maxResults = languageFeatureListLimit(args.maxResults);
  let category: LanguageFeatureCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = LANGUAGE_FEATURE_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as LanguageFeatureCategoryId)
    ) {
      throw new Error("言語機能制限まわりの規則の分類が不正です。");
    }
    category = args.category as LanguageFeatureCategoryId;
  }
  const filtered = LANGUAGE_FEATURE_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asLanguageFeatureRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで言語機能制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getLanguageFeatureRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageFeatureRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.languageFeatureInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_LANGUAGE_FEATURE_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("言語機能制限まわりの規則のIDが不正です。");
  }
  const rule = languageFeatureRuleForId(id.trim());
  return rule === null ? null : asLanguageFeatureRuleInfo(rule);
}

/** 💡 言語機能制限まわりの形式と上限を返す。 */
function getLanguageFeatureFormat(
  entry: RunningExtension,
): ExtensionLanguageFeatureFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.languageFeatureInfo");
  return {
    fields: LANGUAGE_FEATURE_RULE_FIELDS.map((field) => ({ ...field })),
    categories: LANGUAGE_FEATURE_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_LANGUAGE_FEATURE_RULES_RETURNED,
    maxRuleIdChars: MAX_LANGUAGE_FEATURE_RULE_ID_CHARS,
  };
}

/** 💡 言語機能制限まわりの規則の件数を分類で集計する。 */
function getLanguageFeatureCounts(
  entry: RunningExtension,
): ExtensionLanguageFeatureCounts {
  requireWorkbenchInfoOperation(entry, "workbench.languageFeatureInfo");
  const counts: ExtensionLanguageFeatureCounts = {
    total: LANGUAGE_FEATURE_RULES.length,
    byCategory: {
      provider: 0,
      selector: 0,
      completion: 0,
      hover: 0,
      definition: 0,
      request: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of LANGUAGE_FEATURE_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の言語機能の提供状況を返す。ワークスペースの場所・
 * 💡 文書本文・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getLanguageFeatureSelf(
  entry: RunningExtension,
): ExtensionLanguageFeatureSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.languageFeatureInfo");
  const now = Date.now();
  const providers = [...entry.languageProviders.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canProvideLanguageFeatures: entry.info.capabilities.includes("languages"),
    providerCount: providers.length,
    completionProviderCount: providers.filter(
      (provider) => provider.kind === "completion",
    ).length,
    hoverProviderCount: providers.filter(
      (provider) => provider.kind === "hover",
    ).length,
    definitionProviderCount: providers.filter(
      (provider) => provider.kind === "definition",
    ).length,
    recentRequestCount: entry.languageRequestTimes.filter(
      (time) => now - time < LANGUAGE_REQUEST_WINDOW_MS,
    ).length,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 診断制限まわりの規則を公開用に整える。 */
function asDiagnosticRuleInfo(rule: DiagnosticRuleInfo): DiagnosticRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_DIAGNOSTIC_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_DIAGNOSTIC_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 診断制限まわりの規則の一覧上限を検証する。 */
function diagnosticListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_DIAGNOSTIC_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DIAGNOSTIC_RULES_RETURNED
  ) {
    throw new Error(
      `診断制限まわりの規則の上限は1〜${MAX_DIAGNOSTIC_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 診断制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getDiagnosticRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDiagnosticListResult {
  requireWorkbenchInfoOperation(entry, "workbench.diagnosticInfo");
  const maxResults = diagnosticListLimit(args.maxResults);
  let category: DiagnosticCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = DIAGNOSTIC_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as DiagnosticCategoryId)
    ) {
      throw new Error("診断制限まわりの規則の分類が不正です。");
    }
    category = args.category as DiagnosticCategoryId;
  }
  const filtered = DIAGNOSTIC_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asDiagnosticRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで診断制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getDiagnosticRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): DiagnosticRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.diagnosticInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_DIAGNOSTIC_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("診断制限まわりの規則のIDが不正です。");
  }
  const rule = diagnosticRuleForId(id.trim());
  return rule === null ? null : asDiagnosticRuleInfo(rule);
}

/** 💡 診断制限まわりの形式と上限を返す。 */
function getDiagnosticFormat(
  entry: RunningExtension,
): ExtensionDiagnosticFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.diagnosticInfo");
  return {
    fields: DIAGNOSTIC_RULE_FIELDS.map((field) => ({ ...field })),
    categories: DIAGNOSTIC_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_DIAGNOSTIC_RULES_RETURNED,
    maxRuleIdChars: MAX_DIAGNOSTIC_RULE_ID_CHARS,
  };
}

/** 💡 診断制限まわりの規則の件数を分類で集計する。 */
function getDiagnosticCounts(
  entry: RunningExtension,
): ExtensionDiagnosticCounts {
  requireWorkbenchInfoOperation(entry, "workbench.diagnosticInfo");
  const counts: ExtensionDiagnosticCounts = {
    total: DIAGNOSTIC_RULES.length,
    byCategory: {
      collection: 0,
      item: 0,
      severity: 0,
      range: 0,
      text: 0,
      path: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of DIAGNOSTIC_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の診断状況を返す。コレクション名・診断の本文・
 * 💡 対象パス・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getDiagnosticSelf(
  entry: RunningExtension,
): ExtensionDiagnosticSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.diagnosticInfo");
  const collections = [...entry.diagnosticCollections.values()];
  const diagnostics = collections.flatMap(
    (collection) => collection.diagnostics,
  );
  const countSeverity = (severity: ExtensionDiagnosticSeverity): number =>
    diagnostics.filter((item) => item.severity === severity).length;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canPublishDiagnostics: entry.info.capabilities.includes("diagnostics"),
    collectionCount: collections.length,
    diagnosticCount: diagnostics.length,
    maxDiagnosticsInCollection: collections.reduce(
      (max, collection) => Math.max(max, collection.diagnostics.length),
      0,
    ),
    errorCount: countSeverity("error"),
    warningCount: countSeverity("warning"),
    informationCount: countSeverity("information"),
    hintCount: countSeverity("hint"),
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 タスク実行制限まわりの規則を公開用に整える。 */
function asTaskExecutionRuleInfo(
  rule: TaskExecutionRuleInfo,
): TaskExecutionRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_TASK_EXECUTION_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_TASK_EXECUTION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 タスク実行制限まわりの規則の一覧上限を検証する。 */
function taskExecutionListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_TASK_EXECUTION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TASK_EXECUTION_RULES_RETURNED
  ) {
    throw new Error(
      `タスク実行制限まわりの規則の上限は1〜${MAX_TASK_EXECUTION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 タスク実行制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getTaskExecutionRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTaskExecutionListResult {
  requireWorkbenchInfoOperation(entry, "workbench.taskExecutionInfo");
  const maxResults = taskExecutionListLimit(args.maxResults);
  let category: TaskExecutionCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TASK_EXECUTION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as TaskExecutionCategoryId)
    ) {
      throw new Error("タスク実行制限まわりの規則の分類が不正です。");
    }
    category = args.category as TaskExecutionCategoryId;
  }
  const filtered = TASK_EXECUTION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTaskExecutionRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでタスク実行制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getTaskExecutionRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TaskExecutionRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.taskExecutionInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TASK_EXECUTION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("タスク実行制限まわりの規則のIDが不正です。");
  }
  const rule = taskExecutionRuleForId(id.trim());
  return rule === null ? null : asTaskExecutionRuleInfo(rule);
}

/** 💡 タスク実行制限まわりの形式と上限を返す。 */
function getTaskExecutionFormat(
  entry: RunningExtension,
): ExtensionTaskExecutionFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.taskExecutionInfo");
  return {
    fields: TASK_EXECUTION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: TASK_EXECUTION_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_TASK_EXECUTION_RULES_RETURNED,
    maxRuleIdChars: MAX_TASK_EXECUTION_RULE_ID_CHARS,
  };
}

/** 💡 タスク実行制限まわりの規則の件数を分類で集計する。 */
function getTaskExecutionCounts(
  entry: RunningExtension,
): ExtensionTaskExecutionCounts {
  requireWorkbenchInfoOperation(entry, "workbench.taskExecutionInfo");
  const counts: ExtensionTaskExecutionCounts = {
    total: TASK_EXECUTION_RULES.length,
    byCategory: {
      provider: 0,
      definition: 0,
      execution: 0,
      output: 0,
      concurrency: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TASK_EXECUTION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のタスク実行状況を返す。コマンド文字列・引数の値・
 * 💡 出力・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getTaskExecutionSelf(
  entry: RunningExtension,
): ExtensionTaskExecutionSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.taskExecutionInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canProvideTasks: entry.info.capabilities.includes("tasks"),
    canRunWorkbenchTasks: entry.info.capabilities.includes("workbench.tasks"),
    providerCount: entry.taskProviders.size,
    providedTaskCount: entry.providedTasks.size,
    runningProvidedTaskCount: entry.runningProvidedTasks.size,
    runningWorkbenchTaskCount: entry.runningWorkbenchTasks.size,
    lastResultCount: entry.lastWorkbenchTaskResults.size,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 デバッグ実行制限まわりの規則を公開用に整える。 */
function asDebugExecutionRuleInfo(
  rule: DebugExecutionRuleInfo,
): DebugExecutionRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_DEBUG_EXECUTION_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_DEBUG_EXECUTION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 デバッグ実行制限まわりの規則の一覧上限を検証する。 */
function debugExecutionListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_DEBUG_EXECUTION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DEBUG_EXECUTION_RULES_RETURNED
  ) {
    throw new Error(
      `デバッグ実行制限まわりの規則の上限は1〜${MAX_DEBUG_EXECUTION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 デバッグ実行制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getDebugExecutionRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDebugExecutionListResult {
  requireWorkbenchInfoOperation(entry, "workbench.debugExecutionInfo");
  const maxResults = debugExecutionListLimit(args.maxResults);
  let category: DebugExecutionCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = DEBUG_EXECUTION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as DebugExecutionCategoryId)
    ) {
      throw new Error("デバッグ実行制限まわりの規則の分類が不正です。");
    }
    category = args.category as DebugExecutionCategoryId;
  }
  const filtered = DEBUG_EXECUTION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asDebugExecutionRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでデバッグ実行制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getDebugExecutionRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): DebugExecutionRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.debugExecutionInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_DEBUG_EXECUTION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("デバッグ実行制限まわりの規則のIDが不正です。");
  }
  const rule = debugExecutionRuleForId(id.trim());
  return rule === null ? null : asDebugExecutionRuleInfo(rule);
}

/** 💡 デバッグ実行制限まわりの形式と上限を返す。 */
function getDebugExecutionFormat(
  entry: RunningExtension,
): ExtensionDebugExecutionFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.debugExecutionInfo");
  return {
    fields: DEBUG_EXECUTION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: DEBUG_EXECUTION_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_DEBUG_EXECUTION_RULES_RETURNED,
    maxRuleIdChars: MAX_DEBUG_EXECUTION_RULE_ID_CHARS,
  };
}

/** 💡 デバッグ実行制限まわりの規則の件数を分類で集計する。 */
function getDebugExecutionCounts(
  entry: RunningExtension,
): ExtensionDebugExecutionCounts {
  requireWorkbenchInfoOperation(entry, "workbench.debugExecutionInfo");
  const counts: ExtensionDebugExecutionCounts = {
    total: DEBUG_EXECUTION_RULES.length,
    byCategory: {
      provider: 0,
      definition: 0,
      adapter: 0,
      execution: 0,
      state: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of DEBUG_EXECUTION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のデバッグ実行状況を返す。コマンド文字列・引数の値・
 * 💡 変数の値・出力・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getDebugExecutionSelf(
  entry: RunningExtension,
): ExtensionDebugExecutionSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.debugExecutionInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canStartDebugging: entry.info.capabilities.includes("debug.start"),
    canProvideConfigurations: entry.info.capabilities.includes(
      "debug.configurations",
    ),
    canReadSession: entry.info.capabilities.includes("workbench.debug"),
    providerCount: entry.debugConfigurationProviders.size,
    providedConfigurationCount: entry.providedDebugConfigurations.size,
    debugging: entry.debugging,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ターミナル制限まわりの規則を公開用に整える。 */
function asTerminalRuleInfo(
  rule: TerminalRuleInfo,
): TerminalRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_TERMINAL_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_TERMINAL_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ターミナル制限まわりの規則の一覧上限を検証する。 */
function terminalListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_TERMINAL_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TERMINAL_RULES_RETURNED
  ) {
    throw new Error(
      `ターミナル制限まわりの規則の上限は1〜${MAX_TERMINAL_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ターミナル制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getTerminalRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTerminalListResult {
  requireWorkbenchInfoOperation(entry, "workbench.terminalInfo");
  const maxResults = terminalListLimit(args.maxResults);
  let category: TerminalCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TERMINAL_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as TerminalCategoryId)
    ) {
      throw new Error("ターミナル制限まわりの規則の分類が不正です。");
    }
    category = args.category as TerminalCategoryId;
  }
  const filtered = TERMINAL_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTerminalRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでターミナル制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getTerminalRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TerminalRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.terminalInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TERMINAL_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ターミナル制限まわりの規則のIDが不正です。");
  }
  const rule = terminalRuleForId(id.trim());
  return rule === null ? null : asTerminalRuleInfo(rule);
}

/** 💡 ターミナル制限まわりの形式と上限を返す。 */
function getTerminalFormat(
  entry: RunningExtension,
): ExtensionTerminalFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.terminalInfo");
  return {
    fields: TERMINAL_RULE_FIELDS.map((field) => ({ ...field })),
    categories: TERMINAL_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_TERMINAL_RULES_RETURNED,
    maxRuleIdChars: MAX_TERMINAL_RULE_ID_CHARS,
  };
}

/** 💡 ターミナル制限まわりの規則の件数を分類で集計する。 */
function getTerminalCounts(
  entry: RunningExtension,
): ExtensionTerminalCounts {
  requireWorkbenchInfoOperation(entry, "workbench.terminalInfo");
  const counts: ExtensionTerminalCounts = {
    total: TERMINAL_RULES.length,
    byCategory: {
      creation: 0,
      shell: 0,
      input: 0,
      output: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TERMINAL_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のターミナル状況を返す。出力・入力・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getTerminalSelf(
  entry: RunningExtension,
): ExtensionTerminalSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.terminalInfo");
  const terminals = [...entry.terminals.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canCreateTerminal: entry.info.capabilities.includes("terminal.create"),
    canReadTerminals: entry.info.capabilities.includes("workbench.terminals"),
    terminalCount: terminals.length,
    ptyCount: terminals.filter((terminal) => terminal.mode === "pty").length,
    pipeCount: terminals.filter((terminal) => terminal.mode === "pipe")
      .length,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 出力制限まわりの規則を公開用に整える。 */
function asOutputRuleInfo(
  rule: OutputRuleInfo,
): OutputRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_OUTPUT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_OUTPUT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 出力制限まわりの規則の一覧上限を検証する。 */
function outputListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_OUTPUT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_OUTPUT_RULES_RETURNED
  ) {
    throw new Error(
      `出力制限まわりの規則の上限は1〜${MAX_OUTPUT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 出力制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getOutputRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionOutputListResult {
  requireWorkbenchInfoOperation(entry, "workbench.outputInfo");
  const maxResults = outputListLimit(args.maxResults);
  let category: OutputCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = OUTPUT_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as OutputCategoryId)
    ) {
      throw new Error("出力制限まわりの規則の分類が不正です。");
    }
    category = args.category as OutputCategoryId;
  }
  const filtered = OUTPUT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asOutputRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで出力制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getOutputRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): OutputRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.outputInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_OUTPUT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("出力制限まわりの規則のIDが不正です。");
  }
  const rule = outputRuleForId(id.trim());
  return rule === null ? null : asOutputRuleInfo(rule);
}

/** 💡 出力制限まわりの形式と上限を返す。 */
function getOutputFormat(
  entry: RunningExtension,
): ExtensionOutputFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.outputInfo");
  return {
    fields: OUTPUT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: OUTPUT_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_OUTPUT_RULES_RETURNED,
    maxRuleIdChars: MAX_OUTPUT_RULE_ID_CHARS,
  };
}

/** 💡 出力制限まわりの規則の件数を分類で集計する。 */
function getOutputCounts(
  entry: RunningExtension,
): ExtensionOutputCounts {
  requireWorkbenchInfoOperation(entry, "workbench.outputInfo");
  const counts: ExtensionOutputCounts = {
    total: OUTPUT_RULES.length,
    byCategory: {
      creation: 0,
      writing: 0,
      retention: 0,
      display: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of OUTPUT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の出力状況を返す。本文・チャンネル名・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getOutputSelf(
  entry: RunningExtension,
): ExtensionOutputSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.outputInfo");
  const channels = [...entry.outputChannels.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canWriteOutput: entry.info.capabilities.includes("output"),
    channelCount: channels.length,
    visibleCount: channels.filter((channel) => channel.visible).length,
    retainedChars: channels.reduce(
      (total, channel) => total + channel.text.length,
      0,
    ),
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 通知制限まわりの規則を公開用に整える。 */
function asNotificationRuleInfo(
  rule: NotificationRuleInfo,
): NotificationRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_NOTIFICATION_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_NOTIFICATION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 通知制限まわりの規則の一覧上限を検証する。 */
function notificationListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_NOTIFICATION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_NOTIFICATION_RULES_RETURNED
  ) {
    throw new Error(
      `通知制限まわりの規則の上限は1〜${MAX_NOTIFICATION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 通知制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getNotificationRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionNotificationListResult {
  requireWorkbenchInfoOperation(entry, "workbench.notificationInfo");
  const maxResults = notificationListLimit(args.maxResults);
  let category: NotificationCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = NOTIFICATION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as NotificationCategoryId)
    ) {
      throw new Error("通知制限まわりの規則の分類が不正です。");
    }
    category = args.category as NotificationCategoryId;
  }
  const filtered = NOTIFICATION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asNotificationRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで通知制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getNotificationRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): NotificationRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.notificationInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_NOTIFICATION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("通知制限まわりの規則のIDが不正です。");
  }
  const rule = notificationRuleForId(id.trim());
  return rule === null ? null : asNotificationRuleInfo(rule);
}

/** 💡 通知制限まわりの形式と上限を返す。 */
function getNotificationFormat(
  entry: RunningExtension,
): ExtensionNotificationFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.notificationInfo");
  return {
    fields: NOTIFICATION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: NOTIFICATION_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_NOTIFICATION_RULES_RETURNED,
    maxRuleIdChars: MAX_NOTIFICATION_RULE_ID_CHARS,
  };
}

/** 💡 通知制限まわりの規則の件数を分類で集計する。 */
function getNotificationCounts(
  entry: RunningExtension,
): ExtensionNotificationCounts {
  requireWorkbenchInfoOperation(entry, "workbench.notificationInfo");
  const counts: ExtensionNotificationCounts = {
    total: NOTIFICATION_RULES.length,
    byCategory: {
      message: 0,
      actions: 0,
      pending: 0,
      delivery: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of NOTIFICATION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の通知状況を返す。本文・ボタン表示名・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getNotificationSelf(
  entry: RunningExtension,
): ExtensionNotificationSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.notificationInfo");
  const pending = [...entry.pendingNotifications.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canNotify: entry.info.capabilities.includes("notifications"),
    pendingCount: pending.length,
    pendingActionCount: pending.reduce(
      (total, item) => total + item.actions.length,
      0,
    ),
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 進捗制限まわりの規則を公開用に整える。 */
function asProgressRuleInfo(rule: ProgressRuleInfo): ProgressRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_PROGRESS_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_PROGRESS_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 進捗制限まわりの規則の一覧上限を検証する。 */
function progressListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_PROGRESS_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_PROGRESS_RULES_RETURNED
  ) {
    throw new Error(
      `進捗制限まわりの規則の上限は1〜${MAX_PROGRESS_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 進捗制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getProgressRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionProgressListResult {
  requireWorkbenchInfoOperation(entry, "workbench.progressInfo");
  const maxResults = progressListLimit(args.maxResults);
  let category: ProgressCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = PROGRESS_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ProgressCategoryId)
    ) {
      throw new Error("進捗制限まわりの規則の分類が不正です。");
    }
    category = args.category as ProgressCategoryId;
  }
  const filtered = PROGRESS_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asProgressRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで進捗制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getProgressRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ProgressRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.progressInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_PROGRESS_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("進捗制限まわりの規則のIDが不正です。");
  }
  const rule = progressRuleForId(id.trim());
  return rule === null ? null : asProgressRuleInfo(rule);
}

/** 💡 進捗制限まわりの形式と上限を返す。 */
function getProgressFormat(
  entry: RunningExtension,
): ExtensionProgressFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.progressInfo");
  return {
    fields: PROGRESS_RULE_FIELDS.map((field) => ({ ...field })),
    categories: PROGRESS_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_PROGRESS_RULES_RETURNED,
    maxRuleIdChars: MAX_PROGRESS_RULE_ID_CHARS,
  };
}

/** 💡 進捗制限まわりの規則の件数を分類で集計する。 */
function getProgressCounts(
  entry: RunningExtension,
): ExtensionProgressCounts {
  requireWorkbenchInfoOperation(entry, "workbench.progressInfo");
  const counts: ExtensionProgressCounts = {
    total: PROGRESS_RULES.length,
    byCategory: {
      creation: 0,
      reporting: 0,
      cancellation: 0,
      delivery: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of PROGRESS_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の進捗状況を返す。タイトル・メッセージ・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getProgressSelf(
  entry: RunningExtension,
): ExtensionProgressSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.progressInfo");
  const items = [...entry.progressItems.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canReportProgress: entry.info.capabilities.includes("progress"),
    activeCount: items.length,
    cancellableCount: items.filter((item) => item.cancellable).length,
    cancelledCount: items.filter((item) => item.cancelled).length,
    determinateCount: items.filter((item) => item.percent !== null).length,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 クイックピック制限まわりの規則を公開用に整える。 */
function asQuickPickRuleInfo(rule: QuickPickRuleInfo): QuickPickRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_QUICKPICK_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_QUICKPICK_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 クイックピック制限まわりの規則の一覧上限を検証する。 */
function quickPickListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_QUICKPICK_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_QUICKPICK_RULES_RETURNED
  ) {
    throw new Error(
      `クイックピック制限まわりの規則の上限は1〜${MAX_QUICKPICK_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 クイックピック制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getQuickPickRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionQuickPickListResult {
  requireWorkbenchInfoOperation(entry, "workbench.quickPickInfo");
  const maxResults = quickPickListLimit(args.maxResults);
  let category: QuickPickCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = QUICKPICK_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as QuickPickCategoryId)
    ) {
      throw new Error("クイックピック制限まわりの規則の分類が不正です。");
    }
    category = args.category as QuickPickCategoryId;
  }
  const filtered = QUICKPICK_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asQuickPickRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでクイックピック制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getQuickPickRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): QuickPickRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.quickPickInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_QUICKPICK_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("クイックピック制限まわりの規則のIDが不正です。");
  }
  const rule = quickPickRuleForId(id.trim());
  return rule === null ? null : asQuickPickRuleInfo(rule);
}

/** 💡 クイックピック制限まわりの形式と上限を返す。 */
function getQuickPickFormat(
  entry: RunningExtension,
): ExtensionQuickPickFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.quickPickInfo");
  return {
    fields: QUICKPICK_RULE_FIELDS.map((field) => ({ ...field })),
    categories: QUICKPICK_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_QUICKPICK_RULES_RETURNED,
    maxRuleIdChars: MAX_QUICKPICK_RULE_ID_CHARS,
  };
}

/** 💡 クイックピック制限まわりの規則の件数を分類で集計する。 */
function getQuickPickCounts(
  entry: RunningExtension,
): ExtensionQuickPickCounts {
  requireWorkbenchInfoOperation(entry, "workbench.quickPickInfo");
  const counts: ExtensionQuickPickCounts = {
    total: QUICKPICK_RULES.length,
    byCategory: {
      items: 0,
      text: 0,
      selection: 0,
      delivery: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of QUICKPICK_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のクイックピック状況を返す。候補の表示文字列・value・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getQuickPickSelf(
  entry: RunningExtension,
): ExtensionQuickPickSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.quickPickInfo");
  const pending = entry.pendingQuickPick;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canShowQuickPick: entry.info.capabilities.includes("quickpick"),
    pendingCount: pending === null ? 0 : 1,
    pendingItemCount: pending === null ? 0 : pending.items.length,
    canPickMany: pending === null ? false : pending.canPickMany,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 入力ボックス制限まわりの規則を公開用に整える。 */
function asInputBoxRuleInfo(rule: InputBoxRuleInfo): InputBoxRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_INPUTBOX_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_INPUTBOX_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 入力ボックス制限まわりの規則の一覧上限を検証する。 */
function inputBoxListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_INPUTBOX_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_INPUTBOX_RULES_RETURNED
  ) {
    throw new Error(
      `入力ボックス制限まわりの規則の上限は1〜${MAX_INPUTBOX_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 入力ボックス制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getInputBoxRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionInputBoxListResult {
  requireWorkbenchInfoOperation(entry, "workbench.inputBoxInfo");
  const maxResults = inputBoxListLimit(args.maxResults);
  let category: InputBoxCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = INPUTBOX_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as InputBoxCategoryId)
    ) {
      throw new Error("入力ボックス制限まわりの規則の分類が不正です。");
    }
    category = args.category as InputBoxCategoryId;
  }
  const filtered = INPUTBOX_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asInputBoxRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで入力ボックス制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getInputBoxRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): InputBoxRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.inputBoxInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_INPUTBOX_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("入力ボックス制限まわりの規則のIDが不正です。");
  }
  const rule = inputBoxRuleForId(id.trim());
  return rule === null ? null : asInputBoxRuleInfo(rule);
}

/** 💡 入力ボックス制限まわりの形式と上限を返す。 */
function getInputBoxFormat(
  entry: RunningExtension,
): ExtensionInputBoxFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.inputBoxInfo");
  return {
    fields: INPUTBOX_RULE_FIELDS.map((field) => ({ ...field })),
    categories: INPUTBOX_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_INPUTBOX_RULES_RETURNED,
    maxRuleIdChars: MAX_INPUTBOX_RULE_ID_CHARS,
  };
}

/** 💡 入力ボックス制限まわりの規則の件数を分類で集計する。 */
function getInputBoxCounts(
  entry: RunningExtension,
): ExtensionInputBoxCounts {
  requireWorkbenchInfoOperation(entry, "workbench.inputBoxInfo");
  const counts: ExtensionInputBoxCounts = {
    total: INPUTBOX_RULES.length,
    byCategory: {
      prompt: 0,
      password: 0,
      result: 0,
      delivery: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of INPUTBOX_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の入力ボックス状況を返す。初期値・入力結果・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getInputBoxSelf(
  entry: RunningExtension,
): ExtensionInputBoxSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.inputBoxInfo");
  const pending = entry.pendingInputBox;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canShowInputBox: entry.info.capabilities.includes("inputbox"),
    pendingCount: pending === null ? 0 : 1,
    pendingPassword: pending === null ? false : pending.password,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ステータスバー制限まわりの規則を公開用に整える。 */
function asStatusBarRuleInfo(rule: StatusBarRuleInfo): StatusBarRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_STATUSBAR_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_STATUSBAR_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ステータスバー制限まわりの規則の一覧上限を検証する。 */
function statusBarListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_STATUSBAR_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_STATUSBAR_RULES_RETURNED
  ) {
    throw new Error(
      `ステータスバー制限まわりの規則の上限は1〜${MAX_STATUSBAR_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ステータスバー制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getStatusBarRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionStatusBarListResult {
  requireWorkbenchInfoOperation(entry, "workbench.statusBarInfo");
  const maxResults = statusBarListLimit(args.maxResults);
  let category: StatusBarCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = STATUSBAR_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as StatusBarCategoryId)
    ) {
      throw new Error("ステータスバー制限まわりの規則の分類が不正です。");
    }
    category = args.category as StatusBarCategoryId;
  }
  const filtered = STATUSBAR_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asStatusBarRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでステータスバー制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getStatusBarRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): StatusBarRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.statusBarInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_STATUSBAR_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ステータスバー制限まわりの規則のIDが不正です。");
  }
  const rule = statusBarRuleForId(id.trim());
  return rule === null ? null : asStatusBarRuleInfo(rule);
}

/** 💡 ステータスバー制限まわりの形式と上限を返す。 */
function getStatusBarFormat(
  entry: RunningExtension,
): ExtensionStatusBarFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.statusBarInfo");
  return {
    fields: STATUSBAR_RULE_FIELDS.map((field) => ({ ...field })),
    categories: STATUSBAR_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_STATUSBAR_RULES_RETURNED,
    maxRuleIdChars: MAX_STATUSBAR_RULE_ID_CHARS,
  };
}

/** 💡 ステータスバー制限まわりの規則の件数を分類で集計する。 */
function getStatusBarCounts(
  entry: RunningExtension,
): ExtensionStatusBarCounts {
  requireWorkbenchInfoOperation(entry, "workbench.statusBarInfo");
  const counts: ExtensionStatusBarCounts = {
    total: STATUSBAR_RULES.length,
    byCategory: {
      item: 0,
      text: 0,
      command: 0,
      delivery: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of STATUSBAR_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のステータスバー状況を返す。表示文字列・ツールチップ・コマンド名・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getStatusBarSelf(
  entry: RunningExtension,
): ExtensionStatusBarSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.statusBarInfo");
  const items = [...entry.statusBarItems.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canCreateStatusBarItem: entry.info.capabilities.includes("statusbar"),
    itemCount: items.length,
    visibleCount: items.filter((item) => item.visible).length,
    commandItemCount: items.filter((item) => item.command !== null).length,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ツリービュー制限まわりの規則を公開用に整える。 */
function asTreeViewRuleInfo(rule: TreeViewRuleInfo): TreeViewRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_TREEVIEW_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_TREEVIEW_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ツリービュー制限まわりの規則の一覧上限を検証する。 */
function treeViewListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_TREEVIEW_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TREEVIEW_RULES_RETURNED
  ) {
    throw new Error(
      `ツリービュー制限まわりの規則の上限は1〜${MAX_TREEVIEW_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ツリービュー制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getTreeViewRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTreeViewListResult {
  requireWorkbenchInfoOperation(entry, "workbench.treeViewInfo");
  const maxResults = treeViewListLimit(args.maxResults);
  let category: TreeViewCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TREEVIEW_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as TreeViewCategoryId)
    ) {
      throw new Error("ツリービュー制限まわりの規則の分類が不正です。");
    }
    category = args.category as TreeViewCategoryId;
  }
  const filtered = TREEVIEW_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTreeViewRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでツリービュー制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getTreeViewRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TreeViewRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.treeViewInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TREEVIEW_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ツリービュー制限まわりの規則のIDが不正です。");
  }
  const rule = treeViewRuleForId(id.trim());
  return rule === null ? null : asTreeViewRuleInfo(rule);
}

/** 💡 ツリービュー制限まわりの形式と上限を返す。 */
function getTreeViewFormat(
  entry: RunningExtension,
): ExtensionTreeViewFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.treeViewInfo");
  return {
    fields: TREEVIEW_RULE_FIELDS.map((field) => ({ ...field })),
    categories: TREEVIEW_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_TREEVIEW_RULES_RETURNED,
    maxRuleIdChars: MAX_TREEVIEW_RULE_ID_CHARS,
  };
}

/** 💡 ツリービュー制限まわりの規則の件数を分類で集計する。 */
function getTreeViewCounts(
  entry: RunningExtension,
): ExtensionTreeViewCounts {
  requireWorkbenchInfoOperation(entry, "workbench.treeViewInfo");
  const counts: ExtensionTreeViewCounts = {
    total: TREEVIEW_RULES.length,
    byCategory: {
      view: 0,
      item: 0,
      command: 0,
      delivery: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TREEVIEW_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のツリービュー状況を返す。タイトル・ラベル・説明・ツールチップ・コマンド名・引数・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getTreeViewSelf(
  entry: RunningExtension,
): ExtensionTreeViewSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.treeViewInfo");
  const views = [...entry.treeViews.values()];
  let totalItemCount = 0;
  let commandItemCount = 0;
  let maxDepth = 0;
  const walk = (items: StoredExtensionTreeItem[], depth: number): void => {
    for (const item of items) {
      totalItemCount += 1;
      if (item.command !== null) commandItemCount += 1;
      if (depth > maxDepth) maxDepth = depth;
      walk(item.children, depth + 1);
    }
  };
  for (const view of views) walk(view.items, 1);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canCreateTreeView: entry.info.capabilities.includes("treeview"),
    viewCount: views.length,
    visibleCount: views.filter((view) => view.visible).length,
    totalItemCount,
    commandItemCount,
    maxDepth,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 Webview 制限まわりの規則を公開用に整える。 */
function asWebviewRuleInfo(rule: WebviewRuleInfo): WebviewRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_WEBVIEW_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_WEBVIEW_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 Webview 制限まわりの規則の一覧上限を検証する。 */
function webviewListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_WEBVIEW_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_WEBVIEW_RULES_RETURNED
  ) {
    throw new Error(
      `Webview 制限まわりの規則の上限は1〜${MAX_WEBVIEW_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 Webview 制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getWebviewRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionWebviewListResult {
  requireWorkbenchInfoOperation(entry, "workbench.webviewInfo");
  const maxResults = webviewListLimit(args.maxResults);
  let category: WebviewCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = WEBVIEW_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as WebviewCategoryId)
    ) {
      throw new Error("Webview 制限まわりの規則の分類が不正です。");
    }
    category = args.category as WebviewCategoryId;
  }
  const filtered = WEBVIEW_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asWebviewRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでWebview 制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getWebviewRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): WebviewRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.webviewInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_WEBVIEW_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("Webview 制限まわりの規則のIDが不正です。");
  }
  const rule = webviewRuleForId(id.trim());
  return rule === null ? null : asWebviewRuleInfo(rule);
}

/** 💡 Webview 制限まわりの形式と上限を返す。 */
function getWebviewFormat(
  entry: RunningExtension,
): ExtensionWebviewFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.webviewInfo");
  return {
    fields: WEBVIEW_RULE_FIELDS.map((field) => ({ ...field })),
    categories: WEBVIEW_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_WEBVIEW_RULES_RETURNED,
    maxRuleIdChars: MAX_WEBVIEW_RULE_ID_CHARS,
  };
}

/** 💡 Webview 制限まわりの規則の件数を分類で集計する。 */
function getWebviewCounts(
  entry: RunningExtension,
): ExtensionWebviewCounts {
  requireWorkbenchInfoOperation(entry, "workbench.webviewInfo");
  const counts: ExtensionWebviewCounts = {
    total: WEBVIEW_RULES.length,
    byCategory: {
      panel: 0,
      document: 0,
      message: 0,
      delivery: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of WEBVIEW_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の Webview 状況を返す。タイトル・HTML・メッセージ本文・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getWebviewSelf(
  entry: RunningExtension,
): ExtensionWebviewSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.webviewInfo");
  const panels = [...entry.webviewPanels.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canCreateWebviewPanel: entry.info.capabilities.includes("webview"),
    panelCount: panels.length,
    visibleCount: panels.filter((panel) => panel.visible).length,
    totalDocumentChars: panels.reduce(
      (sum, panel) => sum + panel.document.length,
      0,
    ),
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 設定・シークレット制限まわりの規則を公開用に整える。 */
function asConfigurationSecretsRuleInfo(
  rule: ConfigurationSecretsRuleInfo,
): ConfigurationSecretsRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_CONFIGURATION_SECRETS_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_CONFIGURATION_SECRETS_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 設定・シークレット制限まわりの規則の一覧上限を検証する。 */
function configurationSecretsListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_CONFIGURATION_SECRETS_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_CONFIGURATION_SECRETS_RULES_RETURNED
  ) {
    throw new Error(
      `設定・シークレット制限まわりの規則の上限は1〜${MAX_CONFIGURATION_SECRETS_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 設定・シークレット制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getConfigurationSecretsRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionConfigurationSecretsListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsInfo",
  );
  const maxResults = configurationSecretsListLimit(args.maxResults);
  let category: ConfigurationSecretsCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = CONFIGURATION_SECRETS_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ConfigurationSecretsCategoryId)
    ) {
      throw new Error("設定・シークレット制限まわりの規則の分類が不正です。");
    }
    category = args.category as ConfigurationSecretsCategoryId;
  }
  const filtered = CONFIGURATION_SECRETS_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asConfigurationSecretsRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで設定・シークレット制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getConfigurationSecretsRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ConfigurationSecretsRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_CONFIGURATION_SECRETS_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("設定・シークレット制限まわりの規則のIDが不正です。");
  }
  const rule = configurationSecretsRuleForId(id.trim());
  return rule === null ? null : asConfigurationSecretsRuleInfo(rule);
}

/** 💡 設定・シークレット制限まわりの形式と上限を返す。 */
function getConfigurationSecretsFormat(
  entry: RunningExtension,
): ExtensionConfigurationSecretsFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsInfo",
  );
  return {
    fields: CONFIGURATION_SECRETS_RULE_FIELDS.map((field) => ({ ...field })),
    categories: CONFIGURATION_SECRETS_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_CONFIGURATION_SECRETS_RULES_RETURNED,
    maxRuleIdChars: MAX_CONFIGURATION_SECRETS_RULE_ID_CHARS,
  };
}

/** 💡 設定・シークレット制限まわりの規則の件数を分類で集計する。 */
function getConfigurationSecretsCounts(
  entry: RunningExtension,
): ExtensionConfigurationSecretsCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsInfo",
  );
  const counts: ExtensionConfigurationSecretsCounts = {
    total: CONFIGURATION_SECRETS_RULES.length,
    byCategory: {
      configuration: 0,
      secrets: 0,
      value: 0,
      key: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of CONFIGURATION_SECRETS_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の設定・シークレット状況を返す。設定値・シークレット値・キー・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
async function getConfigurationSecretsSelf(
  entry: RunningExtension,
): Promise<ExtensionConfigurationSecretsSelfInfo> {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsInfo",
  );
  const counts =
    entry.storage === null
      ? null
      : await entry.storage.counts(entry.key);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseConfiguration:
      entry.info.capabilities.includes("configuration"),
    canUseSecrets: entry.info.capabilities.includes("secrets"),
    storageAvailable: counts !== null,
    cipherAvailable: counts?.cipherAvailable ?? null,
    configurationCount: counts?.configurationCount ?? null,
    secretCount: counts?.secretCount ?? null,
    registeredCommandCount: entry.registeredCommands.size,
    declaredCommandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 コマンド制限まわりの規則を公開用に整える。 */
function asCommandRuleInfo(rule: CommandRuleInfo): CommandRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_COMMAND_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_COMMAND_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 コマンド制限まわりの規則の一覧上限を検証する。 */
function commandListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_COMMAND_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_COMMAND_RULES_RETURNED
  ) {
    throw new Error(
      `コマンド制限まわりの規則の上限は1〜${MAX_COMMAND_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 コマンド制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getCommandRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionCommandListResult {
  requireWorkbenchInfoOperation(entry, "workbench.commandInfo");
  const maxResults = commandListLimit(args.maxResults);
  let category: CommandCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = COMMAND_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as CommandCategoryId)
    ) {
      throw new Error("コマンド制限まわりの規則の分類が不正です。");
    }
    category = args.category as CommandCategoryId;
  }
  const filtered = COMMAND_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asCommandRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでコマンド制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getCommandRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): CommandRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.commandInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_COMMAND_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("コマンド制限まわりの規則のIDが不正です。");
  }
  const rule = commandRuleForId(id.trim());
  return rule === null ? null : asCommandRuleInfo(rule);
}

/** 💡 コマンド制限まわりの形式と上限を返す。 */
function getCommandFormat(
  entry: RunningExtension,
): ExtensionCommandFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.commandInfo");
  return {
    fields: COMMAND_RULE_FIELDS.map((field) => ({ ...field })),
    categories: COMMAND_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_COMMAND_RULES_RETURNED,
    maxRuleIdChars: MAX_COMMAND_RULE_ID_CHARS,
  };
}

/** 💡 コマンド制限まわりの規則の件数を分類で集計する。 */
function getCommandCounts(
  entry: RunningExtension,
): ExtensionCommandCounts {
  requireWorkbenchInfoOperation(entry, "workbench.commandInfo");
  const counts: ExtensionCommandCounts = {
    total: COMMAND_RULES.length,
    byCategory: {
      declaration: 0,
      registration: 0,
      execution: 0,
      arguments: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of COMMAND_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のコマンド状況を返す。コマンドID・表示名・引数の値・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getCommandSelf(
  entry: RunningExtension,
): ExtensionCommandSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.commandInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canRegisterCommands: entry.info.capabilities.includes("commands"),
    canExecuteWorkbenchCommands: entry.info.capabilities.includes(
      "workbench.commands",
    ),
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    unregisteredCommandCount: Math.max(
      0,
      entry.info.commands.length - entry.registeredCommands.size,
    ),
    workbenchCommandCount: COMMAND_LIMITS.workbenchCommands,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 キーバインド・スニペット制限まわりの規則を公開用に整える。 */
function asKeybindingSnippetRuleInfo(
  rule: KeybindingSnippetRuleInfo,
): KeybindingSnippetRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_KEYBINDING_SNIPPET_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_KEYBINDING_SNIPPET_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 キーバインド・スニペット制限まわりの規則の一覧上限を検証する。 */
function keybindingSnippetRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_KEYBINDING_SNIPPET_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_KEYBINDING_SNIPPET_RULES_RETURNED
  ) {
    throw new Error(
      `キーバインド・スニペット制限まわりの規則の上限は1〜${MAX_KEYBINDING_SNIPPET_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 キーバインド・スニペット制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getKeybindingSnippetRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionKeybindingSnippetListResult {
  requireWorkbenchInfoOperation(entry, "workbench.keybindingSnippetInfo");
  const maxResults = keybindingSnippetRuleListLimit(args.maxResults);
  let category: KeybindingSnippetCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = KEYBINDING_SNIPPET_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as KeybindingSnippetCategoryId)
    ) {
      throw new Error(
        "キーバインド・スニペット制限まわりの規則の分類が不正です。",
      );
    }
    category = args.category as KeybindingSnippetCategoryId;
  }
  const filtered = KEYBINDING_SNIPPET_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asKeybindingSnippetRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでキーバインド・スニペット制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getKeybindingSnippetRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): KeybindingSnippetRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.keybindingSnippetInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_KEYBINDING_SNIPPET_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("キーバインド・スニペット制限まわりの規則のIDが不正です。");
  }
  const rule = keybindingSnippetRuleForId(id.trim());
  return rule === null ? null : asKeybindingSnippetRuleInfo(rule);
}

/** 💡 キーバインド・スニペット制限まわりの形式と上限を返す。 */
function getKeybindingSnippetFormat(
  entry: RunningExtension,
): ExtensionKeybindingSnippetFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.keybindingSnippetInfo");
  return {
    fields: KEYBINDING_SNIPPET_RULE_FIELDS.map((field) => ({ ...field })),
    categories: KEYBINDING_SNIPPET_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_KEYBINDING_SNIPPET_RULES_RETURNED,
    maxRuleIdChars: MAX_KEYBINDING_SNIPPET_RULE_ID_CHARS,
  };
}

/** 💡 キーバインド・スニペット制限まわりの規則の件数を分類で集計する。 */
function getKeybindingSnippetCounts(
  entry: RunningExtension,
): ExtensionKeybindingSnippetCounts {
  requireWorkbenchInfoOperation(entry, "workbench.keybindingSnippetInfo");
  const counts: ExtensionKeybindingSnippetCounts = {
    total: KEYBINDING_SNIPPET_RULES.length,
    byCategory: {
      keybinding: 0,
      snippet: 0,
      registration: 0,
      conflict: 0,
      lifecycle: 0,
      access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of KEYBINDING_SNIPPET_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のキーバインド・スニペット登録状況を返す。キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getKeybindingSnippetSelf(
  entry: RunningExtension,
): ExtensionKeybindingSnippetSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.keybindingSnippetInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canRegisterKeybindings: entry.info.capabilities.includes("keybindings"),
    canRegisterSnippets: entry.info.capabilities.includes("snippets"),
    declaredCommandCount: entry.info.commands.length,
    keybindingRegistrationCount: entry.keybindingRegistrations.size,
    keybindingCount: [...entry.keybindingRegistrations.values()].reduce(
      (sum, registration) => sum + registration.bindings.length,
      0,
    ),
    snippetRegistrationCount: entry.snippetRegistrations.size,
    snippetCount: [...entry.snippetRegistrations.values()].reduce(
      (sum, registration) => sum + registration.snippets.length,
      0,
    ),
    builtinKeybindingCount: KEYBINDING_SNIPPET_LIMITS.builtinKeybindings,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 テーマ・アイコン制限まわりの規則を公開用に整える。 */
function asThemeIconRuleInfo(rule: ThemeIconRuleInfo): ThemeIconRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_THEME_ICON_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_THEME_ICON_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 テーマ・アイコン制限まわりの規則の一覧上限を検証する。 */
function themeIconRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_THEME_ICON_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_THEME_ICON_RULES_RETURNED
  ) {
    throw new Error(
      `テーマ・アイコン制限まわりの規則の上限は1〜${MAX_THEME_ICON_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 テーマ・アイコン制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getThemeIconRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionThemeIconListResult {
  requireWorkbenchInfoOperation(entry, "workbench.themeIconInfo");
  const maxResults = themeIconRuleListLimit(args.maxResults);
  let category: ThemeIconCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = THEME_ICON_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ThemeIconCategoryId)
    ) {
      throw new Error("テーマ・アイコン制限まわりの規則の分類が不正です。");
    }
    category = args.category as ThemeIconCategoryId;
  }
  const filtered = THEME_ICON_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asThemeIconRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでテーマ・アイコン制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getThemeIconRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ThemeIconRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.themeIconInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_THEME_ICON_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("テーマ・アイコン制限まわりの規則のIDが不正です。");
  }
  const rule = themeIconRuleForId(id.trim());
  return rule === null ? null : asThemeIconRuleInfo(rule);
}

/** 💡 テーマ・アイコン制限まわりの形式と上限を返す。 */
function getThemeIconFormat(
  entry: RunningExtension,
): ExtensionThemeIconFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.themeIconInfo");
  return {
    fields: THEME_ICON_RULE_FIELDS.map((field) => ({ ...field })),
    categories: THEME_ICON_CATEGORY_VALUES.map((value) => ({ ...value })),
    maxRulesReturned: MAX_THEME_ICON_RULES_RETURNED,
    maxRuleIdChars: MAX_THEME_ICON_RULE_ID_CHARS,
  };
}

/** 💡 テーマ・アイコン制限まわりの規則の件数を分類で集計する。 */
function getThemeIconCounts(
  entry: RunningExtension,
): ExtensionThemeIconCounts {
  requireWorkbenchInfoOperation(entry, "workbench.themeIconInfo");
  const counts: ExtensionThemeIconCounts = {
    total: THEME_ICON_RULES.length,
    byCategory: {
      theme: 0, icon: 0, registration: 0, conflict: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of THEME_ICON_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のテーマ・アイコン登録状況を返す。id・表示名・色・グリフ・対応付け・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getThemeIconSelf(
  entry: RunningExtension,
): ExtensionThemeIconSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.themeIconInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canRegisterColorThemes: entry.info.capabilities.includes("themes"),
    canRegisterIconThemes: entry.info.capabilities.includes("icons"),
    colorThemeRegistrationCount: entry.colorThemeRegistrations.size,
    colorThemeCount: [...entry.colorThemeRegistrations.values()].reduce(
      (sum, registration) => sum + registration.themes.length, 0),
    iconThemeRegistrationCount: entry.iconThemeRegistrations.size,
    iconThemeCount: [...entry.iconThemeRegistrations.values()].reduce(
      (sum, registration) => sum + registration.themes.length, 0),
    iconCount: [...entry.iconThemeRegistrations.values()].reduce(
      (sum, registration) =>
        sum + registration.themes.reduce(
          (inner, theme) => inner + theme.icons.length, 0), 0),
    builtinColorThemeCount: THEME_ICON_LIMITS.builtinColorThemes,
    builtinIconThemeCount: THEME_ICON_LIMITS.builtinIconThemes,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 エディタ操作制限まわりの規則を公開用に整える。 */
function asEditorOperationRuleInfo(
  rule: EditorOperationRuleInfo,
): EditorOperationRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_EDITOR_OPERATION_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_EDITOR_OPERATION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 エディタ操作制限まわりの規則の一覧上限を検証する。 */
function editorOperationRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_EDITOR_OPERATION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_EDITOR_OPERATION_RULES_RETURNED
  ) {
    throw new Error(
      `エディタ操作制限まわりの規則の上限は1〜${MAX_EDITOR_OPERATION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 エディタ操作制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getEditorOperationRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionEditorOperationListResult {
  requireWorkbenchInfoOperation(entry, "workbench.editorOperationInfo");
  const maxResults = editorOperationRuleListLimit(args.maxResults);
  let category: EditorOperationCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = EDITOR_OPERATION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as EditorOperationCategoryId)
    ) {
      throw new Error("エディタ操作制限まわりの規則の分類が不正です。");
    }
    category = args.category as EditorOperationCategoryId;
  }
  const filtered = EDITOR_OPERATION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asEditorOperationRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでエディタ操作制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getEditorOperationRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): EditorOperationRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.editorOperationInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_EDITOR_OPERATION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("エディタ操作制限まわりの規則のIDが不正です。");
  }
  const rule = editorOperationRuleForId(id.trim());
  return rule === null ? null : asEditorOperationRuleInfo(rule);
}

/** 💡 エディタ操作制限まわりの形式と上限を返す。 */
function getEditorOperationFormat(
  entry: RunningExtension,
): ExtensionEditorOperationFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.editorOperationInfo");
  return {
    fields: EDITOR_OPERATION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: EDITOR_OPERATION_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_EDITOR_OPERATION_RULES_RETURNED,
    maxRuleIdChars: MAX_EDITOR_OPERATION_RULE_ID_CHARS,
  };
}

/** 💡 エディタ操作制限まわりの規則の件数を分類で集計する。 */
function getEditorOperationCounts(
  entry: RunningExtension,
): ExtensionEditorOperationCounts {
  requireWorkbenchInfoOperation(entry, "workbench.editorOperationInfo");
  const counts: ExtensionEditorOperationCounts = {
    total: EDITOR_OPERATION_RULES.length,
    byCategory: {
      target: 0, read: 0, edit: 0, selection: 0, request: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of EDITOR_OPERATION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のエディタ操作の要求状況を返す。相対パス・本文・選択内容・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getEditorOperationSelf(
  entry: RunningExtension,
): ExtensionEditorOperationSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.editorOperationInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseEditor: entry.info.capabilities.includes("editor"),
    canUseTabs: entry.info.capabilities.includes("tabs"),
    pendingRequestCount: entry.pendingEditorRequests.size,
    editorOperationCount: EDITOR_OPERATION_LIMITS.editorOperations,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 タブ・ワークスペース制限まわりの規則を公開用に整える。 */
function asTabWorkspaceRuleInfo(
  rule: TabWorkspaceRuleInfo,
): TabWorkspaceRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_TAB_WORKSPACE_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_TAB_WORKSPACE_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 タブ・ワークスペース制限まわりの規則の一覧上限を検証する。 */
function tabWorkspaceRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_TAB_WORKSPACE_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TAB_WORKSPACE_RULES_RETURNED
  ) {
    throw new Error(
      `タブ・ワークスペース制限まわりの規則の上限は1〜${MAX_TAB_WORKSPACE_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 タブ・ワークスペース制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getTabWorkspaceRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTabWorkspaceListResult {
  requireWorkbenchInfoOperation(entry, "workbench.tabWorkspaceInfo");
  const maxResults = tabWorkspaceRuleListLimit(args.maxResults);
  let category: TabWorkspaceCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TAB_WORKSPACE_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as TabWorkspaceCategoryId)
    ) {
      throw new Error("タブ・ワークスペース制限まわりの規則の分類が不正です。");
    }
    category = args.category as TabWorkspaceCategoryId;
  }
  const filtered = TAB_WORKSPACE_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTabWorkspaceRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでタブ・ワークスペース制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getTabWorkspaceRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TabWorkspaceRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.tabWorkspaceInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TAB_WORKSPACE_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("タブ・ワークスペース制限まわりの規則のIDが不正です。");
  }
  const rule = tabWorkspaceRuleForId(id.trim());
  return rule === null ? null : asTabWorkspaceRuleInfo(rule);
}

/** 💡 タブ・ワークスペース制限まわりの形式と上限を返す。 */
function getTabWorkspaceFormat(
  entry: RunningExtension,
): ExtensionTabWorkspaceFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.tabWorkspaceInfo");
  return {
    fields: TAB_WORKSPACE_RULE_FIELDS.map((field) => ({ ...field })),
    categories: TAB_WORKSPACE_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_TAB_WORKSPACE_RULES_RETURNED,
    maxRuleIdChars: MAX_TAB_WORKSPACE_RULE_ID_CHARS,
  };
}

/** 💡 タブ・ワークスペース制限まわりの規則の件数を分類で集計する。 */
function getTabWorkspaceCounts(
  entry: RunningExtension,
): ExtensionTabWorkspaceCounts {
  requireWorkbenchInfoOperation(entry, "workbench.tabWorkspaceInfo");
  const counts: ExtensionTabWorkspaceCounts = {
    total: TAB_WORKSPACE_RULES.length,
    byCategory: {
      tab: 0, open: 0, workspace: 0, request: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TAB_WORKSPACE_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のタブ・ワークスペースの要求状況を返す。本文・絶対パス・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getTabWorkspaceSelf(
  entry: RunningExtension,
): ExtensionTabWorkspaceSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.tabWorkspaceInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseTabs: entry.info.capabilities.includes("tabs"),
    canUseWorkspace: entry.info.capabilities.includes("workbench.workspace"),
    pendingRequestCount: entry.pendingEditorRequests.size,
    tabOperationCount: TAB_WORKSPACE_LIMITS.tabOperations,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 ワークスペース・ファイル制限まわりの規則を公開用に整える。 */
function asTabWorkspaceLimitRuleInfo(
  rule: TabWorkspaceLimitRuleInfo,
): TabWorkspaceLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_TAB_WORKSPACE_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_TAB_WORKSPACE_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ワークスペース・ファイル制限まわりの規則の一覧上限を検証する。 */
function tabWorkspaceLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_TAB_WORKSPACE_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TAB_WORKSPACE_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ワークスペース・ファイル制限まわりの規則の上限は1〜${MAX_TAB_WORKSPACE_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ワークスペース・ファイル制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getTabWorkspaceLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTabWorkspaceLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.tabWorkspaceLimitInfo",
  );
  const maxResults = tabWorkspaceLimitRuleListLimit(
    args.maxResults,
  );
  let category: TabWorkspaceLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TAB_WORKSPACE_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as TabWorkspaceLimitCategoryId)
    ) {
      throw new Error(
        "ワークスペース・ファイル制限まわりの規則の分類が不正です。");
    }
    category = args.category as TabWorkspaceLimitCategoryId;
  }
  const filtered = TAB_WORKSPACE_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTabWorkspaceLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでワークスペース・ファイル制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getTabWorkspaceLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TabWorkspaceLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.tabWorkspaceLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TAB_WORKSPACE_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "ワークスペース・ファイル制限まわりの規則のIDが不正です。");
  }
  const rule = tabWorkspaceLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asTabWorkspaceLimitRuleInfo(rule);
}

/** 💡 ワークスペース・ファイル制限まわりの形式と上限を返す。 */
function getTabWorkspaceLimitFormat(
  entry: RunningExtension,
): ExtensionTabWorkspaceLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.tabWorkspaceLimitInfo",
  );
  return {
    fields: TAB_WORKSPACE_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: TAB_WORKSPACE_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_TAB_WORKSPACE_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_TAB_WORKSPACE_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ワークスペース・ファイル制限まわりの規則の件数を分類で集計する。 */
function getTabWorkspaceLimitCounts(
  entry: RunningExtension,
): ExtensionTabWorkspaceLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.tabWorkspaceLimitInfo",
  );
  const counts: ExtensionTabWorkspaceLimitCounts = {
    total: TAB_WORKSPACE_LIMIT_RULES.length,
    byCategory: {
      tab: 0, open: 0, workspace: 0, request: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TAB_WORKSPACE_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のワークスペース・ファイルの参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。ファイルパス・内容・ワークスペース名・
 * 💡 他の拡張の状態は返さない。参照のみで上限は変更できない。
 */
function getTabWorkspaceLimitSelf(
  entry: RunningExtension,
): ExtensionTabWorkspaceLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.tabWorkspaceLimitInfo",
  );
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseTabWorkspaceInfo: entry.info.capabilities.includes(
      "workbench.tabWorkspaceInfo",
    ),
    canUseTabWorkspaceLimitInfo:
      entry.info.capabilities.includes(
        "workbench.tabWorkspaceLimitInfo",
      ),
    ruleCount: TAB_WORKSPACE_LIMIT_LIMITS.ruleCount,
    categoryCount: TAB_WORKSPACE_LIMIT_LIMITS.categoryCount,
    canUseTabs: entry.info.capabilities.includes("tabs"),
    canUseWorkspace:
      entry.info.capabilities.includes("workbench.workspace"),
    pendingRequestCount: entry.pendingEditorRequests.size,
    tabOperationCount: TAB_WORKSPACE_LIMIT_LIMITS.tabOperations,
    tabsReturned: TAB_WORKSPACE_LIMIT_LIMITS.tabsReturned,
    pathChars: TAB_WORKSPACE_LIMIT_LIMITS.pathChars,
    languageIdChars: TAB_WORKSPACE_LIMIT_LIMITS.languageIdChars,
    maxGroupIndex: TAB_WORKSPACE_LIMIT_LIMITS.maxGroupIndex,
    maxPosition: TAB_WORKSPACE_LIMIT_LIMITS.maxPosition,
    workspaceNameChars:
      TAB_WORKSPACE_LIMIT_LIMITS.workspaceNameChars,
    workspaceRootEntriesDefault:
      TAB_WORKSPACE_LIMIT_LIMITS.workspaceRootEntriesDefault,
    workspaceRootEntriesMax:
      TAB_WORKSPACE_LIMIT_LIMITS.workspaceRootEntriesMax,
    workspaceExtensionsReturned:
      TAB_WORKSPACE_LIMIT_LIMITS.workspaceExtensionsReturned,
    workspaceTopDirectoriesReturned:
      TAB_WORKSPACE_LIMIT_LIMITS.workspaceTopDirectoriesReturned,
    pendingRequestsPerExtension:
      TAB_WORKSPACE_LIMIT_LIMITS.pendingRequestsPerExtension,
    requestsPerWindow: TAB_WORKSPACE_LIMIT_LIMITS.requestsPerWindow,
    requestWindowMs: TAB_WORKSPACE_LIMIT_LIMITS.requestWindowMs,
    requestTimeoutMs: TAB_WORKSPACE_LIMIT_LIMITS.requestTimeoutMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 検索・置換制限まわりの規則を公開用に整える。 */
function asSearchReplaceLimitRuleInfo(
  rule: SearchReplaceLimitRuleInfo,
): SearchReplaceLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_SEARCH_REPLACE_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_SEARCH_REPLACE_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 検索・置換制限まわりの規則の一覧上限を検証する。 */
function searchReplaceLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_SEARCH_REPLACE_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_SEARCH_REPLACE_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `検索・置換制限まわりの規則の上限は1〜${MAX_SEARCH_REPLACE_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 検索・置換制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getSearchReplaceLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionSearchReplaceLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchReplaceLimitInfo",
  );
  const maxResults = searchReplaceLimitRuleListLimit(
    args.maxResults,
  );
  let category: SearchReplaceLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = SEARCH_REPLACE_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as SearchReplaceLimitCategoryId)
    ) {
      throw new Error(
        "検索・置換制限まわりの規則の分類が不正です。");
    }
    category = args.category as SearchReplaceLimitCategoryId;
  }
  const filtered = SEARCH_REPLACE_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asSearchReplaceLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで検索・置換制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getSearchReplaceLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): SearchReplaceLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchReplaceLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_SEARCH_REPLACE_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "検索・置換制限まわりの規則のIDが不正です。");
  }
  const rule = searchReplaceLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asSearchReplaceLimitRuleInfo(rule);
}

/** 💡 検索・置換制限まわりの形式と上限を返す。 */
function getSearchReplaceLimitFormat(
  entry: RunningExtension,
): ExtensionSearchReplaceLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchReplaceLimitInfo",
  );
  return {
    fields: SEARCH_REPLACE_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: SEARCH_REPLACE_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_SEARCH_REPLACE_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_SEARCH_REPLACE_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 検索・置換制限まわりの規則の件数を分類で集計する。 */
function getSearchReplaceLimitCounts(
  entry: RunningExtension,
): ExtensionSearchReplaceLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchReplaceLimitInfo",
  );
  const counts: ExtensionSearchReplaceLimitCounts = {
    total: SEARCH_REPLACE_LIMIT_RULES.length,
    byCategory: {
      search: 0, replace: 0, scope: 0, results: 0,
      request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of SEARCH_REPLACE_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のワークスペース・ファイルの参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。検索語・置換文字列・ファイルパス・
 * 💡 他の拡張の状態は返さない。参照のみで上限は変更できない。
 */
function getSearchReplaceLimitSelf(
  entry: RunningExtension,
): ExtensionSearchReplaceLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchReplaceLimitInfo",
  );
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseSearchInfo: entry.info.capabilities.includes(
      "workbench.searchInfo",
    ),
    canUseSearchLimitInfo: entry.info.capabilities.includes(
      "workbench.searchLimitInfo",
    ),
    canUseSearchReplaceLimitInfo:
      entry.info.capabilities.includes(
        "workbench.searchReplaceLimitInfo",
      ),
    ruleCount: SEARCH_REPLACE_LIMIT_LIMITS.ruleCount,
    categoryCount: SEARCH_REPLACE_LIMIT_LIMITS.categoryCount,
    canSearch: entry.info.capabilities.includes("workspace.search"),
    canWorkbenchSearch:
      entry.info.capabilities.includes("workbench.search"),
    canUseEditor: entry.info.capabilities.includes("editor"),
    recentSearchCount: entry.searchTimes.filter(
      (time) =>
        Date.now() - time < SEARCH_REPLACE_LIMIT_LIMITS.searchWindowMs,
    ).length,
    pendingRequestCount: entry.pendingEditorRequests.size,
    queryChars: SEARCH_REPLACE_LIMIT_LIMITS.queryChars,
    globPatternChars: SEARCH_REPLACE_LIMIT_LIMITS.globPatternChars,
    resultsDefault: SEARCH_REPLACE_LIMIT_LIMITS.resultsDefault,
    resultsMax: SEARCH_REPLACE_LIMIT_LIMITS.resultsMax,
    lineChars: SEARCH_REPLACE_LIMIT_LIMITS.lineChars,
    searchesPerWindow: SEARCH_REPLACE_LIMIT_LIMITS.searchesPerWindow,
    searchWindowMs: SEARCH_REPLACE_LIMIT_LIMITS.searchWindowMs,
    filesScanned: SEARCH_REPLACE_LIMIT_LIMITS.filesScanned,
    matchesCollected: SEARCH_REPLACE_LIMIT_LIMITS.matchesCollected,
    fileBytes: SEARCH_REPLACE_LIMIT_LIMITS.fileBytes,
    walkDepth: SEARCH_REPLACE_LIMIT_LIMITS.walkDepth,
    skippedDirCount: SEARCH_REPLACE_LIMIT_LIMITS.skippedDirCount,
    replacementTextChars:
      SEARCH_REPLACE_LIMIT_LIMITS.replacementTextChars,
    maxPosition: SEARCH_REPLACE_LIMIT_LIMITS.maxPosition,
    pathChars: SEARCH_REPLACE_LIMIT_LIMITS.pathChars,
    pendingRequestsPerExtension:
      SEARCH_REPLACE_LIMIT_LIMITS.pendingRequestsPerExtension,
    requestsPerWindow: SEARCH_REPLACE_LIMIT_LIMITS.requestsPerWindow,
    requestWindowMs: SEARCH_REPLACE_LIMIT_LIMITS.requestWindowMs,
    requestTimeoutMs: SEARCH_REPLACE_LIMIT_LIMITS.requestTimeoutMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 コマンド制限まわりの規則を公開用に整える。 */
function asCommandLimitRuleInfo(
  rule: CommandLimitRuleInfo,
): CommandLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_COMMAND_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_COMMAND_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 コマンド制限まわりの規則の一覧上限を検証する。 */
function commandLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_COMMAND_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_COMMAND_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `コマンド制限まわりの規則の上限は1〜${MAX_COMMAND_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 コマンド制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getCommandLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionCommandLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.commandLimitInfo",
  );
  const maxResults = commandLimitRuleListLimit(
    args.maxResults,
  );
  let category: CommandLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = COMMAND_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as CommandLimitCategoryId)
    ) {
      throw new Error(
        "コマンド制限まわりの規則の分類が不正です。");
    }
    category = args.category as CommandLimitCategoryId;
  }
  const filtered = COMMAND_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asCommandLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでコマンド制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getCommandLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): CommandLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.commandLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_COMMAND_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "コマンド制限まわりの規則のIDが不正です。");
  }
  const rule = commandLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asCommandLimitRuleInfo(rule);
}

/** 💡 コマンド制限まわりの形式と上限を返す。 */
function getCommandLimitFormat(
  entry: RunningExtension,
): ExtensionCommandLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.commandLimitInfo",
  );
  return {
    fields: COMMAND_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: COMMAND_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_COMMAND_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_COMMAND_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 コマンド制限まわりの規則の件数を分類で集計する。 */
function getCommandLimitCounts(
  entry: RunningExtension,
): ExtensionCommandLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.commandLimitInfo",
  );
  const counts: ExtensionCommandLimitCounts = {
    total: COMMAND_LIMIT_RULES.length,
    byCategory: {
      declaration: 0, registration: 0, execution: 0,
      arguments: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of COMMAND_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のコマンドの参照可否と件数・上限・宣言・登録の
 * 💡 件数を返す。コマンド名・表示名・引数・他の拡張の状態は
 * 💡 返さない。参照のみで上限は変更できない。
 */
function getCommandLimitSelf(
  entry: RunningExtension,
): ExtensionCommandLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.commandLimitInfo",
  );
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseCommandInfo: entry.info.capabilities.includes(
      "workbench.commandInfo",
    ),
    canUseCommandLimitInfo: entry.info.capabilities.includes(
      "workbench.commandLimitInfo",
    ),
    ruleCount: COMMAND_LIMIT_LIMITS.ruleCount,
    categoryCount: COMMAND_LIMIT_LIMITS.categoryCount,
    canRegisterCommands:
      entry.info.capabilities.includes("commands"),
    canExecuteWorkbenchCommands: entry.info.capabilities.includes(
      "workbench.commands",
    ),
    unregisteredCommandCount: Math.max(
      0,
      entry.info.commands.length - entry.registeredCommands.size,
    ),
    workbenchCommandCount: COMMAND_LIMIT_LIMITS.workbenchCommands,
    declaredCommands: COMMAND_LIMIT_LIMITS.declaredCommands,
    statusBarCommandChars:
      COMMAND_LIMIT_LIMITS.statusBarCommandChars,
    workbenchCommands: COMMAND_LIMIT_LIMITS.workbenchCommands,
    workbenchCommandIdChars:
      COMMAND_LIMIT_LIMITS.workbenchCommandIdChars,
    invokeTimeoutMs: COMMAND_LIMIT_LIMITS.invokeTimeoutMs,
    keybindingArgs: COMMAND_LIMIT_LIMITS.keybindingArgs,
    keybindingArgChars: COMMAND_LIMIT_LIMITS.keybindingArgChars,
    treeCommandArgs: COMMAND_LIMIT_LIMITS.treeCommandArgs,
    treeCommandArgChars: COMMAND_LIMIT_LIMITS.treeCommandArgChars,
    notificationActions: COMMAND_LIMIT_LIMITS.notificationActions,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 キーバインド・スニペット制限まわりの規則を公開用に整える。 */
function asKeybindingSnippetLimitRuleInfo(
  rule: KeybindingSnippetLimitRuleInfo,
): KeybindingSnippetLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_KEYBINDING_SNIPPET_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_KEYBINDING_SNIPPET_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 キーバインド・スニペット制限まわりの規則の一覧上限を検証する。 */
function keybindingSnippetLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_KEYBINDING_SNIPPET_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_KEYBINDING_SNIPPET_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `キーバインド・スニペット制限まわりの規則の上限は1〜${MAX_KEYBINDING_SNIPPET_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 キーバインド・スニペット制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getKeybindingSnippetLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionKeybindingSnippetLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.keybindingSnippetLimitInfo",
  );
  const maxResults = keybindingSnippetLimitRuleListLimit(
    args.maxResults,
  );
  let category: KeybindingSnippetLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = KEYBINDING_SNIPPET_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as KeybindingSnippetLimitCategoryId)
    ) {
      throw new Error(
        "キーバインド・スニペット制限まわりの規則の分類が不正です。");
    }
    category = args.category as KeybindingSnippetLimitCategoryId;
  }
  const filtered = KEYBINDING_SNIPPET_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asKeybindingSnippetLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでキーバインド・スニペット制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getKeybindingSnippetLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): KeybindingSnippetLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.keybindingSnippetLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_KEYBINDING_SNIPPET_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "キーバインド・スニペット制限まわりの規則のIDが不正です。");
  }
  const rule = keybindingSnippetLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asKeybindingSnippetLimitRuleInfo(rule);
}

/** 💡 キーバインド・スニペット制限まわりの形式と上限を返す。 */
function getKeybindingSnippetLimitFormat(
  entry: RunningExtension,
): ExtensionKeybindingSnippetLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.keybindingSnippetLimitInfo",
  );
  return {
    fields: KEYBINDING_SNIPPET_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: KEYBINDING_SNIPPET_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_KEYBINDING_SNIPPET_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_KEYBINDING_SNIPPET_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 キーバインド・スニペット制限まわりの規則の件数を分類で集計する。 */
function getKeybindingSnippetLimitCounts(
  entry: RunningExtension,
): ExtensionKeybindingSnippetLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.keybindingSnippetLimitInfo",
  );
  const counts: ExtensionKeybindingSnippetLimitCounts = {
    total: KEYBINDING_SNIPPET_LIMIT_RULES.length,
    byCategory: {
      keybinding: 0, snippet: 0, registration: 0,
      conflict: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of KEYBINDING_SNIPPET_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のキーバインド・スニペットの参照可否と件数・
 * 💡 上限・宣言・登録の件数を返す。キー・コマンドID・引数の値・
 * 💡 prefix・本文・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getKeybindingSnippetLimitSelf(
  entry: RunningExtension,
): ExtensionKeybindingSnippetLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.keybindingSnippetLimitInfo",
  );
  const keybindingCount = [...entry.keybindingRegistrations.values()]
    .reduce((sum, registration) => sum + registration.bindings.length, 0);
  const snippetCount = [...entry.snippetRegistrations.values()]
    .reduce((sum, registration) => sum + registration.snippets.length, 0);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseKeybindingSnippetInfo: entry.info.capabilities.includes(
      "workbench.keybindingSnippetInfo",
    ),
    canUseKeybindingSnippetLimitInfo:
      entry.info.capabilities.includes(
        "workbench.keybindingSnippetLimitInfo",
      ),
    ruleCount: KEYBINDING_SNIPPET_LIMIT_LIMITS.ruleCount,
    categoryCount: KEYBINDING_SNIPPET_LIMIT_LIMITS.categoryCount,
    canRegisterKeybindings:
      entry.info.capabilities.includes("keybindings"),
    canRegisterSnippets:
      entry.info.capabilities.includes("snippets"),
    canRegisterCommands:
      entry.info.capabilities.includes("commands"),
    declaredCommandCount: entry.info.commands.length,
    keybindingRegistrationCount: entry.keybindingRegistrations.size,
    keybindingCount,
    keybindingRegistrationRemaining: Math.max(
      0,
      KEYBINDING_SNIPPET_LIMIT_LIMITS
        .keybindingRegistrationsPerExtension -
        entry.keybindingRegistrations.size,
    ),
    keybindingRemaining: Math.max(
      0,
      KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingsPerExtension -
        keybindingCount,
    ),
    snippetRegistrationCount: entry.snippetRegistrations.size,
    snippetCount,
    snippetRegistrationRemaining: Math.max(
      0,
      KEYBINDING_SNIPPET_LIMIT_LIMITS
        .snippetRegistrationsPerExtension -
        entry.snippetRegistrations.size,
    ),
    snippetRemaining: Math.max(
      0,
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetsPerExtension -
        snippetCount,
    ),
    builtinKeybindingCount:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.builtinKeybindings,
    builtinKeybindings:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.builtinKeybindings,
    keybindingRegistrationsPerExtension:
      KEYBINDING_SNIPPET_LIMIT_LIMITS
        .keybindingRegistrationsPerExtension,
    keybindingsPerRegistration:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingsPerRegistration,
    keybindingsPerExtension:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingsPerExtension,
    keybindingKeyChars:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingKeyChars,
    keybindingKeyParts:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingKeyParts,
    keybindingWhenValues:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingWhenValues,
    keybindingArgs: KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingArgs,
    keybindingArgChars:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.keybindingArgChars,
    snippetRegistrationsPerExtension:
      KEYBINDING_SNIPPET_LIMIT_LIMITS
        .snippetRegistrationsPerExtension,
    snippetsPerRegistration:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetsPerRegistration,
    snippetsPerExtension:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetsPerExtension,
    snippetLanguagesPerRegistration:
      KEYBINDING_SNIPPET_LIMIT_LIMITS
        .snippetLanguagesPerRegistration,
    snippetLabelChars:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetLabelChars,
    snippetPrefixChars:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetPrefixChars,
    snippetBodyChars:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetBodyChars,
    snippetDescriptionChars:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetDescriptionChars,
    snippetDetailChars:
      KEYBINDING_SNIPPET_LIMIT_LIMITS.snippetDetailChars,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 テーマ・アイコン制限まわりの規則を公開用に整える。 */
function asThemeIconLimitRuleInfo(
  rule: ThemeIconLimitRuleInfo,
): ThemeIconLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_THEME_ICON_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_THEME_ICON_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 テーマ・アイコン制限まわりの規則の一覧上限を検証する。 */
function themeIconLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_THEME_ICON_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_THEME_ICON_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `テーマ・アイコン制限まわりの規則の上限は1〜${MAX_THEME_ICON_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 テーマ・アイコン制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getThemeIconLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionThemeIconLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.themeIconLimitInfo",
  );
  const maxResults = themeIconLimitRuleListLimit(
    args.maxResults,
  );
  let category: ThemeIconLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = THEME_ICON_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as ThemeIconLimitCategoryId)
    ) {
      throw new Error(
        "テーマ・アイコン制限まわりの規則の分類が不正です。");
    }
    category = args.category as ThemeIconLimitCategoryId;
  }
  const filtered = THEME_ICON_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asThemeIconLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでテーマ・アイコン制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getThemeIconLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ThemeIconLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.themeIconLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_THEME_ICON_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "テーマ・アイコン制限まわりの規則のIDが不正です。");
  }
  const rule = themeIconLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asThemeIconLimitRuleInfo(rule);
}

/** 💡 テーマ・アイコン制限まわりの形式と上限を返す。 */
function getThemeIconLimitFormat(
  entry: RunningExtension,
): ExtensionThemeIconLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.themeIconLimitInfo",
  );
  return {
    fields: THEME_ICON_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: THEME_ICON_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_THEME_ICON_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_THEME_ICON_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 テーマ・アイコン制限まわりの規則の件数を分類で集計する。 */
function getThemeIconLimitCounts(
  entry: RunningExtension,
): ExtensionThemeIconLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.themeIconLimitInfo",
  );
  const counts: ExtensionThemeIconLimitCounts = {
    total: THEME_ICON_LIMIT_RULES.length,
    byCategory: {
      theme: 0, icon: 0, registration: 0,
      conflict: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of THEME_ICON_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のテーマ・アイコンの参照可否と件数・
 * 💡 上限・宣言・登録の件数を返す。テーマ・アイコンの id・
 * 💡 表示名・色・グリフ・対応付け・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getThemeIconLimitSelf(
  entry: RunningExtension,
): ExtensionThemeIconLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.themeIconLimitInfo",
  );
  const colorThemeCount = [...entry.colorThemeRegistrations.values()]
    .reduce((sum, registration) => sum + registration.themes.length, 0);
  const iconThemeCount = [...entry.iconThemeRegistrations.values()]
    .reduce((sum, registration) => sum + registration.themes.length, 0);
  const iconCount = [...entry.iconThemeRegistrations.values()].reduce(
    (sum, registration) =>
      sum + registration.themes.reduce(
        (inner, theme) => inner + theme.icons.length, 0), 0);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseThemeIconInfo: entry.info.capabilities.includes(
      "workbench.themeIconInfo",
    ),
    canUseThemeIconLimitInfo:
      entry.info.capabilities.includes(
        "workbench.themeIconLimitInfo",
      ),
    ruleCount: THEME_ICON_LIMIT_LIMITS.ruleCount,
    categoryCount: THEME_ICON_LIMIT_LIMITS.categoryCount,
    canRegisterColorThemes:
      entry.info.capabilities.includes("themes"),
    canRegisterIconThemes:
      entry.info.capabilities.includes("icons"),
    colorThemeRegistrationCount: entry.colorThemeRegistrations.size,
    colorThemeCount,
    colorThemeRegistrationRemaining: Math.max(
      0,
      THEME_ICON_LIMIT_LIMITS.themeRegistrationsPerExtension -
        entry.colorThemeRegistrations.size,
    ),
    colorThemeRemaining: Math.max(
      0,
      THEME_ICON_LIMIT_LIMITS.themesPerExtension - colorThemeCount,
    ),
    iconThemeRegistrationCount: entry.iconThemeRegistrations.size,
    iconThemeCount,
    iconThemeRegistrationRemaining: Math.max(
      0,
      THEME_ICON_LIMIT_LIMITS.iconThemeRegistrationsPerExtension -
        entry.iconThemeRegistrations.size,
    ),
    iconThemeRemaining: Math.max(
      0,
      THEME_ICON_LIMIT_LIMITS.iconThemesPerExtension - iconThemeCount,
    ),
    iconCount,
    builtinColorThemeCount:
      THEME_ICON_LIMIT_LIMITS.builtinColorThemes,
    builtinIconThemeCount:
      THEME_ICON_LIMIT_LIMITS.builtinIconThemes,
    builtinColorThemes: THEME_ICON_LIMIT_LIMITS.builtinColorThemes,
    builtinIconThemes: THEME_ICON_LIMIT_LIMITS.builtinIconThemes,
    colorSchemeValues: THEME_ICON_LIMIT_LIMITS.colorSchemeValues,
    monacoBaseValues: THEME_ICON_LIMIT_LIMITS.monacoBaseValues,
    themeRegistrationsPerExtension:
      THEME_ICON_LIMIT_LIMITS.themeRegistrationsPerExtension,
    themesPerRegistration:
      THEME_ICON_LIMIT_LIMITS.themesPerRegistration,
    themesPerExtension: THEME_ICON_LIMIT_LIMITS.themesPerExtension,
    themeIdChars: THEME_ICON_LIMIT_LIMITS.themeIdChars,
    themeLabelChars: THEME_ICON_LIMIT_LIMITS.themeLabelChars,
    themeColorKeys: THEME_ICON_LIMIT_LIMITS.themeColorKeys,
    requiredThemeColorKeys:
      THEME_ICON_LIMIT_LIMITS.requiredThemeColorKeys,
    editorColorKeys: THEME_ICON_LIMIT_LIMITS.editorColorKeys,
    tokenColorsPerTheme:
      THEME_ICON_LIMIT_LIMITS.tokenColorsPerTheme,
    tokenChars: THEME_ICON_LIMIT_LIMITS.tokenChars,
    fontStyleValues: THEME_ICON_LIMIT_LIMITS.fontStyleValues,
    iconThemeRegistrationsPerExtension:
      THEME_ICON_LIMIT_LIMITS.iconThemeRegistrationsPerExtension,
    iconThemesPerRegistration:
      THEME_ICON_LIMIT_LIMITS.iconThemesPerRegistration,
    iconThemesPerExtension:
      THEME_ICON_LIMIT_LIMITS.iconThemesPerExtension,
    iconsPerTheme: THEME_ICON_LIMIT_LIMITS.iconsPerTheme,
    iconIdChars: THEME_ICON_LIMIT_LIMITS.iconIdChars,
    iconLabelChars: THEME_ICON_LIMIT_LIMITS.iconLabelChars,
    iconGlyphCodePoints:
      THEME_ICON_LIMIT_LIMITS.iconGlyphCodePoints,
    iconAssociations: THEME_ICON_LIMIT_LIMITS.iconAssociations,
    iconExtensionChars: THEME_ICON_LIMIT_LIMITS.iconExtensionChars,
    iconFileNameChars: THEME_ICON_LIMIT_LIMITS.iconFileNameChars,
    defaultIconsPerKind:
      THEME_ICON_LIMIT_LIMITS.defaultIconsPerKind,
    resourceFields: THEME_ICON_LIMIT_LIMITS.resourceFields,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 表示制限まわりの規則を公開用に整える。 */
function asDisplayLimitRuleInfo(
  rule: DisplayLimitRuleInfo,
): DisplayLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_DISPLAY_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_DISPLAY_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 表示制限まわりの規則の一覧上限を検証する。 */
function displayLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_DISPLAY_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DISPLAY_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `表示制限まわりの規則の上限は1〜${MAX_DISPLAY_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 表示制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getDisplayLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDisplayLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.displayLimitInfo",
  );
  const maxResults = displayLimitRuleListLimit(
    args.maxResults,
  );
  let category: DisplayLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = DISPLAY_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as DisplayLimitCategoryId)
    ) {
      throw new Error(
        "表示制限まわりの規則の分類が不正です。");
    }
    category = args.category as DisplayLimitCategoryId;
  }
  const filtered = DISPLAY_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asDisplayLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで表示制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getDisplayLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): DisplayLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.displayLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_DISPLAY_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "表示制限まわりの規則のIDが不正です。");
  }
  const rule = displayLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asDisplayLimitRuleInfo(rule);
}

/** 💡 表示制限まわりの形式と上限を返す。 */
function getDisplayLimitFormat(
  entry: RunningExtension,
): ExtensionDisplayLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.displayLimitInfo",
  );
  return {
    fields: DISPLAY_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: DISPLAY_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_DISPLAY_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_DISPLAY_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 表示制限まわりの規則の件数を分類で集計する。 */
function getDisplayLimitCounts(
  entry: RunningExtension,
): ExtensionDisplayLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.displayLimitInfo",
  );
  const counts: ExtensionDisplayLimitCounts = {
    total: DISPLAY_LIMIT_RULES.length,
    byCategory: {
      message: 0, panel: 0, bar: 0,
      modal: 0, indicator: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of DISPLAY_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の表示の参照可否と件数・上限を返す。
 * 💡 表示本文・候補・入力値・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getDisplayLimitSelf(
  entry: RunningExtension,
): ExtensionDisplayLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.displayLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseDisplayInfo: entry.info.capabilities.includes(
      "workbench.displayInfo",
    ),
    canUseDisplayLimitInfo:
      entry.info.capabilities.includes(
        "workbench.displayLimitInfo",
      ),
    ruleCount: DISPLAY_LIMIT_LIMITS.ruleCount,
    categoryCount: DISPLAY_LIMIT_LIMITS.categoryCount,
    surfaceCount: DISPLAY_LIMIT_LIMITS.displayInfoSurfaceCount,
    canUseNotifications:
      entry.info.capabilities.includes("notifications"),
    canUseOutput: entry.info.capabilities.includes("output"),
    canUseStatusBar:
      entry.info.capabilities.includes("statusbar"),
    canUseQuickPick:
      entry.info.capabilities.includes("quickpick"),
    canUseInputBox:
      entry.info.capabilities.includes("inputbox"),
    canUseProgress:
      entry.info.capabilities.includes("progress"),
    canUseTreeView:
      entry.info.capabilities.includes("treeview"),
    canUseWebview: entry.info.capabilities.includes("webview"),
    pendingNotificationCount: entry.pendingNotifications.size,
    pendingNotificationRemaining: remaining(
      DISPLAY_LIMIT_LIMITS.pendingNotificationsPerExtension,
      entry.pendingNotifications.size,
    ),
    outputChannelCount: entry.outputChannels.size,
    outputChannelRemaining: remaining(
      DISPLAY_LIMIT_LIMITS.outputChannelsPerExtension,
      entry.outputChannels.size,
    ),
    statusBarItemCount: entry.statusBarItems.size,
    statusBarItemRemaining: remaining(
      DISPLAY_LIMIT_LIMITS.statusBarItemsPerExtension,
      entry.statusBarItems.size,
    ),
    pendingQuickPickCount:
      entry.pendingQuickPick === null ? 0 : 1,
    pendingInputBoxCount:
      entry.pendingInputBox === null ? 0 : 1,
    progressItemCount: entry.progressItems.size,
    progressItemRemaining: remaining(
      DISPLAY_LIMIT_LIMITS.progressItemsPerExtension,
      entry.progressItems.size,
    ),
    treeViewCount: entry.treeViews.size,
    treeViewRemaining: remaining(
      DISPLAY_LIMIT_LIMITS.treeViewsPerExtension,
      entry.treeViews.size,
    ),
    webviewPanelCount: entry.webviewPanels.size,
    webviewPanelRemaining: remaining(
      DISPLAY_LIMIT_LIMITS.webviewPanelsPerExtension,
      entry.webviewPanels.size,
    ),
    notificationMessageChars:
      DISPLAY_LIMIT_LIMITS.notificationMessageChars,
    notificationActions:
      DISPLAY_LIMIT_LIMITS.notificationActions,
    notificationActionTitleChars:
      DISPLAY_LIMIT_LIMITS.notificationActionTitleChars,
    pendingNotificationsPerExtension:
      DISPLAY_LIMIT_LIMITS.pendingNotificationsPerExtension,
    notificationTimeoutMs:
      DISPLAY_LIMIT_LIMITS.notificationTimeoutMs,
    outputChannelsPerExtension:
      DISPLAY_LIMIT_LIMITS.outputChannelsPerExtension,
    outputNameChars: DISPLAY_LIMIT_LIMITS.outputNameChars,
    outputAppendChars: DISPLAY_LIMIT_LIMITS.outputAppendChars,
    outputRetainedChars:
      DISPLAY_LIMIT_LIMITS.outputRetainedChars,
    statusBarItemsPerExtension:
      DISPLAY_LIMIT_LIMITS.statusBarItemsPerExtension,
    statusBarTextChars:
      DISPLAY_LIMIT_LIMITS.statusBarTextChars,
    statusBarTooltipChars:
      DISPLAY_LIMIT_LIMITS.statusBarTooltipChars,
    quickPickItems: DISPLAY_LIMIT_LIMITS.quickPickItems,
    quickPickLabelChars:
      DISPLAY_LIMIT_LIMITS.quickPickLabelChars,
    quickPickDescriptionChars:
      DISPLAY_LIMIT_LIMITS.quickPickDescriptionChars,
    quickPickDetailChars:
      DISPLAY_LIMIT_LIMITS.quickPickDetailChars,
    quickPickPlaceHolderChars:
      DISPLAY_LIMIT_LIMITS.quickPickPlaceHolderChars,
    quickPickValueChars:
      DISPLAY_LIMIT_LIMITS.quickPickValueChars,
    quickPickTimeoutMs:
      DISPLAY_LIMIT_LIMITS.quickPickTimeoutMs,
    inputBoxPromptChars:
      DISPLAY_LIMIT_LIMITS.inputBoxPromptChars,
    inputBoxPlaceHolderChars:
      DISPLAY_LIMIT_LIMITS.inputBoxPlaceHolderChars,
    inputBoxInitialValueChars:
      DISPLAY_LIMIT_LIMITS.inputBoxInitialValueChars,
    inputBoxResultChars:
      DISPLAY_LIMIT_LIMITS.inputBoxResultChars,
    inputBoxTimeoutMs:
      DISPLAY_LIMIT_LIMITS.inputBoxTimeoutMs,
    progressItemsPerExtension:
      DISPLAY_LIMIT_LIMITS.progressItemsPerExtension,
    progressTitleChars:
      DISPLAY_LIMIT_LIMITS.progressTitleChars,
    progressMessageChars:
      DISPLAY_LIMIT_LIMITS.progressMessageChars,
    treeViewsPerExtension:
      DISPLAY_LIMIT_LIMITS.treeViewsPerExtension,
    treeTitleChars: DISPLAY_LIMIT_LIMITS.treeTitleChars,
    treeItems: DISPLAY_LIMIT_LIMITS.treeItems,
    treeDepth: DISPLAY_LIMIT_LIMITS.treeDepth,
    treeLabelChars: DISPLAY_LIMIT_LIMITS.treeLabelChars,
    treeDescriptionChars:
      DISPLAY_LIMIT_LIMITS.treeDescriptionChars,
    treeTooltipChars: DISPLAY_LIMIT_LIMITS.treeTooltipChars,
    treeCommandArgs: DISPLAY_LIMIT_LIMITS.treeCommandArgs,
    treeCommandArgChars:
      DISPLAY_LIMIT_LIMITS.treeCommandArgChars,
    webviewPanelsPerExtension:
      DISPLAY_LIMIT_LIMITS.webviewPanelsPerExtension,
    webviewTitleChars: DISPLAY_LIMIT_LIMITS.webviewTitleChars,
    webviewHtmlChars: DISPLAY_LIMIT_LIMITS.webviewHtmlChars,
    webviewMessageChars:
      DISPLAY_LIMIT_LIMITS.webviewMessageChars,
    webviewMessageDepth:
      DISPLAY_LIMIT_LIMITS.webviewMessageDepth,
    webviewMessageKeys:
      DISPLAY_LIMIT_LIMITS.webviewMessageKeys,
    webviewMessagesPerWindow:
      DISPLAY_LIMIT_LIMITS.webviewMessagesPerWindow,
    webviewMessageWindowMs:
      DISPLAY_LIMIT_LIMITS.webviewMessageWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 エディタ操作制限まわりの規則を公開用に整える。 */
function asEditorOperationLimitRuleInfo(
  rule: EditorOperationLimitRuleInfo,
): EditorOperationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_EDITOR_OPERATION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_EDITOR_OPERATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 エディタ操作制限まわりの規則の一覧上限を検証する。 */
function editorOperationLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_EDITOR_OPERATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_EDITOR_OPERATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `エディタ操作制限まわりの規則の上限は1〜${MAX_EDITOR_OPERATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 エディタ操作制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getEditorOperationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionEditorOperationLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorOperationLimitInfo",
  );
  const maxResults = editorOperationLimitRuleListLimit(
    args.maxResults,
  );
  let category: EditorOperationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = EDITOR_OPERATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as EditorOperationLimitCategoryId)
    ) {
      throw new Error(
        "エディタ操作制限まわりの規則の分類が不正です。");
    }
    category = args.category as EditorOperationLimitCategoryId;
  }
  const filtered = EDITOR_OPERATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asEditorOperationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでエディタ操作制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getEditorOperationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): EditorOperationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorOperationLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_EDITOR_OPERATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "エディタ操作制限まわりの規則のIDが不正です。");
  }
  const rule = editorOperationLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asEditorOperationLimitRuleInfo(rule);
}

/** 💡 エディタ操作制限まわりの形式と上限を返す。 */
function getEditorOperationLimitFormat(
  entry: RunningExtension,
): ExtensionEditorOperationLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorOperationLimitInfo",
  );
  return {
    fields: EDITOR_OPERATION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: EDITOR_OPERATION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_EDITOR_OPERATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_EDITOR_OPERATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 エディタ操作制限まわりの規則の件数を分類で集計する。 */
function getEditorOperationLimitCounts(
  entry: RunningExtension,
): ExtensionEditorOperationLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorOperationLimitInfo",
  );
  const counts: ExtensionEditorOperationLimitCounts = {
    total: EDITOR_OPERATION_LIMIT_RULES.length,
    byCategory: {
      target: 0, read: 0, edit: 0,
      selection: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of EDITOR_OPERATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のエディタ操作の参照可否と件数・上限を返す。
 * 💡 相対パス・本文・選択内容・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getEditorOperationLimitSelf(
  entry: RunningExtension,
): ExtensionEditorOperationLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorOperationLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseEditorOperationInfo: entry.info.capabilities.includes(
      "workbench.editorOperationInfo",
    ),
    canUseEditorOperationLimitInfo:
      entry.info.capabilities.includes(
        "workbench.editorOperationLimitInfo",
      ),
    ruleCount: EDITOR_OPERATION_LIMIT_LIMITS.ruleCount,
    categoryCount: EDITOR_OPERATION_LIMIT_LIMITS.categoryCount,
    editorOperationInfoRuleCount:
      EDITOR_OPERATION_LIMIT_LIMITS.editorOperationInfoRuleCount,
    canUseEditor: entry.info.capabilities.includes("editor"),
    canUseTabs: entry.info.capabilities.includes("tabs"),
    pendingRequestCount: entry.pendingEditorRequests.size,
    pendingRequestRemaining: remaining(
      EDITOR_OPERATION_LIMIT_LIMITS.pendingRequestsPerExtension,
      entry.pendingEditorRequests.size,
    ),
    editorOperationCount:
      EDITOR_OPERATION_LIMIT_LIMITS.editorOperations,
    textChars: EDITOR_OPERATION_LIMIT_LIMITS.textChars,
    maxPosition: EDITOR_OPERATION_LIMIT_LIMITS.maxPosition,
    pathChars: EDITOR_OPERATION_LIMIT_LIMITS.pathChars,
    languageIdChars:
      EDITOR_OPERATION_LIMIT_LIMITS.languageIdChars,
    pendingRequestsPerExtension:
      EDITOR_OPERATION_LIMIT_LIMITS.pendingRequestsPerExtension,
    requestsPerWindow:
      EDITOR_OPERATION_LIMIT_LIMITS.requestsPerWindow,
    requestWindowMs:
      EDITOR_OPERATION_LIMIT_LIMITS.requestWindowMs,
    requestTimeoutMs:
      EDITOR_OPERATION_LIMIT_LIMITS.requestTimeoutMs,
    operationsPerWindow:
      EDITOR_OPERATION_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      EDITOR_OPERATION_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ワークベンチ操作制限まわりの規則を公開用に整える。 */
function asWorkbenchOperationRuleInfo(
  rule: WorkbenchOperationRuleInfo,
): WorkbenchOperationRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_WORKBENCH_OPERATION_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_WORKBENCH_OPERATION_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ワークベンチ操作制限まわりの規則の一覧上限を検証する。 */
function workbenchOperationRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_WORKBENCH_OPERATION_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_WORKBENCH_OPERATION_RULES_RETURNED
  ) {
    throw new Error(
      `ワークベンチ操作制限まわりの規則の上限は1〜${MAX_WORKBENCH_OPERATION_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ワークベンチ操作制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで制限は変更できない。
 */
function getWorkbenchOperationRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionWorkbenchOperationRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.workbenchOperationInfo");
  const maxResults = workbenchOperationRuleListLimit(args.maxResults);
  let category: WorkbenchOperationCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = WORKBENCH_OPERATION_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as WorkbenchOperationCategoryId)
    ) {
      throw new Error("ワークベンチ操作制限まわりの規則の分類が不正です。");
    }
    category = args.category as WorkbenchOperationCategoryId;
  }
  const filtered = WORKBENCH_OPERATION_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asWorkbenchOperationRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでワークベンチ操作制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getWorkbenchOperationRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): WorkbenchOperationRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.workbenchOperationInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_WORKBENCH_OPERATION_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ワークベンチ操作制限まわりの規則のIDが不正です。");
  }
  const rule = workbenchOperationRuleForId(id.trim());
  return rule === null ? null : asWorkbenchOperationRuleInfo(rule);
}

/** 💡 ワークベンチ操作制限まわりの形式と上限を返す。 */
function getWorkbenchOperationFormat(
  entry: RunningExtension,
): ExtensionWorkbenchOperationFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.workbenchOperationInfo");
  return {
    fields: WORKBENCH_OPERATION_RULE_FIELDS.map((field) => ({ ...field })),
    categories: WORKBENCH_OPERATION_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_WORKBENCH_OPERATION_RULES_RETURNED,
    maxRuleIdChars: MAX_WORKBENCH_OPERATION_RULE_ID_CHARS,
  };
}

/** 💡 ワークベンチ操作制限まわりの規則の件数を分類で集計する。 */
function getWorkbenchOperationCounts(
  entry: RunningExtension,
): ExtensionWorkbenchOperationCounts {
  requireWorkbenchInfoOperation(entry, "workbench.workbenchOperationInfo");
  const counts: ExtensionWorkbenchOperationCounts = {
    total: WORKBENCH_OPERATION_RULES.length,
    byCategory: {
      command: 0, settings: 0, terminal: 0, task: 0, debug: 0, git: 0,
      search: 0, problems: 0, workspace: 0, request: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of WORKBENCH_OPERATION_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のワークベンチ操作の利用可否を返す。本文・絶対パス・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
function getWorkbenchOperationSelf(
  entry: RunningExtension,
): ExtensionWorkbenchOperationSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.workbenchOperationInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseCommands: entry.info.capabilities.includes("workbench.commands"),
    canUseSettings: entry.info.capabilities.includes("workbench.settings"),
    canUseTerminals: entry.info.capabilities.includes("workbench.terminals"),
    canUseTasks: entry.info.capabilities.includes("workbench.tasks"),
    canUseDebug: entry.info.capabilities.includes("workbench.debug"),
    canUseGit: entry.info.capabilities.includes("workbench.git"),
    canUseSearch: entry.info.capabilities.includes("workbench.search"),
    canUseProblems: entry.info.capabilities.includes("workbench.problems"),
    canUseWorkspace: entry.info.capabilities.includes("workbench.workspace"),
    operationCount: WORKBENCH_OPERATION_LIMITS.operations,
    builtinCommandCount: WORKBENCH_OPERATION_LIMITS.builtinCommands,
    capabilityCount: entry.info.capabilities.length,
  };
}



/** 💡 ワークベンチ操作制限まわりの規則を公開用に整える。 */
function asWorkbenchOperationLimitRuleInfo(
  rule: WorkbenchOperationLimitRuleInfo,
): WorkbenchOperationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_WORKBENCH_OPERATION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_WORKBENCH_OPERATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ワークベンチ操作制限まわりの規則の一覧上限を検証する。 */
function workbenchOperationLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_WORKBENCH_OPERATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_WORKBENCH_OPERATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ワークベンチ操作制限まわりの規則の上限は1〜${MAX_WORKBENCH_OPERATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ワークベンチ操作制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getWorkbenchOperationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionWorkbenchOperationLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workbenchOperationLimitInfo",
  );
  const maxResults = workbenchOperationLimitRuleListLimit(
    args.maxResults,
  );
  let category: WorkbenchOperationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = WORKBENCH_OPERATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as WorkbenchOperationLimitCategoryId)
    ) {
      throw new Error(
        "ワークベンチ操作制限まわりの規則の分類が不正です。");
    }
    category = args.category as WorkbenchOperationLimitCategoryId;
  }
  const filtered = WORKBENCH_OPERATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asWorkbenchOperationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでワークベンチ操作制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getWorkbenchOperationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): WorkbenchOperationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workbenchOperationLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_WORKBENCH_OPERATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "ワークベンチ操作制限まわりの規則のIDが不正です。");
  }
  const rule = workbenchOperationLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asWorkbenchOperationLimitRuleInfo(rule);
}

/** 💡 ワークベンチ操作制限まわりの形式と上限を返す。 */
function getWorkbenchOperationLimitFormat(
  entry: RunningExtension,
): ExtensionWorkbenchOperationLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workbenchOperationLimitInfo",
  );
  return {
    fields: WORKBENCH_OPERATION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: WORKBENCH_OPERATION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_WORKBENCH_OPERATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_WORKBENCH_OPERATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ワークベンチ操作制限まわりの規則の件数を分類で集計する。 */
function getWorkbenchOperationLimitCounts(
  entry: RunningExtension,
): ExtensionWorkbenchOperationLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workbenchOperationLimitInfo",
  );
  const counts: ExtensionWorkbenchOperationLimitCounts = {
    total: WORKBENCH_OPERATION_LIMIT_RULES.length,
    byCategory: {
      command: 0, runtime: 0, inspect: 0,
      searchWorkspace: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of WORKBENCH_OPERATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のワークベンチ操作の参照可否と件数・上限を返す。
 * 💡 コマンド名・パス・本文・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getWorkbenchOperationLimitSelf(
  entry: RunningExtension,
): ExtensionWorkbenchOperationLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workbenchOperationLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseWorkbenchOperationInfo: entry.info.capabilities.includes(
      "workbench.workbenchOperationInfo",
    ),
    canUseWorkbenchOperationLimitInfo:
      entry.info.capabilities.includes(
        "workbench.workbenchOperationLimitInfo",
      ),
    ruleCount: WORKBENCH_OPERATION_LIMIT_LIMITS.ruleCount,
    categoryCount: WORKBENCH_OPERATION_LIMIT_LIMITS.categoryCount,
    workbenchOperationInfoRuleCount:
      WORKBENCH_OPERATION_LIMIT_LIMITS.workbenchOperationInfoRuleCount,
    canUseCommands: entry.info.capabilities.includes(
      "workbench.commands"),
    canUseSettings: entry.info.capabilities.includes(
      "workbench.settings"),
    canUseTerminals: entry.info.capabilities.includes(
      "workbench.terminals"),
    canUseTasks: entry.info.capabilities.includes("workbench.tasks"),
    canUseDebug: entry.info.capabilities.includes("workbench.debug"),
    canUseGit: entry.info.capabilities.includes("workbench.git"),
    canUseSearch: entry.info.capabilities.includes("workbench.search"),
    canUseProblems: entry.info.capabilities.includes(
      "workbench.problems"),
    canUseWorkspace: entry.info.capabilities.includes(
      "workbench.workspace"),
    operationCount: WORKBENCH_OPERATION_LIMIT_LIMITS.operations,
    builtinCommandCount:
      WORKBENCH_OPERATION_LIMIT_LIMITS.builtinCommands,
    commandIdChars: WORKBENCH_OPERATION_LIMIT_LIMITS.commandIdChars,
    settingKeyChars: WORKBENCH_OPERATION_LIMIT_LIMITS.settingKeyChars,
    terminalsReturned:
      WORKBENCH_OPERATION_LIMIT_LIMITS.terminalsReturned,
    runningTasksPerExtension:
      WORKBENCH_OPERATION_LIMIT_LIMITS.runningTasksPerExtension,
    gitLogMax: WORKBENCH_OPERATION_LIMIT_LIMITS.gitLogMax,
    searchResultsMax:
      WORKBENCH_OPERATION_LIMIT_LIMITS.searchResultsMax,
    problemsReturned:
      WORKBENCH_OPERATION_LIMIT_LIMITS.problemsReturned,
    workspaceRootEntriesMax:
      WORKBENCH_OPERATION_LIMIT_LIMITS.workspaceRootEntriesMax,
    pathChars: WORKBENCH_OPERATION_LIMIT_LIMITS.pathChars,
    maxPosition: WORKBENCH_OPERATION_LIMIT_LIMITS.maxPosition,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      WORKBENCH_OPERATION_LIMIT_LIMITS.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow:
      WORKBENCH_OPERATION_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      WORKBENCH_OPERATION_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 言語制限まわりの規則を公開用に整える。 */
function asLanguageLimitRuleInfo(
  rule: LanguageLimitRuleInfo,
): LanguageLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_LANGUAGE_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_LANGUAGE_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 言語制限まわりの規則の一覧上限を検証する。 */
function languageLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_LANGUAGE_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_LANGUAGE_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `言語制限まわりの規則の上限は1〜${MAX_LANGUAGE_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 言語制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getLanguageLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionLanguageLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageLimitInfo",
  );
  const maxResults = languageLimitRuleListLimit(
    args.maxResults,
  );
  let category: LanguageLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = LANGUAGE_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as LanguageLimitCategoryId)
    ) {
      throw new Error(
        "言語制限まわりの規則の分類が不正です。");
    }
    category = args.category as LanguageLimitCategoryId;
  }
  const filtered = LANGUAGE_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asLanguageLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで言語制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getLanguageLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_LANGUAGE_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "言語制限まわりの規則のIDが不正です。");
  }
  const rule = languageLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asLanguageLimitRuleInfo(rule);
}

/** 💡 言語制限まわりの形式と上限を返す。 */
function getLanguageLimitFormat(
  entry: RunningExtension,
): ExtensionLanguageLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageLimitInfo",
  );
  return {
    fields: LANGUAGE_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: LANGUAGE_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_LANGUAGE_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_LANGUAGE_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 言語制限まわりの規則の件数を分類で集計する。 */
function getLanguageLimitCounts(
  entry: RunningExtension,
): ExtensionLanguageLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageLimitInfo",
  );
  const counts: ExtensionLanguageLimitCounts = {
    total: LANGUAGE_LIMIT_RULES.length,
    byCategory: {
      catalog: 0, fileType: 0, detect: 0,
      support: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of LANGUAGE_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の言語の参照可否と件数・上限を返す。
 * 💡 パス・本文・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getLanguageLimitSelf(
  entry: RunningExtension,
): ExtensionLanguageLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseLanguages: entry.info.capabilities.includes(
      "workbench.languages",
    ),
    canUseLanguageLimitInfo:
      entry.info.capabilities.includes(
        "workbench.languageLimitInfo",
      ),
    ruleCount: LANGUAGE_LIMIT_LIMITS.ruleCount,
    categoryCount: LANGUAGE_LIMIT_LIMITS.categoryCount,
    languageCount: LANGUAGE_LIMIT_LIMITS.languageCount,
    fileTypeCount: LANGUAGE_LIMIT_LIMITS.fileTypeCount,
    syntaxHighlightingCount:
      LANGUAGE_LIMIT_LIMITS.syntaxHighlightingCount,
    languageServerCount:
      LANGUAGE_LIMIT_LIMITS.languageServerCount,
    debuggableCount: LANGUAGE_LIMIT_LIMITS.debuggableCount,
    languagesReturned: LANGUAGE_LIMIT_LIMITS.languagesReturned,
    languageIdChars: LANGUAGE_LIMIT_LIMITS.languageIdChars,
    pathChars: LANGUAGE_LIMIT_LIMITS.pathChars,
    detections: LANGUAGE_LIMIT_LIMITS.detections,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      LANGUAGE_LIMIT_LIMITS.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow:
      LANGUAGE_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      LANGUAGE_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 設定制限まわりの規則を公開用に整える。 */
function asSettingLimitRuleInfo(
  rule: SettingLimitRuleInfo,
): SettingLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_SETTING_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_SETTING_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 設定制限まわりの規則の一覧上限を検証する。 */
function settingLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_SETTING_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_SETTING_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `設定制限まわりの規則の上限は1〜${MAX_SETTING_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 設定制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getSettingLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionSettingLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.settingLimitInfo",
  );
  const maxResults = settingLimitRuleListLimit(
    args.maxResults,
  );
  let category: SettingLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = SETTING_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as SettingLimitCategoryId)
    ) {
      throw new Error(
        "設定制限まわりの規則の分類が不正です。");
    }
    category = args.category as SettingLimitCategoryId;
  }
  const filtered = SETTING_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asSettingLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで設定制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getSettingLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): SettingLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.settingLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_SETTING_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "設定制限まわりの規則のIDが不正です。");
  }
  const rule = settingLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asSettingLimitRuleInfo(rule);
}

/** 💡 設定制限まわりの形式と上限を返す。 */
function getSettingLimitFormat(
  entry: RunningExtension,
): ExtensionSettingLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.settingLimitInfo",
  );
  return {
    fields: SETTING_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: SETTING_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_SETTING_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_SETTING_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 設定制限まわりの規則の件数を分類で集計する。 */
function getSettingLimitCounts(
  entry: RunningExtension,
): ExtensionSettingLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.settingLimitInfo",
  );
  const counts: ExtensionSettingLimitCounts = {
    total: SETTING_LIMIT_RULES.length,
    byCategory: {
      catalog: 0, definition: 0, constraint: 0,
      scope: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of SETTING_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の設定の参照可否と件数・上限を返す。
 * 💡 現在値・パス・本文・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getSettingLimitSelf(
  entry: RunningExtension,
): ExtensionSettingLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.settingLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const definitions = SETTING_DEFS.map((def) =>
    asSettingDefinitionInfo(def));
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseSettings: entry.info.capabilities.includes(
      "workbench.settings",
    ),
    canUseSettingDefinitions:
      entry.info.capabilities.includes(
        "workbench.settingDefinitions",
      ),
    canUseSettingLimitInfo:
      entry.info.capabilities.includes(
        "workbench.settingLimitInfo",
      ),
    ruleCount: SETTING_LIMIT_LIMITS.ruleCount,
    categoryCount: SETTING_LIMIT_LIMITS.categoryCount,
    definitionCount: SETTING_DEFS.length,
    typeCount: SETTING_LIMIT_LIMITS.typeCount,
    scopeCount: SETTING_LIMIT_LIMITS.scopeCount,
    settingCategoryCount:
      SETTING_LIMIT_LIMITS.settingCategoryCount,
    editorDefinitionCount: definitions.filter(
      (definition) => definition.category === "editor",
    ).length,
    workbenchDefinitionCount: definitions.filter(
      (definition) => definition.category === "workbench",
    ).length,
    bothScopeCount: definitions.filter(
      (definition) => definition.scope === "both",
    ).length,
    userScopeCount: definitions.filter(
      (definition) => definition.scope === "user",
    ).length,
    definitionsReturned:
      SETTING_LIMIT_LIMITS.definitionsReturned,
    keyChars: SETTING_LIMIT_LIMITS.keyChars,
    definitionTextChars:
      SETTING_LIMIT_LIMITS.definitionTextChars,
    valuesReturned: SETTING_LIMIT_LIMITS.valuesReturned,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      SETTING_LIMIT_LIMITS.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow:
      SETTING_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      SETTING_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 拡張制限まわりの規則を公開用に整える。 */
function asExtensionLimitRuleInfo(
  rule: ExtensionLimitRuleInfo,
): ExtensionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_EXTENSION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_EXTENSION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 拡張制限まわりの規則の一覧上限を検証する。 */
function extensionLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_EXTENSION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_EXTENSION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `拡張制限まわりの規則の上限は1〜${MAX_EXTENSION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 拡張制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getExtensionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionExtensionLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.extensionLimitInfo",
  );
  const maxResults = extensionLimitRuleListLimit(
    args.maxResults,
  );
  let category: ExtensionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = EXTENSION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as ExtensionLimitCategoryId)
    ) {
      throw new Error(
        "拡張制限まわりの規則の分類が不正です。");
    }
    category = args.category as ExtensionLimitCategoryId;
  }
  const filtered = EXTENSION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asExtensionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで拡張制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getExtensionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.extensionLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_EXTENSION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "拡張制限まわりの規則のIDが不正です。");
  }
  const rule = extensionLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asExtensionLimitRuleInfo(rule);
}

/** 💡 拡張制限まわりの形式と上限を返す。 */
function getExtensionLimitFormat(
  entry: RunningExtension,
): ExtensionExtensionLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.extensionLimitInfo",
  );
  return {
    fields: EXTENSION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: EXTENSION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_EXTENSION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_EXTENSION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 拡張制限まわりの規則の件数を分類で集計する。 */
function getExtensionLimitCounts(
  entry: RunningExtension,
): ExtensionExtensionLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.extensionLimitInfo",
  );
  const counts: ExtensionExtensionLimitCounts = {
    total: EXTENSION_LIMIT_RULES.length,
    byCategory: {
      catalog: 0, definition: 0, constraint: 0,
      scope: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of EXTENSION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の拡張情報の参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getExtensionLimitSelf(
  entry: RunningExtension,
): ExtensionExtensionLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.extensionLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseExtensions: entry.info.capabilities.includes(
      "workbench.extensions",
    ),
    canUseExtensionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.extensionLimitInfo",
      ),
    ruleCount: EXTENSION_LIMIT_LIMITS.ruleCount,
    categoryCount: EXTENSION_LIMIT_LIMITS.categoryCount,
    capabilityCatalogCount:
      EXTENSION_LIMIT_LIMITS.capabilityCatalogCount,
    scopeCount: EXTENSION_LIMIT_LIMITS.scopeCount,
    enabledReturned: EXTENSION_LIMIT_LIMITS.enabledReturned,
    extensionIdChars: EXTENSION_LIMIT_LIMITS.extensionIdChars,
    textChars: EXTENSION_LIMIT_LIMITS.textChars,
    nameChars: EXTENSION_LIMIT_LIMITS.nameChars,
    versionChars: EXTENSION_LIMIT_LIMITS.versionChars,
    publisherChars: EXTENSION_LIMIT_LIMITS.publisherChars,
    capabilitiesReturned:
      EXTENSION_LIMIT_LIMITS.capabilitiesReturned,
    commandsReturned: EXTENSION_LIMIT_LIMITS.commandsReturned,
    commandTitleChars:
      EXTENSION_LIMIT_LIMITS.commandTitleChars,
    activationEventsReturned:
      EXTENSION_LIMIT_LIMITS.activationEventsReturned,
    activationEventChars:
      EXTENSION_LIMIT_LIMITS.activationEventChars,
    requirementChars: EXTENSION_LIMIT_LIMITS.requirementChars,
    compatibilityStatusChars:
      EXTENSION_LIMIT_LIMITS.compatibilityStatusChars,
    appVersionChars: EXTENSION_LIMIT_LIMITS.appVersionChars,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      EXTENSION_LIMIT_LIMITS.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow:
      EXTENSION_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      EXTENSION_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 Git制限まわりの規則を公開用に整える。 */
function asGitLimitRuleInfo(
  rule: GitLimitRuleInfo,
): GitLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_GIT_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_GIT_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 Git制限まわりの規則の一覧上限を検証する。 */
function gitLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_GIT_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_GIT_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `Git制限まわりの規則の上限は1〜${MAX_GIT_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 Git制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getGitLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionGitLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitLimitInfo",
  );
  const maxResults = gitLimitRuleListLimit(
    args.maxResults,
  );
  let category: GitLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = GIT_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as GitLimitCategoryId)
    ) {
      throw new Error(
        "Git制限まわりの規則の分類が不正です。");
    }
    category = args.category as GitLimitCategoryId;
  }
  const filtered = GIT_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asGitLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでGit制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getGitLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): GitLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_GIT_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "Git制限まわりの規則のIDが不正です。");
  }
  const rule = gitLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asGitLimitRuleInfo(rule);
}

/** 💡 Git制限まわりの形式と上限を返す。 */
function getGitLimitFormat(
  entry: RunningExtension,
): ExtensionGitLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitLimitInfo",
  );
  return {
    fields: GIT_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: GIT_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_GIT_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_GIT_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 Git制限まわりの規則の件数を分類で集計する。 */
function getGitLimitCounts(
  entry: RunningExtension,
): ExtensionGitLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitLimitInfo",
  );
  const counts: ExtensionGitLimitCounts = {
    total: GIT_LIMIT_RULES.length,
    byCategory: {
      status: 0, log: 0, definition: 0,
      scope: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of GIT_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のGit参照の可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getGitLimitSelf(
  entry: RunningExtension,
): ExtensionGitLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseGit: entry.info.capabilities.includes(
      "workbench.git",
    ),
    canUseGitLimitInfo:
      entry.info.capabilities.includes(
        "workbench.gitLimitInfo",
      ),
    ruleCount: GIT_LIMIT_LIMITS.ruleCount,
    categoryCount: GIT_LIMIT_LIMITS.categoryCount,
    capabilityCatalogCount:
      GIT_LIMIT_LIMITS.capabilityCatalogCount,
    statusEntriesReturned:
      GIT_LIMIT_LIMITS.statusEntriesReturned,
    logDefault: GIT_LIMIT_LIMITS.logDefault,
    logMax: GIT_LIMIT_LIMITS.logMax,
    labelChars: GIT_LIMIT_LIMITS.labelChars,
    subjectChars: GIT_LIMIT_LIMITS.subjectChars,
    authorNameChars: GIT_LIMIT_LIMITS.authorNameChars,
    pathChars: GIT_LIMIT_LIMITS.pathChars,
    statusCodeChars: GIT_LIMIT_LIMITS.statusCodeChars,
    hashMinChars: GIT_LIMIT_LIMITS.hashMinChars,
    hashMaxChars: GIT_LIMIT_LIMITS.hashMaxChars,
    shortHashMinChars: GIT_LIMIT_LIMITS.shortHashMinChars,
    shortHashMaxChars: GIT_LIMIT_LIMITS.shortHashMaxChars,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      GIT_LIMIT_LIMITS.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow:
      GIT_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      GIT_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ワークスペース制限まわりの規則を公開用に整える。 */
function asWorkspaceLimitRuleInfo(
  rule: WorkspaceLimitRuleInfo,
): WorkspaceLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_WORKSPACE_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_WORKSPACE_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ワークスペース制限まわりの規則の一覧上限を検証する。 */
function workspaceLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_WORKSPACE_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_WORKSPACE_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ワークスペース制限まわりの規則の上限は1〜${MAX_WORKSPACE_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ワークスペース制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getWorkspaceLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionWorkspaceLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workspaceLimitInfo",
  );
  const maxResults = workspaceLimitRuleListLimit(
    args.maxResults,
  );
  let category: WorkspaceLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = WORKSPACE_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as WorkspaceLimitCategoryId)
    ) {
      throw new Error(
        "ワークスペース制限まわりの規則の分類が不正です。");
    }
    category = args.category as WorkspaceLimitCategoryId;
  }
  const filtered = WORKSPACE_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asWorkspaceLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでワークスペース制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getWorkspaceLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): WorkspaceLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workspaceLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_WORKSPACE_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "ワークスペース制限まわりの規則のIDが不正です。");
  }
  const rule = workspaceLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asWorkspaceLimitRuleInfo(rule);
}

/** 💡 ワークスペース制限まわりの形式と上限を返す。 */
function getWorkspaceLimitFormat(
  entry: RunningExtension,
): ExtensionWorkspaceLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workspaceLimitInfo",
  );
  return {
    fields: WORKSPACE_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: WORKSPACE_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_WORKSPACE_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_WORKSPACE_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ワークスペース制限まわりの規則の件数を分類で集計する。 */
function getWorkspaceLimitCounts(
  entry: RunningExtension,
): ExtensionWorkspaceLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workspaceLimitInfo",
  );
  const counts: ExtensionWorkspaceLimitCounts = {
    total: WORKSPACE_LIMIT_RULES.length,
    byCategory: {
      overview: 0, entry: 0, scan: 0,
      scope: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of WORKSPACE_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のワークスペース参照の可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getWorkspaceLimitSelf(
  entry: RunningExtension,
): ExtensionWorkspaceLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.workspaceLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseWorkspace: entry.info.capabilities.includes(
      "workbench.workspace",
    ),
    canUseWorkspaceLimitInfo:
      entry.info.capabilities.includes(
        "workbench.workspaceLimitInfo",
      ),
    ruleCount: WORKSPACE_LIMIT_LIMITS.ruleCount,
    categoryCount: WORKSPACE_LIMIT_LIMITS.categoryCount,
    capabilityCatalogCount:
      WORKSPACE_LIMIT_LIMITS.capabilityCatalogCount,
    rootEntriesDefault:
      WORKSPACE_LIMIT_LIMITS.rootEntriesDefault,
    rootEntriesMax: WORKSPACE_LIMIT_LIMITS.rootEntriesMax,
    nameChars: WORKSPACE_LIMIT_LIMITS.nameChars,
    extensionsReturned:
      WORKSPACE_LIMIT_LIMITS.extensionsReturned,
    topDirectoriesReturned:
      WORKSPACE_LIMIT_LIMITS.topDirectoriesReturned,
    listEntries: WORKSPACE_LIMIT_LIMITS.listEntries,
    filesScanned: WORKSPACE_LIMIT_LIMITS.filesScanned,
    walkDepth: WORKSPACE_LIMIT_LIMITS.walkDepth,
    skippedDirCount: WORKSPACE_LIMIT_LIMITS.skippedDirCount,
    extensionChars: WORKSPACE_LIMIT_LIMITS.extensionChars,
    pathChars: WORKSPACE_LIMIT_LIMITS.pathChars,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      WORKSPACE_LIMIT_LIMITS.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow:
      WORKSPACE_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      WORKSPACE_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 エディター・タブ制限まわりの規則を公開用に整える。 */
function asEditorTabLimitRuleInfo(
  rule: EditorTabLimitRuleInfo,
): EditorTabLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_EDITOR_TAB_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_EDITOR_TAB_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 エディター・タブ制限まわりの規則の一覧上限を検証する。 */
function editorTabLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_EDITOR_TAB_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_EDITOR_TAB_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `エディター・タブ制限まわりの規則の上限は1〜${MAX_EDITOR_TAB_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 エディター・タブ制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getEditorTabLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionEditorTabLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorTabLimitInfo",
  );
  const maxResults = editorTabLimitRuleListLimit(
    args.maxResults,
  );
  let category: EditorTabLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = EDITOR_TAB_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as EditorTabLimitCategoryId)
    ) {
      throw new Error(
        "エディター・タブ制限まわりの規則の分類が不正です。");
    }
    category = args.category as EditorTabLimitCategoryId;
  }
  const filtered = EDITOR_TAB_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asEditorTabLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでエディター・タブ制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getEditorTabLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): EditorTabLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorTabLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_EDITOR_TAB_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "エディター・タブ制限まわりの規則のIDが不正です。");
  }
  const rule = editorTabLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asEditorTabLimitRuleInfo(rule);
}

/** 💡 エディター・タブ制限まわりの形式と上限を返す。 */
function getEditorTabLimitFormat(
  entry: RunningExtension,
): ExtensionEditorTabLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorTabLimitInfo",
  );
  return {
    fields: EDITOR_TAB_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: EDITOR_TAB_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_EDITOR_TAB_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_EDITOR_TAB_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 エディター・タブ制限まわりの規則の件数を分類で集計する。 */
function getEditorTabLimitCounts(
  entry: RunningExtension,
): ExtensionEditorTabLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorTabLimitInfo",
  );
  const counts: ExtensionEditorTabLimitCounts = {
    total: EDITOR_TAB_LIMIT_RULES.length,
    byCategory: {
      editor: 0, tabs: 0, position: 0,
      request: 0, scope: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of EDITOR_TAB_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のエディター・タブ操作の可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getEditorTabLimitSelf(
  entry: RunningExtension,
): ExtensionEditorTabLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.editorTabLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const now = Date.now();
  const requestCountInWindow = entry.editorRequestTimes.filter(
    (time) => now - time < EDITOR_REQUEST_WINDOW_MS,
  ).length;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseEditor: entry.info.capabilities.includes("editor"),
    canUseTabs: entry.info.capabilities.includes("tabs"),
    canUseEditorTabLimitInfo:
      entry.info.capabilities.includes(
        "workbench.editorTabLimitInfo",
      ),
    ruleCount: EDITOR_TAB_LIMIT_LIMITS.ruleCount,
    categoryCount: EDITOR_TAB_LIMIT_LIMITS.categoryCount,
    capabilityCatalogCount:
      EDITOR_TAB_LIMIT_LIMITS.capabilityCatalogCount,
    textChars: EDITOR_TAB_LIMIT_LIMITS.textChars,
    maxPosition: EDITOR_TAB_LIMIT_LIMITS.maxPosition,
    pendingRequestsPerExtension:
      EDITOR_TAB_LIMIT_LIMITS.pendingRequestsPerExtension,
    requestsPerWindow:
      EDITOR_TAB_LIMIT_LIMITS.requestsPerWindow,
    requestWindowMs: EDITOR_TAB_LIMIT_LIMITS.requestWindowMs,
    requestTimeoutMs:
      EDITOR_TAB_LIMIT_LIMITS.requestTimeoutMs,
    tabsReturned: EDITOR_TAB_LIMIT_LIMITS.tabsReturned,
    pathChars: EDITOR_TAB_LIMIT_LIMITS.pathChars,
    languageIdChars: EDITOR_TAB_LIMIT_LIMITS.languageIdChars,
    maxGroupIndex: EDITOR_TAB_LIMIT_LIMITS.maxGroupIndex,
    pendingRequestCount: entry.pendingEditorRequests.size,
    pendingRequestRemaining: remaining(
      EDITOR_TAB_LIMIT_LIMITS.pendingRequestsPerExtension,
      entry.pendingEditorRequests.size,
    ),
    requestCountInWindow,
    requestRemainingInWindow: remaining(
      EDITOR_TAB_LIMIT_LIMITS.requestsPerWindow,
      requestCountInWindow,
    ),
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      EDITOR_TAB_LIMIT_LIMITS.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow:
      EDITOR_TAB_LIMIT_LIMITS.operationsPerWindow,
    operationWindowMs:
      EDITOR_TAB_LIMIT_LIMITS.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 実行構成制限まわりの規則を公開用に整える。 */
function asRunConfigurationLimitRuleInfo(
  rule: RunConfigurationLimitRuleInfo,
): RunConfigurationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_RUN_CONFIGURATION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_RUN_CONFIGURATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 実行構成制限まわりの規則の一覧上限を検証する。 */
function runConfigurationLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_RUN_CONFIGURATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_RUN_CONFIGURATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `実行構成制限まわりの規則の上限は1〜${MAX_RUN_CONFIGURATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 実行構成制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getRunConfigurationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionRunConfigurationLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.runConfigurationLimitInfo",
  );
  const maxResults = runConfigurationLimitRuleListLimit(
    args.maxResults,
  );
  let category: RunConfigurationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = RUN_CONFIGURATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as RunConfigurationLimitCategoryId)
    ) {
      throw new Error(
        "実行構成制限まわりの規則の分類が不正です。");
    }
    category = args.category as RunConfigurationLimitCategoryId;
  }
  const filtered = RUN_CONFIGURATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asRunConfigurationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで実行構成制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getRunConfigurationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): RunConfigurationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.runConfigurationLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_RUN_CONFIGURATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "実行構成制限まわりの規則のIDが不正です。");
  }
  const rule = runConfigurationLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asRunConfigurationLimitRuleInfo(rule);
}

/** 💡 実行構成制限まわりの形式と上限を返す。 */
function getRunConfigurationLimitFormat(
  entry: RunningExtension,
): ExtensionRunConfigurationLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.runConfigurationLimitInfo",
  );
  return {
    fields: RUN_CONFIGURATION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: RUN_CONFIGURATION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_RUN_CONFIGURATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_RUN_CONFIGURATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 実行構成制限まわりの規則の件数を分類で集計する。 */
function getRunConfigurationLimitCounts(
  entry: RunningExtension,
): ExtensionRunConfigurationLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.runConfigurationLimitInfo",
  );
  const counts: ExtensionRunConfigurationLimitCounts = {
    total: RUN_CONFIGURATION_LIMIT_RULES.length,
    byCategory: {
      task: 0, debug: 0, file: 0,
      request: 0, scope: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of RUN_CONFIGURATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の実行構成の参照可否と件数・上限を返す。
 * 💡 パス・コマンド・引数の値・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getRunConfigurationLimitSelf(
  entry: RunningExtension,
): ExtensionRunConfigurationLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.runConfigurationLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = RUN_CONFIGURATION_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseTaskDefinitions: entry.info.capabilities.includes(
      "workbench.taskDefinitions",
    ),
    canUseDebugConfigurations: entry.info.capabilities.includes(
      "workbench.debugConfigurations",
    ),
    canUseRunConfigurationLimitInfo:
      entry.info.capabilities.includes(
        "workbench.runConfigurationLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    returned: L.returned,
    taskTypes: L.taskTypes,
    debugTypes: L.debugTypes,
    taskProvidersPerExtension: L.taskProvidersPerExtension,
    debugProvidersPerExtension: L.debugProvidersPerExtension,
    providedTasksPerProvider: L.providedTasksPerProvider,
    providedTasksTotal: L.providedTasksTotal,
    providedConfigurationsPerProvider:
      L.providedConfigurationsPerProvider,
    providedConfigurationsTotal: L.providedConfigurationsTotal,
    taskLabelChars: L.taskLabelChars,
    workspaceTaskLabelChars: L.workspaceTaskLabelChars,
    debugNameChars: L.debugNameChars,
    detailChars: L.detailChars,
    scriptChars: L.scriptChars,
    programPathChars: L.programPathChars,
    providedArgs: L.providedArgs,
    providedArgChars: L.providedArgChars,
    workspaceTasks: L.workspaceTasks,
    workspaceArgs: L.workspaceArgs,
    workspaceArgChars: L.workspaceArgChars,
    workspaceAdapters: L.workspaceAdapters,
    adapterIdChars: L.adapterIdChars,
    adapterArgs: L.adapterArgs,
    adapterArgChars: L.adapterArgChars,
    adapterExtensions: L.adapterExtensions,
    launchKeys: L.launchKeys,
    launchJsonChars: L.launchJsonChars,
    taskProviderCount: entry.taskProviders.size,
    taskProviderRemaining: remaining(
      L.taskProvidersPerExtension,
      entry.taskProviders.size,
    ),
    providedTaskCount: entry.providedTasks.size,
    debugProviderCount: entry.debugConfigurationProviders.size,
    debugProviderRemaining: remaining(
      L.debugProvidersPerExtension,
      entry.debugConfigurationProviders.size,
    ),
    providedConfigurationCount:
      entry.providedDebugConfigurations.size,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 言語サーバー制限まわりの規則を公開用に整える。 */
function asLanguageServerLimitRuleInfo(
  rule: LanguageServerLimitRuleInfo,
): LanguageServerLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_LANGUAGE_SERVER_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_LANGUAGE_SERVER_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 言語サーバー制限まわりの規則の一覧上限を検証する。 */
function languageServerLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_LANGUAGE_SERVER_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_LANGUAGE_SERVER_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `言語サーバー制限まわりの規則の上限は1〜${MAX_LANGUAGE_SERVER_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 言語サーバー制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getLanguageServerLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionLanguageServerLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageServerLimitInfo",
  );
  const maxResults = languageServerLimitRuleListLimit(
    args.maxResults,
  );
  let category: LanguageServerLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = LANGUAGE_SERVER_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as LanguageServerLimitCategoryId)
    ) {
      throw new Error(
        "言語サーバー制限まわりの規則の分類が不正です。");
    }
    category = args.category as LanguageServerLimitCategoryId;
  }
  const filtered = LANGUAGE_SERVER_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asLanguageServerLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで言語サーバー制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getLanguageServerLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageServerLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageServerLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_LANGUAGE_SERVER_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "言語サーバー制限まわりの規則のIDが不正です。");
  }
  const rule = languageServerLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asLanguageServerLimitRuleInfo(rule);
}

/** 💡 言語サーバー制限まわりの形式と上限を返す。 */
function getLanguageServerLimitFormat(
  entry: RunningExtension,
): ExtensionLanguageServerLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageServerLimitInfo",
  );
  return {
    fields: LANGUAGE_SERVER_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: LANGUAGE_SERVER_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_LANGUAGE_SERVER_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_LANGUAGE_SERVER_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 言語サーバー制限まわりの規則の件数を分類で集計する。 */
function getLanguageServerLimitCounts(
  entry: RunningExtension,
): ExtensionLanguageServerLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageServerLimitInfo",
  );
  const counts: ExtensionLanguageServerLimitCounts = {
    total: LANGUAGE_SERVER_LIMIT_RULES.length,
    byCategory: {
      server: 0, document: 0, completion: 0,
      diagnostics: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of LANGUAGE_SERVER_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の言語サーバーの参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getLanguageServerLimitSelf(
  entry: RunningExtension,
): ExtensionLanguageServerLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageServerLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = LANGUAGE_SERVER_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseLanguageFeatureLimitInfo: entry.info.capabilities.includes(
      "workbench.languageFeatureLimitInfo",
    ),
    canUseLanguageLimitInfo: entry.info.capabilities.includes(
      "workbench.languageLimitInfo",
    ),
    canUseLanguageServerLimitInfo:
      entry.info.capabilities.includes(
        "workbench.languageServerLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    serversPerWorkspace: L.serversPerWorkspace,
    serverSearchDepth: L.serverSearchDepth,
    bufferBytes: L.bufferBytes,
    requestTimeoutMs: L.requestTimeoutMs,
    shutdownTimeoutMs: L.shutdownTimeoutMs,
    completionItems: L.completionItems,
    requestMethods: L.requestMethods,
    diagnosticSeverities: L.diagnosticSeverities,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 ファイル監視制限まわりの規則を公開用に整える。 */
function asFileWatcherLimitRuleInfo(
  rule: FileWatcherLimitRuleInfo,
): FileWatcherLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_FILE_WATCHER_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_FILE_WATCHER_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ファイル監視制限まわりの規則の一覧上限を検証する。 */
function fileWatcherLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_FILE_WATCHER_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_FILE_WATCHER_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ファイル監視制限まわりの規則の上限は1〜${MAX_FILE_WATCHER_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ファイル監視制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getFileWatcherLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionFileWatcherLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileWatcherLimitInfo",
  );
  const maxResults = fileWatcherLimitRuleListLimit(
    args.maxResults,
  );
  let category: FileWatcherLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = FILE_WATCHER_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as FileWatcherLimitCategoryId)
    ) {
      throw new Error(
        "ファイル監視制限まわりの規則の分類が不正です。");
    }
    category = args.category as FileWatcherLimitCategoryId;
  }
  const filtered = FILE_WATCHER_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asFileWatcherLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでファイル監視制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getFileWatcherLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): FileWatcherLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileWatcherLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_FILE_WATCHER_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "ファイル監視制限まわりの規則のIDが不正です。");
  }
  const rule = fileWatcherLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asFileWatcherLimitRuleInfo(rule);
}

/** 💡 ファイル監視制限まわりの形式と上限を返す。 */
function getFileWatcherLimitFormat(
  entry: RunningExtension,
): ExtensionFileWatcherLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileWatcherLimitInfo",
  );
  return {
    fields: FILE_WATCHER_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: FILE_WATCHER_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_FILE_WATCHER_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_FILE_WATCHER_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ファイル監視制限まわりの規則の件数を分類で集計する。 */
function getFileWatcherLimitCounts(
  entry: RunningExtension,
): ExtensionFileWatcherLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileWatcherLimitInfo",
  );
  const counts: ExtensionFileWatcherLimitCounts = {
    total: FILE_WATCHER_LIMIT_RULES.length,
    byCategory: {
      watcher: 0, pattern: 0, event: 0,
      workspace: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of FILE_WATCHER_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のファイル監視の参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getFileWatcherLimitSelf(
  entry: RunningExtension,
): ExtensionFileWatcherLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileWatcherLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = FILE_WATCHER_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseWorkspaceWatch: entry.info.capabilities.includes(
      "workspace.watch",
    ),
    canUseFileOperationLimitInfo: entry.info.capabilities.includes(
      "workbench.fileOperationLimitInfo",
    ),
    canUseSearchLimitInfo: entry.info.capabilities.includes(
      "workbench.searchLimitInfo",
    ),
    canUseFileWatcherLimitInfo:
      entry.info.capabilities.includes(
        "workbench.fileWatcherLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    watcherCount: entry.fileWatchers.size,
    watcherRemaining: remaining(
      L.watchersPerExtension,
      entry.fileWatchers.size,
    ),
    watchersPerExtension: L.watchersPerExtension,
    eventKinds: L.eventKinds,
    ignoreFlags: L.ignoreFlags,
    globPatternChars: L.globPatternChars,
    watcherEventsPerWindow: L.watcherEventsPerWindow,
    watcherWindowMs: L.watcherWindowMs,
    watchDepth: L.watchDepth,
    watchedDirs: L.watchedDirs,
    debounceMs: L.debounceMs,
    skippedDirs: L.skippedDirs,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 プロセス実行制限まわりの規則を公開用に整える。 */
function asProcessExecutionLimitRuleInfo(
  rule: ProcessExecutionLimitRuleInfo,
): ProcessExecutionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_PROCESS_EXECUTION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_PROCESS_EXECUTION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 プロセス実行制限まわりの規則の一覧上限を検証する。 */
function processExecutionLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_PROCESS_EXECUTION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_PROCESS_EXECUTION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `プロセス実行制限まわりの規則の上限は1〜${MAX_PROCESS_EXECUTION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 プロセス実行制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getProcessExecutionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionProcessExecutionLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.processExecutionLimitInfo",
  );
  const maxResults = processExecutionLimitRuleListLimit(
    args.maxResults,
  );
  let category: ProcessExecutionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = PROCESS_EXECUTION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as ProcessExecutionLimitCategoryId)
    ) {
      throw new Error(
        "プロセス実行制限まわりの規則の分類が不正です。");
    }
    category = args.category as ProcessExecutionLimitCategoryId;
  }
  const filtered = PROCESS_EXECUTION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asProcessExecutionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでプロセス実行制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getProcessExecutionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ProcessExecutionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.processExecutionLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_PROCESS_EXECUTION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "プロセス実行制限まわりの規則のIDが不正です。");
  }
  const rule = processExecutionLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asProcessExecutionLimitRuleInfo(rule);
}

/** 💡 プロセス実行制限まわりの形式と上限を返す。 */
function getProcessExecutionLimitFormat(
  entry: RunningExtension,
): ExtensionProcessExecutionLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.processExecutionLimitInfo",
  );
  return {
    fields: PROCESS_EXECUTION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: PROCESS_EXECUTION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_PROCESS_EXECUTION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_PROCESS_EXECUTION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 プロセス実行制限まわりの規則の件数を分類で集計する。 */
function getProcessExecutionLimitCounts(
  entry: RunningExtension,
): ExtensionProcessExecutionLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.processExecutionLimitInfo",
  );
  const counts: ExtensionProcessExecutionLimitCounts = {
    total: PROCESS_EXECUTION_LIMIT_RULES.length,
    byCategory: {
      command: 0, argument: 0, timeout: 0,
      output: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of PROCESS_EXECUTION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のプロセス実行の参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getProcessExecutionLimitSelf(
  entry: RunningExtension,
): ExtensionProcessExecutionLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.processExecutionLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = PROCESS_EXECUTION_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseTasks: entry.info.capabilities.includes("tasks"),
    canUseTaskExecutionLimitInfo: entry.info.capabilities.includes(
      "workbench.taskExecutionLimitInfo",
    ),
    canUseDebugExecutionLimitInfo: entry.info.capabilities.includes(
      "workbench.debugExecutionLimitInfo",
    ),
    canUseProcessExecutionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.processExecutionLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    maxArgs: L.maxArgs,
    maxArgChars: L.maxArgChars,
    defaultTimeoutMs: L.defaultTimeoutMs,
    maxTimeoutMs: L.maxTimeoutMs,
    killGraceMs: L.killGraceMs,
    defaultOutputBytes: L.defaultOutputBytes,
    maxOutputBytes: L.maxOutputBytes,
    outputStreams: L.outputStreams,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 イベント購読制限まわりの規則を公開用に整える。 */
function asEventSubscriptionLimitRuleInfo(
  rule: EventSubscriptionLimitRuleInfo,
): EventSubscriptionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 イベント購読制限まわりの規則の一覧上限を検証する。 */
function eventSubscriptionLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_EVENT_SUBSCRIPTION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_EVENT_SUBSCRIPTION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `イベント購読制限まわりの規則の上限は1〜${MAX_EVENT_SUBSCRIPTION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 イベント購読制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getEventSubscriptionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionEventSubscriptionLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.eventSubscriptionLimitInfo",
  );
  const maxResults = eventSubscriptionLimitRuleListLimit(
    args.maxResults,
  );
  let category: EventSubscriptionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = EVENT_SUBSCRIPTION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as EventSubscriptionLimitCategoryId)
    ) {
      throw new Error(
        "イベント購読制限まわりの規則の分類が不正です。");
    }
    category = args.category as EventSubscriptionLimitCategoryId;
  }
  const filtered = EVENT_SUBSCRIPTION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asEventSubscriptionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでイベント購読制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getEventSubscriptionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): EventSubscriptionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.eventSubscriptionLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "イベント購読制限まわりの規則のIDが不正です。");
  }
  const rule = eventSubscriptionLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asEventSubscriptionLimitRuleInfo(rule);
}

/** 💡 イベント購読制限まわりの形式と上限を返す。 */
function getEventSubscriptionLimitFormat(
  entry: RunningExtension,
): ExtensionEventSubscriptionLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.eventSubscriptionLimitInfo",
  );
  return {
    fields: EVENT_SUBSCRIPTION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: EVENT_SUBSCRIPTION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_EVENT_SUBSCRIPTION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 イベント購読制限まわりの規則の件数を分類で集計する。 */
function getEventSubscriptionLimitCounts(
  entry: RunningExtension,
): ExtensionEventSubscriptionLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.eventSubscriptionLimitInfo",
  );
  const counts: ExtensionEventSubscriptionLimitCounts = {
    total: EVENT_SUBSCRIPTION_LIMIT_RULES.length,
    byCategory: {
      subscription: 0, handler: 0, delivery: 0,
      payload: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of EVENT_SUBSCRIPTION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のIPCリクエストの参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getEventSubscriptionLimitSelf(
  entry: RunningExtension,
): ExtensionEventSubscriptionLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.eventSubscriptionLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = EVENT_SUBSCRIPTION_LIMIT_LIMITS;
  const subscriptionCount = [...entry.eventSubscriptions.values()]
    .reduce((total, count) => total + count, 0);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseWorkspaceEvents: entry.info.capabilities.includes(
      "workspace.events",
    ),
    canUseFileWatcherLimitInfo: entry.info.capabilities.includes(
      "workbench.fileWatcherLimitInfo",
    ),
    canUseProcessExecutionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.processExecutionLimitInfo",
      ),
    canUseEventSubscriptionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.eventSubscriptionLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    eventTypes: L.eventTypes,
    subscriptionsPerType: L.subscriptionsPerType,
    maxSubscriptions: L.maxSubscriptions,
    subscribedTypeCount: entry.eventSubscriptions.size,
    subscriptionCount,
    remainingSubscriptions: remaining(
      L.maxSubscriptions,
      subscriptionCount,
    ),
    payloadFields: L.payloadFields,
    pathChars: L.pathChars,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 IPCリクエスト制限まわりの規則を公開用に整える。 */
function asIpcRequestLimitRuleInfo(
  rule: IpcRequestLimitRuleInfo,
): IpcRequestLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_IPC_REQUEST_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_IPC_REQUEST_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 IPCリクエスト制限まわりの規則の一覧上限を検証する。 */
function ipcRequestLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_IPC_REQUEST_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_IPC_REQUEST_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `IPCリクエスト制限まわりの規則の上限は1〜${MAX_IPC_REQUEST_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 IPCリクエスト制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getIpcRequestLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionIpcRequestLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.ipcRequestLimitInfo",
  );
  const maxResults = ipcRequestLimitRuleListLimit(
    args.maxResults,
  );
  let category: IpcRequestLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = IPC_REQUEST_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as IpcRequestLimitCategoryId)
    ) {
      throw new Error(
        "IPCリクエスト制限まわりの規則の分類が不正です。");
    }
    category = args.category as IpcRequestLimitCategoryId;
  }
  const filtered = IPC_REQUEST_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asIpcRequestLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでIPCリクエスト制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getIpcRequestLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): IpcRequestLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.ipcRequestLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_IPC_REQUEST_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "IPCリクエスト制限まわりの規則のIDが不正です。");
  }
  const rule = ipcRequestLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asIpcRequestLimitRuleInfo(rule);
}

/** 💡 IPCリクエスト制限まわりの形式と上限を返す。 */
function getIpcRequestLimitFormat(
  entry: RunningExtension,
): ExtensionIpcRequestLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.ipcRequestLimitInfo",
  );
  return {
    fields: IPC_REQUEST_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: IPC_REQUEST_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_IPC_REQUEST_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_IPC_REQUEST_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 IPCリクエスト制限まわりの規則の件数を分類で集計する。 */
function getIpcRequestLimitCounts(
  entry: RunningExtension,
): ExtensionIpcRequestLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.ipcRequestLimitInfo",
  );
  const counts: ExtensionIpcRequestLimitCounts = {
    total: IPC_REQUEST_LIMIT_RULES.length,
    byCategory: {
      mutation: 0, history: 0, debug: 0,
      document: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of IPC_REQUEST_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のIPCリクエストの参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getIpcRequestLimitSelf(
  entry: RunningExtension,
): ExtensionIpcRequestLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.ipcRequestLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = IPC_REQUEST_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseProcessExecutionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.processExecutionLimitInfo",
      ),
    canUseEventSubscriptionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.eventSubscriptionLimitInfo",
      ),
    canUseIpcRequestLimitInfo:
      entry.info.capabilities.includes(
        "workbench.ipcRequestLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    mutationPaths: L.mutationPaths,
    mutationOperations: L.mutationOperations,
    logLimit: L.logLimit,
    commitMessageChars: L.commitMessageChars,
    breakpoints: L.breakpoints,
    maxLine: L.maxLine,
    maxColumn: L.maxColumn,
    documentChars: L.documentChars,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 型チェック実行制限まわりの規則を公開用に整える。 */
function asTypecheckExecutionLimitRuleInfo(
  rule: TypecheckExecutionLimitRuleInfo,
): TypecheckExecutionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_TYPECHECK_EXECUTION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_TYPECHECK_EXECUTION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 型チェック実行制限まわりの規則の一覧上限を検証する。 */
function typecheckExecutionLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_TYPECHECK_EXECUTION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TYPECHECK_EXECUTION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `型チェック実行制限まわりの規則の上限は1〜${MAX_TYPECHECK_EXECUTION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 型チェック実行制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getTypecheckExecutionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTypecheckExecutionLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.typecheckExecutionLimitInfo",
  );
  const maxResults = typecheckExecutionLimitRuleListLimit(
    args.maxResults,
  );
  let category: TypecheckExecutionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TYPECHECK_EXECUTION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as TypecheckExecutionLimitCategoryId)
    ) {
      throw new Error(
        "型チェック実行制限まわりの規則の分類が不正です。");
    }
    category = args.category as TypecheckExecutionLimitCategoryId;
  }
  const filtered = TYPECHECK_EXECUTION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTypecheckExecutionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで型チェック実行制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getTypecheckExecutionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TypecheckExecutionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.typecheckExecutionLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TYPECHECK_EXECUTION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "型チェック実行制限まわりの規則のIDが不正です。");
  }
  const rule = typecheckExecutionLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asTypecheckExecutionLimitRuleInfo(rule);
}

/** 💡 型チェック実行制限まわりの形式と上限を返す。 */
function getTypecheckExecutionLimitFormat(
  entry: RunningExtension,
): ExtensionTypecheckExecutionLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.typecheckExecutionLimitInfo",
  );
  return {
    fields: TYPECHECK_EXECUTION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: TYPECHECK_EXECUTION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_TYPECHECK_EXECUTION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_TYPECHECK_EXECUTION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 型チェック実行制限まわりの規則の件数を分類で集計する。 */
function getTypecheckExecutionLimitCounts(
  entry: RunningExtension,
): ExtensionTypecheckExecutionLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.typecheckExecutionLimitInfo",
  );
  const counts: ExtensionTypecheckExecutionLimitCounts = {
    total: TYPECHECK_EXECUTION_LIMIT_RULES.length,
    byCategory: {
      availability: 0, execution: 0, output: 0,
      parsing: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TYPECHECK_EXECUTION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の型チェック実行の参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getTypecheckExecutionLimitSelf(
  entry: RunningExtension,
): ExtensionTypecheckExecutionLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.typecheckExecutionLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = TYPECHECK_EXECUTION_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseEventSubscriptionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.eventSubscriptionLimitInfo",
      ),
    canUseIpcRequestLimitInfo:
      entry.info.capabilities.includes(
        "workbench.ipcRequestLimitInfo",
      ),
    canUseTypecheckExecutionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.typecheckExecutionLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    requiredFiles: L.requiredFiles,
    commandArguments: L.commandArguments,
    timeoutMs: L.timeoutMs,
    maxOutputBytes: L.maxOutputBytes,
    outputStreams: L.outputStreams,
    diagnosticsReturned: L.diagnosticsReturned,
    parsePatterns: L.parsePatterns,
    severities: L.severities,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 Git操作実行制限まわりの規則を公開用に整える。 */
function asGitOperationLimitRuleInfo(
  rule: GitOperationLimitRuleInfo,
): GitOperationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_GIT_OPERATION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_GIT_OPERATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 Git操作実行制限まわりの規則の一覧上限を検証する。 */
function gitOperationLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_GIT_OPERATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_GIT_OPERATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `Git操作実行制限まわりの規則の上限は1〜${MAX_GIT_OPERATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 Git操作実行制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getGitOperationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionGitOperationLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitOperationLimitInfo",
  );
  const maxResults = gitOperationLimitRuleListLimit(
    args.maxResults,
  );
  let category: GitOperationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = GIT_OPERATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as GitOperationLimitCategoryId)
    ) {
      throw new Error(
        "Git操作実行制限まわりの規則の分類が不正です。");
    }
    category = args.category as GitOperationLimitCategoryId;
  }
  const filtered = GIT_OPERATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asGitOperationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでGit操作実行制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getGitOperationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): GitOperationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitOperationLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_GIT_OPERATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "Git操作実行制限まわりの規則のIDが不正です。");
  }
  const rule = gitOperationLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asGitOperationLimitRuleInfo(rule);
}

/** 💡 Git操作実行制限まわりの形式と上限を返す。 */
function getGitOperationLimitFormat(
  entry: RunningExtension,
): ExtensionGitOperationLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitOperationLimitInfo",
  );
  return {
    fields: GIT_OPERATION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: GIT_OPERATION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_GIT_OPERATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_GIT_OPERATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 Git操作実行制限まわりの規則の件数を分類で集計する。 */
function getGitOperationLimitCounts(
  entry: RunningExtension,
): ExtensionGitOperationLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitOperationLimitInfo",
  );
  const counts: ExtensionGitOperationLimitCounts = {
    total: GIT_OPERATION_LIMIT_RULES.length,
    byCategory: {
      reading: 0, mutation: 0, commit: 0,
      sync: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of GIT_OPERATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のGit操作実行の参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getGitOperationLimitSelf(
  entry: RunningExtension,
): ExtensionGitOperationLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.gitOperationLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = GIT_OPERATION_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseGitLimitInfo:
      entry.info.capabilities.includes(
        "workbench.gitLimitInfo",
      ),
    canUseTypecheckExecutionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.typecheckExecutionLimitInfo",
      ),
    canUseGitOperationLimitInfo:
      entry.info.capabilities.includes(
        "workbench.gitOperationLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    baseArguments: L.baseArguments,
    statusEntries: L.statusEntries,
    statusEntryKinds: L.statusEntryKinds,
    logDefault: L.logDefault,
    logMax: L.logMax,
    logFields: L.logFields,
    mutationPaths: L.mutationPaths,
    mutationOperations: L.mutationOperations,
    commitMessageChars: L.commitMessageChars,
    syncTimeoutMs: L.syncTimeoutMs,
    syncOperations: L.syncOperations,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 デバッグアダプタ検出制限まわりの規則を公開用に整える。 */
function asDebugAdapterDetectionLimitRuleInfo(
  rule: DebugAdapterDetectionLimitRuleInfo,
): DebugAdapterDetectionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 デバッグアダプタ検出制限まわりの規則の一覧上限を検証する。 */
function debugAdapterDetectionLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `デバッグアダプタ検出制限まわりの規則の上限は1〜${MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 デバッグアダプタ検出制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getDebugAdapterDetectionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDebugAdapterDetectionLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugAdapterDetectionLimitInfo",
  );
  const maxResults = debugAdapterDetectionLimitRuleListLimit(
    args.maxResults,
  );
  let category: DebugAdapterDetectionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = DEBUG_ADAPTER_DETECTION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as DebugAdapterDetectionLimitCategoryId)
    ) {
      throw new Error(
        "デバッグアダプタ検出制限まわりの規則の分類が不正です。");
    }
    category = args.category as DebugAdapterDetectionLimitCategoryId;
  }
  const filtered = DEBUG_ADAPTER_DETECTION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asDebugAdapterDetectionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでデバッグアダプタ検出制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getDebugAdapterDetectionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): DebugAdapterDetectionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugAdapterDetectionLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "デバッグアダプタ検出制限まわりの規則のIDが不正です。");
  }
  const rule = debugAdapterDetectionLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asDebugAdapterDetectionLimitRuleInfo(rule);
}

/** 💡 デバッグアダプタ検出制限まわりの形式と上限を返す。 */
function getDebugAdapterDetectionLimitFormat(
  entry: RunningExtension,
): ExtensionDebugAdapterDetectionLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugAdapterDetectionLimitInfo",
  );
  return {
    fields: DEBUG_ADAPTER_DETECTION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: DEBUG_ADAPTER_DETECTION_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 デバッグアダプタ検出制限まわりの規則の件数を分類で集計する。 */
function getDebugAdapterDetectionLimitCounts(
  entry: RunningExtension,
): ExtensionDebugAdapterDetectionLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugAdapterDetectionLimitInfo",
  );
  const counts: ExtensionDebugAdapterDetectionLimitCounts = {
    total: DEBUG_ADAPTER_DETECTION_LIMIT_RULES.length,
    byCategory: {
      catalog: 0, detection: 0, matching: 0,
      launch: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of DEBUG_ADAPTER_DETECTION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のGit操作実行の参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getDebugAdapterDetectionLimitSelf(
  entry: RunningExtension,
): ExtensionDebugAdapterDetectionLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugAdapterDetectionLimitInfo",
  );
  const remaining = (limit: number, count: number): number =>
    Math.max(0, limit - count);
  const L = DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseDebugExecutionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.debugExecutionLimitInfo",
      ),
    canUseRunConfigurationLimitInfo:
      entry.info.capabilities.includes(
        "workbench.runConfigurationLimitInfo",
      ),
    canUseDebugAdapterDetectionLimitInfo:
      entry.info.capabilities.includes(
        "workbench.debugAdapterDetectionLimitInfo",
      ),
    ruleCount: L.ruleCount,
    categoryCount: L.categoryCount,
    capabilityCatalogCount: L.capabilityCatalogCount,
    catalogEntries: L.catalogEntries,
    autoAdapters: L.autoAdapters,
    manualAdapters: L.manualAdapters,
    adapterModes: L.adapterModes,
    extensionsPerAdapter: L.extensionsPerAdapter,
    totalExtensions: L.totalExtensions,
    candidatesPerAdapter: L.candidatesPerAdapter,
    candidateArgs: L.candidateArgs,
    launchKeys: L.launchKeys,
    detectionCacheMs: L.detectionCacheMs,
    defaultPathExtEntries: L.defaultPathExtEntries,
    operationCountInWindow: entry.workbenchOperationTimes.length,
    operationRemainingInWindow: remaining(
      L.operationsPerWindow,
      entry.workbenchOperationTimes.length,
    ),
    operationsPerWindow: L.operationsPerWindow,
    operationWindowMs: L.operationWindowMs,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 権限制限まわりの規則を公開用に整える。 */
function asPermissionLimitRuleInfo(
  rule: PermissionLimitRuleInfo,
): PermissionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_PERMISSION_LIMIT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_PERMISSION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 権限制限まわりの規則の一覧上限を検証する。 */
function permissionLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_PERMISSION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_PERMISSION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `権限制限まわりの規則の上限は1〜${MAX_PERMISSION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 権限制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで権限の付与・剥奪はできない。
 */
function getPermissionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionPermissionLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.permissionLimitInfo");
  const maxResults = permissionLimitRuleListLimit(args.maxResults);
  let category: PermissionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = PERMISSION_LIMIT_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as PermissionLimitCategoryId)
    ) {
      throw new Error("権限制限まわりの規則の分類が不正です。");
    }
    category = args.category as PermissionLimitCategoryId;
  }
  const filtered = PERMISSION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asPermissionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで権限制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getPermissionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): PermissionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.permissionLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_PERMISSION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("権限制限まわりの規則のIDが不正です。");
  }
  const rule = permissionLimitRuleForId(id.trim());
  return rule === null ? null : asPermissionLimitRuleInfo(rule);
}

/** 💡 権限制限まわりの形式と上限を返す。 */
function getPermissionLimitFormat(
  entry: RunningExtension,
): ExtensionPermissionLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.permissionLimitInfo");
  return {
    fields: PERMISSION_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: PERMISSION_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_PERMISSION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_PERMISSION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 権限制限まわりの規則の件数を分類で集計する。 */
function getPermissionLimitCounts(
  entry: RunningExtension,
): ExtensionPermissionLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.permissionLimitInfo");
  const counts: ExtensionPermissionLimitCounts = {
    total: PERMISSION_LIMIT_RULES.length,
    byCategory: {
      catalog: 0, declaration: 0, gate: 0, request: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of PERMISSION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の権限の宣言件数を返す。他の拡張の状態は返さない。参照のみで権限の付与・剥奪はできない。
 */
function getPermissionLimitSelf(
  entry: RunningExtension,
): ExtensionPermissionLimitSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.permissionLimitInfo");
  const workbenchDeclaredCount = entry.info.capabilities.filter(
    (capability) => capability.startsWith("workbench."),
  ).length;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUsePermissionInfo:
      entry.info.capabilities.includes("workbench.permissionInfo"),
    canUsePermissionLimitInfo:
      entry.info.capabilities.includes("workbench.permissionLimitInfo"),
    catalogCount: PERMISSION_LIMIT_LIMITS.catalogCount,
    categoryCount: PERMISSION_LIMIT_LIMITS.categoryCount,
    namespaceCount: PERMISSION_LIMIT_LIMITS.namespaceCount,
    workbenchDeclaredCount,
    otherDeclaredCount:
      entry.info.capabilities.length - workbenchDeclaredCount,
    capabilityCount: entry.info.capabilities.length,
  };
}


/** 💡 宣言制限まわりの規則を公開用に整える。 */
function asManifestLimitRuleInfo(
  rule: ManifestLimitRuleInfo,
): ManifestLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_MANIFEST_LIMIT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_MANIFEST_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 宣言制限まわりの規則の一覧上限を検証する。 */
function manifestLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_MANIFEST_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_MANIFEST_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `宣言制限まわりの規則の上限は1〜${MAX_MANIFEST_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 宣言制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで宣言は変更できない。
 */
function getManifestLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionManifestLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.manifestLimitInfo");
  const maxResults = manifestLimitRuleListLimit(args.maxResults);
  let category: ManifestLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = MANIFEST_LIMIT_CATEGORY_VALUES.map((value) => value.id);
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ManifestLimitCategoryId)
    ) {
      throw new Error("宣言制限まわりの規則の分類が不正です。");
    }
    category = args.category as ManifestLimitCategoryId;
  }
  const filtered = MANIFEST_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asManifestLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで宣言制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getManifestLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ManifestLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.manifestLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_MANIFEST_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("宣言制限まわりの規則のIDが不正です。");
  }
  const rule = manifestLimitRuleForId(id.trim());
  return rule === null ? null : asManifestLimitRuleInfo(rule);
}

/** 💡 宣言制限まわりの形式と上限を返す。 */
function getManifestLimitFormat(
  entry: RunningExtension,
): ExtensionManifestLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.manifestLimitInfo");
  return {
    fields: MANIFEST_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: MANIFEST_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_MANIFEST_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_MANIFEST_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 宣言制限まわりの規則の件数を分類で集計する。 */
function getManifestLimitCounts(
  entry: RunningExtension,
): ExtensionManifestLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.manifestLimitInfo");
  const counts: ExtensionManifestLimitCounts = {
    total: MANIFEST_LIMIT_RULES.length,
    byCategory: {
      scan: 0, identity: 0, entry: 0, declaration: 0, request: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of MANIFEST_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の宣言件数を返す。他の拡張の状態は返さない。参照のみで宣言は変更できない。
 */
function getManifestLimitSelf(
  entry: RunningExtension,
): ExtensionManifestLimitSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.manifestLimitInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseManifestInfo:
      entry.info.capabilities.includes("workbench.manifestInfo"),
    canUseManifestLimitInfo:
      entry.info.capabilities.includes("workbench.manifestLimitInfo"),
    declarationCount: MANIFEST_LIMIT_LIMITS.declarationCount,
    requiredCount: MANIFEST_LIMIT_LIMITS.requiredCount,
    declaredCount: MANIFEST_DECLARATIONS.filter(
      (declaration) => manifestCurrentCount(entry, declaration.id) > 0,
    ).length,
    activationEventCount: entry.info.activationEvents.length,
    commandCount: entry.info.commands.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 互換制限まわりの規則を公開用に整える。 */
function asCompatibilityLimitRuleInfo(
  rule: CompatibilityLimitRuleInfo,
): CompatibilityLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_COMPATIBILITY_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_COMPATIBILITY_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 互換制限まわりの規則の一覧上限を検証する。 */
function compatibilityLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_COMPATIBILITY_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_COMPATIBILITY_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `互換制限まわりの規則の上限は1〜${MAX_COMPATIBILITY_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 互換制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで判定は変更できない。
 */
function getCompatibilityLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionCompatibilityLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityLimitInfo");
  const maxResults = compatibilityLimitRuleListLimit(args.maxResults);
  let category: CompatibilityLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = COMPATIBILITY_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as CompatibilityLimitCategoryId)
    ) {
      throw new Error("互換制限まわりの規則の分類が不正です。");
    }
    category = args.category as CompatibilityLimitCategoryId;
  }
  const filtered = COMPATIBILITY_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asCompatibilityLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで互換制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getCompatibilityLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): CompatibilityLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_COMPATIBILITY_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("互換制限まわりの規則のIDが不正です。");
  }
  const rule = compatibilityLimitRuleForId(id.trim());
  return rule === null ? null : asCompatibilityLimitRuleInfo(rule);
}

/** 💡 互換制限まわりの形式と上限を返す。 */
function getCompatibilityLimitFormat(
  entry: RunningExtension,
): ExtensionCompatibilityLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityLimitInfo");
  return {
    fields: COMPATIBILITY_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: COMPATIBILITY_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_COMPATIBILITY_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_COMPATIBILITY_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 互換制限まわりの規則の件数を分類で集計する。 */
function getCompatibilityLimitCounts(
  entry: RunningExtension,
): ExtensionCompatibilityLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityLimitInfo");
  const counts: ExtensionCompatibilityLimitCounts = {
    total: COMPATIBILITY_LIMIT_RULES.length,
    byCategory: {
      target: 0, range: 0, evaluation: 0, status: 0, request: 0,
      lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of COMPATIBILITY_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の互換要件・理由の件数を返す。他の拡張の状態は
 * 💡 返さない。参照のみで判定は変更できない。
 */
function getCompatibilityLimitSelf(
  entry: RunningExtension,
): ExtensionCompatibilityLimitSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.compatibilityLimitInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseCompatibilityInfo:
      entry.info.capabilities.includes("workbench.compatibilityInfo"),
    canUseCompatibilityLimitInfo: entry.info.capabilities.includes(
      "workbench.compatibilityLimitInfo",
    ),
    ruleCount: COMPATIBILITY_LIMIT_LIMITS.ruleCount,
    categoryCount: COMPATIBILITY_LIMIT_LIMITS.categoryCount,
    targetCount: COMPATIBILITY_LIMIT_LIMITS.targetCount,
    declaredRequirementCount:
      (entry.info.engineRequirement === null ? 0 : 1) +
      (entry.info.apiVersionRequirement === null ? 0 : 1),
    issueCount: entry.info.compatibilityIssues.length,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 起動制限まわりの規則を公開用に整える。 */
function asActivationLimitRuleInfo(
  rule: ActivationLimitRuleInfo,
): ActivationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_ACTIVATION_LIMIT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_ACTIVATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 起動制限まわりの規則の一覧上限を検証する。 */
function activationLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_ACTIVATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_ACTIVATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `起動制限まわりの規則の上限は1〜${MAX_ACTIVATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 起動制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで起動条件は変更できない。
 */
function getActivationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionActivationLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.activationLimitInfo");
  const maxResults = activationLimitRuleListLimit(args.maxResults);
  let category: ActivationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = ACTIVATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ActivationLimitCategoryId)
    ) {
      throw new Error("起動制限まわりの規則の分類が不正です。");
    }
    category = args.category as ActivationLimitCategoryId;
  }
  const filtered = ACTIVATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asActivationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで起動制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getActivationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ActivationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.activationLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_ACTIVATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("起動制限まわりの規則のIDが不正です。");
  }
  const rule = activationLimitRuleForId(id.trim());
  return rule === null ? null : asActivationLimitRuleInfo(rule);
}

/** 💡 起動制限まわりの形式と上限を返す。 */
function getActivationLimitFormat(
  entry: RunningExtension,
): ExtensionActivationLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.activationLimitInfo");
  return {
    fields: ACTIVATION_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: ACTIVATION_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_ACTIVATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_ACTIVATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 起動制限まわりの規則の件数を分類で集計する。 */
function getActivationLimitCounts(
  entry: RunningExtension,
): ExtensionActivationLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.activationLimitInfo");
  const counts: ExtensionActivationLimitCounts = {
    total: ACTIVATION_LIMIT_RULES.length,
    byCategory: {
      trigger: 0, gate: 0, lifecycle: 0, state: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of ACTIVATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の宣言・登録の件数を返す。他の拡張の状態は
 * 💡 返さない。参照のみで起動条件は変更できない。
 */
function getActivationLimitSelf(
  entry: RunningExtension,
): ExtensionActivationLimitSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.activationLimitInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseActivationInfo:
      entry.info.capabilities.includes("workbench.activationInfo"),
    canUseActivationLimitInfo: entry.info.capabilities.includes(
      "workbench.activationLimitInfo",
    ),
    ruleCount: ACTIVATION_LIMIT_LIMITS.ruleCount,
    categoryCount: ACTIVATION_LIMIT_LIMITS.categoryCount,
    compatible: entry.info.compatible,
    activationEventCount: entry.info.activationEvents.length,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 隔離制限まわりの規則を公開用に整える。 */
function asIsolationLimitRuleInfo(
  rule: IsolationLimitRuleInfo,
): IsolationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_ISOLATION_LIMIT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_ISOLATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 隔離制限まわりの規則の一覧上限を検証する。 */
function isolationLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_ISOLATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_ISOLATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `隔離制限まわりの規則の上限は1〜${MAX_ISOLATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 隔離制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで隔離の形は変更できない。
 */
function getIsolationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionIsolationLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.isolationLimitInfo");
  const maxResults = isolationLimitRuleListLimit(args.maxResults);
  let category: IsolationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = ISOLATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as IsolationLimitCategoryId)
    ) {
      throw new Error("隔離制限まわりの規則の分類が不正です。");
    }
    category = args.category as IsolationLimitCategoryId;
  }
  const filtered = ISOLATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asIsolationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで隔離制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getIsolationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): IsolationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.isolationLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_ISOLATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("隔離制限まわりの規則のIDが不正です。");
  }
  const rule = isolationLimitRuleForId(id.trim());
  return rule === null ? null : asIsolationLimitRuleInfo(rule);
}

/** 💡 隔離制限まわりの形式と上限を返す。 */
function getIsolationLimitFormat(
  entry: RunningExtension,
): ExtensionIsolationLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.isolationLimitInfo");
  return {
    fields: ISOLATION_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: ISOLATION_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_ISOLATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_ISOLATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 隔離制限まわりの規則の件数を分類で集計する。 */
function getIsolationLimitCounts(
  entry: RunningExtension,
): ExtensionIsolationLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.isolationLimitInfo");
  const counts: ExtensionIsolationLimitCounts = {
    total: ISOLATION_LIMIT_RULES.length,
    byCategory: {
      process: 0, context: 0, globals: 0, bridge: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of ISOLATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の隔離の形と宣言・登録の件数を返す。他の拡張の
 * 💡 状態は返さない。参照のみで隔離の形は変更できない。
 */
function getIsolationLimitSelf(
  entry: RunningExtension,
): ExtensionIsolationLimitSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.isolationLimitInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseIsolationInfo:
      entry.info.capabilities.includes("workbench.isolationInfo"),
    canUseIsolationLimitInfo: entry.info.capabilities.includes(
      "workbench.isolationLimitInfo",
    ),
    ruleCount: ISOLATION_LIMIT_LIMITS.ruleCount,
    categoryCount: ISOLATION_LIMIT_LIMITS.categoryCount,
    isolationMode: "child-process+vm",
    codeGeneration: "disabled",
    requireScope: "touwa-only",
    processAccess: false,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 起動制限まわりの規則を公開用に整える。 */
function asStartupLimitRuleInfo(
  rule: StartupLimitRuleInfo,
): StartupLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_STARTUP_LIMIT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_STARTUP_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 起動制限まわりの規則の一覧上限を検証する。 */
function startupLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_STARTUP_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_STARTUP_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `起動制限まわりの規則の上限は1〜${MAX_STARTUP_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 起動制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで起動条件や上限は変更できない。
 */
function getStartupLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionStartupLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.startupLimitInfo");
  const maxResults = startupLimitRuleListLimit(args.maxResults);
  let category: StartupLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = STARTUP_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as StartupLimitCategoryId)
    ) {
      throw new Error("起動制限まわりの規則の分類が不正です。");
    }
    category = args.category as StartupLimitCategoryId;
  }
  const filtered = STARTUP_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asStartupLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで起動制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getStartupLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): StartupLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.startupLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_STARTUP_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("起動制限まわりの規則のIDが不正です。");
  }
  const rule = startupLimitRuleForId(id.trim());
  return rule === null ? null : asStartupLimitRuleInfo(rule);
}

/** 💡 起動制限まわりの形式と上限を返す。 */
function getStartupLimitFormat(
  entry: RunningExtension,
): ExtensionStartupLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.startupLimitInfo");
  return {
    fields: STARTUP_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: STARTUP_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_STARTUP_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_STARTUP_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 起動制限まわりの規則の件数を分類で集計する。 */
function getStartupLimitCounts(
  entry: RunningExtension,
): ExtensionStartupLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.startupLimitInfo");
  const counts: ExtensionStartupLimitCounts = {
    total: STARTUP_LIMIT_RULES.length,
    byCategory: {
      discovery: 0, gate: 0, launch: 0, failure: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of STARTUP_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の起動状態と宣言・登録・ログの件数を返す。他の
 * 💡 拡張の状態は返さない。参照のみで起動条件は変更できない。
 */
function getStartupLimitSelf(
  entry: RunningExtension,
): ExtensionStartupLimitSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.startupLimitInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseStartupInfo:
      entry.info.capabilities.includes("workbench.startupInfo"),
    canUseStartupLimitInfo: entry.info.capabilities.includes(
      "workbench.startupLimitInfo",
    ),
    ruleCount: STARTUP_LIMIT_LIMITS.ruleCount,
    categoryCount: STARTUP_LIMIT_LIMITS.categoryCount,
    startBlocker: extensionStartBlocker(entry.info),
    activationTimeoutMs: STARTUP_LIMIT_LIMITS.activationTimeoutMs,
    entryBytes: STARTUP_LIMIT_LIMITS.entryBytes,
    logCount: entry.logs.length,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 応答制限まわりの規則を公開用に整える。 */
function asResponseLimitRuleInfo(
  rule: ResponseLimitRuleInfo,
): ResponseLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_RESPONSE_LIMIT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_RESPONSE_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 応答制限まわりの規則の一覧上限を検証する。 */
function responseLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_RESPONSE_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_RESPONSE_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `応答制限まわりの規則の上限は1〜${MAX_RESPONSE_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 応答制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで応答条件や上限は変更できない。
 */
function getResponseLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionResponseLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.responseLimitInfo");
  const maxResults = responseLimitRuleListLimit(args.maxResults);
  let category: ResponseLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = RESPONSE_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ResponseLimitCategoryId)
    ) {
      throw new Error("応答制限まわりの規則の分類が不正です。");
    }
    category = args.category as ResponseLimitCategoryId;
  }
  const filtered = RESPONSE_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asResponseLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで応答制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getResponseLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ResponseLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.responseLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_RESPONSE_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("応答制限まわりの規則のIDが不正です。");
  }
  const rule = responseLimitRuleForId(id.trim());
  return rule === null ? null : asResponseLimitRuleInfo(rule);
}

/** 💡 応答制限まわりの形式と上限を返す。 */
function getResponseLimitFormat(
  entry: RunningExtension,
): ExtensionResponseLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.responseLimitInfo");
  return {
    fields: RESPONSE_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: RESPONSE_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_RESPONSE_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_RESPONSE_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 応答制限まわりの規則の件数を分類で集計する。 */
function getResponseLimitCounts(
  entry: RunningExtension,
): ExtensionResponseLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.responseLimitInfo");
  const counts: ExtensionResponseLimitCounts = {
    total: RESPONSE_LIMIT_RULES.length,
    byCategory: {
      timeout: 0, pending: 0, rate: 0, cancellation: 0,
      request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of RESPONSE_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の応答待ち状態と宣言・登録の件数を返す。他の
 * 💡 拡張の状態は返さない。参照のみで応答条件は変更できない。
 */
function getResponseLimitSelf(
  entry: RunningExtension,
): ExtensionResponseLimitSelfInfo {
  requireWorkbenchInfoOperation(entry, "workbench.responseLimitInfo");
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseResponseInfo:
      entry.info.capabilities.includes("workbench.responseInfo"),
    canUseResponseLimitInfo: entry.info.capabilities.includes(
      "workbench.responseLimitInfo",
    ),
    ruleCount: RESPONSE_LIMIT_LIMITS.ruleCount,
    categoryCount: RESPONSE_LIMIT_LIMITS.categoryCount,
    invokeTimeoutMs: RESPONSE_LIMIT_LIMITS.invokeTimeoutMs,
    pendingInvokeCount: entry.pendingInvokes.size,
    pendingEditorRequestCount: entry.pendingEditorRequests.size,
    pendingNotificationCount: entry.pendingNotifications.size,
    pendingModalCount:
      (entry.pendingQuickPick === null ? 0 : 1) +
      (entry.pendingInputBox === null ? 0 : 1),
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 保存制限まわりの規則を公開用に整える。 */
function asStorageLimitRuleInfo(
  rule: StorageLimitRuleInfo,
): StorageLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(value, MAX_STORAGE_LIMIT_RULE_TEXT_CHARS).trim();
  return {
    id: rule.id.slice(0, MAX_STORAGE_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 保存制限まわりの規則の一覧上限を検証する。 */
function storageLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_STORAGE_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_STORAGE_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `保存制限まわりの規則の上限は1〜${MAX_STORAGE_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 保存制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで保存条件や上限は変更できない。
 */
function getStorageLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionStorageLimitRuleListResult {
  requireWorkbenchInfoOperation(entry, "workbench.storageLimitInfo");
  const maxResults = storageLimitRuleListLimit(args.maxResults);
  let category: StorageLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = STORAGE_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as StorageLimitCategoryId)
    ) {
      throw new Error("保存制限まわりの規則の分類が不正です。");
    }
    category = args.category as StorageLimitCategoryId;
  }
  const filtered = STORAGE_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asStorageLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで保存制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getStorageLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): StorageLimitRuleInfo | null {
  requireWorkbenchInfoOperation(entry, "workbench.storageLimitInfo");
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_STORAGE_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("保存制限まわりの規則のIDが不正です。");
  }
  const rule = storageLimitRuleForId(id.trim());
  return rule === null ? null : asStorageLimitRuleInfo(rule);
}

/** 💡 保存制限まわりの形式と上限を返す。 */
function getStorageLimitFormat(
  entry: RunningExtension,
): ExtensionStorageLimitFormatInfo {
  requireWorkbenchInfoOperation(entry, "workbench.storageLimitInfo");
  return {
    fields: STORAGE_LIMIT_RULE_FIELDS.map((field) => ({ ...field })),
    categories: STORAGE_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_STORAGE_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_STORAGE_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 保存制限まわりの規則の件数を分類で集計する。 */
function getStorageLimitCounts(
  entry: RunningExtension,
): ExtensionStorageLimitCounts {
  requireWorkbenchInfoOperation(entry, "workbench.storageLimitInfo");
  const counts: ExtensionStorageLimitCounts = {
    total: STORAGE_LIMIT_RULES.length,
    byCategory: {
      configuration: 0, secrets: 0, file: 0, integrity: 0,
      request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of STORAGE_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の保存状態と宣言・登録の件数を返す。キー・値・
 * 💡 保管場所・他の拡張の状態は返さない。参照のみで保存条件は
 * 💡 変更できない。
 */
async function getStorageLimitSelf(
  entry: RunningExtension,
): Promise<ExtensionStorageLimitSelfInfo> {
  requireWorkbenchInfoOperation(entry, "workbench.storageLimitInfo");
  const base = {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseStorageInfo:
      entry.info.capabilities.includes("workbench.storageInfo"),
    canUseStorageLimitInfo: entry.info.capabilities.includes(
      "workbench.storageLimitInfo",
    ),
    ruleCount: STORAGE_LIMIT_LIMITS.ruleCount,
    categoryCount: STORAGE_LIMIT_LIMITS.categoryCount,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
  const { declaredCommandCount, registeredCommandCount, capabilityCount,
    ...head } = base;
  if (entry.storage === null) {
    return {
      ...head,
      storageAvailable: false,
      cipherAvailable: null,
      configurationCount: null,
      secretCount: null,
      declaredCommandCount,
      registeredCommandCount,
      capabilityCount,
    };
  }
  const counts = await entry.storage.counts(entry.key);
  return {
    ...head,
    storageAvailable: true,
    cipherAvailable: counts.cipherAvailable,
    configurationCount: counts.configurationCount,
    secretCount: counts.secretCount,
    declaredCommandCount,
    registeredCommandCount,
    capabilityCount,
  };
}

/** 💡 ファイル操作制限まわりの規則を公開用に整える。 */
function asFileOperationLimitRuleInfo(
  rule: FileOperationLimitRuleInfo,
): FileOperationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_FILE_OPERATION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_FILE_OPERATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ファイル操作制限まわりの規則の一覧上限を検証する。 */
function fileOperationLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_FILE_OPERATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_FILE_OPERATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ファイル操作制限まわりの規則の上限は1〜${MAX_FILE_OPERATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ファイル操作制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで境界や上限は変更できない。
 */
function getFileOperationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionFileOperationLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileOperationLimitInfo",
  );
  const maxResults = fileOperationLimitRuleListLimit(args.maxResults);
  let category: FileOperationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = FILE_OPERATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as FileOperationLimitCategoryId)
    ) {
      throw new Error("ファイル操作制限まわりの規則の分類が不正です。");
    }
    category = args.category as FileOperationLimitCategoryId;
  }
  const filtered = FILE_OPERATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asFileOperationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでファイル操作制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getFileOperationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): FileOperationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileOperationLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_FILE_OPERATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ファイル操作制限まわりの規則のIDが不正です。");
  }
  const rule = fileOperationLimitRuleForId(id.trim());
  return rule === null ? null : asFileOperationLimitRuleInfo(rule);
}

/** 💡 ファイル操作制限まわりの形式と上限を返す。 */
function getFileOperationLimitFormat(
  entry: RunningExtension,
): ExtensionFileOperationLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileOperationLimitInfo",
  );
  return {
    fields: FILE_OPERATION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: FILE_OPERATION_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_FILE_OPERATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_FILE_OPERATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ファイル操作制限まわりの規則の件数を分類で集計する。 */
function getFileOperationLimitCounts(
  entry: RunningExtension,
): ExtensionFileOperationLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileOperationLimitInfo",
  );
  const counts: ExtensionFileOperationLimitCounts = {
    total: FILE_OPERATION_LIMIT_RULES.length,
    byCategory: {
      boundary: 0, read: 0, write: 0, list: 0,
      request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of FILE_OPERATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のファイル操作可否と上限・宣言・登録の件数を返す。
 * 💡 絶対パス・本文・他の拡張の状態は返さない。参照のみで境界や
 * 💡 上限は変更できない。
 */
function getFileOperationLimitSelf(
  entry: RunningExtension,
): ExtensionFileOperationLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.fileOperationLimitInfo",
  );
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseFileOperationInfo: entry.info.capabilities.includes(
      "workbench.fileOperationInfo",
    ),
    canUseFileOperationLimitInfo: entry.info.capabilities.includes(
      "workbench.fileOperationLimitInfo",
    ),
    ruleCount: FILE_OPERATION_LIMIT_LIMITS.ruleCount,
    categoryCount: FILE_OPERATION_LIMIT_LIMITS.categoryCount,
    canRead: entry.info.capabilities.includes("workspace.read"),
    canWrite: entry.info.capabilities.includes("workspace.write"),
    readFileBytes: FILE_OPERATION_LIMIT_LIMITS.readFileBytes,
    writeChars: FILE_OPERATION_LIMIT_LIMITS.writeChars,
    writeBytes: FILE_OPERATION_LIMIT_LIMITS.writeBytes,
    listFiles: FILE_OPERATION_LIMIT_LIMITS.listFiles,
    walkDepth: FILE_OPERATION_LIMIT_LIMITS.walkDepth,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 検索制限まわりの規則を公開用に整える。 */
function asSearchLimitRuleInfo(
  rule: SearchLimitRuleInfo,
): SearchLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_SEARCH_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_SEARCH_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 検索制限まわりの規則の一覧上限を検証する。 */
function searchLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_SEARCH_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_SEARCH_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `検索制限まわりの規則の上限は1〜${MAX_SEARCH_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 検索制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getSearchLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionSearchLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchLimitInfo",
  );
  const maxResults = searchLimitRuleListLimit(args.maxResults);
  let category: SearchLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = SEARCH_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as SearchLimitCategoryId)
    ) {
      throw new Error("検索制限まわりの規則の分類が不正です。");
    }
    category = args.category as SearchLimitCategoryId;
  }
  const filtered = SEARCH_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asSearchLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで検索制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getSearchLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): SearchLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_SEARCH_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("検索制限まわりの規則のIDが不正です。");
  }
  const rule = searchLimitRuleForId(id.trim());
  return rule === null ? null : asSearchLimitRuleInfo(rule);
}

/** 💡 検索制限まわりの形式と上限を返す。 */
function getSearchLimitFormat(
  entry: RunningExtension,
): ExtensionSearchLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchLimitInfo",
  );
  return {
    fields: SEARCH_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: SEARCH_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_SEARCH_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_SEARCH_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 検索制限まわりの規則の件数を分類で集計する。 */
function getSearchLimitCounts(
  entry: RunningExtension,
): ExtensionSearchLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchLimitInfo",
  );
  const counts: ExtensionSearchLimitCounts = {
    total: SEARCH_LIMIT_RULES.length,
    byCategory: {
      query: 0, pattern: 0, scope: 0, results: 0,
      request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of SEARCH_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の検索可否と上限・直近の検索回数・宣言・登録の件数を
 * 💡 返す。検索結果の本文・絶対パス・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getSearchLimitSelf(
  entry: RunningExtension,
): ExtensionSearchLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.searchLimitInfo",
  );
  const now = Date.now();
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseSearchInfo: entry.info.capabilities.includes(
      "workbench.searchInfo",
    ),
    canUseSearchLimitInfo: entry.info.capabilities.includes(
      "workbench.searchLimitInfo",
    ),
    ruleCount: SEARCH_LIMIT_LIMITS.ruleCount,
    categoryCount: SEARCH_LIMIT_LIMITS.categoryCount,
    canSearch: entry.info.capabilities.includes("workspace.search"),
    canWorkbenchSearch: entry.info.capabilities.includes(
      "workbench.search",
    ),
    recentSearchCount: entry.searchTimes.filter(
      (time) => now - time < SEARCH_WINDOW_MS,
    ).length,
    queryChars: SEARCH_LIMIT_LIMITS.queryChars,
    resultsMax: SEARCH_LIMIT_LIMITS.resultsMax,
    searchesPerWindow: SEARCH_LIMIT_LIMITS.searchesPerWindow,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 言語機能制限まわりの規則を公開用に整える。 */
function asLanguageFeatureLimitRuleInfo(
  rule: LanguageFeatureLimitRuleInfo,
): LanguageFeatureLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_LANGUAGE_FEATURE_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_LANGUAGE_FEATURE_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 言語機能制限まわりの規則の一覧上限を検証する。 */
function languageFeatureLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_LANGUAGE_FEATURE_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_LANGUAGE_FEATURE_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `言語機能制限まわりの規則の上限は1〜${MAX_LANGUAGE_FEATURE_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 言語機能制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getLanguageFeatureLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionLanguageFeatureLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageFeatureLimitInfo",
  );
  const maxResults = languageFeatureLimitRuleListLimit(args.maxResults);
  let category: LanguageFeatureLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = LANGUAGE_FEATURE_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as LanguageFeatureLimitCategoryId)
    ) {
      throw new Error("言語機能制限まわりの規則の分類が不正です。");
    }
    category = args.category as LanguageFeatureLimitCategoryId;
  }
  const filtered = LANGUAGE_FEATURE_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asLanguageFeatureLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで言語機能制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getLanguageFeatureLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageFeatureLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageFeatureLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_LANGUAGE_FEATURE_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("言語機能制限まわりの規則のIDが不正です。");
  }
  const rule = languageFeatureLimitRuleForId(id.trim());
  return rule === null ? null : asLanguageFeatureLimitRuleInfo(rule);
}

/** 💡 言語機能制限まわりの形式と上限を返す。 */
function getLanguageFeatureLimitFormat(
  entry: RunningExtension,
): ExtensionLanguageFeatureLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageFeatureLimitInfo",
  );
  return {
    fields: LANGUAGE_FEATURE_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: LANGUAGE_FEATURE_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_LANGUAGE_FEATURE_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_LANGUAGE_FEATURE_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 言語機能制限まわりの規則の件数を分類で集計する。 */
function getLanguageFeatureLimitCounts(
  entry: RunningExtension,
): ExtensionLanguageFeatureLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageFeatureLimitInfo",
  );
  const counts: ExtensionLanguageFeatureLimitCounts = {
    total: LANGUAGE_FEATURE_LIMIT_RULES.length,
    byCategory: {
      provider: 0, selector: 0, completion: 0, hover: 0,
      definition: 0, request: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of LANGUAGE_FEATURE_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の言語機能の提供可否と件数・上限・直近の要求回数・
 * 💡 宣言・登録の件数を返す。文書本文・絶対パス・他の拡張の状態は
 * 💡 返さない。参照のみで上限は変更できない。
 */
function getLanguageFeatureLimitSelf(
  entry: RunningExtension,
): ExtensionLanguageFeatureLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.languageFeatureLimitInfo",
  );
  const now = Date.now();
  const providers = [...entry.languageProviders.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseLanguageFeatureInfo: entry.info.capabilities.includes(
      "workbench.languageFeatureInfo",
    ),
    canUseLanguageFeatureLimitInfo: entry.info.capabilities.includes(
      "workbench.languageFeatureLimitInfo",
    ),
    ruleCount: LANGUAGE_FEATURE_LIMIT_LIMITS.ruleCount,
    categoryCount: LANGUAGE_FEATURE_LIMIT_LIMITS.categoryCount,
    canProvideLanguageFeatures:
      entry.info.capabilities.includes("languages"),
    providerCount: providers.length,
    completionProviderCount: providers.filter(
      (provider) => provider.kind === "completion",
    ).length,
    hoverProviderCount: providers.filter(
      (provider) => provider.kind === "hover",
    ).length,
    definitionProviderCount: providers.filter(
      (provider) => provider.kind === "definition",
    ).length,
    recentRequestCount: entry.languageRequestTimes.filter(
      (time) => now - time < LANGUAGE_REQUEST_WINDOW_MS,
    ).length,
    providersPerExtension:
      LANGUAGE_FEATURE_LIMIT_LIMITS.providersPerExtension,
    completionItemsTotal:
      LANGUAGE_FEATURE_LIMIT_LIMITS.completionItemsTotal,
    requestsPerWindow: LANGUAGE_FEATURE_LIMIT_LIMITS.requestsPerWindow,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 診断制限まわりの規則を公開用に整える。 */
function asDiagnosticLimitRuleInfo(
  rule: DiagnosticLimitRuleInfo,
): DiagnosticLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_DIAGNOSTIC_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_DIAGNOSTIC_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 診断制限まわりの規則の一覧上限を検証する。 */
function diagnosticLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_DIAGNOSTIC_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DIAGNOSTIC_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `診断制限まわりの規則の上限は1〜${MAX_DIAGNOSTIC_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 診断制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getDiagnosticLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDiagnosticLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.diagnosticLimitInfo",
  );
  const maxResults = diagnosticLimitRuleListLimit(args.maxResults);
  let category: DiagnosticLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = DIAGNOSTIC_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as DiagnosticLimitCategoryId)
    ) {
      throw new Error("診断制限まわりの規則の分類が不正です。");
    }
    category = args.category as DiagnosticLimitCategoryId;
  }
  const filtered = DIAGNOSTIC_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asDiagnosticLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで診断制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getDiagnosticLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): DiagnosticLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.diagnosticLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_DIAGNOSTIC_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("診断制限まわりの規則のIDが不正です。");
  }
  const rule = diagnosticLimitRuleForId(id.trim());
  return rule === null ? null : asDiagnosticLimitRuleInfo(rule);
}

/** 💡 診断制限まわりの形式と上限を返す。 */
function getDiagnosticLimitFormat(
  entry: RunningExtension,
): ExtensionDiagnosticLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.diagnosticLimitInfo",
  );
  return {
    fields: DIAGNOSTIC_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: DIAGNOSTIC_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_DIAGNOSTIC_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_DIAGNOSTIC_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 診断制限まわりの規則の件数を分類で集計する。 */
function getDiagnosticLimitCounts(
  entry: RunningExtension,
): ExtensionDiagnosticLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.diagnosticLimitInfo",
  );
  const counts: ExtensionDiagnosticLimitCounts = {
    total: DIAGNOSTIC_LIMIT_RULES.length,
    byCategory: {
      collection: 0, item: 0, severity: 0, range: 0,
      text: 0, path: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of DIAGNOSTIC_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の診断の表示可否と件数・上限・宣言・登録の件数を
 * 💡 返す。診断の本文・コレクション名・対象パス・他の拡張の状態は
 * 💡 返さない。参照のみで上限は変更できない。
 */
function getDiagnosticLimitSelf(
  entry: RunningExtension,
): ExtensionDiagnosticLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.diagnosticLimitInfo",
  );
  const collections = [...entry.diagnosticCollections.values()];
  const diagnostics = collections.flatMap(
    (collection) => collection.diagnostics,
  );
  const countSeverity = (severity: ExtensionDiagnosticSeverity): number =>
    diagnostics.filter((item) => item.severity === severity).length;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseDiagnosticInfo: entry.info.capabilities.includes(
      "workbench.diagnosticInfo",
    ),
    canUseDiagnosticLimitInfo: entry.info.capabilities.includes(
      "workbench.diagnosticLimitInfo",
    ),
    ruleCount: DIAGNOSTIC_LIMIT_LIMITS.ruleCount,
    categoryCount: DIAGNOSTIC_LIMIT_LIMITS.categoryCount,
    canPublishDiagnostics:
      entry.info.capabilities.includes("diagnostics"),
    collectionCount: collections.length,
    diagnosticCount: diagnostics.length,
    maxDiagnosticsInCollection: collections.reduce(
      (max, collection) => Math.max(max, collection.diagnostics.length),
      0,
    ),
    errorCount: countSeverity("error"),
    warningCount: countSeverity("warning"),
    informationCount: countSeverity("information"),
    hintCount: countSeverity("hint"),
    collectionsPerExtension:
      DIAGNOSTIC_LIMIT_LIMITS.collectionsPerExtension,
    diagnosticsPerCollection:
      DIAGNOSTIC_LIMIT_LIMITS.diagnosticsPerCollection,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 タスク実行制限まわりの規則を公開用に整える。 */
function asTaskExecutionLimitRuleInfo(
  rule: TaskExecutionLimitRuleInfo,
): TaskExecutionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_TASK_EXECUTION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_TASK_EXECUTION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 タスク実行制限まわりの規則の一覧上限を検証する。 */
function taskExecutionLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_TASK_EXECUTION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TASK_EXECUTION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `タスク実行制限まわりの規則の上限は1〜${MAX_TASK_EXECUTION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 タスク実行制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getTaskExecutionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTaskExecutionLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.taskExecutionLimitInfo",
  );
  const maxResults = taskExecutionLimitRuleListLimit(args.maxResults);
  let category: TaskExecutionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TASK_EXECUTION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as TaskExecutionLimitCategoryId)
    ) {
      throw new Error("タスク実行制限まわりの規則の分類が不正です。");
    }
    category = args.category as TaskExecutionLimitCategoryId;
  }
  const filtered = TASK_EXECUTION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTaskExecutionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでタスク実行制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getTaskExecutionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TaskExecutionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.taskExecutionLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TASK_EXECUTION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("タスク実行制限まわりの規則のIDが不正です。");
  }
  const rule = taskExecutionLimitRuleForId(id.trim());
  return rule === null ? null : asTaskExecutionLimitRuleInfo(rule);
}

/** 💡 タスク実行制限まわりの形式と上限を返す。 */
function getTaskExecutionLimitFormat(
  entry: RunningExtension,
): ExtensionTaskExecutionLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.taskExecutionLimitInfo",
  );
  return {
    fields: TASK_EXECUTION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: TASK_EXECUTION_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_TASK_EXECUTION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_TASK_EXECUTION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 タスク実行制限まわりの規則の件数を分類で集計する。 */
function getTaskExecutionLimitCounts(
  entry: RunningExtension,
): ExtensionTaskExecutionLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.taskExecutionLimitInfo",
  );
  const counts: ExtensionTaskExecutionLimitCounts = {
    total: TASK_EXECUTION_LIMIT_RULES.length,
    byCategory: {
      provider: 0, definition: 0, execution: 0,
      output: 0, concurrency: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TASK_EXECUTION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のタスクの提供・実行可否と件数・上限・宣言・登録の
 * 💡 件数を返す。コマンド文字列・引数の値・出力・他の拡張の状態は
 * 💡 返さない。参照のみで上限は変更できない。
 */
function getTaskExecutionLimitSelf(
  entry: RunningExtension,
): ExtensionTaskExecutionLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.taskExecutionLimitInfo",
  );
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseTaskExecutionInfo: entry.info.capabilities.includes(
      "workbench.taskExecutionInfo",
    ),
    canUseTaskExecutionLimitInfo: entry.info.capabilities.includes(
      "workbench.taskExecutionLimitInfo",
    ),
    ruleCount: TASK_EXECUTION_LIMIT_LIMITS.ruleCount,
    categoryCount: TASK_EXECUTION_LIMIT_LIMITS.categoryCount,
    canProvideTasks: entry.info.capabilities.includes("tasks"),
    canRunWorkbenchTasks:
      entry.info.capabilities.includes("workbench.tasks"),
    providerCount: entry.taskProviders.size,
    providedTaskCount: entry.providedTasks.size,
    runningProvidedTaskCount: entry.runningProvidedTasks.size,
    runningWorkbenchTaskCount: entry.runningWorkbenchTasks.size,
    lastResultCount: entry.lastWorkbenchTaskResults.size,
    providersPerExtension:
      TASK_EXECUTION_LIMIT_LIMITS.providersPerExtension,
    providedTasksTotal: TASK_EXECUTION_LIMIT_LIMITS.providedTasksTotal,
    runningWorkbenchTasksPerExtension:
      TASK_EXECUTION_LIMIT_LIMITS.runningWorkbenchTasksPerExtension,
    timeoutMs: TASK_EXECUTION_LIMIT_LIMITS.timeoutMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 デバッグ実行制限まわりの規則を公開用に整える。 */
function asDebugExecutionLimitRuleInfo(
  rule: DebugExecutionLimitRuleInfo,
): DebugExecutionLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_DEBUG_EXECUTION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_DEBUG_EXECUTION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 デバッグ実行制限まわりの規則の一覧上限を検証する。 */
function debugExecutionLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_DEBUG_EXECUTION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_DEBUG_EXECUTION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `デバッグ実行制限まわりの規則の上限は1〜${MAX_DEBUG_EXECUTION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 デバッグ実行制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getDebugExecutionLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionDebugExecutionLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugExecutionLimitInfo",
  );
  const maxResults = debugExecutionLimitRuleListLimit(args.maxResults);
  let category: DebugExecutionLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = DEBUG_EXECUTION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as DebugExecutionLimitCategoryId)
    ) {
      throw new Error("デバッグ実行制限まわりの規則の分類が不正です。");
    }
    category = args.category as DebugExecutionLimitCategoryId;
  }
  const filtered = DEBUG_EXECUTION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asDebugExecutionLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでデバッグ実行制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getDebugExecutionLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): DebugExecutionLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugExecutionLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_DEBUG_EXECUTION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("デバッグ実行制限まわりの規則のIDが不正です。");
  }
  const rule = debugExecutionLimitRuleForId(id.trim());
  return rule === null ? null : asDebugExecutionLimitRuleInfo(rule);
}

/** 💡 デバッグ実行制限まわりの形式と上限を返す。 */
function getDebugExecutionLimitFormat(
  entry: RunningExtension,
): ExtensionDebugExecutionLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugExecutionLimitInfo",
  );
  return {
    fields: DEBUG_EXECUTION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: DEBUG_EXECUTION_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_DEBUG_EXECUTION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_DEBUG_EXECUTION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 デバッグ実行制限まわりの規則の件数を分類で集計する。 */
function getDebugExecutionLimitCounts(
  entry: RunningExtension,
): ExtensionDebugExecutionLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugExecutionLimitInfo",
  );
  const counts: ExtensionDebugExecutionLimitCounts = {
    total: DEBUG_EXECUTION_LIMIT_RULES.length,
    byCategory: {
      provider: 0, definition: 0, adapter: 0,
      execution: 0, state: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of DEBUG_EXECUTION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のデバッグの開始・提供・参照可否と件数・上限・宣言・
 * 💡 登録の件数を返す。コマンド文字列・引数の値・変数の値・出力・他の
 * 💡 拡張の状態は返さない。参照のみで上限は変更できない。
 */
function getDebugExecutionLimitSelf(
  entry: RunningExtension,
): ExtensionDebugExecutionLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.debugExecutionLimitInfo",
  );
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseDebugExecutionInfo: entry.info.capabilities.includes(
      "workbench.debugExecutionInfo",
    ),
    canUseDebugExecutionLimitInfo: entry.info.capabilities.includes(
      "workbench.debugExecutionLimitInfo",
    ),
    ruleCount: DEBUG_EXECUTION_LIMIT_LIMITS.ruleCount,
    categoryCount: DEBUG_EXECUTION_LIMIT_LIMITS.categoryCount,
    canStartDebugging: entry.info.capabilities.includes("debug.start"),
    canProvideConfigurations: entry.info.capabilities.includes(
      "debug.configurations",
    ),
    canReadSession: entry.info.capabilities.includes("workbench.debug"),
    providerCount: entry.debugConfigurationProviders.size,
    providedConfigurationCount: entry.providedDebugConfigurations.size,
    debugging: entry.debugging,
    providersPerExtension:
      DEBUG_EXECUTION_LIMIT_LIMITS.providersPerExtension,
    providedConfigurationsTotal:
      DEBUG_EXECUTION_LIMIT_LIMITS.providedConfigurationsTotal,
    breakpoints: DEBUG_EXECUTION_LIMIT_LIMITS.breakpoints,
    dapRequestTimeoutMs: DEBUG_EXECUTION_LIMIT_LIMITS.dapRequestTimeoutMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ターミナル制限まわりの規則を公開用に整える。 */
function asTerminalLimitRuleInfo(
  rule: TerminalLimitRuleInfo,
): TerminalLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_TERMINAL_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_TERMINAL_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ターミナル制限まわりの規則の一覧上限を検証する。 */
function terminalLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_TERMINAL_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TERMINAL_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ターミナル制限まわりの規則の上限は1〜${MAX_TERMINAL_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ターミナル制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getTerminalLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTerminalLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.terminalLimitInfo",
  );
  const maxResults = terminalLimitRuleListLimit(args.maxResults);
  let category: TerminalLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TERMINAL_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as TerminalLimitCategoryId)
    ) {
      throw new Error("ターミナル制限まわりの規則の分類が不正です。");
    }
    category = args.category as TerminalLimitCategoryId;
  }
  const filtered = TERMINAL_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTerminalLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでターミナル制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getTerminalLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TerminalLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.terminalLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TERMINAL_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ターミナル制限まわりの規則のIDが不正です。");
  }
  const rule = terminalLimitRuleForId(id.trim());
  return rule === null ? null : asTerminalLimitRuleInfo(rule);
}

/** 💡 ターミナル制限まわりの形式と上限を返す。 */
function getTerminalLimitFormat(
  entry: RunningExtension,
): ExtensionTerminalLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.terminalLimitInfo",
  );
  return {
    fields: TERMINAL_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: TERMINAL_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_TERMINAL_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_TERMINAL_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ターミナル制限まわりの規則の件数を分類で集計する。 */
function getTerminalLimitCounts(
  entry: RunningExtension,
): ExtensionTerminalLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.terminalLimitInfo",
  );
  const counts: ExtensionTerminalLimitCounts = {
    total: TERMINAL_LIMIT_RULES.length,
    byCategory: {
      creation: 0, shell: 0, input: 0,
      output: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TERMINAL_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のターミナルの作成・参照可否と件数・上限・宣言・
 * 💡 登録の件数を返す。出力・入力・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getTerminalLimitSelf(
  entry: RunningExtension,
): ExtensionTerminalLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.terminalLimitInfo",
  );
  const terminals = [...entry.terminals.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseTerminalInfo: entry.info.capabilities.includes(
      "workbench.terminalInfo",
    ),
    canUseTerminalLimitInfo: entry.info.capabilities.includes(
      "workbench.terminalLimitInfo",
    ),
    ruleCount: TERMINAL_LIMIT_LIMITS.ruleCount,
    categoryCount: TERMINAL_LIMIT_LIMITS.categoryCount,
    canCreateTerminal: entry.info.capabilities.includes("terminal.create"),
    canReadTerminals: entry.info.capabilities.includes("workbench.terminals"),
    terminalCount: terminals.length,
    ptyCount: terminals.filter((terminal) => terminal.mode === "pty").length,
    pipeCount: terminals.filter((terminal) => terminal.mode === "pipe")
      .length,
    terminalsPerExtension:
      TERMINAL_LIMIT_LIMITS.terminalsPerExtension,
    sendTextChars: TERMINAL_LIMIT_LIMITS.sendTextChars,
    killGraceMs: TERMINAL_LIMIT_LIMITS.killGraceMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 出力制限まわりの規則を公開用に整える。 */
function asOutputLimitRuleInfo(
  rule: OutputLimitRuleInfo,
): OutputLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_OUTPUT_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_OUTPUT_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 出力制限まわりの規則の一覧上限を検証する。 */
function outputLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_OUTPUT_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_OUTPUT_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `出力制限まわりの規則の上限は1〜${MAX_OUTPUT_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 出力制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getOutputLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionOutputLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.outputLimitInfo",
  );
  const maxResults = outputLimitRuleListLimit(args.maxResults);
  let category: OutputLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = OUTPUT_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as OutputLimitCategoryId)
    ) {
      throw new Error("出力制限まわりの規則の分類が不正です。");
    }
    category = args.category as OutputLimitCategoryId;
  }
  const filtered = OUTPUT_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asOutputLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで出力制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getOutputLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): OutputLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.outputLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_OUTPUT_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("出力制限まわりの規則のIDが不正です。");
  }
  const rule = outputLimitRuleForId(id.trim());
  return rule === null ? null : asOutputLimitRuleInfo(rule);
}

/** 💡 出力制限まわりの形式と上限を返す。 */
function getOutputLimitFormat(
  entry: RunningExtension,
): ExtensionOutputLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.outputLimitInfo",
  );
  return {
    fields: OUTPUT_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: OUTPUT_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_OUTPUT_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_OUTPUT_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 出力制限まわりの規則の件数を分類で集計する。 */
function getOutputLimitCounts(
  entry: RunningExtension,
): ExtensionOutputLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.outputLimitInfo",
  );
  const counts: ExtensionOutputLimitCounts = {
    total: OUTPUT_LIMIT_RULES.length,
    byCategory: {
      creation: 0, writing: 0, retention: 0,
      display: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of OUTPUT_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の出力の書き込み・参照可否と件数・上限・宣言・
 * 💡 登録の件数を返す。本文・チャンネル名・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getOutputLimitSelf(
  entry: RunningExtension,
): ExtensionOutputLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.outputLimitInfo",
  );
  const channels = [...entry.outputChannels.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseOutputInfo: entry.info.capabilities.includes(
      "workbench.outputInfo",
    ),
    canUseOutputLimitInfo: entry.info.capabilities.includes(
      "workbench.outputLimitInfo",
    ),
    ruleCount: OUTPUT_LIMIT_LIMITS.ruleCount,
    categoryCount: OUTPUT_LIMIT_LIMITS.categoryCount,
    canWriteOutput: entry.info.capabilities.includes("output"),
    channelCount: channels.length,
    visibleCount: channels.filter((channel) => channel.visible).length,
    retainedChars: channels.reduce(
      (total, channel) => total + channel.text.length,
      0,
    ),
    channelsPerExtension:
      OUTPUT_LIMIT_LIMITS.channelsPerExtension,
    nameChars: OUTPUT_LIMIT_LIMITS.nameChars,
    appendChars: OUTPUT_LIMIT_LIMITS.appendChars,
    retainedCharsPerChannel: OUTPUT_LIMIT_LIMITS.retainedChars,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 通知制限まわりの規則を公開用に整える。 */
function asNotificationLimitRuleInfo(
  rule: NotificationLimitRuleInfo,
): NotificationLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_NOTIFICATION_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_NOTIFICATION_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 通知制限まわりの規則の一覧上限を検証する。 */
function notificationLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_NOTIFICATION_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_NOTIFICATION_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `通知制限まわりの規則の上限は1〜${MAX_NOTIFICATION_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 通知制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getNotificationLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionNotificationLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.notificationLimitInfo",
  );
  const maxResults = notificationLimitRuleListLimit(args.maxResults);
  let category: NotificationLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = NOTIFICATION_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as NotificationLimitCategoryId)
    ) {
      throw new Error("通知制限まわりの規則の分類が不正です。");
    }
    category = args.category as NotificationLimitCategoryId;
  }
  const filtered = NOTIFICATION_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asNotificationLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで通知制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getNotificationLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): NotificationLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.notificationLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_NOTIFICATION_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("通知制限まわりの規則のIDが不正です。");
  }
  const rule = notificationLimitRuleForId(id.trim());
  return rule === null ? null : asNotificationLimitRuleInfo(rule);
}

/** 💡 通知制限まわりの形式と上限を返す。 */
function getNotificationLimitFormat(
  entry: RunningExtension,
): ExtensionNotificationLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.notificationLimitInfo",
  );
  return {
    fields: NOTIFICATION_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: NOTIFICATION_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_NOTIFICATION_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_NOTIFICATION_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 通知制限まわりの規則の件数を分類で集計する。 */
function getNotificationLimitCounts(
  entry: RunningExtension,
): ExtensionNotificationLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.notificationLimitInfo",
  );
  const counts: ExtensionNotificationLimitCounts = {
    total: NOTIFICATION_LIMIT_RULES.length,
    byCategory: {
      message: 0, actions: 0, pending: 0,
      delivery: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of NOTIFICATION_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の通知の表示・参照可否と件数・上限・宣言・
 * 💡 登録の件数を返す。本文・ボタン表示名・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getNotificationLimitSelf(
  entry: RunningExtension,
): ExtensionNotificationLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.notificationLimitInfo",
  );
  const pending = [...entry.pendingNotifications.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseNotificationInfo: entry.info.capabilities.includes(
      "workbench.notificationInfo",
    ),
    canUseNotificationLimitInfo: entry.info.capabilities.includes(
      "workbench.notificationLimitInfo",
    ),
    ruleCount: NOTIFICATION_LIMIT_LIMITS.ruleCount,
    categoryCount: NOTIFICATION_LIMIT_LIMITS.categoryCount,
    canNotify: entry.info.capabilities.includes("notifications"),
    pendingCount: pending.length,
    pendingActionCount: pending.reduce(
      (total, item) => total + item.actions.length,
      0,
    ),
    messageChars: NOTIFICATION_LIMIT_LIMITS.messageChars,
    actions: NOTIFICATION_LIMIT_LIMITS.actions,
    actionTitleChars: NOTIFICATION_LIMIT_LIMITS.actionTitleChars,
    pendingPerExtension:
      NOTIFICATION_LIMIT_LIMITS.pendingPerExtension,
    timeoutMs: NOTIFICATION_LIMIT_LIMITS.timeoutMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 進捗制限まわりの規則を公開用に整える。 */
function asProgressLimitRuleInfo(
  rule: ProgressLimitRuleInfo,
): ProgressLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_PROGRESS_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_PROGRESS_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 進捗制限まわりの規則の一覧上限を検証する。 */
function progressLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_PROGRESS_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_PROGRESS_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `進捗制限まわりの規則の上限は1〜${MAX_PROGRESS_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 進捗制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getProgressLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionProgressLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.progressLimitInfo",
  );
  const maxResults = progressLimitRuleListLimit(args.maxResults);
  let category: ProgressLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = PROGRESS_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as ProgressLimitCategoryId)
    ) {
      throw new Error("進捗制限まわりの規則の分類が不正です。");
    }
    category = args.category as ProgressLimitCategoryId;
  }
  const filtered = PROGRESS_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asProgressLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで進捗制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getProgressLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ProgressLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.progressLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_PROGRESS_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("進捗制限まわりの規則のIDが不正です。");
  }
  const rule = progressLimitRuleForId(id.trim());
  return rule === null ? null : asProgressLimitRuleInfo(rule);
}

/** 💡 進捗制限まわりの形式と上限を返す。 */
function getProgressLimitFormat(
  entry: RunningExtension,
): ExtensionProgressLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.progressLimitInfo",
  );
  return {
    fields: PROGRESS_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: PROGRESS_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_PROGRESS_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_PROGRESS_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 進捗制限まわりの規則の件数を分類で集計する。 */
function getProgressLimitCounts(
  entry: RunningExtension,
): ExtensionProgressLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.progressLimitInfo",
  );
  const counts: ExtensionProgressLimitCounts = {
    total: PROGRESS_LIMIT_RULES.length,
    byCategory: {
      creation: 0, reporting: 0, cancellation: 0,
      delivery: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of PROGRESS_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の進捗の表示・参照可否と件数・上限・宣言・
 * 💡 登録の件数を返す。タイトル・メッセージ・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
function getProgressLimitSelf(
  entry: RunningExtension,
): ExtensionProgressLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.progressLimitInfo",
  );
  const items = [...entry.progressItems.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseProgressInfo: entry.info.capabilities.includes(
      "workbench.progressInfo",
    ),
    canUseProgressLimitInfo: entry.info.capabilities.includes(
      "workbench.progressLimitInfo",
    ),
    ruleCount: PROGRESS_LIMIT_LIMITS.ruleCount,
    categoryCount: PROGRESS_LIMIT_LIMITS.categoryCount,
    canReportProgress: entry.info.capabilities.includes("progress"),
    activeCount: items.length,
    cancellableCount: items.filter((item) => item.cancellable).length,
    cancelledCount: items.filter((item) => item.cancelled).length,
    determinateCount: items.filter((item) => item.percent !== null).length,
    itemsPerExtension: PROGRESS_LIMIT_LIMITS.itemsPerExtension,
    titleChars: PROGRESS_LIMIT_LIMITS.titleChars,
    messageChars: PROGRESS_LIMIT_LIMITS.messageChars,
    percentMax: PROGRESS_LIMIT_LIMITS.percentMax,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 クイックピック制限まわりの規則を公開用に整える。 */
function asQuickPickLimitRuleInfo(
  rule: QuickPickLimitRuleInfo,
): QuickPickLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_QUICKPICK_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_QUICKPICK_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 クイックピック制限まわりの規則の一覧上限を検証する。 */
function quickPickLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_QUICKPICK_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_QUICKPICK_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `クイックピック制限まわりの規則の上限は1〜${MAX_QUICKPICK_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 クイックピック制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getQuickPickLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionQuickPickLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.quickPickLimitInfo",
  );
  const maxResults = quickPickLimitRuleListLimit(args.maxResults);
  let category: QuickPickLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = QUICKPICK_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as QuickPickLimitCategoryId)
    ) {
      throw new Error("クイックピック制限まわりの規則の分類が不正です。");
    }
    category = args.category as QuickPickLimitCategoryId;
  }
  const filtered = QUICKPICK_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asQuickPickLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでクイックピック制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getQuickPickLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): QuickPickLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.quickPickLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_QUICKPICK_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("クイックピック制限まわりの規則のIDが不正です。");
  }
  const rule = quickPickLimitRuleForId(id.trim());
  return rule === null ? null : asQuickPickLimitRuleInfo(rule);
}

/** 💡 クイックピック制限まわりの形式と上限を返す。 */
function getQuickPickLimitFormat(
  entry: RunningExtension,
): ExtensionQuickPickLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.quickPickLimitInfo",
  );
  return {
    fields: QUICKPICK_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: QUICKPICK_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_QUICKPICK_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_QUICKPICK_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 クイックピック制限まわりの規則の件数を分類で集計する。 */
function getQuickPickLimitCounts(
  entry: RunningExtension,
): ExtensionQuickPickLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.quickPickLimitInfo",
  );
  const counts: ExtensionQuickPickLimitCounts = {
    total: QUICKPICK_LIMIT_RULES.length,
    byCategory: {
      items: 0, text: 0, selection: 0,
      delivery: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of QUICKPICK_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のクイックピックの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。タイトル・項目・他の拡張の状態は
 * 💡 返さない。参照のみで上限は変更できない。
 */
function getQuickPickLimitSelf(
  entry: RunningExtension,
): ExtensionQuickPickLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.quickPickLimitInfo",
  );
  const pending = entry.pendingQuickPick;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseQuickPickInfo: entry.info.capabilities.includes(
      "workbench.quickPickInfo",
    ),
    canUseQuickPickLimitInfo: entry.info.capabilities.includes(
      "workbench.quickPickLimitInfo",
    ),
    ruleCount: QUICKPICK_LIMIT_LIMITS.ruleCount,
    categoryCount: QUICKPICK_LIMIT_LIMITS.categoryCount,
    canShowQuickPick: entry.info.capabilities.includes("quickpick"),
    pendingCount: pending === null ? 0 : 1,
    pendingItemCount: pending === null ? 0 : pending.items.length,
    canPickMany: pending === null ? false : pending.canPickMany,
    items: QUICKPICK_LIMIT_LIMITS.items,
    labelChars: QUICKPICK_LIMIT_LIMITS.labelChars,
    descriptionChars: QUICKPICK_LIMIT_LIMITS.descriptionChars,
    detailChars: QUICKPICK_LIMIT_LIMITS.detailChars,
    placeHolderChars: QUICKPICK_LIMIT_LIMITS.placeHolderChars,
    valueChars: QUICKPICK_LIMIT_LIMITS.valueChars,
    pendingPerWindow: QUICKPICK_LIMIT_LIMITS.pendingPerWindow,
    timeoutMs: QUICKPICK_LIMIT_LIMITS.timeoutMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 入力ボックス制限まわりの規則を公開用に整える。 */
function asInputBoxLimitRuleInfo(
  rule: InputBoxLimitRuleInfo,
): InputBoxLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_INPUTBOX_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_INPUTBOX_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 入力ボックス制限まわりの規則の一覧上限を検証する。 */
function inputBoxLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_INPUTBOX_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_INPUTBOX_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `入力ボックス制限まわりの規則の上限は1〜${MAX_INPUTBOX_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 入力ボックス制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getInputBoxLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionInputBoxLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.inputBoxLimitInfo",
  );
  const maxResults = inputBoxLimitRuleListLimit(args.maxResults);
  let category: InputBoxLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = INPUTBOX_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as InputBoxLimitCategoryId)
    ) {
      throw new Error("入力ボックス制限まわりの規則の分類が不正です。");
    }
    category = args.category as InputBoxLimitCategoryId;
  }
  const filtered = INPUTBOX_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asInputBoxLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで入力ボックス制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getInputBoxLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): InputBoxLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.inputBoxLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_INPUTBOX_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("入力ボックス制限まわりの規則のIDが不正です。");
  }
  const rule = inputBoxLimitRuleForId(id.trim());
  return rule === null ? null : asInputBoxLimitRuleInfo(rule);
}

/** 💡 入力ボックス制限まわりの形式と上限を返す。 */
function getInputBoxLimitFormat(
  entry: RunningExtension,
): ExtensionInputBoxLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.inputBoxLimitInfo",
  );
  return {
    fields: INPUTBOX_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: INPUTBOX_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_INPUTBOX_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_INPUTBOX_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 入力ボックス制限まわりの規則の件数を分類で集計する。 */
function getInputBoxLimitCounts(
  entry: RunningExtension,
): ExtensionInputBoxLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.inputBoxLimitInfo",
  );
  const counts: ExtensionInputBoxLimitCounts = {
    total: INPUTBOX_LIMIT_RULES.length,
    byCategory: {
      prompt: 0, password: 0, result: 0,
      delivery: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of INPUTBOX_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の入力ボックスの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。案内文・初期値・入力結果・他の拡張の状態は
 * 💡 返さない。参照のみで上限は変更できない。
 */
function getInputBoxLimitSelf(
  entry: RunningExtension,
): ExtensionInputBoxLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.inputBoxLimitInfo",
  );
  const pending = entry.pendingInputBox;
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseInputBoxInfo: entry.info.capabilities.includes(
      "workbench.inputBoxInfo",
    ),
    canUseInputBoxLimitInfo: entry.info.capabilities.includes(
      "workbench.inputBoxLimitInfo",
    ),
    ruleCount: INPUTBOX_LIMIT_LIMITS.ruleCount,
    categoryCount: INPUTBOX_LIMIT_LIMITS.categoryCount,
    canShowInputBox: entry.info.capabilities.includes("inputbox"),
    pendingCount: pending === null ? 0 : 1,
    pendingPassword: pending === null ? false : pending.password,
    promptChars: INPUTBOX_LIMIT_LIMITS.promptChars,
    placeHolderChars: INPUTBOX_LIMIT_LIMITS.placeHolderChars,
    initialValueChars: INPUTBOX_LIMIT_LIMITS.initialValueChars,
    resultChars: INPUTBOX_LIMIT_LIMITS.resultChars,
    pendingPerWindow: INPUTBOX_LIMIT_LIMITS.pendingPerWindow,
    timeoutMs: INPUTBOX_LIMIT_LIMITS.timeoutMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ステータスバー制限まわりの規則を公開用に整える。 */
function asStatusBarLimitRuleInfo(
  rule: StatusBarLimitRuleInfo,
): StatusBarLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_STATUSBAR_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_STATUSBAR_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ステータスバー制限まわりの規則の一覧上限を検証する。 */
function statusBarLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_STATUSBAR_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_STATUSBAR_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ステータスバー制限まわりの規則の上限は1〜${MAX_STATUSBAR_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ステータスバー制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getStatusBarLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionStatusBarLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.statusBarLimitInfo",
  );
  const maxResults = statusBarLimitRuleListLimit(args.maxResults);
  let category: StatusBarLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = STATUSBAR_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as StatusBarLimitCategoryId)
    ) {
      throw new Error("ステータスバー制限まわりの規則の分類が不正です。");
    }
    category = args.category as StatusBarLimitCategoryId;
  }
  const filtered = STATUSBAR_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asStatusBarLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでステータスバー制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getStatusBarLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): StatusBarLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.statusBarLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_STATUSBAR_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ステータスバー制限まわりの規則のIDが不正です。");
  }
  const rule = statusBarLimitRuleForId(id.trim());
  return rule === null ? null : asStatusBarLimitRuleInfo(rule);
}

/** 💡 ステータスバー制限まわりの形式と上限を返す。 */
function getStatusBarLimitFormat(
  entry: RunningExtension,
): ExtensionStatusBarLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.statusBarLimitInfo",
  );
  return {
    fields: STATUSBAR_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: STATUSBAR_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_STATUSBAR_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_STATUSBAR_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ステータスバー制限まわりの規則の件数を分類で集計する。 */
function getStatusBarLimitCounts(
  entry: RunningExtension,
): ExtensionStatusBarLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.statusBarLimitInfo",
  );
  const counts: ExtensionStatusBarLimitCounts = {
    total: STATUSBAR_LIMIT_RULES.length,
    byCategory: {
      item: 0, text: 0, command: 0,
      delivery: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of STATUSBAR_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のステータスバーの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。表示文字列・ツールチップ・コマンド名・
 * 💡 他の拡張の状態は返さない。参照のみで上限は変更できない。
 */
function getStatusBarLimitSelf(
  entry: RunningExtension,
): ExtensionStatusBarLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.statusBarLimitInfo",
  );
  const items = [...entry.statusBarItems.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseStatusBarInfo: entry.info.capabilities.includes(
      "workbench.statusBarInfo",
    ),
    canUseStatusBarLimitInfo: entry.info.capabilities.includes(
      "workbench.statusBarLimitInfo",
    ),
    ruleCount: STATUSBAR_LIMIT_LIMITS.ruleCount,
    categoryCount: STATUSBAR_LIMIT_LIMITS.categoryCount,
    canCreateStatusBarItem: entry.info.capabilities.includes("statusbar"),
    itemCount: items.length,
    visibleCount: items.filter((item) => item.visible).length,
    commandItemCount: items.filter((item) => item.command !== null).length,
    itemsPerExtension: STATUSBAR_LIMIT_LIMITS.itemsPerExtension,
    textChars: STATUSBAR_LIMIT_LIMITS.textChars,
    tooltipChars: STATUSBAR_LIMIT_LIMITS.tooltipChars,
    commandChars: STATUSBAR_LIMIT_LIMITS.commandChars,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 ツリービュー制限まわりの規則を公開用に整える。 */
function asTreeViewLimitRuleInfo(
  rule: TreeViewLimitRuleInfo,
): TreeViewLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_TREEVIEW_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_TREEVIEW_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 ツリービュー制限まわりの規則の一覧上限を検証する。 */
function treeViewLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_TREEVIEW_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_TREEVIEW_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `ツリービュー制限まわりの規則の上限は1〜${MAX_TREEVIEW_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 ツリービュー制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getTreeViewLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionTreeViewLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.treeViewLimitInfo",
  );
  const maxResults = treeViewLimitRuleListLimit(args.maxResults);
  let category: TreeViewLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = TREEVIEW_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as TreeViewLimitCategoryId)
    ) {
      throw new Error("ツリービュー制限まわりの規則の分類が不正です。");
    }
    category = args.category as TreeViewLimitCategoryId;
  }
  const filtered = TREEVIEW_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asTreeViewLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでツリービュー制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getTreeViewLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): TreeViewLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.treeViewLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_TREEVIEW_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("ツリービュー制限まわりの規則のIDが不正です。");
  }
  const rule = treeViewLimitRuleForId(id.trim());
  return rule === null ? null : asTreeViewLimitRuleInfo(rule);
}

/** 💡 ツリービュー制限まわりの形式と上限を返す。 */
function getTreeViewLimitFormat(
  entry: RunningExtension,
): ExtensionTreeViewLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.treeViewLimitInfo",
  );
  return {
    fields: TREEVIEW_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: TREEVIEW_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_TREEVIEW_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_TREEVIEW_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 ツリービュー制限まわりの規則の件数を分類で集計する。 */
function getTreeViewLimitCounts(
  entry: RunningExtension,
): ExtensionTreeViewLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.treeViewLimitInfo",
  );
  const counts: ExtensionTreeViewLimitCounts = {
    total: TREEVIEW_LIMIT_RULES.length,
    byCategory: {
      view: 0, item: 0, command: 0,
      delivery: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of TREEVIEW_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のツリービューの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。タイトル・項目名・説明・ツールチップ・
 * 💡 コマンド名・引数・他の拡張の状態は返さない。参照のみで上限は
 * 💡 変更できない。
 */
function getTreeViewLimitSelf(
  entry: RunningExtension,
): ExtensionTreeViewLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.treeViewLimitInfo",
  );
  const views = [...entry.treeViews.values()];
  let totalItemCount = 0;
  let commandItemCount = 0;
  let maxDepth = 0;
  const walk = (items: StoredExtensionTreeItem[], depth: number): void => {
    for (const item of items) {
      totalItemCount += 1;
      if (item.command !== null) commandItemCount += 1;
      if (depth > maxDepth) maxDepth = depth;
      walk(item.children, depth + 1);
    }
  };
  for (const view of views) walk(view.items, 1);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseTreeViewInfo: entry.info.capabilities.includes(
      "workbench.treeViewInfo",
    ),
    canUseTreeViewLimitInfo: entry.info.capabilities.includes(
      "workbench.treeViewLimitInfo",
    ),
    ruleCount: TREEVIEW_LIMIT_LIMITS.ruleCount,
    categoryCount: TREEVIEW_LIMIT_LIMITS.categoryCount,
    canCreateTreeView: entry.info.capabilities.includes("treeview"),
    viewCount: views.length,
    visibleCount: views.filter((view) => view.visible).length,
    totalItemCount,
    commandItemCount,
    maxDepth,
    viewsPerExtension: TREEVIEW_LIMIT_LIMITS.viewsPerExtension,
    titleChars: TREEVIEW_LIMIT_LIMITS.titleChars,
    items: TREEVIEW_LIMIT_LIMITS.items,
    depth: TREEVIEW_LIMIT_LIMITS.depth,
    labelChars: TREEVIEW_LIMIT_LIMITS.labelChars,
    descriptionChars: TREEVIEW_LIMIT_LIMITS.descriptionChars,
    tooltipChars: TREEVIEW_LIMIT_LIMITS.tooltipChars,
    commandArgs: TREEVIEW_LIMIT_LIMITS.commandArgs,
    commandArgChars: TREEVIEW_LIMIT_LIMITS.commandArgChars,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 Webview制限まわりの規則を公開用に整える。 */
function asWebviewLimitRuleInfo(
  rule: WebviewLimitRuleInfo,
): WebviewLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_WEBVIEW_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(0, MAX_WEBVIEW_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 Webview制限まわりの規則の一覧上限を検証する。 */
function webviewLimitRuleListLimit(value: unknown): number {
  if (value === undefined || value === null) {
    return MAX_WEBVIEW_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_WEBVIEW_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `Webview制限まわりの規則の上限は1〜${MAX_WEBVIEW_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 Webview制限まわりの規則の一覧を返す。分類で絞り込める。
 * 💡 参照のみで上限は変更できない。
 */
function getWebviewLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionWebviewLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.webviewLimitInfo",
  );
  const maxResults = webviewLimitRuleListLimit(args.maxResults);
  let category: WebviewLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = WEBVIEW_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(args.category as WebviewLimitCategoryId)
    ) {
      throw new Error("Webview制限まわりの規則の分類が不正です。");
    }
    category = args.category as WebviewLimitCategoryId;
  }
  const filtered = WEBVIEW_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asWebviewLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDでWebview制限まわりの規則1件を返す。未知のIDは null、
 * 💡 形式が不正なIDは拒否する。
 */
function getWebviewLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): WebviewLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.webviewLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_WEBVIEW_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error("Webview制限まわりの規則のIDが不正です。");
  }
  const rule = webviewLimitRuleForId(id.trim());
  return rule === null ? null : asWebviewLimitRuleInfo(rule);
}

/** 💡 Webview制限まわりの形式と上限を返す。 */
function getWebviewLimitFormat(
  entry: RunningExtension,
): ExtensionWebviewLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.webviewLimitInfo",
  );
  return {
    fields: WEBVIEW_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: WEBVIEW_LIMIT_CATEGORY_VALUES.map((value) => ({
      ...value,
    })),
    maxRulesReturned: MAX_WEBVIEW_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_WEBVIEW_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 Webview制限まわりの規則の件数を分類で集計する。 */
function getWebviewLimitCounts(
  entry: RunningExtension,
): ExtensionWebviewLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.webviewLimitInfo",
  );
  const counts: ExtensionWebviewLimitCounts = {
    total: WEBVIEW_LIMIT_RULES.length,
    byCategory: {
      panel: 0, document: 0, message: 0,
      delivery: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of WEBVIEW_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身のWebviewの表示・参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。タイトル・HTML本文・メッセージ本文・
 * 💡 他の拡張の状態は返さない。参照のみで上限は変更できない。
 */
function getWebviewLimitSelf(
  entry: RunningExtension,
): ExtensionWebviewLimitSelfInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.webviewLimitInfo",
  );
  const panels = [...entry.webviewPanels.values()];
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseWebviewInfo: entry.info.capabilities.includes(
      "workbench.webviewInfo",
    ),
    canUseWebviewLimitInfo: entry.info.capabilities.includes(
      "workbench.webviewLimitInfo",
    ),
    ruleCount: WEBVIEW_LIMIT_LIMITS.ruleCount,
    categoryCount: WEBVIEW_LIMIT_LIMITS.categoryCount,
    canCreateWebviewPanel: entry.info.capabilities.includes("webview"),
    panelCount: panels.length,
    visibleCount: panels.filter((panel) => panel.visible).length,
    totalDocumentChars: panels.reduce(
      (sum, panel) => sum + panel.document.length,
      0,
    ),
    panelsPerExtension: WEBVIEW_LIMIT_LIMITS.panelsPerExtension,
    titleChars: WEBVIEW_LIMIT_LIMITS.titleChars,
    htmlChars: WEBVIEW_LIMIT_LIMITS.htmlChars,
    messageChars: WEBVIEW_LIMIT_LIMITS.messageChars,
    messageDepth: WEBVIEW_LIMIT_LIMITS.messageDepth,
    messageKeys: WEBVIEW_LIMIT_LIMITS.messageKeys,
    messageKeyChars: WEBVIEW_LIMIT_LIMITS.messageKeyChars,
    messagesPerWindow: WEBVIEW_LIMIT_LIMITS.messagesPerWindow,
    messageWindowMs: WEBVIEW_LIMIT_LIMITS.messageWindowMs,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

/** 💡 設定・シークレット制限まわりの規則を公開用に整える。 */
function asConfigurationSecretsLimitRuleInfo(
  rule: ConfigurationSecretsLimitRuleInfo,
): ConfigurationSecretsLimitRuleInfo {
  const clean = (value: string): string =>
    sanitizeStatusBarText(
      value,
      MAX_CONFIGURATION_SECRETS_LIMIT_RULE_TEXT_CHARS,
    ).trim();
  return {
    id: rule.id.slice(
      0, MAX_CONFIGURATION_SECRETS_LIMIT_RULE_ID_CHARS),
    title: clean(rule.title),
    description: clean(rule.description),
    category: rule.category,
    pattern: rule.pattern === null ? null : clean(rule.pattern),
    examples: rule.examples.slice(0, 8).map((example) => clean(example)),
    limits: rule.limits.map((limit) => ({ ...limit })),
    fields: rule.fields.map((field) => ({ ...field })),
  };
}

/** 💡 設定・シークレット制限まわりの規則の一覧上限を検証する。 */
function configurationSecretsLimitRuleListLimit(
  value: unknown,
): number {
  if (value === undefined || value === null) {
    return MAX_CONFIGURATION_SECRETS_LIMIT_RULES_RETURNED;
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_CONFIGURATION_SECRETS_LIMIT_RULES_RETURNED
  ) {
    throw new Error(
      `設定・シークレット制限まわりの規則の上限は1〜${MAX_CONFIGURATION_SECRETS_LIMIT_RULES_RETURNED}件で指定してください。`,
    );
  }
  return value;
}

/**
 * 💡 設定・シークレット制限まわりの規則の一覧を返す。
 * 💡 分類で絞り込める。参照のみで上限は変更できない。
 */
function getConfigurationSecretsLimitRules(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ExtensionConfigurationSecretsLimitRuleListResult {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsLimitInfo",
  );
  const maxResults = configurationSecretsLimitRuleListLimit(
    args.maxResults,
  );
  let category: ConfigurationSecretsLimitCategoryId | null = null;
  if (args.category !== undefined && args.category !== null) {
    const allowed = CONFIGURATION_SECRETS_LIMIT_CATEGORY_VALUES.map(
      (value) => value.id,
    );
    if (
      typeof args.category !== "string" ||
      !allowed.includes(
        args.category as ConfigurationSecretsLimitCategoryId)
    ) {
      throw new Error(
        "設定・シークレット制限まわりの規則の分類が不正です。");
    }
    category = args.category as ConfigurationSecretsLimitCategoryId;
  }
  const filtered = CONFIGURATION_SECRETS_LIMIT_RULES.filter(
    (rule) => category === null || rule.category === category,
  ).map((rule) => asConfigurationSecretsLimitRuleInfo(rule));
  return {
    rules: filtered.slice(0, maxResults),
    truncated: filtered.length > maxResults,
    total: filtered.length,
  };
}

/**
 * 💡 IDで設定・シークレット制限まわりの規則1件を返す。
 * 💡 未知のIDは null、形式が不正なIDは拒否する。
 */
function getConfigurationSecretsLimitRule(
  entry: RunningExtension,
  args: Record<string, unknown>,
): ConfigurationSecretsLimitRuleInfo | null {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsLimitInfo",
  );
  const id = args.id;
  if (
    typeof id !== "string" ||
    id.trim() === "" ||
    id.length > MAX_CONFIGURATION_SECRETS_LIMIT_RULE_ID_CHARS ||
    /[\u0000-\u001f\u007f]/.test(id)
  ) {
    throw new Error(
      "設定・シークレット制限まわりの規則のIDが不正です。");
  }
  const rule = configurationSecretsLimitRuleForId(id.trim());
  return rule === null
    ? null
    : asConfigurationSecretsLimitRuleInfo(rule);
}

/** 💡 設定・シークレット制限まわりの形式と上限を返す。 */
function getConfigurationSecretsLimitFormat(
  entry: RunningExtension,
): ExtensionConfigurationSecretsLimitFormatInfo {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsLimitInfo",
  );
  return {
    fields: CONFIGURATION_SECRETS_LIMIT_RULE_FIELDS.map((field) => ({
      ...field,
    })),
    categories: CONFIGURATION_SECRETS_LIMIT_CATEGORY_VALUES.map(
      (value) => ({ ...value }),
    ),
    maxRulesReturned: MAX_CONFIGURATION_SECRETS_LIMIT_RULES_RETURNED,
    maxRuleIdChars: MAX_CONFIGURATION_SECRETS_LIMIT_RULE_ID_CHARS,
  };
}

/** 💡 設定・シークレット制限まわりの規則の件数を分類で集計する。 */
function getConfigurationSecretsLimitCounts(
  entry: RunningExtension,
): ExtensionConfigurationSecretsLimitCounts {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsLimitInfo",
  );
  const counts: ExtensionConfigurationSecretsLimitCounts = {
    total: CONFIGURATION_SECRETS_LIMIT_RULES.length,
    byCategory: {
      configuration: 0, secrets: 0, value: 0,
      key: 0, lifecycle: 0, access: 0,
    },
    totalLimits: 0,
    totalExamples: 0,
  };
  for (const rule of CONFIGURATION_SECRETS_LIMIT_RULES) {
    counts.byCategory[rule.category] += 1;
    counts.totalLimits += rule.limits.length;
    counts.totalExamples += rule.examples.length;
  }
  return counts;
}

/**
 * 💡 この拡張自身の設定・シークレットの参照可否と件数・上限・
 * 💡 宣言・登録の件数を返す。設定値・シークレット値・キー・
 * 💡 他の拡張の状態は返さない。参照のみで上限は変更できない。
 */
async function getConfigurationSecretsLimitSelf(
  entry: RunningExtension,
): Promise<ExtensionConfigurationSecretsLimitSelfInfo> {
  requireWorkbenchInfoOperation(
    entry,
    "workbench.configurationSecretsLimitInfo",
  );
  const counts =
    entry.storage === null
      ? null
      : await entry.storage.counts(entry.key);
  return {
    scope: entry.info.scope,
    ready: entry.ready,
    running: entry.ready,
    hasWorkspace: entry.workspaceRoot !== null,
    canUseConfigurationSecretsInfo: entry.info.capabilities.includes(
      "workbench.configurationSecretsInfo",
    ),
    canUseConfigurationSecretsLimitInfo:
      entry.info.capabilities.includes(
        "workbench.configurationSecretsLimitInfo",
      ),
    ruleCount: CONFIGURATION_SECRETS_LIMIT_LIMITS.ruleCount,
    categoryCount: CONFIGURATION_SECRETS_LIMIT_LIMITS.categoryCount,
    canUseConfiguration:
      entry.info.capabilities.includes("configuration"),
    canUseSecrets: entry.info.capabilities.includes("secrets"),
    storageAvailable: counts !== null,
    cipherAvailable: counts?.cipherAvailable ?? null,
    configurationCount: counts?.configurationCount ?? null,
    secretCount: counts?.secretCount ?? null,
    keyChars: CONFIGURATION_SECRETS_LIMIT_LIMITS.keyChars,
    configurationEntries:
      CONFIGURATION_SECRETS_LIMIT_LIMITS.configurationEntries,
    configurationValueChars:
      CONFIGURATION_SECRETS_LIMIT_LIMITS.configurationValueChars,
    configurationDepth:
      CONFIGURATION_SECRETS_LIMIT_LIMITS.configurationDepth,
    configurationKeysPerLevel:
      CONFIGURATION_SECRETS_LIMIT_LIMITS.configurationKeysPerLevel,
    secretEntries: CONFIGURATION_SECRETS_LIMIT_LIMITS.secretEntries,
    secretValueChars:
      CONFIGURATION_SECRETS_LIMIT_LIMITS.secretValueChars,
    declaredCommandCount: entry.info.commands.length,
    registeredCommandCount: entry.registeredCommands.size,
    capabilityCount: entry.info.capabilities.length,
  };
}

async function handleApiCall(
  entry: RunningExtension,
  method: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (method) {
    case "log": {
      pushLog(entry, String(args.text ?? ""));
      return null;
    }
    case "timer": {
      const ms = Math.max(
        0,
        Math.min(Number(args.ms) || 0, ISOLATION_LIMITS.timerMaxMs),
      );
      await new Promise((resolve) => setTimeout(resolve, ms));
      return null;
    }
    case "commands.registered": {
      const command = String(args.command ?? "");
      if (
        !entry.info.capabilities.includes("commands") ||
        !entry.info.commands.some((declared) => declared.command === command)
      ) {
        throw new Error(
          `宣言されていないコマンドの登録を拒否しました: ${command}`,
        );
      }
      entry.registeredCommands.add(command);
      return null;
    }
    case "notify": {
      requireCapability(entry, "notifications");
      const severity =
        args.severity === "warning" || args.severity === "error"
          ? args.severity
          : "information";
      const message = String(args.message ?? "").slice(
        0,
        MAX_NOTIFICATION_CHARS,
      );
      const actions = asNotificationActions(entry, args.actions);
      if (actions.length === 0) {
        entry.onNotification({
          id: 0,
          extensionId: entry.info.id,
          scope: entry.info.scope,
          severity,
          message,
          actions,
        });
        return null;
      }
      if (
        entry.pendingNotifications.size >=
        MAX_PENDING_NOTIFICATIONS_PER_EXTENSION
      ) {
        throw new Error(
          `ボタン付き通知は拡張ごとに最大 ${MAX_PENDING_NOTIFICATIONS_PER_EXTENSION} 件までです。`,
        );
      }
      const id = nextNotificationId;
      nextNotificationId += 1;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          settleNotification(entry, id, null);
        }, NOTIFICATION_TIMEOUT_MS);
        timer.unref();
        entry.pendingNotifications.set(id, { actions, resolve, timer });
        try {
          entry.onNotification({
            id,
            extensionId: entry.info.id,
            scope: entry.info.scope,
            severity,
            message,
            actions,
          });
        } catch {
          settleNotification(entry, id, null);
        }
      });
    }
    case "output.create": {
      requireCapability(entry, "output");
      if (
        entry.outputChannels.size >= MAX_OUTPUT_CHANNELS_PER_EXTENSION
      ) {
        throw new Error(
          `出力チャンネルは拡張ごとに最大 ${MAX_OUTPUT_CHANNELS_PER_EXTENSION} 個までです。`,
        );
      }
      const requested = sanitizeStatusBarText(
        args.name,
        MAX_OUTPUT_NAME_CHARS,
      ).trim();
      const id = `output-${entry.nextOutputId}`;
      entry.nextOutputId += 1;
      const channel: ExtensionOutputChannel = {
        id,
        name: requested === "" ? entry.info.id : requested,
        text: "",
        visible: false,
      };
      entry.outputChannels.set(id, channel);
      notifyOutputChange(entry);
      return { id: channel.id, name: channel.name };
    }
    case "output.append": {
      requireCapability(entry, "output");
      const channel = requireOwnedOutputChannel(entry, args.id);
      const text = sanitizeOutputText(args.text);
      if (text.length > MAX_OUTPUT_APPEND_CHARS) {
        throw new Error("出力チャンネルへ書く文字列が長すぎます。");
      }
      channel.text = trimOutputText(
        channel.text + text + (args.newLine === true ? "\n" : ""),
      );
      notifyOutputChange(entry);
      return true;
    }
    case "output.clear": {
      requireCapability(entry, "output");
      const channel = requireOwnedOutputChannel(entry, args.id);
      channel.text = "";
      notifyOutputChange(entry);
      return true;
    }
    case "output.show":
    case "output.hide": {
      requireCapability(entry, "output");
      const channel = requireOwnedOutputChannel(entry, args.id);
      channel.visible = method === "output.show";
      notifyOutputChange(entry);
      return true;
    }
    case "output.dispose": {
      requireCapability(entry, "output");
      const channel = requireOwnedOutputChannel(entry, args.id);
      entry.outputChannels.delete(channel.id);
      notifyOutputChange(entry);
      return true;
    }
    case "treeview.create": {
      requireCapability(entry, "treeview");
      if (entry.treeViews.size >= MAX_TREE_VIEWS_PER_EXTENSION) {
        throw new Error(
          `ツリービューは拡張ごとに最大 ${MAX_TREE_VIEWS_PER_EXTENSION} 個までです。`,
        );
      }
      const requested = sanitizeStatusBarText(
        args.title,
        MAX_TREE_TITLE_CHARS,
      ).trim();
      const id = `tree-${entry.nextTreeViewId}`;
      entry.nextTreeViewId += 1;
      const view: StoredExtensionTreeView = {
        id,
        title: requested === "" ? entry.info.id : requested,
        visible: true,
        items: asTreeItems(entry, args.items ?? []),
      };
      entry.treeViews.set(id, view);
      notifyTreeViewChange(entry);
      return { id: view.id, title: view.title };
    }
    case "treeview.update": {
      requireCapability(entry, "treeview");
      const view = requireOwnedTreeView(entry, args.id);
      if (args.title !== undefined) {
        const requested = sanitizeStatusBarText(
          args.title,
          MAX_TREE_TITLE_CHARS,
        ).trim();
        view.title = requested === "" ? entry.info.id : requested;
      }
      if (args.items !== undefined) {
        view.items = asTreeItems(entry, args.items);
      }
      notifyTreeViewChange(entry);
      return publicTreeView(view);
    }
    case "treeview.show":
    case "treeview.hide": {
      requireCapability(entry, "treeview");
      const view = requireOwnedTreeView(entry, args.id);
      view.visible = method === "treeview.show";
      notifyTreeViewChange(entry);
      return true;
    }
    case "treeview.dispose": {
      requireCapability(entry, "treeview");
      const view = requireOwnedTreeView(entry, args.id);
      entry.treeViews.delete(view.id);
      notifyTreeViewChange(entry);
      return true;
    }
    case "webview.create": {
      requireCapability(entry, "webview");
      if (
        entry.webviewPanels.size >= MAX_WEBVIEW_PANELS_PER_EXTENSION
      ) {
        throw new Error(
          `Webview パネルは拡張ごとに最大 ${MAX_WEBVIEW_PANELS_PER_EXTENSION} 個までです。`,
        );
      }
      const requested = sanitizeStatusBarText(
        args.title,
        MAX_WEBVIEW_TITLE_CHARS,
      ).trim();
      const title = requested === "" ? entry.info.id : requested;
      const panel: ExtensionWebviewPanel = {
        id: `webview-${entry.nextWebviewId}`,
        title,
        visible: true,
        document: asWebviewDocument(title, args.html ?? ""),
      };
      entry.nextWebviewId += 1;
      entry.webviewPanels.set(panel.id, panel);
      notifyWebviewChange(entry);
      return { id: panel.id, title: panel.title };
    }
    case "webview.update": {
      requireCapability(entry, "webview");
      const panel = requireOwnedWebviewPanel(entry, args.id);
      if (args.title !== undefined) {
        const requested = sanitizeStatusBarText(
          args.title,
          MAX_WEBVIEW_TITLE_CHARS,
        ).trim();
        panel.title = requested === "" ? entry.info.id : requested;
      }
      if (args.html !== undefined) {
        panel.document = asWebviewDocument(panel.title, args.html);
      }
      notifyWebviewChange(entry);
      return { id: panel.id, title: panel.title };
    }
    case "webview.show":
    case "webview.hide": {
      requireCapability(entry, "webview");
      const panel = requireOwnedWebviewPanel(entry, args.id);
      panel.visible = method === "webview.show";
      notifyWebviewChange(entry);
      return true;
    }
    case "webview.postMessage": {
      requireCapability(entry, "webview");
      const panel = requireOwnedWebviewPanel(entry, args.id);
      if (!panel.visible) {
        throw new Error("非表示の Webview パネルへは送信できません。");
      }
      const message = asWebviewMessage(args.message ?? null);
      entry.onWebviewMessage({
        extensionId: entry.info.id,
        scope: entry.info.scope,
        panelId: panel.id,
        message,
      });
      return true;
    }
    case "webview.dispose": {
      requireCapability(entry, "webview");
      const panel = requireOwnedWebviewPanel(entry, args.id);
      entry.webviewPanels.delete(panel.id);
      entry.webviewMessageTimes.delete(panel.id);
      notifyWebviewChange(entry);
      return true;
    }
    case "workspace.readFile": {
      requireCapability(entry, "workspace.read");
      const snapshot = await readWorkspaceFile(
        requireWorkspaceRoot(entry),
        String(args.relativePath ?? ""),
      );
      return snapshot.content;
    }
    case "workspace.writeFile": {
      requireCapability(entry, "workspace.write");
      const content = String(args.content ?? "");
      if (content.length > MAX_WRITE_CHARS) {
        throw new Error("書き込む内容が大きすぎます。");
      }
      const relativePath = String(args.relativePath ?? "");
      await writeWorkspaceFile(
        requireWorkspaceRoot(entry),
        relativePath,
        content,
      );
      emitExtensionEvent(entry.ownerId, {
        type: "didSaveTextDocument",
        relativePath,
      });
      return { relativePath };
    }
    case "workspace.listFiles": {
      requireCapability(entry, "workspace.read");
      return listWorkspaceFiles(requireWorkspaceRoot(entry));
    }
    case "terminal.create": {
      requireCapability(entry, "terminal.create");
      const workspaceRoot = requireWorkspaceRoot(entry);
      const services = requireServices(entry);
      if (entry.terminals.size >= MAX_TERMINALS_PER_EXTENSION) {
        throw new Error(
          `ターミナルは拡張ごとに最大 ${MAX_TERMINALS_PER_EXTENSION} 個までです。`,
        );
      }
      const requested = String(args.name ?? "").trim();
      const name = (requested === "" ? entry.info.id : requested).slice(
        0,
        MAX_TERMINAL_NAME_CHARS,
      );
      // 💡 シェル自体は本体と同じ候補から Main が選び、拡張は
      // 💡 コマンド名も引数も指定できない（shell: false の方針を維持）。
      let terminalId: string | null = null;
      const created = await services.createTerminal({
        name,
        extensionId: entry.info.id,
        scope: entry.info.scope,
        workspaceRoot,
        onData: (text) => pushLog(entry, `[terminal:${name}] ${text}`),
        onExit: () => {
          if (terminalId !== null) entry.terminals.delete(terminalId);
        },
      });
      terminalId = created.id;
      const info: ExtensionTerminalInfo = { ...created, name };
      entry.terminals.set(info.id, info);
      return info;
    }
    case "terminal.sendText": {
      requireCapability(entry, "terminal.create");
      const services = requireServices(entry);
      const terminal = requireOwnedTerminal(entry, args.id);
      const text = String(args.text ?? "");
      if (text.length > MAX_TERMINAL_TEXT_CHARS) {
        throw new Error("ターミナルへ送る文字列が長すぎます。");
      }
      const addNewLine = args.addNewLine !== false;
      const data = addNewLine
        ? text + (terminal.mode === "pty" ? "\r" : "\n")
        : text;
      return services.writeTerminal(terminal.id, data);
    }
    case "terminal.dispose": {
      requireCapability(entry, "terminal.create");
      const services = requireServices(entry);
      const terminal = requireOwnedTerminal(entry, args.id);
      entry.terminals.delete(terminal.id);
      return services.disposeTerminal(terminal.id);
    }
    case "debug.start": {
      requireCapability(entry, "debug.start");
      const workspaceRoot = requireWorkspaceRoot(entry);
      const services = requireServices(entry);
      const relativePath = String(args.relativePath ?? "");
      if (relativePath === "" || relativePath.length > MAX_PATH_CHARS) {
        throw new Error("デバッグ対象のパスが不正です。");
      }
      const breakpoints = asBreakpoints(args.breakpoints);
      // 💡 後端の選択と境界検証は本体のデバッグ開始と同じ経路を通す。
      const result = await services.startDebugging({
        workspaceRoot,
        relativePath,
        breakpoints,
      });
      entry.debugging = true;
      return { relativePath, backend: result.backend };
    }
    case "debug.stop": {
      requireCapability(entry, "debug.start");
      const services = requireServices(entry);
      // 💡 自分が開始したセッションだけを止められる。
      if (!entry.debugging) return false;
      entry.debugging = false;
      return services.stopDebugging();
    }
    case "events.subscribe": {
      requireCapability(entry, "workspace.events");
      const eventType = asExtensionEventType(args.eventType);
      const count = entry.eventSubscriptions.get(eventType) ?? 0;
      if (count >= MAX_EVENT_SUBSCRIPTIONS_PER_TYPE) {
        throw new Error("イベント購読が多すぎます。");
      }
      entry.eventSubscriptions.set(eventType, count + 1);
      return null;
    }
    case "events.unsubscribe": {
      requireCapability(entry, "workspace.events");
      const eventType = asExtensionEventType(args.eventType);
      const count = entry.eventSubscriptions.get(eventType) ?? 0;
      if (count <= 1) entry.eventSubscriptions.delete(eventType);
      else entry.eventSubscriptions.set(eventType, count - 1);
      return null;
    }
    case "statusbar.create": {
      requireCapability(entry, "statusbar");
      if (
        entry.statusBarItems.size >= MAX_STATUS_BAR_ITEMS_PER_EXTENSION
      ) {
        throw new Error(
          `ステータスバー項目は拡張ごとに最大 ${MAX_STATUS_BAR_ITEMS_PER_EXTENSION} 個までです。`,
        );
      }
      const id = `status-${entry.nextStatusBarId}`;
      entry.nextStatusBarId += 1;
      const item: ExtensionStatusBarItem = {
        id,
        text: sanitizeStatusBarText(args.text, MAX_STATUS_BAR_TEXT_CHARS),
        tooltip: sanitizeStatusBarText(
          args.tooltip,
          MAX_STATUS_BAR_TOOLTIP_CHARS,
        ),
        visible: true,
        command: asStatusBarCommand(entry, args.command),
      };
      entry.statusBarItems.set(id, item);
      notifyStatusBarChange(entry);
      return { ...item };
    }
    case "statusbar.update": {
      requireCapability(entry, "statusbar");
      const item = requireOwnedStatusBarItem(entry, args.id);
      if (args.text !== undefined) {
        item.text = sanitizeStatusBarText(
          args.text,
          MAX_STATUS_BAR_TEXT_CHARS,
        );
      }
      if (args.tooltip !== undefined) {
        item.tooltip = sanitizeStatusBarText(
          args.tooltip,
          MAX_STATUS_BAR_TOOLTIP_CHARS,
        );
      }
      if (args.command !== undefined) {
        item.command = asStatusBarCommand(entry, args.command);
      }
      if (args.visible !== undefined) {
        if (typeof args.visible !== "boolean") {
          throw new Error("ステータスバー項目の表示指定が不正です。");
        }
        item.visible = args.visible;
      }
      notifyStatusBarChange(entry);
      return { ...item };
    }
    case "statusbar.dispose": {
      requireCapability(entry, "statusbar");
      const item = requireOwnedStatusBarItem(entry, args.id);
      entry.statusBarItems.delete(item.id);
      notifyStatusBarChange(entry);
      return true;
    }
    case "quickpick.show": {
      requireCapability(entry, "quickpick");
      if (entry.onQuickPick === null) {
        throw new Error("この環境ではクイックピックを利用できません。");
      }
      // 💡 同じウィンドウではモーダルを同時に1件だけ表示する。
      if (modalBusy(entry.ownerId)) {
        throw new Error("クイックピックが既に表示されています。");
      }
      const items = asQuickPickItems(args.items);
      if (
        args.canPickMany !== undefined &&
        typeof args.canPickMany !== "boolean"
      ) {
        throw new Error("クイックピックの canPickMany が不正です。");
      }
      const canPickMany = args.canPickMany === true;
      const requestId = nextQuickPickRequestId;
      nextQuickPickRequestId += 1;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          settleQuickPick(entry, null);
        }, QUICK_PICK_TIMEOUT_MS);
        timer.unref();
        entry.pendingQuickPick = {
          requestId,
          canPickMany,
          items,
          resolve,
          timer,
        };
        try {
          entry.onQuickPick?.({
            requestId,
            extensionId: entry.info.id,
            scope: entry.info.scope,
            placeHolder: sanitizeStatusBarText(
              args.placeHolder,
              MAX_QUICK_PICK_PLACEHOLDER_CHARS,
            ),
            canPickMany,
            // 💡 value は Main 側だけに保持し、表示用だけを渡す。
            items: items.map(({ label, description, detail }) => ({
              label,
              description,
              detail,
            })),
          });
        } catch {
          settleQuickPick(entry, null);
        }
      });
    }
    case "inputbox.show": {
      requireCapability(entry, "inputbox");
      if (entry.onInputBox === null) {
        throw new Error("この環境では入力ボックスを利用できません。");
      }
      if (modalBusy(entry.ownerId)) {
        throw new Error("入力ボックスが既に表示されています。");
      }
      if (
        args.password !== undefined &&
        typeof args.password !== "boolean"
      ) {
        throw new Error("入力ボックスの password が不正です。");
      }
      const initialValue = String(args.value ?? "");
      if (initialValue.length > MAX_INPUT_BOX_VALUE_CHARS) {
        throw new Error("入力ボックスの初期値が長すぎます。");
      }
      const requestId = nextInputBoxRequestId;
      nextInputBoxRequestId += 1;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          settleInputBox(entry, null);
        }, INPUT_BOX_TIMEOUT_MS);
        timer.unref();
        entry.pendingInputBox = {
          requestId,
          password: args.password === true,
          resolve,
          timer,
        };
        try {
          entry.onInputBox?.({
            requestId,
            extensionId: entry.info.id,
            scope: entry.info.scope,
            prompt: sanitizeStatusBarText(
              args.prompt,
              MAX_INPUT_BOX_PROMPT_CHARS,
            ),
            placeHolder: sanitizeStatusBarText(
              args.placeHolder,
              MAX_INPUT_BOX_PLACEHOLDER_CHARS,
            ),
            value: initialValue,
            password: args.password === true,
          });
        } catch {
          settleInputBox(entry, null);
        }
      });
    }
    case "progress.start": {
      requireCapability(entry, "progress");
      if (entry.onProgress === null) {
        throw new Error("この環境では進捗表示を利用できません。");
      }
      if (entry.progressItems.size >= MAX_PROGRESS_ITEMS_PER_EXTENSION) {
        throw new Error(
          `進捗表示は拡張ごとに最大 ${MAX_PROGRESS_ITEMS_PER_EXTENSION} 件までです。`,
        );
      }
      if (
        args.cancellable !== undefined &&
        typeof args.cancellable !== "boolean"
      ) {
        throw new Error("進捗表示の cancellable が不正です。");
      }
      const id = nextProgressId;
      nextProgressId += 1;
      const item: ExtensionProgressItem = {
        id,
        extensionId: entry.info.id,
        scope: entry.info.scope,
        title: sanitizeStatusBarText(args.title, MAX_PROGRESS_TITLE_CHARS),
        message: "",
        percent: null,
        cancellable: args.cancellable === true,
        cancelled: false,
      };
      entry.progressItems.set(id, item);
      notifyProgress(entry.ownerId);
      return { id };
    }
    case "progress.report": {
      requireCapability(entry, "progress");
      const item = requireOwnedProgress(entry, args.id);
      if (args.message !== undefined) {
        item.message = sanitizeStatusBarText(
          args.message,
          MAX_PROGRESS_MESSAGE_CHARS,
        );
      }
      if (args.increment !== undefined) {
        if (
          typeof args.increment !== "number" ||
          !Number.isFinite(args.increment) ||
          args.increment < 0 ||
          args.increment > 100
        ) {
          throw new Error("進捗表示の increment が不正です。");
        }
        item.percent = Math.min(
          100,
          (item.percent ?? 0) + args.increment,
        );
      }
      notifyProgress(entry.ownerId);
      return { ...item };
    }
    case "progress.end": {
      requireCapability(entry, "progress");
      const item = requireOwnedProgress(entry, args.id);
      entry.progressItems.delete(item.id);
      notifyProgress(entry.ownerId);
      return true;
    }
    case "configuration.get": {
      requireCapability(entry, "configuration");
      const storage = requireStorage(entry);
      const key = asExtensionStorageKey(args.key, "設定");
      const result = await storage.getConfiguration(entry.key, key);
      // 💡 未設定は found=false で伝え、既定値はホスト側で当てる。
      return result;
    }
    case "configuration.update": {
      requireCapability(entry, "configuration");
      const storage = requireStorage(entry);
      const key = asExtensionStorageKey(args.key, "設定");
      if (args.remove !== undefined && typeof args.remove !== "boolean") {
        throw new Error("設定の削除指定が不正です。");
      }
      return storage.updateConfiguration(
        entry.key,
        key,
        args.value ?? null,
        args.remove === true,
      );
    }
    case "configuration.has": {
      requireCapability(entry, "configuration");
      const storage = requireStorage(entry);
      const key = asExtensionStorageKey(args.key, "設定");
      return storage.hasConfiguration(entry.key, key);
    }
    case "configuration.keys": {
      requireCapability(entry, "configuration");
      const storage = requireStorage(entry);
      const prefix =
        args.prefix === undefined || args.prefix === ""
          ? ""
          : asExtensionStorageKey(args.prefix, "設定");
      return storage.configurationKeys(entry.key, prefix);
    }
    case "secrets.get": {
      requireCapability(entry, "secrets");
      const storage = requireStorage(entry);
      const key = asExtensionStorageKey(args.key, "秘密情報");
      // 💡 値は要求した拡張だけへ返し、ログ・画面へは出さない。
      return storage.getSecret(entry.key, key);
    }
    case "secrets.store": {
      requireCapability(entry, "secrets");
      const storage = requireStorage(entry);
      const key = asExtensionStorageKey(args.key, "秘密情報");
      if (typeof args.value !== "string") {
        throw new Error("秘密情報の値は文字列で指定してください。");
      }
      return storage.storeSecret(entry.key, key, args.value);
    }
    case "secrets.delete": {
      requireCapability(entry, "secrets");
      const storage = requireStorage(entry);
      const key = asExtensionStorageKey(args.key, "秘密情報");
      return storage.deleteSecret(entry.key, key);
    }
    case "workspace.createFileWatcher": {
      requireCapability(entry, "workspace.watch");
      requireWorkspaceRoot(entry);
      if (entry.fileWatchers.size >= MAX_FILE_WATCHERS_PER_EXTENSION) {
        throw new Error(
          `ファイル監視は拡張ごとに最大 ${MAX_FILE_WATCHERS_PER_EXTENSION} 個までです。`,
        );
      }
      for (const flag of ["ignoreCreate", "ignoreChange", "ignoreDelete"]) {
        if (args[flag] !== undefined && typeof args[flag] !== "boolean") {
          throw new Error("ファイル監視の除外指定が不正です。");
        }
      }
      const { pattern, matcher } = asGlobMatcher(args.pattern);
      const watcher: StoredExtensionFileWatcher = {
        id: `watcher-${entry.nextFileWatcherId}`,
        pattern,
        matcher,
        ignoreCreate: args.ignoreCreate === true,
        ignoreChange: args.ignoreChange === true,
        ignoreDelete: args.ignoreDelete === true,
        eventTimes: [],
      };
      entry.nextFileWatcherId += 1;
      entry.fileWatchers.set(watcher.id, watcher);
      return { id: watcher.id, pattern: watcher.pattern };
    }
    case "workspace.disposeFileWatcher": {
      requireCapability(entry, "workspace.watch");
      const watcher = requireOwnedFileWatcher(entry, args.id);
      entry.fileWatchers.delete(watcher.id);
      return true;
    }
    case "workspace.findFiles": {
      requireCapability(entry, "workspace.search");
      const root = requireWorkspaceRoot(entry);
      const { matcher } = asGlobMatcher(args.pattern);
      const maxResults = asMaxResults(args.maxResults);
      const files = await listWorkspaceFiles(root);
      return files.filter((file) => matcher.test(file)).slice(0, maxResults);
    }
    case "workspace.searchText": {
      requireCapability(entry, "workspace.search");
      const root = requireWorkspaceRoot(entry);
      if (
        typeof args.query !== "string" ||
        args.query === "" ||
        args.query.length > MAX_SEARCH_QUERY_CHARS ||
        args.query.includes("\0")
      ) {
        throw new Error(
          `検索文字列は1〜${MAX_SEARCH_QUERY_CHARS}文字で指定してください。`,
        );
      }
      for (const flag of ["caseSensitive", "regex"]) {
        if (args[flag] !== undefined && typeof args[flag] !== "boolean") {
          throw new Error("検索オプションが不正です。");
        }
      }
      const maxResults = asMaxResults(args.maxResults);
      const include =
        args.includePattern === undefined || args.includePattern === null
          ? null
          : asGlobMatcher(args.includePattern).matcher;
      if (args.regex === true) {
        try {
          new RegExp(args.query);
        } catch {
          throw new Error("検索の正規表現が不正です。");
        }
      }
      const now = Date.now();
      entry.searchTimes = entry.searchTimes.filter(
        (time) => now - time < SEARCH_WINDOW_MS,
      );
      if (entry.searchTimes.length >= MAX_SEARCHES_PER_WINDOW) {
        throw new Error("検索が頻繁すぎます。少し待ってから実行してください。");
      }
      entry.searchTimes.push(now);
      const result = await searchWorkspace(root, args.query, {
        caseSensitive: args.caseSensitive === true,
        regex: args.regex === true,
      });
      const filtered =
        include === null
          ? result.matches
          : result.matches.filter((match) => include.test(match.relativePath));
      const matches = filtered.slice(0, maxResults).map((match) => ({
        relativePath: match.relativePath,
        line: match.line,
        column: match.column,
        lineText: match.lineText.slice(0, MAX_SEARCH_LINE_CHARS),
      }));
      return {
        matches,
        truncated: result.truncated || filtered.length > matches.length,
        filesSearched: result.filesSearched,
      };
    }
    case "diagnostics.create": {
      requireCapability(entry, "diagnostics");
      requireWorkspaceRoot(entry);
      if (
        entry.diagnosticCollections.size >=
        MAX_DIAGNOSTIC_COLLECTIONS_PER_EXTENSION
      ) {
        throw new Error(
          `診断コレクションは拡張ごとに最大 ${MAX_DIAGNOSTIC_COLLECTIONS_PER_EXTENSION} 個までです。`,
        );
      }
      const requested = sanitizeStatusBarText(
        args.name,
        MAX_DIAGNOSTIC_NAME_CHARS,
      ).trim();
      const collection: ExtensionDiagnosticCollection = {
        id: `diagnostics-${entry.nextDiagnosticsId}`,
        name: requested === "" ? entry.info.id : requested,
        diagnostics: [],
      };
      entry.nextDiagnosticsId += 1;
      entry.diagnosticCollections.set(collection.id, collection);
      notifyDiagnosticsChange(entry);
      return { id: collection.id, name: collection.name };
    }
    case "diagnostics.set": {
      requireCapability(entry, "diagnostics");
      const collection = requireOwnedDiagnosticCollection(entry, args.id);
      const relativePath = await asDiagnosticRelativePath(
        entry,
        args.relativePath,
      );
      const next = asDiagnostics(collection, relativePath, args.diagnostics);
      const kept = collection.diagnostics.filter(
        (item) => item.relativePath !== relativePath,
      );
      if (kept.length + next.length > MAX_DIAGNOSTICS_PER_COLLECTION) {
        throw new Error(
          `診断情報はコレクションごとに最大 ${MAX_DIAGNOSTICS_PER_COLLECTION} 件までです。`,
        );
      }
      collection.diagnostics = [...kept, ...next];
      notifyDiagnosticsChange(entry);
      return true;
    }
    case "diagnostics.get": {
      requireCapability(entry, "diagnostics");
      const collection = requireOwnedDiagnosticCollection(entry, args.id);
      const relativePath = await asDiagnosticRelativePath(
        entry,
        args.relativePath,
      );
      return collection.diagnostics
        .filter((item) => item.relativePath === relativePath)
        .map((item) => ({ ...item }));
    }
    case "diagnostics.has": {
      requireCapability(entry, "diagnostics");
      const collection = requireOwnedDiagnosticCollection(entry, args.id);
      const relativePath = await asDiagnosticRelativePath(
        entry,
        args.relativePath,
      );
      return collection.diagnostics.some(
        (item) => item.relativePath === relativePath,
      );
    }
    case "diagnostics.delete": {
      requireCapability(entry, "diagnostics");
      const collection = requireOwnedDiagnosticCollection(entry, args.id);
      const relativePath = await asDiagnosticRelativePath(
        entry,
        args.relativePath,
      );
      const before = collection.diagnostics.length;
      collection.diagnostics = collection.diagnostics.filter(
        (item) => item.relativePath !== relativePath,
      );
      notifyDiagnosticsChange(entry);
      return collection.diagnostics.length !== before;
    }
    case "diagnostics.clear": {
      requireCapability(entry, "diagnostics");
      const collection = requireOwnedDiagnosticCollection(entry, args.id);
      collection.diagnostics = [];
      notifyDiagnosticsChange(entry);
      return true;
    }
    case "diagnostics.dispose": {
      requireCapability(entry, "diagnostics");
      const collection = requireOwnedDiagnosticCollection(entry, args.id);
      entry.diagnosticCollections.delete(collection.id);
      notifyDiagnosticsChange(entry);
      return true;
    }
    case "languages.registerProvider": {
      requireCapability(entry, "languages");
      requireWorkspaceRoot(entry);
      if (
        entry.languageProviders.size >= MAX_LANGUAGE_PROVIDERS_PER_EXTENSION
      ) {
        throw new Error(
          `言語機能プロバイダーは拡張ごとに最大 ${MAX_LANGUAGE_PROVIDERS_PER_EXTENSION} 個までです。`,
        );
      }
      const provider: ExtensionLanguageProvider = {
        id: `language-${entry.nextLanguageProviderId}`,
        kind: asLanguageProviderKind(args.kind),
        languages: asLanguageIds(args.languages),
        triggerCharacters: asTriggerCharacters(args.triggerCharacters),
      };
      entry.nextLanguageProviderId += 1;
      entry.languageProviders.set(provider.id, provider);
      notifyLanguageProvidersChange(entry);
      return { ...provider };
    }
    case "languages.disposeProvider": {
      requireCapability(entry, "languages");
      const provider = requireOwnedLanguageProvider(entry, args.id);
      entry.languageProviders.delete(provider.id);
      notifyLanguageProvidersChange(entry);
      return true;
    }
    case "tasks.registerProvider": {
      requireCapability(entry, "tasks");
      requireWorkspaceRoot(entry);
      if (entry.taskProviders.size >= MAX_TASK_PROVIDERS_PER_EXTENSION) {
        throw new Error(
          `タスクプロバイダーは拡張ごとに最大 ${MAX_TASK_PROVIDERS_PER_EXTENSION} 個までです。`,
        );
      }
      const provider: ExtensionTaskProvider = {
        id: `task-provider-${entry.nextTaskProviderId}`,
        type: asTaskType(args.type),
      };
      entry.nextTaskProviderId += 1;
      entry.taskProviders.set(provider.id, provider);
      notifyTaskProvidersChange(entry);
      return { ...provider };
    }
    case "tasks.disposeProvider": {
      requireCapability(entry, "tasks");
      const provider = requireOwnedTaskProvider(entry, args.id);
      entry.taskProviders.delete(provider.id);
      for (const [taskId] of entry.providedTasks) {
        if (taskId.startsWith(`${provider.id}-`)) {
          entry.providedTasks.delete(taskId);
        }
      }
      notifyTaskProvidersChange(entry);
      return true;
    }
    case "debug.registerConfigurationProvider": {
      requireCapability(entry, "debug.configurations");
      requireWorkspaceRoot(entry);
      if (
        entry.debugConfigurationProviders.size >=
        MAX_DEBUG_CONFIGURATION_PROVIDERS_PER_EXTENSION
      ) {
        throw new Error(
          `デバッグ構成プロバイダーは拡張ごとに最大 ${MAX_DEBUG_CONFIGURATION_PROVIDERS_PER_EXTENSION} 個までです。`,
        );
      }
      const provider: ExtensionDebugConfigurationProvider = {
        id: `debug-configuration-provider-${entry.nextDebugConfigurationProviderId}`,
        type: asDebugConfigurationType(args.type),
      };
      entry.nextDebugConfigurationProviderId += 1;
      entry.debugConfigurationProviders.set(provider.id, provider);
      notifyDebugConfigurationProvidersChange(entry);
      return { ...provider };
    }
    case "debug.disposeConfigurationProvider": {
      requireCapability(entry, "debug.configurations");
      const provider = requireOwnedDebugConfigurationProvider(entry, args.id);
      entry.debugConfigurationProviders.delete(provider.id);
      for (const [configurationId] of entry.providedDebugConfigurations) {
        if (configurationId.startsWith(`${provider.id}-`)) {
          entry.providedDebugConfigurations.delete(configurationId);
        }
      }
      notifyDebugConfigurationProvidersChange(entry);
      return true;
    }
    case "snippets.register": {
      requireCapability(entry, "snippets");
      if (
        entry.snippetRegistrations.size >=
        MAX_SNIPPET_REGISTRATIONS_PER_EXTENSION
      ) {
        throw new Error(
          `スニペットの登録は拡張ごとに最大 ${MAX_SNIPPET_REGISTRATIONS_PER_EXTENSION} 件までです。`,
        );
      }
      const snippets = asSnippets(args.snippets);
      const total = [...entry.snippetRegistrations.values()].reduce(
        (sum, registration) => sum + registration.snippets.length,
        snippets.length,
      );
      if (total > MAX_SNIPPETS_PER_EXTENSION) {
        throw new Error(
          `スニペットは拡張ごとに合計最大 ${MAX_SNIPPETS_PER_EXTENSION} 件までです。`,
        );
      }
      const registration: ExtensionSnippetRegistration = {
        id: `snippets-${entry.nextSnippetRegistrationId}`,
        languages: asLanguageIds(args.languages),
        snippets,
      };
      entry.nextSnippetRegistrationId += 1;
      entry.snippetRegistrations.set(registration.id, registration);
      notifySnippetsChange(entry);
      return {
        ...registration,
        languages: [...registration.languages],
        snippets: registration.snippets.map((snippet) => ({
          ...snippet,
        })),
      };
    }
    case "snippets.dispose": {
      requireCapability(entry, "snippets");
      const registration = requireOwnedSnippetRegistration(entry, args.id);
      entry.snippetRegistrations.delete(registration.id);
      notifySnippetsChange(entry);
      return true;
    }
    case "keybindings.register": {
      requireCapability(entry, "keybindings");
      if (
        entry.keybindingRegistrations.size >=
        MAX_KEYBINDING_REGISTRATIONS_PER_EXTENSION
      ) {
        throw new Error(
          `キーバインドの登録は拡張ごとに最大 ${MAX_KEYBINDING_REGISTRATIONS_PER_EXTENSION} 件までです。`,
        );
      }
      const id = `keybindings-${entry.nextKeybindingRegistrationId}`;
      const bindings = asKeybindings(entry, args.bindings, id);
      const total = [...entry.keybindingRegistrations.values()].reduce(
        (sum, registration) => sum + registration.bindings.length,
        bindings.length,
      );
      if (total > MAX_KEYBINDINGS_PER_EXTENSION) {
        throw new Error(
          `キーバインドは拡張ごとに合計最大 ${MAX_KEYBINDINGS_PER_EXTENSION} 件までです。`,
        );
      }
      const registration: StoredExtensionKeybindingRegistration = {
        id,
        bindings,
      };
      entry.nextKeybindingRegistrationId += 1;
      entry.keybindingRegistrations.set(registration.id, registration);
      notifyKeybindingsChange(entry);
      return publicKeybindingRegistration(registration);
    }
    case "keybindings.dispose": {
      requireCapability(entry, "keybindings");
      const registration = requireOwnedKeybindingRegistration(
        entry,
        args.id,
      );
      entry.keybindingRegistrations.delete(registration.id);
      notifyKeybindingsChange(entry);
      return true;
    }
    case "themes.registerColorThemes": {
      requireCapability(entry, "themes");
      if (
        entry.colorThemeRegistrations.size >=
        MAX_THEME_REGISTRATIONS_PER_EXTENSION
      ) {
        throw new Error(
          `カラーテーマの登録は拡張ごとに最大 ${MAX_THEME_REGISTRATIONS_PER_EXTENSION} 件までです。`,
        );
      }
      const themes = asColorThemes(entry, args.themes);
      const total = [...entry.colorThemeRegistrations.values()].reduce(
        (sum, registration) => sum + registration.themes.length,
        themes.length,
      );
      if (total > MAX_THEMES_PER_EXTENSION) {
        throw new Error(
          `カラーテーマは拡張ごとに合計最大 ${MAX_THEMES_PER_EXTENSION} 件までです。`,
        );
      }
      const registration: ExtensionColorThemeRegistration = {
        id: `color-themes-${entry.nextColorThemeRegistrationId}`,
        themes,
      };
      entry.nextColorThemeRegistrationId += 1;
      entry.colorThemeRegistrations.set(registration.id, registration);
      notifyColorThemesChange(entry);
      return publicColorThemeRegistration(registration);
    }
    case "themes.disposeColorThemes": {
      requireCapability(entry, "themes");
      const registration = requireOwnedColorThemeRegistration(entry, args.id);
      entry.colorThemeRegistrations.delete(registration.id);
      notifyColorThemesChange(entry);
      return true;
    }
    case "icons.registerFileIconThemes": {
      requireCapability(entry, "icons");
      if (
        entry.iconThemeRegistrations.size >=
        MAX_ICON_THEME_REGISTRATIONS_PER_EXTENSION
      ) {
        throw new Error(
          `アイコンテーマの登録は拡張ごとに最大 ${MAX_ICON_THEME_REGISTRATIONS_PER_EXTENSION} 件までです。`,
        );
      }
      const themes = asIconThemes(entry, args.themes);
      const total = [...entry.iconThemeRegistrations.values()].reduce(
        (sum, registration) => sum + registration.themes.length,
        themes.length,
      );
      if (total > MAX_ICON_THEMES_PER_EXTENSION) {
        throw new Error(
          `アイコンテーマは拡張ごとに合計最大 ${MAX_ICON_THEMES_PER_EXTENSION} 件までです。`,
        );
      }
      const registration: ExtensionIconThemeRegistration = {
        id: `icon-themes-${entry.nextIconThemeRegistrationId}`,
        themes,
      };
      entry.nextIconThemeRegistrationId += 1;
      entry.iconThemeRegistrations.set(registration.id, registration);
      notifyIconThemesChange(entry);
      return publicIconThemeRegistration(registration);
    }
    case "icons.disposeFileIconThemes": {
      requireCapability(entry, "icons");
      const registration = requireOwnedIconThemeRegistration(entry, args.id);
      entry.iconThemeRegistrations.delete(registration.id);
      notifyIconThemesChange(entry);
      return true;
    }
    case "editor.getActive": {
      return requestEditorOperation(entry, "getActive", {
        capability: "editor",
      });
    }
    case "editor.editActive": {
      requireCapability(entry, "editor");
      if (typeof args.text !== "string") {
        throw new Error(
          "エディタ操作の text は文字列で指定してください（空文字で削除）。",
        );
      }
      if (args.text.length > MAX_EDITOR_TEXT_CHARS) {
        throw new Error("エディタへ書き込む文字列が長すぎます。");
      }
      if (args.text.includes("\u0000")) {
        throw new Error("エディタへ書き込む文字列に NUL は使えません。");
      }
      const range =
        args.range === null || args.range === undefined
          ? null
          : asEditorRange(args.range, "range");
      return requestEditorOperation(entry, "editActive", {
        capability: "editor",
        text: args.text,
        range,
      });
    }
    case "editor.setSelection": {
      requireCapability(entry, "editor");
      const selection = asEditorRange(args.selection, "selection");
      return requestEditorOperation(entry, "setSelection", {
        capability: "editor",
        range: selection,
      });
    }
    case "editor.revealLine": {
      requireCapability(entry, "editor");
      if (
        typeof args.line !== "number" ||
        !Number.isInteger(args.line) ||
        args.line < 1 ||
        args.line > MAX_EDITOR_POSITION
      ) {
        throw new Error("エディタ操作の line が不正です。");
      }
      return requestEditorOperation(entry, "revealLine", {
        capability: "editor",
        line: args.line,
      });
    }
    case "tabs.list": {
      return requestEditorOperation(entry, "listTabs", {
        capability: "tabs",
      });
    }
    case "tabs.activate": {
      requireCapability(entry, "tabs");
      const relativePath = asTabRelativePath(
        args.relativePath,
        "relativePath",
      );
      return requestEditorOperation(entry, "activateTab", {
        capability: "tabs",
        relativePath,
      });
    }
    case "tabs.open": {
      requireCapability(entry, "tabs");
      const relativePath = asTabRelativePath(
        args.relativePath,
        "relativePath",
      );
      const position = (value: unknown, label: string): number | null => {
        if (value === null || value === undefined) return null;
        if (
          typeof value !== "number" ||
          !Number.isInteger(value) ||
          value < 1 ||
          value > MAX_EDITOR_POSITION
        ) {
          throw new Error(`タブ操作の ${label} が不正です。`);
        }
        return value;
      };
      const line = position(args.line, "line");
      const column = position(args.column, "column");
      // 💡 開く前に実在とワークスペース境界（シンボリックリンク経由の
      // 💡 外向きを含む）を Main で確かめる。読み込み自体は所有
      // 💡 ウィンドウが既存の境界検証を通る経路で行う。
      const workspaceRoot = requireWorkspaceRoot(entry);
      let absolute: string;
      try {
        absolute = await assertExistingWorkspacePath(
          workspaceRoot,
          relativePath,
        );
        if (!(await stat(absolute)).isFile()) {
          throw new Error("not a file");
        }
      } catch {
        throw new Error(
          `開くファイルがワークスペース内に見つかりません: ${relativePath}`,
        );
      }
      return requestEditorOperation(entry, "openFile", {
        capability: "tabs",
        relativePath,
        line,
        column,
      });
    }
    case "workbench.listCommands": {
      requireCapability(entry, "workbench.commands");
      return WORKBENCH_COMMANDS.map((command) => ({ ...command }));
    }
    case "workbench.executeCommand": {
      requireCapability(entry, "workbench.commands");
      const commandId = args.commandId;
      if (
        typeof commandId !== "string" ||
        commandId.length > MAX_WORKBENCH_COMMAND_ID_CHARS ||
        !isWorkbenchCommandId(commandId)
      ) {
        throw new Error(
          `拡張から実行できる本体コマンドではありません: ${String(commandId)}`,
        );
      }
      return requestEditorOperation(entry, "executeCommand", {
        capability: "workbench.commands",
        commandId,
        allowNoWorkspace: true,
      });
    }
    case "workbench.getSettings": {
      return readAppSettings(entry);
    }
    case "workbench.getSetting": {
      requireCapability(entry, "workbench.settings");
      const key = args.key;
      if (
        typeof key !== "string" ||
        key.length > MAX_SETTING_KEY_CHARS ||
        settingDef(key) === undefined
      ) {
        throw new Error(`未知の本体設定キーです: ${String(key)}`);
      }
      const settings = await readAppSettings(entry);
      return { key, value: settings[key] };
    }
    case "workbench.listTerminals": {
      return listWorkbenchTerminals(entry);
    }
    case "workbench.listTasks": {
      return listWorkbenchTasks(entry);
    }
    case "workbench.runTask": {
      return runWorkbenchTask(entry, args.label);
    }
    case "workbench.stopTask": {
      return stopWorkbenchTask(entry, args.label);
    }
    case "workbench.getDebugSession": {
      return getWorkbenchDebugSession(entry);
    }
    case "workbench.getGitStatus": {
      return getWorkbenchGitStatus(entry);
    }
    case "workbench.getGitLog": {
      return getWorkbenchGitLog(entry, args.limit);
    }
    case "workbench.search": {
      return runWorkbenchSearch(entry, args);
    }
    case "workbench.findFiles": {
      return runWorkbenchFindFiles(entry, args);
    }
    case "workbench.getProblems": {
      return getWorkbenchProblems(entry, args);
    }
    case "workbench.getProblemCounts": {
      return getWorkbenchProblemCounts(entry);
    }
    case "workbench.getWorkspaceInfo": {
      return getWorkbenchWorkspaceInfo(entry, args);
    }
    case "workbench.getWorkspaceEntry": {
      return getWorkbenchWorkspaceEntry(entry, args);
    }
    case "workbench.getSelfExtension": {
      return getSelfExtension(entry);
    }
    case "workbench.getAppInfo": {
      return getAppInfo(entry);
    }
    case "workbench.getEnabledExtensions": {
      return getEnabledExtensions(entry, args);
    }
    case "workbench.getExtension": {
      return getExtensionInfo(entry, args);
    }
    case "workbench.getLanguages": {
      return getLanguages(entry, args);
    }
    case "workbench.getLanguage": {
      return getLanguage(entry, args);
    }
    case "workbench.isLanguageSupported": {
      return isLanguageSupported(entry, args);
    }
    case "workbench.getFileTypes": {
      return getFileTypes(entry, args);
    }
    case "workbench.getFileType": {
      return getFileType(entry, args);
    }
    case "workbench.detectLanguage": {
      return detectExtensionLanguage(entry, args);
    }
    case "workbench.detectLanguages": {
      return detectExtensionLanguages(entry, args);
    }
    case "workbench.getTaskDefinitionTypes": {
      return getTaskDefinitionTypes(entry, args);
    }
    case "workbench.getTaskDefinitions": {
      return getTaskDefinitions(entry, args);
    }
    case "workbench.getTaskDefinition": {
      return getTaskDefinition(entry, args);
    }
    case "workbench.getTaskDefinitionCounts": {
      return getTaskDefinitionCounts(entry);
    }
    case "workbench.getDebugConfigurationTypes": {
      return getDebugConfigurationTypes(entry, args);
    }
    case "workbench.getDebugAdapters": {
      return getDebugAdapters(entry, args);
    }
    case "workbench.getDebugAdapter": {
      return getDebugAdapter(entry, args);
    }
    case "workbench.getDebugConfigurations": {
      return getDebugConfigurations(entry, args);
    }
    case "workbench.getDebugConfigurationCounts": {
      return getDebugConfigurationCounts(entry);
    }
    case "workbench.getKeybindings": {
      return getKeybindings(entry, args);
    }
    case "workbench.getKeybinding": {
      return getKeybinding(entry, args);
    }
    case "workbench.getKeybindingFormat": {
      return getKeybindingFormat(entry);
    }
    case "workbench.getKeybindingCounts": {
      return getKeybindingCounts(entry);
    }
    case "workbench.getSnippets": {
      return getSnippets(entry, args);
    }
    case "workbench.getSnippetFormat": {
      return getSnippetFormat(entry);
    }
    case "workbench.getSnippetCounts": {
      return getSnippetCounts(entry);
    }
    case "workbench.getColorThemes": {
      return getColorThemes(entry, args);
    }
    case "workbench.getColorTheme": {
      return getColorTheme(entry, args);
    }
    case "workbench.getColorThemeFormat": {
      return getColorThemeFormat(entry);
    }
    case "workbench.getColorThemeCounts": {
      return getColorThemeCounts(entry);
    }
    case "workbench.getCurrentColorTheme": {
      return getCurrentColorTheme(entry);
    }
    case "workbench.getIconThemes": {
      return getIconThemes(entry, args);
    }
    case "workbench.getIconTheme": {
      return getIconTheme(entry, args);
    }
    case "workbench.getIconThemeFormat": {
      return getIconThemeFormat(entry);
    }
    case "workbench.getIconThemeCounts": {
      return getIconThemeCounts(entry);
    }
    case "workbench.getCurrentIconTheme": {
      return getCurrentIconTheme(entry);
    }
    case "workbench.getSettingDefinitions": {
      return getSettingDefinitions(entry, args);
    }
    case "workbench.getSettingDefinition": {
      return getSettingDefinition(entry, args);
    }
    case "workbench.getSettingDefinitionFormat": {
      return getSettingDefinitionFormat(entry);
    }
    case "workbench.getSettingDefinitionCounts": {
      return getSettingDefinitionCounts(entry);
    }
    case "workbench.getDisplaySurfaces": {
      return getDisplaySurfaces(entry, args);
    }
    case "workbench.getDisplaySurface": {
      return getDisplaySurface(entry, args);
    }
    case "workbench.getDisplayFormat": {
      return getDisplayFormat(entry);
    }
    case "workbench.getDisplayCounts": {
      return getDisplayCounts(entry);
    }
    case "workbench.getEditorTabOperations": {
      return getEditorTabOperations(entry, args);
    }
    case "workbench.getEditorTabOperation": {
      return getEditorTabOperation(entry, args);
    }
    case "workbench.getEditorTabFormat": {
      return getEditorTabFormat(entry);
    }
    case "workbench.getEditorTabCounts": {
      return getEditorTabCounts(entry);
    }
    case "workbench.getWorkbenchOperations": {
      return getWorkbenchOperations(entry, args);
    }
    case "workbench.getWorkbenchOperation": {
      return getWorkbenchOperation(entry, args);
    }
    case "workbench.getWorkbenchFormat": {
      return getWorkbenchFormat(entry);
    }
    case "workbench.getWorkbenchCounts": {
      return getWorkbenchCounts(entry);
    }
    case "workbench.getPermissions": {
      return getPermissions(entry, args);
    }
    case "workbench.getPermission": {
      return getPermission(entry, args);
    }
    case "workbench.getPermissionFormat": {
      return getPermissionFormat(entry);
    }
    case "workbench.getPermissionCounts": {
      return getPermissionCounts(entry);
    }
    case "workbench.getManifestDeclarations": {
      return getManifestDeclarations(entry, args);
    }
    case "workbench.getManifestDeclaration": {
      return getManifestDeclaration(entry, args);
    }
    case "workbench.getManifestFormat": {
      return getManifestFormat(entry);
    }
    case "workbench.getManifestCounts": {
      return getManifestCounts(entry);
    }
    case "workbench.getCompatibilityRules": {
      return getCompatibilityRules(entry, args);
    }
    case "workbench.getCompatibilityRule": {
      return getCompatibilityRule(entry, args);
    }
    case "workbench.getCompatibilityFormat": {
      return getCompatibilityFormat(entry);
    }
    case "workbench.getCompatibilityCounts": {
      return getCompatibilityCounts(entry);
    }
    case "workbench.getCompatibilitySelf": {
      return getCompatibilitySelf(entry);
    }
    case "workbench.getActivationRules": {
      return getActivationRules(entry, args);
    }
    case "workbench.getActivationRule": {
      return getActivationRule(entry, args);
    }
    case "workbench.getActivationFormat": {
      return getActivationFormat(entry);
    }
    case "workbench.getActivationCounts": {
      return getActivationCounts(entry);
    }
    case "workbench.getActivationSelf": {
      return getActivationSelf(entry);
    }
    case "workbench.getIsolationRules": {
      return getIsolationRules(entry, args);
    }
    case "workbench.getIsolationRule": {
      return getIsolationRule(entry, args);
    }
    case "workbench.getIsolationFormat": {
      return getIsolationFormat(entry);
    }
    case "workbench.getIsolationCounts": {
      return getIsolationCounts(entry);
    }
    case "workbench.getIsolationSelf": {
      return getIsolationSelf(entry);
    }
    case "workbench.getStartupRules": {
      return getStartupRules(entry, args);
    }
    case "workbench.getStartupRule": {
      return getStartupRule(entry, args);
    }
    case "workbench.getStartupFormat": {
      return getStartupFormat(entry);
    }
    case "workbench.getStartupCounts": {
      return getStartupCounts(entry);
    }
    case "workbench.getStartupSelf": {
      return getStartupSelf(entry);
    }
    case "workbench.getResponseRules": {
      return getResponseRules(entry, args);
    }
    case "workbench.getResponseRule": {
      return getResponseRule(entry, args);
    }
    case "workbench.getResponseFormat": {
      return getResponseFormat(entry);
    }
    case "workbench.getResponseCounts": {
      return getResponseCounts(entry);
    }
    case "workbench.getResponseSelf": {
      return getResponseSelf(entry);
    }
    case "workbench.getStorageRules": {
      return getStorageRules(entry, args);
    }
    case "workbench.getStorageRule": {
      return getStorageRule(entry, args);
    }
    case "workbench.getStorageFormat": {
      return getStorageFormat(entry);
    }
    case "workbench.getStorageCounts": {
      return getStorageCounts(entry);
    }
    case "workbench.getStorageSelf": {
      return getStorageSelf(entry);
    }
    case "workbench.getFileOperationRules": {
      return getFileOperationRules(entry, args);
    }
    case "workbench.getFileOperationRule": {
      return getFileOperationRule(entry, args);
    }
    case "workbench.getFileOperationFormat": {
      return getFileOperationFormat(entry);
    }
    case "workbench.getFileOperationCounts": {
      return getFileOperationCounts(entry);
    }
    case "workbench.getFileOperationSelf": {
      return getFileOperationSelf(entry);
    }
    case "workbench.getSearchRules": {
      return getSearchRules(entry, args);
    }
    case "workbench.getSearchRule": {
      return getSearchRule(entry, args);
    }
    case "workbench.getSearchFormat": {
      return getSearchFormat(entry);
    }
    case "workbench.getSearchCounts": {
      return getSearchCounts(entry);
    }
    case "workbench.getSearchSelf": {
      return getSearchSelf(entry);
    }
    case "workbench.getLanguageFeatureRules": {
      return getLanguageFeatureRules(entry, args);
    }
    case "workbench.getLanguageFeatureRule": {
      return getLanguageFeatureRule(entry, args);
    }
    case "workbench.getLanguageFeatureFormat": {
      return getLanguageFeatureFormat(entry);
    }
    case "workbench.getLanguageFeatureCounts": {
      return getLanguageFeatureCounts(entry);
    }
    case "workbench.getLanguageFeatureSelf": {
      return getLanguageFeatureSelf(entry);
    }
    case "workbench.getDiagnosticRules": {
      return getDiagnosticRules(entry, args);
    }
    case "workbench.getDiagnosticRule": {
      return getDiagnosticRule(entry, args);
    }
    case "workbench.getDiagnosticFormat": {
      return getDiagnosticFormat(entry);
    }
    case "workbench.getDiagnosticCounts": {
      return getDiagnosticCounts(entry);
    }
    case "workbench.getDiagnosticSelf": {
      return getDiagnosticSelf(entry);
    }
    case "workbench.getTaskExecutionRules": {
      return getTaskExecutionRules(entry, args);
    }
    case "workbench.getTaskExecutionRule": {
      return getTaskExecutionRule(entry, args);
    }
    case "workbench.getTaskExecutionFormat": {
      return getTaskExecutionFormat(entry);
    }
    case "workbench.getTaskExecutionCounts": {
      return getTaskExecutionCounts(entry);
    }
    case "workbench.getTaskExecutionSelf": {
      return getTaskExecutionSelf(entry);
    }
    case "workbench.getDebugExecutionRules": {
      return getDebugExecutionRules(entry, args);
    }
    case "workbench.getDebugExecutionRule": {
      return getDebugExecutionRule(entry, args);
    }
    case "workbench.getDebugExecutionFormat": {
      return getDebugExecutionFormat(entry);
    }
    case "workbench.getDebugExecutionCounts": {
      return getDebugExecutionCounts(entry);
    }
    case "workbench.getDebugExecutionSelf": {
      return getDebugExecutionSelf(entry);
    }
    case "workbench.getTerminalRules": {
      return getTerminalRules(entry, args);
    }
    case "workbench.getTerminalRule": {
      return getTerminalRule(entry, args);
    }
    case "workbench.getTerminalFormat": {
      return getTerminalFormat(entry);
    }
    case "workbench.getTerminalCounts": {
      return getTerminalCounts(entry);
    }
    case "workbench.getTerminalSelf": {
      return getTerminalSelf(entry);
    }
    case "workbench.getOutputRules": {
      return getOutputRules(entry, args);
    }
    case "workbench.getOutputRule": {
      return getOutputRule(entry, args);
    }
    case "workbench.getOutputFormat": {
      return getOutputFormat(entry);
    }
    case "workbench.getOutputCounts": {
      return getOutputCounts(entry);
    }
    case "workbench.getOutputSelf": {
      return getOutputSelf(entry);
    }
    case "workbench.getNotificationRules": {
      return getNotificationRules(entry, args);
    }
    case "workbench.getNotificationRule": {
      return getNotificationRule(entry, args);
    }
    case "workbench.getNotificationFormat": {
      return getNotificationFormat(entry);
    }
    case "workbench.getNotificationCounts": {
      return getNotificationCounts(entry);
    }
    case "workbench.getNotificationSelf": {
      return getNotificationSelf(entry);
    }
    case "workbench.getProgressRules": {
      return getProgressRules(entry, args);
    }
    case "workbench.getProgressRule": {
      return getProgressRule(entry, args);
    }
    case "workbench.getProgressFormat": {
      return getProgressFormat(entry);
    }
    case "workbench.getProgressCounts": {
      return getProgressCounts(entry);
    }
    case "workbench.getProgressSelf": {
      return getProgressSelf(entry);
    }
    case "workbench.getQuickPickRules": {
      return getQuickPickRules(entry, args);
    }
    case "workbench.getQuickPickRule": {
      return getQuickPickRule(entry, args);
    }
    case "workbench.getQuickPickFormat": {
      return getQuickPickFormat(entry);
    }
    case "workbench.getQuickPickCounts": {
      return getQuickPickCounts(entry);
    }
    case "workbench.getQuickPickSelf": {
      return getQuickPickSelf(entry);
    }
    case "workbench.getInputBoxRules": {
      return getInputBoxRules(entry, args);
    }
    case "workbench.getInputBoxRule": {
      return getInputBoxRule(entry, args);
    }
    case "workbench.getInputBoxFormat": {
      return getInputBoxFormat(entry);
    }
    case "workbench.getInputBoxCounts": {
      return getInputBoxCounts(entry);
    }
    case "workbench.getInputBoxSelf": {
      return getInputBoxSelf(entry);
    }
    case "workbench.getStatusBarRules": {
      return getStatusBarRules(entry, args);
    }
    case "workbench.getStatusBarRule": {
      return getStatusBarRule(entry, args);
    }
    case "workbench.getStatusBarFormat": {
      return getStatusBarFormat(entry);
    }
    case "workbench.getStatusBarCounts": {
      return getStatusBarCounts(entry);
    }
    case "workbench.getStatusBarSelf": {
      return getStatusBarSelf(entry);
    }
    case "workbench.getTreeViewRules": {
      return getTreeViewRules(entry, args);
    }
    case "workbench.getTreeViewRule": {
      return getTreeViewRule(entry, args);
    }
    case "workbench.getTreeViewFormat": {
      return getTreeViewFormat(entry);
    }
    case "workbench.getTreeViewCounts": {
      return getTreeViewCounts(entry);
    }
    case "workbench.getTreeViewSelf": {
      return getTreeViewSelf(entry);
    }
    case "workbench.getWebviewRules": {
      return getWebviewRules(entry, args);
    }
    case "workbench.getWebviewRule": {
      return getWebviewRule(entry, args);
    }
    case "workbench.getWebviewFormat": {
      return getWebviewFormat(entry);
    }
    case "workbench.getWebviewCounts": {
      return getWebviewCounts(entry);
    }
    case "workbench.getWebviewSelf": {
      return getWebviewSelf(entry);
    }
    case "workbench.getConfigurationSecretsRules": {
      return getConfigurationSecretsRules(entry, args);
    }
    case "workbench.getConfigurationSecretsRule": {
      return getConfigurationSecretsRule(entry, args);
    }
    case "workbench.getConfigurationSecretsFormat": {
      return getConfigurationSecretsFormat(entry);
    }
    case "workbench.getConfigurationSecretsCounts": {
      return getConfigurationSecretsCounts(entry);
    }
    case "workbench.getConfigurationSecretsSelf": {
      return getConfigurationSecretsSelf(entry);
    }
    case "workbench.getCommandRules": {
      return getCommandRules(entry, args);
    }
    case "workbench.getCommandRule": {
      return getCommandRule(entry, args);
    }
    case "workbench.getCommandFormat": {
      return getCommandFormat(entry);
    }
    case "workbench.getCommandCounts": {
      return getCommandCounts(entry);
    }
    case "workbench.getCommandSelf": {
      return getCommandSelf(entry);
    }
    case "workbench.getKeybindingSnippetRules": {
      return getKeybindingSnippetRules(entry, args);
    }
    case "workbench.getKeybindingSnippetRule": {
      return getKeybindingSnippetRule(entry, args);
    }
    case "workbench.getKeybindingSnippetFormat": {
      return getKeybindingSnippetFormat(entry);
    }
    case "workbench.getKeybindingSnippetCounts": {
      return getKeybindingSnippetCounts(entry);
    }
    case "workbench.getKeybindingSnippetSelf": {
      return getKeybindingSnippetSelf(entry);
    }
    case "workbench.getThemeIconRules": {
      return getThemeIconRules(entry, args);
    }
    case "workbench.getThemeIconRule": {
      return getThemeIconRule(entry, args);
    }
    case "workbench.getThemeIconFormat": {
      return getThemeIconFormat(entry);
    }
    case "workbench.getThemeIconCounts": {
      return getThemeIconCounts(entry);
    }
    case "workbench.getThemeIconSelf": {
      return getThemeIconSelf(entry);
    }
    case "workbench.getEditorOperationRules": {
      return getEditorOperationRules(entry, args);
    }
    case "workbench.getEditorOperationRule": {
      return getEditorOperationRule(entry, args);
    }
    case "workbench.getEditorOperationFormat": {
      return getEditorOperationFormat(entry);
    }
    case "workbench.getEditorOperationCounts": {
      return getEditorOperationCounts(entry);
    }
    case "workbench.getEditorOperationSelf": {
      return getEditorOperationSelf(entry);
    }
    case "workbench.getTabWorkspaceRules": {
      return getTabWorkspaceRules(entry, args);
    }
    case "workbench.getTabWorkspaceRule": {
      return getTabWorkspaceRule(entry, args);
    }
    case "workbench.getTabWorkspaceFormat": {
      return getTabWorkspaceFormat(entry);
    }
    case "workbench.getTabWorkspaceCounts": {
      return getTabWorkspaceCounts(entry);
    }
    case "workbench.getTabWorkspaceSelf": {
      return getTabWorkspaceSelf(entry);
    }
    case "workbench.getWorkbenchOperationRules": {
      return getWorkbenchOperationRules(entry, args);
    }
    case "workbench.getWorkbenchOperationRule": {
      return getWorkbenchOperationRule(entry, args);
    }
    case "workbench.getWorkbenchOperationFormat": {
      return getWorkbenchOperationFormat(entry);
    }
    case "workbench.getWorkbenchOperationCounts": {
      return getWorkbenchOperationCounts(entry);
    }
    case "workbench.getWorkbenchOperationSelf": {
      return getWorkbenchOperationSelf(entry);
    }
    case "workbench.getPermissionLimitRules": {
      return getPermissionLimitRules(entry, args);
    }
    case "workbench.getPermissionLimitRule": {
      return getPermissionLimitRule(entry, args);
    }
    case "workbench.getPermissionLimitFormat": {
      return getPermissionLimitFormat(entry);
    }
    case "workbench.getPermissionLimitCounts": {
      return getPermissionLimitCounts(entry);
    }
    case "workbench.getPermissionLimitSelf": {
      return getPermissionLimitSelf(entry);
    }
    case "workbench.getManifestLimitRules": {
      return getManifestLimitRules(entry, args);
    }
    case "workbench.getManifestLimitRule": {
      return getManifestLimitRule(entry, args);
    }
    case "workbench.getManifestLimitFormat": {
      return getManifestLimitFormat(entry);
    }
    case "workbench.getManifestLimitCounts": {
      return getManifestLimitCounts(entry);
    }
    case "workbench.getManifestLimitSelf": {
      return getManifestLimitSelf(entry);
    }
    case "workbench.getCompatibilityLimitRules": {
      return getCompatibilityLimitRules(entry, args);
    }
    case "workbench.getCompatibilityLimitRule": {
      return getCompatibilityLimitRule(entry, args);
    }
    case "workbench.getCompatibilityLimitFormat": {
      return getCompatibilityLimitFormat(entry);
    }
    case "workbench.getCompatibilityLimitCounts": {
      return getCompatibilityLimitCounts(entry);
    }
    case "workbench.getCompatibilityLimitSelf": {
      return getCompatibilityLimitSelf(entry);
    }
    case "workbench.getActivationLimitRules": {
      return getActivationLimitRules(entry, args);
    }
    case "workbench.getActivationLimitRule": {
      return getActivationLimitRule(entry, args);
    }
    case "workbench.getActivationLimitFormat": {
      return getActivationLimitFormat(entry);
    }
    case "workbench.getActivationLimitCounts": {
      return getActivationLimitCounts(entry);
    }
    case "workbench.getActivationLimitSelf": {
      return getActivationLimitSelf(entry);
    }
    case "workbench.getIsolationLimitRules": {
      return getIsolationLimitRules(entry, args);
    }
    case "workbench.getIsolationLimitRule": {
      return getIsolationLimitRule(entry, args);
    }
    case "workbench.getIsolationLimitFormat": {
      return getIsolationLimitFormat(entry);
    }
    case "workbench.getIsolationLimitCounts": {
      return getIsolationLimitCounts(entry);
    }
    case "workbench.getIsolationLimitSelf": {
      return getIsolationLimitSelf(entry);
    }
    case "workbench.getStartupLimitRules": {
      return getStartupLimitRules(entry, args);
    }
    case "workbench.getStartupLimitRule": {
      return getStartupLimitRule(entry, args);
    }
    case "workbench.getStartupLimitFormat": {
      return getStartupLimitFormat(entry);
    }
    case "workbench.getStartupLimitCounts": {
      return getStartupLimitCounts(entry);
    }
    case "workbench.getStartupLimitSelf": {
      return getStartupLimitSelf(entry);
    }
    case "workbench.getResponseLimitRules": {
      return getResponseLimitRules(entry, args);
    }
    case "workbench.getResponseLimitRule": {
      return getResponseLimitRule(entry, args);
    }
    case "workbench.getResponseLimitFormat": {
      return getResponseLimitFormat(entry);
    }
    case "workbench.getResponseLimitCounts": {
      return getResponseLimitCounts(entry);
    }
    case "workbench.getResponseLimitSelf": {
      return getResponseLimitSelf(entry);
    }
    case "workbench.getStorageLimitRules": {
      return getStorageLimitRules(entry, args);
    }
    case "workbench.getStorageLimitRule": {
      return getStorageLimitRule(entry, args);
    }
    case "workbench.getStorageLimitFormat": {
      return getStorageLimitFormat(entry);
    }
    case "workbench.getStorageLimitCounts": {
      return getStorageLimitCounts(entry);
    }
    case "workbench.getStorageLimitSelf": {
      return getStorageLimitSelf(entry);
    }
    case "workbench.getFileOperationLimitRules": {
      return getFileOperationLimitRules(entry, args);
    }
    case "workbench.getFileOperationLimitRule": {
      return getFileOperationLimitRule(entry, args);
    }
    case "workbench.getFileOperationLimitFormat": {
      return getFileOperationLimitFormat(entry);
    }
    case "workbench.getFileOperationLimitCounts": {
      return getFileOperationLimitCounts(entry);
    }
    case "workbench.getFileOperationLimitSelf": {
      return getFileOperationLimitSelf(entry);
    }
    case "workbench.getSearchLimitRules": {
      return getSearchLimitRules(entry, args);
    }
    case "workbench.getSearchLimitRule": {
      return getSearchLimitRule(entry, args);
    }
    case "workbench.getSearchLimitFormat": {
      return getSearchLimitFormat(entry);
    }
    case "workbench.getSearchLimitCounts": {
      return getSearchLimitCounts(entry);
    }
    case "workbench.getSearchLimitSelf": {
      return getSearchLimitSelf(entry);
    }
    case "workbench.getLanguageFeatureLimitRules": {
      return getLanguageFeatureLimitRules(entry, args);
    }
    case "workbench.getLanguageFeatureLimitRule": {
      return getLanguageFeatureLimitRule(entry, args);
    }
    case "workbench.getLanguageFeatureLimitFormat": {
      return getLanguageFeatureLimitFormat(entry);
    }
    case "workbench.getLanguageFeatureLimitCounts": {
      return getLanguageFeatureLimitCounts(entry);
    }
    case "workbench.getLanguageFeatureLimitSelf": {
      return getLanguageFeatureLimitSelf(entry);
    }
    case "workbench.getDiagnosticLimitRules": {
      return getDiagnosticLimitRules(entry, args);
    }
    case "workbench.getDiagnosticLimitRule": {
      return getDiagnosticLimitRule(entry, args);
    }
    case "workbench.getDiagnosticLimitFormat": {
      return getDiagnosticLimitFormat(entry);
    }
    case "workbench.getDiagnosticLimitCounts": {
      return getDiagnosticLimitCounts(entry);
    }
    case "workbench.getDiagnosticLimitSelf": {
      return getDiagnosticLimitSelf(entry);
    }
    case "workbench.getTaskExecutionLimitRules": {
      return getTaskExecutionLimitRules(entry, args);
    }
    case "workbench.getTaskExecutionLimitRule": {
      return getTaskExecutionLimitRule(entry, args);
    }
    case "workbench.getTaskExecutionLimitFormat": {
      return getTaskExecutionLimitFormat(entry);
    }
    case "workbench.getTaskExecutionLimitCounts": {
      return getTaskExecutionLimitCounts(entry);
    }
    case "workbench.getTaskExecutionLimitSelf": {
      return getTaskExecutionLimitSelf(entry);
    }
    case "workbench.getDebugExecutionLimitRules": {
      return getDebugExecutionLimitRules(entry, args);
    }
    case "workbench.getDebugExecutionLimitRule": {
      return getDebugExecutionLimitRule(entry, args);
    }
    case "workbench.getDebugExecutionLimitFormat": {
      return getDebugExecutionLimitFormat(entry);
    }
    case "workbench.getDebugExecutionLimitCounts": {
      return getDebugExecutionLimitCounts(entry);
    }
    case "workbench.getDebugExecutionLimitSelf": {
      return getDebugExecutionLimitSelf(entry);
    }
    case "workbench.getTerminalLimitRules": {
      return getTerminalLimitRules(entry, args);
    }
    case "workbench.getTerminalLimitRule": {
      return getTerminalLimitRule(entry, args);
    }
    case "workbench.getTerminalLimitFormat": {
      return getTerminalLimitFormat(entry);
    }
    case "workbench.getTerminalLimitCounts": {
      return getTerminalLimitCounts(entry);
    }
    case "workbench.getTerminalLimitSelf": {
      return getTerminalLimitSelf(entry);
    }
    case "workbench.getOutputLimitRules": {
      return getOutputLimitRules(entry, args);
    }
    case "workbench.getOutputLimitRule": {
      return getOutputLimitRule(entry, args);
    }
    case "workbench.getOutputLimitFormat": {
      return getOutputLimitFormat(entry);
    }
    case "workbench.getOutputLimitCounts": {
      return getOutputLimitCounts(entry);
    }
    case "workbench.getOutputLimitSelf": {
      return getOutputLimitSelf(entry);
    }
    case "workbench.getNotificationLimitRules": {
      return getNotificationLimitRules(entry, args);
    }
    case "workbench.getNotificationLimitRule": {
      return getNotificationLimitRule(entry, args);
    }
    case "workbench.getNotificationLimitFormat": {
      return getNotificationLimitFormat(entry);
    }
    case "workbench.getNotificationLimitCounts": {
      return getNotificationLimitCounts(entry);
    }
    case "workbench.getNotificationLimitSelf": {
      return getNotificationLimitSelf(entry);
    }
    case "workbench.getProgressLimitRules": {
      return getProgressLimitRules(entry, args);
    }
    case "workbench.getProgressLimitRule": {
      return getProgressLimitRule(entry, args);
    }
    case "workbench.getProgressLimitFormat": {
      return getProgressLimitFormat(entry);
    }
    case "workbench.getProgressLimitCounts": {
      return getProgressLimitCounts(entry);
    }
    case "workbench.getProgressLimitSelf": {
      return getProgressLimitSelf(entry);
    }
    case "workbench.getQuickPickLimitRules": {
      return getQuickPickLimitRules(entry, args);
    }
    case "workbench.getQuickPickLimitRule": {
      return getQuickPickLimitRule(entry, args);
    }
    case "workbench.getQuickPickLimitFormat": {
      return getQuickPickLimitFormat(entry);
    }
    case "workbench.getQuickPickLimitCounts": {
      return getQuickPickLimitCounts(entry);
    }
    case "workbench.getQuickPickLimitSelf": {
      return getQuickPickLimitSelf(entry);
    }
    case "workbench.getInputBoxLimitRules": {
      return getInputBoxLimitRules(entry, args);
    }
    case "workbench.getInputBoxLimitRule": {
      return getInputBoxLimitRule(entry, args);
    }
    case "workbench.getInputBoxLimitFormat": {
      return getInputBoxLimitFormat(entry);
    }
    case "workbench.getInputBoxLimitCounts": {
      return getInputBoxLimitCounts(entry);
    }
    case "workbench.getInputBoxLimitSelf": {
      return getInputBoxLimitSelf(entry);
    }
    case "workbench.getStatusBarLimitRules": {
      return getStatusBarLimitRules(entry, args);
    }
    case "workbench.getStatusBarLimitRule": {
      return getStatusBarLimitRule(entry, args);
    }
    case "workbench.getStatusBarLimitFormat": {
      return getStatusBarLimitFormat(entry);
    }
    case "workbench.getStatusBarLimitCounts": {
      return getStatusBarLimitCounts(entry);
    }
    case "workbench.getStatusBarLimitSelf": {
      return getStatusBarLimitSelf(entry);
    }
    case "workbench.getTreeViewLimitRules": {
      return getTreeViewLimitRules(entry, args);
    }
    case "workbench.getTreeViewLimitRule": {
      return getTreeViewLimitRule(entry, args);
    }
    case "workbench.getTreeViewLimitFormat": {
      return getTreeViewLimitFormat(entry);
    }
    case "workbench.getTreeViewLimitCounts": {
      return getTreeViewLimitCounts(entry);
    }
    case "workbench.getTreeViewLimitSelf": {
      return getTreeViewLimitSelf(entry);
    }
    case "workbench.getWebviewLimitRules": {
      return getWebviewLimitRules(entry, args);
    }
    case "workbench.getWebviewLimitRule": {
      return getWebviewLimitRule(entry, args);
    }
    case "workbench.getWebviewLimitFormat": {
      return getWebviewLimitFormat(entry);
    }
    case "workbench.getWebviewLimitCounts": {
      return getWebviewLimitCounts(entry);
    }
    case "workbench.getWebviewLimitSelf": {
      return getWebviewLimitSelf(entry);
    }
    case "workbench.getConfigurationSecretsLimitRules": {
      return getConfigurationSecretsLimitRules(entry, args);
    }
    case "workbench.getConfigurationSecretsLimitRule": {
      return getConfigurationSecretsLimitRule(entry, args);
    }
    case "workbench.getConfigurationSecretsLimitFormat": {
      return getConfigurationSecretsLimitFormat(entry);
    }
    case "workbench.getConfigurationSecretsLimitCounts": {
      return getConfigurationSecretsLimitCounts(entry);
    }
    case "workbench.getConfigurationSecretsLimitSelf": {
      return getConfigurationSecretsLimitSelf(entry);
    }
    case "workbench.getTabWorkspaceLimitRules": {
      return getTabWorkspaceLimitRules(entry, args);
    }
    case "workbench.getTabWorkspaceLimitRule": {
      return getTabWorkspaceLimitRule(entry, args);
    }
    case "workbench.getTabWorkspaceLimitFormat": {
      return getTabWorkspaceLimitFormat(entry);
    }
    case "workbench.getTabWorkspaceLimitCounts": {
      return getTabWorkspaceLimitCounts(entry);
    }
    case "workbench.getTabWorkspaceLimitSelf": {
      return getTabWorkspaceLimitSelf(entry);
    }
    case "workbench.getSearchReplaceLimitRules": {
      return getSearchReplaceLimitRules(entry, args);
    }
    case "workbench.getSearchReplaceLimitRule": {
      return getSearchReplaceLimitRule(entry, args);
    }
    case "workbench.getSearchReplaceLimitFormat": {
      return getSearchReplaceLimitFormat(entry);
    }
    case "workbench.getSearchReplaceLimitCounts": {
      return getSearchReplaceLimitCounts(entry);
    }
    case "workbench.getSearchReplaceLimitSelf": {
      return getSearchReplaceLimitSelf(entry);
    }
    case "workbench.getCommandLimitRules": {
      return getCommandLimitRules(entry, args);
    }
    case "workbench.getCommandLimitRule": {
      return getCommandLimitRule(entry, args);
    }
    case "workbench.getCommandLimitFormat": {
      return getCommandLimitFormat(entry);
    }
    case "workbench.getCommandLimitCounts": {
      return getCommandLimitCounts(entry);
    }
    case "workbench.getCommandLimitSelf": {
      return getCommandLimitSelf(entry);
    }
    case "workbench.getKeybindingSnippetLimitRules": {
      return getKeybindingSnippetLimitRules(entry, args);
    }
    case "workbench.getKeybindingSnippetLimitRule": {
      return getKeybindingSnippetLimitRule(entry, args);
    }
    case "workbench.getKeybindingSnippetLimitFormat": {
      return getKeybindingSnippetLimitFormat(entry);
    }
    case "workbench.getKeybindingSnippetLimitCounts": {
      return getKeybindingSnippetLimitCounts(entry);
    }
    case "workbench.getKeybindingSnippetLimitSelf": {
      return getKeybindingSnippetLimitSelf(entry);
    }
    case "workbench.getThemeIconLimitRules": {
      return getThemeIconLimitRules(entry, args);
    }
    case "workbench.getThemeIconLimitRule": {
      return getThemeIconLimitRule(entry, args);
    }
    case "workbench.getThemeIconLimitFormat": {
      return getThemeIconLimitFormat(entry);
    }
    case "workbench.getThemeIconLimitCounts": {
      return getThemeIconLimitCounts(entry);
    }
    case "workbench.getThemeIconLimitSelf": {
      return getThemeIconLimitSelf(entry);
    }
    case "workbench.getDisplayLimitRules": {
      return getDisplayLimitRules(entry, args);
    }
    case "workbench.getDisplayLimitRule": {
      return getDisplayLimitRule(entry, args);
    }
    case "workbench.getDisplayLimitFormat": {
      return getDisplayLimitFormat(entry);
    }
    case "workbench.getDisplayLimitCounts": {
      return getDisplayLimitCounts(entry);
    }
    case "workbench.getDisplayLimitSelf": {
      return getDisplayLimitSelf(entry);
    }
    case "workbench.getEditorOperationLimitRules": {
      return getEditorOperationLimitRules(entry, args);
    }
    case "workbench.getEditorOperationLimitRule": {
      return getEditorOperationLimitRule(entry, args);
    }
    case "workbench.getEditorOperationLimitFormat": {
      return getEditorOperationLimitFormat(entry);
    }
    case "workbench.getEditorOperationLimitCounts": {
      return getEditorOperationLimitCounts(entry);
    }
    case "workbench.getEditorOperationLimitSelf": {
      return getEditorOperationLimitSelf(entry);
    }
    case "workbench.getWorkbenchOperationLimitRules": {
      return getWorkbenchOperationLimitRules(entry, args);
    }
    case "workbench.getWorkbenchOperationLimitRule": {
      return getWorkbenchOperationLimitRule(entry, args);
    }
    case "workbench.getWorkbenchOperationLimitFormat": {
      return getWorkbenchOperationLimitFormat(entry);
    }
    case "workbench.getWorkbenchOperationLimitCounts": {
      return getWorkbenchOperationLimitCounts(entry);
    }
    case "workbench.getWorkbenchOperationLimitSelf": {
      return getWorkbenchOperationLimitSelf(entry);
    }
    case "workbench.getLanguageLimitRules": {
      return getLanguageLimitRules(entry, args);
    }
    case "workbench.getLanguageLimitRule": {
      return getLanguageLimitRule(entry, args);
    }
    case "workbench.getLanguageLimitFormat": {
      return getLanguageLimitFormat(entry);
    }
    case "workbench.getLanguageLimitCounts": {
      return getLanguageLimitCounts(entry);
    }
    case "workbench.getLanguageLimitSelf": {
      return getLanguageLimitSelf(entry);
    }
    case "workbench.getSettingLimitRules": {
      return getSettingLimitRules(entry, args);
    }
    case "workbench.getSettingLimitRule": {
      return getSettingLimitRule(entry, args);
    }
    case "workbench.getSettingLimitFormat": {
      return getSettingLimitFormat(entry);
    }
    case "workbench.getSettingLimitCounts": {
      return getSettingLimitCounts(entry);
    }
    case "workbench.getSettingLimitSelf": {
      return getSettingLimitSelf(entry);
    }
    case "workbench.getExtensionLimitRules": {
      return getExtensionLimitRules(entry, args);
    }
    case "workbench.getExtensionLimitRule": {
      return getExtensionLimitRule(entry, args);
    }
    case "workbench.getExtensionLimitFormat": {
      return getExtensionLimitFormat(entry);
    }
    case "workbench.getExtensionLimitCounts": {
      return getExtensionLimitCounts(entry);
    }
    case "workbench.getExtensionLimitSelf": {
      return getExtensionLimitSelf(entry);
    }
    case "workbench.getGitLimitRules": {
      return getGitLimitRules(entry, args);
    }
    case "workbench.getGitLimitRule": {
      return getGitLimitRule(entry, args);
    }
    case "workbench.getGitLimitFormat": {
      return getGitLimitFormat(entry);
    }
    case "workbench.getGitLimitCounts": {
      return getGitLimitCounts(entry);
    }
    case "workbench.getGitLimitSelf": {
      return getGitLimitSelf(entry);
    }
    case "workbench.getWorkspaceLimitRules": {
      return getWorkspaceLimitRules(entry, args);
    }
    case "workbench.getWorkspaceLimitRule": {
      return getWorkspaceLimitRule(entry, args);
    }
    case "workbench.getWorkspaceLimitFormat": {
      return getWorkspaceLimitFormat(entry);
    }
    case "workbench.getWorkspaceLimitCounts": {
      return getWorkspaceLimitCounts(entry);
    }
    case "workbench.getWorkspaceLimitSelf": {
      return getWorkspaceLimitSelf(entry);
    }
    case "workbench.getEditorTabLimitRules": {
      return getEditorTabLimitRules(entry, args);
    }
    case "workbench.getEditorTabLimitRule": {
      return getEditorTabLimitRule(entry, args);
    }
    case "workbench.getEditorTabLimitFormat": {
      return getEditorTabLimitFormat(entry);
    }
    case "workbench.getEditorTabLimitCounts": {
      return getEditorTabLimitCounts(entry);
    }
    case "workbench.getEditorTabLimitSelf": {
      return getEditorTabLimitSelf(entry);
    }
    case "workbench.getRunConfigurationLimitRules": {
      return getRunConfigurationLimitRules(entry, args);
    }
    case "workbench.getRunConfigurationLimitRule": {
      return getRunConfigurationLimitRule(entry, args);
    }
    case "workbench.getRunConfigurationLimitFormat": {
      return getRunConfigurationLimitFormat(entry);
    }
    case "workbench.getRunConfigurationLimitCounts": {
      return getRunConfigurationLimitCounts(entry);
    }
    case "workbench.getRunConfigurationLimitSelf": {
      return getRunConfigurationLimitSelf(entry);
    }
    case "workbench.getLanguageServerLimitRules": {
      return getLanguageServerLimitRules(entry, args);
    }
    case "workbench.getLanguageServerLimitRule": {
      return getLanguageServerLimitRule(entry, args);
    }
    case "workbench.getLanguageServerLimitFormat": {
      return getLanguageServerLimitFormat(entry);
    }
    case "workbench.getLanguageServerLimitCounts": {
      return getLanguageServerLimitCounts(entry);
    }
    case "workbench.getLanguageServerLimitSelf": {
      return getLanguageServerLimitSelf(entry);
    }
    case "workbench.getFileWatcherLimitRules": {
      return getFileWatcherLimitRules(entry, args);
    }
    case "workbench.getFileWatcherLimitRule": {
      return getFileWatcherLimitRule(entry, args);
    }
    case "workbench.getFileWatcherLimitFormat": {
      return getFileWatcherLimitFormat(entry);
    }
    case "workbench.getFileWatcherLimitCounts": {
      return getFileWatcherLimitCounts(entry);
    }
    case "workbench.getFileWatcherLimitSelf": {
      return getFileWatcherLimitSelf(entry);
    }
    case "workbench.getProcessExecutionLimitRules": {
      return getProcessExecutionLimitRules(entry, args);
    }
    case "workbench.getProcessExecutionLimitRule": {
      return getProcessExecutionLimitRule(entry, args);
    }
    case "workbench.getProcessExecutionLimitFormat": {
      return getProcessExecutionLimitFormat(entry);
    }
    case "workbench.getProcessExecutionLimitCounts": {
      return getProcessExecutionLimitCounts(entry);
    }
    case "workbench.getProcessExecutionLimitSelf": {
      return getProcessExecutionLimitSelf(entry);
    }
    case "workbench.getEventSubscriptionLimitRules": {
      return getEventSubscriptionLimitRules(entry, args);
    }
    case "workbench.getEventSubscriptionLimitRule": {
      return getEventSubscriptionLimitRule(entry, args);
    }
    case "workbench.getEventSubscriptionLimitFormat": {
      return getEventSubscriptionLimitFormat(entry);
    }
    case "workbench.getEventSubscriptionLimitCounts": {
      return getEventSubscriptionLimitCounts(entry);
    }
    case "workbench.getEventSubscriptionLimitSelf": {
      return getEventSubscriptionLimitSelf(entry);
    }
    case "workbench.getIpcRequestLimitRules": {
      return getIpcRequestLimitRules(entry, args);
    }
    case "workbench.getIpcRequestLimitRule": {
      return getIpcRequestLimitRule(entry, args);
    }
    case "workbench.getIpcRequestLimitFormat": {
      return getIpcRequestLimitFormat(entry);
    }
    case "workbench.getIpcRequestLimitCounts": {
      return getIpcRequestLimitCounts(entry);
    }
    case "workbench.getIpcRequestLimitSelf": {
      return getIpcRequestLimitSelf(entry);
    }
    case "workbench.getTypecheckExecutionLimitRules": {
      return getTypecheckExecutionLimitRules(entry, args);
    }
    case "workbench.getTypecheckExecutionLimitRule": {
      return getTypecheckExecutionLimitRule(entry, args);
    }
    case "workbench.getTypecheckExecutionLimitFormat": {
      return getTypecheckExecutionLimitFormat(entry);
    }
    case "workbench.getTypecheckExecutionLimitCounts": {
      return getTypecheckExecutionLimitCounts(entry);
    }
    case "workbench.getTypecheckExecutionLimitSelf": {
      return getTypecheckExecutionLimitSelf(entry);
    }
    case "workbench.getGitOperationLimitRules": {
      return getGitOperationLimitRules(entry, args);
    }
    case "workbench.getGitOperationLimitRule": {
      return getGitOperationLimitRule(entry, args);
    }
    case "workbench.getGitOperationLimitFormat": {
      return getGitOperationLimitFormat(entry);
    }
    case "workbench.getGitOperationLimitCounts": {
      return getGitOperationLimitCounts(entry);
    }
    case "workbench.getGitOperationLimitSelf": {
      return getGitOperationLimitSelf(entry);
    }
    case "workbench.getDebugAdapterDetectionLimitRules": {
      return getDebugAdapterDetectionLimitRules(entry, args);
    }
    case "workbench.getDebugAdapterDetectionLimitRule": {
      return getDebugAdapterDetectionLimitRule(entry, args);
    }
    case "workbench.getDebugAdapterDetectionLimitFormat": {
      return getDebugAdapterDetectionLimitFormat(entry);
    }
    case "workbench.getDebugAdapterDetectionLimitCounts": {
      return getDebugAdapterDetectionLimitCounts(entry);
    }
    case "workbench.getDebugAdapterDetectionLimitSelf": {
      return getDebugAdapterDetectionLimitSelf(entry);
    }
    default:
      throw new Error(`未知の拡張 API です: ${method}`);
  }
}

type ChildMessage = {
  type?: string;
  requestId?: number;
  method?: string;
  argsJson?: string;
  ok?: boolean;
  resultJson?: string;
  error?: string | null;
};

/** 💡 イベントへ載せてよい相対パスだけを通す。絶対パスは落とす。 */
function asEventRelativePath(value: string | undefined): string | undefined {
  if (
    value === undefined ||
    value === "" ||
    value.length > EVENT_SUBSCRIPTION_LIMIT_LIMITS.pathChars ||
    path.isAbsolute(value) ||
    /^[a-zA-Z]:[\\/]/.test(value)
  ) {
    return undefined;
  }
  return value;
}

/**
 * 💡 所有ウィンドウの拡張のうち、`workspace.events` を宣言して
 * 💡 その種類を購読しているものだけへイベントを届ける。
 */
export function emitExtensionEvent(
  ownerId: number,
  event: ExtensionEvent,
): number {
  const payload: Record<string, unknown> = {};
  const relativePath = asEventRelativePath(event.relativePath);
  if (relativePath !== undefined) payload.relativePath = relativePath;
  const newRelativePath = asEventRelativePath(event.newRelativePath);
  if (newRelativePath !== undefined) {
    payload.newRelativePath = newRelativePath;
  }
  if (event.hasWorkspace !== undefined) {
    payload.hasWorkspace = event.hasWorkspace === true;
  }
  // 💡 ファイル監視へも同じ変化を届ける。外部変更は種類を特定できない
  // 💡 ため change として扱い、改名は delete＋create に分ける。
  const watcherEvents: { kind: ExtensionFileWatcherKind; relativePath: string }[] =
    [];
  if (relativePath !== undefined) {
    if (event.type === "didCreateFiles") {
      watcherEvents.push({ kind: "create", relativePath });
    } else if (event.type === "didDeleteFiles") {
      watcherEvents.push({ kind: "delete", relativePath });
    } else if (
      event.type === "didChangeFiles" ||
      event.type === "didSaveTextDocument"
    ) {
      watcherEvents.push({ kind: "change", relativePath });
    } else if (event.type === "didRenameFiles") {
      watcherEvents.push({ kind: "delete", relativePath });
      if (newRelativePath !== undefined) {
        watcherEvents.push({ kind: "create", relativePath: newRelativePath });
      }
    }
  }
  if (watcherEvents.length > 0) {
    const now = Date.now();
    for (const entry of running.values()) {
      if (
        entry.ownerId !== ownerId ||
        !entry.ready ||
        !entry.info.capabilities.includes("workspace.watch")
      ) {
        continue;
      }
      for (const watcher of entry.fileWatchers.values()) {
        for (const watcherEvent of watcherEvents) {
          if (
            (watcherEvent.kind === "create" && watcher.ignoreCreate) ||
            (watcherEvent.kind === "change" && watcher.ignoreChange) ||
            (watcherEvent.kind === "delete" && watcher.ignoreDelete) ||
            !watcher.matcher.test(watcherEvent.relativePath)
          ) {
            continue;
          }
          watcher.eventTimes = watcher.eventTimes.filter(
            (time) => now - time < WATCHER_EVENT_WINDOW_MS,
          );
          if (watcher.eventTimes.length >= MAX_WATCHER_EVENTS_PER_WINDOW) {
            continue;
          }
          watcher.eventTimes.push(now);
          try {
            entry.child.send({
              type: "watcherEvent",
              watcherId: watcher.id,
              kind: watcherEvent.kind,
              relativePath: watcherEvent.relativePath,
            });
          } catch {
            // 💡 既に切れているホストへは届けられないまま進む。
          }
        }
      }
    }
  }
  let delivered = 0;
  for (const entry of running.values()) {
    if (
      entry.ownerId !== ownerId ||
      !entry.ready ||
      !entry.info.capabilities.includes("workspace.events") ||
      (entry.eventSubscriptions.get(event.type) ?? 0) === 0
    ) {
      continue;
    }
    try {
      entry.child.send({
        type: "event",
        eventType: event.type,
        payloadJson: JSON.stringify(payload),
      });
      delivered += 1;
    } catch {
      // 💡 既に切れているホストへは届けられないまま進む。
    }
  }
  return delivered;
}

/** 💡 有効化された拡張を子プロセスで起動し、activate 完了まで待つ。 */
async function startExtensionNow(options: {
  info: ExtensionInfo;
  extensionDir: string;
  workspaceRoot: string | null;
  ownerId: number;
  onNotification: (notification: ExtensionNotification) => void;
  onStatusBarChange?: (change: ExtensionStatusBarChange) => void;
  onQuickPick?: (request: ExtensionQuickPickRequest | null) => void;
  onInputBox?: (request: ExtensionInputBoxRequest | null) => void;
  onProgress?: (items: ExtensionProgressItem[]) => void;
  onOutputChange?: (change: ExtensionOutputChange) => void;
  onTreeViewChange?: (change: ExtensionTreeViewChange) => void;
  onWebviewChange?: (change: ExtensionWebviewChange) => void;
  onWebviewMessage?: (message: ExtensionWebviewMessage) => void;
  onDiagnosticsChange?: (change: ExtensionDiagnosticsChange) => void;
  onLanguageProvidersChange?: (
    change: ExtensionLanguageProvidersChange,
  ) => void;
  onTaskProvidersChange?: (change: ExtensionTaskProvidersChange) => void;
  onDebugConfigurationProvidersChange?: (
    change: ExtensionDebugConfigurationProvidersChange,
  ) => void;
  onSnippetsChange?: (change: ExtensionSnippetsChange) => void;
  onKeybindingsChange?: (change: ExtensionKeybindingsChange) => void;
  onColorThemesChange?: (change: ExtensionColorThemesChange) => void;
  onIconThemesChange?: (change: ExtensionIconThemesChange) => void;
  onEditorRequest?: (request: ExtensionEditorRequest) => void;
  services?: ExtensionHostServices;
  storage?: ExtensionStorage;
}): Promise<ExtensionHostState> {
  const { info } = options;
  const key = extensionKey(info.scope, info.id);
  const existing = running.get(key);
  if (existing && existing.ready) return stateOf(key, true);
  const blocker = extensionStartBlocker(info);
  if (blocker !== null) throw new Error(blocker);
  const entryPath = await resolveExtensionEntry(
    options.extensionDir,
    info.main as string,
  );
  const child = fork(hostScriptPath(), [], {
    env: { ELECTRON_RUN_AS_NODE: "1" },
    execArgv: [],
    stdio: ["ignore", "pipe", "pipe", "ipc"],
  });
  const entry: RunningExtension = {
    key,
    info,
    ownerId: options.ownerId,
    workspaceRoot: options.workspaceRoot,
    child,
    registeredCommands: new Set(),
    terminals: new Map(),
    debugging: false,
    statusBarItems: new Map(),
    eventSubscriptions: new Map(),
    nextStatusBarId: 1,
    outputChannels: new Map(),
    nextOutputId: 1,
    treeViews: new Map(),
    nextTreeViewId: 1,
    webviewPanels: new Map(),
    nextWebviewId: 1,
    webviewMessageTimes: new Map(),
    diagnosticCollections: new Map(),
    nextDiagnosticsId: 1,
    fileWatchers: new Map(),
    nextFileWatcherId: 1,
    languageProviders: new Map(),
    nextLanguageProviderId: 1,
    languageRequestTimes: [],
    taskProviders: new Map(),
    nextTaskProviderId: 1,
    providedTasks: new Map(),
    runningProvidedTasks: new Map(),
    debugConfigurationProviders: new Map(),
    nextDebugConfigurationProviderId: 1,
    providedDebugConfigurations: new Map(),
    providedWorkRequestTimes: [],
    snippetRegistrations: new Map(),
    nextSnippetRegistrationId: 1,
    keybindingRegistrations: new Map(),
    nextKeybindingRegistrationId: 1,
    colorThemeRegistrations: new Map(),
    nextColorThemeRegistrationId: 1,
    iconThemeRegistrations: new Map(),
    nextIconThemeRegistrationId: 1,
    searchTimes: [],
    services: options.services ?? null,
    storage: options.storage ?? null,
    logs: [],
    error: null,
    ready: false,
    nextRequestId: 1,
    pendingInvokes: new Map(),
    onNotification: options.onNotification,
    onStatusBarChange: options.onStatusBarChange ?? (() => {}),
    onQuickPick: options.onQuickPick ?? null,
    onInputBox: options.onInputBox ?? null,
    onProgress: options.onProgress ?? null,
    onOutputChange: options.onOutputChange ?? (() => {}),
    onTreeViewChange: options.onTreeViewChange ?? (() => {}),
    onWebviewChange: options.onWebviewChange ?? (() => {}),
    onWebviewMessage: options.onWebviewMessage ?? (() => {}),
    onDiagnosticsChange: options.onDiagnosticsChange ?? (() => {}),
    onLanguageProvidersChange:
      options.onLanguageProvidersChange ?? (() => {}),
    onTaskProvidersChange: options.onTaskProvidersChange ?? (() => {}),
    onDebugConfigurationProvidersChange:
      options.onDebugConfigurationProvidersChange ?? (() => {}),
    onSnippetsChange: options.onSnippetsChange ?? (() => {}),
    onKeybindingsChange: options.onKeybindingsChange ?? (() => {}),
    onColorThemesChange: options.onColorThemesChange ?? (() => {}),
    onIconThemesChange: options.onIconThemesChange ?? (() => {}),
    onEditorRequest: options.onEditorRequest ?? null,
    editorRequestTimes: [],
    workbenchOperationTimes: [],
    runningWorkbenchTasks: new Map(),
    lastWorkbenchTaskResults: new Map(),
    workbenchTasksDisposed: false,
    pendingEditorRequests: new Map(),
    pendingNotifications: new Map(),
    progressItems: new Map(),
    pendingInputBox: null,
    pendingQuickPick: null,
  };
  running.set(key, entry);
  lastErrors.delete(key);
  child.stdout?.on("data", (chunk: Buffer) =>
    pushLog(entry, chunk.toString("utf8").trimEnd()),
  );
  child.stderr?.on("data", (chunk: Buffer) =>
    pushLog(entry, chunk.toString("utf8").trimEnd()),
  );
  child.on("message", (raw: ChildMessage) => {
    if (raw.type === "api" && typeof raw.requestId === "number") {
      const requestId = raw.requestId;
      let args: Record<string, unknown> = {};
      try {
        const parsed: unknown = JSON.parse(raw.argsJson ?? "{}");
        if (typeof parsed === "object" && parsed !== null) {
          args = parsed as Record<string, unknown>;
        }
      } catch {
        args = {};
      }
      handleApiCall(entry, String(raw.method ?? ""), args).then(
        (result) =>
          child.send({
            type: "apiResponse",
            requestId,
            ok: true,
            resultJson: JSON.stringify(result ?? null),
            error: null,
          }),
        (error: unknown) => {
          const message =
            error instanceof Error ? error.message : String(error);
          // 💡 宣言外コマンドの登録は契約違反としてホストを止める。
          if (raw.method === "commands.registered") {
            entry.error = message;
            lastErrors.set(key, message);
            child.kill("SIGKILL");
          }
          child.send({
            type: "apiResponse",
            requestId,
            ok: false,
            resultJson: "null",
            error: message,
          });
        },
      );
      return;
    }
    if (
      (raw.type === "invokeResult" ||
        raw.type === "languageResult" ||
        raw.type === "providedWorkResult") &&
      typeof raw.requestId === "number"
    ) {
      const pending = entry.pendingInvokes.get(raw.requestId);
      if (!pending) return;
      entry.pendingInvokes.delete(raw.requestId);
      clearTimeout(pending.timer);
      if (raw.ok) {
        try {
          pending.resolve(JSON.parse(raw.resultJson ?? "null"));
        } catch {
          pending.resolve(null);
        }
      } else {
        pending.reject(
          new Error(raw.error ?? "拡張の実行に失敗しました。"),
        );
      }
    }
  });
  child.on("exit", (code) => {
    cleanupEntryResources(entry);
    if (running.get(key) === entry) running.delete(key);
    for (const pending of entry.pendingInvokes.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error("拡張ホストが終了しました。"));
    }
    entry.pendingInvokes.clear();
    if (entry.error === null && code !== 0 && code !== null) {
      lastErrors.set(key, `拡張ホストが異常終了しました（code ${code}）。`);
    }
  });

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("拡張の起動がタイムアウトしました。"));
      }, ACTIVATION_TIMEOUT_MS);
      const onMessage = (raw: ChildMessage): void => {
        if (raw.type === "ready") {
          cleanup();
          resolve();
        } else if (raw.type === "fatal") {
          cleanup();
          reject(new Error(raw.error ?? "拡張の起動に失敗しました。"));
        }
      };
      const onExit = (): void => {
        cleanup();
        reject(new Error("拡張ホストが起動前に終了しました。"));
      };
      const cleanup = (): void => {
        clearTimeout(timer);
        child.off("message", onMessage);
        child.off("exit", onExit);
      };
      child.on("message", onMessage);
      child.on("exit", onExit);
      child.send({
        type: "init",
        extensionId: info.id,
        entryPath,
        apiVersion: EXTENSION_API_VERSION,
        capabilities: info.capabilities,
        declaredCommands: info.commands.map((command) => command.command),
      });
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    lastErrors.set(key, message);
    if (running.get(key) === entry) running.delete(key);
    child.kill("SIGKILL");
    throw error instanceof Error ? error : new Error(message);
  }
  entry.ready = true;
  return stateOf(key, true);
}

// 💡 起動中の拡張。並行した起動要求で子プロセスを二重に作らない。
const pendingStarts = new Map<string, Promise<ExtensionHostState>>();

/**
 * 💡 拡張を起動する。同じ拡張への並行要求は進行中の起動を共有し、
 * 💡 既に起動済みならそのまま返す。
 */
export function startExtension(
  options: Parameters<typeof startExtensionNow>[0],
): Promise<ExtensionHostState> {
  const key = extensionKey(options.info.scope, options.info.id);
  const existing = running.get(key);
  if (existing && existing.ready) {
    return Promise.resolve(stateOf(key, true));
  }
  const pending = pendingStarts.get(key);
  if (pending !== undefined) return pending;
  const run = startExtensionNow(options);
  pendingStarts.set(key, run);
  void run
    .catch(() => undefined)
    .finally(() => {
      if (pendingStarts.get(key) === run) pendingStarts.delete(key);
    });
  return run;
}

/** 💡 実行中の拡張を止める。deactivate を待ってから強制終了する。 */
export function stopExtension(
  scope: "user" | "workspace",
  id: string,
): boolean {
  const key = extensionKey(scope, id);
  const entry = running.get(key);
  if (!entry) return false;
  running.delete(key);
  cleanupEntryResources(entry);
  try {
    entry.child.send({ type: "deactivate" });
  } catch {
    // 💡 既に切れている場合はそのまま強制終了へ進む。
  }
  const child = entry.child;
  setTimeout(
    () => child.kill("SIGKILL"),
    ACTIVATION_LIMITS.deactivateGraceMs,
  ).unref();
  return true;
}

/** 💡 所有ウィンドウが閉じたときに、その拡張をすべて止める。 */
export function stopExtensionsForOwner(ownerId: number): void {
  for (const entry of [...running.values()]) {
    if (entry.ownerId === ownerId) {
      stopExtension(entry.info.scope, entry.info.id);
    }
  }
}

/** 💡 起動済み拡張のコマンドを実行し、結果を返す。 */
export async function invokeExtensionCommand(
  scope: "user" | "workspace",
  id: string,
  command: string,
  args: unknown[] = [],
): Promise<unknown> {
  const key = extensionKey(scope, id);
  const entry = running.get(key);
  if (!entry || !entry.ready) {
    throw new Error("拡張が起動していません。有効化してから実行してください。");
  }
  if (!entry.registeredCommands.has(command)) {
    throw new Error(`コマンドが登録されていません: ${command}`);
  }
  const requestId = entry.nextRequestId;
  entry.nextRequestId += 1;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      entry.pendingInvokes.delete(requestId);
      reject(new Error("コマンドの実行がタイムアウトしました。"));
    }, INVOKE_TIMEOUT_MS);
    entry.pendingInvokes.set(requestId, { resolve, reject, timer });
    entry.child.send({
      type: "invoke",
      requestId,
      command,
      argsJson: JSON.stringify(args),
    });
  });
}

/**
 * 💡 ステータスバー項目のクリック。項目に結び付いた宣言済みコマンド
 * 💡 だけを実行し、所有ウィンドウ以外からの操作は拒否する。
 */
export async function invokeStatusBarItem(
  ownerId: number,
  scope: "user" | "workspace",
  id: string,
  itemId: string,
): Promise<unknown> {
  const entry = running.get(extensionKey(scope, id));
  if (!entry || !entry.ready || entry.ownerId !== ownerId) {
    throw new Error("拡張が起動していません。有効化してから実行してください。");
  }
  requireCapability(entry, "statusbar");
  const item = requireOwnedStatusBarItem(entry, itemId);
  if (!item.visible || item.command === null) {
    throw new Error("このステータスバー項目にはコマンドが結び付いていません。");
  }
  // 💡 実行直前にも宣言済みかを再検証する。
  const command = asStatusBarCommand(entry, item.command);
  if (command === null) {
    throw new Error("このステータスバー項目にはコマンドが結び付いていません。");
  }
  return invokeExtensionCommand(scope, id, command);
}


/**
 * 💡 ツリービュー項目のクリック。項目に結び付いた宣言済みコマンド
 * 💡 だけを実行し、所有ウィンドウ以外からの操作は拒否する。
 * 💡 commandArgs は Main 側の保持分だけを渡す。
 */
export async function invokeTreeItem(
  ownerId: number,
  scope: "user" | "workspace",
  id: string,
  viewId: string,
  itemId: string,
): Promise<unknown> {
  const entry = running.get(extensionKey(scope, id));
  if (!entry || !entry.ready || entry.ownerId !== ownerId) {
    throw new Error("拡張が起動していません。有効化してから実行してください。");
  }
  requireCapability(entry, "treeview");
  const view = requireOwnedTreeView(entry, viewId);
  if (!view.visible) {
    throw new Error("非表示のツリービュー項目は実行できません。");
  }
  const item = findTreeItem(view.items, itemId);
  if (item === null || item.command === null) {
    throw new Error("このツリービュー項目にはコマンドが結び付いていません。");
  }
  // 💡 実行直前にも宣言済みかを再検証する。
  const command = asDeclaredCommand(entry, item.command, "ツリービュー項目");
  return invokeExtensionCommand(scope, id, command, [...item.commandArgs]);
}

/**
 * 💡 キーバインドの実行。結び付いた宣言済みコマンドだけを実行し、
 * 💡 所有ウィンドウ以外からの操作は拒否する。args は Main 側の
 * 💡 保持分だけを渡し、実行直前にも宣言済みかを再検証する。
 */
export async function invokeKeybinding(
  ownerId: number,
  scope: "user" | "workspace",
  id: string,
  registrationId: string,
  bindingId: string,
): Promise<unknown> {
  const entry = running.get(extensionKey(scope, id));
  if (!entry || !entry.ready || entry.ownerId !== ownerId) {
    throw new Error("拡張が起動していません。有効化してから実行してください。");
  }
  requireCapability(entry, "keybindings");
  const registration = requireOwnedKeybindingRegistration(
    entry,
    registrationId,
  );
  const binding = registration.bindings.find(
    (candidate) => candidate.id === bindingId,
  );
  if (binding === undefined) {
    throw new Error("このキーバインドは登録されていません。");
  }
  const command = asDeclaredCommand(entry, binding.command, "キーバインド");
  return invokeExtensionCommand(scope, id, command, [...binding.args]);
}

/**
 * 💡 Webview からのメッセージを拡張へ届ける。所有ウィンドウからだけ
 * 💡 受け付け、権限・所有パネル・表示状態・形・頻度を Main で検証する。
 */
export function deliverWebviewMessage(
  ownerId: number,
  scope: "user" | "workspace",
  id: string,
  panelId: string,
  message: unknown,
): boolean {
  const entry = running.get(extensionKey(scope, id));
  if (!entry || !entry.ready || entry.ownerId !== ownerId) return false;
  if (!entry.info.capabilities.includes("webview")) return false;
  const panel = entry.webviewPanels.get(panelId);
  if (panel === undefined || !panel.visible) return false;
  let validated: unknown;
  try {
    validated = asWebviewMessage(message);
  } catch {
    return false;
  }
  if (!checkWebviewMessageRate(entry, panelId)) return false;
  try {
    entry.child.send({
      type: "webviewMessage",
      panelId,
      messageJson: JSON.stringify(validated),
    });
  } catch {
    return false;
  }
  return true;
}

/**
 * 💡 クイックピックの選択結果を受け取る。所有ウィンドウからの
 * 💡 添字だけを受け付け、value は Main 側の保持分から返す。
 * 💡 indices が null ならキャンセル。
 */
export function resolveQuickPick(
  ownerId: number,
  requestId: number,
  indices: number[] | null,
): boolean {
  for (const entry of running.values()) {
    const pending = entry.pendingQuickPick;
    if (
      entry.ownerId !== ownerId ||
      pending === null ||
      pending.requestId !== requestId
    ) {
      continue;
    }
    if (indices === null) return settleQuickPick(entry, null);
    const unique = [...new Set(indices)];
    if (
      unique.length !== indices.length ||
      unique.some(
        (index) =>
          !Number.isInteger(index) ||
          index < 0 ||
          index >= pending.items.length,
      ) ||
      (!pending.canPickMany && unique.length > 1)
    ) {
      return false;
    }
    const picked = unique.map((index) => ({
      index,
      ...pending.items[index],
    }));
    return settleQuickPick(
      entry,
      pending.canPickMany ? picked : (picked[0] ?? null),
    );
  }
  return false;
}


/**
 * 💡 入力ボックスの結果を受け取る。所有ウィンドウからだけ受け付け、
 * 💡 値は要求した拡張だけへ返し、ログや他拡張へは渡さない。
 * 💡 value が null ならキャンセル。
 */
export function resolveInputBox(
  ownerId: number,
  requestId: number,
  value: string | null,
): boolean {
  if (value !== null && value.length > MAX_INPUT_BOX_RESULT_CHARS) {
    return false;
  }
  for (const entry of running.values()) {
    const pending = entry.pendingInputBox;
    if (
      entry.ownerId !== ownerId ||
      pending === null ||
      pending.requestId !== requestId
    ) {
      continue;
    }
    return settleInputBox(entry, value);
  }
  return false;
}

/**
 * 💡 エディタ操作の結果を受け取る。所有ウィンドウからだけ受け付け、
 * 💡 結果の形を Main で検証してから要求した拡張だけへ返す。
 * 💡 形が不正な結果は「対象なし」として扱う（fail-closed）。
 */
export function resolveEditorRequest(
  ownerId: number,
  requestId: number,
  result: unknown,
): boolean {
  for (const entry of running.values()) {
    if (entry.ownerId !== ownerId) continue;
    const pending = entry.pendingEditorRequests.get(requestId);
    if (pending === undefined) continue;
    entry.pendingEditorRequests.delete(requestId);
    clearTimeout(pending.timer);
    if (pending.kind === "getActive") {
      pending.resolve(result === null ? null : asActiveEditor(result));
    } else if (pending.kind === "listTabs") {
      pending.resolve(asTabsResult(result));
    } else if (pending.kind === "executeCommand") {
      const record =
        typeof result === "object" && result !== null
          ? (result as Record<string, unknown>)
          : null;
      const commandId =
        record?.applied === true && typeof record.commandId === "string"
          ? record.commandId
          : null;
      const command =
        commandId !== null && isWorkbenchCommandId(commandId)
          ? (WORKBENCH_COMMANDS.find(
              (candidate) => candidate.id === commandId,
            ) ?? null)
          : null;
      pending.resolve({
        applied: command !== null,
        command: command === null ? null : { ...command },
      } satisfies ExtensionWorkbenchCommandResult);
    } else if (
      pending.kind === "activateTab" ||
      pending.kind === "openFile"
    ) {
      const record =
        typeof result === "object" && result !== null
          ? (result as Record<string, unknown>)
          : null;
      const tab =
        record?.applied === true ? asTabInfo(record.tab) : null;
      pending.resolve({
        applied: tab !== null,
        tab,
      } satisfies ExtensionTabOperationResult);
    } else {
      const record =
        typeof result === "object" && result !== null
          ? (result as Record<string, unknown>)
          : null;
      const applied = record?.applied === true;
      pending.resolve({
        applied,
        selection:
          applied && record !== null
            ? asEditorSelection(record.selection)
            : null,
      } satisfies ExtensionEditorEditResult);
    }
    return true;
  }
  return false;
}

/**
 * 💡 進捗表示のキャンセル要求。所有ウィンドウからだけ受け付け、
 * 💡 cancellable なものだけを対象に拡張へ通知する。
 */
export function cancelProgress(ownerId: number, progressId: number): boolean {
  for (const entry of running.values()) {
    if (entry.ownerId !== ownerId) continue;
    const item = entry.progressItems.get(progressId);
    if (item === undefined) continue;
    if (!item.cancellable || item.cancelled) return false;
    item.cancelled = true;
    notifyProgress(ownerId);
    try {
      entry.child.send({ type: "progressCancel", progressId });
    } catch {
      // 💡 既に切れているホストへは通知できないまま進む。
    }
    return true;
  }
  return false;
}

/**
 * 💡 通知ボタンの選択を受け取る。所有ウィンドウからだけ受け付け、
 * 💡 実行できるのは通知に結び付いた宣言済みコマンドだけ。
 * 💡 actionIndex が null なら閉じたものとして扱う。
 */
export async function resolveNotification(
  ownerId: number,
  notificationId: number,
  actionIndex: number | null,
): Promise<boolean> {
  for (const entry of running.values()) {
    if (entry.ownerId !== ownerId) continue;
    const pending = entry.pendingNotifications.get(notificationId);
    if (pending === undefined) continue;
    if (actionIndex === null) {
      return settleNotification(entry, notificationId, null);
    }
    if (
      !Number.isInteger(actionIndex) ||
      actionIndex < 0 ||
      actionIndex >= pending.actions.length
    ) {
      return false;
    }
    const action = pending.actions[actionIndex];
    // 💡 実行直前にも宣言済みかを再検証する。
    const command = asDeclaredCommand(entry, action.command, "通知のボタン");
    settleNotification(entry, notificationId, { ...action, command });
    await invokeExtensionCommand(entry.info.scope, entry.info.id, command);
    return true;
  }
  return false;
}

/**
 * 💡 所有ウィンドウの拡張が登録した言語機能を呼び、結果を集約する。
 * 💡 対象は `languages` 権限を宣言し、言語IDに合うプロバイダーだけ。
 * 💡 要求は相対パス・現在行・単語だけに絞り、頻度と応答時間に
 * 💡 上限を設ける。失敗したプロバイダーは結果から外して進む。
 */
export async function invokeLanguageProviders(
  ownerId: number,
  kind: ExtensionLanguageProviderKind,
  request: ExtensionLanguageRequest,
): Promise<ExtensionLanguageResult> {
  const empty: ExtensionLanguageResult = {
    completions: [],
    hovers: [],
    definitions: [],
  };
  if (
    !LANGUAGE_ID_PATTERN.test(request.languageId) ||
    request.relativePath === "" ||
    request.relativePath.length > MAX_PATH_CHARS ||
    path.isAbsolute(request.relativePath) ||
    /^[a-zA-Z]:[\\/]/.test(request.relativePath) ||
    request.relativePath.split("/").includes("..") ||
    !Number.isInteger(request.line) ||
    request.line < 1 ||
    request.line > MAX_DIAGNOSTIC_POSITION ||
    !Number.isInteger(request.column) ||
    request.column < 1 ||
    request.column > MAX_DIAGNOSTIC_POSITION
  ) {
    return empty;
  }
  const bounded: ExtensionLanguageRequest = {
    languageId: request.languageId,
    relativePath: request.relativePath,
    line: request.line,
    column: request.column,
    word: sanitizeStatusBarText(request.word, MAX_LANGUAGE_WORD_CHARS),
    lineText: sanitizeOutputText(request.lineText).slice(
      0,
      MAX_LANGUAGE_LINE_CHARS,
    ),
  };
  const targets: {
    entry: RunningExtension;
    provider: ExtensionLanguageProvider;
  }[] = [];
  const now = Date.now();
  for (const entry of running.values()) {
    if (
      entry.ownerId !== ownerId ||
      !entry.ready ||
      !entry.info.capabilities.includes("languages")
    ) {
      continue;
    }
    const matched = [...entry.languageProviders.values()].filter(
      (provider) =>
        provider.kind === kind &&
        (provider.languages.includes("*") ||
          provider.languages.includes(bounded.languageId)),
    );
    if (matched.length === 0) continue;
    entry.languageRequestTimes = entry.languageRequestTimes.filter(
      (time) => now - time < LANGUAGE_REQUEST_WINDOW_MS,
    );
    if (
      entry.languageRequestTimes.length >= MAX_LANGUAGE_REQUESTS_PER_WINDOW
    ) {
      continue;
    }
    entry.languageRequestTimes.push(now);
    for (const provider of matched) targets.push({ entry, provider });
  }
  const results = await Promise.all(
    targets.map(async ({ entry, provider }) => {
      try {
        const raw = await new Promise<unknown>((resolve, reject) => {
          const requestId = entry.nextRequestId;
          entry.nextRequestId += 1;
          const timer = setTimeout(() => {
            entry.pendingInvokes.delete(requestId);
            reject(new Error("言語機能の応答がタイムアウトしました。"));
          }, LANGUAGE_REQUEST_TIMEOUT_MS);
          entry.pendingInvokes.set(requestId, { resolve, reject, timer });
          try {
            entry.child.send({
              type: "languageRequest",
              requestId,
              providerId: provider.id,
              kind,
              requestJson: JSON.stringify(bounded),
            });
          } catch (error) {
            entry.pendingInvokes.delete(requestId);
            clearTimeout(timer);
            reject(
              error instanceof Error ? error : new Error(String(error)),
            );
          }
        });
        if (kind === "completion") {
          return { completions: asCompletionItems(raw) };
        }
        if (kind === "hover") {
          const hover = asHover(raw);
          return { hovers: hover === null ? [] : [hover] };
        }
        return {
          definitions: await asDefinitionLocations(entry, raw),
        };
      } catch (error) {
        pushLog(
          entry,
          `言語機能（${kind}）に失敗しました: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        return {};
      }
    }),
  );
  for (const result of results) {
    if (result.completions) empty.completions.push(...result.completions);
    if (result.hovers) empty.hovers.push(...result.hovers);
    if (result.definitions) empty.definitions.push(...result.definitions);
  }
  empty.completions = empty.completions.slice(0, MAX_COMPLETION_ITEMS_TOTAL);
  return empty;
}

/**
 * 💡 所有ウィンドウの拡張が提供するタスクを集約する。対象は
 * 💡 `tasks` 権限を宣言したプロバイダーだけで、定義は Main 側で
 * 💡 検証して保持し、表示用だけを返す。失敗したプロバイダーは
 * 💡 結果から外して進む。
 */
export async function listExtensionTasks(
  ownerId: number,
): Promise<ExtensionProvidedTask[]> {
  const targets: {
    entry: RunningExtension;
    provider: ExtensionTaskProvider;
  }[] = [];
  for (const entry of running.values()) {
    if (
      entry.ownerId !== ownerId ||
      !entry.ready ||
      !entry.info.capabilities.includes("tasks")
    ) {
      continue;
    }
    for (const provider of entry.taskProviders.values()) {
      targets.push({ entry, provider });
    }
  }
  const results = await Promise.all(
    targets.map(async ({ entry, provider }) => {
      try {
        const raw = await requestProvidedWork(entry, "tasks", provider.id);
        return { ok: true, provided: await asProvidedTasks(entry, provider, raw) };
      } catch (error) {
        pushLog(
          entry,
          `タスクの取得に失敗しました: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        return { ok: false, provided: [] };
      }
    }),
  );
  const tasks: ExtensionProvidedTask[] = [];
  for (const [index, result] of results.entries()) {
    const { entry } = targets[index];
    // 💡 取得に失敗したプロバイダーは前回の一覧をそのまま使う。
    // 💡 一時的なタイムアウトで一覧が空にならないようにする。
    const provided = result.ok
      ? result.provided
      : [...entry.providedTasks.values()].filter((task) =>
          task.id.startsWith(`${targets[index].provider.id}-`),
        );
    if (result.ok) {
      for (const [taskId] of entry.providedTasks) {
        if (taskId.startsWith(`${targets[index].provider.id}-`)) {
          entry.providedTasks.delete(taskId);
        }
      }
    }
    for (const task of provided) {
      if (tasks.length >= MAX_PROVIDED_TASKS_TOTAL) break;
      entry.providedTasks.set(task.id, task);
      tasks.push({
        id: task.id,
        extensionId: task.extensionId,
        scope: task.scope,
        type: task.type,
        label: task.label,
        detail: task.detail,
      });
    }
  }
  return tasks;
}

/**
 * 💡 拡張が提供したタスクを実行する。所有ウィンドウから id だけを
 * 💡 受け付け、定義は Main 側の保持分を再検証してから、アプリが
 * 💡 決めた形で実行する。workspace 型は tasks.json を読み直す。
 */
export async function runExtensionTask(
  ownerId: number,
  scope: "user" | "workspace",
  id: string,
  taskId: string,
): Promise<TaskRunResult> {
  const entry = running.get(extensionKey(scope, id));
  if (!entry || !entry.ready || entry.ownerId !== ownerId) {
    throw new Error("拡張が起動していません。有効化してから実行してください。");
  }
  requireCapability(entry, "tasks");
  const root = requireWorkspaceRoot(entry);
  const task = entry.providedTasks.get(taskId);
  if (task === undefined) {
    throw new Error(
      "このタスクは一覧にありません。再読み込みしてから実行してください。",
    );
  }
  if (entry.runningProvidedTasks.has(taskId)) {
    throw new Error(`タスクは既に実行中です: ${task.label}`);
  }
  // 💡 実行直前にも定義を再検証する（パス境界を含む）。
  const provider = [...entry.taskProviders.values()].find(
    (candidate) => taskId.startsWith(`${candidate.id}-`),
  );
  if (provider === undefined) {
    throw new Error("このタスクのプロバイダーは解除されています。");
  }
  const [validated] = await asProvidedTasks(entry, provider, [
    task.type === "workspace"
      ? { label: task.label, detail: task.detail, taskLabel: task.taskLabel }
      : task.type === "npm"
        ? { label: task.label, detail: task.detail, script: task.script }
        : {
            label: task.label,
            detail: task.detail,
            program: task.program,
            args: task.args,
          },
  ]);
  const internalLabel =
    validated.type === "workspace"
      ? (validated.taskLabel as string)
      : `extension:${scope}:${id}:${taskId}`;
  if (isTaskRunning(internalLabel)) {
    throw new Error(`タスクは既に実行中です: ${task.label}`);
  }
  entry.runningProvidedTasks.set(taskId, internalLabel);
  try {
    if (validated.type === "workspace") {
      return await runTask(root, internalLabel);
    }
    // 💡 コマンドと引数の形はアプリが決める。拡張は指定できない。
    const command =
      validated.type === "npm"
        ? "npm"
        : validated.type === "node"
          ? "node"
          : process.platform === "win32"
            ? "python"
            : "python3";
    const args =
      validated.type === "npm"
        ? ["run", validated.script as string]
        : [validated.program as string, ...validated.args];
    return await runTaskDefinition(root, {
      label: internalLabel,
      command,
      args,
      cwd: ".",
    });
  } finally {
    entry.runningProvidedTasks.delete(taskId);
  }
}

/**
 * 💡 実行中の提供タスクを止める。所有ウィンドウからだけ受け付け、
 * 💡 自分が開始したものだけを対象にする。
 */
export function stopExtensionTask(
  ownerId: number,
  scope: "user" | "workspace",
  id: string,
  taskId: string,
): boolean {
  const entry = running.get(extensionKey(scope, id));
  if (!entry || !entry.ready || entry.ownerId !== ownerId) return false;
  if (!entry.info.capabilities.includes("tasks")) return false;
  const label = entry.runningProvidedTasks.get(taskId);
  if (label === undefined) return false;
  return stopTask(label).stopped;
}

/**
 * 💡 所有ウィンドウの拡張が提供するデバッグ構成を集約する。対象は
 * 💡 `debug.configurations` 権限を宣言したプロバイダーだけで、
 * 💡 定義は Main 側で検証して保持し、表示用だけを返す。
 */
export async function listExtensionDebugConfigurations(
  ownerId: number,
): Promise<ExtensionProvidedDebugConfiguration[]> {
  const targets: {
    entry: RunningExtension;
    provider: ExtensionDebugConfigurationProvider;
  }[] = [];
  for (const entry of running.values()) {
    if (
      entry.ownerId !== ownerId ||
      !entry.ready ||
      !entry.info.capabilities.includes("debug.configurations")
    ) {
      continue;
    }
    for (const provider of entry.debugConfigurationProviders.values()) {
      targets.push({ entry, provider });
    }
  }
  const results = await Promise.all(
    targets.map(async ({ entry, provider }) => {
      try {
        const raw = await requestProvidedWork(
          entry,
          "debugConfigurations",
          provider.id,
        );
        return {
          ok: true,
          provided: await asProvidedDebugConfigurations(entry, provider, raw),
        };
      } catch (error) {
        pushLog(
          entry,
          `デバッグ構成の取得に失敗しました: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        return { ok: false, provided: [] };
      }
    }),
  );
  const configurations: ExtensionProvidedDebugConfiguration[] = [];
  for (const [index, result] of results.entries()) {
    const { entry, provider } = targets[index];
    // 💡 取得失敗時は前回の一覧を保持する（タスク側と同じ扱い）。
    const provided = result.ok
      ? result.provided
      : [...entry.providedDebugConfigurations.values()].filter(
          (configuration) =>
            configuration.id.startsWith(`${provider.id}-`),
        );
    if (result.ok) {
      for (const [configurationId] of entry.providedDebugConfigurations) {
        if (configurationId.startsWith(`${provider.id}-`)) {
          entry.providedDebugConfigurations.delete(configurationId);
        }
      }
    }
    for (const configuration of provided) {
      if (
        configurations.length >= MAX_PROVIDED_DEBUG_CONFIGURATIONS_TOTAL
      ) {
        break;
      }
      entry.providedDebugConfigurations.set(configuration.id, configuration);
      configurations.push({
        id: configuration.id,
        extensionId: configuration.extensionId,
        scope: configuration.scope,
        type: configuration.type,
        name: configuration.name,
        detail: configuration.detail,
        program: configuration.program,
      });
    }
  }
  return configurations;
}

/**
 * 💡 拡張が提供したデバッグ構成を開始する。所有ウィンドウから id と
 * 💡 ブレークポイントだけを受け付け、定義は Main 側の保持分を
 * 💡 再検証してから、本体と同じ後端選択・所有権で開始する。
 */
export async function startExtensionDebugConfiguration(
  ownerId: number,
  scope: "user" | "workspace",
  id: string,
  configurationId: string,
  breakpoints: ExtensionBreakpoint[] = [],
): Promise<{ backend: string; name: string; program: string }> {
  const entry = running.get(extensionKey(scope, id));
  if (!entry || !entry.ready || entry.ownerId !== ownerId) {
    throw new Error("拡張が起動していません。有効化してから実行してください。");
  }
  requireCapability(entry, "debug.configurations");
  const root = requireWorkspaceRoot(entry);
  const configuration =
    entry.providedDebugConfigurations.get(configurationId);
  if (configuration === undefined) {
    throw new Error(
      "このデバッグ構成は一覧にありません。再読み込みしてから開始してください。",
    );
  }
  const provider = [...entry.debugConfigurationProviders.values()].find(
    (candidate) => configurationId.startsWith(`${candidate.id}-`),
  );
  if (provider === undefined) {
    throw new Error("このデバッグ構成のプロバイダーは解除されています。");
  }
  // 💡 実行直前にも定義とブレークポイントのパスを再検証する。
  const [validated] = await asProvidedDebugConfigurations(entry, provider, [
    {
      name: configuration.name,
      detail: configuration.detail,
      program: configuration.program,
      ...(configuration.adapterId === null
        ? {}
        : { adapter: configuration.adapterId }),
    },
  ]);
  const validBreakpoints: ExtensionBreakpoint[] = [];
  for (const breakpoint of asBreakpoints(breakpoints)) {
    validBreakpoints.push({
      relativePath: await asWorkspaceRelativePath(
        entry,
        breakpoint.relativePath,
        "ブレークポイント",
      ),
      line: breakpoint.line,
    });
  }
  const services = requireServices(entry);
  const result = await services.startDebugging({
    workspaceRoot: root,
    relativePath: validated.program,
    breakpoints: validBreakpoints,
    adapterId: validated.adapterId,
  });
  entry.debugging = true;
  return {
    backend: result.backend,
    name: validated.name,
    program: validated.program,
  };
}

/** 💡 拡張の現在の実行状態を返す。 */
export function stateOf(key: string, enabled: boolean): ExtensionHostState {
  const entry = running.get(key);
  return {
    enabled,
    running: entry?.ready === true,
    registeredCommands: entry ? [...entry.registeredCommands] : [],
    terminals: entry ? [...entry.terminals.values()] : [],
    debugging: entry?.debugging === true,
    statusBarItems: entry
      ? [...entry.statusBarItems.values()].map((item) => ({ ...item }))
      : [],
    progressItems: entry
      ? [...entry.progressItems.values()].map((item) => ({ ...item }))
      : [],
    outputChannels: entry
      ? [...entry.outputChannels.values()].map((channel) => ({
          ...channel,
        }))
      : [],
    treeViews: entry
      ? [...entry.treeViews.values()].map(publicTreeView)
      : [],
    webviewPanels: entry
      ? [...entry.webviewPanels.values()].map((panel) => ({ ...panel }))
      : [],
    diagnosticCollections: entry
      ? [...entry.diagnosticCollections.values()].map((collection) => ({
          ...collection,
          diagnostics: collection.diagnostics.map((item) => ({ ...item })),
        }))
      : [],
    fileWatchers: entry
      ? [...entry.fileWatchers.values()].map((watcher) => ({
          id: watcher.id,
          pattern: watcher.pattern,
        }))
      : [],
    languageProviders: entry
      ? [...entry.languageProviders.values()].map((provider) => ({
          ...provider,
          languages: [...provider.languages],
          triggerCharacters: [...provider.triggerCharacters],
        }))
      : [],
    taskProviders: entry
      ? [...entry.taskProviders.values()].map((provider) => ({ ...provider }))
      : [],
    debugConfigurationProviders: entry
      ? [...entry.debugConfigurationProviders.values()].map((provider) => ({
          ...provider,
        }))
      : [],
    snippetRegistrations: entry
      ? [...entry.snippetRegistrations.values()].map((registration) => ({
          ...registration,
          languages: [...registration.languages],
          snippets: registration.snippets.map((snippet) => ({
            ...snippet,
          })),
        }))
      : [],
    keybindingRegistrations: entry
      ? [...entry.keybindingRegistrations.values()].map(
          publicKeybindingRegistration,
        )
      : [],
    colorThemeRegistrations: entry
      ? [...entry.colorThemeRegistrations.values()].map(
          publicColorThemeRegistration,
        )
      : [],
    iconThemeRegistrations: entry
      ? [...entry.iconThemeRegistrations.values()].map(
          publicIconThemeRegistration,
        )
      : [],
    eventSubscriptions: entry ? [...entry.eventSubscriptions.keys()] : [],
    error: entry?.error ?? lastErrors.get(key) ?? null,
    logs: entry ? [...entry.logs] : [],
  };
}
