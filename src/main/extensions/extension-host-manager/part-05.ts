// 🧩 Extension Host 管理の分割ファイル 5/9（getWebviewSelf 〜 getExtensionLimitCounts）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  type KeybindingSnippetRuleInfo,
  type KeybindingSnippetCategoryId,
  KEYBINDING_SNIPPET_CATEGORY_VALUES,
  KEYBINDING_SNIPPET_RULES,
  keybindingSnippetRuleForId,
  KEYBINDING_SNIPPET_RULE_FIELDS,
  KEYBINDING_SNIPPET_LIMITS,
} from "../../../shared/keybinding-snippet-info.ts";
import {
  SETTING_DEFS,
} from "../../settings/settings-schema.ts";
import {
  type ThemeIconRuleInfo,
  type ThemeIconCategoryId,
  THEME_ICON_CATEGORY_VALUES,
  THEME_ICON_RULES,
  themeIconRuleForId,
  THEME_ICON_RULE_FIELDS,
  THEME_ICON_LIMITS,
} from "../../../shared/theme-icon-info.ts";
import {
  type EditorOperationRuleInfo,
  type EditorOperationCategoryId,
  EDITOR_OPERATION_CATEGORY_VALUES,
  EDITOR_OPERATION_RULES,
  editorOperationRuleForId,
  EDITOR_OPERATION_RULE_FIELDS,
  EDITOR_OPERATION_LIMITS,
} from "../../../shared/editor-operation-info.ts";
import {
  type TabWorkspaceRuleInfo,
  type TabWorkspaceCategoryId,
  TAB_WORKSPACE_CATEGORY_VALUES,
  TAB_WORKSPACE_RULES,
  tabWorkspaceRuleForId,
  TAB_WORKSPACE_RULE_FIELDS,
  TAB_WORKSPACE_LIMITS,
} from "../../../shared/tab-workspace-info.ts";
import {
  type TabWorkspaceLimitRuleInfo,
  type TabWorkspaceLimitCategoryId,
  TAB_WORKSPACE_LIMIT_CATEGORY_VALUES,
  TAB_WORKSPACE_LIMIT_RULES,
  tabWorkspaceLimitRuleForId,
  TAB_WORKSPACE_LIMIT_RULE_FIELDS,
  TAB_WORKSPACE_LIMIT_LIMITS,
} from "../../../shared/tab-workspace-limit-info.ts";
import {
  type SearchReplaceLimitRuleInfo,
  type SearchReplaceLimitCategoryId,
  SEARCH_REPLACE_LIMIT_CATEGORY_VALUES,
  SEARCH_REPLACE_LIMIT_RULES,
  searchReplaceLimitRuleForId,
  SEARCH_REPLACE_LIMIT_RULE_FIELDS,
  SEARCH_REPLACE_LIMIT_LIMITS,
} from "../../../shared/search-replace-limit-info.ts";
import {
  type CommandLimitRuleInfo,
  type CommandLimitCategoryId,
  COMMAND_LIMIT_CATEGORY_VALUES,
  COMMAND_LIMIT_RULES,
  commandLimitRuleForId,
  COMMAND_LIMIT_RULE_FIELDS,
  COMMAND_LIMIT_LIMITS,
} from "../../../shared/command-limit-info.ts";
import {
  type KeybindingSnippetLimitRuleInfo,
  type KeybindingSnippetLimitCategoryId,
  KEYBINDING_SNIPPET_LIMIT_CATEGORY_VALUES,
  KEYBINDING_SNIPPET_LIMIT_RULES,
  keybindingSnippetLimitRuleForId,
  KEYBINDING_SNIPPET_LIMIT_RULE_FIELDS,
  KEYBINDING_SNIPPET_LIMIT_LIMITS,
} from "../../../shared/keybinding-snippet-limit-info.ts";
import {
  type ThemeIconLimitRuleInfo,
  type ThemeIconLimitCategoryId,
  THEME_ICON_LIMIT_CATEGORY_VALUES,
  THEME_ICON_LIMIT_RULES,
  themeIconLimitRuleForId,
  THEME_ICON_LIMIT_RULE_FIELDS,
  THEME_ICON_LIMIT_LIMITS,
} from "../../../shared/theme-icon-limit-info.ts";
import {
  type DisplayLimitRuleInfo,
  type DisplayLimitCategoryId,
  DISPLAY_LIMIT_CATEGORY_VALUES,
  DISPLAY_LIMIT_RULES,
  displayLimitRuleForId,
  DISPLAY_LIMIT_RULE_FIELDS,
  DISPLAY_LIMIT_LIMITS,
} from "../../../shared/display-limit-info.ts";
import {
  type EditorOperationLimitRuleInfo,
  type EditorOperationLimitCategoryId,
  EDITOR_OPERATION_LIMIT_CATEGORY_VALUES,
  EDITOR_OPERATION_LIMIT_RULES,
  editorOperationLimitRuleForId,
  EDITOR_OPERATION_LIMIT_RULE_FIELDS,
  EDITOR_OPERATION_LIMIT_LIMITS,
} from "../../../shared/editor-operation-limit-info.ts";
import {
  type WorkbenchOperationRuleInfo,
  type WorkbenchOperationCategoryId,
  WORKBENCH_OPERATION_CATEGORY_VALUES,
  WORKBENCH_OPERATION_RULES,
  workbenchOperationRuleForId,
  WORKBENCH_OPERATION_RULE_FIELDS,
  WORKBENCH_OPERATION_LIMITS,
} from "../../../shared/workbench-operation-info.ts";
import {
  type WorkbenchOperationLimitRuleInfo,
  type WorkbenchOperationLimitCategoryId,
  WORKBENCH_OPERATION_LIMIT_CATEGORY_VALUES,
  WORKBENCH_OPERATION_LIMIT_RULES,
  workbenchOperationLimitRuleForId,
  WORKBENCH_OPERATION_LIMIT_RULE_FIELDS,
  WORKBENCH_OPERATION_LIMIT_LIMITS,
} from "../../../shared/workbench-operation-limit-info.ts";
import {
  type LanguageLimitRuleInfo,
  type LanguageLimitCategoryId,
  LANGUAGE_LIMIT_CATEGORY_VALUES,
  LANGUAGE_LIMIT_RULES,
  languageLimitRuleForId,
  LANGUAGE_LIMIT_RULE_FIELDS,
  LANGUAGE_LIMIT_LIMITS,
} from "../../../shared/language-limit-info.ts";
import {
  type SettingLimitRuleInfo,
  type SettingLimitCategoryId,
  SETTING_LIMIT_CATEGORY_VALUES,
  SETTING_LIMIT_RULES,
  settingLimitRuleForId,
  SETTING_LIMIT_RULE_FIELDS,
  SETTING_LIMIT_LIMITS,
} from "../../../shared/setting-limit-info.ts";
import {
  type ExtensionLimitRuleInfo,
  type ExtensionLimitCategoryId,
  EXTENSION_LIMIT_CATEGORY_VALUES,
  EXTENSION_LIMIT_RULES,
  extensionLimitRuleForId,
  EXTENSION_LIMIT_RULE_FIELDS,
} from "../../../shared/extension-limit-info.ts";
import {
  type ConfigurationSecretsRuleInfo,
  type ConfigurationSecretsCategoryId,
  CONFIGURATION_SECRETS_CATEGORY_VALUES,
  CONFIGURATION_SECRETS_RULES,
  configurationSecretsRuleForId,
  CONFIGURATION_SECRETS_RULE_FIELDS,
} from "../../../shared/configuration-secrets-info.ts";
import {
  type CommandRuleInfo,
  type CommandCategoryId,
  COMMAND_CATEGORY_VALUES,
  COMMAND_RULES,
  commandRuleForId,
  COMMAND_RULE_FIELDS,
  COMMAND_LIMITS,
} from "../../../shared/command-info.ts";
import {
  type ExtensionCommandCounts,
  type ExtensionCommandFormatInfo,
  type ExtensionCommandLimitCounts,
  type ExtensionCommandLimitFormatInfo,
  type ExtensionCommandLimitRuleListResult,
  type ExtensionCommandLimitSelfInfo,
  type ExtensionCommandListResult,
  type ExtensionCommandSelfInfo,
  type ExtensionConfigurationSecretsCounts,
  type ExtensionConfigurationSecretsFormatInfo,
  type ExtensionConfigurationSecretsListResult,
  type ExtensionConfigurationSecretsSelfInfo,
  type ExtensionDisplayLimitCounts,
  type ExtensionDisplayLimitFormatInfo,
  type ExtensionDisplayLimitRuleListResult,
  type ExtensionDisplayLimitSelfInfo,
  type ExtensionEditorOperationCounts,
  type ExtensionEditorOperationFormatInfo,
  type ExtensionEditorOperationLimitCounts,
  type ExtensionEditorOperationLimitFormatInfo,
  type ExtensionEditorOperationLimitRuleListResult,
  type ExtensionEditorOperationLimitSelfInfo,
  type ExtensionEditorOperationListResult,
  type ExtensionEditorOperationSelfInfo,
  type ExtensionExtensionLimitCounts,
  type ExtensionExtensionLimitFormatInfo,
  type ExtensionExtensionLimitRuleListResult,
  type ExtensionKeybindingSnippetCounts,
  type ExtensionKeybindingSnippetFormatInfo,
  type ExtensionKeybindingSnippetLimitCounts,
  type ExtensionKeybindingSnippetLimitFormatInfo,
  type ExtensionKeybindingSnippetLimitRuleListResult,
  type ExtensionKeybindingSnippetLimitSelfInfo,
  type ExtensionKeybindingSnippetListResult,
  type ExtensionKeybindingSnippetSelfInfo,
  type ExtensionLanguageLimitCounts,
  type ExtensionLanguageLimitFormatInfo,
  type ExtensionLanguageLimitRuleListResult,
  type ExtensionLanguageLimitSelfInfo,
  type ExtensionSearchReplaceLimitCounts,
  type ExtensionSearchReplaceLimitFormatInfo,
  type ExtensionSearchReplaceLimitRuleListResult,
  type ExtensionSearchReplaceLimitSelfInfo,
  type ExtensionSettingLimitCounts,
  type ExtensionSettingLimitFormatInfo,
  type ExtensionSettingLimitRuleListResult,
  type ExtensionSettingLimitSelfInfo,
  type ExtensionTabWorkspaceCounts,
  type ExtensionTabWorkspaceFormatInfo,
  type ExtensionTabWorkspaceLimitCounts,
  type ExtensionTabWorkspaceLimitFormatInfo,
  type ExtensionTabWorkspaceLimitRuleListResult,
  type ExtensionTabWorkspaceLimitSelfInfo,
  type ExtensionTabWorkspaceListResult,
  type ExtensionTabWorkspaceSelfInfo,
  type ExtensionThemeIconCounts,
  type ExtensionThemeIconFormatInfo,
  type ExtensionThemeIconLimitCounts,
  type ExtensionThemeIconLimitFormatInfo,
  type ExtensionThemeIconLimitRuleListResult,
  type ExtensionThemeIconLimitSelfInfo,
  type ExtensionThemeIconListResult,
  type ExtensionThemeIconSelfInfo,
  type ExtensionWebviewSelfInfo,
  type ExtensionWorkbenchOperationCounts,
  type ExtensionWorkbenchOperationFormatInfo,
  type ExtensionWorkbenchOperationLimitCounts,
  type ExtensionWorkbenchOperationLimitFormatInfo,
  type ExtensionWorkbenchOperationLimitRuleListResult,
  type ExtensionWorkbenchOperationLimitSelfInfo,
  type ExtensionWorkbenchOperationRuleListResult,
  type ExtensionWorkbenchOperationSelfInfo,
} from "./part-01.ts";
import {
  MAX_COMMAND_LIMIT_RULE_ID_CHARS,
  MAX_COMMAND_LIMIT_RULE_TEXT_CHARS,
  MAX_COMMAND_LIMIT_RULES_RETURNED,
  MAX_COMMAND_RULE_ID_CHARS,
  MAX_COMMAND_RULE_TEXT_CHARS,
  MAX_COMMAND_RULES_RETURNED,
  MAX_CONFIGURATION_SECRETS_RULE_ID_CHARS,
  MAX_CONFIGURATION_SECRETS_RULE_TEXT_CHARS,
  MAX_CONFIGURATION_SECRETS_RULES_RETURNED,
  MAX_DISPLAY_LIMIT_RULE_ID_CHARS,
  MAX_DISPLAY_LIMIT_RULE_TEXT_CHARS,
  MAX_DISPLAY_LIMIT_RULES_RETURNED,
  MAX_EDITOR_OPERATION_LIMIT_RULE_ID_CHARS,
  MAX_EDITOR_OPERATION_LIMIT_RULE_TEXT_CHARS,
  MAX_EDITOR_OPERATION_LIMIT_RULES_RETURNED,
  MAX_EDITOR_OPERATION_RULE_ID_CHARS,
  MAX_EDITOR_OPERATION_RULE_TEXT_CHARS,
  MAX_EDITOR_OPERATION_RULES_RETURNED,
  MAX_EXTENSION_LIMIT_RULE_ID_CHARS,
  MAX_EXTENSION_LIMIT_RULE_TEXT_CHARS,
  MAX_EXTENSION_LIMIT_RULES_RETURNED,
  MAX_KEYBINDING_SNIPPET_LIMIT_RULE_ID_CHARS,
  MAX_KEYBINDING_SNIPPET_LIMIT_RULE_TEXT_CHARS,
  MAX_KEYBINDING_SNIPPET_LIMIT_RULES_RETURNED,
  MAX_KEYBINDING_SNIPPET_RULE_ID_CHARS,
  MAX_KEYBINDING_SNIPPET_RULE_TEXT_CHARS,
  MAX_KEYBINDING_SNIPPET_RULES_RETURNED,
  MAX_LANGUAGE_LIMIT_RULE_ID_CHARS,
  MAX_LANGUAGE_LIMIT_RULE_TEXT_CHARS,
  MAX_LANGUAGE_LIMIT_RULES_RETURNED,
  MAX_SEARCH_REPLACE_LIMIT_RULE_ID_CHARS,
  MAX_SEARCH_REPLACE_LIMIT_RULE_TEXT_CHARS,
  MAX_SEARCH_REPLACE_LIMIT_RULES_RETURNED,
  MAX_SETTING_LIMIT_RULE_ID_CHARS,
  MAX_SETTING_LIMIT_RULE_TEXT_CHARS,
  MAX_SETTING_LIMIT_RULES_RETURNED,
  MAX_TAB_WORKSPACE_LIMIT_RULE_ID_CHARS,
  MAX_TAB_WORKSPACE_LIMIT_RULE_TEXT_CHARS,
  MAX_TAB_WORKSPACE_LIMIT_RULES_RETURNED,
  MAX_TAB_WORKSPACE_RULE_ID_CHARS,
  MAX_TAB_WORKSPACE_RULE_TEXT_CHARS,
  MAX_TAB_WORKSPACE_RULES_RETURNED,
  MAX_THEME_ICON_LIMIT_RULE_ID_CHARS,
  MAX_THEME_ICON_LIMIT_RULE_TEXT_CHARS,
  MAX_THEME_ICON_LIMIT_RULES_RETURNED,
  MAX_THEME_ICON_RULE_ID_CHARS,
  MAX_THEME_ICON_RULE_TEXT_CHARS,
  MAX_THEME_ICON_RULES_RETURNED,
  MAX_WORKBENCH_OPERATION_LIMIT_RULE_ID_CHARS,
  MAX_WORKBENCH_OPERATION_LIMIT_RULE_TEXT_CHARS,
  MAX_WORKBENCH_OPERATION_LIMIT_RULES_RETURNED,
  MAX_WORKBENCH_OPERATION_RULE_ID_CHARS,
  MAX_WORKBENCH_OPERATION_RULE_TEXT_CHARS,
  MAX_WORKBENCH_OPERATION_RULES_RETURNED,
  type RunningExtension,
  sanitizeStatusBarText,
} from "./part-02.ts";
import {
  asSettingDefinitionInfo,
  requireWorkbenchInfoOperation,
} from "./part-03.ts";

