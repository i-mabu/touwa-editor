// 🩺 診断制限まわりの規則と上限の正本。
// 💡 上限は診断まわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、診断の
// 💡 本文・対象パス・他の拡張の状態は返さない。
// 💡 診断の情報とは分離した権限ゲートにする。

import {
  DIAGNOSTIC_CATEGORY_VALUES,
  DIAGNOSTIC_LIMITS,
  DIAGNOSTIC_RULES,
} from "./diagnostic-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 診断制限まわりの上限値。Main 側も同じ値を参照する。 */
export const DIAGNOSTIC_LIMIT_LIMITS = {
  ruleCount: DIAGNOSTIC_RULES.length,
  categoryCount: DIAGNOSTIC_CATEGORY_VALUES.length,
  collectionRuleCount: DIAGNOSTIC_RULES.filter(
    (rule) => rule.category === "collection",
  ).length,
  itemRuleCount: DIAGNOSTIC_RULES.filter(
    (rule) => rule.category === "item",
  ).length,
  severityRuleCount: DIAGNOSTIC_RULES.filter(
    (rule) => rule.category === "severity",
  ).length,
  rangeRuleCount: DIAGNOSTIC_RULES.filter(
    (rule) => rule.category === "range",
  ).length,
  textRuleCount: DIAGNOSTIC_RULES.filter(
    (rule) => rule.category === "text",
  ).length,
  pathRuleCount: DIAGNOSTIC_RULES.filter(
    (rule) => rule.category === "path",
  ).length,
  accessRuleCount: DIAGNOSTIC_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  collectionsPerExtension: DIAGNOSTIC_LIMITS.collectionsPerExtension,
  diagnosticsPerCollection: DIAGNOSTIC_LIMITS.diagnosticsPerCollection,
  collectionNameChars: DIAGNOSTIC_LIMITS.collectionNameChars,
  messageChars: DIAGNOSTIC_LIMITS.messageChars,
  sourceChars: DIAGNOSTIC_LIMITS.sourceChars,
  codeChars: DIAGNOSTIC_LIMITS.codeChars,
  severities: DIAGNOSTIC_LIMITS.severities,
  positionMax: DIAGNOSTIC_LIMITS.positionMax,
  pathChars: DIAGNOSTIC_LIMITS.pathChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 診断制限まわりの分類。 */
export type DiagnosticLimitCategoryId =
  | "collection" | "item" | "severity" | "range"
  | "text" | "path" | "access";

/** 💡 診断制限まわりの分類の一覧と説明。 */
export const DIAGNOSTIC_LIMIT_CATEGORY_VALUES: readonly {
  id: DiagnosticLimitCategoryId; description: string;
}[] = [
  { id: "collection", description: "診断コレクションの件数・名前・寿命の上限の扱い" },
  { id: "item", description: "診断1件の件数・形・操作の上限の扱い" },
  { id: "severity", description: "重要度の種類と既定値の上限の扱い" },
  { id: "range", description: "位置と範囲の上限の扱い" },
  { id: "text", description: "message・source・code の文字列の上限の扱い" },
  { id: "path", description: "診断対象パスの形と境界の上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 診断制限まわりの上限1件。単位は count / chars / ms。 */
export interface DiagnosticLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 診断制限まわりの規則1件の公開情報。 */
export interface DiagnosticLimitRuleInfo {
  id: string; title: string; description: string;
  category: DiagnosticLimitCategoryId; pattern: string | null;
  examples: string[]; limits: DiagnosticLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 診断制限まわりの規則が持つ項目。 */
export const DIAGNOSTIC_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（collection / item / severity / range / text / path / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function dlLimit(name: string, value: number,
  unit: DiagnosticLimitLimitInfo["unit"],
  description: string): DiagnosticLimitLimitInfo {
  return { name, value, unit, description };
}
const L = DIAGNOSTIC_LIMIT_LIMITS;

/** 💡 診断制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const DIAGNOSTIC_LIMIT_RULES:
  readonly DiagnosticLimitRuleInfo[] = [
  { id: "collection.count", title: "診断コレクションの件数上限",
    description: "診断コレクションは拡張ごとに上限個数までで、上限を超える作成は拒否する",
    category: "collection", pattern: "createDiagnosticCollection(name)",
    examples: [],
    limits: [dlLimit("collectionsPerExtension", L.collectionsPerExtension, "count", "拡張ごとの診断コレクション"),
      dlLimit("collectionRuleCount", L.collectionRuleCount, "count", "コレクションまわりの規則の件数")],
    fields: [
      { name: "collectionCount", required: true, description: "この拡張が作成済みの診断コレクション件数" },
      { name: "collectionsPerExtension", required: true, description: "この拡張の診断コレクション件数上限" }] },
  { id: "collection.name", title: "診断コレクションの名前",
    description: "名前は制御文字を除いて上限文字で切り詰め、前後の空白を取り除く。空になった場合は拡張IDを名前として使う",
    category: "collection", pattern: "name", examples: ["lint"],
    limits: [dlLimit("collectionNameChars", L.collectionNameChars, "chars", "診断コレクション名の長さ")],
    fields: [] },
  { id: "collection.lifecycle", title: "作成と寿命",
    description: "作成はワークスペースが開かれている場合だけできる。操作できるのは自分が作成したコレクションだけで、破棄済みのコレクションは使えず、無効化・ホスト終了で診断は消える。ワークスペースの場所そのものは返さない",
    category: "collection", pattern: "dispose()", examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "item.count", title: "診断の件数上限",
    description: "診断はコレクションごとに上限件数まで。set は同じパスの既存分を置き換え、他のパスの分と合わせても上限を超える場合は拒否する",
    category: "item", pattern: "set(relativePath, diagnostics)", examples: [],
    limits: [dlLimit("diagnosticsPerCollection", L.diagnosticsPerCollection, "count", "コレクションごとの診断"),
      dlLimit("itemRuleCount", L.itemRuleCount, "count", "診断1件まわりの規則の件数")],
    fields: [
      { name: "diagnosticCount", required: true, description: "この拡張の全コレクションの診断件数" },
      { name: "maxDiagnosticsInCollection", required: true, description: "この拡張のコレクション1件あたりの最大診断件数" },
      { name: "diagnosticsPerCollection", required: true, description: "この拡張のコレクションごとの診断件数上限" }] },
  { id: "item.shape", title: "診断1件の形",
    description: "診断は message を持つオブジェクトで、位置・重要度・source・code を任意で指定できる。未知の項目は保持しない",
    category: "item",
    pattern: "{ line, column, endLine, endColumn, severity, message, source, code }",
    examples: [], limits: [],
    fields: [
      { name: "message", required: true, description: "診断の本文" },
      { name: "line", required: false, description: "開始行（1始まり）" },
      { name: "column", required: false, description: "開始列（1始まり）" },
      { name: "endLine", required: false, description: "終了行（1始まり）" },
      { name: "endColumn", required: false, description: "終了列（1始まり）" },
      { name: "severity", required: false, description: "重要度" },
      { name: "source", required: false, description: "発生元" },
      { name: "code", required: false, description: "診断コード" }] },
  { id: "item.operations", title: "診断の操作",
    description: "set・get・has・delete はパス単位で、clear はコレクション内をすべて消し、dispose はコレクション自体を破棄する。表示は Problems パネルへ統合される",
    category: "item", pattern: "set / get / has / delete / clear / dispose",
    examples: [], limits: [], fields: [] },
  { id: "severity.values", title: "重要度の種類",
    description: "重要度は error・warning・information・hint の4種類だけで、それ以外の指定は拒否する",
    category: "severity", pattern: "severity",
    examples: ["error", "warning", "information", "hint"],
    limits: [dlLimit("severities", L.severities, "count", "重要度の種類"),
      dlLimit("severityRuleCount", L.severityRuleCount, "count", "重要度まわりの規則の件数")],
    fields: [
      { name: "errorCount", required: true, description: "この拡張の error の診断件数" },
      { name: "warningCount", required: true, description: "この拡張の warning の診断件数" },
      { name: "informationCount", required: true, description: "この拡張の information の診断件数" },
      { name: "hintCount", required: true, description: "この拡張の hint の診断件数" }] },
  { id: "severity.default", title: "重要度の既定値",
    description: "severity を省略した診断は error として扱う",
    category: "severity", pattern: null, examples: ["error"],
    limits: [], fields: [] },
  { id: "range.position", title: "位置の既定値と上限",
    description: "line と column の既定は1で、endLine と endColumn の既定は開始位置と同じ。行・列とも整数で1から上限まで",
    category: "range", pattern: "line / column / endLine / endColumn",
    examples: [],
    limits: [dlLimit("positionMax", L.positionMax, "count", "行・列の最大値"),
      dlLimit("rangeRuleCount", L.rangeRuleCount, "count", "位置と範囲まわりの規則の件数")],
    fields: [] },
  { id: "range.order", title: "範囲の順序",
    description: "終了位置は開始位置より前にできず、逆転した範囲は拒否する",
    category: "range", pattern: null, examples: [], limits: [], fields: [] },
  { id: "text.message", title: "message の上限",
    description: "message は必須で、空白だけのものは拒否する。上限文字を超えるものは拒否し、制御文字を除いて前後の空白を取り除いて保持する",
    category: "text", pattern: "message", examples: [],
    limits: [dlLimit("messageChars", L.messageChars, "chars", "message の長さ"),
      dlLimit("textRuleCount", L.textRuleCount, "count", "文字列まわりの規則の件数")],
    fields: [{ name: "message", required: true, description: "診断の本文" }] },
  { id: "text.source", title: "source の上限と既定値",
    description: "source を省略した場合はコレクション名を使う。指定した場合は文字列だけを受け付け、制御文字を除いて上限文字で切り詰める",
    category: "text", pattern: "source", examples: [],
    limits: [dlLimit("sourceChars", L.sourceChars, "chars", "source の長さ")],
    fields: [{ name: "source", required: false, description: "発生元" }] },
  { id: "text.code", title: "code の上限と既定値",
    description: "code を省略した場合は空文字を使う。指定した場合は文字列だけを受け付け、制御文字を除いて上限文字で切り詰める",
    category: "text", pattern: "code", examples: [],
    limits: [dlLimit("codeChars", L.codeChars, "chars", "code の長さ")],
    fields: [{ name: "code", required: false, description: "診断コード" }] },
  { id: "path.relative", title: "対象パスの形",
    description: "対象はワークスペース内の相対パスだけで、上限文字まで。絶対パス・空の区切り・. や .. の区切り・NUL文字は拒否する",
    category: "path", pattern: "relativePath", examples: ["src/main.ts"],
    limits: [dlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      dlLimit("pathRuleCount", L.pathRuleCount, "count", "対象パスまわりの規則の件数")],
    fields: [{ name: "relativePath", required: true, description: "診断対象の相対パス" }] },
  { id: "path.boundary", title: "ワークスペース境界",
    description: "実在する対象は実パスでも境界内かを確認し、シンボリックリンク経由でワークスペース外を指すパスは拒否する。まだ存在しないファイルへの指定は字句検証だけで通す",
    category: "path", pattern: null, examples: [], limits: [], fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "診断の表示には diagnostics の宣言が必要で、この参照は workbench.diagnosticLimitInfo とは分離した権限ゲートにし、診断の情報の参照（workbench.diagnosticInfo）や言語機能制限の情報の参照（workbench.languageFeatureLimitInfo）とも分離する。診断の本文・コレクション名・対象パス・絶対パス・ワークスペースの場所・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "diagnostics", examples: [],
    limits: [dlLimit("ruleCount", L.ruleCount, "count", "診断まわりの規則の件数"),
      dlLimit("categoryCount", L.categoryCount, "count", "診断まわりの分類の件数"),
      dlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      dlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      dlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      dlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      dlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      dlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseDiagnosticInfo", required: true, description: "この拡張が workbench.diagnosticInfo を宣言しているか" },
      { name: "canUseDiagnosticLimitInfo", required: true, description: "この拡張が workbench.diagnosticLimitInfo を宣言しているか" },
      { name: "canPublishDiagnostics", required: true, description: "この拡張が diagnostics を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDから診断制限まわりの規則を取り出す。未知のIDは null。 */
export function diagnosticLimitRuleForId(
  id: string,
): DiagnosticLimitRuleInfo | null {
  return DIAGNOSTIC_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
