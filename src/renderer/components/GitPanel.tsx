// 🌿 Source control pane.
//
// 💡 Shows the porcelain-v2 status grouped into staged / changed /
// ignored, with per-file stage, unstage and discard actions, a
// commit form for the staged set, fetch / pull (fast-forward
// only) / push buttons and the recent commit log. All git work
// happens in Main; this pane renders its results.

import { useCallback, useEffect, useRef, useState } from "react";
import type { GitCommit, GitStatus, GitStatusEntry } from "./types.ts";

type GitPanelProps = {
  onLoadStatus: () => Promise<GitStatus>;
  onLoadLog: (limit: number) => Promise<GitCommit[]>;
  onOpenFile: (relativePath: string) => void;
  onStage: (paths: string[]) => Promise<GitStatus>;
  onUnstage: (paths: string[]) => Promise<GitStatus>;
  onDiscard: (paths: string[]) => Promise<GitStatus>;
  onCommit: (message: string) => Promise<GitStatus>;
  onFetch: () => Promise<GitStatus>;
  onPull: () => Promise<GitStatus>;
  onPush: () => Promise<GitStatus>;
};

const LOG_LIMIT = 30;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function badgeFor(entry: GitStatusEntry): {
  letter: string;
  className: string;
} {
  if (entry.kind === "untracked")
    return { letter: "U", className: "untracked" };
  if (entry.kind === "unmerged") return { letter: "!", className: "unmerged" };
  if (entry.kind === "renamed") return { letter: "R", className: "renamed" };
  if (entry.kind === "ignored") return { letter: "I", className: "ignored" };
  const code =
    entry.indexStatus !== " " && entry.indexStatus !== "."
      ? entry.indexStatus
      : entry.worktreeStatus;
  if (code === "A") return { letter: "A", className: "added" };
  if (code === "D") return { letter: "D", className: "deleted" };
  return { letter: "M", className: "modified" };
}

