// 🐛 デバッグ実行制限まわりの規則と上限の正本。
// 💡 上限はデバッグ実行まわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、コマンド文字列・
// 💡 引数の値・変数の値・出力・他の拡張の状態は返さない。
// 💡 デバッグ実行の情報とは分離した権限ゲートにする。

import {
  DEBUG_EXECUTION_CATEGORY_VALUES,
  DEBUG_EXECUTION_LIMITS,
  DEBUG_EXECUTION_RULES,
} from "./debug-execution-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 デバッグ実行制限まわりの上限値。Main 側も同じ値を参照する。 */
export const DEBUG_EXECUTION_LIMIT_LIMITS = {
  ruleCount: DEBUG_EXECUTION_RULES.length,
  categoryCount: DEBUG_EXECUTION_CATEGORY_VALUES.length,
  providerRuleCount: DEBUG_EXECUTION_RULES.filter(
    (rule) => rule.category === "provider",
  ).length,
  definitionRuleCount: DEBUG_EXECUTION_RULES.filter(
    (rule) => rule.category === "definition",
  ).length,
  adapterRuleCount: DEBUG_EXECUTION_RULES.filter(
    (rule) => rule.category === "adapter",
  ).length,
  executionRuleCount: DEBUG_EXECUTION_RULES.filter(
    (rule) => rule.category === "execution",
  ).length,
  stateRuleCount: DEBUG_EXECUTION_RULES.filter(
    (rule) => rule.category === "state",
  ).length,
  accessRuleCount: DEBUG_EXECUTION_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  providersPerExtension: DEBUG_EXECUTION_LIMITS.providersPerExtension,
  providerTypes: DEBUG_EXECUTION_LIMITS.providerTypes,
  providedConfigurationsPerProvider:
    DEBUG_EXECUTION_LIMITS.providedConfigurationsPerProvider,
  providedConfigurationsTotal:
    DEBUG_EXECUTION_LIMITS.providedConfigurationsTotal,
  providedLabelChars: DEBUG_EXECUTION_LIMITS.providedLabelChars,
  detailChars: DEBUG_EXECUTION_LIMITS.detailChars,
  programPathChars: DEBUG_EXECUTION_LIMITS.programPathChars,
  adapterIdChars: DEBUG_EXECUTION_LIMITS.adapterIdChars,
  workspaceAdapters: DEBUG_EXECUTION_LIMITS.workspaceAdapters,
  adapterArgs: DEBUG_EXECUTION_LIMITS.adapterArgs,
  adapterArgChars: DEBUG_EXECUTION_LIMITS.adapterArgChars,
  adapterExtensions: DEBUG_EXECUTION_LIMITS.adapterExtensions,
  launchKeys: DEBUG_EXECUTION_LIMITS.launchKeys,
  launchJsonChars: DEBUG_EXECUTION_LIMITS.launchJsonChars,
  breakpoints: DEBUG_EXECUTION_LIMITS.breakpoints,
  breakpointLineMax: DEBUG_EXECUTION_LIMITS.breakpointLineMax,
  framesReturned: DEBUG_EXECUTION_LIMITS.framesReturned,
  reasonChars: DEBUG_EXECUTION_LIMITS.reasonChars,
  frameNameChars: DEBUG_EXECUTION_LIMITS.frameNameChars,
  variablesPerScope: DEBUG_EXECUTION_LIMITS.variablesPerScope,
  stackLevels: DEBUG_EXECUTION_LIMITS.stackLevels,
  dapRequestTimeoutMs: DEBUG_EXECUTION_LIMITS.dapRequestTimeoutMs,
  dapDisconnectTimeoutMs: DEBUG_EXECUTION_LIMITS.dapDisconnectTimeoutMs,
  initializedGraceMs: DEBUG_EXECUTION_LIMITS.initializedGraceMs,
  inspectorTimeoutMs: DEBUG_EXECUTION_LIMITS.inspectorTimeoutMs,
  providedWorkRequestsPerWindow:
    DEBUG_EXECUTION_LIMITS.providedWorkRequestsPerWindow,
  providedWorkWindowMs: DEBUG_EXECUTION_LIMITS.providedWorkWindowMs,
  providedWorkTimeoutMs: DEBUG_EXECUTION_LIMITS.providedWorkTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 デバッグ実行制限まわりの分類。 */
export type DebugExecutionLimitCategoryId =
  | "provider" | "definition" | "adapter"
  | "execution" | "state" | "access";

/** 💡 デバッグ実行制限まわりの分類の一覧と説明。 */
export const DEBUG_EXECUTION_LIMIT_CATEGORY_VALUES: readonly {
  id: DebugExecutionLimitCategoryId; description: string;
}[] = [
  { id: "provider", description: "デバッグ構成プロバイダーの件数・種類・取得の上限の扱い" },
  { id: "definition", description: "提供デバッグ構成の件数・文字列・対象ファイルの上限の扱い" },
  { id: "adapter", description: ".touwa/debug.json のアダプター定義の上限の扱い" },
  { id: "execution", description: "後端の選択・再検証・待ち時間・停止の上限の扱い" },
  { id: "state", description: "ブレークポイント・フレーム・変数の参照の上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 デバッグ実行制限まわりの上限1件。単位は count / chars / ms。 */
export interface DebugExecutionLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 デバッグ実行制限まわりの規則1件の公開情報。 */
export interface DebugExecutionLimitRuleInfo {
  id: string; title: string; description: string;
  category: DebugExecutionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: DebugExecutionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 デバッグ実行制限まわりの規則が持つ項目。 */
export const DEBUG_EXECUTION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（provider / definition / adapter / execution / state / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function dlLimit(name: string, value: number,
  unit: DebugExecutionLimitLimitInfo["unit"],
  description: string): DebugExecutionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = DEBUG_EXECUTION_LIMIT_LIMITS;

/** 💡 デバッグ実行制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const DEBUG_EXECUTION_LIMIT_RULES:
  readonly DebugExecutionLimitRuleInfo[] = [
  { id: "provider.count", title: "デバッグ構成プロバイダーの件数上限",
    description: "デバッグ構成プロバイダーは拡張ごとに上限個数までで、上限を超える登録は拒否する。解除・無効化・ホスト終了で登録と提供構成は消える",
    category: "provider", pattern: "registerDebugConfigurationProvider(type, provider)",
    examples: [],
    limits: [dlLimit("providersPerExtension", L.providersPerExtension, "count", "拡張ごとのデバッグ構成プロバイダー"),
      dlLimit("providerRuleCount", L.providerRuleCount, "count", "プロバイダーまわりの規則の件数")],
    fields: [
      { name: "providerCount", required: true, description: "この拡張が登録済みのデバッグ構成プロバイダー件数" },
      { name: "providersPerExtension", required: true, description: "この拡張のデバッグ構成プロバイダー件数上限" }] },
  { id: "provider.types", title: "プロバイダーの種類",
    description: "種類は node・python・go・adapter の4種類だけで、それ以外の指定は拒否する。実行形は種類ごとにアプリが決める",
    category: "provider", pattern: "type",
    examples: ["node", "python", "go", "adapter"],
    limits: [dlLimit("providerTypes", L.providerTypes, "count", "プロバイダーの種類")],
    fields: [] },
  { id: "provider.fetch", title: "提供構成の取得頻度と応答待ち",
    description: "タスク／デバッグ構成プロバイダーへの取得要求は拡張ごとに時間枠あたり上限回数までで、応答は上限時間だけ待つ。失敗・時間切れのプロバイダーはその取得では除外する",
    category: "provider", pattern: "provideDebugConfigurations()", examples: [],
    limits: [dlLimit("providedWorkRequestsPerWindow", L.providedWorkRequestsPerWindow, "count", "時間枠あたりの提供取得要求"),
      dlLimit("providedWorkWindowMs", L.providedWorkWindowMs, "ms", "提供取得要求上限の時間枠"),
      dlLimit("providedWorkTimeoutMs", L.providedWorkTimeoutMs, "ms", "提供プロバイダーの応答待ち上限")],
    fields: [] },
  { id: "definition.counts", title: "提供構成の件数上限",
    description: "提供デバッグ構成はプロバイダーごとに上限件数までで、所有ウィンドウの一覧では全体の上限件数で切る。1件でも不正ならそのプロバイダー全体を拒否する",
    category: "definition", pattern: "configurations",
    examples: [],
    limits: [dlLimit("providedConfigurationsPerProvider", L.providedConfigurationsPerProvider, "count", "プロバイダーごとの提供デバッグ構成"),
      dlLimit("providedConfigurationsTotal", L.providedConfigurationsTotal, "count", "所有ウィンドウの一覧に返す提供デバッグ構成"),
      dlLimit("definitionRuleCount", L.definitionRuleCount, "count", "提供構成まわりの規則の件数")],
    fields: [
      { name: "providedConfigurationCount", required: true, description: "この拡張が保持している提供デバッグ構成件数" },
      { name: "providedConfigurationsTotal", required: true, description: "所有ウィンドウの一覧に返す提供デバッグ構成件数上限" }] },
  { id: "definition.text", title: "表示名と指定文字列の上限",
    description: "提供構成の表示名と説明は制御文字を除いて上限文字で切り詰める。adapter 型の adapter は英数字で始まる上限文字までの id だけを受け付ける",
    category: "definition", pattern: "name / detail / adapter",
    examples: [],
    limits: [dlLimit("providedLabelChars", L.providedLabelChars, "chars", "提供構成の表示名の長さ"),
      dlLimit("detailChars", L.detailChars, "chars", "説明文の長さ"),
      dlLimit("adapterIdChars", L.adapterIdChars, "chars", "アダプター id の長さ")],
    fields: [
      { name: "name", required: false, description: "提供構成の表示名" },
      { name: "detail", required: false, description: "提供構成の説明文" },
      { name: "adapter", required: false, description: "adapter 型で参照するアダプター id" }] },
  { id: "definition.program", title: "対象ファイルの形と境界",
    description: "program はワークスペース内の相対パスで上限文字まで。node は .js / .mjs / .cjs / .ts / .mts、python は .py、go は .go だけを受け付け、adapter 型は拡張子が必要で、絶対パス・. や .. の区切り・実在するシンボリックリンク経由の外向きは拒否する",
    category: "definition", pattern: "program",
    examples: ["src/main.ts", "scripts/check.py", "cmd/main.go"],
    limits: [dlLimit("programPathChars", L.programPathChars, "chars", "対象ファイルの相対パスの長さ")],
    fields: [
      { name: "program", required: true, description: "デバッグ対象ファイル" }] },
  { id: "definition.forbidden", title: "指定できない項目",
    description: "提供構成では args を指定できず、adapter 型以外では adapter も指定できない。command・cwd・env・shell・launch も指定できず、黙って無視もしない",
    category: "definition", pattern: "args / command / cwd / env / shell / launch",
    examples: [], limits: [], fields: [] },
  { id: "adapter.definition", title: "ワークスペースアダプターの定義上限",
    description: ".touwa/debug.json のアダプターは上限件数までで、id は重複できず上限文字まで。command はパスを含まない実行ファイル名だけで、args は上限件数・各上限文字まで、extensions は上限件数まででドットと英数字の形だけを受け付ける",
    category: "adapter", pattern: ".touwa/debug.json",
    examples: [],
    limits: [dlLimit("workspaceAdapters", L.workspaceAdapters, "count", "debug.json に定義できるアダプター"),
      dlLimit("adapterIdChars", L.adapterIdChars, "chars", "アダプター id の長さ"),
      dlLimit("adapterArgs", L.adapterArgs, "count", "アダプターの引数"),
      dlLimit("adapterArgChars", L.adapterArgChars, "chars", "アダプターの引数1件の長さ"),
      dlLimit("adapterExtensions", L.adapterExtensions, "count", "アダプターの対象拡張子"),
      dlLimit("adapterRuleCount", L.adapterRuleCount, "count", "アダプターまわりの規則の件数")],
    fields: [] },
  { id: "adapter.launch", title: "アダプターの launch 上限",
    description: "アダプターの launch は上限キー数・JSON 化して上限文字までで、program・cwd・stopOnEntry とプロトタイプ汚染につながるキーは指定できない。壊れた debug.json は部分適用せずエラーとして扱う",
    category: "adapter", pattern: "launch",
    examples: [],
    limits: [dlLimit("launchKeys", L.launchKeys, "count", "launch のキー"),
      dlLimit("launchJsonChars", L.launchJsonChars, "chars", "launch を JSON 化した長さ")],
    fields: [] },
  { id: "execution.backend", title: "アプリが決める後端と実行形",
    description: "後端は debug.json の定義、組み込みデバッガー、検出済みの既知アダプターの順にアプリが選ぶ。組み込みは .js / .mjs / .cjs / .ts / .mts だけ、プロセスは shell を使わず、実行ファイル名はパスを含まない名前だけ、引数は配列で渡し、作業フォルダーはワークスペース境界内で検証する",
    category: "execution", pattern: "shell: false", examples: [],
    limits: [dlLimit("executionRuleCount", L.executionRuleCount, "count", "実行まわりの規則の件数")],
    fields: [
      { name: "debugging", required: true, description: "この拡張が開始したデバッグセッションがあるか" }] },
  { id: "execution.revalidation", title: "開始直前の再検証",
    description: "提供構成は Main が保持した定義を id で引き、開始直前に形・パス境界・ブレークポイントを再検証する。adapter 型は debug.json のアダプター実在と対象拡張子も確かめ、拡張起動後にワークスペースが切り替わっていたら開始しない。ワークスペースの場所そのものは返さない",
    category: "execution", pattern: null, examples: [], limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "execution.timeout", title: "接続と要求の待ち時間上限",
    description: "組み込みデバッガーのインスペクター接続は上限時間まで待ち、DAP 要求は上限時間で打ち切る。initialized イベントの猶予と切断要求の待ちにも上限があり、逆向き要求は未対応として返す",
    category: "execution", pattern: null, examples: [],
    limits: [dlLimit("inspectorTimeoutMs", L.inspectorTimeoutMs, "ms", "インスペクター接続の待ち上限"),
      dlLimit("dapRequestTimeoutMs", L.dapRequestTimeoutMs, "ms", "DAP 要求の応答待ち上限"),
      dlLimit("initializedGraceMs", L.initializedGraceMs, "ms", "initialized イベントの猶予"),
      dlLimit("dapDisconnectTimeoutMs", L.dapDisconnectTimeoutMs, "ms", "DAP 切断要求の応答待ち上限")],
    fields: [
      { name: "dapRequestTimeoutMs", required: true, description: "この拡張の DAP 要求の応答待ち上限" }] },
  { id: "execution.stop", title: "停止できる範囲と同時実行",
    description: "デバッグセッションは所有ウィンドウで同時に1件だけで、実行中の開始は拒否する。停止できるのは自分が開始したセッションだけで、無効化・ホスト終了・所有ウィンドウの終了では自分が開始したセッションを止める。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "execution", pattern: "stopDebugging()", examples: [],
    limits: [dlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      dlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [
      { name: "debugging", required: true, description: "この拡張が開始したデバッグセッションがあるか" }] },
  { id: "state.breakpoints", title: "ブレークポイントの上限",
    description: "開始時に渡せるブレークポイントは上限件数までで、対象はワークスペース内の相対パス（上限文字まで）と1以上の上限行までの行番号だけを受け付ける",
    category: "state", pattern: "breakpoints", examples: [],
    limits: [dlLimit("breakpoints", L.breakpoints, "count", "開始時に渡せるブレークポイント"),
      dlLimit("programPathChars", L.programPathChars, "chars", "ブレークポイント対象の相対パスの長さ"),
      dlLimit("breakpointLineMax", L.breakpointLineMax, "count", "ブレークポイントの行番号の上限"),
      dlLimit("stateRuleCount", L.stateRuleCount, "count", "状態参照まわりの規則の件数")],
    fields: [
      { name: "relativePath", required: true, description: "ブレークポイント対象の相対パス" },
      { name: "line", required: true, description: "ブレークポイントの行番号" }] },
  { id: "state.framesVariables", title: "フレームと変数の参照上限",
    description: "拡張へ返すセッション状態のフレームは一時停止中だけ上限件数までで、理由とフレーム名は上限文字で切る。DAP のスタック取得は上限段数まで、変数はスコープごとに上限件数までで、変数の値と出力はこの情報では返さない",
    category: "state", pattern: "getSession()", examples: [],
    limits: [dlLimit("framesReturned", L.framesReturned, "count", "セッション状態で返すフレーム"),
      dlLimit("reasonChars", L.reasonChars, "chars", "停止理由の長さ"),
      dlLimit("frameNameChars", L.frameNameChars, "chars", "フレーム名の長さ"),
      dlLimit("stackLevels", L.stackLevels, "count", "DAP で取得するスタック段数"),
      dlLimit("variablesPerScope", L.variablesPerScope, "count", "スコープごとの変数")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "デバッグ開始・停止には debug.start、構成提供には debug.configurations、セッション参照には workbench.debug の宣言が必要で、この参照は workbench.debugExecutionLimitInfo とは分離した権限ゲートにし、デバッグ実行の情報の参照（workbench.debugExecutionInfo）やタスク実行制限の情報の参照（workbench.taskExecutionLimitInfo）とも分離する。コマンド文字列・引数の値・変数の値・出力・作業フォルダー・絶対パス・ワークスペースの場所・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、定義・境界・上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "debug.start / debug.configurations / workbench.debug", examples: [],
    limits: [dlLimit("ruleCount", L.ruleCount, "count", "デバッグ実行まわりの規則の件数"),
      dlLimit("categoryCount", L.categoryCount, "count", "デバッグ実行まわりの分類の件数"),
      dlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      dlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      dlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      dlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      dlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      dlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseDebugExecutionInfo", required: true, description: "この拡張が workbench.debugExecutionInfo を宣言しているか" },
      { name: "canUseDebugExecutionLimitInfo", required: true, description: "この拡張が workbench.debugExecutionLimitInfo を宣言しているか" },
      { name: "canStartDebugging", required: true, description: "この拡張が debug.start を宣言しているか" },
      { name: "canProvideConfigurations", required: true, description: "この拡張が debug.configurations を宣言しているか" },
      { name: "canReadSession", required: true, description: "この拡張が workbench.debug を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからデバッグ実行制限まわりの規則を取り出す。未知のIDは null。 */
export function debugExecutionLimitRuleForId(
  id: string,
): DebugExecutionLimitRuleInfo | null {
  return DEBUG_EXECUTION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
