// 🧩 Extension Host プロセスの入口。
//
// 💡 拡張ごとに1プロセスを fork し、その中で拡張コードを
// 💡 node:vm のコンテキストへ閉じ込めて実行する。拡張へ渡すのは
// 💡 ブートストラップがコンテキスト内で作った `touwa` API だけで、
// 💡 process / require（'touwa' 以外）/ Node.js API には触れない。
// 💡 API 呼び出しは JSON 文字列で親（Main）へ渡し、権限判定と
// 💡 ワークスペース境界の検証は Main 側で必ず行う。

import { readFileSync, statSync } from "node:fs";
import vm from "node:vm";

import { ISOLATION_LIMITS } from "../../shared/isolation-info.ts";

/** 💡 拡張の入口ファイルの上限。これを超える入口は実行しない。 */
const MAX_ENTRY_BYTES = ISOLATION_LIMITS.entryBytes;

type HostInit = {
  type: "init";
  extensionId: string;
  entryPath: string;
  apiVersion: string;
  capabilities: string[];
  declaredCommands: string[];
};

type HostMessage =
  | HostInit
  | { type: "invoke"; requestId: number; command: string; argsJson: string }
  | { type: "event"; eventType: string; payloadJson: string }
  | { type: "progressCancel"; progressId: number }
  | { type: "webviewMessage"; panelId: string; messageJson: string }
  | {
      type: "watcherEvent";
      watcherId: string;
      kind: string;
      relativePath: string;
    }
  | {
      type: "languageRequest";
      requestId: number;
      providerId: string;
      kind: string;
      requestJson: string;
    }
  | {
      type: "providedWorkRequest";
      requestId: number;
      providerId: string;
      kind: string;
    }
  | { type: "deactivate" }
  | {
      type: "apiResponse";
      requestId: number;
      ok: boolean;
      resultJson: string;
      error: string | null;
    };

