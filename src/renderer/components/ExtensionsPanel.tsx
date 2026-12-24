// 🧩 Extensions pane.
//
// 💡 Lists the extensions detected in the user extensions folder and
// in <workspace>/.touwa/extensions. Extension code runs only after
// the user explicitly enables an extension here; it then executes
// in a separate Extension Host process, never in the renderer.

import { useEffect, useRef, useState } from "react";
import type {
  ExtensionNotification,
  ExtensionOutputChange,
  ExtensionOutputChannel,
  ExtensionTreeItem,
  ExtensionTreeView,
  ExtensionTreeViewChange,
  ExtensionWebviewChange,
  ExtensionWebviewMessage,
  ExtensionWebviewPanel,
  ExtensionsListResult,
} from "./types.ts";

type ExtensionsPanelProps = {
  onList: () => Promise<ExtensionsListResult>;
  onSetEnabled: (
    scope: "user" | "workspace",
    id: string,
    enabled: boolean,
  ) => Promise<ExtensionsListResult>;
  onRunCommand: (
    scope: "user" | "workspace",
    id: string,
    command: string,
  ) => Promise<unknown>;
  onNotification: (
    callback: (event: ExtensionNotification) => void,
  ) => () => void;
  onNotificationResult: (
    notificationId: number,
    actionIndex: number | null,
  ) => Promise<boolean>;
  onOutputChange: (
    callback: (event: ExtensionOutputChange) => void,
  ) => () => void;
  onTreeViewChange: (
    callback: (event: ExtensionTreeViewChange) => void,
  ) => () => void;
  onRunTreeItem: (
    scope: "user" | "workspace",
    id: string,
    viewId: string,
    itemId: string,
  ) => Promise<unknown>;
  onWebviewChange: (
    callback: (event: ExtensionWebviewChange) => void,
  ) => () => void;
  onWebviewMessage: (
    callback: (event: ExtensionWebviewMessage) => void,
  ) => () => void;
  onWebviewMessageFromPanel: (
    scope: "user" | "workspace",
    id: string,
    panelId: string,
    message: unknown,
  ) => Promise<boolean>;
};

