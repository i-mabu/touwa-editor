// 💡 ▶️ Tasks service.
//
// 💡 Tasks are declared in `.touwa/tasks.json` inside the workspace and
// run only when the user presses the run button — nothing is ever
// executed automatically. The renderer sends only a label; Main
// re-reads and re-validates the file at run time, so a task file
// that was edited after listing cannot smuggle new commands in.

import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  assertBareCommand,
  runProcess,
  type ProcessRunResult,
} from "../process/process-runner.ts";
import { assertWorkspacePath } from "../workspace/path-security.ts";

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
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  durationMs: number;
};

const MAX_TASKS = 20;
const MAX_LABEL_LENGTH = 100;
const MAX_TASK_ARGS = 64;
const TASK_TIMEOUT_MS = 120_000;

/** 💡 Parses and strictly validates the tasks.json content. */
export function parseTasksFile(text: string): TaskDef[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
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
          typeof arg !== "string" || arg.length > 32_768 || arg.includes("\0"),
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

/** 💡 Runs one declared task, looked up by label at run time. */
export async function runTask(
  root: string,
  label: string,
): Promise<TaskRunResult> {
  const { tasks, error } = await loadTasks(root);
  if (error !== null) throw new Error(error);
  const task = tasks.find((candidate) => candidate.label === label);
  if (!task) throw new Error(`Task not found: ${label}`);
  const cwd = task.cwd === "." ? root : assertWorkspacePath(root, task.cwd);
  const result: ProcessRunResult = await runProcess({
    command: task.command,
    args: task.args,
    cwd,
    timeoutMs: TASK_TIMEOUT_MS,
  });
  return {
    label: task.label,
    exitCode: result.exitCode,
    signal: result.signal,
    timedOut: result.timedOut,
    stdout: result.stdout,
    stderr: result.stderr,
    stdoutTruncated: result.stdoutTruncated,
    stderrTruncated: result.stderrTruncated,
    durationMs: result.durationMs,
  };
}
