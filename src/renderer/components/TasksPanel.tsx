// ✅ Tasks pane.
//
// 💡 Lists the tasks declared in .touwa/tasks.json and runs them on
// demand. Tasks never run automatically; output, exit code and
// timeout state are shown per run. The running task can be stopped
// from its row; the result then shows that it was stopped.

import { useEffect, useRef, useState } from "react";
import type {
  TaskRunResult,
  TaskStopResult,
  TasksListResult,
} from "./types.ts";

type TasksPanelProps = {
  onListTasks: () => Promise<TasksListResult>;
  onRunTask: (label: string) => Promise<TaskRunResult>;
  onStopTask: (label: string) => Promise<TaskStopResult>;
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function TasksPanel({
  onListTasks,
  onRunTask,
  onStopTask,
}: TasksPanelProps) {
  const [list, setList] = useState<TasksListResult | null>(null);
  const [results, setResults] = useState<Map<string, TaskRunResult>>(new Map());
  const [running, setRunning] = useState<string | null>(null);
  const [stopping, setStopping] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  const reload = async (): Promise<void> => {
    setError(null);
    try {
      setList(await onListTasks());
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

  const run = async (label: string): Promise<void> => {
    if (running !== null) return;
    setRunning(label);
    setError(null);
    try {
      const result = await onRunTask(label);
      setResults((current) => new Map(current).set(label, result));
    } catch (runError) {
      setError(errorMessage(runError));
    } finally {
      setRunning(null);
      setStopping(null);
    }
  };

  const stop = async (label: string): Promise<void> => {
    if (running !== label || stopping !== null) return;
    setStopping(label);
    try {
      const result = await onStopTask(label);
      if (!result.stopped) setStopping(null);
    } catch (stopError) {
      setError(errorMessage(stopError));
      setStopping(null);
    }
  };

  return (
    <div className="tasks-panel">
      <div className="pane-header">
        <span>TASKS</span>
        <span className="pane-actions">
          <button onClick={() => void reload()}>再読み込み</button>
        </span>
      </div>
      {list?.error && <p className="error-text">{list.error}</p>}
      {error && <p className="error-text">{error}</p>}
      {list !== null && list.tasks.length === 0 && !list.error && (
        <p className="empty-note">
          .touwa/tasks.json にタスクが定義されていません
        </p>
      )}
      {list?.tasks.map((task) => {
        const result = results.get(task.label);
        return (
          <div key={task.label} className="task-block">
            <div className="task-row">
              <div className="task-meta">
                <span className="task-label">{task.label}</span>
                <span className="muted">
                  {task.command} {task.args.join(" ")}
                </span>
              </div>
              {running === task.label ? (
                <button
                  disabled={stopping === task.label}
                  onClick={() => void stop(task.label)}
                >
                  {stopping === task.label ? "停止中…" : "■ 停止"}
                </button>
              ) : (
                <button
                  disabled={running !== null}
                  onClick={() => void run(task.label)}
                >
                  ▶ 実行
                </button>
              )}
            </div>
            {result && (
              <div className="task-result">
                <p className="info-text">
                  {result.stopped
                    ? "停止しました"
                    : result.timedOut
                      ? "タイムアウトしました"
                      : `終了コード ${result.exitCode ?? "—"}`}
                  {result.signal ? `（シグナル ${result.signal}）` : ""} ・{" "}
                  {(result.durationMs / 1000).toFixed(1)}秒
                </p>
                {result.stdout && (
                  <pre className="task-output">{result.stdout}</pre>
                )}
                {result.stderr && (
                  <pre className="task-output stderr">{result.stderr}</pre>
                )}
              </div>
            )}
          </div>
        );
      })}
      <p className="hint-text">
        タスクは自動では実行されません。定義は .touwa/tasks.json
        を編集して「再読み込み」で反映します。
      </p>
    </div>
  );
}
