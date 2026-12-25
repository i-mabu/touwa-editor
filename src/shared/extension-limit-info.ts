// 🧩 拡張制限まわりの規則と上限の正本。
// 💡 上限は拡張情報・ワークベンチ操作・権限カタログの正本と
// 💡 同じ値を参照して、拡張APIへ返す情報と実際の制限がずれない
// 💡 ようにする。参照のみで上限は変更できず、パス・本文・設定値・
// 💡 秘密情報・他の拡張の状態は返さない。
// 💡 拡張情報の参照とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 拡張制限まわりの上限値。Main 側も同じ値を参照する。 */
export const EXTENSION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  catalogRuleCount: 3,
  definitionRuleCount: 3,
  constraintRuleCount: 4,
  scopeRuleCount: 2,
  requestRuleCount: 1,
  accessRuleCount: 3,
  scopeCount: 2,
  enabledReturned: 100,
  extensionIdChars: 256,
  textChars: 1024,
  nameChars: 128,
  versionChars: 64,
  publisherChars: 64,
  capabilitiesReturned: 100,
  commandsReturned: 64,
  commandTitleChars: 256,
  activationEventsReturned: 32,
  activationEventChars: 128,
  requirementChars: 128,
  compatibilityStatusChars: 64,
  appVersionChars: 64,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 拡張制限まわりの分類。 */
export type ExtensionLimitCategoryId =
  | "catalog" | "definition" | "constraint" | "scope"
  | "request" | "access";

