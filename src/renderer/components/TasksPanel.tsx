// ✅ Tasks pane.
//
// 💡 Lists the tasks declared in .touwa/tasks.json and runs them on
// demand. Tasks never run automatically; output, exit code and
// timeout state are shown per run. The running task can be stopped
// from its row; the result then shows that it was stopped.

import { useEffect, useRef, useState } from "react";
import { displayErrorMessage } from "../state/error-message.ts";
import type {
  ExtensionProvidedTask,
  ExtensionTaskProvidersChange,
  TaskRunResult,
  TaskStopResult,
  TasksListResult,
} from "./types.ts";

type TasksPanelProps = {
  hasWorkspace: boolean;
  onOpenFolder: () => void;
  onListTasks: () => Promise<TasksListResult>;
  onRunTask: (label: string) => Promise<TaskRunResult>;
  onStopTask: (label: string) => Promise<TaskStopResult>;
  onListExtensionTasks: () => Promise<ExtensionProvidedTask[]>;
  onRunExtensionTask: (
    task: ExtensionProvidedTask,
  ) => Promise<TaskRunResult>;
  onStopExtensionTask: (task: ExtensionProvidedTask) => Promise<boolean>;
  onTaskProvidersChange: (
    callback: (event: ExtensionTaskProvidersChange) => void,
  ) => () => void;
};

function extensionTaskKey(task: ExtensionProvidedTask): string {
  return `${task.scope}:${task.extensionId}:${task.id}`;
}

export function TasksPanel({
  hasWorkspace,
  onOpenFolder,
  onListTasks,
  onRunTask,
  onStopTask,
  onListExtensionTasks,
  onRunExtensionTask,
  onStopExtensionTask,
  onTaskProvidersChange,
}: TasksPanelProps) {
  const [list, setList] = useState<TasksListResult | null>(null);
  const [results, setResults] = useState<Map<string, TaskRunResult>>(new Map());
  const [running, setRunning] = useState<string | null>(null);
  const [stopping, setStopping] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [extensionTasks, setExtensionTasks] = useState<
    ExtensionProvidedTask[]
  >([]);
  const [extensionResults, setExtensionResults] = useState<
    Map<string, TaskRunResult>
  >(new Map());
  const [runningExtension, setRunningExtension] = useState<string | null>(
    null,
  );
  const [stoppingExtension, setStoppingExtension] = useState<string | null>(
    null,
  );
  const startedRef = useRef(false);

  const reload = async (): Promise<void> => {
    setError(null);
    if (hasWorkspace) {
      try {
        setList(await onListTasks());
      } catch (loadError) {
        setError(displayErrorMessage(loadError));
      }
    } else {
      setList(null);
    }
    try {
      setExtensionTasks(await onListExtensionTasks());
    } catch {
      setExtensionTasks([]);
    }
  };

  useEffect(() => {
    // 💡 ワークスペースが開かれたら一覧を読み直す。
    if (hasWorkspace || !startedRef.current) {
      startedRef.current = true;
      void reload();
    }
    const off = onTaskProvidersChange(() => {
      void onListExtensionTasks()
        .then(setExtensionTasks)
        .catch(() => setExtensionTasks([]));
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasWorkspace]);

  const run = async (label: string): Promise<void> => {
    if (running !== null) return;
    setRunning(label);
    setError(null);
    try {
      const result = await onRunTask(label);
      setResults((current) => new Map(current).set(label, result));
    } catch (runError) {
      setError(displayErrorMessage(runError));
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
      setError(displayErrorMessage(stopError));
      setStopping(null);
    }
  };

  const runExtension = async (task: ExtensionProvidedTask): Promise<void> => {
    const key = extensionTaskKey(task);
    if (running !== null || runningExtension !== null) return;
    setRunningExtension(key);
    setError(null);
    try {
      const result = await onRunExtensionTask(task);
      setExtensionResults((current) => new Map(current).set(key, result));
    } catch (runError) {
      setError(displayErrorMessage(runError));
    } finally {
      setRunningExtension(null);
      setStoppingExtension(null);
    }
  };

  const stopExtension = async (
    task: ExtensionProvidedTask,
  ): Promise<void> => {
    const key = extensionTaskKey(task);
    if (runningExtension !== key || stoppingExtension !== null) return;
    setStoppingExtension(key);
    try {
      const stopped = await onStopExtensionTask(task);
      if (!stopped) setStoppingExtension(null);
    } catch (stopError) {
      setError(displayErrorMessage(stopError));
      setStoppingExtension(null);
    }
  };

  return (
    <div className="tasks-panel">
      <div className="pane-header">
        <span>TASKS</span>
        <span className="pane-actions">
          <button onClick={() => void reload()} disabled={!hasWorkspace}>
            再読み込み
          </button>
        </span>
      </div>
      {!hasWorkspace && (
        <>
          <p className="empty-note">
            フォルダーが開かれていません。タスクを見るにはワークスペースを開いてください。
          </p>
          <button className="wide-button" onClick={onOpenFolder}>
            フォルダーを開く
          </button>
        </>
      )}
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
                  disabled={running !== null || runningExtension !== null}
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
      {extensionTasks.length > 0 && (
        <>
          <h3 className="section-title">拡張のタスク</h3>
          {extensionTasks.map((task) => {
            const key = extensionTaskKey(task);
            const result = extensionResults.get(key);
            return (
              <div key={key} className="task-block">
                <div className="task-row">
                  <div className="task-meta">
                    <span className="task-label">{task.label}</span>
                    <span className="muted">
                      {task.type} ・ {task.extensionId}
                      {task.detail ? ` ・ ${task.detail}` : ""}
                    </span>
                  </div>
                  {runningExtension === key ? (
                    <button
                      disabled={stoppingExtension === key}
                      onClick={() => void stopExtension(task)}
                    >
                      {stoppingExtension === key ? "停止中…" : "■ 停止"}
                    </button>
                  ) : (
                    <button
                      disabled={
                        running !== null || runningExtension !== null
                      }
                      onClick={() => void runExtension(task)}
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
        </>
      )}
      <p className="hint-text">
        タスクは自動では実行されません。定義は .touwa/tasks.json
        を編集して「再読み込み」で反映します。拡張のタスクは、アプリが決めた形（tasks.json
        参照・npm スクリプト・node / python
        ファイル）だけが表示されます。
      </p>
    </div>
  );
}
