// 🐛 Known debug adapter catalog and detection.
//
// 💡 Bundling a debug adapter per language would be heavy, so the
// editor instead knows the common DAP adapters, detects whether
// their command is on PATH, and uses the detected one directly for
// languages whose launch shape is known (Python/debugpy, Go/dlv).
// Languages that need a built binary or a non-stdio transport
// (Rust/C/C++, Ruby) are detection-and-guidance only: the panel
// shows what was found and how to wire it up in .touwa/debug.json.
// Detection only stats PATH entries; nothing is executed, commands
// stay bare names, and spawning still goes through shell: false.

import { constants } from "node:fs";
import { access } from "node:fs/promises";
import path from "node:path";
import {
  DEBUG_ADAPTER_DETECTION_DEFAULT_PATHEXT,
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS,
} from "../../shared/debug-adapter-detection-limit-info.ts";
import type { DebugAdapterDef } from "./debug-config.ts";

export type KnownAdapterCandidate = {
  command: string;
  args: string[];
};

export type KnownDebugAdapter = {
  id: string;
  label: string;
  extensions: string[];
  // 💡 "auto" adapters launch directly when detected; "manual" ones
  // only guide the user to a .touwa/debug.json definition.
  mode: "auto" | "manual";
  candidates: KnownAdapterCandidate[];
  launch: Record<string, unknown>;
  hint: string;
};

export type DebugAdapterStatus = {
  id: string;
  label: string;
  extensions: string[];
  mode: "auto" | "manual";
  detectedCommand: string | null;
  hint: string;
};

export const KNOWN_DEBUG_ADAPTERS: KnownDebugAdapter[] = [
  {
    id: "python-debugpy",
    label: "Python (debugpy)",
    extensions: [".py"],
    mode: "auto",
    candidates: [
      { command: "python3", args: ["-m", "debugpy.adapter"] },
      { command: "python", args: ["-m", "debugpy.adapter"] },
    ],
    launch: { console: "internalConsole", justMyCode: true },
    hint: "Python に debugpy が必要です（pip install debugpy）。",
  },
  {
    id: "go-dlv",
    label: "Go (Delve)",
    extensions: [".go"],
    mode: "auto",
    candidates: [{ command: "dlv", args: ["dap"] }],
    launch: { mode: "debug" },
    hint: "Delve（dlv）が必要です（go install github.com/go-delve/delve/cmd/dlv@latest）。",
  },
  {
    id: "native-lldb",
    label: "Rust / C / C++ (lldb-dap / gdb)",
    extensions: [".rs", ".c", ".h", ".cpp", ".cc", ".cxx", ".hpp"],
    mode: "manual",
    candidates: [
      { command: "lldb-dap", args: [] },
      { command: "gdb", args: ["--interpreter=dap"] },
    ],
    launch: {},
    hint: "ビルド済みバイナリが対象のため、.touwa/debug.json でアダプターを定義してください。",
  },
  {
    id: "ruby-rdbg",
    label: "Ruby (rdbg)",
    extensions: [".rb"],
    mode: "manual",
    candidates: [{ command: "rdbg", args: [] }],
    launch: {},
    hint: "rdbg は TCP 接続のため、.touwa/debug.json で stdio 対応アダプターを定義してください。",
  },
];

/** 💡 The catalog entry covering a file's extension, if any. */
export function knownAdapterForPath(
  relativePath: string,
): KnownDebugAdapter | null {
  const ext = path.extname(relativePath).toLowerCase();
  if (ext === "") return null;
  return (
    KNOWN_DEBUG_ADAPTERS.find((adapter) =>
      adapter.extensions.includes(ext),
    ) ?? null
  );
}

export type CommandExists = (command: string) => Promise<boolean>;

/** 🔍 Whether a bare command name resolves on PATH (stat only). */
export async function commandOnPath(
  command: string,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): Promise<boolean> {
  const pathValue = env.PATH ?? env.Path ?? "";
  const directories = pathValue.split(path.delimiter).filter(Boolean);
  const extensions =
    platform === "win32"
      ? (env.PATHEXT ?? DEBUG_ADAPTER_DETECTION_DEFAULT_PATHEXT)
          .split(";")
          .filter(Boolean)
          .map((ext) => ext.toLowerCase())
      : [""];
  // 💡 全候補を並行に確認する。逐次だと PATH が長い環境で遅くなる。
  const checks = directories.flatMap((directory) =>
    extensions.map(async (ext) => {
      try {
        await access(
          path.join(directory, command + ext),
          platform === "win32" ? constants.F_OK : constants.X_OK,
        );
        return true;
      } catch {
        return false;
      }
    }),
  );
  return (await Promise.all(checks)).some(Boolean);
}

// 💡 既定の検出結果は短時間だけ再利用する。一覧表示のたびに
// 💡 PATH 全体を走査しないためのもので、環境変化は数秒で追随する。
const DETECTION_CACHE_MS =
  DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS.detectionCacheMs;
let detectionCache: {
  at: number;
  statuses: DebugAdapterStatus[];
} | null = null;

/** 📋 全カタログ項目の検出状態を、カタログ順で返す。 */
export async function detectKnownAdapters(
  exists?: CommandExists,
): Promise<DebugAdapterStatus[]> {
  const useCache = exists === undefined;
  if (
    useCache &&
    detectionCache !== null &&
    Date.now() - detectionCache.at < DETECTION_CACHE_MS
  ) {
    return detectionCache.statuses;
  }
  const check = exists ?? ((command: string) => commandOnPath(command));
  const statuses = await Promise.all(
    KNOWN_DEBUG_ADAPTERS.map(async (adapter) => {
      let detectedCommand: string | null = null;
      for (const candidate of adapter.candidates) {
        if (await check(candidate.command)) {
          detectedCommand = candidate.command;
          break;
        }
      }
      return {
        id: adapter.id,
        label: adapter.label,
        extensions: [...adapter.extensions],
        mode: adapter.mode,
        detectedCommand,
        hint: adapter.hint,
      };
    }),
  );
  if (useCache) detectionCache = { at: Date.now(), statuses };
  return statuses;
}

/**
 * 💡 A ready-to-run adapter definition for a file, when its catalog
 * entry is auto-launchable and its command was detected.
 */
export async function detectedAdapterForPath(
  relativePath: string,
  exists: CommandExists = (command) => commandOnPath(command),
): Promise<DebugAdapterDef | null> {
  const known = knownAdapterForPath(relativePath);
  if (known === null || known.mode !== "auto") return null;
  for (const candidate of known.candidates) {
    if (await exists(candidate.command)) {
      return {
        id: known.id,
        command: candidate.command,
        args: [...candidate.args],
        extensions: [...known.extensions],
        launch: { ...known.launch },
      };
    }
  }
  return null;
}

/** 💡 Japanese guidance when no debugger can launch a file. */
export function noDebuggerMessage(relativePath: string): string {
  const known = knownAdapterForPath(relativePath);
  if (known === null) {
    return "このファイル形式のデバッガーがありません。.touwa/debug.json でアダプターを定義してください。";
  }
  return `${known.label} のデバッガーを開始できません。${known.hint}`;
}
