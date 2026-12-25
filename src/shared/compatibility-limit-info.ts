// 🧩 互換制限まわりの規則と上限の正本。
// 💡 上限は互換判定の規則とバージョン範囲評価、マニフェスト宣言と
// 💡 操作頻度の正本と同じ値を参照して、拡張APIへ返す情報と実際の
// 💡 制限がずれないようにする。参照のみで判定や宣言は変更できず、
// 💡 他の拡張の状態は返さない。

import {
  COMPATIBILITY_CATEGORY_VALUES,
  COMPATIBILITY_RULES,
} from "./compatibility-info.ts";
import {
  EXTENSION_CAPABILITIES,
  VERSION_RANGE_LIMITS,
} from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { MANIFEST_LIMITS } from "./manifest-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 互換制限まわりの上限値。Main 側も同じ値を参照する。 */
export const COMPATIBILITY_LIMIT_LIMITS = {
  ruleCount: COMPATIBILITY_RULES.length,
  categoryCount: COMPATIBILITY_CATEGORY_VALUES.length,
  targetCount: COMPATIBILITY_RULES.filter(
    (rule) => rule.category === "target",
  ).length,
  rangeRuleCount: COMPATIBILITY_RULES.filter(
    (rule) => rule.category === "range",
  ).length,
  statusCount: COMPATIBILITY_RULES.filter(
    (rule) => rule.category === "status",
  ).length,
  rangeChars: VERSION_RANGE_LIMITS.rangeChars,
  clauses: VERSION_RANGE_LIMITS.clauses,
  comparators: VERSION_RANGE_LIMITS.comparators,
  versionRequirementChars: MANIFEST_LIMITS.versionRequirementChars,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  issuesReturned: 8,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 互換制限まわりの分類。 */
export type CompatibilityLimitCategoryId =
  | "target" | "range" | "evaluation" | "status" | "request"
  | "lifecycle" | "access";

/** 💡 互換制限まわりの分類の一覧と説明。 */
export const COMPATIBILITY_LIMIT_CATEGORY_VALUES: readonly {
  id: CompatibilityLimitCategoryId; description: string;
}[] = [
  { id: "target", description: "照合する対象（本体版・拡張API版）の制限の扱い" },
  { id: "range", description: "バージョン範囲の長さ・節・比較子の制限の扱い" },
  { id: "evaluation", description: "未指定・演算子・解釈できない範囲の判定の扱い" },
  { id: "status", description: "互換・従来形式・互換なしの状態の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "参照のみであることと所有・利用可否の扱い" },
];

/** 💡 互換制限まわりの上限1件。単位は count / chars / ms。 */
export interface CompatibilityLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 互換制限まわりの規則1件の公開情報。 */
export interface CompatibilityLimitRuleInfo {
  id: string; title: string; description: string;
  category: CompatibilityLimitCategoryId; pattern: string | null;
  examples: string[]; limits: CompatibilityLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 互換制限まわりの規則が持つ項目。 */
export const COMPATIBILITY_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（target / range / evaluation / status / request / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function clLimit(name: string, value: number,
  unit: CompatibilityLimitLimitInfo["unit"],
  description: string): CompatibilityLimitLimitInfo {
  return { name, value, unit, description };
}
const L = COMPATIBILITY_LIMIT_LIMITS;

/** 💡 互換制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const COMPATIBILITY_LIMIT_RULES:
  readonly CompatibilityLimitRuleInfo[] = [
  { id: "target.engine", title: "本体版の照合対象",
    description: "マニフェストの engines.touwa は現在の本体版へ照合する。宣言は上限文字以内のバージョン範囲だけを受け付け、満たさない、または解釈できない拡張は起動しない",
    category: "target", pattern: "\"engines\": { \"touwa\": \">=1.109.0 <2.0.0\" }",
    examples: [],
    limits: [clLimit("versionRequirementChars", L.versionRequirementChars, "chars", "互換要件の文字数"),
      clLimit("targetCount", L.targetCount, "count", "照合する対象の件数")],
    fields: [{ name: "declaredRequirementCount", required: true, description: "この拡張が宣言した互換要件の件数" }] },
  { id: "target.apiVersion", title: "拡張API版の照合対象",
    description: "マニフェストの apiVersion は現在の拡張API版へ照合する。宣言は上限文字以内のバージョン範囲だけを受け付け、満たさない、または解釈できない拡張は起動しない",
    category: "target", pattern: "\"apiVersion\": \"^1.95.0\"", examples: [],
    limits: [clLimit("versionRequirementChars", L.versionRequirementChars, "chars", "互換要件の文字数")],
    fields: [] },
  { id: "range.lengthClauses", title: "範囲の長さと節の上限",
    description: "バージョン範囲は上限文字以内で、|| で区切れる節は上限件数まで。空の節を含む範囲や上限を超える範囲は解釈できず、互換なしとして扱う",
    category: "range", pattern: "節 || 節", examples: [],
    limits: [clLimit("rangeChars", L.rangeChars, "chars", "バージョン範囲の文字数"),
      clLimit("clauses", L.clauses, "count", "|| で区切れる節の数")],
    fields: [] },
  { id: "range.comparators", title: "比較子の合計上限",
    description: "すべての節を通じた比較子の合計は上限件数まで。空白で並べた比較子はすべてを満たす場合だけその節を満たし、上限を超える範囲は解釈できない",
    category: "range", pattern: ">=x.y.z <x.y.z", examples: [],
    limits: [clLimit("comparators", L.comparators, "count", "比較子の合計数")],
    fields: [] },
  { id: "range.forms", title: "受け付ける範囲の形",
    description: "受け付ける形は完全一致、キャレット、チルダ、比較演算子、ワイルドカードと、それらのAND・ORだけ。版は数値3つをドットで区切る x.y.z 形式で、範囲の書き方の規則は互換判定の規則一覧に集約する",
    category: "range", pattern: "x.y.z / ^x.y.z / ~x.y.z / 1.x", examples: [],
    limits: [clLimit("ruleCount", L.ruleCount, "count", "互換判定の規則の件数"),
      clLimit("categoryCount", L.categoryCount, "count", "互換判定の分類の件数"),
      clLimit("rangeRuleCount", L.rangeRuleCount, "count", "範囲の書き方の規則の件数")],
    fields: [{ name: "ruleCount", required: true, description: "互換判定の規則の件数" }] },
  { id: "evaluation.unspecified", title: "未指定の扱い",
    description: "engines.touwa の未指定は照合しない。apiVersion の未指定は従来形式として互換扱いにし、明示宣言を促す。空文字や空白だけの指定も未指定と同じに扱う",
    category: "evaluation", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "evaluation.operators", title: "演算子の意味",
    description: "キャレットは互換性を壊さない範囲、チルダは次のマイナー未満、ワイルドカードは指定した桁までの一致を満たす。比較演算子は版の大小で判定し、節のどれか1つを満たせば範囲全体を満たす",
    category: "evaluation", pattern: "^x.y.z / ~x.y.z / * / 1.83.x",
    examples: [], limits: [], fields: [] },
  { id: "evaluation.invalid", title: "解釈できない範囲は互換なし",
    description: "対応形式でない範囲、上限を超える範囲、対象版自体が x.y.z 形式でない場合は解釈できず、満たさないものとして扱う。黙って許可することはない（fail-closed）",
    category: "evaluation", pattern: null, examples: [], limits: [],
    fields: [{ name: "issueCount", required: true, description: "この拡張の互換でない理由の件数" }] },
  { id: "status.compatible", title: "互換の状態",
    description: "apiVersion を宣言し、本体版と拡張API版の両方の要件を満たす状態。状態の種類は互換判定の規則一覧に集約する",
    category: "status", pattern: "compatible", examples: [],
    limits: [clLimit("statusCount", L.statusCount, "count", "互換状態の種類の件数")],
    fields: [] },
  { id: "status.legacy", title: "従来形式の状態",
    description: "apiVersion 未宣言で、宣言済みの要件は満たす状態。互換として起動できるが、明示宣言が推奨される",
    category: "status", pattern: "legacy", examples: [], limits: [],
    fields: [] },
  { id: "status.incompatible", title: "互換なしと理由の上限",
    description: "要件を満たさない、または解釈できない範囲がある状態では拡張は起動しない。理由は対象ごとに集まり、互換判定の参照では上限件数まで返す",
    category: "status", pattern: "incompatible", examples: [],
    limits: [clLimit("issuesReturned", L.issuesReturned, "count", "返す互換でない理由の件数")],
    fields: [{ name: "issueCount", required: true, description: "この拡張の互換でない理由の件数" }] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [clLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      clLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "compatibilityLimitInfo.getAll(options?)",
    examples: [],
    limits: [clLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      clLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消え、その拡張として参照する経路も閉じる。互換判定の結果自体は検出時に決まり、再度有効化しても宣言を変えない限り同じ判定になる",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
      { name: "running", required: true, description: "この拡張のホストが実行中か" }] },
  { id: "access.selfOnly", title: "自身の件数だけを返す",
    description: "この情報ではこの拡張自身の宣言・理由の件数だけを返し、宣言した要件そのもの・判定の理由文・他の拡張の判定や状態は返さない。この参照は workbench.compatibilityLimitInfo とは分離した権限ゲートにし、互換判定の参照（workbench.compatibilityInfo）とも分離する",
    category: "access",
    pattern: "workbench.compatibilityInfo / workbench.compatibilityLimitInfo",
    examples: [],
    limits: [clLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseCompatibilityInfo", required: true, description: "この拡張が workbench.compatibilityInfo を宣言しているか" },
      { name: "canUseCompatibilityLimitInfo", required: true, description: "この拡張が workbench.compatibilityLimitInfo を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.readOnly", title: "参照のみで判定は変更できない",
    description: "この情報は参照のみで、互換判定・宣言・上限の変更はできない。変えるにはマニフェストの要件を直して拡張を読み直す必要があり、操作の要求と応答は拡張ごとに分離する",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "ready", required: true, description: "この拡張のホストが起動済みか" },
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから互換制限まわりの規則を取り出す。未知のIDは null。 */
export function compatibilityLimitRuleForId(
  id: string,
): CompatibilityLimitRuleInfo | null {
  return COMPATIBILITY_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
