// 🐛 デバッグアダプタ検出制限まわりの規則と上限の正本。
// 💡 上限はMain側の既知アダプタ検出の実在する制限を集約し、
// 💡 検出側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 デバッグ実行制限・実行構成制限の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 Windowsで既定に使う実行ファイル拡張子の一覧。検出側も参照する。 */
export const DEBUG_ADAPTER_DETECTION_DEFAULT_PATHEXT =
  ".EXE;.CMD;.BAT;.COM";

/** 💡 デバッグアダプタ検出制限まわりの上限値。検出側も同じ値を参照する。 */
export const DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  catalogRuleCount: 3,
  detectionRuleCount: 3,
  matchingRuleCount: 3,
  launchRuleCount: 3,
  requestRuleCount: 3,
  accessRuleCount: 1,
  catalogEntries: 4,
  autoAdapters: 2,
  manualAdapters: 2,
  adapterModes: 2,
  extensionsPerAdapter: 7,
  totalExtensions: 10,
  candidatesPerAdapter: 2,
  candidateArgs: 2,
  launchKeys: 2,
  detectionCacheMs: 5_000,
  defaultPathExtEntries: 4,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 デバッグアダプタ検出制限まわりの分類。 */
export type DebugAdapterDetectionLimitCategoryId =
  | "catalog" | "detection" | "matching"
  | "launch" | "request" | "access";

