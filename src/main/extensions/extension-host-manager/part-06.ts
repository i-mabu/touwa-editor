// 🧩 Extension Host 管理の分割ファイル 6/9（getExtensionLimitSelf 〜 asStorageLimitRuleInfo）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  EXTENSION_LIMIT_LIMITS,
} from "../../../shared/extension-limit-info.ts";
import {
  type GitLimitRuleInfo,
  type GitLimitCategoryId,
  GIT_LIMIT_CATEGORY_VALUES,
  GIT_LIMIT_RULES,
  gitLimitRuleForId,
  GIT_LIMIT_RULE_FIELDS,
  GIT_LIMIT_LIMITS,
} from "../../../shared/git-limit-info.ts";
import {
  type WorkspaceLimitRuleInfo,
  type WorkspaceLimitCategoryId,
  WORKSPACE_LIMIT_CATEGORY_VALUES,
  WORKSPACE_LIMIT_RULES,
  workspaceLimitRuleForId,
  WORKSPACE_LIMIT_RULE_FIELDS,
  WORKSPACE_LIMIT_LIMITS,
} from "../../../shared/workspace-limit-info.ts";
import {
  type EditorTabLimitRuleInfo,
  type EditorTabLimitCategoryId,
  EDITOR_TAB_LIMIT_CATEGORY_VALUES,
  EDITOR_TAB_LIMIT_RULES,
  editorTabLimitRuleForId,
  EDITOR_TAB_LIMIT_RULE_FIELDS,
  EDITOR_TAB_LIMIT_LIMITS,
} from "../../../shared/editor-tab-limit-info.ts";
import {
  type RunConfigurationLimitRuleInfo,
  type RunConfigurationLimitCategoryId,
  RUN_CONFIGURATION_LIMIT_CATEGORY_VALUES,
  RUN_CONFIGURATION_LIMIT_RULES,
  runConfigurationLimitRuleForId,
  RUN_CONFIGURATION_LIMIT_RULE_FIELDS,
  RUN_CONFIGURATION_LIMIT_LIMITS,
} from "../../../shared/run-configuration-limit-info.ts";
import {
  type LanguageServerLimitRuleInfo,
  type LanguageServerLimitCategoryId,
  LANGUAGE_SERVER_LIMIT_CATEGORY_VALUES,
  LANGUAGE_SERVER_LIMIT_RULES,
  languageServerLimitRuleForId,
  LANGUAGE_SERVER_LIMIT_RULE_FIELDS,
  LANGUAGE_SERVER_LIMIT_LIMITS,
} from "../../../shared/language-server-limit-info.ts";
import {
  type FileWatcherLimitRuleInfo,
  type FileWatcherLimitCategoryId,
  FILE_WATCHER_LIMIT_CATEGORY_VALUES,
  FILE_WATCHER_LIMIT_RULES,
  fileWatcherLimitRuleForId,
  FILE_WATCHER_LIMIT_RULE_FIELDS,
  FILE_WATCHER_LIMIT_LIMITS,
} from "../../../shared/file-watcher-limit-info.ts";
import {
  type ProcessExecutionLimitRuleInfo,
  type ProcessExecutionLimitCategoryId,
  PROCESS_EXECUTION_LIMIT_CATEGORY_VALUES,
  PROCESS_EXECUTION_LIMIT_RULES,
  processExecutionLimitRuleForId,
  PROCESS_EXECUTION_LIMIT_RULE_FIELDS,
  PROCESS_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/process-execution-limit-info.ts";
import {
  type EventSubscriptionLimitRuleInfo,
  type EventSubscriptionLimitCategoryId,
  EVENT_SUBSCRIPTION_LIMIT_CATEGORY_VALUES,
  EVENT_SUBSCRIPTION_LIMIT_RULES,
  eventSubscriptionLimitRuleForId,
  EVENT_SUBSCRIPTION_LIMIT_RULE_FIELDS,
  EVENT_SUBSCRIPTION_LIMIT_LIMITS,
} from "../../../shared/event-subscription-limit-info.ts";
import {
  type IpcRequestLimitRuleInfo,
  type IpcRequestLimitCategoryId,
  IPC_REQUEST_LIMIT_CATEGORY_VALUES,
  IPC_REQUEST_LIMIT_RULES,
  ipcRequestLimitRuleForId,
  IPC_REQUEST_LIMIT_RULE_FIELDS,
  IPC_REQUEST_LIMIT_LIMITS,
} from "../../../shared/ipc-request-limit-info.ts";
import {
  type TypecheckExecutionLimitRuleInfo,
  type TypecheckExecutionLimitCategoryId,
  TYPECHECK_EXECUTION_LIMIT_CATEGORY_VALUES,
  TYPECHECK_EXECUTION_LIMIT_RULES,
  typecheckExecutionLimitRuleForId,
  TYPECHECK_EXECUTION_LIMIT_RULE_FIELDS,
  TYPECHECK_EXECUTION_LIMIT_LIMITS,
} from "../../../shared/typecheck-execution-limit-info.ts";
import {
  type GitOperationLimitRuleInfo,
  type GitOperationLimitCategoryId,
  GIT_OPERATION_LIMIT_CATEGORY_VALUES,
  GIT_OPERATION_LIMIT_RULES,
  gitOperationLimitRuleForId,
  GIT_OPERATION_LIMIT_RULE_FIELDS,
  GIT_OPERATION_LIMIT_LIMITS,
} from "../../../shared/git-operation-limit-info.ts";
import {
  type DebugAdapterDetectionLimitRuleInfo,
  type DebugAdapterDetectionLimitCategoryId,
  DEBUG_ADAPTER_DETECTION_LIMIT_CATEGORY_VALUES,
  DEBUG_ADAPTER_DETECTION_LIMIT_RULES,
  debugAdapterDetectionLimitRuleForId,
  DEBUG_ADAPTER_DETECTION_LIMIT_RULE_FIELDS,
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS,
} from "../../../shared/debug-adapter-detection-limit-info.ts";
import {
  type PermissionLimitRuleInfo,
  type PermissionLimitCategoryId,
  PERMISSION_LIMIT_CATEGORY_VALUES,
  PERMISSION_LIMIT_RULES,
  permissionLimitRuleForId,
  PERMISSION_LIMIT_RULE_FIELDS,
  PERMISSION_LIMIT_LIMITS,
} from "../../../shared/permission-limit-info.ts";
import {
  type ManifestLimitRuleInfo,
  type ManifestLimitCategoryId,
  MANIFEST_LIMIT_CATEGORY_VALUES,
  MANIFEST_LIMIT_RULES,
  manifestLimitRuleForId,
  MANIFEST_LIMIT_RULE_FIELDS,
  MANIFEST_LIMIT_LIMITS,
} from "../../../shared/manifest-limit-info.ts";
import {
  type CompatibilityLimitRuleInfo,
  type CompatibilityLimitCategoryId,
  COMPATIBILITY_LIMIT_CATEGORY_VALUES,
  COMPATIBILITY_LIMIT_RULES,
  compatibilityLimitRuleForId,
  COMPATIBILITY_LIMIT_RULE_FIELDS,
  COMPATIBILITY_LIMIT_LIMITS,
} from "../../../shared/compatibility-limit-info.ts";
import {
  type ActivationLimitRuleInfo,
  type ActivationLimitCategoryId,
  ACTIVATION_LIMIT_CATEGORY_VALUES,
  ACTIVATION_LIMIT_RULES,
  activationLimitRuleForId,
  ACTIVATION_LIMIT_RULE_FIELDS,
  ACTIVATION_LIMIT_LIMITS,
} from "../../../shared/activation-limit-info.ts";
import {
  MANIFEST_DECLARATIONS,
} from "../../../shared/manifest-info.ts";
import {
  type IsolationLimitRuleInfo,
  type IsolationLimitCategoryId,
  ISOLATION_LIMIT_CATEGORY_VALUES,
  ISOLATION_LIMIT_RULES,
  isolationLimitRuleForId,
  ISOLATION_LIMIT_RULE_FIELDS,
  ISOLATION_LIMIT_LIMITS,
} from "../../../shared/isolation-limit-info.ts";
import {
  type ResponseLimitRuleInfo,
  type ResponseLimitCategoryId,
  RESPONSE_LIMIT_CATEGORY_VALUES,
  RESPONSE_LIMIT_RULES,
  responseLimitRuleForId,
  RESPONSE_LIMIT_RULE_FIELDS,
  RESPONSE_LIMIT_LIMITS,
} from "../../../shared/response-limit-info.ts";
import {
  type StorageLimitRuleInfo,
} from "../../../shared/storage-limit-info.ts";
import {
  type StartupLimitRuleInfo,
  type StartupLimitCategoryId,
  STARTUP_LIMIT_CATEGORY_VALUES,
  STARTUP_LIMIT_RULES,
  startupLimitRuleForId,
  STARTUP_LIMIT_RULE_FIELDS,
  STARTUP_LIMIT_LIMITS,
} from "../../../shared/startup-limit-info.ts";
import {
  type ExtensionActivationLimitCounts,
  type ExtensionActivationLimitFormatInfo,
  type ExtensionActivationLimitRuleListResult,
  type ExtensionActivationLimitSelfInfo,
  type ExtensionCompatibilityLimitCounts,
  type ExtensionCompatibilityLimitFormatInfo,
  type ExtensionCompatibilityLimitRuleListResult,
  type ExtensionCompatibilityLimitSelfInfo,
  type ExtensionDebugAdapterDetectionLimitCounts,
  type ExtensionDebugAdapterDetectionLimitFormatInfo,
  type ExtensionDebugAdapterDetectionLimitRuleListResult,
  type ExtensionDebugAdapterDetectionLimitSelfInfo,
  type ExtensionEditorTabLimitCounts,
  type ExtensionEditorTabLimitFormatInfo,
  type ExtensionEditorTabLimitRuleListResult,
  type ExtensionEditorTabLimitSelfInfo,
  type ExtensionEventSubscriptionLimitCounts,
  type ExtensionEventSubscriptionLimitFormatInfo,
  type ExtensionEventSubscriptionLimitRuleListResult,
  type ExtensionEventSubscriptionLimitSelfInfo,
  type ExtensionExtensionLimitSelfInfo,
  type ExtensionFileWatcherLimitCounts,
  type ExtensionFileWatcherLimitFormatInfo,
  type ExtensionFileWatcherLimitRuleListResult,
  type ExtensionFileWatcherLimitSelfInfo,
  type ExtensionGitLimitCounts,
  type ExtensionGitLimitFormatInfo,
  type ExtensionGitLimitRuleListResult,
  type ExtensionGitLimitSelfInfo,
  type ExtensionGitOperationLimitCounts,
  type ExtensionGitOperationLimitFormatInfo,
  type ExtensionGitOperationLimitRuleListResult,
  type ExtensionGitOperationLimitSelfInfo,
  type ExtensionIpcRequestLimitCounts,
  type ExtensionIpcRequestLimitFormatInfo,
  type ExtensionIpcRequestLimitRuleListResult,
  type ExtensionIpcRequestLimitSelfInfo,
  type ExtensionIsolationLimitCounts,
  type ExtensionIsolationLimitFormatInfo,
  type ExtensionIsolationLimitRuleListResult,
  type ExtensionIsolationLimitSelfInfo,
  type ExtensionLanguageServerLimitCounts,
  type ExtensionLanguageServerLimitFormatInfo,
  type ExtensionLanguageServerLimitRuleListResult,
  type ExtensionLanguageServerLimitSelfInfo,
  type ExtensionManifestLimitCounts,
  type ExtensionManifestLimitFormatInfo,
  type ExtensionManifestLimitRuleListResult,
  type ExtensionManifestLimitSelfInfo,
  type ExtensionPermissionLimitCounts,
  type ExtensionPermissionLimitFormatInfo,
  type ExtensionPermissionLimitRuleListResult,
  type ExtensionPermissionLimitSelfInfo,
  type ExtensionProcessExecutionLimitCounts,
  type ExtensionProcessExecutionLimitFormatInfo,
  type ExtensionProcessExecutionLimitRuleListResult,
  type ExtensionProcessExecutionLimitSelfInfo,
  type ExtensionResponseLimitCounts,
  type ExtensionResponseLimitFormatInfo,
  type ExtensionResponseLimitRuleListResult,
  type ExtensionResponseLimitSelfInfo,
  type ExtensionRunConfigurationLimitCounts,
  type ExtensionRunConfigurationLimitFormatInfo,
  type ExtensionRunConfigurationLimitRuleListResult,
  type ExtensionRunConfigurationLimitSelfInfo,
  type ExtensionStartupLimitCounts,
  type ExtensionStartupLimitFormatInfo,
  type ExtensionStartupLimitRuleListResult,
  type ExtensionStartupLimitSelfInfo,
  type ExtensionTypecheckExecutionLimitCounts,
  type ExtensionTypecheckExecutionLimitFormatInfo,
  type ExtensionTypecheckExecutionLimitRuleListResult,
  type ExtensionTypecheckExecutionLimitSelfInfo,
  type ExtensionWorkspaceLimitCounts,
  type ExtensionWorkspaceLimitFormatInfo,
  type ExtensionWorkspaceLimitRuleListResult,
  type ExtensionWorkspaceLimitSelfInfo,
} from "./part-01.ts";
import {
  EDITOR_REQUEST_WINDOW_MS,
  extensionStartBlocker,
  MAX_ACTIVATION_LIMIT_RULE_ID_CHARS,
  MAX_ACTIVATION_LIMIT_RULE_TEXT_CHARS,
  MAX_ACTIVATION_LIMIT_RULES_RETURNED,
  MAX_COMPATIBILITY_LIMIT_RULE_ID_CHARS,
  MAX_COMPATIBILITY_LIMIT_RULE_TEXT_CHARS,
  MAX_COMPATIBILITY_LIMIT_RULES_RETURNED,
  MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_ID_CHARS,
  MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULE_TEXT_CHARS,
  MAX_DEBUG_ADAPTER_DETECTION_LIMIT_RULES_RETURNED,
  MAX_EDITOR_TAB_LIMIT_RULE_ID_CHARS,
  MAX_EDITOR_TAB_LIMIT_RULE_TEXT_CHARS,
  MAX_EDITOR_TAB_LIMIT_RULES_RETURNED,
  MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_ID_CHARS,
  MAX_EVENT_SUBSCRIPTION_LIMIT_RULE_TEXT_CHARS,
  MAX_EVENT_SUBSCRIPTION_LIMIT_RULES_RETURNED,
  MAX_FILE_WATCHER_LIMIT_RULE_ID_CHARS,
  MAX_FILE_WATCHER_LIMIT_RULE_TEXT_CHARS,
  MAX_FILE_WATCHER_LIMIT_RULES_RETURNED,
  MAX_GIT_LIMIT_RULE_ID_CHARS,
  MAX_GIT_LIMIT_RULE_TEXT_CHARS,
  MAX_GIT_LIMIT_RULES_RETURNED,
  MAX_GIT_OPERATION_LIMIT_RULE_ID_CHARS,
  MAX_GIT_OPERATION_LIMIT_RULE_TEXT_CHARS,
  MAX_GIT_OPERATION_LIMIT_RULES_RETURNED,
  MAX_IPC_REQUEST_LIMIT_RULE_ID_CHARS,
  MAX_IPC_REQUEST_LIMIT_RULE_TEXT_CHARS,
  MAX_IPC_REQUEST_LIMIT_RULES_RETURNED,
  MAX_ISOLATION_LIMIT_RULE_ID_CHARS,
  MAX_ISOLATION_LIMIT_RULE_TEXT_CHARS,
  MAX_ISOLATION_LIMIT_RULES_RETURNED,
  MAX_LANGUAGE_SERVER_LIMIT_RULE_ID_CHARS,
  MAX_LANGUAGE_SERVER_LIMIT_RULE_TEXT_CHARS,
  MAX_LANGUAGE_SERVER_LIMIT_RULES_RETURNED,
  MAX_MANIFEST_LIMIT_RULE_ID_CHARS,
  MAX_MANIFEST_LIMIT_RULE_TEXT_CHARS,
  MAX_MANIFEST_LIMIT_RULES_RETURNED,
  MAX_PERMISSION_LIMIT_RULE_ID_CHARS,
  MAX_PERMISSION_LIMIT_RULE_TEXT_CHARS,
  MAX_PERMISSION_LIMIT_RULES_RETURNED,
  MAX_PROCESS_EXECUTION_LIMIT_RULE_ID_CHARS,
  MAX_PROCESS_EXECUTION_LIMIT_RULE_TEXT_CHARS,
  MAX_PROCESS_EXECUTION_LIMIT_RULES_RETURNED,
  MAX_RESPONSE_LIMIT_RULE_ID_CHARS,
  MAX_RESPONSE_LIMIT_RULE_TEXT_CHARS,
  MAX_RESPONSE_LIMIT_RULES_RETURNED,
  MAX_RUN_CONFIGURATION_LIMIT_RULE_ID_CHARS,
  MAX_RUN_CONFIGURATION_LIMIT_RULE_TEXT_CHARS,
  MAX_RUN_CONFIGURATION_LIMIT_RULES_RETURNED,
  MAX_STARTUP_LIMIT_RULE_ID_CHARS,
  MAX_STARTUP_LIMIT_RULE_TEXT_CHARS,
  MAX_STARTUP_LIMIT_RULES_RETURNED,
  MAX_STORAGE_LIMIT_RULE_ID_CHARS,
  MAX_STORAGE_LIMIT_RULE_TEXT_CHARS,
  MAX_TYPECHECK_EXECUTION_LIMIT_RULE_ID_CHARS,
  MAX_TYPECHECK_EXECUTION_LIMIT_RULE_TEXT_CHARS,
  MAX_TYPECHECK_EXECUTION_LIMIT_RULES_RETURNED,
  MAX_WORKSPACE_LIMIT_RULE_ID_CHARS,
  MAX_WORKSPACE_LIMIT_RULE_TEXT_CHARS,
  MAX_WORKSPACE_LIMIT_RULES_RETURNED,
  type RunningExtension,
  sanitizeStatusBarText,
} from "./part-02.ts";
import {
  requireWorkbenchInfoOperation,
} from "./part-03.ts";
import {
  manifestCurrentCount,
} from "./part-04.ts";

/**
 * 💡 この拡張自身の拡張情報の参照可否と件数・上限を返す。
 * 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
 * 💡 参照のみで上限は変更できない。
 */
export function getExtensionLimitSelf(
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
export function asGitLimitRuleInfo(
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
export function gitLimitRuleListLimit(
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
export function getGitLimitRules(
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
export function getGitLimitRule(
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
export function getGitLimitFormat(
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
export function getGitLimitCounts(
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
export function getGitLimitSelf(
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
export function asWorkspaceLimitRuleInfo(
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
export function workspaceLimitRuleListLimit(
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
export function getWorkspaceLimitRules(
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
export function getWorkspaceLimitRule(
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
export function getWorkspaceLimitFormat(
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
export function getWorkspaceLimitCounts(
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
export function getWorkspaceLimitSelf(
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
export function asEditorTabLimitRuleInfo(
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
export function editorTabLimitRuleListLimit(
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
export function getEditorTabLimitRules(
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
export function getEditorTabLimitRule(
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
export function getEditorTabLimitFormat(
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
export function getEditorTabLimitCounts(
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
export function getEditorTabLimitSelf(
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
export function asRunConfigurationLimitRuleInfo(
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
export function runConfigurationLimitRuleListLimit(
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
export function getRunConfigurationLimitRules(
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
export function getRunConfigurationLimitRule(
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
export function getRunConfigurationLimitFormat(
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
export function getRunConfigurationLimitCounts(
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
export function getRunConfigurationLimitSelf(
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
export function asLanguageServerLimitRuleInfo(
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
export function languageServerLimitRuleListLimit(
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
export function getLanguageServerLimitRules(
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
export function getLanguageServerLimitRule(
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
export function getLanguageServerLimitFormat(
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
export function getLanguageServerLimitCounts(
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
export function getLanguageServerLimitSelf(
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
export function asFileWatcherLimitRuleInfo(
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
export function fileWatcherLimitRuleListLimit(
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
export function getFileWatcherLimitRules(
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
export function getFileWatcherLimitRule(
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
export function getFileWatcherLimitFormat(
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
export function getFileWatcherLimitCounts(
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
export function getFileWatcherLimitSelf(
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
export function asProcessExecutionLimitRuleInfo(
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
export function processExecutionLimitRuleListLimit(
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
export function getProcessExecutionLimitRules(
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
export function getProcessExecutionLimitRule(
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
export function getProcessExecutionLimitFormat(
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
export function getProcessExecutionLimitCounts(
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
export function getProcessExecutionLimitSelf(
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
export function asEventSubscriptionLimitRuleInfo(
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
export function eventSubscriptionLimitRuleListLimit(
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
export function getEventSubscriptionLimitRules(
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
export function getEventSubscriptionLimitRule(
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
export function getEventSubscriptionLimitFormat(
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
export function getEventSubscriptionLimitCounts(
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
export function getEventSubscriptionLimitSelf(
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
export function asIpcRequestLimitRuleInfo(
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
export function ipcRequestLimitRuleListLimit(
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
export function getIpcRequestLimitRules(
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
export function getIpcRequestLimitRule(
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
export function getIpcRequestLimitFormat(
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
export function getIpcRequestLimitCounts(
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
export function getIpcRequestLimitSelf(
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
export function asTypecheckExecutionLimitRuleInfo(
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
export function typecheckExecutionLimitRuleListLimit(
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
export function getTypecheckExecutionLimitRules(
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
export function getTypecheckExecutionLimitRule(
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
export function getTypecheckExecutionLimitFormat(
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
export function getTypecheckExecutionLimitCounts(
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
export function getTypecheckExecutionLimitSelf(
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
export function asGitOperationLimitRuleInfo(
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
export function gitOperationLimitRuleListLimit(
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
export function getGitOperationLimitRules(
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
export function getGitOperationLimitRule(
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
export function getGitOperationLimitFormat(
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
export function getGitOperationLimitCounts(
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
export function getGitOperationLimitSelf(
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
export function asDebugAdapterDetectionLimitRuleInfo(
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
export function debugAdapterDetectionLimitRuleListLimit(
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
export function getDebugAdapterDetectionLimitRules(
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
export function getDebugAdapterDetectionLimitRule(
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
export function getDebugAdapterDetectionLimitFormat(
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
export function getDebugAdapterDetectionLimitCounts(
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
export function getDebugAdapterDetectionLimitSelf(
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
export function asPermissionLimitRuleInfo(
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
export function permissionLimitRuleListLimit(value: unknown): number {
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
export function getPermissionLimitRules(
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
export function getPermissionLimitRule(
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
export function getPermissionLimitFormat(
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
export function getPermissionLimitCounts(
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
export function getPermissionLimitSelf(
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
export function asManifestLimitRuleInfo(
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
export function manifestLimitRuleListLimit(value: unknown): number {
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
export function getManifestLimitRules(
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
export function getManifestLimitRule(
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
export function getManifestLimitFormat(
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
export function getManifestLimitCounts(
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
export function getManifestLimitSelf(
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
export function asCompatibilityLimitRuleInfo(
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
export function compatibilityLimitRuleListLimit(value: unknown): number {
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
export function getCompatibilityLimitRules(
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
export function getCompatibilityLimitRule(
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
export function getCompatibilityLimitFormat(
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
export function getCompatibilityLimitCounts(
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
export function getCompatibilityLimitSelf(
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
export function asActivationLimitRuleInfo(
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
export function activationLimitRuleListLimit(value: unknown): number {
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
export function getActivationLimitRules(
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
export function getActivationLimitRule(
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
export function getActivationLimitFormat(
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
export function getActivationLimitCounts(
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
export function getActivationLimitSelf(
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
export function asIsolationLimitRuleInfo(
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
export function isolationLimitRuleListLimit(value: unknown): number {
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
export function getIsolationLimitRules(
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
export function getIsolationLimitRule(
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
export function getIsolationLimitFormat(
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
export function getIsolationLimitCounts(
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
export function getIsolationLimitSelf(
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
export function asStartupLimitRuleInfo(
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
export function startupLimitRuleListLimit(value: unknown): number {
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
export function getStartupLimitRules(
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
export function getStartupLimitRule(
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
export function getStartupLimitFormat(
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
export function getStartupLimitCounts(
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
export function getStartupLimitSelf(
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
export function asResponseLimitRuleInfo(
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
export function responseLimitRuleListLimit(value: unknown): number {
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
export function getResponseLimitRules(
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
export function getResponseLimitRule(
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
export function getResponseLimitFormat(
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
export function getResponseLimitCounts(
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
export function getResponseLimitSelf(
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
export function asStorageLimitRuleInfo(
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
