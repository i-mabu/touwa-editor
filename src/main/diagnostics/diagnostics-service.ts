// 🩺 Diagnostics service (Problems panel backend).
//
// 🧩 Runs the workspace's own TypeScript compiler (`tsc --noEmit`) and
// parses its output into the shared Diagnostic shape. A workspace
// without a tsconfig or without its own TypeScript install reports
// itself unavailable with a reason, instead of failing.

import { existsSync } from "node:fs";
import path from "node:path";
import { runProcess } from "../process/process-runner.ts";
import { TYPECHECK_EXECUTION_LIMIT_LIMITS } from "../../shared/typecheck-execution-limit-info.ts";

export type Diagnostic = {
  relativePath: string;
  line: number;
  column: number;
  severity: "error" | "warning";
  code: string;
  message: string;
  source: string;
};

export type DiagnosticsResult = {
  available: boolean;
  reason: string | null;
  diagnostics: Diagnostic[];
  truncated: boolean;
};

export const MAX_DIAGNOSTICS =
  TYPECHECK_EXECUTION_LIMIT_LIMITS.diagnosticsReturned;
const TSC_TIMEOUT_MS = TYPECHECK_EXECUTION_LIMIT_LIMITS.timeoutMs;
const TSC_MAX_OUTPUT_BYTES =
  TYPECHECK_EXECUTION_LIMIT_LIMITS.maxOutputBytes;

const POSITIONED = /^(.+?)\((\d+),(\d+)\): (error|warning) (TS\d+): (.*)$/;
const GLOBAL = /^(error|warning) (TS\d+): (.*)$/;

/** 💡 Parses `tsc --pretty false` output into diagnostics. */
export function parseTscOutput(output: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  // 💡 tsc terminates lines with CRLF on Windows; split on either ending
  // and trim, or the anchored patterns above never match (the trailing
  // "\r" is not matched by "." and blocks "$").
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0) continue;
    const positioned = POSITIONED.exec(line);
    if (positioned) {
      diagnostics.push({
        relativePath: positioned[1].split(path.sep).join("/"),
        line: Number(positioned[2]),
        column: Number(positioned[3]),
        severity: positioned[4] === "error" ? "error" : "warning",
        code: positioned[5],
        message: positioned[6],
        source: "tsc",
      });
      continue;
    }
    const global = GLOBAL.exec(line);
    if (global) {
      diagnostics.push({
        relativePath: "",
        line: 0,
        column: 0,
        severity: global[1] === "error" ? "error" : "warning",
        code: global[2],
        message: global[3],
        source: "tsc",
      });
    }
  }
  return diagnostics;
}

function unavailable(reason: string): DiagnosticsResult {
  return { available: false, reason, diagnostics: [], truncated: false };
}

export async function runDiagnostics(root: string): Promise<DiagnosticsResult> {
  if (!existsSync(path.join(root, "tsconfig.json"))) {
    return unavailable(
      "tsconfig.json が見つからないため、型チェックを利用できません。",
    );
  }
  const tscBin = path.join(root, "node_modules", "typescript", "bin", "tsc");
  if (!existsSync(tscBin)) {
    return unavailable(
      "ワークスペースに TypeScript がインストールされていないため、型チェックを利用できません。",
    );
  }
  const result = await runProcess({
    command: "node",
    args: [tscBin, "--noEmit", "--pretty", "false"],
    cwd: root,
    timeoutMs: TSC_TIMEOUT_MS,
    maxOutputBytes: TSC_MAX_OUTPUT_BYTES,
  });
  const all = parseTscOutput(`${result.stdout}\n${result.stderr}`);
  const truncated = all.length > MAX_DIAGNOSTICS;
  return {
    available: true,
    reason: null,
    diagnostics: truncated ? all.slice(0, MAX_DIAGNOSTICS) : all,
    truncated,
  };
}