// 💡 コンテキスト内で実行するブートストラップ。ここで作った関数や
// 💡 Promise だけを拡張へ見せることで、ホスト側のコンストラクタへ
// 💡 たどる経路（fn.constructor 等）を断つ。bridge はクロージャの
// 💡 中だけに保持し、拡張からは直接触れない。
const BOOTSTRAP_SOURCE = `
"use strict";
globalThis.__touwaBootstrap = (bridge, metaJson) => {
  const meta = JSON.parse(metaJson);
  const capabilities = new Set(meta.capabilities);
  const declaredCommands = new Set(meta.declaredCommands);
  const handlers = new Map();
  const eventHandlers = new Map();
  const pendingRegistrations = [];
  const progressTasks = new Map();
  const webviewHandlers = new Map();
  const watcherHandlers = new Map();
  const languageHandlers = new Map();
  const taskHandlers = new Map();
  const debugConfigurationHandlers = new Map();
  const timers = new Map();
  let nextTimerId = 1;

  const callApi = (method, args) =>
    new Promise((resolve, reject) => {
      bridge(method, JSON.stringify(args ?? null)).then(
        (resultJson) => {
          try {
            resolve(JSON.parse(resultJson));
          } catch {
            resolve(null);
          }
        },
        (error) => reject(new Error(String(error))),
      );
    });

  const requireCapability = (capability) => {
    if (!capabilities.has(capability)) {
      throw new Error(
        "権限 " + capability + " が宣言されていないため実行できません。",
      );
    }
  };

  const subscribeEvent = (eventType, handler) => {
    requireCapability("workspace.events");
    if (typeof handler !== "function") {
      throw new Error("イベントハンドラーは関数で指定してください。");
    }
    let set = eventHandlers.get(eventType);
    if (!set) {
      set = new Set();
      eventHandlers.set(eventType, set);
    }
    set.add(handler);
    pendingRegistrations.push(
      bridge("events.subscribe", JSON.stringify({ eventType })).catch(
        () => {},
      ),
    );
    return Object.freeze({
      dispose: () => {
        set.delete(handler);
        bridge("events.unsubscribe", JSON.stringify({ eventType })).catch(
          () => {},
        );
      },
    });
  };

  const checkStatusBarCommand = (command) => {
    if (command === undefined || command === null || command === "") {
      return null;
    }
    requireCapability("commands");
    if (typeof command !== "string" || !declaredCommands.has(command)) {
      throw new Error(
        "ステータスバー項目のコマンドは、マニフェストに宣言済みのコマンドだけを指定できます。",
      );
    }
    return command;
  };

  const createStatusBarItem = async (options) => {
    requireCapability("statusbar");
    const opts =
      options && typeof options === "object" ? options : {};
    const info = await callApi("statusbar.create", {
      text: opts.text === undefined ? "" : String(opts.text),
      tooltip: opts.tooltip === undefined ? "" : String(opts.tooltip),
      command: checkStatusBarCommand(opts.command),
    });
    let text = info.text;
    let tooltip = info.tooltip;
    let command = info.command ?? null;
    let disposed = false;
    const update = (patch) => {
      requireCapability("statusbar");
      if (disposed) {
        throw new Error("破棄済みのステータスバー項目は変更できません。");
      }
      return callApi("statusbar.update", { id: info.id, ...patch });
    };
    const item = {
      id: info.id,
      show: () => update({ visible: true }),
      hide: () => update({ visible: false }),
      dispose: async () => {
        requireCapability("statusbar");
        if (disposed) return false;
        disposed = true;
        return callApi("statusbar.dispose", { id: info.id });
      },
    };
    Object.defineProperties(item, {
      text: {
        enumerable: true,
        get: () => text,
        set: (value) => {
          text = String(value);
          update({ text }).catch(() => {});
        },
      },
      tooltip: {
        enumerable: true,
        get: () => tooltip,
        set: (value) => {
          tooltip = String(value);
          update({ tooltip }).catch(() => {});
        },
      },
      command: {
        enumerable: true,
        get: () => command,
        set: (value) => {
          command = checkStatusBarCommand(value);
          update({ command }).catch(() => {});
        },
      },
    });
    return Object.freeze(item);
  };

  const withProgress = async (options, task) => {
    requireCapability("progress");
    if (typeof task !== "function") {
      throw new Error("進捗表示のタスクは関数で指定してください。");
    }
    const opts =
      options && typeof options === "object" ? options : {};
    const info = await callApi("progress.start", {
      title: opts.title === undefined ? "" : String(opts.title),
      cancellable: opts.cancellable === true,
    });
    const state = { cancelled: false, listeners: new Set() };
    progressTasks.set(info.id, state);
    const progress = Object.freeze({
      report: (value) => {
        requireCapability("progress");
        const report =
          value && typeof value === "object" ? value : {};
        return callApi("progress.report", {
          id: info.id,
          message:
            report.message === undefined
              ? undefined
              : String(report.message),
          increment: report.increment,
        });
      },
    });
    const token = {};
    Object.defineProperties(token, {
      isCancellationRequested: {
        enumerable: true,
        get: () => state.cancelled,
      },
      onCancellationRequested: {
        enumerable: true,
        value: (listener) => {
          if (typeof listener !== "function") {
            throw new Error(
              "キャンセル通知の受け手は関数で指定してください。",
            );
          }
          if (state.cancelled) {
            Promise.resolve().then(() => listener());
          } else {
            state.listeners.add(listener);
          }
          return Object.freeze({
            dispose: () => {
              state.listeners.delete(listener);
            },
          });
        },
      },
    });
    try {
      return await task(progress, Object.freeze(token));
    } finally {
      progressTasks.delete(info.id);
      state.listeners.clear();
      await callApi("progress.end", { id: info.id }).catch(() => null);
    }
  };

  const checkNotificationActions = (actions) => {
    if (actions.length === 0) return [];
    requireCapability("commands");
    return actions.map((action) => {
      if (!action || typeof action !== "object") {
        throw new Error("通知のボタンには title と command が必要です。");
      }
      const title = String(action.title ?? "").trim();
      const command = action.command;
      if (
        title === "" ||
        typeof command !== "string" ||
        !declaredCommands.has(command)
      ) {
        throw new Error(
          "通知のボタンのコマンドは、マニフェストに宣言済みのコマンドだけを指定できます。",
        );
      }
      return { title, command };
    });
  };

  const showMessage = (severity, message, actions) => {
    requireCapability("notifications");
    return callApi("notify", {
      severity,
      message: String(message),
      actions: checkNotificationActions(actions),
    });
  };

  const createOutputChannel = async (nameOrOptions) => {
    requireCapability("output");
    const name =
      typeof nameOrOptions === "string"
        ? nameOrOptions
        : nameOrOptions &&
            typeof nameOrOptions === "object" &&
            nameOrOptions.name !== undefined
          ? String(nameOrOptions.name)
          : "";
    const info = await callApi("output.create", { name });
    let disposed = false;
    const requireAlive = () => {
      requireCapability("output");
      if (disposed) {
        throw new Error("破棄済みの出力チャンネルは使えません。");
      }
    };
    return Object.freeze({
      id: info.id,
      name: info.name,
      append: (text) => {
        requireAlive();
        return callApi("output.append", {
          id: info.id,
          text: String(text),
          newLine: false,
        });
      },
      appendLine: (text) => {
        requireAlive();
        return callApi("output.append", {
          id: info.id,
          text: String(text),
          newLine: true,
        });
      },
      clear: () => {
        requireAlive();
        return callApi("output.clear", { id: info.id });
      },
      show: () => {
        requireAlive();
        return callApi("output.show", { id: info.id });
      },
      hide: () => {
        requireAlive();
        return callApi("output.hide", { id: info.id });
      },
      dispose: async () => {
        requireCapability("output");
        if (disposed) return false;
        disposed = true;
        return callApi("output.dispose", { id: info.id });
      },
    });
  };


  const normalizeTreeItems = (items) => {
    if (!Array.isArray(items)) {
      throw new Error("ツリービューの項目は配列で指定してください。");
    }
    return items.map((item) => {
      if (!item || typeof item !== "object") {
        throw new Error("ツリービューの項目には label が必要です。");
      }
      const label = String(item.label ?? "").trim();
      if (label === "") {
        throw new Error("ツリービューの項目には label が必要です。");
      }
      let command = null;
      if (
        item.command !== undefined &&
        item.command !== null &&
        item.command !== ""
      ) {
        requireCapability("commands");
        if (
          typeof item.command !== "string" ||
          !declaredCommands.has(item.command)
        ) {
          throw new Error(
            "ツリービュー項目のコマンドは、マニフェストに宣言済みのコマンドだけを指定できます。",
          );
        }
        command = item.command;
      }
      const commandArgs =
        item.commandArgs === undefined ? [] : item.commandArgs;
      if (!Array.isArray(commandArgs)) {
        throw new Error(
          "ツリービュー項目の commandArgs は配列で指定してください。",
        );
      }
      return {
        label,
        description:
          item.description === undefined
            ? ""
            : String(item.description),
        tooltip:
          item.tooltip === undefined ? "" : String(item.tooltip),
        expanded: item.expanded === true,
        command,
        commandArgs,
        children:
          item.children === undefined
            ? []
            : normalizeTreeItems(item.children),
      };
    });
  };

  const createTreeView = async (options) => {
    requireCapability("treeview");
    const opts =
      options && typeof options === "object" ? options : {};
    const info = await callApi("treeview.create", {
      title: opts.title === undefined ? "" : String(opts.title),
      items: normalizeTreeItems(opts.items ?? []),
    });
    let title = info.title;
    let disposed = false;
    const requireAlive = () => {
      requireCapability("treeview");
      if (disposed) {
        throw new Error("破棄済みのツリービューは使えません。");
      }
    };
    const view = {
      id: info.id,
      update: (items) => {
        requireAlive();
        return callApi("treeview.update", {
          id: info.id,
          items: normalizeTreeItems(items),
        });
      },
      refresh: (items) => {
        requireAlive();
        return callApi("treeview.update", {
          id: info.id,
          items: normalizeTreeItems(items),
        });
      },
      show: () => {
        requireAlive();
        return callApi("treeview.show", { id: info.id });
      },
      hide: () => {
        requireAlive();
        return callApi("treeview.hide", { id: info.id });
      },
      dispose: async () => {
        requireCapability("treeview");
        if (disposed) return false;
        disposed = true;
        return callApi("treeview.dispose", { id: info.id });
      },
    };
    Object.defineProperties(view, {
      title: {
        enumerable: true,
        get: () => title,
        set: (value) => {
          requireAlive();
          title = String(value);
          callApi("treeview.update", { id: info.id, title }).catch(
            () => {},
          );
        },
      },
    });
    return Object.freeze(view);
  };

  const checkWebviewMessage = (message) => {
    let json;
    try {
      json = JSON.stringify(message ?? null);
    } catch {
      throw new Error(
        "Webview のメッセージは単純な JSON 値だけを指定できます。",
      );
    }
    if (json === undefined || json.length > 65536) {
      throw new Error("Webview のメッセージが大きすぎます。");
    }
    return JSON.parse(json);
  };

  const createWebviewPanel = async (options) => {
    requireCapability("webview");
    const opts =
      options && typeof options === "object" ? options : {};
    const info = await callApi("webview.create", {
      title: opts.title === undefined ? "" : String(opts.title),
      html: opts.html === undefined ? "" : String(opts.html),
    });
    let title = info.title;
    let html = opts.html === undefined ? "" : String(opts.html);
    let disposed = false;
    const listeners = new Set();
    const disposeListeners = new Set();
    webviewHandlers.set(info.id, listeners);
    const requireAlive = () => {
      requireCapability("webview");
      if (disposed) {
        throw new Error("破棄済みの Webview パネルは使えません。");
      }
    };
    const panel = {
      id: info.id,
      setHtml: (value) => {
        requireAlive();
        html = String(value);
        return callApi("webview.update", { id: info.id, html });
      },
      postMessage: (message) => {
        requireAlive();
        return callApi("webview.postMessage", {
          id: info.id,
          message: checkWebviewMessage(message),
        });
      },
      onDidReceiveMessage: (handler) => {
        requireAlive();
        if (typeof handler !== "function") {
          throw new Error(
            "Webview メッセージの受け手は関数で指定してください。",
          );
        }
        listeners.add(handler);
        return Object.freeze({
          dispose: () => {
            listeners.delete(handler);
          },
        });
      },
      onDidDispose: (handler) => {
        if (typeof handler !== "function") {
          throw new Error(
            "Webview 破棄通知の受け手は関数で指定してください。",
          );
        }
        if (disposed) {
          Promise.resolve().then(() => handler());
        } else {
          disposeListeners.add(handler);
        }
        return Object.freeze({
          dispose: () => {
            disposeListeners.delete(handler);
          },
        });
      },
      show: () => {
        requireAlive();
        return callApi("webview.show", { id: info.id });
      },
      hide: () => {
        requireAlive();
        return callApi("webview.hide", { id: info.id });
      },
      dispose: async () => {
        requireCapability("webview");
        if (disposed) return false;
        disposed = true;
        webviewHandlers.delete(info.id);
        listeners.clear();
        try {
          return await callApi("webview.dispose", { id: info.id });
        } finally {
          for (const listener of [...disposeListeners]) {
            try {
              listener();
            } catch {}
          }
          disposeListeners.clear();
        }
      },
    };
    Object.defineProperties(panel, {
      title: {
        enumerable: true,
        get: () => title,
        set: (value) => {
          requireAlive();
          title = String(value);
          callApi("webview.update", { id: info.id, title }).catch(
            () => {},
          );
        },
      },
      html: {
        enumerable: true,
        get: () => html,
        set: (value) => {
          panel.setHtml(value).catch(() => {});
        },
      },
    });
    return Object.freeze(panel);
  };

  const joinConfigKey = (section, key) => {
    const name = String(key ?? "");
    return section === "" ? name : section + "." + name;
  };

  const getConfiguration = (section) => {
    requireCapability("configuration");
    const prefix = section === undefined || section === null ? "" : String(section);
    return Object.freeze({
      get: async (key, defaultValue) => {
        requireCapability("configuration");
        const result = await callApi("configuration.get", {
          key: joinConfigKey(prefix, key),
        });
        return result && result.found ? result.value : defaultValue;
      },
      has: (key) => {
        requireCapability("configuration");
        return callApi("configuration.has", {
          key: joinConfigKey(prefix, key),
        });
      },
      keys: () => {
        requireCapability("configuration");
        return callApi("configuration.keys", { prefix });
      },
      update: (key, value) => {
        requireCapability("configuration");
        return callApi("configuration.update", {
          key: joinConfigKey(prefix, key),
          value: value === undefined ? null : value,
          remove: value === undefined,
        });
      },
      delete: (key) => {
        requireCapability("configuration");
        return callApi("configuration.update", {
          key: joinConfigKey(prefix, key),
          value: null,
          remove: true,
        });
      },
    });
  };

  const secrets = Object.freeze({
    get: (key) => {
      requireCapability("secrets");
      return callApi("secrets.get", { key: String(key ?? "") });
    },
    store: (key, value) => {
      requireCapability("secrets");
      if (typeof value !== "string") {
        throw new Error("秘密情報の値は文字列で指定してください。");
      }
      return callApi("secrets.store", { key: String(key ?? ""), value });
    },
    delete: (key) => {
      requireCapability("secrets");
      return callApi("secrets.delete", { key: String(key ?? "") });
    },
  });

  const createDiagnosticCollection = async (name) => {
    requireCapability("diagnostics");
    const info = await callApi("diagnostics.create", {
      name: name === undefined || name === null ? "" : String(name),
    });
    let disposed = false;
    const requireAlive = () => {
      requireCapability("diagnostics");
      if (disposed) {
        throw new Error("破棄済みの診断コレクションは使えません。");
      }
    };
    return Object.freeze({
      id: info.id,
      name: info.name,
      set: (relativePath, diagnostics) => {
        requireAlive();
        if (!Array.isArray(diagnostics)) {
          throw new Error("診断情報は配列で指定してください。");
        }
        return callApi("diagnostics.set", {
          id: info.id,
          relativePath: String(relativePath ?? ""),
          diagnostics: diagnostics.map((item) => {
            if (!item || typeof item !== "object") {
              throw new Error("診断情報には message が必要です。");
            }
            return {
              line: item.line,
              column: item.column,
              endLine: item.endLine,
              endColumn: item.endColumn,
              severity: item.severity,
              message: item.message,
              source: item.source,
              code: item.code,
            };
          }),
        });
      },
      get: (relativePath) => {
        requireAlive();
        return callApi("diagnostics.get", {
          id: info.id,
          relativePath: String(relativePath ?? ""),
        });
      },
      has: (relativePath) => {
        requireAlive();
        return callApi("diagnostics.has", {
          id: info.id,
          relativePath: String(relativePath ?? ""),
        });
      },
      delete: (relativePath) => {
        requireAlive();
        return callApi("diagnostics.delete", {
          id: info.id,
          relativePath: String(relativePath ?? ""),
        });
      },
      clear: () => {
        requireAlive();
        return callApi("diagnostics.clear", { id: info.id });
      },
      dispose: async () => {
        requireCapability("diagnostics");
        if (disposed) return false;
        disposed = true;
        return callApi("diagnostics.dispose", { id: info.id });
      },
    });
  };

  const createFileSystemWatcher = async (patternOrOptions) => {
    requireCapability("workspace.watch");
    const opts =
      typeof patternOrOptions === "string"
        ? { pattern: patternOrOptions }
        : patternOrOptions && typeof patternOrOptions === "object"
          ? patternOrOptions
          : {};
    const info = await callApi("workspace.createFileWatcher", {
      pattern:
        opts.pattern === undefined ? undefined : String(opts.pattern),
      ignoreCreate: opts.ignoreCreate === true,
      ignoreChange: opts.ignoreChange === true,
      ignoreDelete: opts.ignoreDelete === true,
    });
    let disposed = false;
    const listeners = {
      create: new Set(),
      change: new Set(),
      delete: new Set(),
    };
    watcherHandlers.set(info.id, listeners);
    const subscribe = (kind, handler) => {
      requireCapability("workspace.watch");
      if (disposed) {
        throw new Error("破棄済みのファイル監視は使えません。");
      }
      if (typeof handler !== "function") {
        throw new Error("ファイル監視の受け手は関数で指定してください。");
      }
      listeners[kind].add(handler);
      return Object.freeze({
        dispose: () => {
          listeners[kind].delete(handler);
        },
      });
    };
    return Object.freeze({
      id: info.id,
      pattern: info.pattern,
      onDidCreate: (handler) => subscribe("create", handler),
      onDidChange: (handler) => subscribe("change", handler),
      onDidDelete: (handler) => subscribe("delete", handler),
      dispose: async () => {
        requireCapability("workspace.watch");
        if (disposed) return false;
        disposed = true;
        watcherHandlers.delete(info.id);
        listeners.create.clear();
        listeners.change.clear();
        listeners.delete.clear();
        return callApi("workspace.disposeFileWatcher", { id: info.id });
      },
    });
  };

  const normalizeLanguageSelector = (selector) => {
    const entries = Array.isArray(selector) ? selector : [selector];
    const languages = entries.map((entry) => {
      const language =
        typeof entry === "string"
          ? entry
          : entry && typeof entry === "object"
            ? entry.language
            : undefined;
      if (typeof language !== "string" || language === "") {
        throw new Error(
          "言語機能の対象は言語IDの文字列か { language } で指定してください。",
        );
      }
      return language;
    });
    if (languages.length === 0) {
      throw new Error("言語機能の対象言語を指定してください。");
    }
    return languages;
  };

  const registerLanguageProvider = (kind, selector, provider, options) => {
    requireCapability("languages");
    const method =
      kind === "completion"
        ? "provideCompletionItems"
        : kind === "hover"
          ? "provideHover"
          : "provideDefinition";
    const handler =
      typeof provider === "function"
        ? provider
        : provider && typeof provider === "object"
          ? provider[method]
          : undefined;
    if (typeof handler !== "function") {
      throw new Error(
        "言語機能プロバイダーには " + method + " 関数が必要です。",
      );
    }
    const languages = normalizeLanguageSelector(selector);
    const opts =
      options && typeof options === "object" ? options : {};
    const triggerCharacters =
      opts.triggerCharacters ??
      (provider && typeof provider === "object"
        ? provider.triggerCharacters
        : undefined) ??
      [];
    if (!Array.isArray(triggerCharacters)) {
      throw new Error("補完のトリガー文字は配列で指定してください。");
    }
    const registration = (async () => {
      const info = await callApi("languages.registerProvider", {
        kind,
        languages,
        triggerCharacters: triggerCharacters.map(String),
      });
      let disposed = false;
      languageHandlers.set(info.id, handler);
      return Object.freeze({
        id: info.id,
        dispose: async () => {
          requireCapability("languages");
          if (disposed) return false;
          disposed = true;
          languageHandlers.delete(info.id);
          return callApi("languages.disposeProvider", { id: info.id });
        },
      });
    })();
    // 💡 activate 中に await されなくても、登録が Main へ届いてから
    // 💡 ready にする。
    pendingRegistrations.push(registration.catch(() => {}));
    return registration;
  };


  const registerTaskProvider = (type, provider) => {
    requireCapability("tasks");
    if (
      type !== "workspace" &&
      type !== "npm" &&
      type !== "node" &&
      type !== "python"
    ) {
      throw new Error(
        "タスクの種類は workspace / npm / node / python のいずれかで指定してください。",
      );
    }
    const handler =
      typeof provider === "function"
        ? provider
        : provider && typeof provider === "object"
          ? provider.provideTasks
          : undefined;
    if (typeof handler !== "function") {
      throw new Error("タスクプロバイダーには provideTasks 関数が必要です。");
    }
    const registration = (async () => {
      const info = await callApi("tasks.registerProvider", { type });
      let disposed = false;
      taskHandlers.set(info.id, handler);
      return Object.freeze({
        id: info.id,
        type: info.type,
        dispose: async () => {
          requireCapability("tasks");
          if (disposed) return false;
          disposed = true;
          taskHandlers.delete(info.id);
          return callApi("tasks.disposeProvider", { id: info.id });
        },
      });
    })();
    pendingRegistrations.push(registration.catch(() => {}));
    return registration;
  };

  const registerDebugConfigurationProvider = (type, provider) => {
    requireCapability("debug.configurations");
    if (
      type !== "node" &&
      type !== "python" &&
      type !== "go" &&
      type !== "adapter"
    ) {
      throw new Error(
        "デバッグ構成の種類は node / python / go / adapter のいずれかで指定してください。",
      );
    }
    const handler =
      typeof provider === "function"
        ? provider
        : provider && typeof provider === "object"
          ? provider.provideDebugConfigurations
          : undefined;
    if (typeof handler !== "function") {
      throw new Error(
        "デバッグ構成プロバイダーには provideDebugConfigurations 関数が必要です。",
      );
    }
    const registration = (async () => {
      const info = await callApi("debug.registerConfigurationProvider", {
        type,
      });
      let disposed = false;
      debugConfigurationHandlers.set(info.id, handler);
      return Object.freeze({
        id: info.id,
        type: info.type,
        dispose: async () => {
          requireCapability("debug.configurations");
          if (disposed) return false;
          disposed = true;
          debugConfigurationHandlers.delete(info.id);
          return callApi("debug.disposeConfigurationProvider", {
            id: info.id,
          });
        },
      });
    })();
    pendingRegistrations.push(registration.catch(() => {}));
    return registration;
  };

  const registerSnippets = (selector, snippets) => {
    requireCapability("snippets");
    if (!Array.isArray(snippets)) {
      throw new Error("スニペットは配列で指定してください。");
    }
    const languages = normalizeLanguageSelector(selector);
    const normalized = snippets.map((snippet) => {
      if (!snippet || typeof snippet !== "object") {
        throw new Error("スニペットには prefix と body が必要です。");
      }
      const entry = {};
      for (const field of [
        "label",
        "prefix",
        "body",
        "insertText",
        "description",
        "detail",
      ]) {
        if (snippet[field] !== undefined) entry[field] = snippet[field];
      }
      return entry;
    });
    const registration = (async () => {
      const info = await callApi("snippets.register", {
        languages,
        snippets: normalized,
      });
      let disposed = false;
      return Object.freeze({
        id: info.id,
        languages: Object.freeze([...info.languages]),
        snippets: Object.freeze(
          info.snippets.map((snippet) => Object.freeze({ ...snippet })),
        ),
        dispose: async () => {
          requireCapability("snippets");
          if (disposed) return false;
          disposed = true;
          return callApi("snippets.dispose", { id: info.id });
        },
      });
    })();
    pendingRegistrations.push(registration.catch(() => {}));
    return registration;
  };

  const registerKeybindings = (bindings) => {
    requireCapability("keybindings");
    requireCapability("commands");
    if (!Array.isArray(bindings)) {
      throw new Error("キーバインドは配列で指定してください。");
    }
    const normalized = bindings.map((binding) => {
      if (!binding || typeof binding !== "object") {
        throw new Error("キーバインドには key と command が必要です。");
      }
      if (
        typeof binding.command !== "string" ||
        !declaredCommands.has(binding.command)
      ) {
        throw new Error(
          "キーバインドのコマンドは、マニフェストに宣言済みのコマンドだけを指定できます。",
        );
      }
      const entry = { key: binding.key, command: binding.command };
      if (binding.when !== undefined) entry.when = binding.when;
      if (binding.args !== undefined) entry.args = binding.args;
      return entry;
    });
    const registration = (async () => {
      const info = await callApi("keybindings.register", {
        bindings: normalized,
      });
      let disposed = false;
      return Object.freeze({
        id: info.id,
        bindings: Object.freeze(
          info.bindings.map((binding) => Object.freeze({ ...binding })),
        ),
        dispose: async () => {
          requireCapability("keybindings");
          if (disposed) return false;
          disposed = true;
          return callApi("keybindings.dispose", { id: info.id });
        },
      });
    })();
    pendingRegistrations.push(registration.catch(() => {}));
    return registration;
  };

  const registerColorThemes = (themes) => {
    requireCapability("themes");
    if (!Array.isArray(themes)) {
      throw new Error("カラーテーマは配列で指定してください。");
    }
    const normalized = themes.map((theme) => {
      if (!theme || typeof theme !== "object") {
        throw new Error("カラーテーマには id と label と colors が必要です。");
      }
      return {
        ...theme,
        colors:
          theme.colors && typeof theme.colors === "object"
            ? { ...theme.colors }
            : theme.colors,
        editorColors:
          theme.editorColors && typeof theme.editorColors === "object"
            ? { ...theme.editorColors }
            : theme.editorColors,
        tokenColors: Array.isArray(theme.tokenColors)
          ? theme.tokenColors.map((rule) =>
              rule && typeof rule === "object" ? { ...rule } : rule,
            )
          : theme.tokenColors,
      };
    });
    const registration = (async () => {
      const info = await callApi("themes.registerColorThemes", {
        themes: normalized,
      });
      let disposed = false;
      return Object.freeze({
        id: info.id,
        themes: Object.freeze(
          info.themes.map((theme) =>
            Object.freeze({
              ...theme,
              colors: Object.freeze({ ...theme.colors }),
              editorColors: Object.freeze({ ...theme.editorColors }),
              tokenColors: Object.freeze(
                theme.tokenColors.map((rule) => Object.freeze({ ...rule })),
              ),
            }),
          ),
        ),
        dispose: async () => {
          requireCapability("themes");
          if (disposed) return false;
          disposed = true;
          return callApi("themes.disposeColorThemes", { id: info.id });
        },
      });
    })();
    pendingRegistrations.push(registration.catch(() => {}));
    return registration;
  };

  const registerFileIconThemes = (themes) => {
    requireCapability("icons");
    if (!Array.isArray(themes)) {
      throw new Error("アイコンテーマは配列で指定してください。");
    }
    const normalized = themes.map((theme) => {
      if (!theme || typeof theme !== "object") {
        throw new Error("アイコンテーマには id と label と icons が必要です。");
      }
      return {
        ...theme,
        icons: Array.isArray(theme.icons)
          ? theme.icons.map((icon) =>
              icon && typeof icon === "object"
                ? {
                    ...icon,
                    extensions: Array.isArray(icon.extensions)
                      ? [...icon.extensions]
                      : icon.extensions,
                    fileNames: Array.isArray(icon.fileNames)
                      ? [...icon.fileNames]
                      : icon.fileNames,
                    languages: Array.isArray(icon.languages)
                      ? [...icon.languages]
                      : icon.languages,
                  }
                : icon,
            )
          : theme.icons,
      };
    });
    const registration = (async () => {
      const info = await callApi("icons.registerFileIconThemes", {
        themes: normalized,
      });
      let disposed = false;
      return Object.freeze({
        id: info.id,
        themes: Object.freeze(
          info.themes.map((theme) =>
            Object.freeze({
              ...theme,
              icons: Object.freeze(
                theme.icons.map((icon) =>
                  Object.freeze({
                    ...icon,
                    extensions: Object.freeze([...icon.extensions]),
                    fileNames: Object.freeze([...icon.fileNames]),
                    languages: Object.freeze([...icon.languages]),
                  }),
                ),
              ),
            }),
          ),
        ),
        dispose: async () => {
          requireCapability("icons");
          if (disposed) return false;
          disposed = true;
          return callApi("icons.disposeFileIconThemes", { id: info.id });
        },
      });
    })();
    pendingRegistrations.push(registration.catch(() => {}));
    return registration;
  };

  const touwa = Object.freeze({
    apiVersion: meta.apiVersion,
    extension: Object.freeze({ id: meta.extensionId }),
    secrets,
    commands: Object.freeze({
      registerCommand: (command, handler) => {
        requireCapability("commands");
        if (typeof command !== "string" || !declaredCommands.has(command)) {
          throw new Error(
            "マニフェストの contributes.commands に宣言されていないコマンドは登録できません: " +
              String(command),
          );
        }
        if (typeof handler !== "function") {
          throw new Error("コマンドハンドラーは関数で指定してください。");
        }
        if (handlers.has(command)) {
          throw new Error("コマンドが二重に登録されています: " + command);
        }
        handlers.set(command, handler);
        pendingRegistrations.push(
          bridge("commands.registered", JSON.stringify({ command })).catch(
            () => {},
          ),
        );
        return Object.freeze({
          dispose: () => {
            handlers.delete(command);
          },
        });
      },
      registerKeybindings: (bindings) => registerKeybindings(bindings),
      getCommands: () => {
        requireCapability("workbench.commands");
        return callApi("workbench.listCommands", {});
      },
      executeCommand: (commandId) => {
        requireCapability("workbench.commands");
        return callApi("workbench.executeCommand", {
          commandId: String(commandId ?? ""),
        });
      },
    }),
    settings: Object.freeze({
      getAll: () => {
        requireCapability("workbench.settings");
        return callApi("workbench.getSettings", {});
      },
      get: (key) => {
        requireCapability("workbench.settings");
        return callApi("workbench.getSetting", {
          key: String(key ?? ""),
        });
      },
      getDefinitions: (options) => {
        requireCapability("workbench.settingDefinitions");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getSettingDefinitions", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
          scope: opts.scope === undefined ? undefined : String(opts.scope),
          type: opts.type === undefined ? undefined : String(opts.type),
        });
      },
      getDefinition: (key) => {
        requireCapability("workbench.settingDefinitions");
        return callApi("workbench.getSettingDefinition", {
          key: String(key ?? ""),
        });
      },
      getDefinitionFormat: () => {
        requireCapability("workbench.settingDefinitions");
        return callApi("workbench.getSettingDefinitionFormat", {});
      },
      getDefinitionCounts: () => {
        requireCapability("workbench.settingDefinitions");
        return callApi("workbench.getSettingDefinitionCounts", {});
      },
    }),
    display: Object.freeze({
      getSurfaces: (options) => {
        requireCapability("workbench.displayInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDisplaySurfaces", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      getSurface: (id) => {
        requireCapability("workbench.displayInfo");
        return callApi("workbench.getDisplaySurface", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.displayInfo");
        return callApi("workbench.getDisplayFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.displayInfo");
        return callApi("workbench.getDisplayCounts", {});
      },
    }),
    editorInfo: Object.freeze({
      getOperations: (options) => {
        requireCapability("workbench.editorInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getEditorTabOperations", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      getOperation: (id) => {
        requireCapability("workbench.editorInfo");
        return callApi("workbench.getEditorTabOperation", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.editorInfo");
        return callApi("workbench.getEditorTabFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.editorInfo");
        return callApi("workbench.getEditorTabCounts", {});
      },
    }),
    workbenchInfo: Object.freeze({
      getOperations: (options) => {
        requireCapability("workbench.operationInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getWorkbenchOperations", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      getOperation: (id) => {
        requireCapability("workbench.operationInfo");
        return callApi("workbench.getWorkbenchOperation", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.operationInfo");
        return callApi("workbench.getWorkbenchFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.operationInfo");
        return callApi("workbench.getWorkbenchCounts", {});
      },
    }),
    permissionInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.permissionInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getPermissions", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
          since: opts.since === undefined ? undefined : String(opts.since),
          declared: opts.declared,
        });
      },
      get: (id) => {
        requireCapability("workbench.permissionInfo");
        return callApi("workbench.getPermission", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.permissionInfo");
        return callApi("workbench.getPermissionFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.permissionInfo");
        return callApi("workbench.getPermissionCounts", {});
      },
    }),
    manifestInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.manifestInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getManifestDeclarations", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
          required: opts.required,
          declared: opts.declared,
        });
      },
      get: (id) => {
        requireCapability("workbench.manifestInfo");
        return callApi("workbench.getManifestDeclaration", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.manifestInfo");
        return callApi("workbench.getManifestFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.manifestInfo");
        return callApi("workbench.getManifestCounts", {});
      },
    }),
    compatibilityInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.compatibilityInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getCompatibilityRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.compatibilityInfo");
        return callApi("workbench.getCompatibilityRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.compatibilityInfo");
        return callApi("workbench.getCompatibilityFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.compatibilityInfo");
        return callApi("workbench.getCompatibilityCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.compatibilityInfo");
        return callApi("workbench.getCompatibilitySelf", {});
      },
    }),
    activationInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.activationInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getActivationRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.activationInfo");
        return callApi("workbench.getActivationRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.activationInfo");
        return callApi("workbench.getActivationFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.activationInfo");
        return callApi("workbench.getActivationCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.activationInfo");
        return callApi("workbench.getActivationSelf", {});
      },
    }),
    isolationInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.isolationInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getIsolationRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.isolationInfo");
        return callApi("workbench.getIsolationRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.isolationInfo");
        return callApi("workbench.getIsolationFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.isolationInfo");
        return callApi("workbench.getIsolationCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.isolationInfo");
        return callApi("workbench.getIsolationSelf", {});
      },
    }),
    startupInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.startupInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getStartupRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.startupInfo");
        return callApi("workbench.getStartupRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.startupInfo");
        return callApi("workbench.getStartupFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.startupInfo");
        return callApi("workbench.getStartupCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.startupInfo");
        return callApi("workbench.getStartupSelf", {});
      },
    }),
    responseInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.responseInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getResponseRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.responseInfo");
        return callApi("workbench.getResponseRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.responseInfo");
        return callApi("workbench.getResponseFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.responseInfo");
        return callApi("workbench.getResponseCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.responseInfo");
        return callApi("workbench.getResponseSelf", {});
      },
    }),
    storageInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.storageInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getStorageRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.storageInfo");
        return callApi("workbench.getStorageRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.storageInfo");
        return callApi("workbench.getStorageFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.storageInfo");
        return callApi("workbench.getStorageCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.storageInfo");
        return callApi("workbench.getStorageSelf", {});
      },
    }),
    fileOperationInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.fileOperationInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getFileOperationRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.fileOperationInfo");
        return callApi("workbench.getFileOperationRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.fileOperationInfo");
        return callApi("workbench.getFileOperationFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.fileOperationInfo");
        return callApi("workbench.getFileOperationCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.fileOperationInfo");
        return callApi("workbench.getFileOperationSelf", {});
      },
    }),
    searchInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.searchInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getSearchRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.searchInfo");
        return callApi("workbench.getSearchRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.searchInfo");
        return callApi("workbench.getSearchFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.searchInfo");
        return callApi("workbench.getSearchCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.searchInfo");
        return callApi("workbench.getSearchSelf", {});
      },
    }),
    languageFeatureInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.languageFeatureInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getLanguageFeatureRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.languageFeatureInfo");
        return callApi("workbench.getLanguageFeatureRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.languageFeatureInfo");
        return callApi("workbench.getLanguageFeatureFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.languageFeatureInfo");
        return callApi("workbench.getLanguageFeatureCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.languageFeatureInfo");
        return callApi("workbench.getLanguageFeatureSelf", {});
      },
    }),
    diagnosticInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.diagnosticInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDiagnosticRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.diagnosticInfo");
        return callApi("workbench.getDiagnosticRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.diagnosticInfo");
        return callApi("workbench.getDiagnosticFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.diagnosticInfo");
        return callApi("workbench.getDiagnosticCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.diagnosticInfo");
        return callApi("workbench.getDiagnosticSelf", {});
      },
    }),
    taskExecutionInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.taskExecutionInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTaskExecutionRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.taskExecutionInfo");
        return callApi("workbench.getTaskExecutionRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.taskExecutionInfo");
        return callApi("workbench.getTaskExecutionFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.taskExecutionInfo");
        return callApi("workbench.getTaskExecutionCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.taskExecutionInfo");
        return callApi("workbench.getTaskExecutionSelf", {});
      },
    }),
    debugExecutionInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.debugExecutionInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDebugExecutionRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.debugExecutionInfo");
        return callApi("workbench.getDebugExecutionRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.debugExecutionInfo");
        return callApi("workbench.getDebugExecutionFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.debugExecutionInfo");
        return callApi("workbench.getDebugExecutionCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.debugExecutionInfo");
        return callApi("workbench.getDebugExecutionSelf", {});
      },
    }),
    terminalInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.terminalInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTerminalRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.terminalInfo");
        return callApi("workbench.getTerminalRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.terminalInfo");
        return callApi("workbench.getTerminalFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.terminalInfo");
        return callApi("workbench.getTerminalCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.terminalInfo");
        return callApi("workbench.getTerminalSelf", {});
      },
    }),
    outputInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.outputInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getOutputRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.outputInfo");
        return callApi("workbench.getOutputRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.outputInfo");
        return callApi("workbench.getOutputFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.outputInfo");
        return callApi("workbench.getOutputCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.outputInfo");
        return callApi("workbench.getOutputSelf", {});
      },
    }),
    notificationInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.notificationInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getNotificationRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.notificationInfo");
        return callApi("workbench.getNotificationRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.notificationInfo");
        return callApi("workbench.getNotificationFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.notificationInfo");
        return callApi("workbench.getNotificationCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.notificationInfo");
        return callApi("workbench.getNotificationSelf", {});
      },
    }),
    progressInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.progressInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getProgressRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.progressInfo");
        return callApi("workbench.getProgressRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.progressInfo");
        return callApi("workbench.getProgressFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.progressInfo");
        return callApi("workbench.getProgressCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.progressInfo");
        return callApi("workbench.getProgressSelf", {});
      },
    }),
    quickPickInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.quickPickInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getQuickPickRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.quickPickInfo");
        return callApi("workbench.getQuickPickRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.quickPickInfo");
        return callApi("workbench.getQuickPickFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.quickPickInfo");
        return callApi("workbench.getQuickPickCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.quickPickInfo");
        return callApi("workbench.getQuickPickSelf", {});
      },
    }),
    inputBoxInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.inputBoxInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getInputBoxRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.inputBoxInfo");
        return callApi("workbench.getInputBoxRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.inputBoxInfo");
        return callApi("workbench.getInputBoxFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.inputBoxInfo");
        return callApi("workbench.getInputBoxCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.inputBoxInfo");
        return callApi("workbench.getInputBoxSelf", {});
      },
    }),
    statusBarInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.statusBarInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getStatusBarRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.statusBarInfo");
        return callApi("workbench.getStatusBarRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.statusBarInfo");
        return callApi("workbench.getStatusBarFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.statusBarInfo");
        return callApi("workbench.getStatusBarCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.statusBarInfo");
        return callApi("workbench.getStatusBarSelf", {});
      },
    }),
    treeViewInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.treeViewInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTreeViewRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.treeViewInfo");
        return callApi("workbench.getTreeViewRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.treeViewInfo");
        return callApi("workbench.getTreeViewFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.treeViewInfo");
        return callApi("workbench.getTreeViewCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.treeViewInfo");
        return callApi("workbench.getTreeViewSelf", {});
      },
    }),
    webviewInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.webviewInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getWebviewRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.webviewInfo");
        return callApi("workbench.getWebviewRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.webviewInfo");
        return callApi("workbench.getWebviewFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.webviewInfo");
        return callApi("workbench.getWebviewCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.webviewInfo");
        return callApi("workbench.getWebviewSelf", {});
      },
    }),
    configurationSecretsInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.configurationSecretsInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getConfigurationSecretsRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.configurationSecretsInfo");
        return callApi("workbench.getConfigurationSecretsRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.configurationSecretsInfo");
        return callApi("workbench.getConfigurationSecretsFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.configurationSecretsInfo");
        return callApi("workbench.getConfigurationSecretsCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.configurationSecretsInfo");
        return callApi("workbench.getConfigurationSecretsSelf", {});
      },
    }),
    commandInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.commandInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getCommandRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.commandInfo");
        return callApi("workbench.getCommandRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.commandInfo");
        return callApi("workbench.getCommandFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.commandInfo");
        return callApi("workbench.getCommandCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.commandInfo");
        return callApi("workbench.getCommandSelf", {});
      },
    }),
    keybindingSnippetInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.keybindingSnippetInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getKeybindingSnippetRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.keybindingSnippetInfo");
        return callApi("workbench.getKeybindingSnippetRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.keybindingSnippetInfo");
        return callApi("workbench.getKeybindingSnippetFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.keybindingSnippetInfo");
        return callApi("workbench.getKeybindingSnippetCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.keybindingSnippetInfo");
        return callApi("workbench.getKeybindingSnippetSelf", {});
      },
    }),
    themeIconInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.themeIconInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getThemeIconRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.themeIconInfo");
        return callApi("workbench.getThemeIconRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.themeIconInfo");
        return callApi("workbench.getThemeIconFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.themeIconInfo");
        return callApi("workbench.getThemeIconCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.themeIconInfo");
        return callApi("workbench.getThemeIconSelf", {});
      },
    }),
    editorOperationInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.editorOperationInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getEditorOperationRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.editorOperationInfo");
        return callApi("workbench.getEditorOperationRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.editorOperationInfo");
        return callApi("workbench.getEditorOperationFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.editorOperationInfo");
        return callApi("workbench.getEditorOperationCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.editorOperationInfo");
        return callApi("workbench.getEditorOperationSelf", {});
      },
    }),
    tabWorkspaceInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.tabWorkspaceInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTabWorkspaceRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.tabWorkspaceInfo");
        return callApi("workbench.getTabWorkspaceRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.tabWorkspaceInfo");
        return callApi("workbench.getTabWorkspaceFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.tabWorkspaceInfo");
        return callApi("workbench.getTabWorkspaceCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.tabWorkspaceInfo");
        return callApi("workbench.getTabWorkspaceSelf", {});
      },
    }),
    workbenchOperationInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.workbenchOperationInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getWorkbenchOperationRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.workbenchOperationInfo");
        return callApi("workbench.getWorkbenchOperationRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.workbenchOperationInfo");
        return callApi("workbench.getWorkbenchOperationFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.workbenchOperationInfo");
        return callApi("workbench.getWorkbenchOperationCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.workbenchOperationInfo");
        return callApi("workbench.getWorkbenchOperationSelf", {});
      },
    }),
    permissionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.permissionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getPermissionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.permissionLimitInfo");
        return callApi("workbench.getPermissionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.permissionLimitInfo");
        return callApi("workbench.getPermissionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.permissionLimitInfo");
        return callApi("workbench.getPermissionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.permissionLimitInfo");
        return callApi("workbench.getPermissionLimitSelf", {});
      },
    }),
    manifestLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.manifestLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getManifestLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.manifestLimitInfo");
        return callApi("workbench.getManifestLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.manifestLimitInfo");
        return callApi("workbench.getManifestLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.manifestLimitInfo");
        return callApi("workbench.getManifestLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.manifestLimitInfo");
        return callApi("workbench.getManifestLimitSelf", {});
      },
    }),
    compatibilityLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.compatibilityLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getCompatibilityLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.compatibilityLimitInfo");
        return callApi("workbench.getCompatibilityLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.compatibilityLimitInfo");
        return callApi("workbench.getCompatibilityLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.compatibilityLimitInfo");
        return callApi("workbench.getCompatibilityLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.compatibilityLimitInfo");
        return callApi("workbench.getCompatibilityLimitSelf", {});
      },
    }),
    activationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.activationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getActivationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.activationLimitInfo");
        return callApi("workbench.getActivationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.activationLimitInfo");
        return callApi("workbench.getActivationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.activationLimitInfo");
        return callApi("workbench.getActivationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.activationLimitInfo");
        return callApi("workbench.getActivationLimitSelf", {});
      },
    }),
    isolationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.isolationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getIsolationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.isolationLimitInfo");
        return callApi("workbench.getIsolationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.isolationLimitInfo");
        return callApi("workbench.getIsolationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.isolationLimitInfo");
        return callApi("workbench.getIsolationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.isolationLimitInfo");
        return callApi("workbench.getIsolationLimitSelf", {});
      },
    }),
    startupLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.startupLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getStartupLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.startupLimitInfo");
        return callApi("workbench.getStartupLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.startupLimitInfo");
        return callApi("workbench.getStartupLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.startupLimitInfo");
        return callApi("workbench.getStartupLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.startupLimitInfo");
        return callApi("workbench.getStartupLimitSelf", {});
      },
    }),
    responseLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.responseLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getResponseLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.responseLimitInfo");
        return callApi("workbench.getResponseLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.responseLimitInfo");
        return callApi("workbench.getResponseLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.responseLimitInfo");
        return callApi("workbench.getResponseLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.responseLimitInfo");
        return callApi("workbench.getResponseLimitSelf", {});
      },
    }),
    storageLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.storageLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getStorageLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.storageLimitInfo");
        return callApi("workbench.getStorageLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.storageLimitInfo");
        return callApi("workbench.getStorageLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.storageLimitInfo");
        return callApi("workbench.getStorageLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.storageLimitInfo");
        return callApi("workbench.getStorageLimitSelf", {});
      },
    }),
    fileOperationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.fileOperationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getFileOperationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.fileOperationLimitInfo");
        return callApi("workbench.getFileOperationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.fileOperationLimitInfo");
        return callApi("workbench.getFileOperationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.fileOperationLimitInfo");
        return callApi("workbench.getFileOperationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.fileOperationLimitInfo");
        return callApi("workbench.getFileOperationLimitSelf", {});
      },
    }),
    searchLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.searchLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getSearchLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.searchLimitInfo");
        return callApi("workbench.getSearchLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.searchLimitInfo");
        return callApi("workbench.getSearchLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.searchLimitInfo");
        return callApi("workbench.getSearchLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.searchLimitInfo");
        return callApi("workbench.getSearchLimitSelf", {});
      },
    }),
    languageFeatureLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.languageFeatureLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getLanguageFeatureLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.languageFeatureLimitInfo");
        return callApi("workbench.getLanguageFeatureLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.languageFeatureLimitInfo");
        return callApi("workbench.getLanguageFeatureLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.languageFeatureLimitInfo");
        return callApi("workbench.getLanguageFeatureLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.languageFeatureLimitInfo");
        return callApi("workbench.getLanguageFeatureLimitSelf", {});
      },
    }),
    diagnosticLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.diagnosticLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDiagnosticLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.diagnosticLimitInfo");
        return callApi("workbench.getDiagnosticLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.diagnosticLimitInfo");
        return callApi("workbench.getDiagnosticLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.diagnosticLimitInfo");
        return callApi("workbench.getDiagnosticLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.diagnosticLimitInfo");
        return callApi("workbench.getDiagnosticLimitSelf", {});
      },
    }),
    taskExecutionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.taskExecutionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTaskExecutionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.taskExecutionLimitInfo");
        return callApi("workbench.getTaskExecutionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.taskExecutionLimitInfo");
        return callApi("workbench.getTaskExecutionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.taskExecutionLimitInfo");
        return callApi("workbench.getTaskExecutionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.taskExecutionLimitInfo");
        return callApi("workbench.getTaskExecutionLimitSelf", {});
      },
    }),
    debugExecutionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.debugExecutionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDebugExecutionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.debugExecutionLimitInfo");
        return callApi("workbench.getDebugExecutionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.debugExecutionLimitInfo");
        return callApi("workbench.getDebugExecutionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.debugExecutionLimitInfo");
        return callApi("workbench.getDebugExecutionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.debugExecutionLimitInfo");
        return callApi("workbench.getDebugExecutionLimitSelf", {});
      },
    }),
    terminalLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.terminalLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTerminalLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.terminalLimitInfo");
        return callApi("workbench.getTerminalLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.terminalLimitInfo");
        return callApi("workbench.getTerminalLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.terminalLimitInfo");
        return callApi("workbench.getTerminalLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.terminalLimitInfo");
        return callApi("workbench.getTerminalLimitSelf", {});
      },
    }),
    outputLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.outputLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getOutputLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.outputLimitInfo");
        return callApi("workbench.getOutputLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.outputLimitInfo");
        return callApi("workbench.getOutputLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.outputLimitInfo");
        return callApi("workbench.getOutputLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.outputLimitInfo");
        return callApi("workbench.getOutputLimitSelf", {});
      },
    }),
    notificationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.notificationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getNotificationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.notificationLimitInfo");
        return callApi("workbench.getNotificationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.notificationLimitInfo");
        return callApi("workbench.getNotificationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.notificationLimitInfo");
        return callApi("workbench.getNotificationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.notificationLimitInfo");
        return callApi("workbench.getNotificationLimitSelf", {});
      },
    }),
    progressLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.progressLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getProgressLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.progressLimitInfo");
        return callApi("workbench.getProgressLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.progressLimitInfo");
        return callApi("workbench.getProgressLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.progressLimitInfo");
        return callApi("workbench.getProgressLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.progressLimitInfo");
        return callApi("workbench.getProgressLimitSelf", {});
      },
    }),
    quickPickLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.quickPickLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getQuickPickLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.quickPickLimitInfo");
        return callApi("workbench.getQuickPickLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.quickPickLimitInfo");
        return callApi("workbench.getQuickPickLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.quickPickLimitInfo");
        return callApi("workbench.getQuickPickLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.quickPickLimitInfo");
        return callApi("workbench.getQuickPickLimitSelf", {});
      },
    }),
    inputBoxLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.inputBoxLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getInputBoxLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.inputBoxLimitInfo");
        return callApi("workbench.getInputBoxLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.inputBoxLimitInfo");
        return callApi("workbench.getInputBoxLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.inputBoxLimitInfo");
        return callApi("workbench.getInputBoxLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.inputBoxLimitInfo");
        return callApi("workbench.getInputBoxLimitSelf", {});
      },
    }),
    statusBarLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.statusBarLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getStatusBarLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.statusBarLimitInfo");
        return callApi("workbench.getStatusBarLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.statusBarLimitInfo");
        return callApi("workbench.getStatusBarLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.statusBarLimitInfo");
        return callApi("workbench.getStatusBarLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.statusBarLimitInfo");
        return callApi("workbench.getStatusBarLimitSelf", {});
      },
    }),
    treeViewLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.treeViewLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTreeViewLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.treeViewLimitInfo");
        return callApi("workbench.getTreeViewLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.treeViewLimitInfo");
        return callApi("workbench.getTreeViewLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.treeViewLimitInfo");
        return callApi("workbench.getTreeViewLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.treeViewLimitInfo");
        return callApi("workbench.getTreeViewLimitSelf", {});
      },
    }),
    webviewLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.webviewLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getWebviewLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.webviewLimitInfo");
        return callApi("workbench.getWebviewLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.webviewLimitInfo");
        return callApi("workbench.getWebviewLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.webviewLimitInfo");
        return callApi("workbench.getWebviewLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.webviewLimitInfo");
        return callApi("workbench.getWebviewLimitSelf", {});
      },
    }),
    configurationSecretsLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.configurationSecretsLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getConfigurationSecretsLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.configurationSecretsLimitInfo");
        return callApi("workbench.getConfigurationSecretsLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.configurationSecretsLimitInfo");
        return callApi("workbench.getConfigurationSecretsLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.configurationSecretsLimitInfo");
        return callApi("workbench.getConfigurationSecretsLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.configurationSecretsLimitInfo");
        return callApi("workbench.getConfigurationSecretsLimitSelf", {});
      },
    }),
    tabWorkspaceLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.tabWorkspaceLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTabWorkspaceLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.tabWorkspaceLimitInfo");
        return callApi("workbench.getTabWorkspaceLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.tabWorkspaceLimitInfo");
        return callApi("workbench.getTabWorkspaceLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.tabWorkspaceLimitInfo");
        return callApi("workbench.getTabWorkspaceLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.tabWorkspaceLimitInfo");
        return callApi("workbench.getTabWorkspaceLimitSelf", {});
      },
    }),
    searchReplaceLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.searchReplaceLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getSearchReplaceLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.searchReplaceLimitInfo");
        return callApi("workbench.getSearchReplaceLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.searchReplaceLimitInfo");
        return callApi("workbench.getSearchReplaceLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.searchReplaceLimitInfo");
        return callApi("workbench.getSearchReplaceLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.searchReplaceLimitInfo");
        return callApi("workbench.getSearchReplaceLimitSelf", {});
      },
    }),
    commandLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.commandLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getCommandLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.commandLimitInfo");
        return callApi("workbench.getCommandLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.commandLimitInfo");
        return callApi("workbench.getCommandLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.commandLimitInfo");
        return callApi("workbench.getCommandLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.commandLimitInfo");
        return callApi("workbench.getCommandLimitSelf", {});
      },
    }),
    keybindingSnippetLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.keybindingSnippetLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getKeybindingSnippetLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.keybindingSnippetLimitInfo");
        return callApi("workbench.getKeybindingSnippetLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.keybindingSnippetLimitInfo");
        return callApi("workbench.getKeybindingSnippetLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.keybindingSnippetLimitInfo");
        return callApi("workbench.getKeybindingSnippetLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.keybindingSnippetLimitInfo");
        return callApi("workbench.getKeybindingSnippetLimitSelf", {});
      },
    }),
    themeIconLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.themeIconLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getThemeIconLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.themeIconLimitInfo");
        return callApi("workbench.getThemeIconLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.themeIconLimitInfo");
        return callApi("workbench.getThemeIconLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.themeIconLimitInfo");
        return callApi("workbench.getThemeIconLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.themeIconLimitInfo");
        return callApi("workbench.getThemeIconLimitSelf", {});
      },
    }),
    displayLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.displayLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDisplayLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.displayLimitInfo");
        return callApi("workbench.getDisplayLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.displayLimitInfo");
        return callApi("workbench.getDisplayLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.displayLimitInfo");
        return callApi("workbench.getDisplayLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.displayLimitInfo");
        return callApi("workbench.getDisplayLimitSelf", {});
      },
    }),
    editorOperationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.editorOperationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getEditorOperationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.editorOperationLimitInfo");
        return callApi("workbench.getEditorOperationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.editorOperationLimitInfo");
        return callApi("workbench.getEditorOperationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.editorOperationLimitInfo");
        return callApi("workbench.getEditorOperationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.editorOperationLimitInfo");
        return callApi("workbench.getEditorOperationLimitSelf", {});
      },
    }),
    workbenchOperationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.workbenchOperationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getWorkbenchOperationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.workbenchOperationLimitInfo");
        return callApi("workbench.getWorkbenchOperationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.workbenchOperationLimitInfo");
        return callApi("workbench.getWorkbenchOperationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.workbenchOperationLimitInfo");
        return callApi("workbench.getWorkbenchOperationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.workbenchOperationLimitInfo");
        return callApi("workbench.getWorkbenchOperationLimitSelf", {});
      },
    }),
    languageLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.languageLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getLanguageLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.languageLimitInfo");
        return callApi("workbench.getLanguageLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.languageLimitInfo");
        return callApi("workbench.getLanguageLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.languageLimitInfo");
        return callApi("workbench.getLanguageLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.languageLimitInfo");
        return callApi("workbench.getLanguageLimitSelf", {});
      },
    }),
    settingLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.settingLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getSettingLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.settingLimitInfo");
        return callApi("workbench.getSettingLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.settingLimitInfo");
        return callApi("workbench.getSettingLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.settingLimitInfo");
        return callApi("workbench.getSettingLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.settingLimitInfo");
        return callApi("workbench.getSettingLimitSelf", {});
      },
    }),
    extensionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.extensionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getExtensionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.extensionLimitInfo");
        return callApi("workbench.getExtensionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.extensionLimitInfo");
        return callApi("workbench.getExtensionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.extensionLimitInfo");
        return callApi("workbench.getExtensionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.extensionLimitInfo");
        return callApi("workbench.getExtensionLimitSelf", {});
      },
    }),
    gitLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.gitLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getGitLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.gitLimitInfo");
        return callApi("workbench.getGitLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.gitLimitInfo");
        return callApi("workbench.getGitLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.gitLimitInfo");
        return callApi("workbench.getGitLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.gitLimitInfo");
        return callApi("workbench.getGitLimitSelf", {});
      },
    }),
    workspaceLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.workspaceLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getWorkspaceLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.workspaceLimitInfo");
        return callApi("workbench.getWorkspaceLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.workspaceLimitInfo");
        return callApi("workbench.getWorkspaceLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.workspaceLimitInfo");
        return callApi("workbench.getWorkspaceLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.workspaceLimitInfo");
        return callApi("workbench.getWorkspaceLimitSelf", {});
      },
    }),
    editorTabLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.editorTabLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getEditorTabLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.editorTabLimitInfo");
        return callApi("workbench.getEditorTabLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.editorTabLimitInfo");
        return callApi("workbench.getEditorTabLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.editorTabLimitInfo");
        return callApi("workbench.getEditorTabLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.editorTabLimitInfo");
        return callApi("workbench.getEditorTabLimitSelf", {});
      },
    }),
    runConfigurationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.runConfigurationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getRunConfigurationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.runConfigurationLimitInfo");
        return callApi("workbench.getRunConfigurationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.runConfigurationLimitInfo");
        return callApi("workbench.getRunConfigurationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.runConfigurationLimitInfo");
        return callApi("workbench.getRunConfigurationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.runConfigurationLimitInfo");
        return callApi("workbench.getRunConfigurationLimitSelf", {});
      },
    }),
    languageServerLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.languageServerLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getLanguageServerLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.languageServerLimitInfo");
        return callApi("workbench.getLanguageServerLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.languageServerLimitInfo");
        return callApi("workbench.getLanguageServerLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.languageServerLimitInfo");
        return callApi("workbench.getLanguageServerLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.languageServerLimitInfo");
        return callApi("workbench.getLanguageServerLimitSelf", {});
      },
    }),
    fileWatcherLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.fileWatcherLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getFileWatcherLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.fileWatcherLimitInfo");
        return callApi("workbench.getFileWatcherLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.fileWatcherLimitInfo");
        return callApi("workbench.getFileWatcherLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.fileWatcherLimitInfo");
        return callApi("workbench.getFileWatcherLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.fileWatcherLimitInfo");
        return callApi("workbench.getFileWatcherLimitSelf", {});
      },
    }),
    processExecutionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.processExecutionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getProcessExecutionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.processExecutionLimitInfo");
        return callApi("workbench.getProcessExecutionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.processExecutionLimitInfo");
        return callApi("workbench.getProcessExecutionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.processExecutionLimitInfo");
        return callApi("workbench.getProcessExecutionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.processExecutionLimitInfo");
        return callApi("workbench.getProcessExecutionLimitSelf", {});
      },
    }),
    eventSubscriptionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.eventSubscriptionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getEventSubscriptionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.eventSubscriptionLimitInfo");
        return callApi("workbench.getEventSubscriptionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.eventSubscriptionLimitInfo");
        return callApi("workbench.getEventSubscriptionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.eventSubscriptionLimitInfo");
        return callApi("workbench.getEventSubscriptionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.eventSubscriptionLimitInfo");
        return callApi("workbench.getEventSubscriptionLimitSelf", {});
      },
    }),
    ipcRequestLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.ipcRequestLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getIpcRequestLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.ipcRequestLimitInfo");
        return callApi("workbench.getIpcRequestLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.ipcRequestLimitInfo");
        return callApi("workbench.getIpcRequestLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.ipcRequestLimitInfo");
        return callApi("workbench.getIpcRequestLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.ipcRequestLimitInfo");
        return callApi("workbench.getIpcRequestLimitSelf", {});
      },
    }),
    typecheckExecutionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.typecheckExecutionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTypecheckExecutionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.typecheckExecutionLimitInfo");
        return callApi("workbench.getTypecheckExecutionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.typecheckExecutionLimitInfo");
        return callApi("workbench.getTypecheckExecutionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.typecheckExecutionLimitInfo");
        return callApi("workbench.getTypecheckExecutionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.typecheckExecutionLimitInfo");
        return callApi("workbench.getTypecheckExecutionLimitSelf", {});
      },
    }),
    gitOperationLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.gitOperationLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getGitOperationLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.gitOperationLimitInfo");
        return callApi("workbench.getGitOperationLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.gitOperationLimitInfo");
        return callApi("workbench.getGitOperationLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.gitOperationLimitInfo");
        return callApi("workbench.getGitOperationLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.gitOperationLimitInfo");
        return callApi("workbench.getGitOperationLimitSelf", {});
      },
    }),
    debugAdapterDetectionLimitInfo: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.debugAdapterDetectionLimitInfo");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDebugAdapterDetectionLimitRules", {
          maxResults: opts.maxResults,
          category:
            opts.category === undefined ? undefined : String(opts.category),
        });
      },
      get: (id) => {
        requireCapability("workbench.debugAdapterDetectionLimitInfo");
        return callApi("workbench.getDebugAdapterDetectionLimitRule", {
          id: String(id ?? ""),
        });
      },
      getFormat: () => {
        requireCapability("workbench.debugAdapterDetectionLimitInfo");
        return callApi("workbench.getDebugAdapterDetectionLimitFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.debugAdapterDetectionLimitInfo");
        return callApi("workbench.getDebugAdapterDetectionLimitCounts", {});
      },
      getSelf: () => {
        requireCapability("workbench.debugAdapterDetectionLimitInfo");
        return callApi("workbench.getDebugAdapterDetectionLimitSelf", {});
      },
    }),
    window: Object.freeze({
      showInformationMessage: (message, ...actions) =>
        showMessage("information", message, actions),
      showWarningMessage: (message, ...actions) =>
        showMessage("warning", message, actions),
      showErrorMessage: (message, ...actions) =>
        showMessage("error", message, actions),
      createOutputChannel: (nameOrOptions) =>
        createOutputChannel(nameOrOptions),
      createTreeView: (options) => createTreeView(options),
      createWebviewPanel: (options) => createWebviewPanel(options),
      createStatusBarItem: (options) => createStatusBarItem(options),
      showQuickPick: (items, options) => {
        requireCapability("quickpick");
        if (!Array.isArray(items)) {
          throw new Error("クイックピックの候補は配列で指定してください。");
        }
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("quickpick.show", {
          items: items.map((item) => {
            if (typeof item === "string") return { label: item };
            if (!item || typeof item !== "object") {
              throw new Error(
                "クイックピックの候補には label が必要です。",
              );
            }
            const normalized = { label: String(item.label ?? "") };
            if (item.description !== undefined) {
              normalized.description = String(item.description);
            }
            if (item.detail !== undefined) {
              normalized.detail = String(item.detail);
            }
            if (item.value !== undefined) normalized.value = item.value;
            return normalized;
          }),
          placeHolder:
            opts.placeHolder === undefined
              ? ""
              : String(opts.placeHolder),
          canPickMany: opts.canPickMany === true,
        });
      },
      showInputBox: (options) => {
        requireCapability("inputbox");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("inputbox.show", {
          prompt: opts.prompt === undefined ? "" : String(opts.prompt),
          placeHolder:
            opts.placeHolder === undefined
              ? ""
              : String(opts.placeHolder),
          value: opts.value === undefined ? "" : String(opts.value),
          password: opts.password === true,
        });
      },
      withProgress: (options, task) => withProgress(options, task),
      registerColorThemes: (themes) => registerColorThemes(themes),
      registerFileIconThemes: (themes) => registerFileIconThemes(themes),
      getActiveTextEditor: () => {
        requireCapability("editor");
        return callApi("editor.getActive", {});
      },
      editActiveTextEditor: (options) => {
        requireCapability("editor");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("editor.editActive", {
          text: opts.text === undefined ? undefined : String(opts.text),
          range: opts.range === undefined ? null : opts.range,
        });
      },
      setEditorSelection: (selection) => {
        requireCapability("editor");
        return callApi("editor.setSelection", { selection });
      },
      revealEditorLine: (line) => {
        requireCapability("editor");
        return callApi("editor.revealLine", { line });
      },
      getOpenTabs: () => {
        requireCapability("tabs");
        return callApi("tabs.list", {});
      },
      activateTab: (relativePath) => {
        requireCapability("tabs");
        return callApi("tabs.activate", { relativePath });
      },
      openWorkspaceFile: (relativePath, options) => {
        requireCapability("tabs");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("tabs.open", {
          relativePath,
          line: opts.line === undefined ? null : opts.line,
          column: opts.column === undefined ? null : opts.column,
        });
      },
      getTerminals: () => {
        requireCapability("workbench.terminals");
        return callApi("workbench.listTerminals", {});
      },
      createTerminal: async (options) => {
        requireCapability("terminal.create");
        const name =
          options && typeof options === "object" && options.name !== undefined
            ? String(options.name)
            : "";
        const info = await callApi("terminal.create", { name });
        return Object.freeze({
          id: info.id,
          name: info.name,
          shell: info.shell,
          mode: info.mode,
          sendText: (text, addNewLine) => {
            requireCapability("terminal.create");
            return callApi("terminal.sendText", {
              id: info.id,
              text: String(text),
              addNewLine: addNewLine !== false,
            });
          },
          dispose: () => {
            requireCapability("terminal.create");
            return callApi("terminal.dispose", { id: info.id });
          },
        });
      },
    }),
    languages: Object.freeze({
      DiagnosticSeverity: Object.freeze({
        Error: "error",
        Warning: "warning",
        Information: "information",
        Hint: "hint",
      }),
      CompletionItemKind: Object.freeze({
        Text: "text",
        Method: "method",
        Function: "function",
        Constructor: "constructor",
        Field: "field",
        Variable: "variable",
        Class: "class",
        Interface: "interface",
        Module: "module",
        Property: "property",
        Unit: "unit",
        Value: "value",
        Enum: "enum",
        Keyword: "keyword",
        Snippet: "snippet",
        Color: "color",
        File: "file",
        Reference: "reference",
        Folder: "folder",
        EnumMember: "enumMember",
        Constant: "constant",
        Struct: "struct",
        Event: "event",
        Operator: "operator",
        TypeParameter: "typeParameter",
      }),
      createDiagnosticCollection: (name) =>
        createDiagnosticCollection(name),
      registerCompletionItemProvider: (selector, provider, options) =>
        registerLanguageProvider("completion", selector, provider, options),
      registerHoverProvider: (selector, provider) =>
        registerLanguageProvider("hover", selector, provider),
      registerDefinitionProvider: (selector, provider) =>
        registerLanguageProvider("definition", selector, provider),
      registerSnippets: (selector, snippets) =>
        registerSnippets(selector, snippets),
      getAll: (options) => {
        requireCapability("workbench.languages");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getLanguages", {
          maxResults: opts.maxResults,
        });
      },
      get: (id) => {
        requireCapability("workbench.languages");
        return callApi("workbench.getLanguage", {
          id: String(id ?? ""),
        });
      },
      isSupported: (id) => {
        requireCapability("workbench.languages");
        return callApi("workbench.isLanguageSupported", {
          id: String(id ?? ""),
        });
      },
      getFileTypes: (options) => {
        requireCapability("workbench.languages");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getFileTypes", {
          maxResults: opts.maxResults,
        });
      },
      getFileType: (id) => {
        requireCapability("workbench.languages");
        return callApi("workbench.getFileType", {
          id: String(id ?? ""),
        });
      },
      detect: (path) => {
        requireCapability("workbench.languages");
        return callApi("workbench.detectLanguage", {
          path: String(path ?? ""),
        });
      },
      detectMany: (paths) => {
        requireCapability("workbench.languages");
        return callApi("workbench.detectLanguages", {
          paths: Array.isArray(paths)
            ? paths.map((path) => String(path ?? ""))
            : paths,
        });
      },
    }),
    tasks: Object.freeze({
      registerTaskProvider: (type, provider) =>
        registerTaskProvider(type, provider),
      getTasks: () => {
        requireCapability("workbench.tasks");
        return callApi("workbench.listTasks", {});
      },
      runTask: (label) => {
        requireCapability("workbench.tasks");
        return callApi("workbench.runTask", {
          label: String(label ?? ""),
        });
      },
      stopTask: (label) => {
        requireCapability("workbench.tasks");
        return callApi("workbench.stopTask", {
          label: String(label ?? ""),
        });
      },
      getDefinitionTypes: (options) => {
        requireCapability("workbench.taskDefinitions");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTaskDefinitionTypes", {
          maxResults: opts.maxResults,
        });
      },
      getDefinitions: (options) => {
        requireCapability("workbench.taskDefinitions");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTaskDefinitions", {
          maxResults: opts.maxResults,
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getDefinition: (label, options) => {
        requireCapability("workbench.taskDefinitions");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getTaskDefinition", {
          label: String(label ?? ""),
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getDefinitionCounts: () => {
        requireCapability("workbench.taskDefinitions");
        return callApi("workbench.getTaskDefinitionCounts", {});
      },
    }),
    debug: Object.freeze({
      registerDebugConfigurationProvider: (type, provider) =>
        registerDebugConfigurationProvider(type, provider),
      startDebugging: (relativePath, breakpoints) => {
        requireCapability("debug.start");
        return callApi("debug.start", {
          relativePath: String(relativePath),
          breakpoints: Array.isArray(breakpoints) ? breakpoints : [],
        });
      },
      stopDebugging: () => {
        requireCapability("debug.start");
        return callApi("debug.stop", {});
      },
      getSession: () => {
        requireCapability("workbench.debug");
        return callApi("workbench.getDebugSession", {});
      },
      getConfigurationTypes: (options) => {
        requireCapability("workbench.debugConfigurations");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDebugConfigurationTypes", {
          maxResults: opts.maxResults,
        });
      },
      getAdapters: (options) => {
        requireCapability("workbench.debugConfigurations");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDebugAdapters", {
          maxResults: opts.maxResults,
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getAdapter: (id, options) => {
        requireCapability("workbench.debugConfigurations");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDebugAdapter", {
          id: String(id ?? ""),
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getConfigurations: (options) => {
        requireCapability("workbench.debugConfigurations");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getDebugConfigurations", {
          maxResults: opts.maxResults,
          type: opts.type === undefined ? undefined : String(opts.type),
        });
      },
      getConfigurationCounts: () => {
        requireCapability("workbench.debugConfigurations");
        return callApi("workbench.getDebugConfigurationCounts", {});
      },
    }),
    keybindings: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.keybindings");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getKeybindings", {
          maxResults: opts.maxResults,
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      get: (key, options) => {
        requireCapability("workbench.keybindings");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getKeybinding", {
          key: String(key ?? ""),
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getFormat: () => {
        requireCapability("workbench.keybindings");
        return callApi("workbench.getKeybindingFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.keybindings");
        return callApi("workbench.getKeybindingCounts", {});
      },
    }),
    snippets: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.snippets");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getSnippets", {
          maxResults: opts.maxResults,
          language:
            opts.language === undefined
              ? undefined
              : String(opts.language),
        });
      },
      getFormat: () => {
        requireCapability("workbench.snippets");
        return callApi("workbench.getSnippetFormat", {});
      },
      getCounts: () => {
        requireCapability("workbench.snippets");
        return callApi("workbench.getSnippetCounts", {});
      },
    }),
    themes: Object.freeze({
      getColorThemes: (options) => {
        requireCapability("workbench.colorThemes");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getColorThemes", {
          maxResults: opts.maxResults,
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getColorTheme: (id, options) => {
        requireCapability("workbench.colorThemes");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getColorTheme", {
          id: String(id ?? ""),
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getColorThemeFormat: () => {
        requireCapability("workbench.colorThemes");
        return callApi("workbench.getColorThemeFormat", {});
      },
      getColorThemeCounts: () => {
        requireCapability("workbench.colorThemes");
        return callApi("workbench.getColorThemeCounts", {});
      },
      getCurrentColorTheme: () => {
        requireCapability("workbench.colorThemes");
        return callApi("workbench.getCurrentColorTheme", {});
      },
    }),
    icons: Object.freeze({
      getIconThemes: (options) => {
        requireCapability("workbench.iconThemes");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getIconThemes", {
          maxResults: opts.maxResults,
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getIconTheme: (id, options) => {
        requireCapability("workbench.iconThemes");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getIconTheme", {
          id: String(id ?? ""),
          source:
            opts.source === undefined ? undefined : String(opts.source),
        });
      },
      getIconThemeFormat: () => {
        requireCapability("workbench.iconThemes");
        return callApi("workbench.getIconThemeFormat", {});
      },
      getIconThemeCounts: () => {
        requireCapability("workbench.iconThemes");
        return callApi("workbench.getIconThemeCounts", {});
      },
      getCurrentIconTheme: () => {
        requireCapability("workbench.iconThemes");
        return callApi("workbench.getCurrentIconTheme", {});
      },
    }),
    extensions: Object.freeze({
      getSelf: () => {
        requireCapability("workbench.extensions");
        return callApi("workbench.getSelfExtension", {});
      },
      getAppInfo: () => {
        requireCapability("workbench.extensions");
        return callApi("workbench.getAppInfo", {});
      },
      getEnabled: (options) => {
        requireCapability("workbench.extensions");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getEnabledExtensions", {
          maxResults: opts.maxResults,
        });
      },
      get: (id, options) => {
        requireCapability("workbench.extensions");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getExtension", {
          id: String(id ?? ""),
          scope: opts.scope === undefined ? null : String(opts.scope),
        });
      },
    }),
    search: Object.freeze({
      search: (query, options) => {
        requireCapability("workbench.search");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.search", {
          query: String(query ?? ""),
          caseSensitive: opts.caseSensitive === true,
          regex: opts.regex === true,
          wholeWord: opts.wholeWord === true,
          maxResults: opts.maxResults,
          includePattern:
            opts.includePattern === undefined
              ? undefined
              : String(opts.includePattern),
          excludePattern:
            opts.excludePattern === undefined
              ? undefined
              : String(opts.excludePattern),
        });
      },
      findFiles: (pattern, maxResults) => {
        requireCapability("workbench.search");
        return callApi("workbench.findFiles", {
          pattern: pattern === undefined ? undefined : String(pattern),
          maxResults,
        });
      },
    }),
    problems: Object.freeze({
      getAll: (options) => {
        requireCapability("workbench.problems");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getProblems", {
          severity:
            opts.severity === undefined ? undefined : String(opts.severity),
          source:
            opts.source === undefined ? undefined : String(opts.source),
          relativePath:
            opts.relativePath === undefined
              ? undefined
              : String(opts.relativePath),
          maxResults: opts.maxResults,
        });
      },
      getCounts: () => {
        requireCapability("workbench.problems");
        return callApi("workbench.getProblemCounts", {});
      },
    }),
    git: Object.freeze({
      getStatus: () => {
        requireCapability("workbench.git");
        return callApi("workbench.getGitStatus", {});
      },
      getLog: (limit) => {
        requireCapability("workbench.git");
        return callApi("workbench.getGitLog", {
          limit: limit === undefined ? null : limit,
        });
      },
    }),
    workspace: Object.freeze({
      readFile: (relativePath) => {
        requireCapability("workspace.read");
        return callApi("workspace.readFile", {
          relativePath: String(relativePath),
        });
      },
      writeFile: (relativePath, content) => {
        requireCapability("workspace.write");
        return callApi("workspace.writeFile", {
          relativePath: String(relativePath),
          content: String(content),
        });
      },
      listFiles: () => {
        requireCapability("workspace.read");
        return callApi("workspace.listFiles", {});
      },
      getInfo: (options) => {
        requireCapability("workbench.workspace");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workbench.getWorkspaceInfo", {
          maxEntries: opts.maxEntries,
        });
      },
      getEntry: (relativePath) => {
        requireCapability("workbench.workspace");
        return callApi("workbench.getWorkspaceEntry", {
          relativePath: String(relativePath ?? ""),
        });
      },
      onDidSaveTextDocument: (handler) =>
        subscribeEvent("didSaveTextDocument", handler),
      onDidChangeFiles: (handler) =>
        subscribeEvent("didChangeFiles", handler),
      onDidCreateFiles: (handler) =>
        subscribeEvent("didCreateFiles", handler),
      onDidDeleteFiles: (handler) =>
        subscribeEvent("didDeleteFiles", handler),
      onDidRenameFiles: (handler) =>
        subscribeEvent("didRenameFiles", handler),
      onDidChangeWorkspace: (handler) =>
        subscribeEvent("didChangeWorkspace", handler),
      getConfiguration: (section) => getConfiguration(section),
      createFileSystemWatcher: (patternOrOptions) =>
        createFileSystemWatcher(patternOrOptions),
      findFiles: (pattern, maxResults) => {
        requireCapability("workspace.search");
        return callApi("workspace.findFiles", {
          pattern: pattern === undefined ? undefined : String(pattern),
          maxResults,
        });
      },
      searchText: (query, options) => {
        requireCapability("workspace.search");
        const opts =
          options && typeof options === "object" ? options : {};
        return callApi("workspace.searchText", {
          query: String(query ?? ""),
          caseSensitive: opts.caseSensitive === true,
          regex: opts.regex === true,
          maxResults: opts.maxResults,
          includePattern:
            opts.includePattern === undefined
              ? undefined
              : String(opts.includePattern),
        });
      },
    }),
  });

  const consoleShim = Object.freeze({
    log: (...args) => {
      bridge("log", JSON.stringify({ level: "log", text: args.map(String).join(" ") })).catch(() => {});
    },
    info: (...args) => {
      bridge("log", JSON.stringify({ level: "info", text: args.map(String).join(" ") })).catch(() => {});
    },
    warn: (...args) => {
      bridge("log", JSON.stringify({ level: "warn", text: args.map(String).join(" ") })).catch(() => {});
    },
    error: (...args) => {
      bridge("log", JSON.stringify({ level: "error", text: args.map(String).join(" ") })).catch(() => {});
    },
  });

  const schedule = (callback, ms, repeat) => {
    const id = nextTimerId++;
    const state = { cancelled: false };
    timers.set(id, state);
    const tick = () => {
      bridge("timer", JSON.stringify({ ms: Math.max(0, Math.min(Number(ms) || 0, ${ISOLATION_LIMITS.timerMaxMs})) })).then(
        () => {
          if (state.cancelled) return;
          try {
            callback();
          } catch (error) {
            bridge("log", JSON.stringify({ level: "error", text: String(error) })).catch(() => {});
          }
          if (repeat && !state.cancelled) tick();
          else timers.delete(id);
        },
        () => timers.delete(id),
      );
    };
    tick();
    return id;
  };
  const cancelTimer = (id) => {
    const state = timers.get(id);
    if (state) state.cancelled = true;
    timers.delete(id);
  };

  const moduleObject = { exports: {} };
  const requireShim = (name) => {
    if (name === "touwa") return touwa;
    throw new Error(
      "モジュール " + String(name) + " は拡張から読み込めません。使えるのは 'touwa' だけです。",
    );
  };

  return {
    context: Object.freeze({
      extensionId: meta.extensionId,
      apiVersion: meta.apiVersion,
      subscriptions: [],
      secrets,
    }),
    globals: {
      module: moduleObject,
      exports: moduleObject.exports,
      require: requireShim,
      touwa,
      console: consoleShim,
      setTimeout: (callback, ms) => schedule(callback, ms, false),
      clearTimeout: cancelTimer,
      setInterval: (callback, ms) => schedule(callback, ms, true),
      clearInterval: cancelTimer,
      queueMicrotask: (callback) => {
        Promise.resolve().then(callback);
      },
    },
    activate: async () => {
      const exported = moduleObject.exports;
      const activate =
        exported && typeof exported === "object"
          ? exported.activate
          : undefined;
      if (typeof activate !== "function") {
        throw new Error(
          "拡張の入口は exports.activate 関数を公開してください。",
        );
      }
      await activate(
        Object.freeze({
          extensionId: meta.extensionId,
          apiVersion: meta.apiVersion,
          subscriptions: [],
          secrets,
        }),
      );
      // 💡 activate 中の登録（コマンド・イベント購読）が Main 側へ
      // 💡 届いてから ready にし、直後のイベントを取りこぼさない。
      await Promise.all(pendingRegistrations.splice(0));
    },
    dispatchEvent: (eventType, payloadJson) => {
      const set = eventHandlers.get(eventType);
      if (!set || set.size === 0) return;
      let payload = null;
      try {
        payload = JSON.parse(payloadJson);
      } catch {
        payload = null;
      }
      for (const handler of [...set]) {
        try {
          const result = handler(Object.freeze(payload ?? {}));
          if (result && typeof result.catch === "function") {
            result.catch((error) => {
              bridge(
                "log",
                JSON.stringify({ level: "error", text: String(error) }),
              ).catch(() => {});
            });
          }
        } catch (error) {
          bridge(
            "log",
            JSON.stringify({ level: "error", text: String(error) }),
          ).catch(() => {});
        }
      }
    },
    dispatchWatcherEvent: (watcherId, kind, relativePath) => {
      const listeners = watcherHandlers.get(watcherId);
      const set = listeners ? listeners[kind] : undefined;
      if (!set || set.size === 0) return;
      for (const handler of [...set]) {
        try {
          const result = handler(
            Object.freeze({ kind, relativePath }),
          );
          if (result && typeof result.catch === "function") {
            result.catch((error) => {
              bridge(
                "log",
                JSON.stringify({ level: "error", text: String(error) }),
              ).catch(() => {});
            });
          }
        } catch (error) {
          bridge(
            "log",
            JSON.stringify({ level: "error", text: String(error) }),
          ).catch(() => {});
        }
      }
    },
    dispatchProgressCancel: (progressId) => {
      const state = progressTasks.get(progressId);
      if (!state || state.cancelled) return;
      state.cancelled = true;
      for (const listener of [...state.listeners]) {
        try {
          listener();
        } catch (error) {
          bridge(
            "log",
            JSON.stringify({ level: "error", text: String(error) }),
          ).catch(() => {});
        }
      }
      state.listeners.clear();
    },
    dispatchWebviewMessage: (panelId, messageJson) => {
      const set = webviewHandlers.get(panelId);
      if (!set || set.size === 0) return;
      let message = null;
      try {
        message = JSON.parse(messageJson);
      } catch {
        message = null;
      }
      for (const handler of [...set]) {
        try {
          const result = handler(message);
          if (result && typeof result.catch === "function") {
            result.catch((error) => {
              bridge(
                "log",
                JSON.stringify({ level: "error", text: String(error) }),
              ).catch(() => {});
            });
          }
        } catch (error) {
          bridge(
            "log",
            JSON.stringify({ level: "error", text: String(error) }),
          ).catch(() => {});
        }
      }
    },
    deactivate: async () => {
      const exported = moduleObject.exports;
      const deactivate =
        exported && typeof exported === "object"
          ? exported.deactivate
          : undefined;
      if (typeof deactivate === "function") await deactivate();
      for (const state of timers.values()) state.cancelled = true;
      timers.clear();
      handlers.clear();
      eventHandlers.clear();
      progressTasks.clear();
      webviewHandlers.clear();
      watcherHandlers.clear();
      languageHandlers.clear();
      taskHandlers.clear();
      debugConfigurationHandlers.clear();
    },
    dispatchProvidedWorkRequest: async (kind, providerId) => {
      const handlers =
        kind === "tasks" ? taskHandlers : debugConfigurationHandlers;
      const handler = handlers.get(providerId);
      if (!handler) {
        throw new Error("プロバイダーが登録されていません。");
      }
      const result = await handler();
      return JSON.stringify(result ?? null);
    },
    dispatchLanguageRequest: async (providerId, requestJson) => {
      const handler = languageHandlers.get(providerId);
      if (!handler) {
        throw new Error("言語機能プロバイダーが登録されていません。");
      }
      const request = JSON.parse(requestJson);
      const document = Object.freeze({
        relativePath: request.relativePath,
        languageId: request.languageId,
        lineText: request.lineText,
        word: request.word,
      });
      const position = Object.freeze({
        line: request.line,
        column: request.column,
      });
      const result = await handler(document, position);
      return JSON.stringify(result ?? null);
    },
    invoke: async (command, argsJson) => {
      const handler = handlers.get(command);
      if (!handler) {
        throw new Error("コマンドが登録されていません: " + command);
      }
      const args = JSON.parse(argsJson);
      const result = await handler(...(Array.isArray(args) ? args : []));
      return JSON.stringify(result ?? null);
    },
  };
};
`;

