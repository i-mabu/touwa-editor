// 🐛 Built-in Node.js debugger.
//
// 💡 Launches the target with `node --inspect-brk` and speaks the
// Chrome DevTools Protocol over the inspector WebSocket, exposing
// the same DAP-shaped API the external-adapter service implements:
// breakpoints by workspace-relative path, stepping, call frames and
// expandable variables.

import { realpath } from "node:fs/promises";
import { get as httpGet } from "node:http";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DEBUG_EXECUTION_LIMITS } from "../../shared/debug-execution-info.ts";
import { SessionManager } from "../process/session-manager.ts";
import { assertExistingWorkspacePath } from "../workspace/path-security.ts";

export type DebugBreakpoint = { relativePath: string; line: number };

export type DebugFrame = {
  id: number;
  name: string;
  relativePath: string;
  line: number;
  column: number;
};

export type DebugVariable = {
  name: string;
  value: string;
  type: string;
  variablesReference: number;
};

export type DebugStateEvent = {
  status: "running" | "paused" | "terminated";
  reason?: string;
  frames?: DebugFrame[];
};

export type DebugHandlers = {
  onState: (state: DebugStateEvent) => void;
  onOutput: (stream: "stdout" | "stderr", text: string) => void;
};

const MAX_VARIABLES = DEBUG_EXECUTION_LIMITS.variablesPerScope;
const DEBUGGABLE_EXTENSIONS = new Set(["js", "mjs", "cjs", "ts", "mts"]);

/** 🎨 Whether the built-in debugger can launch this file. */
export function isDebuggablePath(relativePath: string): boolean {
  const ext = relativePath.split(".").pop()?.toLowerCase() ?? "";
  return DEBUGGABLE_EXTENSIONS.has(ext);
}

/**
 * 💡 Node.js arguments for a debuggee. TypeScript files run through
 * Node's built-in type stripping (Node 22.6+); other files launch
 * exactly as before.
 */
export function debugLaunchArgs(
  port: number,
  canonical: string,
  relativePath: string,
): string[] {
  const ext = relativePath.split(".").pop()?.toLowerCase() ?? "";
  const args = [`--inspect-brk=127.0.0.1:${port}`];
  if (ext === "ts" || ext === "mts") args.push("--experimental-strip-types");
  args.push(canonical);
  return args;
}

/** 🧩 Allocates a free TCP port on the loopback interface. */
export function allocatePort(): Promise<number> {
  return new Promise((resolvePromise, rejectPromise) => {
    const server = createServer();
    server.on("error", rejectPromise);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port =
        typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => resolvePromise(port));
    });
  });
}

/** 🌐 Polls the inspector HTTP endpoint for the WebSocket debugger URL. */
export function fetchInspectorWsUrl(
  port: number,
  timeoutMs = DEBUG_EXECUTION_LIMITS.inspectorTimeoutMs,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolvePromise, rejectPromise) => {
    const attempt = (): void => {
      const request = httpGet(
        `http://127.0.0.1:${port}/json/list`,
        (response) => {
          let body = "";
          response.on("data", (chunk) => {
            body += String(chunk);
          });
          response.on("end", () => {
            try {
              const targets = JSON.parse(body) as {
                webSocketDebuggerUrl?: string;
              }[];
              const url = targets.find(
                (target) => target.webSocketDebuggerUrl,
              )?.webSocketDebuggerUrl;
              if (url) {
                resolvePromise(url);
                return;
              }
            } catch {
              // 💡 Not ready yet; keep polling.
            }
            retry();
          });
        },
      );
      request.on("error", retry);
    };
    const retry = (): void => {
      if (Date.now() > deadline) {
        rejectPromise(new Error("Debugger inspector did not start."));
        return;
      }
      setTimeout(attempt, 100);
    };
    attempt();
  });
}