// 💡 ツリー項目を再帰表示する。開閉は画面側だけの状態で、
// 💡 クリックで実行できるのは項目に結び付いた宣言済みコマンドだけ。
function ExtensionTreeItems({
  items,
  depth,
  expandedKeys,
  onToggle,
  onRun,
}: {
  items: ExtensionTreeItem[];
  depth: number;
  expandedKeys: ReadonlySet<string>;
  onToggle: (key: string, expanded: boolean) => void;
  onRun: (item: ExtensionTreeItem) => void;
}) {
  return (
    <ul className="extension-tree-items">
      {items.map((item) => {
        const key = `${depth}:${item.id}`;
        const expanded = expandedKeys.has(key)
          ? !item.expanded
          : item.expanded;
        return (
          <li key={item.id} className="extension-tree-item">
            <span className="extension-tree-row">
              {item.children.length > 0 ? (
                <button
                  className="extension-tree-toggle"
                  aria-expanded={expanded}
                  onClick={() => onToggle(key, expanded)}
                >
                  {expanded ? "▾" : "▸"}
                </button>
              ) : (
                <span className="extension-tree-toggle" />
              )}
              {item.command !== null ? (
                <button
                  className="extension-tree-label"
                  title={item.tooltip || item.command}
                  onClick={() => onRun(item)}
                >
                  {item.label}
                </button>
              ) : (
                <span
                  className="extension-tree-label"
                  title={item.tooltip || undefined}
                >
                  {item.label}
                </span>
              )}
              {item.description && (
                <span className="muted">{item.description}</span>
              )}
            </span>
            {expanded && item.children.length > 0 && (
              <ExtensionTreeItems
                items={item.children}
                depth={depth + 1}
                expandedKeys={expandedKeys}
                onToggle={onToggle}
                onRun={onRun}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// 💡 互換状態を利用者向けの短い表示へ変換する。
function compatibilityLabel(
  status: ExtensionsListResult["extensions"][number]["compatibilityStatus"],
): string {
  switch (status) {
    case "compatible":
      return "互換";
    case "legacy":
      return "従来形式";
    case "incompatible":
      return "互換なし";
  }
}

export function ExtensionsPanel({
  onList,
  onSetEnabled,
  onRunCommand,
  onNotification,
  onNotificationResult,
  onOutputChange,
  onTreeViewChange,
  onRunTreeItem,
  onWebviewChange,
  onWebviewMessage,
  onWebviewMessageFromPanel,
}: ExtensionsPanelProps) {
  const [result, setResult] = useState<ExtensionsListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<
    ExtensionNotification[]
  >([]);
  const [outputByExtension, setOutputByExtension] = useState<
    Record<string, ExtensionOutputChannel[]>
  >({});
  const [treeViewsByExtension, setTreeViewsByExtension] = useState<
    Record<string, ExtensionTreeView[]>
  >({});
  const [treeToggledKeys, setTreeToggledKeys] = useState<
    Record<string, ReadonlySet<string>>
  >({});
  const [webviewByExtension, setWebviewByExtension] = useState<
    Record<string, ExtensionWebviewPanel[]>
  >({});
  // 💡 iframe の実体はキー（scope:id:panelId）で引けるように保持し、
  // 💡 拡張からのメッセージ転送と送信元の照合に使う。
  const webviewFramesRef = useRef<
    Record<
      string,
      {
        element: HTMLIFrameElement | null;
        scope: "user" | "workspace";
        id: string;
        panelId: string;
      }
    >
  >({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const startedRef = useRef(false);

  const reload = async (): Promise<void> => {
    setError(null);
    try {
      setResult(await onList());
    } catch (loadError) {
      setError(errorMessage(loadError));
    }
  };

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () =>
      onNotification((event) => {
        setNotifications((current) => [event, ...current].slice(0, 20));
      }),
    [onNotification],
  );

  useEffect(
    () =>
      onOutputChange((event) => {
        setOutputByExtension((current) => ({
          ...current,
          [`${event.scope}:${event.extensionId}`]: event.channels,
        }));
      }),
    [onOutputChange],
  );

  useEffect(
    () =>
      onTreeViewChange((event) => {
        setTreeViewsByExtension((current) => ({
          ...current,
          [`${event.scope}:${event.extensionId}`]: event.views,
        }));
      }),
    [onTreeViewChange],
  );

  useEffect(
    () =>
      onWebviewChange((event) => {
        setWebviewByExtension((current) => ({
          ...current,
          [`${event.scope}:${event.extensionId}`]: event.panels,
        }));
      }),
    [onWebviewChange],
  );

  // 💡 拡張からのメッセージは、対象パネルの iframe へだけ転送する。
  useEffect(
    () =>
      onWebviewMessage((event) => {
        const frame =
          webviewFramesRef.current[
            `${event.scope}:${event.extensionId}:${event.panelId}`
          ]?.element;
        frame?.contentWindow?.postMessage(
          { __touwaWebview: true, message: event.message },
          "*",
        );
      }),
    [onWebviewMessage],
  );

  // 💡 Webview からのメッセージは、送信元 iframe が登録済みのものと
  // 💡 一致し、印つきの形である場合だけ Main へ渡す（検証は Main 側）。
  useEffect(() => {
    const listener = (event: MessageEvent): void => {
      const data = event.data as
        | { __touwaWebview?: unknown; message?: unknown }
        | null;
      if (
        data === null ||
        typeof data !== "object" ||
        data.__touwaWebview !== true
      ) {
        return;
      }
      for (const frame of Object.values(webviewFramesRef.current)) {
        if (
          frame.element === null ||
          frame.element.contentWindow !== event.source
        ) {
          continue;
        }
        void onWebviewMessageFromPanel(
          frame.scope,
          frame.id,
          frame.panelId,
          data.message ?? null,
        ).catch(() => {});
        return;
      }
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [onWebviewMessageFromPanel]);

  // 💡 ツリー項目のクリックは Main 側で宣言済みコマンドだけを実行する。
  const runTreeItem = async (
    scope: "user" | "workspace",
    id: string,
    viewId: string,
    item: ExtensionTreeItem,
  ): Promise<void> => {
    setError(null);
    try {
      const value = await onRunTreeItem(scope, id, viewId, item.id);
      if (value !== null && value !== undefined) {
        setNotifications((current) =>
          [
            {
              id: 0,
              extensionId: id,
              scope,
              severity: "information" as const,
              message: String(value),
              actions: [],
            },
            ...current,
          ].slice(0, 20),
        );
      }
    } catch (runError) {
      setError(errorMessage(runError));
    }
  };

  // 💡 通知ボタンは Main 側で宣言済みコマンドだけを実行する。
  const answerNotification = async (
    notification: ExtensionNotification,
    actionIndex: number | null,
  ): Promise<void> => {
    setNotifications((current) =>
      current.filter((entry) => entry !== notification),
    );
    if (notification.id === 0) return;
    setError(null);
    try {
      await onNotificationResult(notification.id, actionIndex);
    } catch (answerError) {
      setError(errorMessage(answerError));
    }
  };

  // 💡 有効化・無効化は明示操作のみ。既定では拡張コードは実行されない。
  const toggleEnabled = async (
    scope: "user" | "workspace",
    id: string,
    enabled: boolean,
  ): Promise<void> => {
    setBusyKey(`${scope}:${id}`);
    setError(null);
    try {
      setResult(await onSetEnabled(scope, id, enabled));
    } catch (toggleError) {
      setError(errorMessage(toggleError));
      await reload();
    } finally {
      setBusyKey(null);
    }
  };

  const runCommand = async (
    scope: "user" | "workspace",
    id: string,
    command: string,
  ): Promise<void> => {
    setError(null);
    try {
      const value = await onRunCommand(scope, id, command);
      if (value !== null && value !== undefined) {
        setNotifications((current) =>
          [
            {
              id: 0,
              extensionId: id,
              scope,
              severity: "information" as const,
              message: String(value),
              actions: [],
            },
            ...current,
          ].slice(0, 20),
        );
      }
    } catch (runError) {
      setError(errorMessage(runError));
    }
  };

  return (
    <div className="extensions-panel">
      <div className="pane-header">
        <span>EXTENSIONS</span>
        <span className="pane-actions">
          <button onClick={() => void reload()}>再読み込み</button>
        </span>
      </div>
      {error && <p className="error-text">{error}</p>}
      {result !== null && (
        <p className="info-text extension-api-summary">
          拡張API v{result.extensionApiVersion} / Touwa Editor v
          {result.appVersion}
        </p>
      )}
      {result !== null && result.extensions.length === 0 && (
        <p className="empty-note">拡張機能は見つかりませんでした</p>
      )}
      {result?.extensions.map((extension) => (
        <div
          key={`${extension.scope}:${extension.id}`}
          className="extension-card"
        >
          <div className="extension-head">
            <span className="extension-name">{extension.displayName}</span>
            <span className="extension-version">v{extension.version}</span>
            <span
              className={`extension-compatibility extension-compatibility-${extension.compatibilityStatus}`}
            >
              {compatibilityLabel(extension.compatibilityStatus)}
            </span>
            <span className="extension-scope">
              {extension.scope === "user" ? "ユーザー" : "ワークスペース"}
            </span>
          </div>
          <p className="muted">{extension.id}</p>
          {extension.description && <p>{extension.description}</p>}
          <p className="info-text">
            拡張API要件: {extension.apiVersionRequirement ?? "未指定（従来形式）"}
            {" / "}本体要件: {extension.engineRequirement ?? "未指定"}
          </p>
          {extension.compatibilityStatus === "legacy" && (
            <p className="hint-text">
              apiVersion が未指定のため従来形式として扱います。新しい拡張では
              apiVersion の明示を推奨します。
            </p>
          )}
          {extension.compatibilityIssues.map((issue) => (
            <p key={issue} className="error-text">
              {issue}
            </p>
          ))}
          {extension.commands.length > 0 && (
            <ul className="extension-commands">
              {extension.commands.map((command) => (
                <li key={command.command}>
                  {command.title}
                  <span className="muted"> ({command.command})</span>
                  {extension.host.registeredCommands.includes(
                    command.command,
                  ) && (
                    <button
                      onClick={() =>
                        void runCommand(
                          extension.scope,
                          extension.id,
                          command.command,
                        )
                      }
                    >
                      実行
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="info-text">
            状態:{" "}
            {extension.host.running
              ? "実行中"
              : extension.host.enabled
                ? "有効（停止中）"
                : "無効"}
            <button
              disabled={
                busyKey === `${extension.scope}:${extension.id}` ||
                (!extension.host.enabled &&
                  (!extension.compatible ||
                    extension.unknownCapabilities.length > 0 ||
                    extension.main === null))
              }
              onClick={() =>
                void toggleEnabled(
                  extension.scope,
                  extension.id,
                  !extension.host.enabled,
                )
              }
            >
              {extension.host.enabled ? "無効化" : "有効化"}
            </button>
          </p>
          {extension.host.error && (
            <p className="error-text">{extension.host.error}</p>
          )}
          {extension.host.terminals.length > 0 && (
            <p className="info-text">
              ターミナル:{" "}
              {extension.host.terminals
                .map(
                  (terminal) =>
                    `${terminal.name}（${terminal.shell} / ${terminal.mode}）`,
                )
                .join(", ")}
            </p>
          )}
          {extension.host.statusBarItems.length > 0 && (
            <p className="muted">
              ステータスバー:{" "}
              {extension.host.statusBarItems
                .map(
                  (item) =>
                    (item.text || "（空）") +
                    (item.command ? `（クリック: ${item.command}）` : ""),
                )
                .join(" / ")}
            </p>
          )}
          {extension.host.progressItems.length > 0 && (
            <p className="muted">
              進捗表示:{" "}
              {extension.host.progressItems
                .map(
                  (item) =>
                    (item.title || "進捗") +
                    (item.percent !== null
                      ? ` ${Math.round(item.percent)}%`
                      : "") +
                    (item.cancelled ? "（キャンセル中）" : ""),
                )
                .join(" / ")}
            </p>
          )}
          {(
            outputByExtension[`${extension.scope}:${extension.id}`] ??
            extension.host.outputChannels
          )
            .filter((channel) => channel.visible || channel.text !== "")
            .map((channel) => (
              <div key={channel.id} className="extension-output">
                <p className="muted">出力: {channel.name}</p>
                <pre className="extension-logs">{channel.text}</pre>
              </div>
            ))}
          {(
            treeViewsByExtension[`${extension.scope}:${extension.id}`] ??
            extension.host.treeViews
          )
            .filter((view) => view.visible)
            .map((view) => {
              const viewKey = `${extension.scope}:${extension.id}:${view.id}`;
              return (
                <div key={view.id} className="extension-tree">
                  <p className="muted">ツリー: {view.title}</p>
                  {view.items.length === 0 ? (
                    <p className="empty-note">項目はありません</p>
                  ) : (
                    <ExtensionTreeItems
                      items={view.items}
                      depth={0}
                      expandedKeys={
                        treeToggledKeys[viewKey] ?? new Set<string>()
                      }
                      onToggle={(key) =>
                        setTreeToggledKeys((current) => {
                          const next = new Set(current[viewKey] ?? []);
                          if (next.has(key)) next.delete(key);
                          else next.add(key);
                          return { ...current, [viewKey]: next };
                        })
                      }
                      onRun={(item) =>
                        void runTreeItem(
                          extension.scope,
                          extension.id,
                          view.id,
                          item,
                        )
                      }
                    />
                  )}
                </div>
              );
            })}
          {(
            webviewByExtension[`${extension.scope}:${extension.id}`] ??
            extension.host.webviewPanels
          )
            .filter((panel) => panel.visible)
            .map((panel) => {
              const frameKey = `${extension.scope}:${extension.id}:${panel.id}`;
              return (
                <div key={panel.id} className="extension-webview">
                  <p className="muted">Webview: {panel.title}</p>
                  {/* 💡 allow-scripts のみ。不透明オリジンで親 DOM・
                      localStorage・Node へは触れず、外部リソースは
                      Main が組み込んだ CSP で遮断される。 */}
                  <iframe
                    ref={(element) => {
                      webviewFramesRef.current[frameKey] = {
                        element,
                        scope: extension.scope,
                        id: extension.id,
                        panelId: panel.id,
                      };
                    }}
                    className="extension-webview-frame"
                    title={panel.title}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    srcDoc={panel.document}
                  />
                </div>
              );
            })}
          {extension.host.diagnosticCollections.length > 0 && (
            <p className="muted">
              診断情報:{" "}
              {extension.host.diagnosticCollections
                .map(
                  (collection) =>
                    `${collection.name} ${collection.diagnostics.length}件`,
                )
                .join(" / ")}
              （Problems に表示）
            </p>
          )}
          {extension.host.fileWatchers.length > 0 && (
            <p className="muted">
              ファイル監視:{" "}
              {extension.host.fileWatchers
                .map((watcher) => watcher.pattern)
                .join(" / ")}
            </p>
          )}
          {extension.host.languageProviders.length > 0 && (
            <p className="muted">
              言語機能:{" "}
              {extension.host.languageProviders
                .map(
                  (provider) =>
                    `${
                      provider.kind === "completion"
                        ? "補完"
                        : provider.kind === "hover"
                          ? "ホバー"
                          : "定義"
                    }（${provider.languages.join(", ")}）`,
                )
                .join(" / ")}
            </p>
          )}
          {extension.host.taskProviders.length > 0 && (
            <p className="muted">
              タスク:{" "}
              {extension.host.taskProviders
                .map((provider) => provider.type)
                .join(" / ")}
              （タスクパネルに表示）
            </p>
          )}
          {extension.host.debugConfigurationProviders.length > 0 && (
            <p className="muted">
              デバッグ構成:{" "}
              {extension.host.debugConfigurationProviders
                .map((provider) => provider.type)
                .join(" / ")}
              （デバッグパネルに表示）
            </p>
          )}
          {extension.host.snippetRegistrations.length > 0 && (
            <p className="muted">
              スニペット:{" "}
              {extension.host.snippetRegistrations
                .map(
                  (registration) =>
                    `${registration.languages.join(", ")} ${registration.snippets.length}件`,
                )
                .join(" / ")}
            </p>
          )}
          {extension.host.keybindingRegistrations.length > 0 && (
            <p className="muted">
              キーバインド:{" "}
              {extension.host.keybindingRegistrations
                .flatMap((registration) => registration.bindings)
                .map((binding) => `${binding.key} → ${binding.command}`)
                .join(" / ")}
            </p>
          )}
          {extension.host.colorThemeRegistrations.length > 0 && (
            <p className="muted">
              カラーテーマ:{" "}
              {extension.host.colorThemeRegistrations
                .flatMap((registration) => registration.themes)
                .map((theme) => theme.label)
                .join(" / ")}
              （設定で選択）
            </p>
          )}
          {extension.host.iconThemeRegistrations.length > 0 && (
            <p className="muted">
              ファイルアイコンテーマ:{" "}
              {extension.host.iconThemeRegistrations
                .flatMap((registration) => registration.themes)
                .map((theme) => theme.label)
                .join(" / ")}
              （設定で選択）
            </p>
          )}
          {extension.host.eventSubscriptions.length > 0 && (
            <p className="muted">
              購読中イベント: {extension.host.eventSubscriptions.join(", ")}
            </p>
          )}
          {extension.host.debugging && (
            <p className="info-text">デバッグセッション実行中（拡張から開始）</p>
          )}
          {extension.host.logs.length > 0 && (
            <pre className="extension-logs">
              {extension.host.logs.slice(-10).join("\n")}
            </pre>
          )}
          <p className="info-text">
            権限:{" "}
            {extension.capabilities.length > 0
              ? extension.capabilities.join(", ")
              : "なし"}
          </p>
          {extension.unknownCapabilities.length > 0 && (
            <p className="error-text">
              未知の権限: {extension.unknownCapabilities.join(", ")}
            </p>
          )}
        </div>
      ))}
      {result !== null && result.errors.length > 0 && (
        <>
          <h3 className="section-title">読み込みエラー</h3>
          {result.errors.map((loadError, position) => (
            <p key={position} className="error-text">
              {loadError}
            </p>
          ))}
        </>
      )}
      {notifications.length > 0 && (
        <>
          <h3 className="section-title">拡張からの通知</h3>
          {notifications.map((notification, position) => (
            <div
              key={`${notification.id}-${position}`}
              className={`extension-notification extension-notification-${notification.severity}`}
            >
              <p className="info-text">
                {notification.extensionId}: {notification.message}
              </p>
              <span className="extension-notification-actions">
                {notification.actions.map((action, actionIndex) => (
                  <button
                    key={`${action.command}-${actionIndex}`}
                    onClick={() =>
                      void answerNotification(notification, actionIndex)
                    }
                  >
                    {action.title}
                  </button>
                ))}
                <button
                  onClick={() => void answerNotification(notification, null)}
                >
                  閉じる
                </button>
              </span>
            </div>
          ))}
        </>
      )}
      <p className="hint-text">
        拡張コードは既定では実行されません。「有効化」を押した拡張だけが、専用の
        Extension Host プロセスで、宣言した権限の範囲内でのみ実行されます。
      </p>
    </div>
  );
}
