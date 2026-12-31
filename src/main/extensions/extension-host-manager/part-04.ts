// 🧩 Extension Host 管理の分割ファイル 4/9（getEditorTabOperation 〜 getWebviewCounts）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  EXTENSION_API_VERSION,
} from "../../../shared/extension-api.ts";
import {
  editorTabOperationForId,
  EDITOR_TAB_OPERATION_FIELDS,
  EDITOR_TAB_CATEGORY_VALUES,
  EDITOR_TAB_OPERATIONS,
} from "../../../shared/editor-tab-info.ts";
import {
  type WorkbenchOperationInfo,
  type WorkbenchLimitInfo,
  type WorkbenchCategoryId,
  WORKBENCH_CATEGORY_VALUES,
  WORKBENCH_OPERATIONS,
  workbenchOperationForId,
  WORKBENCH_OPERATION_FIELDS,
} from "../../../shared/workbench-info.ts";
import {
  type PermissionInfo,
  type PermissionCategoryId,
  PERMISSION_CATEGORY_VALUES,
  PERMISSIONS,
  permissionForId,
  PERMISSION_FIELDS,
} from "../../../shared/permission-info.ts";
import {
  type ManifestDeclarationInfo,
  type ManifestCategoryId,
  MANIFEST_CATEGORY_VALUES,
  MANIFEST_DECLARATIONS,
  manifestDeclarationForId,
  MANIFEST_DECLARATION_FIELDS,
} from "../../../shared/manifest-info.ts";
import {
  type CompatibilityRuleInfo,
  type CompatibilityCategoryId,
  COMPATIBILITY_CATEGORY_VALUES,
  COMPATIBILITY_RULES,
  compatibilityRuleForId,
  COMPATIBILITY_RULE_FIELDS,
} from "../../../shared/compatibility-info.ts";
import {
  type ActivationRuleInfo,
  type ActivationCategoryId,
  ACTIVATION_CATEGORY_VALUES,
  ACTIVATION_RULES,
  activationRuleForId,
  ACTIVATION_RULE_FIELDS,
} from "../../../shared/activation-info.ts";
import {
  type IsolationRuleInfo,
  type IsolationCategoryId,
  ISOLATION_CATEGORY_VALUES,
  ISOLATION_RULES,
  isolationRuleForId,
  ISOLATION_RULE_FIELDS,
} from "../../../shared/isolation-info.ts";
import {
  type ResponseRuleInfo,
  type ResponseCategoryId,
  RESPONSE_CATEGORY_VALUES,
  RESPONSE_RULES,
  responseRuleForId,
  RESPONSE_RULE_FIELDS,
  RESPONSE_LIMITS,
} from "../../../shared/response-info.ts";
import {
  type FileOperationRuleInfo,
  type FileOperationCategoryId,
  FILE_OPERATION_CATEGORY_VALUES,
  FILE_OPERATION_RULES,
  fileOperationRuleForId,
  FILE_OPERATION_RULE_FIELDS,
} from "../../../shared/file-operation-info.ts";
import {
  type SearchRuleInfo,
  type SearchCategoryId,
  SEARCH_CATEGORY_VALUES,
  SEARCH_RULES,
  searchRuleForId,
  SEARCH_RULE_FIELDS,
} from "../../../shared/search-info.ts";
import {
  type LanguageFeatureRuleInfo,
  type LanguageFeatureCategoryId,
  LANGUAGE_FEATURE_CATEGORY_VALUES,
  LANGUAGE_FEATURE_RULES,
  languageFeatureRuleForId,
  LANGUAGE_FEATURE_RULE_FIELDS,
} from "../../../shared/language-feature-info.ts";
import {
  type DiagnosticRuleInfo,
  type DiagnosticCategoryId,
  DIAGNOSTIC_CATEGORY_VALUES,
  DIAGNOSTIC_RULES,
  diagnosticRuleForId,
  DIAGNOSTIC_RULE_FIELDS,
} from "../../../shared/diagnostic-info.ts";
import {
  type DebugExecutionRuleInfo,
  type DebugExecutionCategoryId,
  DEBUG_EXECUTION_CATEGORY_VALUES,
  DEBUG_EXECUTION_RULES,
  debugExecutionRuleForId,
  DEBUG_EXECUTION_RULE_FIELDS,
} from "../../../shared/debug-execution-info.ts";
import {
  type TerminalRuleInfo,
  type TerminalCategoryId,
  TERMINAL_CATEGORY_VALUES,
  TERMINAL_RULES,
  terminalRuleForId,
  TERMINAL_RULE_FIELDS,
} from "../../../shared/terminal-info.ts";
import {
  type OutputRuleInfo,
  type OutputCategoryId,
  OUTPUT_CATEGORY_VALUES,
  OUTPUT_RULES,
  outputRuleForId,
  OUTPUT_RULE_FIELDS,
} from "../../../shared/output-info.ts";
import {
  type NotificationRuleInfo,
  type NotificationCategoryId,
  NOTIFICATION_CATEGORY_VALUES,
  NOTIFICATION_RULES,
  notificationRuleForId,
  NOTIFICATION_RULE_FIELDS,
} from "../../../shared/notification-info.ts";
import {
  type ProgressRuleInfo,
  type ProgressCategoryId,
  PROGRESS_CATEGORY_VALUES,
  PROGRESS_RULES,
  progressRuleForId,
  PROGRESS_RULE_FIELDS,
} from "../../../shared/progress-info.ts";
import {
  type QuickPickRuleInfo,
  type QuickPickCategoryId,
  QUICKPICK_CATEGORY_VALUES,
  QUICKPICK_RULES,
  quickPickRuleForId,
  QUICKPICK_RULE_FIELDS,
} from "../../../shared/quickpick-info.ts";
import {
  type InputBoxRuleInfo,
  type InputBoxCategoryId,
  INPUTBOX_CATEGORY_VALUES,
  INPUTBOX_RULES,
  inputBoxRuleForId,
  INPUTBOX_RULE_FIELDS,
} from "../../../shared/inputbox-info.ts";
import {
  type StatusBarRuleInfo,
  type StatusBarCategoryId,
  STATUSBAR_CATEGORY_VALUES,
  STATUSBAR_RULES,
  statusBarRuleForId,
  STATUSBAR_RULE_FIELDS,
} from "../../../shared/statusbar-info.ts";
import {
  type TreeViewRuleInfo,
  type TreeViewCategoryId,
  TREEVIEW_CATEGORY_VALUES,
  TREEVIEW_RULES,
  treeViewRuleForId,
  TREEVIEW_RULE_FIELDS,
} from "../../../shared/treeview-info.ts";
import {
  type WebviewRuleInfo,
  type WebviewCategoryId,
  WEBVIEW_CATEGORY_VALUES,
  WEBVIEW_RULES,
  webviewRuleForId,
  WEBVIEW_RULE_FIELDS,
} from "../../../shared/webview-info.ts";
import {
  type TaskExecutionRuleInfo,
  type TaskExecutionCategoryId,
  TASK_EXECUTION_CATEGORY_VALUES,
  TASK_EXECUTION_RULES,
  taskExecutionRuleForId,
  TASK_EXECUTION_RULE_FIELDS,
} from "../../../shared/task-execution-info.ts";
import {
  type StorageRuleInfo,
  type StorageCategoryId,
  STORAGE_CATEGORY_VALUES,
  STORAGE_RULES,
  storageRuleForId,
  STORAGE_RULE_FIELDS,
} from "../../../shared/storage-info.ts";
import {
  type StartupRuleInfo,
  type StartupCategoryId,
  STARTUP_CATEGORY_VALUES,
  STARTUP_RULES,
  startupRuleForId,
  STARTUP_RULE_FIELDS,
  STARTUP_LIMITS,
} from "../../../shared/startup-info.ts";
import {
  type ExtensionActivationCounts,
  type ExtensionActivationFormatInfo,
  type ExtensionActivationListResult,
  type ExtensionActivationSelfInfo,
  type ExtensionCompatibilityCounts,
  type ExtensionCompatibilityFormatInfo,
  type ExtensionCompatibilityListResult,
  type ExtensionCompatibilitySelfInfo,
  type ExtensionDebugExecutionCounts,
  type ExtensionDebugExecutionFormatInfo,
  type ExtensionDebugExecutionListResult,
  type ExtensionDebugExecutionSelfInfo,
  type ExtensionDiagnosticCounts,
  type ExtensionDiagnosticFormatInfo,
  type ExtensionDiagnosticListResult,
  type ExtensionDiagnosticSelfInfo,
  type ExtensionDiagnosticSeverity,
  type ExtensionEditorTabCounts,
  type ExtensionEditorTabFormatInfo,
  type ExtensionEditorTabOperationInfo,
  type ExtensionFileOperationCounts,
  type ExtensionFileOperationFormatInfo,
  type ExtensionFileOperationListResult,
  type ExtensionFileOperationSelfInfo,
  type ExtensionInputBoxCounts,
  type ExtensionInputBoxFormatInfo,
  type ExtensionInputBoxListResult,
  type ExtensionInputBoxSelfInfo,
  type ExtensionIsolationCounts,
  type ExtensionIsolationFormatInfo,
  type ExtensionIsolationListResult,
  type ExtensionIsolationSelfInfo,
  type ExtensionLanguageFeatureCounts,
  type ExtensionLanguageFeatureFormatInfo,
  type ExtensionLanguageFeatureListResult,
  type ExtensionLanguageFeatureSelfInfo,
  type ExtensionManifestCounts,
  type ExtensionManifestDeclarationInfo,
  type ExtensionManifestFormatInfo,
  type ExtensionManifestListResult,
  type ExtensionNotificationCounts,
  type ExtensionNotificationFormatInfo,
  type ExtensionNotificationListResult,
  type ExtensionNotificationSelfInfo,
  type ExtensionOutputCounts,
  type ExtensionOutputFormatInfo,
  type ExtensionOutputListResult,
  type ExtensionOutputSelfInfo,
  type ExtensionPermissionCounts,
  type ExtensionPermissionFormatInfo,
  type ExtensionPermissionInfo,
  type ExtensionPermissionListResult,
  type ExtensionProgressCounts,
  type ExtensionProgressFormatInfo,
  type ExtensionProgressListResult,
  type ExtensionProgressSelfInfo,
  type ExtensionQuickPickCounts,
  type ExtensionQuickPickFormatInfo,
  type ExtensionQuickPickListResult,
  type ExtensionQuickPickSelfInfo,
  type ExtensionResponseCounts,
  type ExtensionResponseFormatInfo,
  type ExtensionResponseListResult,
  type ExtensionResponseSelfInfo,
  type ExtensionSearchCounts,
  type ExtensionSearchFormatInfo,
  type ExtensionSearchListResult,
  type ExtensionSearchSelfInfo,
  type ExtensionStartupCounts,
  type ExtensionStartupFormatInfo,
  type ExtensionStartupListResult,
  type ExtensionStartupSelfInfo,
  type ExtensionStatusBarCounts,
  type ExtensionStatusBarFormatInfo,
  type ExtensionStatusBarListResult,
  type ExtensionStatusBarSelfInfo,
  type ExtensionStorageCounts,
  type ExtensionStorageFormatInfo,
  type ExtensionStorageListResult,
  type ExtensionStorageSelfInfo,
  type ExtensionTaskExecutionCounts,
  type ExtensionTaskExecutionFormatInfo,
  type ExtensionTaskExecutionListResult,
  type ExtensionTaskExecutionSelfInfo,
  type ExtensionTerminalCounts,
  type ExtensionTerminalFormatInfo,
  type ExtensionTerminalListResult,
  type ExtensionTerminalSelfInfo,
  type ExtensionTreeViewCounts,
  type ExtensionTreeViewFormatInfo,
  type ExtensionTreeViewListResult,
  type ExtensionTreeViewSelfInfo,
  type ExtensionWebviewCounts,
  type ExtensionWebviewFormatInfo,
  type ExtensionWebviewListResult,
  type ExtensionWorkbenchCounts,
  type ExtensionWorkbenchFormatInfo,
  type ExtensionWorkbenchOperationInfo,
  type ExtensionWorkbenchOperationListResult,
  type StoredExtensionTreeItem,
} from "./part-01.ts";
import {
  extensionStartBlocker,
  LANGUAGE_REQUEST_WINDOW_MS,
  MAX_ACTIVATION_EVENTS_RETURNED,
  MAX_ACTIVATION_RULE_ID_CHARS,
  MAX_ACTIVATION_RULES_RETURNED,
  MAX_ACTIVATION_TEXT_CHARS,
  MAX_COMPATIBILITY_ISSUES_RETURNED,
  MAX_COMPATIBILITY_RULE_ID_CHARS,
  MAX_COMPATIBILITY_RULES_RETURNED,
  MAX_COMPATIBILITY_TEXT_CHARS,
  MAX_DEBUG_EXECUTION_RULE_ID_CHARS,
  MAX_DEBUG_EXECUTION_RULES_RETURNED,
  MAX_DEBUG_EXECUTION_TEXT_CHARS,
  MAX_DIAGNOSTIC_RULE_ID_CHARS,
  MAX_DIAGNOSTIC_RULES_RETURNED,
  MAX_DIAGNOSTIC_TEXT_CHARS,
  MAX_EDITOR_TAB_OPERATION_ID_CHARS,
  MAX_EDITOR_TAB_OPERATIONS_RETURNED,
  MAX_FILE_OPERATION_RULE_ID_CHARS,
  MAX_FILE_OPERATION_RULES_RETURNED,
  MAX_FILE_OPERATION_TEXT_CHARS,
  MAX_INPUTBOX_RULE_ID_CHARS,
  MAX_INPUTBOX_RULE_TEXT_CHARS,
  MAX_INPUTBOX_RULES_RETURNED,
  MAX_ISOLATION_RULE_ID_CHARS,
  MAX_ISOLATION_RULES_RETURNED,
  MAX_ISOLATION_TEXT_CHARS,
  MAX_LANGUAGE_FEATURE_RULE_ID_CHARS,
  MAX_LANGUAGE_FEATURE_RULES_RETURNED,
  MAX_LANGUAGE_FEATURE_TEXT_CHARS,
  MAX_MANIFEST_DECLARATION_ID_CHARS,
  MAX_MANIFEST_DECLARATIONS_RETURNED,
  MAX_MANIFEST_TEXT_CHARS,
  MAX_NOTIFICATION_RULE_ID_CHARS,
  MAX_NOTIFICATION_RULE_TEXT_CHARS,
  MAX_NOTIFICATION_RULES_RETURNED,
  MAX_OUTPUT_RULE_ID_CHARS,
  MAX_OUTPUT_RULE_TEXT_CHARS,
  MAX_OUTPUT_RULES_RETURNED,
  MAX_PERMISSION_ID_CHARS,
  MAX_PERMISSION_TEXT_CHARS,
  MAX_PERMISSIONS_RETURNED,
  MAX_PROGRESS_RULE_ID_CHARS,
  MAX_PROGRESS_RULE_TEXT_CHARS,
  MAX_PROGRESS_RULES_RETURNED,
  MAX_QUICKPICK_RULE_ID_CHARS,
  MAX_QUICKPICK_RULE_TEXT_CHARS,
  MAX_QUICKPICK_RULES_RETURNED,
  MAX_RESPONSE_RULE_ID_CHARS,
  MAX_RESPONSE_RULES_RETURNED,
  MAX_RESPONSE_TEXT_CHARS,
  MAX_SEARCH_RULE_ID_CHARS,
  MAX_SEARCH_RULES_RETURNED,
  MAX_SEARCH_TEXT_CHARS,
  MAX_STARTUP_RULE_ID_CHARS,
  MAX_STARTUP_RULES_RETURNED,
  MAX_STARTUP_TEXT_CHARS,
  MAX_STATUSBAR_RULE_ID_CHARS,
  MAX_STATUSBAR_RULE_TEXT_CHARS,
  MAX_STATUSBAR_RULES_RETURNED,
  MAX_STORAGE_RULE_ID_CHARS,
  MAX_STORAGE_RULES_RETURNED,
  MAX_STORAGE_TEXT_CHARS,
  MAX_TASK_EXECUTION_RULE_ID_CHARS,
  MAX_TASK_EXECUTION_RULES_RETURNED,
  MAX_TASK_EXECUTION_TEXT_CHARS,
  MAX_TERMINAL_RULE_ID_CHARS,
  MAX_TERMINAL_RULE_TEXT_CHARS,
  MAX_TERMINAL_RULES_RETURNED,
  MAX_TREEVIEW_RULE_ID_CHARS,
  MAX_TREEVIEW_RULE_TEXT_CHARS,
  MAX_TREEVIEW_RULES_RETURNED,
  MAX_WEBVIEW_RULE_ID_CHARS,
  MAX_WEBVIEW_RULE_TEXT_CHARS,
  MAX_WEBVIEW_RULES_RETURNED,
  MAX_WORKBENCH_OPERATION_ID_CHARS,
  MAX_WORKBENCH_OPERATIONS_RETURNED,
  MAX_WORKBENCH_TEXT_CHARS,
  type RunningExtension,
  sanitizeStatusBarText,
  SEARCH_WINDOW_MS,
} from "./part-02.ts";
import {
  asEditorTabOperationInfo,
  requireWorkbenchInfoOperation,
} from "./part-03.ts";