/** 💡 Converts a script URL to a workspace-relative path ("" if outside). */
export function urlToRelativePath(root: string, url: string): string {
  if (url === "" || url.startsWith("node:")) return "";
  let absolute: string;
  if (url.startsWith("file://")) {
    try {
      absolute = fileURLToPath(url);
    } catch {
      return "";
    }
  } else {
    // 💡 Type-stripped entry points can be reported as a plain path
    // instead of a file URL (observed on Windows).
    absolute = url;
  }
  const relative = path.relative(path.resolve(root), absolute);
  if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
    return relative.split(path.sep).join("/");
  }
  // 💡 The loaded script can be reported under a different spelling
  // of the same root (Windows 8.3 short names vs long names), which
  // makes the lexical relative path escape the root. Fall back to
  // locating the root's last two segments inside the script path.
  const rootSegments = path
    .resolve(root)
    .split(/[\\/]+/)
    .filter(Boolean)
    .map((segment) => segment.toLowerCase());
  const tail = rootSegments.slice(-2);
  const absoluteSegments = absolute.split(/[\\/]+/).filter(Boolean);
  const lowered = absoluteSegments.map((segment) => segment.toLowerCase());
  for (let index = lowered.length - tail.length - 1; index >= 0; index--) {
    if (tail.every((segment, offset) => lowered[index + offset] === segment)) {
      return absoluteSegments.slice(index + tail.length).join("/");
    }
  }
  return "";
}

/** 💡 Normalizes a script URL/path for suffix comparison. */
function normalizeScriptPath(url: string): string {
  let value = url;
  try {
    value = decodeURIComponent(new URL(url).pathname);
  } catch {
    // 💡 Keep the raw value for plain paths.
  }
  return value.replace(/\\/g, "/").toLowerCase();
}

/**
 * 💡 Whether a parsed script is the file a breakpoint URL points at.
 * Node may report the loaded script under a different spelling than
 * the canonical file URL (Windows 8.3 short names vs long names,
 * drive-letter case, type-stripped .ts entry points), in which case
 * an exact-URL breakpoint never binds. Comparing the last two path
 * segments (parent directory + file name) tolerates those spellings
 * while still distinguishing same-named files in different folders.
 */
export function scriptUrlMatchesBreakpoint(
  breakpointUrl: string,
  scriptUrl: string,
): boolean {
  const desired = normalizeScriptPath(breakpointUrl);
  const actual = normalizeScriptPath(scriptUrl);
  if (actual === "") return false;
  if (actual === desired) return true;
  const segments = desired.split("/").filter(Boolean);
  const tail = segments.slice(-2).join("/");
  return tail !== "" && (actual.endsWith(`/${tail}`) || actual === tail);
}

type RawCallFrame = {
  functionName?: string;
  location?: { scriptId?: string; lineNumber?: number; columnNumber?: number };
  scopeChain?: { type: string; object?: { objectId?: string } }[];
};

/** 💡 Maps a CDP call frame to the shared DebugFrame shape. */
export function mapCallFrame(
  root: string,
  frame: RawCallFrame,
  index: number,
  url: string,
): DebugFrame {
  return {
    id: index,
    name:
      typeof frame.functionName === "string" && frame.functionName !== ""
        ? frame.functionName
        : "(anonymous)",
    relativePath: urlToRelativePath(root, url),
    line: (frame.location?.lineNumber ?? 0) + 1,
    column: (frame.location?.columnNumber ?? 0) + 1,
  };
}

type MappedProperty = {
  name: string;
  value: string;
  type: string;
  objectId: string | null;
};

function mapPropertyList(props: unknown[]): MappedProperty[] {
  const mapped: MappedProperty[] = [];
  for (const raw of props) {
    if (typeof raw !== "object" || raw === null) continue;
    const prop = raw as {
      name?: unknown;
      value?: {
        type?: string;
        value?: unknown;
        description?: string;
        objectId?: string;
      };
    };
    if (typeof prop.name !== "string") continue;
    const value = prop.value;
    if (typeof value !== "object" || value === null) continue;
    let text: string;
    if (value.value !== undefined) text = String(value.value);
    else if (typeof value.description === "string") text = value.description;
    else if (value.type === "undefined") text = "undefined";
    else text = value.type ?? "";
    mapped.push({
      name: prop.name,
      value: text,
      type: value.type ?? "",
      objectId: typeof value.objectId === "string" ? value.objectId : null,
    });
  }
  return mapped;
}

/** 💡 Maps CDP RemoteObject properties to name/value/objectId triples. */
export function mapRemoteProperties(
  props: unknown[],
): { name: string; value: string; objectId: string | null }[] {
  return mapPropertyList(props).map(({ name, value, objectId }) => ({
    name,
    value,
    objectId,
  }));
}

// 🔌 CDP client (WebSocket JSON-RPC)

type CdpPending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

