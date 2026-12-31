// 🧩 Extension Host 管理の分割ファイル 9/9（invokeLanguageProviders 〜 stateOf）。
// 💡 extension-host-manager.ts から宣言順のまま切り出した内部モジュール。
// 💡 公開 API は extension-host-manager.ts が再輸出する。ここへの直接 import は内部用。

import path from "node:path";
import {
  type TaskRunResult,
  isTaskRunning,
  runTask,
  runTaskDefinition,
  stopTask,
} from "../../tasks/tasks-service.ts";
import {
  type ExtensionBreakpoint,
  type ExtensionDebugConfigurationProvider,
  type ExtensionLanguageProvider,
  type ExtensionLanguageProviderKind,
  type ExtensionLanguageRequest,
  type ExtensionLanguageResult,
  type ExtensionProvidedDebugConfiguration,
  type ExtensionProvidedTask,
  type ExtensionTaskProvider,
} from "./part-01.ts";
import {
  asCompletionItems,
  asDefinitionLocations,
  asHover,
  asWorkspaceRelativePath,
  type ExtensionHostState,
  extensionKey,
  LANGUAGE_ID_PATTERN,
  LANGUAGE_REQUEST_TIMEOUT_MS,
  LANGUAGE_REQUEST_WINDOW_MS,
  lastErrors,
  MAX_COMPLETION_ITEMS_TOTAL,
  MAX_DIAGNOSTIC_POSITION,
  MAX_LANGUAGE_LINE_CHARS,
  MAX_LANGUAGE_REQUESTS_PER_WINDOW,
  MAX_LANGUAGE_WORD_CHARS,
  MAX_PATH_CHARS,
  MAX_PROVIDED_DEBUG_CONFIGURATIONS_TOTAL,
  MAX_PROVIDED_TASKS_TOTAL,
  publicColorThemeRegistration,
  publicIconThemeRegistration,
  publicKeybindingRegistration,
  publicTreeView,
  pushLog,
  requireCapability,
  requireServices,
  running,
  type RunningExtension,
  sanitizeOutputText,
  sanitizeStatusBarText,
} from "./part-02.ts";
import {
  asBreakpoints,
  asProvidedDebugConfigurations,
  asProvidedTasks,
  requestProvidedWork,
  requireWorkspaceRoot,
} from "./part-03.ts";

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
