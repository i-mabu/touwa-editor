// 🧩 Extensions pane.
//
// 💡 Lists the extensions detected in the user extensions folder and
// in <workspace>/.touwa/extensions. Detection only: manifests are
// validated and their declared commands and capabilities shown,
// but no extension code is ever executed.

import { useEffect, useRef, useState } from "react";
import type { ExtensionsListResult } from "./types.ts";

type ExtensionsPanelProps = {
  onList: () => Promise<ExtensionsListResult>;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function ExtensionsPanel({ onList }: ExtensionsPanelProps) {
  const [result, setResult] = useState<ExtensionsListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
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

  return (
    <div className="extensions-panel">
      <div className="pane-header">
        <span>EXTENSIONS</span>
        <span className="pane-actions">
          <button onClick={() => void reload()}>再読み込み</button>
        </span>
      </div>
      {error && <p className="error-text">{error}</p>}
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
            <span className="extension-scope">
              {extension.scope === "user" ? "ユーザー" : "ワークスペース"}
            </span>
          </div>
          <p className="muted">{extension.id}</p>
          {extension.description && <p>{extension.description}</p>}
          {!extension.compatible && (
            <p className="error-text">
              このバージョンの Touwa Editor と互換性がありません
            </p>
          )}
          {extension.commands.length > 0 && (
            <ul className="extension-commands">
              {extension.commands.map((command) => (
                <li key={command.command}>
                  {command.title}
                  <span className="muted"> ({command.command})</span>
                </li>
              ))}
            </ul>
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
      <p className="hint-text">
        現在のバージョンでは拡張機能の検出と情報表示のみを行い、拡張コードの実行はしません。
      </p>
    </div>
  );
}
