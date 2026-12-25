// 🏃 プロセス実行制限まわりの規則と上限の正本。
// 💡 上限はプロセス実行まわりの実在する制限を集約し、
// 💡 Main 側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 タスク実行・デバッグ実行の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 プロセス実行制限まわりの上限値。Main 側も同じ値を参照する。 */
export const PROCESS_EXECUTION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  commandRuleCount: 3,
  argumentRuleCount: 3,
  timeoutRuleCount: 3,
  outputRuleCount: 3,
  requestRuleCount: 3,
  accessRuleCount: 1,
  maxArgs: 256,
  maxArgChars: 32_768,
  defaultTimeoutMs: 30_000,
  maxTimeoutMs: 120_000,
  killGraceMs: 1500,
  defaultOutputBytes: 1_000_000,
  maxOutputBytes: 16_000_000,
  outputStreams: 2,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 プロセス実行制限まわりの分類。 */
export type ProcessExecutionLimitCategoryId =
  | "command" | "argument" | "timeout"
  | "output" | "request" | "access";

/** 💡 プロセス実行制限まわりの分類の一覧と説明。 */
export const PROCESS_EXECUTION_LIMIT_CATEGORY_VALUES: readonly {
  id: ProcessExecutionLimitCategoryId; description: string;
}[] = [
  { id: "command", description: "実行ファイル名・シェル・作業フォルダーの扱い" },
  { id: "argument", description: "引数と環境変数の検証の扱い" },
  { id: "timeout", description: "実行時間・停止・強制終了の扱い" },
  { id: "output", description: "標準出力と標準エラー出力の上限の扱い" },
  { id: "request", description: "この情報の参照の頻度と一覧・IDの入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 プロセス実行制限まわりの上限1件。単位は count / bytes / chars / ms。 */
export interface ProcessExecutionLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "bytes" | "chars" | "ms";
  description: string;
}

/** 💡 プロセス実行制限まわりの規則1件の公開情報。 */
export interface ProcessExecutionLimitRuleInfo {
  id: string; title: string; description: string;
  category: ProcessExecutionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ProcessExecutionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 プロセス実行制限まわりの規則が持つ項目。 */
export const PROCESS_EXECUTION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（command / argument / timeout / output / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function pelLimit(name: string, value: number,
  unit: ProcessExecutionLimitLimitInfo["unit"],
  description: string): ProcessExecutionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = PROCESS_EXECUTION_LIMIT_LIMITS;

/** 💡 プロセス実行制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const PROCESS_EXECUTION_LIMIT_RULES:
  readonly ProcessExecutionLimitRuleInfo[] = [
  { id: "command.bareName", title: "実行ファイル名の検証",
    description: "実行できるのは空白や区切り文字を含まない実行ファイル名だけで、パス指定は受け付けない",
    category: "command", pattern: "git", examples: ["git", "node"],
    limits: [pelLimit("commandRuleCount", L.commandRuleCount, "count", "コマンドまわりの規則の件数")],
    fields: [] },
  { id: "command.noShell", title: "シェルを使わない実行",
    description: "外部コマンドはシェルを介さずに起動し、引数は文字列の並びとして分けて渡す。画面は表示しない",
    category: "command", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "command.cwd", title: "作業フォルダーの検証",
    description: "作業フォルダーは実在するフォルダーだけを受け付け、存在しない場所では起動しない。パスは返さない",
    category: "command", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "argument.count", title: "引数の件数上限",
    description: "引数は上限件数までで、超えた指定は拒否する。引数の値は返さない",
    category: "argument", pattern: null, examples: [],
    limits: [pelLimit("maxArgs", L.maxArgs, "count", "引数の件数"),
      pelLimit("argumentRuleCount", L.argumentRuleCount, "count", "引数まわりの規則の件数")],
    fields: [] },
  { id: "argument.length", title: "引数の長さ上限",
    description: "引数1件は上限文字までで、制御文字を含むものは受け付けない",
    category: "argument", pattern: null, examples: [],
    limits: [pelLimit("maxArgChars", L.maxArgChars, "chars", "引数1件の長さ")],
    fields: [] },
  { id: "argument.environment", title: "環境変数の検証",
    description: "環境変数の名前は空でなく、区切り文字や制御文字を含まないものだけを受け付ける。値は返さない",
    category: "argument", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "timeout.defaultMax", title: "実行時間の既定値と上限",
    description: "実行時間の指定が無いときは既定値を使い、上限を超える指定は上限へ切り詰める。不正な指定は拒否する",
    category: "timeout", pattern: null, examples: [],
    limits: [pelLimit("defaultTimeoutMs", L.defaultTimeoutMs, "ms", "実行時間の既定値"),
      pelLimit("maxTimeoutMs", L.maxTimeoutMs, "ms", "実行時間の上限"),
      pelLimit("timeoutRuleCount", L.timeoutRuleCount, "count", "実行時間まわりの規則の件数")],
    fields: [] },
  { id: "timeout.terminate", title: "時間切れと停止の扱い",
    description: "時間切れや停止の要求では終了を促し、猶予を過ぎても残るものは強制終了する。終了コードは返さない",
    category: "timeout", pattern: null, examples: [],
    limits: [pelLimit("killGraceMs", L.killGraceMs, "ms", "強制終了までの猶予")],
    fields: [] },
  { id: "timeout.result", title: "実行結果の区別",
    description: "通常終了・時間切れ・停止・起動失敗を区別し、所要時間を添える。本文は返さない",
    category: "timeout", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "output.defaultMax", title: "出力の既定値と上限",
    description: "出力上限の指定が無いときは既定値を使い、上限を超える指定は上限へ切り詰める。不正な指定は拒否する",
    category: "output", pattern: null, examples: [],
    limits: [pelLimit("defaultOutputBytes", L.defaultOutputBytes, "bytes", "出力1系統あたりの既定値"),
      pelLimit("maxOutputBytes", L.maxOutputBytes, "bytes", "出力1系統あたりの上限"),
      pelLimit("outputRuleCount", L.outputRuleCount, "count", "出力まわりの規則の件数")],
    fields: [] },
  { id: "output.streams", title: "出力の系統ごとの上限",
    description: "標準出力と標準エラー出力は別々に数え、それぞれ上限まで保持する",
    category: "output", pattern: null, examples: [],
    limits: [pelLimit("outputStreams", L.outputStreams, "count", "出力の系統")],
    fields: [] },
  { id: "output.truncation", title: "出力の切り詰め表示",
    description: "上限を超えた出力は切り詰め、切り詰めたことを系統ごとに知らせる",
    category: "output", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "request.rate", title: "この情報の参照頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [pelLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      pelLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      pelLimit("requestRuleCount", L.requestRuleCount, "count", "参照まわりの規則の件数")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "processExecutionLimitInfo.getAll(options?)",
    examples: [],
    limits: [pelLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      pelLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "request.selfCounts", title: "自身の件数の参照",
    description: "自身の参照ではこの拡張の可否と上限だけを返し、実行中のプロセスや引数・出力は返さない",
    category: "request", pattern: "processExecutionLimitInfo.getSelf()",
    examples: [], limits: [],
    fields: [
      { name: "registeredCommandCount", required: true, description: "この拡張が登録したコマンドの件数" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "タスクの実行は tasks に属し、この参照は workbench.processExecutionLimitInfo とは分離した権限ゲートにし、タスク実行制限の情報の参照（workbench.taskExecutionLimitInfo）やデバッグ実行制限の情報の参照（workbench.debugExecutionLimitInfo）とも分離する。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [pelLimit("ruleCount", L.ruleCount, "count", "プロセス実行まわりの規則の件数"),
      pelLimit("categoryCount", L.categoryCount, "count", "プロセス実行まわりの分類の件数"),
      pelLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      pelLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseTasks", required: true, description: "この拡張が tasks を宣言しているか" },
      { name: "canUseTaskExecutionLimitInfo", required: true, description: "この拡張が workbench.taskExecutionLimitInfo を宣言しているか" },
      { name: "canUseDebugExecutionLimitInfo", required: true, description: "この拡張が workbench.debugExecutionLimitInfo を宣言しているか" },
      { name: "canUseProcessExecutionLimitInfo", required: true, description: "この拡張が workbench.processExecutionLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからプロセス実行制限まわりの規則を取り出す。未知のIDは null。 */
export function processExecutionLimitRuleForId(
  id: string,
): ProcessExecutionLimitRuleInfo | null {
  return PROCESS_EXECUTION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