class CdpClient {
  private readonly ws: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<number, CdpPending>();
  private readonly eventHandlers = new Map<
    string,
    Set<(params: Record<string, unknown>) => void>
  >();
  private readonly closeHandlers = new Set<() => void>();
  closed = false;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.addEventListener("message", (event) => {
      let message: {
        id?: number;
        method?: string;
        params?: Record<string, unknown>;
        result?: unknown;
        error?: { message?: string };
      };
      try {
        message = JSON.parse(String(event.data)) as typeof message;
      } catch {
        return;
      }
      if (message.id !== undefined && message.method === undefined) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) {
          pending.reject(
            new Error(message.error.message ?? "Debugger request failed."),
          );
        } else {
          pending.resolve(message.result ?? null);
        }
        return;
      }
      if (message.method !== undefined) {
        const handlers = this.eventHandlers.get(message.method);
        if (handlers) {
          for (const handler of [...handlers]) {
            handler(message.params ?? {});
          }
        }
      }
    });
    this.ws.addEventListener("close", () => {
      this.closed = true;
      const error = new Error("Debugger connection closed.");
      for (const pending of this.pending.values()) pending.reject(error);
      this.pending.clear();
      for (const handler of [...this.closeHandlers]) handler();
    });
  }

  connect(): Promise<void> {
    return new Promise((resolvePromise, rejectPromise) => {
      this.ws.addEventListener("open", () => resolvePromise(), {
        once: true,
      });
      this.ws.addEventListener(
        "error",
        () => rejectPromise(new Error("Debugger connection failed.")),
        { once: true },
      );
    });
  }

  on(method: string, handler: (params: Record<string, unknown>) => void): void {
    let handlers = this.eventHandlers.get(method);
    if (!handlers) {
      handlers = new Set();
      this.eventHandlers.set(method, handlers);
    }
    handlers.add(handler);
  }

  onClose(handler: () => void): void {
    this.closeHandlers.add(handler);
  }

  send(method: string, params?: Record<string, unknown>): Promise<unknown> {
    if (this.closed) {
      return Promise.reject(new Error("Debugger connection closed."));
    }
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolvePromise, rejectPromise) => {
      this.pending.set(id, { resolve: resolvePromise, reject: rejectPromise });
      this.ws.send(JSON.stringify({ id, method, params: params ?? {} }));
    });
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // 💡 Already closed.
    }
  }
}

// 🐛 Debug service

export class DebugService {
  private readonly sessions: SessionManager;
  private sessionId: string | null = null;
  private cdp: CdpClient | null = null;
  private root = "";
  private handlers: DebugHandlers | null = null;
  private readonly scripts = new Map<string, string>();
  private readonly desiredBreakpoints = new Map<string, number[]>();
  private readonly appliedBreakpointIds = new Map<string, string[]>();
  private readonly boundScriptBreakpoints = new Set<string>();
  private pausedFrames: RawCallFrame[] | null = null;
  private readonly objectRefs = new Map<number, string>();
  private nextRef = 1;
  private terminated = false;
  private closing = false;

  constructor(sessions: SessionManager = new SessionManager()) {
    this.sessions = sessions;
  }

  get running(): boolean {
    return this.sessionId !== null;
  }

  private async canonicalUrl(
    root: string,
    relativePath: string,
  ): Promise<string> {
    const absolute = await assertExistingWorkspacePath(root, relativePath);
    let canonical = absolute;
    try {
      canonical = await realpath(absolute);
    } catch {
      // 💡 Keep the lexical path.
    }
    return pathToFileURL(canonical).href;
  }

