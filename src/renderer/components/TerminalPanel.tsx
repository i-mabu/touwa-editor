// 💡 ⌨️ Terminal pane.
//
// 💡 One shell session per mount, started by Main in the workspace
// root. With a PTY the shell behaves interactively (key input is
// forwarded as-is and the shell echoes); without one, the pane
// falls back to line-based pipes and echoes locally. Output is
// kept to the most recent 200,000 characters.

import { useEffect, useRef, useState } from "react";
import { displayErrorMessage } from "../state/error-message.ts";
import type {
  TerminalDataEvent,
  TerminalExitEvent,
  TerminalStartResult,
} from "./types.ts";

type TerminalPanelProps = {
  hasWorkspace: boolean;
  onOpenFolder: () => void;
  onStart: () => Promise<TerminalStartResult>;
  onWrite: (id: string, data: string) => Promise<boolean>;
  onKill: (id: string) => Promise<boolean>;
  onData: (callback: (event: TerminalDataEvent) => void) => () => void;
  onExit: (callback: (event: TerminalExitEvent) => void) => () => void;
};

const MAX_OUTPUT_CHARS = 200_000;

export function TerminalPanel({
  hasWorkspace,
  onOpenFolder,
  onStart,
  onWrite,
  onKill,
  onData,
  onExit,
}: TerminalPanelProps) {
  const [output, setOutput] = useState("");
  const [line, setLine] = useState("");
  const [session, setSession] = useState<TerminalStartResult | null>(null);
  const [exited, setExited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<TerminalStartResult | null>(null);
  const outputRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    const append = (text: string): void => {
      setOutput((current) => {
        const next = current + text;
        return next.length > MAX_OUTPUT_CHARS
          ? next.slice(next.length - MAX_OUTPUT_CHARS)
          : next;
      });
    };
    const offData = onData((event) => {
      if (sessionRef.current && event.id !== sessionRef.current.id) return;
      append(event.text);
    });
    const offExit = onExit((event) => {
      if (sessionRef.current && event.id !== sessionRef.current.id) return;
      setExited(true);
      append(
        `\n[セッションが終了しました（コード ${event.exitCode ?? "—"}）]\n`,
      );
    });
    let cancelled = false;
    // 💡 ワークスペース未オープン時はシェルを開始せず案内表示にする。
    if (!hasWorkspace) {
      setSession(null);
      setExited(false);
      setError(null);
    }
    if (hasWorkspace) {
      void onStart()
        .then((started) => {
          if (cancelled) {
            void onKill(started.id);
            return;
          }
          setSession(started);
        })
        .catch((startError: unknown) => {
          if (!cancelled) setError(displayErrorMessage(startError));
        });
    }
    return () => {
      cancelled = true;
      offData();
      offExit();
      if (sessionRef.current) void onKill(sessionRef.current.id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasWorkspace]);

  useEffect(() => {
    const element = outputRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [output]);

  const submit = (): void => {
    if (!session || exited) return;
    if (session.mode === "pty") {
      void onWrite(session.id, `${line}\r`);
    } else {
      setOutput((current) => current + `${line}\n`);
      void onWrite(session.id, `${line}\n`);
    }
    setLine("");
  };

  return (
    <div className="terminal-panel">
      <div className="pane-header">
        <span>TERMINAL</span>
        <span className="pane-actions">
          {session?.mode === "pty" && !exited && (
            <button
              title="Ctrl+C を送信"
              onClick={() => void onWrite(session.id, "\x03")}
            >
              ^C
            </button>
          )}
          {session && !exited && (
            <button
              title="セッションを終了"
              onClick={() => void onKill(session.id)}
            >
              ■
            </button>
          )}
        </span>
      </div>
      {session && (
        <p className="info-text">
          {session.shell}（{session.mode === "pty" ? "PTY" : "パイプ"}モード）
        </p>
      )}
      {!hasWorkspace && (
        <>
          <p className="empty-note">
            フォルダーが開かれていません。ターミナルを使うにはワークスペースを開いてください。
          </p>
          <button className="wide-button" onClick={onOpenFolder}>
            フォルダーを開く
          </button>
        </>
      )}
      {error && <p className="error-text">{error}</p>}
      <pre ref={outputRef} className="terminal-output">
        {output}
      </pre>
      <div className="terminal-input-row">
        <span className="terminal-prompt">&gt;</span>
        <input
          className="text-input"
          value={line}
          disabled={!session || exited}
          onChange={(event) => setLine(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
        />
      </div>
      <p className="hint-text">
        {session?.mode === "pty"
          ? "PTY モードでは対話的なシェルが使えます（^C ボタンで割り込み）。"
          : "パイプモードでは1行ずつコマンドを送ります。フルスクリーンの TUI アプリは使えません。"}
      </p>
    </div>
  );
}
