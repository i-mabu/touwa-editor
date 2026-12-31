// 🧩 Extension Host 管理の分割ファイル 8/9（handleApiCall 〜 resolveNotification）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import {
  fork,
} from "node:child_process";
import {
  stat,
} from "node:fs/promises";
import path from "node:path";
import {
  EXTENSION_API_VERSION,
} from "../../../shared/extension-api.ts";
import {
  assertExistingWorkspacePath,
} from "../../workspace/path-security.ts";
import {
  readWorkspaceFile,
  writeWorkspaceFile,
  listWorkspaceFiles,
  searchWorkspace,
} from "../../workspace/workspace-service.ts";
import {
  asExtensionStorageKey,
  type ExtensionStorage,
} from "../extension-storage.ts";
import {
  type ExtensionInfo,
} from "../extensions-service.ts";
import {
  WORKBENCH_COMMANDS,
  isWorkbenchCommandId,
} from "../../../shared/workbench-commands.ts";
import {
  settingDef,
} from "../../settings/settings-schema.ts";
import {
  EVENT_SUBSCRIPTION_LIMIT_LIMITS,
} from "../../../shared/event-subscription-limit-info.ts";
import {
  ACTIVATION_LIMITS,
} from "../../../shared/activation-info.ts";
import {
  ISOLATION_LIMITS,
} from "../../../shared/isolation-info.ts";
import {
  type ExtensionColorThemeRegistration,
  type ExtensionColorThemesChange,
  type ExtensionDebugConfigurationProvider,
  type ExtensionDebugConfigurationProvidersChange,
  type ExtensionDiagnosticCollection,
  type ExtensionDiagnosticsChange,
  type ExtensionEvent,
  type ExtensionFileWatcherKind,
  type ExtensionHostServices,
  type ExtensionIconThemeRegistration,
  type ExtensionIconThemesChange,
  type ExtensionInputBoxRequest,
  type ExtensionKeybindingsChange,
  type ExtensionLanguageProvider,
  type ExtensionLanguageProvidersChange,
  type ExtensionOutputChange,
  type ExtensionOutputChannel,
  type ExtensionProgressItem,
  type ExtensionQuickPickRequest,
  type ExtensionSnippetRegistration,
  type ExtensionSnippetsChange,
  type ExtensionStatusBarChange,
  type ExtensionStatusBarItem,
  type ExtensionTabOperationResult,
  type ExtensionTaskProvider,
  type ExtensionTaskProvidersChange,
  type ExtensionTerminalInfo,
  type ExtensionTreeViewChange,
  type ExtensionWebviewChange,
  type ExtensionWebviewMessage,
  type ExtensionWebviewPanel,
  type ExtensionWorkbenchCommandResult,
  type StoredExtensionKeybindingRegistration,
  type StoredExtensionTreeView,
} from "./part-01.ts";
import {
  ACTIVATION_TIMEOUT_MS,
  asColorThemes,
  asDebugConfigurationType,
  asDeclaredCommand,
  asDiagnosticRelativePath,
  asDiagnostics,
  asGlobMatcher,
  asKeybindings,
  asLanguageIds,
  asLanguageProviderKind,
  asMaxResults,
  asNotificationActions,
  asSnippets,
  asStatusBarCommand,
  asTaskType,
  asTreeItems,
  asTriggerCharacters,
  asWebviewDocument,
  asWebviewMessage,
  checkWebviewMessageRate,
  type ExtensionEditorEditResult,
  type ExtensionEditorRequest,
  type ExtensionHostState,
  extensionKey,
  type ExtensionNotification,
  extensionRequestIdState,
  extensionStartBlocker,
  findTreeItem,
  hostScriptPath,
  INPUT_BOX_TIMEOUT_MS,
  INVOKE_TIMEOUT_MS,
  lastErrors,
  MAX_DEBUG_CONFIGURATION_PROVIDERS_PER_EXTENSION,
  MAX_DIAGNOSTIC_COLLECTIONS_PER_EXTENSION,
  MAX_DIAGNOSTIC_NAME_CHARS,
  MAX_DIAGNOSTICS_PER_COLLECTION,
  MAX_EDITOR_POSITION,
  MAX_EDITOR_TEXT_CHARS,
  MAX_EVENT_SUBSCRIPTIONS_PER_TYPE,
  MAX_FILE_WATCHERS_PER_EXTENSION,
  MAX_ICON_THEME_REGISTRATIONS_PER_EXTENSION,
  MAX_ICON_THEMES_PER_EXTENSION,
  MAX_INPUT_BOX_PLACEHOLDER_CHARS,
  MAX_INPUT_BOX_PROMPT_CHARS,
  MAX_INPUT_BOX_RESULT_CHARS,
  MAX_INPUT_BOX_VALUE_CHARS,
  MAX_KEYBINDING_REGISTRATIONS_PER_EXTENSION,
  MAX_KEYBINDINGS_PER_EXTENSION,
  MAX_LANGUAGE_PROVIDERS_PER_EXTENSION,
  MAX_NOTIFICATION_CHARS,
  MAX_OUTPUT_APPEND_CHARS,
  MAX_OUTPUT_CHANNELS_PER_EXTENSION,
  MAX_OUTPUT_NAME_CHARS,
  MAX_PATH_CHARS,
  MAX_PENDING_NOTIFICATIONS_PER_EXTENSION,
  MAX_PROGRESS_ITEMS_PER_EXTENSION,
  MAX_PROGRESS_MESSAGE_CHARS,
  MAX_PROGRESS_TITLE_CHARS,
  MAX_QUICK_PICK_PLACEHOLDER_CHARS,
  MAX_SEARCH_LINE_CHARS,
  MAX_SEARCH_QUERY_CHARS,
  MAX_SEARCHES_PER_WINDOW,
  MAX_SETTING_KEY_CHARS,
  MAX_SNIPPET_REGISTRATIONS_PER_EXTENSION,
  MAX_SNIPPETS_PER_EXTENSION,
  MAX_STATUS_BAR_ITEMS_PER_EXTENSION,
  MAX_STATUS_BAR_TEXT_CHARS,
  MAX_STATUS_BAR_TOOLTIP_CHARS,
  MAX_TASK_PROVIDERS_PER_EXTENSION,
  MAX_TERMINAL_NAME_CHARS,
  MAX_TERMINAL_TEXT_CHARS,
  MAX_TERMINALS_PER_EXTENSION,
  MAX_THEME_REGISTRATIONS_PER_EXTENSION,
  MAX_THEMES_PER_EXTENSION,
  MAX_TREE_TITLE_CHARS,
  MAX_TREE_VIEWS_PER_EXTENSION,
  MAX_WATCHER_EVENTS_PER_WINDOW,
  MAX_WEBVIEW_PANELS_PER_EXTENSION,
  MAX_WEBVIEW_TITLE_CHARS,
  MAX_WORKBENCH_COMMAND_ID_CHARS,
  MAX_WRITE_CHARS,
  NOTIFICATION_TIMEOUT_MS,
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
  publicColorThemeRegistration,
  publicIconThemeRegistration,
  publicKeybindingRegistration,
  publicTreeView,
  pushLog,
  QUICK_PICK_TIMEOUT_MS,
  requireCapability,
  requireOwnedColorThemeRegistration,
  requireOwnedDebugConfigurationProvider,
  requireOwnedDiagnosticCollection,
  requireOwnedFileWatcher,
  requireOwnedIconThemeRegistration,
  requireOwnedKeybindingRegistration,
  requireOwnedLanguageProvider,
  requireOwnedOutputChannel,
  requireOwnedSnippetRegistration,
  requireOwnedStatusBarItem,
  requireOwnedTaskProvider,
  requireOwnedTerminal,
  requireOwnedTreeView,
  requireOwnedWebviewPanel,
  requireServices,
  requireStorage,
  resolveExtensionEntry,
  running,
  type RunningExtension,
  sanitizeOutputText,
  sanitizeStatusBarText,
  SEARCH_WINDOW_MS,
  settleNotification,
  type StoredExtensionFileWatcher,
  trimOutputText,
  WATCHER_EVENT_WINDOW_MS,
} from "./part-02.ts";
import {
  asActiveEditor,
  asBreakpoints,
  asEditorRange,
  asEditorSelection,
  asExtensionEventType,
  asIconThemes,
  asQuickPickItems,
  asTabInfo,
  asTabRelativePath,
  asTabsResult,
  cleanupEntryResources,
  detectExtensionLanguage,
  detectExtensionLanguages,
  getAppInfo,
  getColorTheme,
  getColorThemeCounts,
  getColorThemeFormat,
  getColorThemes,
  getCurrentColorTheme,
  getCurrentIconTheme,
  getDebugAdapter,
  getDebugAdapters,
  getDebugConfigurationCounts,
  getDebugConfigurations,
  getDebugConfigurationTypes,
  getDisplayCounts,
  getDisplayFormat,
  getDisplaySurface,
  getDisplaySurfaces,
  getEditorTabOperations,
  getEnabledExtensions,
  getExtensionInfo,
  getFileType,
  getFileTypes,
  getIconTheme,
  getIconThemeCounts,
  getIconThemeFormat,
  getIconThemes,
  getKeybinding,
  getKeybindingCounts,
  getKeybindingFormat,
  getKeybindings,
  getLanguage,
  getLanguages,
  getSelfExtension,
  getSettingDefinition,
  getSettingDefinitionCounts,
  getSettingDefinitionFormat,
  getSettingDefinitions,
  getSnippetCounts,
  getSnippetFormat,
  getSnippets,
  getTaskDefinition,
  getTaskDefinitionCounts,
  getTaskDefinitions,
  getTaskDefinitionTypes,
  getWorkbenchDebugSession,
  getWorkbenchGitLog,
  getWorkbenchGitStatus,
  getWorkbenchProblemCounts,
  getWorkbenchProblems,
  getWorkbenchWorkspaceEntry,
  getWorkbenchWorkspaceInfo,
  isLanguageSupported,
  listWorkbenchTasks,
  listWorkbenchTerminals,
  modalBusy,
  notifyProgress,
  notifyStatusBarChange,
  readAppSettings,
  requestEditorOperation,
  requireOwnedProgress,
  requireWorkspaceRoot,
  runWorkbenchFindFiles,
  runWorkbenchSearch,
  runWorkbenchTask,
  settleInputBox,
  settleQuickPick,
  stopWorkbenchTask,
} from "./part-03.ts";
import {
  getActivationCounts,
  getActivationFormat,
  getActivationRule,
  getActivationRules,
  getActivationSelf,
  getCompatibilityCounts,
  getCompatibilityFormat,
  getCompatibilityRule,
  getCompatibilityRules,
  getCompatibilitySelf,
  getDebugExecutionCounts,
  getDebugExecutionFormat,
  getDebugExecutionRule,
  getDebugExecutionRules,
  getDebugExecutionSelf,
  getDiagnosticCounts,
  getDiagnosticFormat,
  getDiagnosticRule,
  getDiagnosticRules,
  getDiagnosticSelf,
  getEditorTabCounts,
  getEditorTabFormat,
  getEditorTabOperation,
  getFileOperationCounts,
  getFileOperationFormat,
  getFileOperationRule,
  getFileOperationRules,
  getFileOperationSelf,
  getInputBoxCounts,
  getInputBoxFormat,
  getInputBoxRule,
  getInputBoxRules,
  getInputBoxSelf,
  getIsolationCounts,
  getIsolationFormat,
  getIsolationRule,
  getIsolationRules,
  getIsolationSelf,
  getLanguageFeatureCounts,
  getLanguageFeatureFormat,
  getLanguageFeatureRule,
  getLanguageFeatureRules,
  getLanguageFeatureSelf,
  getManifestCounts,
  getManifestDeclaration,
  getManifestDeclarations,
  getManifestFormat,
  getNotificationCounts,
  getNotificationFormat,
  getNotificationRule,
  getNotificationRules,
  getNotificationSelf,
  getOutputCounts,
  getOutputFormat,
  getOutputRule,
  getOutputRules,
  getOutputSelf,
  getPermission,
  getPermissionCounts,
  getPermissionFormat,
  getPermissions,
  getProgressCounts,
  getProgressFormat,
  getProgressRule,
  getProgressRules,
  getProgressSelf,
  getQuickPickCounts,
  getQuickPickFormat,
  getQuickPickRule,
  getQuickPickRules,
  getQuickPickSelf,
  getResponseCounts,
  getResponseFormat,
  getResponseRule,
  getResponseRules,
  getResponseSelf,
  getSearchCounts,
  getSearchFormat,
  getSearchRule,
  getSearchRules,
  getSearchSelf,
  getStartupCounts,
  getStartupFormat,
  getStartupRule,
  getStartupRules,
  getStartupSelf,
  getStatusBarCounts,
  getStatusBarFormat,
  getStatusBarRule,
  getStatusBarRules,
  getStatusBarSelf,
  getStorageCounts,
  getStorageFormat,
  getStorageRule,
  getStorageRules,
  getStorageSelf,
  getTaskExecutionCounts,
  getTaskExecutionFormat,
  getTaskExecutionRule,
  getTaskExecutionRules,
  getTaskExecutionSelf,
  getTerminalCounts,
  getTerminalFormat,
  getTerminalRule,
  getTerminalRules,
  getTerminalSelf,
  getTreeViewCounts,
  getTreeViewFormat,
  getTreeViewRule,
  getTreeViewRules,
  getTreeViewSelf,
  getWebviewCounts,
  getWebviewFormat,
  getWebviewRule,
  getWebviewRules,
  getWorkbenchCounts,
  getWorkbenchFormat,
  getWorkbenchOperation,
  getWorkbenchOperations,
} from "./part-04.ts";
import {
  getCommandCounts,
  getCommandFormat,
  getCommandLimitCounts,
  getCommandLimitFormat,
  getCommandLimitRule,
  getCommandLimitRules,
  getCommandLimitSelf,
  getCommandRule,
  getCommandRules,
  getCommandSelf,
  getConfigurationSecretsCounts,
  getConfigurationSecretsFormat,
  getConfigurationSecretsRule,
  getConfigurationSecretsRules,
  getConfigurationSecretsSelf,
  getDisplayLimitCounts,
  getDisplayLimitFormat,
  getDisplayLimitRule,
  getDisplayLimitRules,
  getDisplayLimitSelf,
  getEditorOperationCounts,
  getEditorOperationFormat,
  getEditorOperationLimitCounts,
  getEditorOperationLimitFormat,
  getEditorOperationLimitRule,
  getEditorOperationLimitRules,
  getEditorOperationLimitSelf,
  getEditorOperationRule,
  getEditorOperationRules,
  getEditorOperationSelf,
  getExtensionLimitCounts,
  getExtensionLimitFormat,
  getExtensionLimitRule,
  getExtensionLimitRules,
  getKeybindingSnippetCounts,
  getKeybindingSnippetFormat,
  getKeybindingSnippetLimitCounts,
  getKeybindingSnippetLimitFormat,
  getKeybindingSnippetLimitRule,
  getKeybindingSnippetLimitRules,
  getKeybindingSnippetLimitSelf,
  getKeybindingSnippetRule,
  getKeybindingSnippetRules,
  getKeybindingSnippetSelf,
  getLanguageLimitCounts,
  getLanguageLimitFormat,
  getLanguageLimitRule,
  getLanguageLimitRules,
  getLanguageLimitSelf,
  getSearchReplaceLimitCounts,
  getSearchReplaceLimitFormat,
  getSearchReplaceLimitRule,
  getSearchReplaceLimitRules,
  getSearchReplaceLimitSelf,
  getSettingLimitCounts,
  getSettingLimitFormat,
  getSettingLimitRule,
  getSettingLimitRules,
  getSettingLimitSelf,
  getTabWorkspaceCounts,
  getTabWorkspaceFormat,
  getTabWorkspaceLimitCounts,
  getTabWorkspaceLimitFormat,
  getTabWorkspaceLimitRule,
  getTabWorkspaceLimitRules,
  getTabWorkspaceLimitSelf,
  getTabWorkspaceRule,
  getTabWorkspaceRules,
  getTabWorkspaceSelf,
  getThemeIconCounts,
  getThemeIconFormat,
  getThemeIconLimitCounts,
  getThemeIconLimitFormat,
  getThemeIconLimitRule,
  getThemeIconLimitRules,
  getThemeIconLimitSelf,
  getThemeIconRule,
  getThemeIconRules,
  getThemeIconSelf,
  getWebviewSelf,
  getWorkbenchOperationCounts,
  getWorkbenchOperationFormat,
  getWorkbenchOperationLimitCounts,
  getWorkbenchOperationLimitFormat,
  getWorkbenchOperationLimitRule,
  getWorkbenchOperationLimitRules,
  getWorkbenchOperationLimitSelf,
  getWorkbenchOperationRule,
  getWorkbenchOperationRules,
  getWorkbenchOperationSelf,
} from "./part-05.ts";
import {
  getActivationLimitCounts,
  getActivationLimitFormat,
  getActivationLimitRule,
  getActivationLimitRules,
  getActivationLimitSelf,
  getCompatibilityLimitCounts,
  getCompatibilityLimitFormat,
  getCompatibilityLimitRule,
  getCompatibilityLimitRules,
  getCompatibilityLimitSelf,
  getDebugAdapterDetectionLimitCounts,
  getDebugAdapterDetectionLimitFormat,
  getDebugAdapterDetectionLimitRule,
  getDebugAdapterDetectionLimitRules,
  getDebugAdapterDetectionLimitSelf,
  getEditorTabLimitCounts,
  getEditorTabLimitFormat,
  getEditorTabLimitRule,
  getEditorTabLimitRules,
  getEditorTabLimitSelf,
  getEventSubscriptionLimitCounts,
  getEventSubscriptionLimitFormat,
  getEventSubscriptionLimitRule,
  getEventSubscriptionLimitRules,
  getEventSubscriptionLimitSelf,
  getExtensionLimitSelf,
  getFileWatcherLimitCounts,
  getFileWatcherLimitFormat,
  getFileWatcherLimitRule,
  getFileWatcherLimitRules,
  getFileWatcherLimitSelf,
  getGitLimitCounts,
  getGitLimitFormat,
  getGitLimitRule,
  getGitLimitRules,
  getGitLimitSelf,
  getGitOperationLimitCounts,
  getGitOperationLimitFormat,
  getGitOperationLimitRule,
  getGitOperationLimitRules,
  getGitOperationLimitSelf,
  getIpcRequestLimitCounts,
  getIpcRequestLimitFormat,
  getIpcRequestLimitRule,
  getIpcRequestLimitRules,
  getIpcRequestLimitSelf,
  getIsolationLimitCounts,
  getIsolationLimitFormat,
  getIsolationLimitRule,
  getIsolationLimitRules,
  getIsolationLimitSelf,
  getLanguageServerLimitCounts,
  getLanguageServerLimitFormat,
  getLanguageServerLimitRule,
  getLanguageServerLimitRules,
  getLanguageServerLimitSelf,
  getManifestLimitCounts,
  getManifestLimitFormat,
  getManifestLimitRule,
  getManifestLimitRules,
  getManifestLimitSelf,
  getPermissionLimitCounts,
  getPermissionLimitFormat,
  getPermissionLimitRule,
  getPermissionLimitRules,
  getPermissionLimitSelf,
  getProcessExecutionLimitCounts,
  getProcessExecutionLimitFormat,
  getProcessExecutionLimitRule,
  getProcessExecutionLimitRules,
  getProcessExecutionLimitSelf,
  getResponseLimitCounts,
  getResponseLimitFormat,
  getResponseLimitRule,
  getResponseLimitRules,
  getResponseLimitSelf,
  getRunConfigurationLimitCounts,
  getRunConfigurationLimitFormat,
  getRunConfigurationLimitRule,
  getRunConfigurationLimitRules,
  getRunConfigurationLimitSelf,
  getStartupLimitCounts,
  getStartupLimitFormat,
  getStartupLimitRule,
  getStartupLimitRules,
  getStartupLimitSelf,
  getTypecheckExecutionLimitCounts,
  getTypecheckExecutionLimitFormat,
  getTypecheckExecutionLimitRule,
  getTypecheckExecutionLimitRules,
  getTypecheckExecutionLimitSelf,
  getWorkspaceLimitCounts,
  getWorkspaceLimitFormat,
  getWorkspaceLimitRule,
  getWorkspaceLimitRules,
  getWorkspaceLimitSelf,
} from "./part-06.ts";
import {
  getConfigurationSecretsLimitCounts,
  getConfigurationSecretsLimitFormat,
  getConfigurationSecretsLimitRule,
  getConfigurationSecretsLimitRules,
  getConfigurationSecretsLimitSelf,
  getDebugExecutionLimitCounts,
  getDebugExecutionLimitFormat,
  getDebugExecutionLimitRule,
  getDebugExecutionLimitRules,
  getDebugExecutionLimitSelf,
  getDiagnosticLimitCounts,
  getDiagnosticLimitFormat,
  getDiagnosticLimitRule,
  getDiagnosticLimitRules,
  getDiagnosticLimitSelf,
  getFileOperationLimitCounts,
  getFileOperationLimitFormat,
  getFileOperationLimitRule,
  getFileOperationLimitRules,
  getFileOperationLimitSelf,
  getInputBoxLimitCounts,
  getInputBoxLimitFormat,
  getInputBoxLimitRule,
  getInputBoxLimitRules,
  getInputBoxLimitSelf,
  getLanguageFeatureLimitCounts,
  getLanguageFeatureLimitFormat,
  getLanguageFeatureLimitRule,
  getLanguageFeatureLimitRules,
  getLanguageFeatureLimitSelf,
  getNotificationLimitCounts,
  getNotificationLimitFormat,
  getNotificationLimitRule,
  getNotificationLimitRules,
  getNotificationLimitSelf,
  getOutputLimitCounts,
  getOutputLimitFormat,
  getOutputLimitRule,
  getOutputLimitRules,
  getOutputLimitSelf,
  getProgressLimitCounts,
  getProgressLimitFormat,
  getProgressLimitRule,
  getProgressLimitRules,
  getProgressLimitSelf,
  getQuickPickLimitCounts,
  getQuickPickLimitFormat,
  getQuickPickLimitRule,
  getQuickPickLimitRules,
  getQuickPickLimitSelf,
  getSearchLimitCounts,
  getSearchLimitFormat,
  getSearchLimitRule,
  getSearchLimitRules,
  getSearchLimitSelf,
  getStatusBarLimitCounts,
  getStatusBarLimitFormat,
  getStatusBarLimitRule,
  getStatusBarLimitRules,
  getStatusBarLimitSelf,
  getStorageLimitCounts,
  getStorageLimitFormat,
  getStorageLimitRule,
  getStorageLimitRules,
  getStorageLimitSelf,
  getTaskExecutionLimitCounts,
  getTaskExecutionLimitFormat,
  getTaskExecutionLimitRule,
  getTaskExecutionLimitRules,
  getTaskExecutionLimitSelf,
  getTerminalLimitCounts,
  getTerminalLimitFormat,
  getTerminalLimitRule,
  getTerminalLimitRules,
  getTerminalLimitSelf,
  getTreeViewLimitCounts,
  getTreeViewLimitFormat,
  getTreeViewLimitRule,
  getTreeViewLimitRules,
  getTreeViewLimitSelf,
  getWebviewLimitCounts,
  getWebviewLimitFormat,
  getWebviewLimitRule,
  getWebviewLimitRules,
  getWebviewLimitSelf,
} from "./part-07.ts";
import {
  stateOf,
} from "./part-09.ts";

export async function handleApiCall(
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
      const id = extensionRequestIdState.nextNotificationId;
      extensionRequestIdState.nextNotificationId += 1;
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
      const requestId = extensionRequestIdState.nextQuickPickRequestId;
      extensionRequestIdState.nextQuickPickRequestId += 1;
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
      const requestId = extensionRequestIdState.nextInputBoxRequestId;
      extensionRequestIdState.nextInputBoxRequestId += 1;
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
      const id = extensionRequestIdState.nextProgressId;
      extensionRequestIdState.nextProgressId += 1;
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

export type ChildMessage = {
  type?: string;
  requestId?: number;
  method?: string;
  argsJson?: string;
  ok?: boolean;
  resultJson?: string;
  error?: string | null;
};

/** 💡 イベントへ載せてよい相対パスだけを通す。絶対パスは落とす。 */
export function asEventRelativePath(value: string | undefined): string | undefined {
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
export async function startExtensionNow(options: {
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
export const pendingStarts = new Map<string, Promise<ExtensionHostState>>();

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