/** 💡 デバッグアダプタ検出制限まわりの分類の一覧と説明。 */
export const DEBUG_ADAPTER_DETECTION_LIMIT_CATEGORY_VALUES: readonly {
  id: DebugAdapterDetectionLimitCategoryId; description: string;
}[] = [
  { id: "catalog", description: "既知アダプタのカタログ件数・方式・対応拡張子の扱い" },
  { id: "detection", description: "PATH確認の形式・候補の選び方・キャッシュ時間の扱い" },
  { id: "matching", description: "拡張子による対応付けと自動・手動の振り分けの扱い" },
  { id: "launch", description: "候補コマンド・引数・起動設定の件数と形式の扱い" },
  { id: "request", description: "この情報の参照の頻度と一覧・IDの入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 デバッグアダプタ検出制限まわりの上限1件。単位は count / chars / ms / bytes。 */
export interface DebugAdapterDetectionLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms" | "bytes";
  description: string;
}

/** 💡 デバッグアダプタ検出制限まわりの規則1件の公開情報。 */
export interface DebugAdapterDetectionLimitRuleInfo {
  id: string; title: string; description: string;
  category: DebugAdapterDetectionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: DebugAdapterDetectionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 デバッグアダプタ検出制限まわりの規則が持つ項目。 */
export const DEBUG_ADAPTER_DETECTION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（catalog / detection / matching / launch / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function dadLimit(name: string, value: number,
  unit: DebugAdapterDetectionLimitLimitInfo["unit"],
  description: string): DebugAdapterDetectionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = DEBUG_ADAPTER_DETECTION_LIMIT_LIMITS;

/** 💡 デバッグアダプタ検出制限まわりの規則の一覧。検出側と同じ上限を参照する。 */
export const DEBUG_ADAPTER_DETECTION_LIMIT_RULES:
  readonly DebugAdapterDetectionLimitRuleInfo[] = [
  { id: "catalog.entries", title: "カタログの件数",
    description: "既知アダプタのカタログは決まった件数だけで、拡張や利用者の指定で項目を増やしたり差し替えたりできない。検出結果の場所はこの情報では返さない",
    category: "catalog", pattern: null,
    examples: ["python-debugpy", "go-dlv", "native-lldb", "ruby-rdbg"],
    limits: [dadLimit("catalogEntries", L.catalogEntries, "count", "既知アダプタのカタログ項目"),
      dadLimit("catalogRuleCount", L.catalogRuleCount, "count", "カタログまわりの規則の件数")],
    fields: [] },
  { id: "catalog.modes", title: "検出後の方式",
    description: "検出後の方式は自動起動と手動案内の決まった種類だけで、自動は上限件数、手動は上限件数に分かれる",
    category: "catalog", pattern: "mode",
    examples: ["auto", "manual"],
    limits: [dadLimit("adapterModes", L.adapterModes, "count", "検出後の方式の種類"),
      dadLimit("autoAdapters", L.autoAdapters, "count", "自動起動のアダプタ"),
      dadLimit("manualAdapters", L.manualAdapters, "count", "手動案内のアダプタ")],
    fields: [] },
  { id: "catalog.extensions", title: "対応拡張子の件数",
    description: "1項目が受け持つ拡張子には上限件数があり、カタログ全体の対応拡張子も決まった件数だけ。ファイルのパスはこの情報では返さない",
    category: "catalog", pattern: "extensions",
    examples: [".py", ".go", ".rs", ".rb"],
    limits: [dadLimit("extensionsPerAdapter", L.extensionsPerAdapter, "count", "1項目の対応拡張子"),
      dadLimit("totalExtensions", L.totalExtensions, "count", "カタログ全体の対応拡張子")],
    fields: [] },
  { id: "detection.pathOnly", title: "PATH確認の形式",
    description: "検出はPATH上の存在確認だけで、候補コマンドを実行しない。Windowsでは実行ファイル拡張子の既定一覧で確認し、場所は返さない",
    category: "detection", pattern: "PATH",
    examples: [".EXE", ".CMD", ".BAT", ".COM"],
    limits: [dadLimit("defaultPathExtEntries", L.defaultPathExtEntries, "count", "Windowsの既定の実行ファイル拡張子"),
      dadLimit("detectionRuleCount", L.detectionRuleCount, "count", "検出まわりの規則の件数")],
    fields: [] },
  { id: "detection.firstCandidate", title: "候補の選び方",
    description: "候補は決まった順に確認し、最初に見つかった候補だけを検出結果にする。見つからなければ未検出として扱う",
    category: "detection", pattern: "candidates",
    examples: [],
    limits: [dadLimit("candidatesPerAdapter", L.candidatesPerAdapter, "count", "1項目の候補コマンド")],
    fields: [{ name: "detectedCommand", required: true, description: "検出された候補コマンド名（未検出は null）" }] },
  { id: "detection.cache", title: "検出結果のキャッシュ",
    description: "既定の検出結果は上限時間だけ再利用し、一覧表示のたびにPATH全体を走査しない。環境の変化は上限時間を過ぎてから追随する",
    category: "detection", pattern: null, examples: [],
    limits: [dadLimit("detectionCacheMs", L.detectionCacheMs, "ms", "検出結果を再利用する時間")],
    fields: [] },
  { id: "matching.extension", title: "拡張子による対応付け",
    description: "ファイルへの対応付けは拡張子の小文字化した一致だけで決め、拡張子が無いファイルや対応外の拡張子は対象にしない。パスはこの情報では返さない",
    category: "matching", pattern: "extensions.includes(ext)",
    examples: [],
    limits: [dadLimit("matchingRuleCount", L.matchingRuleCount, "count", "対応付けまわりの規則の件数")],
    fields: [] },
  { id: "matching.autoOnly", title: "自動解決の条件",
    description: "そのまま起動できる定義として解決するのは、自動方式で候補が検出できた項目だけ。手動方式は解決せず案内に回す",
    category: "matching", pattern: "auto", examples: [],
    limits: [dadLimit("autoAdapters", L.autoAdapters, "count", "自動起動のアダプタ")],
    fields: [] },
  { id: "matching.manualGuidance", title: "手動案内の扱い",
    description: "手動方式や未検出の場合は起動せず、ワークスペース側の定義でつなぐ案内文を返す。案内文の本文はこの情報では返さない",
    category: "matching", pattern: "manual", examples: [],
    limits: [dadLimit("manualAdapters", L.manualAdapters, "count", "手動案内のアダプタ")],
    fields: [{ name: "hint", required: true, description: "利用者への案内文" }] },
  { id: "launch.candidates", title: "候補コマンドの件数",
    description: "1項目が持つ候補コマンドには上限件数があり、候補は裸のコマンド名だけで、場所を含む指定は持たない",
    category: "launch", pattern: "command", examples: [],
    limits: [dadLimit("candidatesPerAdapter", L.candidatesPerAdapter, "count", "1項目の候補コマンド"),
      dadLimit("launchRuleCount", L.launchRuleCount, "count", "起動まわりの規則の件数")],
    fields: [] },
  { id: "launch.args", title: "候補引数の件数",
    description: "候補へ付ける引数には上限件数があり、決まった引数だけを使う。拡張や利用者の指定で引数を増やしたり差し替えたりできない",
    category: "launch", pattern: "args", examples: [],
    limits: [dadLimit("candidateArgs", L.candidateArgs, "count", "候補へ付ける引数")],
    fields: [] },
  { id: "launch.settings", title: "起動設定の項目数",
    description: "自動起動の項目が持つ起動設定には上限項目数があり、手動方式は起動設定を持たない。設定値はこの情報では返さない",
    category: "launch", pattern: "launch", examples: [],
    limits: [dadLimit("launchKeys", L.launchKeys, "count", "起動設定の項目")],
    fields: [] },
  { id: "request.rate", title: "この情報の参照頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [dadLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      dadLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      dadLimit("requestRuleCount", L.requestRuleCount, "count", "参照まわりの規則の件数")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "debugAdapterDetectionLimitInfo.getAll(options?)",
    examples: [],
    limits: [dadLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      dadLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "request.selfCounts", title: "自身の件数の参照",
    description: "自身の参照ではこの拡張の可否と件数・上限だけを返し、パスや本文や他の拡張の状態は返さない",
    category: "request", pattern: "debugAdapterDetectionLimitInfo.getSelf()",
    examples: [], limits: [],
    fields: [
      { name: "registeredCommandCount", required: true, description: "この拡張が登録したコマンドの件数" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "この参照は workbench.debugAdapterDetectionLimitInfo の宣言が必要で、デバッグ実行制限の情報の参照（workbench.debugExecutionLimitInfo）や実行構成制限の情報の参照（workbench.runConfigurationLimitInfo）とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限・検出は変更できず、検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [dadLimit("ruleCount", L.ruleCount, "count", "デバッグアダプタ検出まわりの規則の件数"),
      dadLimit("categoryCount", L.categoryCount, "count", "デバッグアダプタ検出まわりの分類の件数"),
      dadLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      dadLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseDebugExecutionLimitInfo", required: true, description: "この拡張が workbench.debugExecutionLimitInfo を宣言しているか" },
      { name: "canUseRunConfigurationLimitInfo", required: true, description: "この拡張が workbench.runConfigurationLimitInfo を宣言しているか" },
      { name: "canUseDebugAdapterDetectionLimitInfo", required: true, description: "この拡張が workbench.debugAdapterDetectionLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからデバッグアダプタ検出制限まわりの規則を取り出す。未知のIDは null。 */
export function debugAdapterDetectionLimitRuleForId(
  id: string,
): DebugAdapterDetectionLimitRuleInfo | null {
  return DEBUG_ADAPTER_DETECTION_LIMIT_RULES.find(
    (rule) => rule.id === id) ?? null;
}
