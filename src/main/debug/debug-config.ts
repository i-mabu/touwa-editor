// 🐛 External debug adapter configuration.
//
// 💡 Workspaces can register Debug Adapter Protocol servers in
// .touwa/debug.json. When a file whose extension matches an adapter
// is debugged, that adapter is used instead of the built-in Node.js
// debugger. The file is validated strictly: a broken configuration
// is reported, never partially applied.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { assertBareCommand } from "../process/process-runner.ts";

export type DebugAdapterDef = {
  id: string;
  command: string;
  args: string[];
  extensions: string[];
};

export type DebugConfigResult = {
  adapters: DebugAdapterDef[];
  error: string | null;
};

const MAX_ADAPTERS = 10;
const MAX_ADAPTER_ID_LENGTH = 64;
const MAX_ADAPTER_ARGS = 32;
const MAX_ADAPTER_ARG_LENGTH = 1024;
const MAX_ADAPTER_EXTENSIONS = 16;
const EXTENSION_PATTERN = /^\.[a-z0-9]+$/i;

/** 💡 Parses and validates the content of .touwa/debug.json. */
export function parseDebugConfig(text: string): DebugAdapterDef[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("debug.json の JSON が不正です。");
  }
  if (
    typeof data !== "object" ||
    data === null ||
    !Array.isArray((data as { adapters?: unknown }).adapters)
  ) {
    throw new Error("debug.json には adapters 配列が必要です。");
  }
  const rawAdapters = (data as { adapters: unknown[] }).adapters;
  if (rawAdapters.length > MAX_ADAPTERS) {
    throw new Error(`アダプタは最大 ${MAX_ADAPTERS} 件までです。`);
  }
  const seen = new Set<string>();
  const adapters: DebugAdapterDef[] = [];
  for (const raw of rawAdapters) {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("アダプタの形式が不正です。");
    }
    const entry = raw as Record<string, unknown>;
    const id = entry.id;
    if (
      typeof id !== "string" ||
      id.length === 0 ||
      id.length > MAX_ADAPTER_ID_LENGTH
    ) {
      throw new Error("アダプタの id が不正です。");
    }
    if (seen.has(id)) {
      throw new Error(`アダプタ id が重複しています: ${id}`);
    }
    seen.add(id);
    const command = entry.command;
    if (typeof command !== "string") {
      throw new Error("アダプタの command が不正です。");
    }
    try {
      assertBareCommand(command);
    } catch {
      throw new Error("アダプタの command が不正です。");
    }
    const args = entry.args;
    if (
      !Array.isArray(args) ||
      args.length > MAX_ADAPTER_ARGS ||
      args.some(
        (arg) =>
          typeof arg !== "string" ||
          arg.length > MAX_ADAPTER_ARG_LENGTH ||
          arg.includes("\0"),
      )
    ) {
      throw new Error("アダプタの args が不正です。");
    }
    const extensions = entry.extensions;
    if (
      !Array.isArray(extensions) ||
      extensions.length === 0 ||
      extensions.length > MAX_ADAPTER_EXTENSIONS ||
      extensions.some(
        (ext) => typeof ext !== "string" || !EXTENSION_PATTERN.test(ext),
      )
    ) {
      throw new Error("アダプタの extensions が不正です。");
    }
    adapters.push({
      id,
      command,
      args: args as string[],
      extensions: (extensions as string[]).map((ext) => ext.toLowerCase()),
    });
  }
  return adapters;
}

/** 💡 Loads .touwa/debug.json; a missing file means no adapters. */
export async function loadDebugConfig(
  root: string,
): Promise<DebugConfigResult> {
  let text: string;
  try {
    text = await readFile(path.join(root, ".touwa", "debug.json"), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { adapters: [], error: null };
    }
    return {
      adapters: [],
      error:
        error instanceof Error
          ? error.message
          : "debug.json を読めませんでした。",
    };
  }
  try {
    return { adapters: parseDebugConfig(text), error: null };
  } catch (error) {
    return {
      adapters: [],
      error: error instanceof Error ? error.message : "debug.json が不正です。",
    };
  }
}

/** 💡 The adapter registered for a file's extension, if any. */
export function adapterForPath(
  adapters: DebugAdapterDef[],
  relativePath: string,
): DebugAdapterDef | null {
  const ext = path.extname(relativePath).toLowerCase();
  if (ext === "") return null;
  return adapters.find((adapter) => adapter.extensions.includes(ext)) ?? null;
}
