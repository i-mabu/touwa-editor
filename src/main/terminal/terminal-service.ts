// 💡 ⌨️ Terminal service.
//
// 💡 Starts the platform shell inside the workspace. A pseudo-terminal
// (node-pty) is preferred — interactive prompts, echo and Ctrl+C all
// behave properly — and when node-pty cannot be loaded the service
// falls back to a plain pipe session and reports mode "pipe" so the
// panel can tell the user what to expect.

import path from "node:path";
import { PtyManager } from "../process/pty-manager.ts";
import {
  SessionManager,
  type SessionHandlers,
} from "../process/session-manager.ts";

export type ShellCandidate = { command: string; args: string[] };

export type TerminalStartResult = {
  id: string;
  shell: string;
  mode: "pty" | "pipe";
};

/** 💡 Shell candidates for a platform, in preference order. */
export function shellCandidates(
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
): ShellCandidate[] {
  if (platform === "win32") {
    return [
      { command: "powershell", args: ["-NoLogo"] },
      { command: "cmd", args: [] },
    ];
  }
  const candidates: ShellCandidate[] = [];
  const fromEnv = env.SHELL ? path.basename(env.SHELL) : "";
  if (fromEnv) candidates.push({ command: fromEnv, args: [] });
  if (fromEnv !== "sh") candidates.push({ command: "sh", args: [] });
  return candidates;
}

export class TerminalService {
  private readonly sessions: SessionManager;
  private readonly ptys: PtyManager;
  private readonly owners = new Map<string, "pty" | "pipe">();

  constructor(
    sessions: SessionManager = new SessionManager(),
    ptys: PtyManager = new PtyManager(),
  ) {
    this.sessions = sessions;
    this.ptys = ptys;
  }

  async start(
    cwd: string,
    handlers: SessionHandlers,
  ): Promise<TerminalStartResult> {
    const candidates = shellCandidates(process.platform, process.env);
    const wrapped: SessionHandlers = {
      onData: handlers.onData,
      onBinaryData: handlers.onBinaryData,
      onExit: (event) => {
        this.owners.delete(event.id);
        handlers.onExit(event);
      },
    };
    if (await this.ptys.available()) {
      for (const candidate of candidates) {
        try {
          const id = await this.ptys.start(
            { command: candidate.command, args: candidate.args, cwd },
            wrapped,
          );
          this.owners.set(id, "pty");
          return { id, shell: candidate.command, mode: "pty" };
        } catch {
          // 💡 Try the next shell candidate.
        }
      }
    }
    let lastError: unknown = null;
    for (const candidate of candidates) {
      try {
        const id = await this.sessions.start(
          { command: candidate.command, args: candidate.args, cwd },
          wrapped,
        );
        this.owners.set(id, "pipe");
        return { id, shell: candidate.command, mode: "pipe" };
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error("Failed to start a terminal shell.");
  }

  write(id: string, data: string): boolean {
    const owner = this.owners.get(id);
    if (owner === "pty") return this.ptys.write(id, data);
    if (owner === "pipe") return this.sessions.write(id, data);
    return false;
  }

  kill(id: string): boolean {
    const owner = this.owners.get(id);
    if (owner === "pty") return this.ptys.kill(id);
    if (owner === "pipe") return this.sessions.kill(id);
    return false;
  }

  killAll(): void {
    this.ptys.killAll();
    this.sessions.killAll();
    this.owners.clear();
  }
}

export const terminalService = new TerminalService();