/** 💡 拡張制限まわりの分類の一覧と説明。 */
export const EXTENSION_LIMIT_CATEGORY_VALUES: readonly {
  id: ExtensionLimitCategoryId; description: string;
}[] = [
  { id: "catalog", description: "有効な拡張の一覧・取得と本体情報の上限の扱い" },
  { id: "definition", description: "公開項目・スコープ・互換状態の扱い" },
  { id: "constraint", description: "文字列・入れ子・本体版・IDの制約の扱い" },
  { id: "scope", description: "所有ウィンドウと同IDの扱い" },
  { id: "request", description: "操作の頻度と応答の検証の上限の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 拡張制限まわりの上限1件。単位は count / chars / ms。 */
export interface ExtensionLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 拡張制限まわりの規則1件の公開情報。 */
export interface ExtensionLimitRuleInfo {
  id: string; title: string; description: string;
  category: ExtensionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ExtensionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 拡張制限まわりの規則が持つ項目。 */
export const EXTENSION_LIMIT_RULE_FIELDS:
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

function elLimit(name: string, value: number,
  unit: ExtensionLimitLimitInfo["unit"],
  description: string): ExtensionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = EXTENSION_LIMIT_LIMITS;

/** 💡 拡張制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const EXTENSION_LIMIT_RULES:
  readonly ExtensionLimitRuleInfo[] = [
  { id: "catalog.list", title: "有効な拡張の一覧の上限",
    description: "返す有効な拡張には上限件数があり、超えた分は切って truncated が立つ。所有ウィンドウで実行中の拡張だけを対象にし、この情報では拡張のIDや名前そのものは返さない",
    category: "catalog", pattern: "extensions.getEnabled(options?)",
    examples: ["truncated"],
    limits: [elLimit("enabledReturned", L.enabledReturned, "count", "返す有効な拡張の件数"),
      elLimit("catalogRuleCount", L.catalogRuleCount, "count", "一覧・取得・本体情報まわりの規則の件数")],
    fields: [{ name: "enabledReturned", required: true, description: "返す有効な拡張の件数" }] },
  { id: "catalog.get", title: "拡張IDによる取得の上限",
    description: "拡張IDで有効な拡張1件を取得し、対象が無い場合や同IDが複数ある場合は null を返す。IDには上限文字があり、空・制御文字を含む指定は拒否する",
    category: "catalog", pattern: "extensions.get(id, options?)",
    examples: [],
    limits: [elLimit("extensionIdChars", L.extensionIdChars, "chars", "拡張IDの長さ")],
    fields: [] },
  { id: "catalog.appInfo", title: "本体情報と権限カタログ",
    description: "本体情報では本体名・本体版・拡張API版と権限カタログを返す。本体版が注入されていない環境では参照できず、この情報では本体版そのものは返さない",
    category: "catalog", pattern: "extensions.getAppInfo()",
    examples: [],
    limits: [elLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      elLimit("appVersionChars", L.appVersionChars, "chars", "本体版の長さ")],
    fields: [{ name: "capabilityCatalogCount", required: true, description: "権限カタログの件数" }] },
  { id: "definition.fields", title: "公開情報が持つ項目",
    description: "公開情報はID・名前・表示名・版・説明・発行者・スコープ・権限・コマンド・有効化イベント・互換要件・互換状態・自身かどうか・実行状態・登録済みコマンド件数だけを持ち、フォルダー・入口・設定値・秘密情報・ログは含めない。この情報では項目名の説明だけを返し、値そのものは返さない",
    category: "definition", pattern: null, examples: [],
    limits: [elLimit("textChars", L.textChars, "chars", "説明などの公開文字列の長さ"),
      elLimit("definitionRuleCount", L.definitionRuleCount, "count", "公開項目まわりの規則の件数")],
    fields: [{ name: "registeredCommandCount", required: true, description: "この拡張が登録したコマンドの件数" }] },
  { id: "definition.scopes", title: "拡張のスコープ",
    description: "拡張のスコープはユーザーとワークスペースの決まった値だけを受け付け、取得時の絞り込みにも同じ値だけを使える。未知のスコープ指定は拒否する",
    category: "definition", pattern: null, examples: ["user", "workspace"],
    limits: [elLimit("scopeCount", L.scopeCount, "count", "拡張のスコープの件数")],
    fields: [{ name: "scopeCount", required: true, description: "拡張のスコープの件数" }] },
  { id: "definition.compatibility", title: "互換要件と互換状態",
    description: "本体版と拡張API版への互換要件は未指定なら null で、指定がある場合だけ上限文字以内の公開文字列として返す。互換状態も上限文字以内の公開文字列に整える。この情報では要件や状態そのものは返さない",
    category: "definition", pattern: null, examples: [],
    limits: [elLimit("requirementChars", L.requirementChars, "chars", "互換要件の長さ"),
      elLimit("compatibilityStatusChars", L.compatibilityStatusChars, "chars", "互換状態の長さ")],
    fields: [] },
  { id: "constraint.text", title: "公開文字列の制約",
    description: "ID・名前・表示名・版・説明・発行者は項目ごとの上限文字以内へ整え、制御文字を取り除いてから返す。この情報では文字列そのものは返さない",
    category: "constraint", pattern: null, examples: [],
    limits: [elLimit("extensionIdChars", L.extensionIdChars, "chars", "拡張IDの長さ"),
      elLimit("nameChars", L.nameChars, "chars", "名前と表示名の長さ"),
      elLimit("versionChars", L.versionChars, "chars", "拡張の版の長さ"),
      elLimit("publisherChars", L.publisherChars, "chars", "発行者の長さ"),
      elLimit("textChars", L.textChars, "chars", "説明などの公開文字列の長さ"),
      elLimit("constraintRuleCount", L.constraintRuleCount, "count", "制約まわりの規則の件数")],
    fields: [] },
  { id: "constraint.nested", title: "入れ子の一覧の制約",
    description: "権限・コマンド・有効化イベントには返す上限件数があり、コマンドIDと表示名、有効化イベントにも上限文字がある。超えた分は切って返す",
    category: "constraint", pattern: null, examples: [],
    limits: [elLimit("capabilitiesReturned", L.capabilitiesReturned, "count", "返す権限の件数"),
      elLimit("commandsReturned", L.commandsReturned, "count", "返すコマンドの件数"),
      elLimit("commandTitleChars", L.commandTitleChars, "chars", "コマンド表示名の長さ"),
      elLimit("activationEventsReturned", L.activationEventsReturned, "count", "返す有効化イベントの件数"),
      elLimit("activationEventChars", L.activationEventChars, "chars", "有効化イベントの長さ")],
    fields: [] },
  { id: "constraint.appVersion", title: "本体版の制約",
    description: "本体版は空でなく上限文字以内で制御文字を含まない場合だけを返し、満たさない環境では本体情報を参照できないとして拒否する",
    category: "constraint", pattern: null, examples: [],
    limits: [elLimit("appVersionChars", L.appVersionChars, "chars", "本体版の長さ")],
    fields: [] },
  { id: "constraint.idScope", title: "取得指定の制約",
    description: "取得指定の拡張IDは空でなく上限文字以内で制御文字を含まない場合だけを受け付け、スコープは未指定か決まった値だけを受け付ける。不正な指定は拒否する",
    category: "constraint", pattern: null, examples: ["user", "workspace"],
    limits: [elLimit("extensionIdChars", L.extensionIdChars, "chars", "拡張IDの長さ"),
      elLimit("scopeCount", L.scopeCount, "count", "拡張のスコープの件数")],
    fields: [] },
  { id: "scope.ownerWindow", title: "所有ウィンドウの境界",
    description: "一覧と取得の対象は要求した拡張と同じ所有ウィンドウで実行中の拡張だけに限る。他のウィンドウの拡張や、停止中の拡張は返さない。この情報では他の拡張の件数や状態も返さない",
    category: "scope", pattern: null, examples: [],
    limits: [elLimit("scopeRuleCount", L.scopeRuleCount, "count", "所有・同IDまわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "scope.duplicate", title: "同IDの扱い",
    description: "同じIDの拡張が複数ある場合は、スコープで1件に絞れない限り取得結果を null にする。どちらかを勝手に選んで返さない",
    category: "scope", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "request.frequency", title: "操作の頻度と応答の検証",
    description: "拡張情報の参照は拡張ごとに時間枠あたりの件数に上限があり、超える操作は拒否する。上限はワークベンチ操作とこの情報の参照で共通に数える。返る結果は Main 側で形を検証してから要求した拡張だけへ返す（fail-closed）。この情報では現在の件数と残り件数だけを返す",
    category: "request", pattern: null, examples: [],
    limits: [elLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      elLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      elLimit("requestRuleCount", L.requestRuleCount, "count", "頻度・検証まわりの規則の件数")],
    fields: [{ name: "operationCountInWindow", required: true, description: "この拡張の現在の時間枠内のワークベンチ操作の件数" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消える。拡張の公開情報や利用者の設定はそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [elLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "拡張情報の参照には workbench.extensions の宣言が必要で、この参照は workbench.extensionLimitInfo とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限・拡張は変更できず、操作の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workbench.extensions",
    examples: [],
    limits: [elLimit("ruleCount", L.ruleCount, "count", "拡張制限まわりの規則の件数"),
      elLimit("categoryCount", L.categoryCount, "count", "拡張制限まわりの分類の件数"),
      elLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      elLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      elLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      elLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      elLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseExtensions", required: true, description: "この拡張が workbench.extensions を宣言しているか" },
      { name: "canUseExtensionLimitInfo", required: true, description: "この拡張が workbench.extensionLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。未知のフィールドは黙って無視せず拒否し、操作の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、パス・本文・設定値・秘密情報・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから拡張制限まわりの規則を取り出す。未知のIDは null。 */
export function extensionLimitRuleForId(
  id: string,
): ExtensionLimitRuleInfo | null {
  return EXTENSION_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