  async start(
    root: string,
    relativePath: string,
    breakpoints: DebugBreakpoint[],
    handlers: DebugHandlers,
  ): Promise<void> {
    if (this.sessionId !== null) {
      throw new Error("A debug session is already running.");
    }
    if (!isDebuggablePath(relativePath)) {
      throw new Error(
        "Only .js, .mjs, .cjs, .ts and .mts files can be debugged with the built-in debugger.",
      );
    }
    const absolute = await assertExistingWorkspacePath(root, relativePath);
    let canonical = absolute;
    try {
      canonical = await realpath(absolute);
    } catch {
      // 💡 Keep the lexical path.
    }
    // 💡 Node reports script URLs from the real path it loaded (on
    // Windows the temp dir and user profile often differ in 8.3
    // short-name vs long-name form), so the root kept for mapping
    // paused frames back to workspace files must be canonicalized
    // as well; a lexical root would never prefix-match the loaded
    // script's path and every frame would map to "".
    let canonicalRoot = root;
    try {
      canonicalRoot = await realpath(root);
    } catch {
      // 💡 Keep the lexical root.
    }
    this.root = canonicalRoot;
    this.handlers = handlers;
    this.terminated = false;
    this.closing = false;
    this.scripts.clear();
    this.desiredBreakpoints.clear();
    this.appliedBreakpointIds.clear();
    this.boundScriptBreakpoints.clear();
    this.pausedFrames = null;
    this.objectRefs.clear();
    for (const breakpoint of breakpoints) {
      const url = await this.canonicalUrl(root, breakpoint.relativePath);
      const lines = this.desiredBreakpoints.get(url) ?? [];
      lines.push(breakpoint.line);
      this.desiredBreakpoints.set(url, lines);
    }

    const port = await allocatePort();
    const sessionId = await this.sessions.start(
      {
        command: "node",
        args: debugLaunchArgs(port, canonical, relativePath),
        cwd: root,
      },
      {
        onData: (event) => {
          handlers.onOutput(event.stream, event.text);
          if (
            event.stream === "stderr" &&
            event.text.includes("Waiting for the debugger to disconnect")
          ) {
            this.cdp?.close();
          }
        },
        onExit: () => {
          this.finishSession();
        },
      },
    );
    this.sessionId = sessionId;

    try {
      const wsUrl = await fetchInspectorWsUrl(port);
      const cdp = new CdpClient(wsUrl);
      this.cdp = cdp;
      await cdp.connect();
      cdp.on("Debugger.scriptParsed", (params) => {
        const scriptId = params.scriptId;
        const url = params.url;
        if (typeof scriptId === "string" && typeof url === "string") {
          this.scripts.set(scriptId, url);
          void this.bindScriptBreakpoints(scriptId, url);
        }
      });
      cdp.on("Debugger.paused", (params) => {
        this.handlePaused(params);
      });
      cdp.on("Debugger.resumed", () => {
        this.pausedFrames = null;
      });
      await cdp.send("Runtime.enable");
      await cdp.send("Debugger.enable");
      for (const url of this.desiredBreakpoints.keys()) {
        await this.applyBreakpoints(url);
      }
      await cdp.send("Runtime.runIfWaitingForDebugger");
      handlers.onState({ status: "running" });
    } catch (error) {
      this.closing = true;
      this.sessions.kill(sessionId);
      this.finishSession();
      throw error;
    }
  }

  /**
   * 💡 Binds desired breakpoints to a parsed script by script id.
   * The reported URL spelling can differ from the canonical file URL
   * (see scriptUrlMatchesBreakpoint), which would leave an exact-URL
   * breakpoint unbound and never paused.
   */
  private async bindScriptBreakpoints(
    scriptId: string,
    url: string,
  ): Promise<void> {
    for (const [breakpointUrl, lines] of this.desiredBreakpoints) {
      if (!scriptUrlMatchesBreakpoint(breakpointUrl, url)) continue;
      for (const line of lines) {
        const key = `${scriptId}:${breakpointUrl}:${line}`;
        if (this.boundScriptBreakpoints.has(key)) continue;
        this.boundScriptBreakpoints.add(key);
        const result = (await this.sendBenign("Debugger.setBreakpoint", {
          location: { scriptId, lineNumber: line - 1 },
        })) as { breakpointId?: string } | null;
        if (result && typeof result.breakpointId === "string") {
          const ids = this.appliedBreakpointIds.get(breakpointUrl) ?? [];
          ids.push(result.breakpointId);
          this.appliedBreakpointIds.set(breakpointUrl, ids);
        }
      }
    }
  }

  private handlePaused(params: Record<string, unknown>): void {
    const reason = typeof params.reason === "string" ? params.reason : "";
    if (reason === "Break on start") {
      // 💡 The entry pause from --inspect-brk: the program has not run
      // yet. Bind breakpoints to already-parsed scripts first (the
      // scriptParsed binding can race with execution starting), then
      // resume instead of reporting a pause.
      void (async () => {
        for (const [scriptId, url] of this.scripts) {
          await this.bindScriptBreakpoints(scriptId, url);
        }
        await this.sendBenign("Debugger.resume");
      })();
      return;
    }
    const callFrames = Array.isArray(params.callFrames)
      ? (params.callFrames as RawCallFrame[])
      : [];
    this.pausedFrames = callFrames;
    this.objectRefs.clear();
    this.nextRef = 1;
    const frames = callFrames.map((frame, index) =>
      mapCallFrame(
        this.root,
        frame,
        index,
        this.scripts.get(frame.location?.scriptId ?? "") ?? "",
      ),
    );
    this.handlers?.onState({ status: "paused", reason, frames });
  }

