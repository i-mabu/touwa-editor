// 🐛 Debug pane (RUN AND DEBUG).
//
// 🎨 Starts the built-in Node.js debugger (.js/.mjs/.cjs/.ts/.mts),
// a detected known adapter (Python/debugpy, Go/dlv), or an external
// adapter declared in .touwa/debug.json. Shows the
// call stack, lazily loaded variables, the breakpoint list and
// the debuggee's output. Execution control goes through Main,
// which owns the single debug session.

import { useEffect, useRef, useState } from "react";
import type {
  DebugAdapterStatus,
  DebugOutputEvent,
  DebugStateEvent,
  DebugVariable,
  ExtensionDebugConfigurationProvidersChange,
  ExtensionProvidedDebugConfiguration,
} from "./types.ts";
import { isDebuggablePath } from "./types.ts";

type DebugPanelProps = {
  activePath: string | null;
  onStart: (script: string) => Promise<void>;
  onAdapters: () => Promise<DebugAdapterStatus[]>;
  onStop: () => Promise<void>;
  onResume: () => Promise<void>;
  onStepOver: () => Promise<void>;
  onStepInto: () => Promise<void>;
  onStepOut: () => Promise<void>;
  onPause: () => Promise<void>;
  onState: (callback: (event: DebugStateEvent) => void) => () => void;
  onOutput: (callback: (event: DebugOutputEvent) => void) => () => void;
  onFrameVariables: (frameIndex: number) => Promise<DebugVariable[]>;
  onVariables: (variablesReference: number) => Promise<DebugVariable[]>;
  breakpoints: Map<string, number[]>;
  onOpenFile: (relativePath: string, line: number) => void;
  onListExtensionDebugConfigurations: () => Promise<
    ExtensionProvidedDebugConfiguration[]
  >;
  onStartExtensionDebugConfiguration: (
    configuration: ExtensionProvidedDebugConfiguration,
  ) => Promise<void>;
  onDebugConfigurationProvidersChange: (
    callback: (
      event: ExtensionDebugConfigurationProvidersChange,
    ) => void,
  ) => () => void;
};

type SessionStatus = "idle" | "running" | "paused" | "terminated";

const MAX_OUTPUT_CHARS = 50_000;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function statusLabel(status: SessionStatus, reason?: string): string {
  switch (status) {
    case "idle":
      return "未開始";
    case "running":
      return "実行中";
    case "paused":
      return reason ? `停止中（${reason}）` : "停止中";
    case "terminated":
      return "終了";
  }
}

function VariableRows({
  variables,
  depth,
  onVariables,
}: {
  variables: DebugVariable[];
  depth: number;
  onVariables: (variablesReference: number) => Promise<DebugVariable[]>;
}) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [children, setChildren] = useState<Map<number, DebugVariable[]>>(
    new Map(),
  );

  const toggle = (variable: DebugVariable): void => {
    const reference = variable.variablesReference;
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(reference)) next.delete(reference);
      else next.add(reference);
      return next;
    });
    if (!children.has(reference)) {
      void onVariables(reference)
        .then((loaded) =>
          setChildren((current) => new Map(current).set(reference, loaded)),
        )
        .catch(() => undefined);
    }
  };

  return (
    <>
      {variables.map((variable, position) => (
        <div key={`${variable.name}:${position}`}>
          <div
            className="variable-row"
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            onClick={() => {
              if (variable.variablesReference > 0) toggle(variable);
            }}
          >
            <span className="variable-name">{variable.name}</span>
            <span className="variable-value">{variable.value}</span>
            <span className="muted">{variable.type}</span>
          </div>
          {variable.variablesReference > 0 &&
            expanded.has(variable.variablesReference) && (
              <VariableRows
                variables={children.get(variable.variablesReference) ?? []}
                depth={depth + 1}
                onVariables={onVariables}
              />
            )}
        </div>
      ))}
    </>
  );
}

