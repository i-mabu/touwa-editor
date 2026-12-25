// 🔤 LSP client: Content-Length framed JSON-RPC over a session.
//
// 🏗️ The framing is byte-based (headers are ASCII, bodies are UTF-8
// JSON counted in bytes), so the client consumes the session's raw
// binary stream. The same framing is reused by the DAP client.

import { LANGUAGE_SERVER_LIMIT_LIMITS } from "../../shared/language-server-limit-info.ts";
import {
  SessionManager,
  type SessionStartOptions,
} from "../process/session-manager.ts";

const MAX_BUFFER_BYTES = LANGUAGE_SERVER_LIMIT_LIMITS.bufferBytes;
const DEFAULT_REQUEST_TIMEOUT_MS =
  LANGUAGE_SERVER_LIMIT_LIMITS.requestTimeoutMs;

/** 💡 Encodes one JSON-RPC message with its Content-Length header. */
export function encodeLspMessage(message: unknown): Buffer {
  const body = JSON.stringify(message);
  const header = `Content-Length: ${Buffer.byteLength(body, "utf8")}\r\n\r\n`;
  return Buffer.from(header + body, "utf8");
}

/**
 * Incremental parser for Content-Length framed messages. Chunks may
 * split anywhere — inside a header, inside a multi-byte character —
 * and several messages may arrive in a single chunk.
 */
export class LspMessageParser {
  private buffer: Buffer = Buffer.alloc(0);

  push(chunk: Buffer): unknown[] {
    this.buffer =
      this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);
    if (this.buffer.length > MAX_BUFFER_BYTES) {
      throw new Error("LSP message buffer exceeded the size limit.");
    }
    const messages: unknown[] = [];
    for (;;) {
      const headerEnd = this.buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) break;
      const header = this.buffer.subarray(0, headerEnd).toString("ascii");
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) throw new Error("Invalid LSP message header.");
      const length = Number(match[1]);
      const bodyStart = headerEnd + 4;
      if (this.buffer.length < bodyStart + length) break;
      const body = this.buffer.subarray(bodyStart, bodyStart + length);
      messages.push(JSON.parse(body.toString("utf8")));
      this.buffer = this.buffer.subarray(bodyStart + length);
    }
    return messages;
  }
}

type JsonRpcMessage = {
  jsonrpc?: string;
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code?: number; message?: string };
};

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class LspClient {
  private readonly sessions: SessionManager;
  private sessionId: string | null = null;
  private readonly parser = new LspMessageParser();
  private nextId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly notificationHandlers = new Map<
    string,
    Set<(params: unknown) => void>
  >();

  constructor(sessions: SessionManager) {
    this.sessions = sessions;
  }

  get running(): boolean {
    return this.sessionId !== null && this.sessions.has(this.sessionId);
  }

  async start(options: SessionStartOptions): Promise<void> {
    if (this.sessionId !== null) {
      throw new Error("LSP client is already running.");
    }
    this.sessionId = await this.sessions.start(options, {
      onData: () => undefined,
      onBinaryData: (_id, stream, chunk) => {
        if (stream !== "stdout") return;
        let messages: unknown[];
        try {
          messages = this.parser.push(chunk);
        } catch {
          return; // A corrupt stream cannot be resynchronised; drop it.
        }
        for (const message of messages) {
          this.handleMessage(message as JsonRpcMessage);
        }
      },
      onExit: () => {
        this.sessionId = null;
        this.failAllPending(new Error("Language server exited."));
      },
    });
  }

  private failAllPending(error: Error): void {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }

  private send(message: unknown): void {
    if (this.sessionId === null) return;
    this.sessions.write(
      this.sessionId,
      encodeLspMessage(message).toString("utf8"),
    );
  }

  private handleMessage(message: JsonRpcMessage): void {
    const isResponse =
      message.id !== undefined &&
      message.method === undefined &&
      ("result" in message || "error" in message);
    if (isResponse) {
      const pending = this.pending.get(message.id as number);
      if (!pending) return;
      this.pending.delete(message.id as number);
      clearTimeout(pending.timer);
      if (message.error) {
        pending.reject(
          new Error(message.error.message ?? "LSP request failed."),
        );
      } else {
        pending.resolve(message.result ?? null);
      }
      return;
    }
    if (message.method !== undefined && message.id !== undefined) {
      // ⚙️ A request from the server. workspace/configuration is the one
      // request answered with real structure (one null per requested
      // item); everything else is answered with a null result.
      let result: unknown = null;
      if (message.method === "workspace/configuration") {
        const params = message.params as { items?: unknown[] } | undefined;
        result = Array.isArray(params?.items)
          ? params.items.map(() => null)
          : [];
      }
      this.send({ jsonrpc: "2.0", id: message.id, result });
      return;
    }
    if (message.method !== undefined) {
      const handlers = this.notificationHandlers.get(message.method);
      if (handlers) {
        for (const handler of [...handlers]) handler(message.params);
      }
    }
  }

  /** 💡 Sends `initialize` and the `initialized` notification. */
  async initialize(rootUri: string): Promise<unknown> {
    const result = await this.request("initialize", {
      processId: null,
      rootUri,
      capabilities: {
        workspace: { configuration: true },
        textDocument: {
          publishDiagnostics: {},
          completion: {
            completionItem: { snippetSupport: false },
          },
          hover: {},
          signatureHelp: {
            signatureInformation: {
              parameterInformation: { labelOffsetSupport: true },
            },
          },
        },
      },
      workspaceFolders: [{ uri: rootUri, name: "workspace" }],
    });
    this.notify("initialized", {});
    return result;
  }

  request(
    method: string,
    params: unknown,
    timeoutMs: number = DEFAULT_REQUEST_TIMEOUT_MS,
  ): Promise<unknown> {
    if (this.sessionId === null) {
      return Promise.reject(new Error("LSP client is not running."));
    }
    const id = this.nextId;
    this.nextId += 1;
    return new Promise<unknown>((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectPromise(new Error(`LSP request timed out: ${method}`));
      }, timeoutMs);
      timer.unref();
      this.pending.set(id, {
        resolve: resolvePromise,
        reject: rejectPromise,
        timer,
      });
      this.send({ jsonrpc: "2.0", id, method, params });
    });
  }

  notify(method: string, params: unknown): void {
    this.send({ jsonrpc: "2.0", method, params });
  }

  onNotification(
    method: string,
    handler: (params: unknown) => void,
  ): () => void {
    let handlers = this.notificationHandlers.get(method);
    if (!handlers) {
      handlers = new Set();
      this.notificationHandlers.set(method, handlers);
    }
    handlers.add(handler);
    return () => {
      handlers.delete(handler);
    };
  }

  async stop(): Promise<void> {
    const id = this.sessionId;
    if (id === null) return;
    try {
      await this.request(
        "shutdown", null, LANGUAGE_SERVER_LIMIT_LIMITS.shutdownTimeoutMs);
    } catch {
      // 💡 The server may already be gone; stopping continues regardless.
    }
    this.notify("exit", null);
    this.sessions.kill(id);
    this.sessionId = null;
    this.failAllPending(new Error("Language server stopped."));
  }
}