  /** 💡 Sends a control request, treating a closing connection as benign. */
  private async sendBenign(
    method: string,
    params?: Record<string, unknown>,
  ): Promise<unknown> {
    if (this.cdp === null) return null;
    try {
      return await this.cdp.send(method, params);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Debugger connection closed." &&
        (this.closing || this.terminated)
      ) {
        return null;
      }
      throw error;
    }
  }

  private async applyBreakpoints(url: string): Promise<void> {
    if (this.cdp === null) return;
    const previous = this.appliedBreakpointIds.get(url) ?? [];
    for (const breakpointId of previous) {
      await this.sendBenign("Debugger.removeBreakpoint", { breakpointId });
    }
    const lines = this.desiredBreakpoints.get(url) ?? [];
    const ids: string[] = [];
    for (const line of lines) {
      const result = (await this.sendBenign("Debugger.setBreakpointByUrl", {
        url,
        lineNumber: line - 1,
      })) as { breakpointId?: string } | null;
      if (result && typeof result.breakpointId === "string") {
        ids.push(result.breakpointId);
      }
    }
    this.appliedBreakpointIds.set(url, ids);
  }

  async setBreakpoints(relativePath: string, lines: number[]): Promise<void> {
    const url = await this.canonicalUrl(this.root, relativePath);
    if (lines.length === 0) this.desiredBreakpoints.delete(url);
    else this.desiredBreakpoints.set(url, [...lines]);
    await this.applyBreakpoints(url);
  }

  async resume(): Promise<void> {
    await this.sendBenign("Debugger.resume");
    if (!this.terminated) this.handlers?.onState({ status: "running" });
  }

  async stepOver(): Promise<void> {
    await this.sendBenign("Debugger.stepOver");
  }

  async stepInto(): Promise<void> {
    await this.sendBenign("Debugger.stepInto");
  }

  async stepOut(): Promise<void> {
    await this.sendBenign("Debugger.stepOut");
  }

  async pause(): Promise<void> {
    await this.sendBenign("Debugger.pause");
  }

  private async getProperties(objectId: string): Promise<MappedProperty[]> {
    if (this.cdp === null) return [];
    const result = (await this.sendBenign("Runtime.getProperties", {
      objectId,
      ownPropertiesOnly: true,
    })) as { result?: unknown[] } | null;
    return mapPropertyList(Array.isArray(result?.result) ? result.result : []);
  }

  private toVariables(properties: MappedProperty[]): DebugVariable[] {
    return properties.map((property) => {
      let variablesReference = 0;
      if (property.objectId !== null) {
        variablesReference = this.nextRef;
        this.nextRef += 1;
        this.objectRefs.set(variablesReference, property.objectId);
      }
      return {
        name: property.name,
        value: property.value,
        type: property.type,
        variablesReference,
      };
    });
  }

  async frameVariables(frameIndex: number): Promise<DebugVariable[]> {
    if (this.pausedFrames === null || this.terminated) return [];
    const frame = this.pausedFrames[frameIndex];
    if (!frame || !Array.isArray(frame.scopeChain)) return [];
    const variables: DebugVariable[] = [];
    const seen = new Set<string>();
    for (const scope of frame.scopeChain) {
      if (scope.type === "global") continue;
      const objectId = scope.object?.objectId;
      if (!objectId) continue;
      let properties: MappedProperty[];
      try {
        properties = await this.getProperties(objectId);
      } catch {
        return [];
      }
      for (const variable of this.toVariables(properties)) {
        if (seen.has(variable.name)) continue;
        seen.add(variable.name);
        variables.push(variable);
        if (variables.length >= MAX_VARIABLES) return variables;
      }
    }
    return variables;
  }

  async variables(variablesReference: number): Promise<DebugVariable[]> {
    if (this.terminated) return [];
    const objectId = this.objectRefs.get(variablesReference);
    if (!objectId) return [];
    try {
      return this.toVariables(await this.getProperties(objectId));
    } catch {
      return [];
    }
  }

  private finishSession(): void {
    const wasRunning = this.sessionId !== null;
    this.sessionId = null;
    this.pausedFrames = null;
    if (this.cdp !== null) {
      this.cdp.close();
      this.cdp = null;
    }
    if (wasRunning && !this.terminated) {
      this.terminated = true;
      this.handlers?.onState({ status: "terminated" });
    }
  }

  async stop(): Promise<void> {
    this.closing = true;
    if (this.sessionId !== null) this.sessions.kill(this.sessionId);
    this.finishSession();
  }

  async dispose(): Promise<void> {
    await this.stop();
  }
}

export const debugService = new DebugService();
