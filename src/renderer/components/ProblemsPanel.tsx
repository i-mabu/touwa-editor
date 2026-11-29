// 🩺 Problems pane.
//
// Merges the on-demand `tsc` check (auto-run when the pane mounts,
// re-run with the button) with the diagnostics the language server
// keeps publishing while files are open. Clicking a positioned
// entry jumps to it in the editor.

import { useEffect, useRef, useState } from "react";
import type { Diagnostic, DiagnosticsResult } from "./types.ts";

type ProblemsPanelProps = {
  lspDiagnostics: Map<string, Diagnostic[]>;
  onRunDiagnostics: () => Promise<DiagnosticsResult>;
  onJumpTo: (relativePath: string, line: number, column: number) => void;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function ProblemsPanel({
  lspDiagnostics,
  onRunDiagnostics,
  onJumpTo,
}: ProblemsPanelProps) {
  const [result, setResult] = useState<DiagnosticsResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const startedRef = useRef(false);

  const run = async (): Promise<void> => {
    setRunning(true);
    setError(null);
    try {
      setResult(await onRunDiagnostics());
    } catch (runError) {
      setError(errorMessage(runError));
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const merged: Diagnostic[] = [
    ...(result?.diagnostics ?? []),
    ...[...lspDiagnostics.values()].flat(),
  ];
  const errors = merged.filter((entry) => entry.severity === "error").length;
  const warnings = merged.length - errors;

  return (
    <div className="problems-panel">
      <div className="pane-header">
        <span>PROBLEMS</span>
        <span className="pane-actions">
          <button onClick={() => void run()} disabled={running}>
            再チェック
          </button>
        </span>
      </div>
      <p className="info-text">
        エラー {errors} ・ 警告 {warnings}
      </p>
      {result !== null && !result.available && result.reason && (
        <p className="info-text">{result.reason}</p>
      )}
      {error && <p className="error-text">{error}</p>}
      <div className="problem-list">
        {merged.map((diagnostic, position) => {
          const label = `${diagnostic.relativePath}:${diagnostic.line}:${diagnostic.column}`;
          const body = (
            <>
              <span
                className={
                  diagnostic.severity === "error"
                    ? "problem-severity error"
                    : "problem-severity warning"
                }
              >
                {diagnostic.severity === "error" ? "エラー" : "警告"}
              </span>
              <span className="problem-location">{label}</span>
              <span className="problem-message">{diagnostic.message}</span>
              <span className="muted">
                {diagnostic.code} ({diagnostic.source})
              </span>
            </>
          );
          return diagnostic.line > 0 ? (
            <button
              key={`${label}:${diagnostic.code}:${position}`}
              className="problem-row"
              onClick={() =>
                onJumpTo(
                  diagnostic.relativePath,
                  diagnostic.line,
                  diagnostic.column,
                )
              }
            >
              {body}
            </button>
          ) : (
            <div
              key={`${label}:${diagnostic.code}:${position}`}
              className="problem-row static"
            >
              {body}
            </div>
          );
        })}
        {merged.length === 0 && (
          <p className="empty-note">問題はありません</p>
        )}
      </div>
      <p className="hint-text">
        開いているファイルは言語サーバー（LSP）が常時チェックします。「再チェック」はワークスペース全体を
        tsc で検査します。
      </p>
    </div>
  );
}