export function GitPanel({
  onLoadStatus,
  onLoadLog,
  onOpenFile,
  onStage,
  onUnstage,
  onDiscard,
  onCommit,
  onFetch,
  onPull,
  onPush,
}: GitPanelProps) {
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [log, setLog] = useState<GitCommit[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const startedRef = useRef(false);

  const refresh = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const [nextStatus, nextLog] = await Promise.all([
        onLoadStatus(),
        onLoadLog(LOG_LIMIT),
      ]);
      setStatus(nextStatus);
      setLog(nextLog);
    } catch (loadError) {
      setError(errorMessage(loadError));
    }
  }, [onLoadStatus, onLoadLog]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void refresh();
  }, [refresh]);

  const act = async (
    action: () => Promise<GitStatus>,
    after?: () => void,
  ): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setStatus(await action());
      setLog(await onLoadLog(LOG_LIMIT));
      after?.();
    } catch (actionError) {
      setError(errorMessage(actionError));
    } finally {
      setBusy(false);
    }
  };

  const staged =
    status?.entries.filter(
      (entry) =>
        entry.kind !== "untracked" &&
        entry.kind !== "ignored" &&
        entry.indexStatus !== " " &&
        entry.indexStatus !== ".",
    ) ?? [];
  const changed =
    status?.entries.filter(
      (entry) =>
        entry.kind === "untracked" ||
        entry.kind === "unmerged" ||
        (entry.worktreeStatus !== " " &&
          entry.worktreeStatus !== "." &&
          !(
            entry.indexStatus !== " " &&
            entry.indexStatus !== "." &&
            entry.worktreeStatus === " "
          )),
    ) ?? [];
  const ignored =
    status?.entries.filter((entry) => entry.kind === "ignored") ?? [];

  const renderRow = (entry: GitStatusEntry, section: "staged" | "changed") => {
    const badge = badgeFor(entry);
    return (
      <div key={`${section}:${entry.relativePath}`} className="git-row">
        <span className={`git-badge ${badge.className}`}>{badge.letter}</span>
        <button
          className="git-path"
          onClick={() => onOpenFile(entry.relativePath)}
        >
          {entry.relativePath}
        </button>
        {section === "staged" ? (
          <button
            title="アンステージ"
            disabled={busy}
            onClick={() => void act(() => onUnstage([entry.relativePath]))}
          >
            −
          </button>
        ) : (
          <>
            <button
              title="ステージ"
              disabled={busy}
              onClick={() => void act(() => onStage([entry.relativePath]))}
            >
              +
            </button>
            {entry.kind === "tracked" || entry.kind === "renamed" ? (
              <button
                title="変更を破棄"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      `「${entry.relativePath}」への変更を破棄します。元に戻せません。よろしいですか？`,
                    )
                  ) {
                    void act(() => onDiscard([entry.relativePath]));
                  }
                }}
              >
                ↩
              </button>
            ) : null}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="git-panel">
      <div className="pane-header">
        <span>SOURCE CONTROL</span>
        <span className="pane-actions">
          <button onClick={() => void refresh()} disabled={busy}>
            更新
          </button>
          <button onClick={() => void act(onFetch)} disabled={busy}>
            フェッチ
          </button>
          <button onClick={() => void act(onPull)} disabled={busy}>
            プル
          </button>
          <button onClick={() => void act(onPush)} disabled={busy}>
            プッシュ
          </button>
        </span>
      </div>
      {status !== null && !status.isRepository && (
        <p className="info-text">
          このフォルダーは Git リポジトリではありません。
        </p>
      )}
      {status?.isRepository && (
        <>
          <p className="info-text">
            ブランチ: {status.branch ?? "（不明）"}
            {status.ahead > 0 && <span> ↑{status.ahead}</span>}
            {status.behind > 0 && <span> ↓{status.behind}</span>}
          </p>
          <label className="field-label" htmlFor="git-message">
            コミットメッセージ
          </label>
          <textarea
            id="git-message"
            className="text-input"
            rows={3}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button
            className="wide-button"
            disabled={busy || staged.length === 0 || message.trim() === ""}
            onClick={() =>
              void act(
                () => onCommit(message),
                () => setMessage(""),
              )
            }
          >
            コミット（ステージ済み {staged.length} 件）
          </button>
        </>
      )}
      {error && <p className="error-text">{error}</p>}
      {status?.isRepository && (
        <>
          <h3 className="section-title">ステージ済み</h3>
          {staged.length === 0 && <p className="empty-note">なし</p>}
          {staged.map((entry) => renderRow(entry, "staged"))}
          <h3 className="section-title">変更</h3>
          {changed.length === 0 && <p className="empty-note">なし</p>}
          {changed.map((entry) => renderRow(entry, "changed"))}
          {ignored.length > 0 && (
            <>
              <h3 className="section-title">無視</h3>
              {ignored.map((entry) => {
                const badge = badgeFor(entry);
                return (
                  <div
                    key={`ignored:${entry.relativePath}`}
                    className="git-row"
                  >
                    <span className={`git-badge ${badge.className}`}>
                      {badge.letter}
                    </span>
                    <span className="git-path static">
                      {entry.relativePath}
                    </span>
                  </div>
                );
              })}
            </>
          )}
          <h3 className="section-title">最近のコミット</h3>
          {log.length === 0 && <p className="empty-note">なし</p>}
          {log.map((commit) => (
            <div key={commit.hash} className="git-log-row">
              <span className="git-hash">{commit.shortHash}</span>
              <span className="git-subject">{commit.subject}</span>
              <span className="muted">{commit.authorName}</span>
            </div>
          ))}
        </>
      )}
      <p className="hint-text">
        プルは fast-forward のみです。認証はお使いの Git の設定（SSH
        キーやクレデンシャルヘルパー）を使います。
      </p>
    </div>
  );
}
