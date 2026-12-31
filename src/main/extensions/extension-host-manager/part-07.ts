// 🧩 Extension Host 管理の分割ファイル 7/9（storageLimitRuleListLimit 〜 getConfigurationSecretsLimitSelf）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  type FileOperationLimitRuleInfo,
  type FileOperationLimitCategoryId,
  FILE_OPERATION_LIMIT_CATEGORY_VALUES,
  FILE_OPERATION_LIMIT_RULES,
  fileOperationLimitRuleForId,
  FILE_OPERATION_LIMIT_RULE_FIELDS,
  FILE_OPERATION_LIMIT_LIMITS,
} from "../../../shared/file-operation-limit-info.ts";
import {
  type SearchLimitRuleInfo,
  type SearchLimitCategoryId,
  SEARCH_LIMIT_CATEGORY_VALUES,
  SEARCH_LIMIT_RULES,
  searchLimitRuleForId,
  SEARCH_LIMIT_RULE_FIELDS,
  SEARCH_LIMIT_LIMITS,
} from "../../../shared/search-limit-info.ts";
import {
  type LanguageFeatureLimitRuleInfo,
  type LanguageFeatureLimitCategoryId,
  LANGUAGE_FEATURE_LIMIT_CATEGORY_VALUES,
  LANGUAGE_FEATURE_LIMIT_RULES,
  languageFeatureLimitRuleForId,
  LANGUAGE_FEATURE_LIMIT_RULE_FIELDS,
  LANGUAGE_FEATURE_LIMIT_LIMITS,
} from "../../../shared/language-feature-limit-info.ts";
import {
  type DiagnosticLimitRuleInfo,
  type DiagnosticLimitCategoryId,
  DIAGNOSTIC_LIMIT_CATEGORY_VALUES,
  DIAGNOSTIC_LIMIT_RULES,
  diagnosticLimitRuleForId,
  DIAGNOSTIC_LIMIT_RULE_FIELDS,
  DIAGNOSTIC_LIMIT_LIMITS,
} from "../../../shared/diagnostic-limit-info.ts";
import {
  type TaskExecutionLimitRuleInfo,
  type TaskExecutionLimitCategoryId,
  TASK_EXECUTION_LIMIT_CATEGORY_VALUES,
  TASK_EXECUTION_LIMIT_RULES,
  taskExecutionLimitRuleForId,
  TASK_EXECUTION_LIMIT_RULE_FIELDS,
  TASK_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/task-execution-limit-info.ts";
import {
  type DebugExecutionLimitRuleInfo,
  type DebugExecutionLimitCategoryId,
  DEBUG_EXECUTION_LIMIT_CATEGORY_VALUES,
  DEBUG_EXECUTION_LIMIT_RULES,
  debugExecutionLimitRuleForId,
  DEBUG_EXECUTION_LIMIT_RULE_FIELDS,
  DEBUG_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/debug-execution-limit-info.ts";
import {
  type TerminalLimitRuleInfo,
  type TerminalLimitCategoryId,
  TERMINAL_LIMIT_CATEGORY_VALUES,
  TERMINAL_LIMIT_RULES,
  terminalLimitRuleForId,
  TERMINAL_LIMIT_RULE_FIELDS,
  TERMINAL_LIMIT_LIMITS,
} from "../../../shared/terminal-limit-info.ts";
import {
  type OutputLimitRuleInfo,
  type OutputLimitCategoryId,
  OUTPUT_LIMIT_CATEGORY_VALUES,
  OUTPUT_LIMIT_RULES,
  outputLimitRuleForId,
  OUTPUT_LIMIT_RULE_FIELDS,
  OUTPUT_LIMIT_LIMITS,
} from "../../../shared/output-limit-info.ts";
import {
  type NotificationLimitRuleInfo,
  type NotificationLimitCategoryId,
  NOTIFICATION_LIMIT_CATEGORY_VALUES,
  NOTIFICATION_LIMIT_RULES,
  notificationLimitRuleForId,
  NOTIFICATION_LIMIT_RULE_FIELDS,
  NOTIFICATION_LIMIT_LIMITS,
} from "../../../shared/notification-limit-info.ts";
import {
  type ProgressLimitRuleInfo,
  type ProgressLimitCategoryId,
  PROGRESS_LIMIT_CATEGORY_VALUES,
  PROGRESS_LIMIT_RULES,
  progressLimitRuleForId,
  PROGRESS_LIMIT_RULE_FIELDS,
  PROGRESS_LIMIT_LIMITS,
} from "../../../shared/progress-limit-info.ts";
import {
  type QuickPickLimitRuleInfo,
  type QuickPickLimitCategoryId,
  QUICKPICK_LIMIT_CATEGORY_VALUES,
  QUICKPICK_LIMIT_RULES,
  quickPickLimitRuleForId,
  QUICKPICK_LIMIT_RULE_FIELDS,
  QUICKPICK_LIMIT_LIMITS,
} from "../../../shared/quickpick-limit-info.ts";
import {
  type InputBoxLimitRuleInfo,
  type InputBoxLimitCategoryId,
  INPUTBOX_LIMIT_CATEGORY_VALUES,
  INPUTBOX_LIMIT_RULES,
  inputBoxLimitRuleForId,
  INPUTBOX_LIMIT_RULE_FIELDS,
  INPUTBOX_LIMIT_LIMITS,
} from "../../../shared/inputbox-limit-info.ts";
import {
  type StatusBarLimitRuleInfo,
  type StatusBarLimitCategoryId,
  STATUSBAR_LIMIT_CATEGORY_VALUES,
  STATUSBAR_LIMIT_RULES,
  statusBarLimitRuleForId,
  STATUSBAR_LIMIT_RULE_FIELDS,
  STATUSBAR_LIMIT_LIMITS,
} from "../../../shared/statusbar-limit-info.ts";
import {
  type TreeViewLimitRuleInfo,
  type TreeViewLimitCategoryId,
  TREEVIEW_LIMIT_CATEGORY_VALUES,
  TREEVIEW_LIMIT_RULES,
  treeViewLimitRuleForId,
  TREEVIEW_LIMIT_RULE_FIELDS,
  TREEVIEW_LIMIT_LIMITS,
} from "../../../shared/treeview-limit-info.ts";
import {
  type WebviewLimitRuleInfo,
  type WebviewLimitCategoryId,
  WEBVIEW_LIMIT_CATEGORY_VALUES,
  WEBVIEW_LIMIT_RULES,
  webviewLimitRuleForId,
  WEBVIEW_LIMIT_RULE_FIELDS,
  WEBVIEW_LIMIT_LIMITS,
} from "../../../shared/webview-limit-info.ts";
import {
  type ConfigurationSecretsLimitRuleInfo,
  type ConfigurationSecretsLimitCategoryId,
  CONFIGURATION_SECRETS_LIMIT_CATEGORY_VALUES,
  CONFIGURATION_SECRETS_LIMIT_RULES,
  configurationSecretsLimitRuleForId,
  CONFIGURATION_SECRETS_LIMIT_RULE_FIELDS,
  CONFIGURATION_SECRETS_LIMIT_LIMITS,
} from "../../../shared/configuration-secrets-limit-info.ts";
import {
  type StorageLimitCategoryId,
  STORAGE_LIMIT_CATEGORY_VALUES,
  STORAGE_LIMIT_RULES,
  type StorageLimitRuleInfo,
  storageLimitRuleForId,
  STORAGE_LIMIT_RULE_FIELDS,
  STORAGE_LIMIT_LIMITS,
} from "../../../shared/storage-limit-info.ts";
import {
  type ExtensionDiagnosticLimitCounts,
  type ExtensionDiagnosticLimitFormatInfo,
  type ExtensionDiagnosticLimitRuleListResult,
  type ExtensionDiagnosticSeverity,
  type ExtensionFileOperationLimitCounts,
  type ExtensionFileOperationLimitFormatInfo,
  type ExtensionFileOperationLimitRuleListResult,
  type ExtensionFileOperationLimitSelfInfo,
  type ExtensionLanguageFeatureLimitCounts,
  type ExtensionLanguageFeatureLimitFormatInfo,
  type ExtensionLanguageFeatureLimitRuleListResult,
  type ExtensionLanguageFeatureLimitSelfInfo,
  type ExtensionSearchLimitCounts,
  type ExtensionSearchLimitFormatInfo,
  type ExtensionSearchLimitRuleListResult,
  type ExtensionSearchLimitSelfInfo,
  type ExtensionStorageLimitCounts,
  type ExtensionStorageLimitFormatInfo,
  type ExtensionStorageLimitRuleListResult,
  type ExtensionStorageLimitSelfInfo,
  type StoredExtensionTreeItem,
} from "./part-01.ts";
import {
  type ExtensionConfigurationSecretsLimitCounts,
  type ExtensionConfigurationSecretsLimitFormatInfo,
  type ExtensionConfigurationSecretsLimitRuleListResult,
  type ExtensionConfigurationSecretsLimitSelfInfo,
  type ExtensionDebugExecutionLimitCounts,
  type ExtensionDebugExecutionLimitFormatInfo,
  type ExtensionDebugExecutionLimitRuleListResult,
  type ExtensionDebugExecutionLimitSelfInfo,
  type ExtensionDiagnosticLimitSelfInfo,
  type ExtensionInputBoxLimitCounts,
  type ExtensionInputBoxLimitFormatInfo,
  type ExtensionInputBoxLimitRuleListResult,
  type ExtensionInputBoxLimitSelfInfo,
  type ExtensionNotificationLimitCounts,
  type ExtensionNotificationLimitFormatInfo,
  type ExtensionNotificationLimitRuleListResult,
  type ExtensionNotificationLimitSelfInfo,
  type ExtensionOutputLimitCounts,
  type ExtensionOutputLimitFormatInfo,
  type ExtensionOutputLimitRuleListResult,
  type ExtensionOutputLimitSelfInfo,
  type ExtensionProgressLimitCounts,
  type ExtensionProgressLimitFormatInfo,
  type ExtensionProgressLimitRuleListResult,
  type ExtensionProgressLimitSelfInfo,
  type ExtensionQuickPickLimitCounts,
  type ExtensionQuickPickLimitFormatInfo,
  type ExtensionQuickPickLimitRuleListResult,
  type ExtensionQuickPickLimitSelfInfo,
  type ExtensionStatusBarLimitCounts,
  type ExtensionStatusBarLimitFormatInfo,
  type ExtensionStatusBarLimitRuleListResult,
  type ExtensionStatusBarLimitSelfInfo,
  type ExtensionTaskExecutionLimitCounts,
  type ExtensionTaskExecutionLimitFormatInfo,
  type ExtensionTaskExecutionLimitRuleListResult,
  type ExtensionTaskExecutionLimitSelfInfo,
  type ExtensionTerminalLimitCounts,
  type ExtensionTerminalLimitFormatInfo,
  type ExtensionTerminalLimitRuleListResult,
  type ExtensionTerminalLimitSelfInfo,
  type ExtensionTreeViewLimitCounts,
  type ExtensionTreeViewLimitFormatInfo,
  type ExtensionTreeViewLimitRuleListResult,
  type ExtensionTreeViewLimitSelfInfo,
  type ExtensionWebviewLimitCounts,
  type ExtensionWebviewLimitFormatInfo,
  type ExtensionWebviewLimitRuleListResult,
  type ExtensionWebviewLimitSelfInfo,
  LANGUAGE_REQUEST_WINDOW_MS,
  MAX_CONFIGURATION_SECRETS_LIMIT_RULE_ID_CHARS,
  MAX_CONFIGURATION_SECRETS_LIMIT_RULE_TEXT_CHARS,
  MAX_CONFIGURATION_SECRETS_LIMIT_RULES_RETURNED,
  MAX_DEBUG_EXECUTION_LIMIT_RULE_ID_CHARS,
  MAX_DEBUG_EXECUTION_LIMIT_RULE_TEXT_CHARS,
  MAX_DEBUG_EXECUTION_LIMIT_RULES_RETURNED,
  MAX_DIAGNOSTIC_LIMIT_RULE_ID_CHARS,
  MAX_DIAGNOSTIC_LIMIT_RULE_TEXT_CHARS,
  MAX_DIAGNOSTIC_LIMIT_RULES_RETURNED,
  MAX_FILE_OPERATION_LIMIT_RULE_ID_CHARS,
  MAX_FILE_OPERATION_LIMIT_RULE_TEXT_CHARS,
  MAX_FILE_OPERATION_LIMIT_RULES_RETURNED,
  MAX_INPUTBOX_LIMIT_RULE_ID_CHARS,
  MAX_INPUTBOX_LIMIT_RULE_TEXT_CHARS,
  MAX_INPUTBOX_LIMIT_RULES_RETURNED,
  MAX_LANGUAGE_FEATURE_LIMIT_RULE_ID_CHARS,
  MAX_LANGUAGE_FEATURE_LIMIT_RULE_TEXT_CHARS,
  MAX_LANGUAGE_FEATURE_LIMIT_RULES_RETURNED,
  MAX_NOTIFICATION_LIMIT_RULE_ID_CHARS,
  MAX_NOTIFICATION_LIMIT_RULE_TEXT_CHARS,
  MAX_NOTIFICATION_LIMIT_RULES_RETURNED,
  MAX_OUTPUT_LIMIT_RULE_ID_CHARS,
  MAX_OUTPUT_LIMIT_RULE_TEXT_CHARS,
  MAX_OUTPUT_LIMIT_RULES_RETURNED,
  MAX_PROGRESS_LIMIT_RULE_ID_CHARS,
  MAX_PROGRESS_LIMIT_RULE_TEXT_CHARS,
  MAX_PROGRESS_LIMIT_RULES_RETURNED,
  MAX_QUICKPICK_LIMIT_RULE_ID_CHARS,
  MAX_QUICKPICK_LIMIT_RULE_TEXT_CHARS,
  MAX_QUICKPICK_LIMIT_RULES_RETURNED,
  MAX_SEARCH_LIMIT_RULE_ID_CHARS,
  MAX_SEARCH_LIMIT_RULE_TEXT_CHARS,
  MAX_SEARCH_LIMIT_RULES_RETURNED,
  MAX_STATUSBAR_LIMIT_RULE_ID_CHARS,
  MAX_STATUSBAR_LIMIT_RULE_TEXT_CHARS,
  MAX_STATUSBAR_LIMIT_RULES_RETURNED,
  MAX_STORAGE_LIMIT_RULE_ID_CHARS,
  MAX_STORAGE_LIMIT_RULES_RETURNED,
  MAX_TASK_EXECUTION_LIMIT_RULE_ID_CHARS,
  MAX_TASK_EXECUTION_LIMIT_RULE_TEXT_CHARS,
  MAX_TASK_EXECUTION_LIMIT_RULES_RETURNED,
  MAX_TERMINAL_LIMIT_RULE_ID_CHARS,
  MAX_TERMINAL_LIMIT_RULE_TEXT_CHARS,
  MAX_TERMINAL_LIMIT_RULES_RETURNED,
  MAX_TREEVIEW_LIMIT_RULE_ID_CHARS,
  MAX_TREEVIEW_LIMIT_RULE_TEXT_CHARS,
  MAX_TREEVIEW_LIMIT_RULES_RETURNED,
  MAX_WEBVIEW_LIMIT_RULE_ID_CHARS,
  MAX_WEBVIEW_LIMIT_RULE_TEXT_CHARS,
  MAX_WEBVIEW_LIMIT_RULES_RETURNED,
  type RunningExtension,
  sanitizeStatusBarText,
  SEARCH_WINDOW_MS,
} from "./part-02.ts";
import {
  requireWorkbenchInfoOperation,
} from "./part-03.ts";
import {
  asStorageLimitRuleInfo,
} from "./part-06.ts";

/** 💡 保存制限まわりの規則の一覧上限を検証する。 */
export function storageLimitRuleListLimit(value: unknown): number {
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
export function getStorageLimitRules(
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
export function getStorageLimitRule(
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
export function getStorageLimitFormat(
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
export function getStorageLimitCounts(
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
export async function getStorageLimitSelf(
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
export function asFileOperationLimitRuleInfo(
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
export function fileOperationLimitRuleListLimit(value: unknown): number {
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
export function getFileOperationLimitRules(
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
export function getFileOperationLimitRule(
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
export function getFileOperationLimitFormat(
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
export function getFileOperationLimitCounts(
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
export function getFileOperationLimitSelf(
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
export function asSearchLimitRuleInfo(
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
export function searchLimitRuleListLimit(value: unknown): number {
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
export function getSearchLimitRules(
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
export function getSearchLimitRule(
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
export function getSearchLimitFormat(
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
export function getSearchLimitCounts(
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
export function getSearchLimitSelf(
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
export function asLanguageFeatureLimitRuleInfo(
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
export function languageFeatureLimitRuleListLimit(value: unknown): number {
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
export function getLanguageFeatureLimitRules(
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
export function getLanguageFeatureLimitRule(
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
export function getLanguageFeatureLimitFormat(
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
export function getLanguageFeatureLimitCounts(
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
export function getLanguageFeatureLimitSelf(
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
export function asDiagnosticLimitRuleInfo(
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
export function diagnosticLimitRuleListLimit(value: unknown): number {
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
export function getDiagnosticLimitRules(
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
export function getDiagnosticLimitRule(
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
export function getDiagnosticLimitFormat(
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
export function getDiagnosticLimitCounts(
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
export function getDiagnosticLimitSelf(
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
export function asTaskExecutionLimitRuleInfo(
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
export function taskExecutionLimitRuleListLimit(value: unknown): number {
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
export function getTaskExecutionLimitRules(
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
export function getTaskExecutionLimitRule(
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
export function getTaskExecutionLimitFormat(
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
export function getTaskExecutionLimitCounts(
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
export function getTaskExecutionLimitSelf(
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
export function asDebugExecutionLimitRuleInfo(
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
export function debugExecutionLimitRuleListLimit(value: unknown): number {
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
export function getDebugExecutionLimitRules(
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
export function getDebugExecutionLimitRule(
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
export function getDebugExecutionLimitFormat(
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
export function getDebugExecutionLimitCounts(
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
export function getDebugExecutionLimitSelf(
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
export function asTerminalLimitRuleInfo(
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
export function terminalLimitRuleListLimit(value: unknown): number {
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
export function getTerminalLimitRules(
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
export function getTerminalLimitRule(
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
export function getTerminalLimitFormat(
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
export function getTerminalLimitCounts(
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
export function getTerminalLimitSelf(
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
export function asOutputLimitRuleInfo(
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
export function outputLimitRuleListLimit(value: unknown): number {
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
export function getOutputLimitRules(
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
export function getOutputLimitRule(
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
export function getOutputLimitFormat(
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
export function getOutputLimitCounts(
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
export function getOutputLimitSelf(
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
export function asNotificationLimitRuleInfo(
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
export function notificationLimitRuleListLimit(value: unknown): number {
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
export function getNotificationLimitRules(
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
export function getNotificationLimitRule(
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
export function getNotificationLimitFormat(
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
export function getNotificationLimitCounts(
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
export function getNotificationLimitSelf(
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
export function asProgressLimitRuleInfo(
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
export function progressLimitRuleListLimit(value: unknown): number {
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
export function getProgressLimitRules(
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
export function getProgressLimitRule(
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
export function getProgressLimitFormat(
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
export function getProgressLimitCounts(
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
export function getProgressLimitSelf(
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
export function asQuickPickLimitRuleInfo(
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
export function quickPickLimitRuleListLimit(value: unknown): number {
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
export function getQuickPickLimitRules(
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
export function getQuickPickLimitRule(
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
export function getQuickPickLimitFormat(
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
export function getQuickPickLimitCounts(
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
export function getQuickPickLimitSelf(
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
export function asInputBoxLimitRuleInfo(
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
export function inputBoxLimitRuleListLimit(value: unknown): number {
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
export function getInputBoxLimitRules(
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
export function getInputBoxLimitRule(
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
export function getInputBoxLimitFormat(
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
export function getInputBoxLimitCounts(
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
export function getInputBoxLimitSelf(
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
export function asStatusBarLimitRuleInfo(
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
export function statusBarLimitRuleListLimit(value: unknown): number {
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
export function getStatusBarLimitRules(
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
export function getStatusBarLimitRule(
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
export function getStatusBarLimitFormat(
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
export function getStatusBarLimitCounts(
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
export function getStatusBarLimitSelf(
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
export function asTreeViewLimitRuleInfo(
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
export function treeViewLimitRuleListLimit(value: unknown): number {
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
export function getTreeViewLimitRules(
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
export function getTreeViewLimitRule(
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
export function getTreeViewLimitFormat(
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
export function getTreeViewLimitCounts(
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
export function getTreeViewLimitSelf(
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
export function asWebviewLimitRuleInfo(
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
export function webviewLimitRuleListLimit(value: unknown): number {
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
export function getWebviewLimitRules(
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
export function getWebviewLimitRule(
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
export function getWebviewLimitFormat(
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
export function getWebviewLimitCounts(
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
export function getWebviewLimitSelf(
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
export function asConfigurationSecretsLimitRuleInfo(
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
export function configurationSecretsLimitRuleListLimit(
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
export function getConfigurationSecretsLimitRules(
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
export function getConfigurationSecretsLimitRule(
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
export function getConfigurationSecretsLimitFormat(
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
export function getConfigurationSecretsLimitCounts(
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
export async function getConfigurationSecretsLimitSelf(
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
