// 🧩 Extension Host 管理の分割ファイル 3/9（asFileIcons 〜 getEditorTabOperations）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  stat,
} from "node:fs/promises";
import path from "node:path";
import {
  type ExtensionEventType,
  isKnownExtensionEventType,
  EXTENSION_API_VERSION,
  EXTENSION_CAPABILITIES,
} from "../../../shared/extension-api.ts";
import {
  assertExistingWorkspacePath,
} from "../../workspace/path-security.ts";
import {
  searchWorkspace,
  listWorkspaceFiles,
  listWorkspace,
  listWorkspaceFilesWithTruncation,
} from "../../workspace/workspace-service.ts";
import {
  stopTask,
  type TaskRunResult,
  loadTasks,
  isTaskRunning,
  runTaskDefinition,
} from "../../tasks/tasks-service.ts";
import {
  getGitStatus,
  getGitLog,
} from "../../git/git-service.ts";
import {
  loadDebugConfig,
} from "../../debug/debug-config.ts";
import {
  detectKnownAdapters,
  KNOWN_DEBUG_ADAPTERS,
} from "../../debug/known-adapters.ts";
import {
  taskDefinitionTypeInfos,
  TASK_DEFINITION_FILE,
  taskDefinitionFileFields,
  debugConfigurationTypeInfos,
  DEBUG_ADAPTER_FILE,
  debugAdapterFileFields,
} from "../../../shared/run-configuration-info.ts";
import {
  type LanguageInfo,
  LANGUAGE_INFOS,
  languageInfoForId,
  fileTypeInfos,
  type FileTypeInfo,
  fileTypeInfoForId,
  fileNameOfPath,
  type LanguageDetection,
  detectLanguage,
} from "../../../shared/language-info.ts";
import {
  builtinKeybindingInfos,
  KEYBINDING_MODIFIER_ALIASES,
  KEYBINDING_WHEN_VALUES,
  KEYBINDING_REGISTRATION_FIELDS,
  SNIPPET_REGISTRATION_FIELDS,
} from "../../../shared/keybinding-snippet-info.ts";
import {
  SETTING_DEFS,
  validateSettingValue,
  settingDef,
} from "../../settings/settings-schema.ts";
import {
  COLOR_THEMES,
  DEFAULT_COLOR_THEME_ID,
  isColorThemeSettingId,
  DEFAULT_ICON_THEME_ID,
  isIconThemeSettingId,
} from "../../../shared/color-themes.ts";
import {
  COLOR_THEME_REGISTRATION_FIELDS,
  COLOR_SCHEME_VALUES,
  MONACO_BASE_VALUES,
  REQUIRED_THEME_COLOR_KEYS,
  builtinIconThemeInfos,
  ICON_THEME_REGISTRATION_FIELDS,
} from "../../../shared/theme-icon-info.ts";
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
  EDITOR_TAB_LIMIT_LIMITS,
} from "../../../shared/editor-tab-limit-info.ts";
import {
  settingCategoryOf,
  SETTING_CATEGORY_VALUES,
  SETTING_SCOPE_VALUES,
  SETTING_TYPE_VALUES,
  SETTING_DEFINITION_FIELDS,
} from "../../../shared/setting-info.ts";
import {
  type DisplaySurfaceInfo,
  type DisplayLimitInfo,
  type DisplayCategoryId,
  DISPLAY_CATEGORY_VALUES,
  DISPLAY_SURFACES,
  displaySurfaceForId,
  DISPLAY_SURFACE_FIELDS,
} from "../../../shared/display-info.ts";
import {
  type EditorTabOperationInfo,
  type EditorTabLimitInfo,
  type EditorTabCategoryId,
  EDITOR_TAB_CATEGORY_VALUES,
  EDITOR_TAB_OPERATIONS,
} from "../../../shared/editor-tab-info.ts";
import {
  WORKBENCH_LIMITS,
} from "../../../shared/workbench-info.ts";
import {
  TASK_EXECUTION_LIMITS,
} from "../../../shared/task-execution-info.ts";
import {
  type ExtensionActiveEditor,
  type ExtensionAppInfo,
  type ExtensionAppSettings,
  type ExtensionBreakpoint,
  type ExtensionColorThemeCounts,
  type ExtensionColorThemeDetail,
  type ExtensionColorThemeFormatInfo,
  type ExtensionColorThemeInfo,
  type ExtensionColorThemeListResult,
  type ExtensionCurrentColorTheme,
  type ExtensionCurrentIconTheme,
  type ExtensionDebugAdapterInfo,
  type ExtensionDebugAdapterListResult,
  type ExtensionDebugConfigurationCounts,
  type ExtensionDebugConfigurationInfo,
  type ExtensionDebugConfigurationListResult,
  type ExtensionDebugConfigurationProvider,
  type ExtensionDebugConfigurationTypeListResult,
  type ExtensionDebugFrame,
  type ExtensionDebugSession,
  type ExtensionDiagnosticSeverity,
  type ExtensionDisplayCounts,
  type ExtensionDisplayFormatInfo,
  type ExtensionDisplaySurfaceInfo,
  type ExtensionDisplaySurfaceListResult,
  type ExtensionEditorRange,
  type ExtensionEditorSelection,
  type ExtensionEditorTabOperationInfo,
  type ExtensionEditorTabOperationListResult,
  type ExtensionEnabledResult,
  type ExtensionFileIcon,
  type ExtensionFileTypeListResult,
  type ExtensionFindFilesResult,
  type ExtensionGitLogResult,
  type ExtensionGitStatus,
  type ExtensionGitStatusEntry,
  type ExtensionIconTheme,
  type ExtensionIconThemeCounts,
  type ExtensionIconThemeDetail,
  type ExtensionIconThemeFormatInfo,
  type ExtensionIconThemeInfo,
  type ExtensionIconThemeListResult,
  type ExtensionKeybindingCounts,
  type ExtensionKeybindingFormatInfo,
  type ExtensionKeybindingInfo,
  type ExtensionKeybindingListResult,
  type ExtensionLanguageListResult,
  type ExtensionProblem,
  type ExtensionProblemCounts,
  type ExtensionProblemsResult,
  type ExtensionProgressItem,
  type ExtensionPublicInfo,
  type ExtensionQuickPickItem,
  type ExtensionSearchResult,
  type ExtensionSettingDefinitionCounts,
  type ExtensionSettingDefinitionFormatInfo,
  type ExtensionSettingDefinitionInfo,
  type ExtensionSettingDefinitionListResult,
  type ExtensionSnippetCounts,
  type ExtensionSnippetFormatInfo,
  type ExtensionSnippetInfo,
  type ExtensionSnippetListResult,
  type ExtensionTabInfo,
  type ExtensionTabsResult,
  type ExtensionTaskDefinitionCounts,
  type ExtensionTaskDefinitionInfo,
  type ExtensionTaskDefinitionListResult,
  type ExtensionTaskDefinitionTypeListResult,
  type ExtensionTaskProvider,
  type ExtensionTokenColor,
  type ExtensionWorkbenchTaskResult,
  type ExtensionWorkbenchTasksResult,
  type ExtensionWorkbenchTerminal,
  type ExtensionWorkbenchTerminalsResult,
  type ExtensionWorkspaceEntry,
  type ExtensionWorkspaceInfo,
  type StoredExtensionProvidedDebugConfiguration,
  type StoredExtensionProvidedTask,
} from "./part-01.ts";
import {
  APPEARANCE_LOCAL_ID_PATTERN,
  asAppearanceLabel,
  asGlobMatcher,
  asHexColor,
  asIconAssociations,
  asKeybindingKey,
  asMaxResults,
  asWorkspaceRelativePath,
  DEBUG_ADAPTER_ID_PATTERN,
  DEBUG_PROGRAM_EXTENSIONS,
  DEFAULT_GIT_LOG_LIMIT,
  DEFAULT_WORKSPACE_ROOT_ENTRIES,
  EDITOR_COLOR_KEYS,
  EDITOR_REQUEST_TIMEOUT_MS,
  EDITOR_REQUEST_WINDOW_MS,
  type ExtensionEditorRequestKind,
  extensionRequestIdState,
  LANGUAGE_ID_PATTERN,
  MAX_BREAKPOINT_LINE,
  MAX_BREAKPOINTS,
  MAX_DEBUG_ADAPTER_ID_CHARS,
  MAX_DEBUG_FRAMES_RETURNED,
  MAX_DISPLAY_SURFACE_ID_CHARS,
  MAX_DISPLAY_SURFACES_RETURNED,
  MAX_DISPLAY_TEXT_CHARS,
  MAX_EDITOR_POSITION,
  MAX_EDITOR_REQUESTS_PER_WINDOW,
  MAX_EDITOR_TAB_OPERATION_ID_CHARS,
  MAX_EDITOR_TAB_OPERATIONS_RETURNED,
  MAX_EDITOR_TAB_TEXT_CHARS,
  MAX_EDITOR_TEXT_CHARS,
  MAX_ENABLED_EXTENSIONS_RETURNED,
  MAX_EXTENSION_ID_CHARS,
  MAX_EXTENSION_TEXT_CHARS,
  MAX_GIT_ENTRIES_RETURNED,
  MAX_GIT_LOG_LIMIT,
  MAX_ICON_ASSOCIATIONS,
  MAX_ICON_GLYPH_CODE_POINTS,
  MAX_ICON_INFO_RETURNED,
  MAX_ICON_THEME_REGISTRATIONS_PER_EXTENSION,
  MAX_ICON_THEMES_PER_EXTENSION,
  MAX_ICON_THEMES_PER_REGISTRATION,
  MAX_ICONS_PER_THEME,
  MAX_KEYBINDING_SNIPPET_RETURNED,
  MAX_LANGUAGE_DETECTIONS,
  MAX_LANGUAGE_ID_CHARS,
  MAX_LANGUAGE_PATH_CHARS,
  MAX_LANGUAGES_RETURNED,
  MAX_NOTIFICATION_CHARS,
  MAX_PATH_CHARS,
  MAX_PENDING_EDITOR_REQUESTS_PER_EXTENSION,
  MAX_PROBLEM_CODE_CHARS,
  MAX_PROBLEM_MESSAGE_CHARS,
  MAX_PROBLEM_SOURCE_CHARS,
  MAX_PROBLEMS_RETURNED,
  MAX_PROVIDED_DEBUG_CONFIGURATIONS_PER_PROVIDER,
  MAX_PROVIDED_DETAIL_CHARS,
  MAX_PROVIDED_LABEL_CHARS,
  MAX_PROVIDED_TASK_ARG_CHARS,
  MAX_PROVIDED_TASK_ARGS,
  MAX_PROVIDED_TASKS_PER_PROVIDER,
  MAX_PROVIDED_WORK_REQUESTS_PER_WINDOW,
  MAX_QUICK_PICK_DESCRIPTION_CHARS,
  MAX_QUICK_PICK_DETAIL_CHARS,
  MAX_QUICK_PICK_ITEMS,
  MAX_QUICK_PICK_LABEL_CHARS,
  MAX_QUICK_PICK_VALUE_CHARS,
  MAX_RUN_CONFIGURATION_RETURNED,
  MAX_RUNNING_WORKBENCH_TASKS_PER_EXTENSION,
  MAX_SEARCH_LINE_CHARS,
  MAX_SEARCH_QUERY_CHARS,
  MAX_SEARCHES_PER_WINDOW,
  MAX_SETTING_DEFINITION_TEXT_CHARS,
  MAX_SETTING_DEFINITIONS_RETURNED,
  MAX_SETTING_KEY_CHARS,
  MAX_SNIPPET_DESCRIPTION_CHARS,
  MAX_SNIPPET_DETAIL_CHARS,
  MAX_SNIPPET_LABEL_CHARS,
  MAX_SNIPPET_LANGUAGE_COUNTS,
  MAX_SNIPPET_PREFIX_CHARS,
  MAX_SNIPPET_REGISTRATIONS_PER_EXTENSION,
  MAX_SNIPPETS_PER_EXTENSION,
  MAX_SNIPPETS_PER_REGISTRATION,
  MAX_TABS_RETURNED,
  MAX_TERMINAL_NAME_CHARS,
  MAX_TERMINALS_RETURNED,
  MAX_THEME_INFO_ID_CHARS,
  MAX_THEME_INFO_RETURNED,
  MAX_THEME_LABEL_CHARS,
  MAX_THEME_REGISTRATIONS_PER_EXTENSION,
  MAX_THEMES_PER_EXTENSION,
  MAX_THEMES_PER_REGISTRATION,
  MAX_TOKEN_COLORS_PER_THEME,
  MAX_WORKBENCH_OPERATIONS_PER_WINDOW,
  MAX_WORKBENCH_TASK_LABEL_CHARS,
  MAX_WORKBENCH_TASK_OUTPUT_CHARS,
  MAX_WORKSPACE_EXTENSION_CHARS,
  MAX_WORKSPACE_EXTENSIONS,
  MAX_WORKSPACE_NAME_CHARS,
  MAX_WORKSPACE_ROOT_ENTRIES,
  MAX_WORKSPACE_TOP_DIRECTORIES,
  notifyColorThemesChange,
  notifyDebugConfigurationProvidersChange,
  notifyDiagnosticsChange,
  notifyIconThemesChange,
  notifyKeybindingsChange,
  notifyLanguageProvidersChange,
  notifyOutputChange,
  notifySnippetsChange,
  notifyTaskProvidersChange,
  notifyTreeViewChange,
  notifyWebviewChange,
  NPM_SCRIPT_PATTERN,
  PROVIDED_WORK_TIMEOUT_MS,
  PROVIDED_WORK_WINDOW_MS,
  rejectAppearanceFields,
  requireCapability,
  running,
  type RunningExtension,
  sanitizeStatusBarText,
  SEARCH_WINDOW_MS,
  settleNotification,
  TASK_PROGRAM_EXTENSIONS,
  THEME_COLOR_KEYS,
  WORKBENCH_OPERATION_WINDOW_MS,
} from "./part-02.ts";