export function DebugPanel({
  activePath,
  onStart,
  onAdapters,
  onStop,
  onResume,
  onStepOver,
  onStepInto,
  onStepOut,
  onPause,
  onState,
  onOutput,
  onFrameVariables,
  onVariables,
  breakpoints,
  onOpenFile,
  onListExtensionDebugConfigurations,
  onStartExtensionDebugConfiguration,
  onDebugConfigurationProvidersChange,
}: DebugPanelProps) {
  const [script, setScript] = useState("");
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [reason, setReason] = useState<string | undefined>(undefined);
  const [frames, setFrames] = useState<NonNullable<DebugStateEvent["frames"]>>(
    [],
  );
  const [variables, setVariables] = useState<DebugVariable[]>([]);
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adapters, setAdapters] = useState<DebugAdapterStatus[]>([]);
  const [extensionConfigurations, setExtensionConfigurations] = useState<
    ExtensionProvidedDebugConfiguration[]
  >([]);
  const statusRef = useRef<SessionStatus>("idle");
  statusRef.current = status;

  // 💡 Prefill the script from the active editor while no session runs.
  useEffect(() => {
    if (
      (status === "idle" || status === "terminated") &&
      activePath !== null &&
      isDebuggablePath(activePath)
    ) {
      setScript(activePath);
    }
  }, [activePath, status]);

  useEffect(() => {
    const offState = onState((event) => {
      setStatus(event.status);
      setReason(event.reason);
      if (event.status === "paused") {
        setFrames(event.frames ?? []);
        if (event.frames && event.frames.length > 0) {
          void onFrameVariables(event.frames[0].id)
            .then(setVariables)
            .catch(() => setVariables([]));
        } else {
          setVariables([]);
        }
      } else {
        if (event.status === "terminated") {
          setFrames([]);
          setVariables([]);
        }
      }
    });
    const offOutput = onOutput((event) => {
      setOutput((current) => {
        const next = current + event.text;
        return next.length > MAX_OUTPUT_CHARS
          ? next.slice(next.length - MAX_OUTPUT_CHARS)
          : next;
      });
    });
    return () => {
      offState();
      offOutput();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 💡 Adapter detection is stat-only in Main; refresh on mount.
  useEffect(() => {
    void onAdapters()
      .then(setAdapters)
      .catch(() => setAdapters([]));
    const reloadConfigurations = (): void => {
      void onListExtensionDebugConfigurations()
        .then(setExtensionConfigurations)
        .catch(() => setExtensionConfigurations([]));
    };
    reloadConfigurations();
    const off = onDebugConfigurationProvidersChange(reloadConfigurations);
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const guard = (action: () => Promise<void>): void => {
    setError(null);
    void action().catch((actionError: unknown) =>
      setError(errorMessage(actionError)),
    );
  };

  const active = status === "running" || status === "paused";
  const breakpointEntries = [...breakpoints.entries()]
    .map(([relativePath, lines]) =>
      lines.map((line) => ({ relativePath, line })),
    )
    .flat()
    .sort(
      (a, b) => a.relativePath.localeCompare(b.relativePath) || a.line - b.line,
    );

  return (
    <div className="debug-panel">
      <div className="pane-header">
        <span>RUN AND DEBUG</span>
      </div>
      <label className="field-label" htmlFor="debug-script">
        スクリプト
      </label>
      <input
        id="debug-script"
        className="text-input"
        value={script}
        disabled={active}
        onChange={(event) => setScript(event.target.value)}
        placeholder="例: src/main.js"
      />
      <div className="button-row">
        <button
          disabled={active || script.trim() === ""}
          onClick={() => guard(() => onStart(script.trim()))}
        >
          ▶ 開始
        </button>
        <button disabled={!active} onClick={() => guard(onStop)}>
          ■ 停止
        </button>
        <button disabled={status !== "paused"} onClick={() => guard(onResume)}>
          再開
        </button>
        <button disabled={status !== "running"} onClick={() => guard(onPause)}>
          一時停止
        </button>
        <button
          disabled={status !== "paused"}
          onClick={() => guard(onStepOver)}
        >
          オーバー
        </button>
        <button
          disabled={status !== "paused"}
          onClick={() => guard(onStepInto)}
        >
          イン
        </button>
        <button disabled={status !== "paused"} onClick={() => guard(onStepOut)}>
          アウト
        </button>
      </div>
      <p className="info-text">状態: {statusLabel(status, reason)}</p>
      {adapters.length > 0 && (
        <>
          <h3 className="section-title">ADAPTERS</h3>
          {adapters.map((adapter) => (
            <div
              key={adapter.id}
              className="variable-row"
              title={adapter.hint}
            >
              <span className="variable-name">{adapter.label}</span>
              <span className="muted">{adapter.extensions.join(" ")}</span>
              <span className="muted">
                {adapter.detectedCommand !== null
                  ? adapter.mode === "auto"
                    ? `検出: ${adapter.detectedCommand}`
                    : `検出: ${adapter.detectedCommand}（手動定義）`
                  : "未検出"}
              </span>
            </div>
          ))}
        </>
      )}
      {extensionConfigurations.length > 0 && (
        <>
          <h3 className="section-title">拡張のデバッグ構成</h3>
          {extensionConfigurations.map((configuration) => (
            <div
              key={`${configuration.scope}:${configuration.extensionId}:${configuration.id}`}
              className="task-row"
            >
              <div className="task-meta">
                <span className="task-label">{configuration.name}</span>
                <span className="muted">
                  {configuration.type} ・ {configuration.program} ・{" "}
                  {configuration.extensionId}
                  {configuration.detail
                    ? ` ・ ${configuration.detail}`
                    : ""}
                </span>
              </div>
              <button
                disabled={active}
                onClick={() =>
                  guard(() =>
                    onStartExtensionDebugConfiguration(configuration),
                  )
                }
              >
                ▶ 開始
              </button>
            </div>
          ))}
        </>
      )}
      {error && <p className="error-text">{error}</p>}

      <h3 className="section-title">CALL STACK</h3>
      {frames.length === 0 && <p className="empty-note">なし</p>}
      {frames.map((frame) => (
        <button
          key={frame.id}
          className="frame-row"
          onClick={() => {
            void onFrameVariables(frame.id)
              .then(setVariables)
              .catch(() => setVariables([]));
            if (frame.relativePath !== "") {
              onOpenFile(frame.relativePath, frame.line);
            }
          }}
        >
          <span>{frame.name}</span>
          <span className="muted">
            {frame.relativePath !== ""
              ? `${frame.relativePath}:${frame.line}`
              : ""}
          </span>
        </button>
      ))}

      <h3 className="section-title">VARIABLES</h3>
      {variables.length === 0 && <p className="empty-note">なし</p>}
      <VariableRows variables={variables} depth={0} onVariables={onVariables} />

      <h3 className="section-title">BREAKPOINTS</h3>
      {breakpointEntries.length === 0 && <p className="empty-note">なし</p>}
      {breakpointEntries.map((entry) => (
        <button
          key={`${entry.relativePath}:${entry.line}`}
          className="frame-row"
          onClick={() => onOpenFile(entry.relativePath, entry.line)}
        >
          <span>{entry.relativePath}</span>
          <span className="muted">{entry.line}</span>
        </button>
      ))}

      <h3 className="section-title">OUTPUT</h3>
      <pre className="debug-output">{output}</pre>
      <p className="hint-text">
        .js / .mjs / .cjs / .ts / .mts は内蔵の Node.js
        デバッガー、Python（debugpy）と Go（dlv）は検出できれば自動で実行します。それ以外の拡張子は
        .touwa/debug.json でアダプターを定義すると実行できます。ブレークポイントはエディターの左端（ガター）をクリックして切り替えます。
      </p>
    </div>
  );
}
