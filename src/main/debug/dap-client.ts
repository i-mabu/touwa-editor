// 🔌 DAP client: Debug Adapter Protocol over a session.
//
// 💡 DAP uses the same Content-Length framing as LSP, so the message
// parser is shared. Requests are correlated by `seq` / `request_seq`;
// events are dispatched by name; reverse requests from the adapter
// are answered as unsupported.

import { LspMessageParser, encodeLspMessage } from "../lsp/lsp-client.ts";
import { DEBUG_EXECUTION_LIMITS } from "../../shared/debug-execution-info.ts";
import {
  SessionManager,
  type SessionStartOptions,
} from "../process/session-manager.ts";

const DEFAULT_REQUEST_TIMEOUT_MS =
  DEBUG_EXECUTION_LIMITS.dapRequestTimeoutMs;

export type DapResponse = {
  success: boolean;
  message?: string;
  body?: Record<string, unknown>;
};

type DapMessage = {
  seq?: number;
  type?: string;
  request_seq?: number;
  command?: string;
  event?: string;
  success?: boolean;
  message?: string;
  body?: Record<string, unknown>;
  arguments?: Record<string, unknown>;
};

type PendingRequest = {
  resolve: (response: DapResponse) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class DapClient {
  private readonly sessions: SessionManager;
  private sessionId: string | null = null;
  private readonly parser = new LspMessageParser();
  private nextSeq = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly eventHandlers = new Map<
    string,
    Set<(body: Record<string, unknown>) => void>
  >();

  constructor(sessions: SessionManager) {
    this.sessions = sessions;
  }

  get running(): boolean {
    return this.sessionId !== null && this.sessions.has(this.sessionId);
  }

  async start(options: SessionStartOptions): Promise<void> {
    if (this.sessionId !== null) {
      throw new Error("DAP client is already running.");
    }
    this.sessionId = await this.sessions.start(options, {
      onData: () => undefined,
      onBinaryData: (_id, stream, chunk) => {
        if (stream !== "stdout") return;
        let messages: unknown[];
        try {
          messages = this.parser.push(chunk);
        } catch {
          return;
        }
        for (const message of messages) {
          this.handleMessage(message as DapMessage);
        }
      },
      onExit: () => {
        this.sessionId = null;
        this.failAllPending(new Error("Debug adapter exited."));
        this.emitEvent("terminated", {});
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

  private sendRaw(message: Record<string, unknown>): number {
    const seq = this.nextSeq;
    this.nextSeq += 1;
    if (this.sessionId !== null) {
      this.sessions.write(
        this.sessionId,
        encodeLspMessage({ seq, ...message }).toString("utf8"),
      );
    }
    return seq;
  }

  private handleMessage(message: DapMessage): void {
    if (message.type === "response" && message.request_seq !== undefined) {
      const pending = this.pending.get(message.request_seq);
      if (!pending) return;
      this.pending.delete(message.request_seq);
      clearTimeout(pending.timer);
      pending.resolve({
        success: message.success === true,
        message: message.message,
        body: message.body,
      });
      return;
    }
    if (message.type === "event" && message.event !== undefined) {
      this.emitEvent(message.event, message.body ?? {});
      return;
    }
    if (message.type === "request" && message.seq !== undefined) {
      // 💡 Reverse request from the adapter: this client implements
      // none of them (runInTerminal included).
      this.sendRaw({
        type: "response",
        request_seq: message.seq,
        command: message.command ?? "",
        success: false,
        message: "Unsupported client request.",
      });
    }
  }

  private emitEvent(event: string, body: Record<string, unknown>): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      for (const handler of [...handlers]) handler(body);
    }
  }

  onEvent(
    event: string,
    handler: (body: Record<string, unknown>) => void,
  ): () => void {
    let handlers = this.eventHandlers.get(event);
    if (!handlers) {
      handlers = new Set();
      this.eventHandlers.set(event, handlers);
    }
    handlers.add(handler);
    return () => {
      handlers.delete(handler);
    };
  }

  request(
    command: string,
    args?: Record<string, unknown>,
    timeoutMs: number = DEFAULT_REQUEST_TIMEOUT_MS,
  ): Promise<DapResponse> {
    if (this.sessionId === null) {
      return Promise.reject(new Error("DAP client is not running."));
    }
    return new Promise<DapResponse>((resolvePromise, rejectPromise) => {
      const seq = this.sendRaw({
        type: "request",
        command,
        ...(args !== undefined ? { arguments: args } : {}),
      });
      const timer = setTimeout(() => {
        this.pending.delete(seq);
        rejectPromise(new Error(`DAP request timed out: ${command}`));
      }, timeoutMs);
      timer.unref();
      this.pending.set(seq, {
        resolve: resolvePromise,
        reject: rejectPromise,
        timer,
      });
    });
  }

  async stop(): Promise<void> {
    const id = this.sessionId;
    if (id === null) return;
    try {
      await this.request(
        "disconnect",
        {},
        DEBUG_EXECUTION_LIMITS.dapDisconnectTimeoutMs,
      );
    } catch {
      // 💡 The adapter may already be gone.
    }
    this.sessions.kill(id);
    this.sessionId = null;
    this.failAllPending(new Error("Debug adapter stopped."));
  }
}
