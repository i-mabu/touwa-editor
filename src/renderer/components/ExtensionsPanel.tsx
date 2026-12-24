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
};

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
}: ExtensionsPanelProps) {
  const [result, setResult] = useState<ExtensionsListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<
    ExtensionNotification[]
  >([]);
  const [outputByExtension, setOutputByExtension] = useState<
    Record<string, ExtensionOutputChannel[]>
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
