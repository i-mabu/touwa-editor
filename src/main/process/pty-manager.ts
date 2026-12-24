// 🖥️ Pseudo-terminal sessions via node-pty.
//
// 💡 node-pty is a native module, so it is loaded lazily and treated as
// optional: when it cannot be loaded (unsupported platform, missing
// prebuild), `available()` reports false and the terminal service
// falls back to plain pipes. The loader is injectable for tests.

import { existsSync } from "node:fs";
import path from "node:path";
import type {
  SessionDataEvent,
  SessionExitEvent,
  SessionStartOptions,
} from "./session-manager.ts";
import { TERMINAL_LIMITS } from "../../shared/terminal-info.ts";
import {
  assertBareCommand,
  validateArgs,
  validateCwd,
} from "./process-runner.ts";

export const DEFAULT_PTY_COLS = TERMINAL_LIMITS.defaultCols;
export const DEFAULT_PTY_ROWS = TERMINAL_LIMITS.defaultRows;
const MAX_WRITE_CHARS = TERMINAL_LIMITS.ptyWriteChars;
const MAX_DIMENSION = TERMINAL_LIMITS.maxDimension;

export type PtyProcessLike = {
  onData: (callback: (data: string) => void) => void;
  onExit: (
    callback: (event: { exitCode: number; signal?: number }) => void,
  ) => void;
  write: (data: string) => void;
  resize: (cols: number, rows: number) => void;
  kill: (signal?: string) => void;
};

export type PtyModuleLike = {
  spawn: (
    file: string,
    args: string[],
    options: {
      name: string;
      cols: number;
      rows: number;
      cwd: string;
      env: NodeJS.ProcessEnv;
    },
  ) => PtyProcessLike;
};

export type PtyLoader = () => Promise<PtyModuleLike>;

async function loadModule(): Promise<PtyModuleLike> {
  // 🏗️ A variable specifier keeps the native module out of the bundle;
  // electron-vite also lists node-pty as external.
  const specifier: string = "node-pty";
  const loaded = (await import(/* @vite-ignore */ specifier)) as {
    default?: PtyModuleLike;
  } & PtyModuleLike;
  return loaded.default ?? loaded;
}

/**
 * Resolves a bare executable name on Windows by searching PATH with
 * PATHEXT, mirroring what the OS loader would do. Names that already
 * carry a path or an extension, and misses, pass through unchanged.
 */
export function resolveWindowsExecutable(
  command: string,
  env: NodeJS.ProcessEnv,
  exists: (candidate: string) => boolean,
): string {
  if (command.includes("/") || command.includes("\\")) return command;
  if (path.extname(command) !== "") return command;
  const dirs = (env.PATH ?? "").split(";").filter((d) => d.length > 0);
  const extensions = (env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM")
    .split(";")
    .filter((e) => e.length > 0);
  for (const dir of dirs) {
    for (const extension of extensions) {
      const candidate = `${dir}\\${command}${extension}`;
      if (exists(candidate)) return candidate;
    }
  }
  return command;
}

export type PtyStartOptions = SessionStartOptions & {
  cols?: number;
  rows?: number;
};

export type PtyHandlers = {
  onData: (event: SessionDataEvent) => void;
  onExit: (event: SessionExitEvent) => void;
};

export class PtyManager {
  private readonly loader: PtyLoader;
  private readonly sessions = new Map<string, PtyProcessLike>();
  private counter = 0;
  private modulePromise: Promise<PtyModuleLike> | null = null;

  constructor(loader: PtyLoader = loadModule) {
    this.loader = loader;
  }

  private load(): Promise<PtyModuleLike> {
    if (this.modulePromise === null) {
      this.modulePromise = this.loader();
    }
    return this.modulePromise;
  }

  async available(): Promise<boolean> {
    try {
      await this.load();
      return true;
    } catch {
      return false;
    }
  }

  async start(
    options: PtyStartOptions,
    handlers: PtyHandlers,
  ): Promise<string> {
    assertBareCommand(options.command);
    validateArgs(options.args);
    validateCwd(options.cwd);
    const pty = await this.load();
    let command = options.command;
    if (process.platform === "win32") {
      command = resolveWindowsExecutable(
        command,
        options.env ?? process.env,
        existsSync,
      );
    }
    this.counter += 1;
    const id = `pty-${this.counter}`;
    const proc = pty.spawn(command, options.args, {
      name: "xterm-256color",
      cols: options.cols ?? DEFAULT_PTY_COLS,
      rows: options.rows ?? DEFAULT_PTY_ROWS,
      cwd: options.cwd,
      env: options.env ?? process.env,
    });
    this.sessions.set(id, proc);
    proc.onData((data) => {
      handlers.onData({ id, stream: "stdout", text: data });
    });
    proc.onExit(({ exitCode, signal }) => {
      this.sessions.delete(id);
      handlers.onExit({
        id,
        exitCode: typeof exitCode === "number" ? exitCode : null,
        signal: signal !== undefined ? String(signal) : null,
      });
    });
    return id;
  }

  has(id: string): boolean {
    return this.sessions.has(id);
  }

  write(id: string, data: string): boolean {
    const proc = this.sessions.get(id);
    if (!proc) return false;
    proc.write(
      data.length > MAX_WRITE_CHARS ? data.slice(0, MAX_WRITE_CHARS) : data,
    );
    return true;
  }

  resize(id: string, cols: number, rows: number): boolean {
    const proc = this.sessions.get(id);
    if (!proc) return false;
    if (
      !Number.isInteger(cols) ||
      !Number.isInteger(rows) ||
      cols < 1 ||
      rows < 1 ||
      cols > MAX_DIMENSION ||
      rows > MAX_DIMENSION
    ) {
      return false;
    }
    proc.resize(cols, rows);
    return true;
  }

  kill(id: string): boolean {
    const proc = this.sessions.get(id);
    if (!proc) return false;
    this.sessions.delete(id);
    try {
      proc.kill();
    } catch {
      // 💡 Already gone.
    }
    return true;
  }

  killAll(): void {
    for (const id of [...this.sessions.keys()]) this.kill(id);
  }
}