/**
 * 💡 IDでエディター・タブ操作1件を返す。未知のIDは null、形式が
 * 💡 不正なIDは拒否する。
 */
export function getEditorTabOperation(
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
export function getEditorTabFormat(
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
export function getEditorTabCounts(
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
export function workbenchCurrentCount(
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
export function asWorkbenchOperationInfo(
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
export function workbenchOperationListLimit(value: unknown): number {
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
export function getWorkbenchOperations(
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
export function getWorkbenchOperation(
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
export function getWorkbenchFormat(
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
export function getWorkbenchCounts(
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
export function asPermissionInfo(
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
export function permissionListLimit(value: unknown): number {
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
export function getPermissions(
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
export function getPermission(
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
export function getPermissionFormat(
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
export function getPermissionCounts(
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
export function manifestCurrentCount(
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
export function asManifestDeclarationInfo(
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
export function manifestListLimit(value: unknown): number {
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
export function getManifestDeclarations(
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
export function getManifestDeclaration(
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
export function getManifestFormat(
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
export function getManifestCounts(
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
export function asCompatibilityRuleInfo(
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
export function compatibilityListLimit(value: unknown): number {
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
export function getCompatibilityRules(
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
export function getCompatibilityRule(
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
export function getCompatibilityFormat(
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
export function getCompatibilityCounts(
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
export function getCompatibilitySelf(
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
export function asActivationRuleInfo(rule: ActivationRuleInfo): ActivationRuleInfo {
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
export function activationListLimit(value: unknown): number {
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
export function getActivationRules(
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
export function getActivationRule(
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
export function getActivationFormat(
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
export function getActivationCounts(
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
export function getActivationSelf(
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
export function asIsolationRuleInfo(rule: IsolationRuleInfo): IsolationRuleInfo {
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
export function isolationListLimit(value: unknown): number {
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
export function getIsolationRules(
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
export function getIsolationRule(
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
export function getIsolationFormat(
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
export function getIsolationCounts(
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
export function getIsolationSelf(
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
export function asStartupRuleInfo(rule: StartupRuleInfo): StartupRuleInfo {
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
export function startupListLimit(value: unknown): number {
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
export function getStartupRules(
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
export function getStartupRule(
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
export function getStartupFormat(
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
export function getStartupCounts(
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
export function getStartupSelf(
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
export function asResponseRuleInfo(rule: ResponseRuleInfo): ResponseRuleInfo {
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
export function responseListLimit(value: unknown): number {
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
export function getResponseRules(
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
export function getResponseRule(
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
export function getResponseFormat(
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
export function getResponseCounts(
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
export function getResponseSelf(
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
export function asStorageRuleInfo(rule: StorageRuleInfo): StorageRuleInfo {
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
export function storageListLimit(value: unknown): number {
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
export function getStorageRules(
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
export function getStorageRule(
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
export function getStorageFormat(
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
export function getStorageCounts(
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
export async function getStorageSelf(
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
export function asFileOperationRuleInfo(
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
export function fileOperationListLimit(value: unknown): number {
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
export function getFileOperationRules(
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
export function getFileOperationRule(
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
export function getFileOperationFormat(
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
export function getFileOperationCounts(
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
export function getFileOperationSelf(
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
export function asSearchRuleInfo(rule: SearchRuleInfo): SearchRuleInfo {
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
export function searchListLimit(value: unknown): number {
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
export function getSearchRules(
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
export function getSearchRule(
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
export function getSearchFormat(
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
export function getSearchCounts(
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
export function getSearchSelf(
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
export function asLanguageFeatureRuleInfo(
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
export function languageFeatureListLimit(value: unknown): number {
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
export function getLanguageFeatureRules(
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
export function getLanguageFeatureRule(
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
export function getLanguageFeatureFormat(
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
export function getLanguageFeatureCounts(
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
export function getLanguageFeatureSelf(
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
export function asDiagnosticRuleInfo(rule: DiagnosticRuleInfo): DiagnosticRuleInfo {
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
export function diagnosticListLimit(value: unknown): number {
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
export function getDiagnosticRules(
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
export function getDiagnosticRule(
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
export function getDiagnosticFormat(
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
export function getDiagnosticCounts(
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
export function getDiagnosticSelf(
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
export function asTaskExecutionRuleInfo(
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
export function taskExecutionListLimit(value: unknown): number {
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
export function getTaskExecutionRules(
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
export function getTaskExecutionRule(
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
export function getTaskExecutionFormat(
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
export function getTaskExecutionCounts(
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
export function getTaskExecutionSelf(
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
export function asDebugExecutionRuleInfo(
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
export function debugExecutionListLimit(value: unknown): number {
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
export function getDebugExecutionRules(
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
export function getDebugExecutionRule(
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
export function getDebugExecutionFormat(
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
export function getDebugExecutionCounts(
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
export function getDebugExecutionSelf(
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
export function asTerminalRuleInfo(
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
export function terminalListLimit(value: unknown): number {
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
export function getTerminalRules(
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
export function getTerminalRule(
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
export function getTerminalFormat(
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
export function getTerminalCounts(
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
export function getTerminalSelf(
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
export function asOutputRuleInfo(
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
export function outputListLimit(value: unknown): number {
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
export function getOutputRules(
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
export function getOutputRule(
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
export function getOutputFormat(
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
export function getOutputCounts(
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
export function getOutputSelf(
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
export function asNotificationRuleInfo(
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
export function notificationListLimit(value: unknown): number {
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
export function getNotificationRules(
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
export function getNotificationRule(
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
export function getNotificationFormat(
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
export function getNotificationCounts(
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
export function getNotificationSelf(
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
export function asProgressRuleInfo(rule: ProgressRuleInfo): ProgressRuleInfo {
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
export function progressListLimit(value: unknown): number {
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
export function getProgressRules(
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
export function getProgressRule(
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
export function getProgressFormat(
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
export function getProgressCounts(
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
export function getProgressSelf(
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
export function asQuickPickRuleInfo(rule: QuickPickRuleInfo): QuickPickRuleInfo {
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
export function quickPickListLimit(value: unknown): number {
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
export function getQuickPickRules(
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
export function getQuickPickRule(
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
export function getQuickPickFormat(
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
export function getQuickPickCounts(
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
export function getQuickPickSelf(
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
export function asInputBoxRuleInfo(rule: InputBoxRuleInfo): InputBoxRuleInfo {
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
export function inputBoxListLimit(value: unknown): number {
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
export function getInputBoxRules(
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
export function getInputBoxRule(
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
export function getInputBoxFormat(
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
export function getInputBoxCounts(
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
export function getInputBoxSelf(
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
export function asStatusBarRuleInfo(rule: StatusBarRuleInfo): StatusBarRuleInfo {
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
export function statusBarListLimit(value: unknown): number {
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
export function getStatusBarRules(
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
export function getStatusBarRule(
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
export function getStatusBarFormat(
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
export function getStatusBarCounts(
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
export function getStatusBarSelf(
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
export function asTreeViewRuleInfo(rule: TreeViewRuleInfo): TreeViewRuleInfo {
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
export function treeViewListLimit(value: unknown): number {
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
export function getTreeViewRules(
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
export function getTreeViewRule(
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
export function getTreeViewFormat(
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
export function getTreeViewCounts(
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
export function getTreeViewSelf(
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
export function asWebviewRuleInfo(rule: WebviewRuleInfo): WebviewRuleInfo {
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
export function webviewListLimit(value: unknown): number {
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
export function getWebviewRules(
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
export function getWebviewRule(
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
export function getWebviewFormat(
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
export function getWebviewCounts(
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