/** 💡 アイコンテーマ内のアイコン配列を検証する。 */
export function asFileIcons(value: unknown): ExtensionFileIcon[] {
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
export function asIconThemes(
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
export function rejectExecutionFields(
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
export function asProvidedLabel(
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
export function asProvidedDetail(value: unknown, label: string): string {
  if (value === undefined) return "";
  if (typeof value !== "string") {
    throw new Error(`${label}の detail が不正です。`);
  }
  return sanitizeStatusBarText(value, MAX_PROVIDED_DETAIL_CHARS);
}

/** 💡 プログラムへ渡す引数を検証する。件数と文字数に上限を設ける。 */
export function asProvidedTaskArgs(value: unknown): string[] {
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
export async function asProvidedTasks(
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
export async function asProvidedDebugConfigurations(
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
export async function requestProvidedWork(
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
export function asQuickPickItems(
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
export function settleQuickPick(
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
export function settleInputBox(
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
export function modalBusy(ownerId: number): boolean {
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
export function requireOwnedProgress(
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
export function notifyProgress(ownerId: number): void {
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
export function notifyStatusBarChange(entry: RunningExtension): void {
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
export function asExtensionEventType(value: unknown): ExtensionEventType {
  if (typeof value !== "string" || !isKnownExtensionEventType(value)) {
    throw new Error(`購読できないイベントです: ${String(value)}`);
  }
  return value;
}

/** 💡 ブレークポイント配列を本体と同じ上限で検証する。 */
export function asBreakpoints(value: unknown): ExtensionBreakpoint[] {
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
export function cleanupEntryResources(entry: RunningExtension): void {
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

export function requireWorkspaceRoot(entry: RunningExtension): string {
  if (entry.workspaceRoot === null) {
    throw new Error("ワークスペースが開かれていません。");
  }
  return entry.workspaceRoot;
}

/** 💡 エディタ範囲を検証する。行・列は1始まりで開始が終了以下。 */
export function asEditorRange(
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
export function asEditorSelection(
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
export function isWorkspaceRelativePath(value: unknown): value is string {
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
export function asTabRelativePath(value: unknown, label: string): string {
  if (!isWorkspaceRelativePath(value)) {
    throw new Error(
      `タブ操作の ${label} はワークスペース内の相対パスで指定してください。`,
    );
  }
  return value;
}

/** 💡 所有ウィンドウから返ったタブ情報を検証する。不正なら null。 */
export function asTabInfo(value: unknown): ExtensionTabInfo | null {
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
export function asTabsResult(value: unknown): ExtensionTabsResult {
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
export function asActiveEditor(value: unknown): ExtensionActiveEditor | null {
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
export function requestEditorOperation(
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
  const requestId = extensionRequestIdState.nextEditorRequestId;
  extensionRequestIdState.nextEditorRequestId += 1;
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
export async function readAppSettings(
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
export function requireWorkbenchOperation(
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
export async function assertCurrentWorkspace(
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
export async function listWorkbenchTerminals(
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
export function asWorkbenchTaskLabel(value: unknown): string {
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
export function asWorkbenchTaskResult(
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
export async function listWorkbenchTasks(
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
export async function runWorkbenchTask(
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
export async function stopWorkbenchTask(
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
export async function getWorkbenchDebugSession(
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
export async function getWorkbenchGitStatus(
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
export async function getWorkbenchGitLog(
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
export function isWordCharacter(value: string | undefined): boolean {
  return value !== undefined && /[\p{L}\p{N}_]/u.test(value);
}

/**
 * 💡 ワークスペース検索を実行する。既存の検索経路（境界検証・除外
 * 💡 規則・件数上限）を通し、置換は提供しない。include / exclude は
 * 💡 既存の glob 規則、wholeWord は一致の前後が単語文字でないものだけ。
 */
export async function runWorkbenchSearch(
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
export async function runWorkbenchFindFiles(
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
export function asProblemSeverity(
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
export async function collectProblems(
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
export async function getWorkbenchProblems(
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
export async function getWorkbenchProblemCounts(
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
export function asWorkspaceEntry(raw: {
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
export async function getWorkbenchWorkspaceInfo(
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
export async function getWorkbenchWorkspaceEntry(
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
export function requireWorkbenchInfoOperation(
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
export function asExtensionPublicInfo(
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
export function getSelfExtension(entry: RunningExtension): ExtensionPublicInfo {
  requireWorkbenchInfoOperation(entry, "workbench.extensions");
  return asExtensionPublicInfo(entry, entry);
}

/** 💡 本体の版と権限カタログを返す。未注入なら使えない。 */
export function getAppInfo(entry: RunningExtension): ExtensionAppInfo {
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
export function getEnabledExtensions(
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
export function getExtensionInfo(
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
export function languageListLimit(value: unknown, label: string): number {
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
export function asLanguageInfo(language: LanguageInfo): LanguageInfo {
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
export function getLanguages(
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
export function getLanguage(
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
export function isLanguageSupported(
  entry: RunningExtension,
  args: Record<string, unknown>,
): boolean {
  return getLanguage(entry, args) !== null;
}

/** 💡 ファイル種別の一覧を返す。参照のみ。 */
export function getFileTypes(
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
export function getFileType(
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
export function validatedLanguagePath(value: unknown): string {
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
export function detectExtensionLanguage(
  entry: RunningExtension,
  args: Record<string, unknown>,
): LanguageDetection {
  requireWorkbenchInfoOperation(entry, "workbench.languages");
  return detectLanguage(validatedLanguagePath(args.path));
}

/** 💡 複数のファイル名またはパスをまとめて判定する。 */
export function detectExtensionLanguages(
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
export function runConfigurationListLimit(value: unknown, label: string): number {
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
export function runConfigurationSource<T extends string>(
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
export function getTaskDefinitionTypes(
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
export async function collectTaskDefinitions(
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
export async function getTaskDefinitions(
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
export async function getTaskDefinition(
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
export async function getTaskDefinitionCounts(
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
export function getDebugConfigurationTypes(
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
export async function collectDebugAdapters(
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
export async function getDebugAdapters(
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
export async function getDebugAdapter(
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
export function collectDebugConfigurations(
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
export async function getDebugConfigurations(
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
export async function getDebugConfigurationCounts(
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
export function keybindingSnippetListLimit(value: unknown, label: string): number {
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
export function displayKeybindingKey(key: string): string {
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
export function collectKeybindings(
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
export function getKeybindings(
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
export function getKeybinding(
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
export function getKeybindingFormat(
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
export function getKeybindingCounts(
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
export function collectSnippets(entry: RunningExtension): ExtensionSnippetInfo[] {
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
export function getSnippets(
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
export function getSnippetFormat(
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
export function getSnippetCounts(entry: RunningExtension): ExtensionSnippetCounts {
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
export function themeInfoListLimit(value: unknown, label: string): number {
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
export function asThemeInfoId(value: unknown, label: string): string {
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
export function themeLocalId(id: string): string {
  return id.split(":").pop() ?? id;
}

export type CollectedColorTheme = {
  info: ExtensionColorThemeInfo;
  colors: Record<string, string>;
  editorColors: Record<string, string>;
  tokenColors: ExtensionTokenColor[];
};

/**
 * 💡 カラーテーマの公開情報を集める。組み込み分は共有カタログ、
 * 💡 拡張分は所有ウィンドウで登録済みの分だけ。
 */
export function collectColorThemes(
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
export function getColorThemes(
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
export function getColorTheme(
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
export function getColorThemeFormat(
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
export function getColorThemeCounts(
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
export async function readSelectedThemeId(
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
export async function getCurrentColorTheme(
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

export type CollectedIconTheme = {
  info: ExtensionIconThemeInfo;
  icons: ExtensionFileIcon[];
};

/**
 * 💡 ファイルアイコンテーマの公開情報を集める。組み込み分は共有
 * 💡 カタログ、拡張分は所有ウィンドウで登録済みの分だけ。
 */
export function collectIconThemes(entry: RunningExtension): CollectedIconTheme[] {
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
export function getIconThemes(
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
export function getIconTheme(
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
export function getIconThemeFormat(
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
export function getIconThemeCounts(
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
export async function getCurrentIconTheme(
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
export function asSettingDefinitionInfo(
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
export function settingDefinitionListLimit(value: unknown): number {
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
export function settingDefinitionFilter<T extends string>(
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
export function getSettingDefinitions(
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
export function getSettingDefinition(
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
export function getSettingDefinitionFormat(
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
export function getSettingDefinitionCounts(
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
export function displayCurrentCount(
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
export function asDisplaySurfaceInfo(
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
export function displaySurfaceListLimit(value: unknown): number {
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
export function getDisplaySurfaces(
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
export function getDisplaySurface(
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
export function getDisplayFormat(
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
export function getDisplayCounts(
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
export function asEditorTabOperationInfo(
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
export function editorTabOperationListLimit(value: unknown): number {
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
export function getEditorTabOperations(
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
