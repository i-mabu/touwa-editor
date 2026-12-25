// ⚙️ 設定制限まわりの規則と上限の正本。
// 💡 上限は設定定義・ワークベンチ操作・権限カタログの正本と
// 💡 同じ値を参照して、拡張APIへ返す情報と実際の制限がずれない
// 💡 ようにする。参照のみで上限は変更できず、現在値・パス・本文・
// 💡 他の拡張の状態は返さない。
// 💡 設定定義の参照とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  SETTING_CATEGORY_VALUES,
  SETTING_SCOPE_VALUES,
  SETTING_TYPE_VALUES,
} from "./setting-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 設定制限まわりの上限値。Main 側も同じ値を参照する。 */
export const SETTING_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  catalogRuleCount: 3,
  definitionRuleCount: 3,
  constraintRuleCount: 4,
  scopeRuleCount: 2,
  requestRuleCount: 1,
  accessRuleCount: 3,
  typeCount: SETTING_TYPE_VALUES.length,
  scopeCount: SETTING_SCOPE_VALUES.length,
  settingCategoryCount: SETTING_CATEGORY_VALUES.length,
  definitionsReturned: 100,
  keyChars: WORKBENCH_LIMITS.settingKeyChars,
  definitionTextChars: 512,
  valuesReturned: 32,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 設定制限まわりの分類。 */
export type SettingLimitCategoryId =
  | "catalog" | "definition" | "constraint" | "scope"
  | "request" | "access";