type BootstrapResult = {
  globals: Record<string, unknown>;
  activate: () => Promise<void>;
  deactivate: () => Promise<void>;
  dispatchEvent: (eventType: string, payloadJson: string) => void;
  dispatchProgressCancel: (progressId: number) => void;
  dispatchWebviewMessage: (panelId: string, messageJson: string) => void;
  dispatchWatcherEvent: (
    watcherId: string,
    kind: string,
    relativePath: string,
  ) => void;
  invoke: (command: string, argsJson: string) => Promise<string>;
  dispatchLanguageRequest: (
    providerId: string,
    requestJson: string,
  ) => Promise<string>;
  dispatchProvidedWorkRequest: (
    kind: string,
    providerId: string,
  ) => Promise<string>;
};

let bootstrap: BootstrapResult | null = null;
let nextApiRequestId = 1;
const pendingApi = new Map<
  number,
  { resolve: (value: string) => void; reject: (error: Error) => void }
>();

function send(message: Record<string, unknown>): void {
  process.send?.(message);
}

/** 💡 拡張から Main への API 呼び出し。結果は JSON 文字列で受け取る。 */
function bridge(method: string, argsJson: string): Promise<string> {
  const requestId = nextApiRequestId;
  nextApiRequestId += 1;
  return new Promise((resolve, reject) => {
    pendingApi.set(requestId, { resolve, reject });
    send({ type: "api", requestId, method, argsJson });
  });
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function handleInit(init: HostInit): Promise<void> {
  const stat = statSync(init.entryPath);
  if (!stat.isFile() || stat.size > MAX_ENTRY_BYTES) {
    throw new Error("拡張の入口ファイルが大きすぎるか、ファイルではありません。");
  }
  const code = readFileSync(init.entryPath, "utf8");
  const context = vm.createContext(Object.create(null), {
    name: `touwa-extension:${init.extensionId}`,
    codeGeneration: { strings: false, wasm: false },
  });
  new vm.Script(BOOTSTRAP_SOURCE, { filename: "touwa-bootstrap.js" }).runInContext(
    context,
  );
  const factory = (
    context as { __touwaBootstrap?: unknown }
  ).__touwaBootstrap as (
    bridgeFn: typeof bridge,
    metaJson: string,
  ) => BootstrapResult;
  delete (context as { __touwaBootstrap?: unknown }).__touwaBootstrap;
  bootstrap = factory(
    bridge,
    JSON.stringify({
      extensionId: init.extensionId,
      apiVersion: init.apiVersion,
      capabilities: init.capabilities,
      declaredCommands: init.declaredCommands,
    }),
  );
  const globals = bootstrap.globals;
  // 💡 touwa / console / タイマーはグローバルとして置く（拡張側の
  // 💡 `const touwa = require("touwa")` と衝突しない形）。
  const sandbox = context as Record<string, unknown>;
  sandbox.touwa = globals.touwa;
  sandbox.console = globals.console;
  sandbox.setTimeout = globals.setTimeout;
  sandbox.clearTimeout = globals.clearTimeout;
  sandbox.setInterval = globals.setInterval;
  sandbox.clearInterval = globals.clearInterval;
  sandbox.queueMicrotask = globals.queueMicrotask;
  const wrapper = new vm.Script(
    "(function (module, exports, require) {\n" + code + "\n})",
    { filename: init.entryPath },
  ).runInContext(context) as (...args: unknown[]) => void;
  wrapper(globals.module, globals.exports, globals.require);
  await bootstrap.activate();
  send({ type: "ready" });
}

process.on("message", (message: HostMessage) => {
  if (message.type === "apiResponse") {
    const pending = pendingApi.get(message.requestId);
    if (!pending) return;
    pendingApi.delete(message.requestId);
    if (message.ok) pending.resolve(message.resultJson);
    else pending.reject(new Error(message.error ?? "API 呼び出しに失敗しました。"));
    return;
  }
  if (message.type === "init") {
    handleInit(message).catch((error: unknown) => {
      send({ type: "fatal", error: errorText(error) });
      process.exitCode = 1;
      setTimeout(() => process.exit(1), ISOLATION_LIMITS.fatalExitDelayMs).unref();
    });
    return;
  }
  if (message.type === "event") {
    bootstrap?.dispatchEvent(message.eventType, message.payloadJson);
    return;
  }
  if (message.type === "watcherEvent") {
    bootstrap?.dispatchWatcherEvent(
      message.watcherId,
      message.kind,
      message.relativePath,
    );
    return;
  }
  if (message.type === "progressCancel") {
    bootstrap?.dispatchProgressCancel(message.progressId);
    return;
  }
  if (message.type === "webviewMessage") {
    bootstrap?.dispatchWebviewMessage(message.panelId, message.messageJson);
    return;
  }
  if (message.type === "languageRequest") {
    const current = bootstrap;
    if (current === null) {
      send({
        type: "languageResult",
        requestId: message.requestId,
        ok: false,
        resultJson: "null",
        error: "拡張が起動していません。",
      });
      return;
    }
    current
      .dispatchLanguageRequest(message.providerId, message.requestJson)
      .then(
        (resultJson) =>
          send({
            type: "languageResult",
            requestId: message.requestId,
            ok: true,
            resultJson,
            error: null,
          }),
        (error: unknown) =>
          send({
            type: "languageResult",
            requestId: message.requestId,
            ok: false,
            resultJson: "null",
            error: errorText(error),
          }),
      );
    return;
  }
  if (message.type === "providedWorkRequest") {
    const current = bootstrap;
    if (current === null) {
      send({
        type: "providedWorkResult",
        requestId: message.requestId,
        ok: false,
        resultJson: "null",
        error: "拡張が起動していません。",
      });
      return;
    }
    current
      .dispatchProvidedWorkRequest(message.kind, message.providerId)
      .then(
        (resultJson) =>
          send({
            type: "providedWorkResult",
            requestId: message.requestId,
            ok: true,
            resultJson,
            error: null,
          }),
        (error: unknown) =>
          send({
            type: "providedWorkResult",
            requestId: message.requestId,
            ok: false,
            resultJson: "null",
            error: errorText(error),
          }),
      );
    return;
  }
  if (message.type === "invoke") {
    const current = bootstrap;
    if (current === null) {
      send({
        type: "invokeResult",
        requestId: message.requestId,
        ok: false,
        resultJson: "null",
        error: "拡張が起動していません。",
      });
      return;
    }
    current.invoke(message.command, message.argsJson).then(
      (resultJson) =>
        send({
          type: "invokeResult",
          requestId: message.requestId,
          ok: true,
          resultJson,
          error: null,
        }),
      (error: unknown) =>
        send({
          type: "invokeResult",
          requestId: message.requestId,
          ok: false,
          resultJson: "null",
          error: errorText(error),
        }),
    );
    return;
  }
  if (message.type === "deactivate") {
    const current = bootstrap;
    bootstrap = null;
    const finish = (): void => process.exit(0);
    if (current === null) {
      finish();
      return;
    }
    current.deactivate().then(finish, finish);
    setTimeout(finish, ISOLATION_LIMITS.deactivateExitGraceMs).unref();
  }
});
