// 🏃 Shared one-shot process runner.
//
// 💡 Every external command Main runs on behalf of the user (Git,
// diagnostics, tasks) goes through here so the safety rules live in
// exactly one place: no shell, bare executable names only, separated
// argv, a validated working directory, a bounded timeout with a
// SIGTERM → SIGKILL escalation, and separately capped stdout/stderr.
// 💡 Callers may also pass an AbortSignal to stop the child early;
// that uses the same SIGTERM → SIGKILL escalation as the timeout.

import { spawn } from "node:child_process";
import { statSync } from "node:fs";
import { PROCESS_EXECUTION_LIMIT_LIMITS } from "../../shared/process-execution-limit-info.ts";

export type ProcessRunOptions = {
  command: string;
  args: string[];
  cwd: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  maxOutputBytes?: number;
  killGraceMs?: number;
  signal?: AbortSignal;
};

export type ProcessRunResult = {
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  stopped: boolean;
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  durationMs: number;
};

export const DEFAULT_TIMEOUT_MS =
  PROCESS_EXECUTION_LIMIT_LIMITS.defaultTimeoutMs;
export const MAX_TIMEOUT_MS =
  PROCESS_EXECUTION_LIMIT_LIMITS.maxTimeoutMs;
export const DEFAULT_MAX_OUTPUT_BYTES =
  PROCESS_EXECUTION_LIMIT_LIMITS.defaultOutputBytes;
export const MAX_OUTPUT_BYTES =
  PROCESS_EXECUTION_LIMIT_LIMITS.maxOutputBytes;
const KILL_GRACE_MS = PROCESS_EXECUTION_LIMIT_LIMITS.killGraceMs;
const MAX_ARGS = PROCESS_EXECUTION_LIMIT_LIMITS.maxArgs;
const MAX_ARG_LENGTH = PROCESS_EXECUTION_LIMIT_LIMITS.maxArgChars;

/** 💡 Only bare executable names ("git", "node") — never paths. */
export function assertBareCommand(command: string): void {
  if (
    typeof command !== "string" ||
    command.length === 0 ||
    command === "." ||
    command === ".." ||
    /\s/.test(command) ||
    command.includes("/") ||
    command.includes("\\") ||
    command.includes("\0")
  ) {
    throw new Error("A bare executable name is required.");
  }
}

export function validateArgs(args: string[]): void {
  if (
    !Array.isArray(args) ||
    args.length > MAX_ARGS ||
    args.some(
      (arg) =>
        typeof arg !== "string" ||
        arg.length > MAX_ARG_LENGTH ||
        arg.includes("\0"),
    )
  ) {
    throw new Error("Invalid process arguments.");
  }
}

export function validateEnv(env: NodeJS.ProcessEnv | undefined): void {
  if (env === undefined) return;
  for (const key of Object.keys(env)) {
    if (key.length === 0 || key.includes("=") || key.includes("\0")) {
      throw new Error("Invalid process environment.");
    }
  }
}

export function validateCwd(cwd: string): void {
  let isDirectory = false;
  try {
    isDirectory = statSync(cwd).isDirectory();
  } catch {
    isDirectory = false;
  }
  if (!isDirectory) {
    throw new Error("Working directory does not exist.");
  }
}

export function clampTimeout(timeoutMs: number | undefined): number {
  if (timeoutMs === undefined) return DEFAULT_TIMEOUT_MS;
  if (
    typeof timeoutMs !== "number" ||
    !Number.isFinite(timeoutMs) ||
    timeoutMs <= 0
  ) {
    throw new Error("Invalid timeout.");
  }
  return Math.min(Math.floor(timeoutMs), MAX_TIMEOUT_MS);
}

function clampMaxOutput(maxOutputBytes: number | undefined): number {
  if (maxOutputBytes === undefined) return DEFAULT_MAX_OUTPUT_BYTES;
  if (
    typeof maxOutputBytes !== "number" ||
    !Number.isFinite(maxOutputBytes) ||
    maxOutputBytes <= 0
  ) {
    throw new Error("Invalid output limit.");
  }
  return Math.min(Math.floor(maxOutputBytes), MAX_OUTPUT_BYTES);
}

export async function runProcess(
  options: ProcessRunOptions,
): Promise<ProcessRunResult> {
  assertBareCommand(options.command);
  validateArgs(options.args);
  validateEnv(options.env);
  validateCwd(options.cwd);
  const timeoutMs = clampTimeout(options.timeoutMs);
  const maxOutputBytes = clampMaxOutput(options.maxOutputBytes);
  const killGraceMs = options.killGraceMs ?? KILL_GRACE_MS;
  if (
    typeof killGraceMs !== "number" ||
    !Number.isFinite(killGraceMs) ||
    killGraceMs < 0
  ) {
    throw new Error("Invalid kill grace.");
  }
  const startedAt = Date.now();
  if (options.signal?.aborted) {
    return {
      exitCode: null,
      signal: null,
      timedOut: false,
      stopped: true,
      stdout: "",
      stderr: "",
      stdoutTruncated: false,
      stderrTruncated: false,
      durationMs: Date.now() - startedAt,
    };
  }

  return new Promise<ProcessRunResult>((resolvePromise, rejectPromise) => {
    const child = spawn(options.command, options.args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      shell: false,
      windowsHide: true,
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let stdoutTruncated = false;
    let stderrTruncated = false;
    let timedOut = false;
    let stopped = false;
    let settled = false;
    let killTimer: ReturnType<typeof setTimeout> | null = null;

    // 🛑 Shared SIGTERM → SIGKILL escalation for timeout and stop.
    function terminate(): void {
      try {
        child.kill("SIGTERM");
      } catch {
        // 💡 Already gone.
      }
      if (killTimer !== null) return;
      killTimer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {
          // 💡 Already gone.
        }
      }, killGraceMs);
      killTimer.unref();
    }

    function onAbort(): void {
      stopped = true;
      terminate();
    }
    options.signal?.addEventListener("abort", onAbort, { once: true });

    function capture(
      chunk: Buffer,
      chunks: Buffer[],
      bytes: number,
      markTruncated: () => void,
    ): number {
      if (bytes >= maxOutputBytes) {
        markTruncated();
        return bytes;
      }
      const room = maxOutputBytes - bytes;
      if (chunk.length > room) {
        chunks.push(chunk.subarray(0, room));
        markTruncated();
        return bytes + room;
      }
      chunks.push(chunk);
      return bytes + chunk.length;
    }

    child.stdout?.on("data", (chunk: Buffer) => {
      stdoutBytes = capture(chunk, stdoutChunks, stdoutBytes, () => {
        stdoutTruncated = true;
      });
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderrBytes = capture(chunk, stderrChunks, stderrBytes, () => {
        stderrTruncated = true;
      });
    });

    const timer = setTimeout(() => {
      timedOut = true;
      terminate();
    }, timeoutMs);
    timer.unref();

    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (killTimer !== null) clearTimeout(killTimer);
      options.signal?.removeEventListener("abort", onAbort);
      rejectPromise(
        new Error(`Failed to start ${options.command}: ${error.message}`),
      );
    });

    child.on("close", (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (killTimer !== null) clearTimeout(killTimer);
      options.signal?.removeEventListener("abort", onAbort);
      resolvePromise({
        exitCode: timedOut || stopped ? null : code,
        signal,
        timedOut,
        stopped,
        stdout: Buffer.concat(stdoutChunks).toString("utf8"),
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
        stdoutTruncated,
        stderrTruncated,
        durationMs: Date.now() - startedAt,
      });
    });
  });
}
