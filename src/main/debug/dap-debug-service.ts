// 🐛 External DAP adapter debug service.
//
// 💡 Drives a Debug Adapter Protocol server (registered in
// .touwa/debug.json) through the standard session sequence —
// initialize, launch, setBreakpoints, configurationDone — and maps
// its stopped/stackTrace/scopes/variables answers to the same
// shapes the built-in Node.js debugger produces, so the Debug panel
// works identically for both backends.

import path from "node:path";
import { DEBUG_EXECUTION_LIMITS } from "../../shared/debug-execution-info.ts";
import { SessionManager } from "../process/session-manager.ts";
import { assertExistingWorkspacePath } from "../workspace/path-security.ts";
import { DapClient } from "./dap-client.ts";
import type { DebugAdapterDef } from "./debug-config.ts";
import type {
  DebugBreakpoint,
  DebugFrame,
  DebugHandlers,
  DebugVariable,
} from "./debug-service.ts";

const MAX_VARIABLES = DEBUG_EXECUTION_LIMITS.variablesPerScope;
const STACK_LEVELS = DEBUG_EXECUTION_LIMITS.stackLevels;
const INITIALIZED_GRACE_MS = DEBUG_EXECUTION_LIMITS.initializedGraceMs;

/** 💡 Converts an adapter source path to a workspace-relative path. */
export function sourcePathToRelative(root: string, sourcePath: string): string {
  if (typeof sourcePath !== "string" || sourcePath === "") return "";
  const relative = path.relative(path.resolve(root), sourcePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return "";
  return relative.split(path.sep).join("/");
}

/** 💡 Maps one DAP variable; null when it has no usable name. */
export function mapDapVariable(raw: unknown): DebugVariable | null {
  if (typeof raw !== "object" || raw === null) return null;
  const variable = raw as {
    name?: unknown;
    value?: unknown;
    type?: unknown;
    variablesReference?: unknown;
  };
  if (typeof variable.name !== "string" || variable.name === "") return null;
  return {
    name: variable.name,
    value:
      typeof variable.value === "string"
        ? variable.value
        : variable.value === undefined || variable.value === null
          ? ""
          : String(variable.value),
    type: typeof variable.type === "string" ? variable.type : "",
    variablesReference:
      typeof variable.variablesReference === "number"
        ? variable.variablesReference
        : 0,
  };
}

type RawStackFrame = {
  id: number;
  name: string;
  sourcePath: string;
  line: number;
  column: number;
};

export class DapDebugService {
  private readonly sessions: SessionManager;
  private client: DapClient | null = null;
  private root = "";
  private handlers: DebugHandlers | null = null;
  private threadId: number | null = null;
  private frames: RawStackFrame[] = [];
  private readonly desiredBreakpoints = new Map<string, number[]>();
  private terminated = false;
  private stoppedChain: Promise<void> = Promise.resolve();

  constructor(sessions: SessionManager = new SessionManager()) {
    this.sessions = sessions;
  }

  get running(): boolean {
    return this.client !== null && !this.terminated;
  }

  async start(
    root: string,
    adapter: DebugAdapterDef,
    relativePath: string,
    breakpoints: DebugBreakpoint[],
    handlers: DebugHandlers,
  ): Promise<void> {
    if (this.client !== null) {
      if (!this.terminated) {
        throw new Error("A debug session is already running.");
      }
      // 💡 A terminated session that was never stopped is cleaned up
      // before the new one starts.
      await this.stop();
    }
    const absolute = await assertExistingWorkspacePath(root, relativePath);
    this.root = root;
    this.handlers = handlers;
    this.terminated = false;
    this.threadId = null;
    this.frames = [];
    this.desiredBreakpoints.clear();
    for (const breakpoint of breakpoints) {
      const lines = this.desiredBreakpoints.get(breakpoint.relativePath) ?? [];
      lines.push(breakpoint.line);
      this.desiredBreakpoints.set(breakpoint.relativePath, lines);
    }

    const client = new DapClient(this.sessions);
    this.client = client;
    client.onEvent("stopped", (body) => {
      // 💡 Stopped events are handled one at a time, in arrival order.
      this.stoppedChain = this.stoppedChain.then(() =>
        this.handleStopped(body),
      );
    });
    client.onEvent("terminated", () => {
      this.finishSession();
    });
    client.onEvent("output", (body) => {
      if (typeof body.output === "string") {
        handlers.onOutput(
          body.category === "stderr" ? "stderr" : "stdout",
          body.output,
        );
      }
    });

    try {
      await client.start({
        command: adapter.command,
        args: adapter.args,
        cwd: root,
      });
      const initialize = await client.request("initialize", {
        clientID: "touwa-editor",
        adapterID: adapter.id,
        pathFormat: "path",
        linesStartAt1: true,
        columnsStartAt1: true,
        supportsRunInTerminalRequest: false,
      });
      if (!initialize.success) {
        throw new Error(initialize.message ?? "DAP initialize failed.");
      }
      const initialized = new Promise<void>((resolvePromise) => {
        const off = client.onEvent("initialized", () => {
          off();
          resolvePromise();
        });
        setTimeout(resolvePromise, INITIALIZED_GRACE_MS).unref();
      });
      const launch = await client.request("launch", {
        ...(adapter.launch ?? {}),
        program: absolute,
        cwd: root,
        stopOnEntry: false,
      });
      if (!launch.success) {
        throw new Error(launch.message ?? "DAP launch failed.");
      }
      await initialized;
      for (const [file, lines] of this.desiredBreakpoints) {
        await this.applyBreakpoints(file, lines);
      }
      try {
        await client.request("configurationDone", {});
      } catch {
        // ⚙️ configurationDone is best-effort; some adapters omit it.
      }
      handlers.onState({ status: "running" });
    } catch (error) {
      await client.stop().catch(() => undefined);
      this.client = null;
      throw error;
    }
  }

  private async handleStopped(body: Record<string, unknown>): Promise<void> {
    if (this.client === null) return;
    if (typeof body.threadId === "number") {
      this.threadId = body.threadId;
    }
    if (this.threadId === null) {
      try {
        const threads = await this.client.request("threads", {});
        const list = (threads.body?.threads ?? []) as { id?: unknown }[];
        const first = list.find((thread) => typeof thread.id === "number");
        if (first) this.threadId = first.id as number;
      } catch {
        // 💡 Without a thread there is nothing to show.
      }
    }
    if (this.threadId === null) return;
    let frames: DebugFrame[] = [];
    try {
      const trace = await this.client.request("stackTrace", {
        threadId: this.threadId,
        startFrame: 0,
        levels: STACK_LEVELS,
      });
      const rawFrames = (trace.body?.stackFrames ?? []) as Record<
        string,
        unknown
      >[];
      this.frames = rawFrames.map((frame) => ({
        id: typeof frame.id === "number" ? frame.id : 0,
        name: typeof frame.name === "string" ? frame.name : "",
        sourcePath:
          typeof (frame.source as { path?: unknown } | undefined)?.path ===
          "string"
            ? ((frame.source as { path: string }).path as string)
            : "",
        line: typeof frame.line === "number" ? frame.line : 0,
        column: typeof frame.column === "number" ? frame.column : 0,
      }));
      frames = this.frames.map((frame, index) => ({
        id: index,
        name: frame.name,
        relativePath: sourcePathToRelative(this.root, frame.sourcePath),
        line: frame.line,
        column: frame.column,
      }));
    } catch {
      this.frames = [];
    }
    this.handlers?.onState({
      status: "paused",
      reason: typeof body.reason === "string" ? body.reason : "",
      frames,
    });
  }

  private async applyBreakpoints(
    relativePath: string,
    lines: number[],
  ): Promise<void> {
    if (this.client === null) return;
    await this.client.request("setBreakpoints", {
      source: { path: path.join(path.resolve(this.root), relativePath) },
      breakpoints: lines.map((line) => ({ line })),
    });
  }

  async setBreakpoints(relativePath: string, lines: number[]): Promise<void> {
    if (lines.length === 0) this.desiredBreakpoints.delete(relativePath);
    else this.desiredBreakpoints.set(relativePath, [...lines]);
    await this.applyBreakpoints(relativePath, lines);
  }

  private async control(command: string): Promise<void> {
    if (this.client === null || this.threadId === null) return;
    await this.client.request(command, { threadId: this.threadId });
  }

  async resume(): Promise<void> {
    await this.control("continue");
    if (!this.terminated) this.handlers?.onState({ status: "running" });
  }

  async stepOver(): Promise<void> {
    await this.control("next");
  }

  async stepInto(): Promise<void> {
    await this.control("stepIn");
  }

  async stepOut(): Promise<void> {
    await this.control("stepOut");
  }

  async pause(): Promise<void> {
    await this.control("pause");
  }

  async frameVariables(frameIndex: number): Promise<DebugVariable[]> {
    if (this.client === null) return [];
    const frame = this.frames[frameIndex];
    if (!frame) return [];
    const scopes = await this.client.request("scopes", {
      frameId: frame.id,
    });
    const scopeList = (scopes.body?.scopes ?? []) as {
      variablesReference?: unknown;
    }[];
    const variables: DebugVariable[] = [];
    for (const scope of scopeList) {
      if (typeof scope.variablesReference !== "number") continue;
      const children = await this.variables(scope.variablesReference);
      for (const child of children) {
        variables.push(child);
        if (variables.length >= MAX_VARIABLES) return variables;
      }
    }
    return variables;
  }

  async variables(variablesReference: number): Promise<DebugVariable[]> {
    if (this.client === null) return [];
    const result = await this.client.request("variables", {
      variablesReference,
    });
    const rawList = (result.body?.variables ?? []) as unknown[];
    const mapped: DebugVariable[] = [];
    for (const raw of rawList) {
      const variable = mapDapVariable(raw);
      if (variable !== null) mapped.push(variable);
    }
    return mapped;
  }

  private finishSession(): void {
    if (this.terminated) return;
    this.terminated = true;
    this.handlers?.onState({ status: "terminated" });
  }

  async stop(): Promise<void> {
    const client = this.client;
    this.client = null;
    if (client !== null) await client.stop().catch(() => undefined);
    this.finishSession();
  }

  async dispose(): Promise<void> {
    await this.stop();
  }
}

export const dapDebugService = new DapDebugService();
