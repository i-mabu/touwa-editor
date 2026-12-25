// 🩺 型チェック実行制限まわりの規則と上限の正本。
// 💡 上限はMain側型チェック実行の実在する制限を集約し、
// 💡 実行側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 IPCリクエスト・イベント購読の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 型チェック実行制限まわりの上限値。実行側も同じ値を参照する。 */
export const TYPECHECK_EXECUTION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  availabilityRuleCount: 3,
  executionRuleCount: 3,
  outputRuleCount: 3,
  parsingRuleCount: 3,
  requestRuleCount: 3,
  accessRuleCount: 1,
  requiredFiles: 2,
  commandArguments: 4,
  timeoutMs: 60_000,
  maxOutputBytes: 4_000_000,
  outputStreams: 2,
  diagnosticsReturned: 500,
  parsePatterns: 2,
  severities: 2,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 型チェック実行制限まわりの分類。 */
export type TypecheckExecutionLimitCategoryId =
  | "availability" | "execution" | "output"
  | "parsing" | "request" | "access";

/** 💡 型チェック実行制限まわりの分類の一覧と説明。 */
export const TYPECHECK_EXECUTION_LIMIT_CATEGORY_VALUES: readonly {
  id: TypecheckExecutionLimitCategoryId; description: string;
}[] = [
  { id: "availability", description: "設定ファイルとコンパイラの有無による利用可否の扱い" },
  { id: "execution", description: "固定コマンド・作業場所・実行時間の上限の扱い" },
  { id: "output", description: "出力バイト・出力先・診断件数の上限の扱い" },
  { id: "parsing", description: "診断行の解析形式と重要度の扱い" },
  { id: "request", description: "この情報の参照の頻度と一覧・IDの入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 型チェック実行制限まわりの上限1件。単位は count / chars / ms / bytes。 */
export interface TypecheckExecutionLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms" | "bytes";
  description: string;
}

/** 💡 型チェック実行制限まわりの規則1件の公開情報。 */
export interface TypecheckExecutionLimitRuleInfo {
  id: string; title: string; description: string;
  category: TypecheckExecutionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: TypecheckExecutionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 型チェック実行制限まわりの規則が持つ項目。 */
export const TYPECHECK_EXECUTION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（availability / execution / output / parsing / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function telLimit(name: string, value: number,
  unit: TypecheckExecutionLimitLimitInfo["unit"],
  description: string): TypecheckExecutionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = TYPECHECK_EXECUTION_LIMIT_LIMITS;

/** 💡 型チェック実行制限まわりの規則の一覧。実行側と同じ上限を参照する。 */
export const TYPECHECK_EXECUTION_LIMIT_RULES:
  readonly TypecheckExecutionLimitRuleInfo[] = [
  { id: "availability.tsconfig", title: "設定ファイルの必須条件",
    description: "型チェックはワークスペース直下に設定ファイルがある場合だけ実行し、無い場合は利用不可として理由を返す。場所は返さない",
    category: "availability", pattern: "tsconfig.json", examples: [],
    limits: [telLimit("requiredFiles", L.requiredFiles, "count", "利用可否の判定に必要なファイル"),
      telLimit("availabilityRuleCount", L.availabilityRuleCount, "count", "利用可否まわりの規則の件数")],
    fields: [] },
  { id: "availability.compiler", title: "コンパイラの必須条件",
    description: "型チェックはワークスペース自身の依存として入っている TypeScript コンパイラだけを使い、無い場合は利用不可として理由を返す。場所は返さない",
    category: "availability", pattern: "node_modules/typescript/bin/tsc", examples: [],
    limits: [], fields: [] },
  { id: "availability.unavailable", title: "利用不可時の結果",
    description: "利用不可の場合は診断を空にして理由だけを返し、切り詰めは行わない。本文や設定値は返さない",
    category: "availability", pattern: null, examples: [],
    limits: [],
    fields: [
      { name: "available", required: true, description: "型チェックを利用できるか" },
      { name: "reason", required: true, description: "利用できない理由" },
      { name: "truncated", required: true, description: "診断が切り詰められたか" }] },
  { id: "execution.command", title: "固定コマンドと引数",
    description: "型チェックは決まった引数でコンパイラを実行し、拡張や利用者の指定で引数を増やしたり差し替えたりできない",
    category: "execution", pattern: "tsc --noEmit --pretty false", examples: [],
    limits: [telLimit("commandArguments", L.commandArguments, "count", "コンパイラへ渡す引数"),
      telLimit("executionRuleCount", L.executionRuleCount, "count", "実行まわりの規則の件数")],
    fields: [] },
  { id: "execution.timeout", title: "実行時間の上限",
    description: "型チェックの実行時間には上限があり、上限を超えた実行はプロセス実行側の制限で打ち切る",
    category: "execution", pattern: null, examples: [],
    limits: [telLimit("timeoutMs", L.timeoutMs, "ms", "型チェックの実行時間")],
    fields: [] },
  { id: "execution.workspace", title: "作業場所の範囲",
    description: "型チェックは開いているワークスペースを作業場所として実行し、他の場所へは及ばない。場所は返さない",
    category: "execution", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "output.bytes", title: "出力バイトの上限",
    description: "型チェックの出力にはバイト上限があり、上限を超えた出力はプロセス実行側の制限で打ち切る。本文は返さない",
    category: "output", pattern: null, examples: [],
    limits: [telLimit("maxOutputBytes", L.maxOutputBytes, "bytes", "型チェックの出力"),
      telLimit("outputRuleCount", L.outputRuleCount, "count", "出力まわりの規則の件数")],
    fields: [] },
  { id: "output.streams", title: "解析する出力先",
    description: "型チェックでは標準出力と標準エラー出力の両方を続けて解析し、それ以外の出力先は使わない",
    category: "output", pattern: "stdout + stderr", examples: [],
    limits: [telLimit("outputStreams", L.outputStreams, "count", "解析する出力先")],
    fields: [] },
  { id: "output.diagnostics", title: "診断件数の上限",
    description: "返す診断は上限件数までで、超えた場合は先頭から上限件数だけを返して切り詰め有無を示す",
    category: "output", pattern: null, examples: [],
    limits: [telLimit("diagnosticsReturned", L.diagnosticsReturned, "count", "返す診断の件数")],
    fields: [{ name: "truncated", required: true, description: "診断が切り詰められたか" }] },
  { id: "parsing.positioned", title: "位置つき診断の解析",
    description: "位置つき診断はパス・行・列・重要度・コード・本文を持つ決まった形の行だけを診断として取り込む。パスと本文はこの情報では返さない",
    category: "parsing", pattern: "path(line,column): severity TSxxxx: message", examples: [],
    limits: [telLimit("parsePatterns", L.parsePatterns, "count", "診断行の解析形式"),
      telLimit("parsingRuleCount", L.parsingRuleCount, "count", "解析まわりの規則の件数")],
    fields: [
      { name: "line", required: true, description: "診断の行" },
      { name: "column", required: true, description: "診断の列" }] },
  { id: "parsing.global", title: "全体診断の解析",
    description: "位置を持たない全体診断は重要度・コード・本文を持つ決まった形の行だけを取り込み、行と列は0にする。本文はこの情報では返さない",
    category: "parsing", pattern: "severity TSxxxx: message", examples: [],
    limits: [], fields: [] },
  { id: "parsing.severity", title: "重要度の種類",
    description: "型チェック診断の重要度は error と warning の決まった種類だけで、それ以外の行は診断として取り込まない",
    category: "parsing", pattern: "severity", examples: ["error", "warning"],
    limits: [telLimit("severities", L.severities, "count", "重要度の種類")],
    fields: [] },
  { id: "request.rate", title: "この情報の参照頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [telLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      telLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      telLimit("requestRuleCount", L.requestRuleCount, "count", "参照まわりの規則の件数")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "typecheckExecutionLimitInfo.getAll(options?)",
    examples: [],
    limits: [telLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      telLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "request.selfCounts", title: "自身の件数の参照",
    description: "自身の参照ではこの拡張の可否と件数・上限だけを返し、パスや本文や他の拡張の状態は返さない",
    category: "request", pattern: "typecheckExecutionLimitInfo.getSelf()",
    examples: [], limits: [],
    fields: [
      { name: "registeredCommandCount", required: true, description: "この拡張が登録したコマンドの件数" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "この参照は workbench.typecheckExecutionLimitInfo の宣言が必要で、IPCリクエスト制限の情報の参照（workbench.ipcRequestLimitInfo）やイベント購読制限の情報の参照（workbench.eventSubscriptionLimitInfo）とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限・型チェック実行は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [telLimit("ruleCount", L.ruleCount, "count", "型チェック実行まわりの規則の件数"),
      telLimit("categoryCount", L.categoryCount, "count", "型チェック実行まわりの分類の件数"),
      telLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      telLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseEventSubscriptionLimitInfo", required: true, description: "この拡張が workbench.eventSubscriptionLimitInfo を宣言しているか" },
      { name: "canUseIpcRequestLimitInfo", required: true, description: "この拡張が workbench.ipcRequestLimitInfo を宣言しているか" },
      { name: "canUseTypecheckExecutionLimitInfo", required: true, description: "この拡張が workbench.typecheckExecutionLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDから型チェック実行制限まわりの規則を取り出す。未知のIDは null。 */
export function typecheckExecutionLimitRuleForId(
  id: string,
): TypecheckExecutionLimitRuleInfo | null {
  return TYPECHECK_EXECUTION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
