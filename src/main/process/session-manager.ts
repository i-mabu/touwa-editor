// 🔌 Long-lived process sessions.
//
// 💡 Terminals and language servers are processes that stay alive and
// stream. SessionManager owns them under the same safety rules as
// the one-shot runner (shell: false, bare executable names, validated
// cwd) and adds streamed stdin/stdout with both text callbacks (for
// the terminal) and raw binary callbacks (for protocol clients such
// as LSP, whose framing is byte-based).

import { spawn, type ChildProcess } from "node:child_process";
import { StringDecoder } from "node:string_decoder";
import { TERMINAL_LIMITS } from "../../shared/terminal-info.ts";
import {
  assertBareCommand,
  validateArgs,
  validateCwd,
  validateEnv,
} from "./process-runner.ts";

export type SessionStartOptions = {
  command: string;
  args: string[];
  cwd: string;
  env?: NodeJS.ProcessEnv;
};

export type SessionDataEvent = {
  id: string;
  stream: "stdout" | "stderr";
  text: string;
};

export type SessionExitEvent = {
  id: string;
  exitCode: number | null;
  signal: string | null;
};

export type SessionHandlers = {
  onData: (event: SessionDataEvent) => void;
  onExit: (event: SessionExitEvent) => void;
  /** 💡 Raw chunks, for byte-framed protocols (LSP / DAP). */
  onBinaryData?: (
    id: string,
    stream: "stdout" | "stderr",
    chunk: Buffer,
  ) => void;
};

const MAX_WRITE_CHARS = TERMINAL_LIMITS.pipeWriteCharsTotal;
const KILL_GRACE_MS = TERMINAL_LIMITS.killGraceMs;

type Session = {
  child: ChildProcess;
  writtenChars: number;
  exited: boolean;
};

export class SessionManager {
  private readonly sessions = new Map<string, Session>();
  private counter = 0;

  async start(
    options: SessionStartOptions,
    handlers: SessionHandlers,
  ): Promise<string> {
    assertBareCommand(options.command);
    validateArgs(options.args);
    validateEnv(options.env);
    validateCwd(options.cwd);
    this.counter += 1;
    const id = `session-${this.counter}`;

    const child = spawn(options.command, options.args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      shell: false,
      windowsHide: true,
    });
    const session: Session = { child, writtenChars: 0, exited: false };
    this.sessions.set(id, session);

    const decoders = {
      stdout: new StringDecoder("utf8"),
      stderr: new StringDecoder("utf8"),
    };
    const wire = (
      stream: "stdout" | "stderr",
      source: NodeJS.ReadableStream | null,
    ): void => {
      source?.on("data", (chunk: Buffer) => {
        handlers.onBinaryData?.(id, stream, chunk);
        const text = decoders[stream].write(chunk);
        if (text.length > 0) handlers.onData({ id, stream, text });
      });
    };
    wire("stdout", child.stdout);
    wire("stderr", child.stderr);

    return new Promise<string>((resolvePromise, rejectPromise) => {
      let spawned = false;
      child.on("spawn", () => {
        spawned = true;
        resolvePromise(id);
      });
      child.on("error", (error) => {
        if (!spawned) {
          this.sessions.delete(id);
          rejectPromise(
            new Error(`Failed to start ${options.command}: ${error.message}`),
          );
          return;
        }
        this.finish(id, session, handlers, null, null);
      });
      child.on("close", (code, signal) => {
        this.finish(id, session, handlers, code, signal);
      });
    });
  }

  private finish(
    id: string,
    session: Session,
    handlers: SessionHandlers,
    exitCode: number | null,
    signal: string | null,
  ): void {
    if (session.exited) return;
    session.exited = true;
    this.sessions.delete(id);
    handlers.onExit({ id, exitCode, signal });
  }

  has(id: string): boolean {
    return this.sessions.has(id);
  }

  write(id: string, data: string): boolean {
    const session = this.sessions.get(id);
    if (!session || session.exited || !session.child.stdin?.writable) {
      return false;
    }
    const remaining = MAX_WRITE_CHARS - session.writtenChars;
    if (remaining <= 0) return true;
    const text = data.length > remaining ? data.slice(0, remaining) : data;
    session.writtenChars += text.length;
    return session.child.stdin.write(text, "utf8");
  }

  kill(id: string): boolean {
    const session = this.sessions.get(id);
    if (!session) return false;
    try {
      session.child.kill("SIGTERM");
    } catch {
      // 💡 Already gone.
    }
    const timer = setTimeout(() => {
      try {
        session.child.kill("SIGKILL");
      } catch {
        // 💡 Already gone.
      }
    }, KILL_GRACE_MS);
    timer.unref();
    return true;
  }

  killAll(): void {
    for (const id of [...this.sessions.keys()]) this.kill(id);
  }
}
