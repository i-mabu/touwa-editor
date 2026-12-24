// 💡 ▶️ Tasks service.
//
// 💡 Tasks are declared in `.touwa/tasks.json` inside the workspace and
// run only when the user presses the run button — nothing is ever
// executed automatically. The renderer sends only a label; Main
// re-reads and re-validates the file at run time, so a task file
// that was edited after listing cannot smuggle new commands in.
// 💡 A running task can be stopped by label; stopping only aborts
// the child Main itself started for that label.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseJsonFileText } from "../json-file.ts";
import {
  assertBareCommand,
  runProcess,
  type ProcessRunResult,
} from "../process/process-runner.ts";
import { assertWorkspacePath } from "../workspace/path-security.ts";
import { TASK_EXECUTION_LIMITS } from "../../shared/task-execution-info.ts";

export type TaskDef = {
  label: string;
  command: string;
  args: string[];
  cwd: string;
};

export type TasksListResult = {
  tasks: TaskDef[];
  error: string | null;
};

export type TaskRunResult = {
  label: string;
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

const MAX_TASKS = TASK_EXECUTION_LIMITS.workspaceTasks;
const MAX_LABEL_LENGTH = TASK_EXECUTION_LIMITS.taskLabelChars;
const MAX_TASK_ARGS = TASK_EXECUTION_LIMITS.workspaceArgs;
const MAX_TASK_ARG_LENGTH = TASK_EXECUTION_LIMITS.workspaceArgChars;
const TASK_TIMEOUT_MS = TASK_EXECUTION_LIMITS.timeoutMs;

// 🛑 One AbortController per running label, so stop can find it.
const runningTasks = new Map<string, AbortController>();

export type TaskStopResult = {
  label: string;
  stopped: boolean;
};

/** 💡 Whether a task with this label is currently running. */
export function isTaskRunning(label: string): boolean {
  return runningTasks.has(label);
}

/** 🛑 Stops the running task with this label, if there is one. */
export function stopTask(label: string): TaskStopResult {
  const controller = runningTasks.get(label);
  if (controller === undefined) return { label, stopped: false };
  controller.abort();
  return { label, stopped: true };
}

/** 💡 Parses and strictly validates the tasks.json content. */
export function parseTasksFile(text: string): TaskDef[] {
  let data: unknown;
  try {
    data = parseJsonFileText(text);
  } catch {
    throw new Error("tasks.json の JSON が不正です。");
  }
  if (
    typeof data !== "object" ||
    data === null ||
    !Array.isArray((data as { tasks?: unknown }).tasks)
  ) {
    throw new Error("tasks.json には tasks 配列が必要です。");
  }
  const rawTasks = (data as { tasks: unknown[] }).tasks;
  if (rawTasks.length > MAX_TASKS) {
    throw new Error(`タスクは最大 ${MAX_TASKS} 件までです。`);
  }
  const seen = new Set<string>();
  const tasks: TaskDef[] = [];
  for (const raw of rawTasks) {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("タスクの形式が不正です。");
    }
    const entry = raw as Record<string, unknown>;
    const label = entry.label;
    if (
      typeof label !== "string" ||
      label.length === 0 ||
      label.length > MAX_LABEL_LENGTH
    ) {
      throw new Error("タスクの label が不正です。");
    }
    if (seen.has(label)) {
      throw new Error(`タスクラベルが重複しています: ${label}`);
    }
    seen.add(label);
    const command = entry.command;
    if (typeof command !== "string") {
      throw new Error("タスクの command が不正です。");
    }
    try {
      assertBareCommand(command);
    } catch {
      throw new Error("タスクの command が不正です。");
    }
    const args = entry.args;
    if (
      !Array.isArray(args) ||
      args.length > MAX_TASK_ARGS ||
      args.some(
        (arg) =>
          typeof arg !== "string" || arg.length > MAX_TASK_ARG_LENGTH || arg.includes("\0"),
      )
    ) {
      throw new Error("タスクの args が不正です。");
    }
    const cwd = entry.cwd;
    if (cwd !== undefined && typeof cwd !== "string") {
      throw new Error("タスクの cwd が不正です。");
    }
    tasks.push({
      label,
      command,
      args: args as string[],
      cwd: cwd ?? ".",
    });
  }
  return tasks;
}

function tasksFilePath(root: string): string {
  return path.join(root, ".touwa", "tasks.json");
}

/** 💡 Lists the declared tasks; a missing file is an empty list. */
export async function loadTasks(root: string): Promise<TasksListResult> {
  let text: string;
  try {
    text = await readFile(tasksFilePath(root), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { tasks: [], error: null };
    }
    return {
      tasks: [],
      error:
        error instanceof Error
          ? error.message
          : "tasks.json を読めませんでした。",
    };
  }
  try {
    return { tasks: parseTasksFile(text), error: null };
  } catch (error) {
    return {
      tasks: [],
      error: error instanceof Error ? error.message : "tasks.json が不正です。",
    };
  }
}

/**
 * 💡 Runs one task definition Main itself constructed (for example an
 * extension-provided task in an app-decided shape). The label is the
 * stop key; a label that is already running is rejected.
 */
export async function runTaskDefinition(
  root: string,
  definition: TaskDef,
): Promise<TaskRunResult> {
  assertBareCommand(definition.command);
  const cwd =
    definition.cwd === "." ? root : assertWorkspacePath(root, definition.cwd);
  if (runningTasks.has(definition.label)) {
    throw new Error(`タスクは既に実行中です: ${definition.label}`);
  }
  const controller = new AbortController();
  runningTasks.set(definition.label, controller);
  try {
    const result: ProcessRunResult = await runProcess({
      command: definition.command,
      args: definition.args,
      cwd,
      timeoutMs: TASK_TIMEOUT_MS,
      maxOutputBytes: TASK_EXECUTION_LIMITS.outputBytesPerStream,
      killGraceMs: TASK_EXECUTION_LIMITS.killGraceMs,
      signal: controller.signal,
    });
    return {
      label: definition.label,
      exitCode: result.exitCode,
      signal: result.signal,
      timedOut: result.timedOut,
      stopped: result.stopped,
      stdout: result.stdout,
      stderr: result.stderr,
      stdoutTruncated: result.stdoutTruncated,
      stderrTruncated: result.stderrTruncated,
      durationMs: result.durationMs,
    };
  } finally {
    if (runningTasks.get(definition.label) === controller) {
      runningTasks.delete(definition.label);
    }
  }
}

/** 💡 Runs one declared task, looked up by label at run time. */
export async function runTask(
  root: string,
  label: string,
): Promise<TaskRunResult> {
  const { tasks, error } = await loadTasks(root);
  if (error !== null) throw new Error(error);
  const task = tasks.find((candidate) => candidate.label === label);
  if (!task) throw new Error(`Task not found: ${label}`);
  return runTaskDefinition(root, task);
}