/** 💡 設定制限まわりの分類の一覧と説明。 */
export const SETTING_LIMIT_CATEGORY_VALUES: readonly {
  id: SettingLimitCategoryId; description: string;
}[] = [
  { id: "catalog", description: "設定項目の定義の一覧・取得・形式と件数の上限の扱い" },
  { id: "definition", description: "定義の項目・型・分類の扱い" },
  { id: "constraint", description: "数値・文字列・選択肢・真偽値の制約の扱い" },
  { id: "scope", description: "指定できる範囲とワークスペース境界の扱い" },
  { id: "request", description: "操作の頻度と応答の検証の上限の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 設定制限まわりの上限1件。単位は count / chars / ms。 */
export interface SettingLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 設定制限まわりの規則1件の公開情報。 */
export interface SettingLimitRuleInfo {
  id: string; title: string; description: string;
  category: SettingLimitCategoryId; pattern: string | null;
  examples: string[]; limits: SettingLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 設定制限まわりの規則が持つ項目。 */
export const SETTING_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（catalog / definition / constraint / scope / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function slLimit(name: string, value: number,
  unit: SettingLimitLimitInfo["unit"],
  description: string): SettingLimitLimitInfo {
  return { name, value, unit, description };
}
const L = SETTING_LIMIT_LIMITS;

/** 💡 設定制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const SETTING_LIMIT_RULES:
  readonly SettingLimitRuleInfo[] = [
  { id: "catalog.list", title: "設定項目の定義の一覧の上限",
    description: "返す設定項目の定義には上限件数があり、超えた分は切って truncated が立つ。分類・範囲・型で絞り込めるが、現在値は含めず、この情報では設定キーや既定値を返さない",
    category: "catalog", pattern: "settings.getDefinitions(options?)",
    examples: ["truncated"],
    limits: [slLimit("definitionsReturned", L.definitionsReturned, "count", "返す設定項目の定義の件数"),
      slLimit("catalogRuleCount", L.catalogRuleCount, "count", "定義の一覧まわりの規則の件数")],
    fields: [{ name: "definitionCount", required: true, description: "設定項目の定義の件数" }] },
  { id: "catalog.get", title: "設定キーによる取得の上限",
    description: "設定キーで定義1件を取得し、未知のキーは null を返す。キーには上限文字があり、空・制御文字を含む指定は拒否する。現在値は返さない",
    category: "catalog", pattern: "settings.getDefinition(key)",
    examples: [],
    limits: [slLimit("keyChars", L.keyChars, "chars", "設定キーの長さ")],
    fields: [] },
  { id: "catalog.formatCounts", title: "定義形式と件数集計",
    description: "定義形式では項目・型・範囲・分類の説明と上限を返し、件数集計では型・範囲・分類別の件数だけを返す。現在値や設定ファイルの場所は返さない",
    category: "catalog", pattern: "settings.getDefinitionFormat() / getDefinitionCounts()",
    examples: [],
    limits: [slLimit("definitionsReturned", L.definitionsReturned, "count", "返す設定項目の定義の件数"),
      slLimit("keyChars", L.keyChars, "chars", "設定キーの長さ")],
    fields: [{ name: "typeCount", required: true, description: "設定項目の型の件数" }] },
  { id: "definition.fields", title: "定義が持つ項目",
    description: "定義はキー・表示名・説明・分類・型・既定値・制約・範囲などの公開項目だけを持ち、現在値の変更経路は提供しない。この情報では項目名の説明だけを返し、値そのものは返さない",
    category: "definition", pattern: null, examples: [],
    limits: [slLimit("definitionTextChars", L.definitionTextChars, "chars", "定義の表示名・説明・形式の長さ"),
      slLimit("definitionRuleCount", L.definitionRuleCount, "count", "定義まわりの規則の件数")],
    fields: [{ name: "definitionCount", required: true, description: "設定項目の定義の件数" }] },
  { id: "definition.types", title: "設定項目の型",
    description: "設定項目の型は決まった値だけを受け付け、型ごとに使える制約が決まる。未知の型の定義は扱わない",
    category: "definition", pattern: null, examples: ["number", "string", "boolean", "enum"],
    limits: [slLimit("typeCount", L.typeCount, "count", "設定項目の型の件数")],
    fields: [{ name: "typeCount", required: true, description: "設定項目の型の件数" }] },
  { id: "definition.categories", title: "設定項目の分類",
    description: "分類は設定キーの先頭要素で決まり、決まった分類だけを受け付ける。未知の先頭要素の定義は返さない",
    category: "definition", pattern: null, examples: ["editor", "workbench"],
    limits: [slLimit("settingCategoryCount", L.settingCategoryCount, "count", "設定項目の分類の件数")],
    fields: [{ name: "settingCategoryCount", required: true, description: "設定項目の分類の件数" }] },
  { id: "constraint.number", title: "数値の制約",
    description: "数値は有限の値だけを受け付け、定義に下限・上限がある場合はその範囲外を拒否する。検証はすべて Main 側でも行う",
    category: "constraint", pattern: null, examples: [],
    limits: [slLimit("constraintRuleCount", L.constraintRuleCount, "count", "制約まわりの規則の件数")],
    fields: [] },
  { id: "constraint.string", title: "文字列の制約",
    description: "文字列は定義の最大文字数と形式の制約を満たす場合だけを受け付け、超える指定や形式が不正な指定は拒否する",
    category: "constraint", pattern: null, examples: [],
    limits: [slLimit("definitionTextChars", L.definitionTextChars, "chars", "定義の表示名・説明・形式の長さ")],
    fields: [] },
  { id: "constraint.enum", title: "選択肢の制約",
    description: "選択肢型は定義された値のいずれかだけを受け付け、返す選択肢には上限件数がある。この情報では選択肢の値そのものは返さない",
    category: "constraint", pattern: null, examples: [],
    limits: [slLimit("valuesReturned", L.valuesReturned, "count", "返す選択肢の件数")],
    fields: [] },
  { id: "constraint.booleanDefault", title: "真偽値と既定値の扱い",
    description: "真偽値は真偽値だけを受け付ける。既定値は定義の公開情報だが、この情報では既定値そのものや現在値は返さない",
    category: "constraint", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "definitionCount", required: true, description: "設定項目の定義の件数" }] },
  { id: "scope.values", title: "指定できる範囲",
    description: "設定項目ごとに指定できる範囲が決まり、ユーザー設定だけで指定できる項目はワークスペース設定からは指定できない",
    category: "scope", pattern: null, examples: ["both", "user"],
    limits: [slLimit("scopeCount", L.scopeCount, "count", "指定できる範囲の件数"),
      slLimit("scopeRuleCount", L.scopeRuleCount, "count", "範囲まわりの規則の件数")],
    fields: [{ name: "scopeCount", required: true, description: "指定できる範囲の件数" }] },
  { id: "scope.workspaceBoundary", title: "ワークスペース境界",
    description: "ワークスペースは信頼できない内容として扱い、ユーザー設定だけで指定できる項目はワークスペース側の指定から外す。この情報では設定ファイルの場所や現在値は返さない",
    category: "scope", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "request.frequency", title: "操作の頻度と応答の検証",
    description: "設定定義の参照は拡張ごとに時間枠あたりの件数に上限があり、超える操作は拒否する。上限はワークベンチ操作とこの情報の参照で共通に数える。返る結果は Main 側で形を検証してから要求した拡張だけへ返す（fail-closed）。この情報では現在の件数と残り件数だけを返す",
    category: "request", pattern: null, examples: [],
    limits: [slLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      slLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      slLimit("requestRuleCount", L.requestRuleCount, "count", "頻度・検証まわりの規則の件数")],
    fields: [{ name: "operationCountInWindow", required: true, description: "この拡張の現在の時間枠内のワークベンチ操作の件数" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消える。設定項目の定義や利用者の設定はそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [slLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "設定項目の定義の参照には workbench.settingDefinitions の宣言が必要で、この参照は workbench.settingLimitInfo とは分離した権限ゲートにする。本体設定の現在値の参照（workbench.settings）とも分離する。現在値・パス・本文・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限・設定は変更できず、操作の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workbench.settingDefinitions",
    examples: [],
    limits: [slLimit("ruleCount", L.ruleCount, "count", "設定制限まわりの規則の件数"),
      slLimit("categoryCount", L.categoryCount, "count", "設定制限まわりの分類の件数"),
      slLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      slLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      slLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      slLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      slLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseSettings", required: true, description: "この拡張が workbench.settings を宣言しているか" },
      { name: "canUseSettingDefinitions", required: true, description: "この拡張が workbench.settingDefinitions を宣言しているか" },
      { name: "canUseSettingLimitInfo", required: true, description: "この拡張が workbench.settingLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。未知のフィールドは黙って無視せず拒否し、操作の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、現在値・パス・本文・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから設定制限まわりの規則を取り出す。未知のIDは null。 */
export function settingLimitRuleForId(
  id: string,
): SettingLimitRuleInfo | null {
  return SETTING_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