/**
 * 💡 この拡張自身の Webview 状況を返す。タイトル・HTML・メッセージ本文・他の拡張の状態は返さない。参照のみで制限は変更できない。
 */
export function getWebviewSelf(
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
export function asConfigurationSecretsRuleInfo(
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
export function configurationSecretsListLimit(value: unknown): number {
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
export function getConfigurationSecretsRules(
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
export function getConfigurationSecretsRule(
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
export function getConfigurationSecretsFormat(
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
export function getConfigurationSecretsCounts(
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
export async function getConfigurationSecretsSelf(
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
export function asCommandRuleInfo(rule: CommandRuleInfo): CommandRuleInfo {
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
export function commandListLimit(value: unknown): number {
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
export function getCommandRules(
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
export function getCommandRule(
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
export function getCommandFormat(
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
export function getCommandCounts(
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
export function getCommandSelf(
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
export function asKeybindingSnippetRuleInfo(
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
export function keybindingSnippetRuleListLimit(value: unknown): number {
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
export function getKeybindingSnippetRules(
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
export function getKeybindingSnippetRule(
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
export function getKeybindingSnippetFormat(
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
export function getKeybindingSnippetCounts(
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
export function getKeybindingSnippetSelf(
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
export function asThemeIconRuleInfo(rule: ThemeIconRuleInfo): ThemeIconRuleInfo {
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
export function themeIconRuleListLimit(value: unknown): number {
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
export function getThemeIconRules(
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
export function getThemeIconRule(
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
export function getThemeIconFormat(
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
export function getThemeIconCounts(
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
export function getThemeIconSelf(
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
export function asEditorOperationRuleInfo(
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
export function editorOperationRuleListLimit(value: unknown): number {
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
export function getEditorOperationRules(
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
export function getEditorOperationRule(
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
export function getEditorOperationFormat(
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
export function getEditorOperationCounts(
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
export function getEditorOperationSelf(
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
export function asTabWorkspaceRuleInfo(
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
export function tabWorkspaceRuleListLimit(value: unknown): number {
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
export function getTabWorkspaceRules(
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
export function getTabWorkspaceRule(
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
export function getTabWorkspaceFormat(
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
export function getTabWorkspaceCounts(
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
export function getTabWorkspaceSelf(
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
export function asTabWorkspaceLimitRuleInfo(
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
export function tabWorkspaceLimitRuleListLimit(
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
export function getTabWorkspaceLimitRules(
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
export function getTabWorkspaceLimitRule(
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
export function getTabWorkspaceLimitFormat(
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
export function getTabWorkspaceLimitCounts(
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
export function getTabWorkspaceLimitSelf(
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
export function asSearchReplaceLimitRuleInfo(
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
export function searchReplaceLimitRuleListLimit(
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
export function getSearchReplaceLimitRules(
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
export function getSearchReplaceLimitRule(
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
export function getSearchReplaceLimitFormat(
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
export function getSearchReplaceLimitCounts(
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
export function getSearchReplaceLimitSelf(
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
export function asCommandLimitRuleInfo(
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
export function commandLimitRuleListLimit(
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
export function getCommandLimitRules(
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
export function getCommandLimitRule(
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
export function getCommandLimitFormat(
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
export function getCommandLimitCounts(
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
export function getCommandLimitSelf(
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
export function asKeybindingSnippetLimitRuleInfo(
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
export function keybindingSnippetLimitRuleListLimit(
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
export function getKeybindingSnippetLimitRules(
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
export function getKeybindingSnippetLimitRule(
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
export function getKeybindingSnippetLimitFormat(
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
export function getKeybindingSnippetLimitCounts(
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
export function getKeybindingSnippetLimitSelf(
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
export function asThemeIconLimitRuleInfo(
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
export function themeIconLimitRuleListLimit(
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
export function getThemeIconLimitRules(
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
export function getThemeIconLimitRule(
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
export function getThemeIconLimitFormat(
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
export function getThemeIconLimitCounts(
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
export function getThemeIconLimitSelf(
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
export function asDisplayLimitRuleInfo(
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
export function displayLimitRuleListLimit(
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
export function getDisplayLimitRules(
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
export function getDisplayLimitRule(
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
export function getDisplayLimitFormat(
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
export function getDisplayLimitCounts(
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
export function getDisplayLimitSelf(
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
export function asEditorOperationLimitRuleInfo(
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
export function editorOperationLimitRuleListLimit(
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
export function getEditorOperationLimitRules(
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
export function getEditorOperationLimitRule(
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
export function getEditorOperationLimitFormat(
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
export function getEditorOperationLimitCounts(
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
export function getEditorOperationLimitSelf(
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
export function asWorkbenchOperationRuleInfo(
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
export function workbenchOperationRuleListLimit(value: unknown): number {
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
export function getWorkbenchOperationRules(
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
export function getWorkbenchOperationRule(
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
export function getWorkbenchOperationFormat(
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
export function getWorkbenchOperationCounts(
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
export function getWorkbenchOperationSelf(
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
export function asWorkbenchOperationLimitRuleInfo(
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
export function workbenchOperationLimitRuleListLimit(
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
export function getWorkbenchOperationLimitRules(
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
export function getWorkbenchOperationLimitRule(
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
export function getWorkbenchOperationLimitFormat(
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
export function getWorkbenchOperationLimitCounts(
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
export function getWorkbenchOperationLimitSelf(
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
export function asLanguageLimitRuleInfo(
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
export function languageLimitRuleListLimit(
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
export function getLanguageLimitRules(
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
export function getLanguageLimitRule(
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
export function getLanguageLimitFormat(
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
export function getLanguageLimitCounts(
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
export function getLanguageLimitSelf(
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
export function asSettingLimitRuleInfo(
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
export function settingLimitRuleListLimit(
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
export function getSettingLimitRules(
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
export function getSettingLimitRule(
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
export function getSettingLimitFormat(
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
export function getSettingLimitCounts(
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
export function getSettingLimitSelf(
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
export function asExtensionLimitRuleInfo(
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
export function extensionLimitRuleListLimit(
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
export function getExtensionLimitRules(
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
export function getExtensionLimitRule(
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
export function getExtensionLimitFormat(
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
export function getExtensionLimitCounts(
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
