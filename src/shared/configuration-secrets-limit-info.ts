// 🔐 設定・シークレット制限まわりの規則と上限の正本。
// 💡 上限は設定・シークレットまわりの規則と上限、保存系、
// 💡 権限カタログと操作頻度の正本と同じ値を参照して、拡張APIへ
// 💡 返す情報と実際の制限がずれないようにする。参照のみで上限は
// 💡 変更できず、設定値・シークレット値・キー・他の拡張の状態は
// 💡 返さない。設定・シークレットの情報とは分離した権限ゲートにする。

import {
  CONFIGURATION_SECRETS_CATEGORY_VALUES,
  CONFIGURATION_SECRETS_LIMITS,
  CONFIGURATION_SECRETS_RULES,
} from "./configuration-secrets-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 設定・シークレット制限まわりの上限値。Main 側も同じ値を参照する。 */
export const CONFIGURATION_SECRETS_LIMIT_LIMITS = {
  ruleCount: CONFIGURATION_SECRETS_RULES.length,
  categoryCount: CONFIGURATION_SECRETS_CATEGORY_VALUES.length,
  configurationRuleCount: CONFIGURATION_SECRETS_RULES.filter(
    (rule) => rule.category === "configuration",
  ).length,
  secretsRuleCount: CONFIGURATION_SECRETS_RULES.filter(
    (rule) => rule.category === "secrets",
  ).length,
  valueRuleCount: CONFIGURATION_SECRETS_RULES.filter(
    (rule) => rule.category === "value",
  ).length,
  keyRuleCount: CONFIGURATION_SECRETS_RULES.filter(
    (rule) => rule.category === "key",
  ).length,
  lifecycleRuleCount: CONFIGURATION_SECRETS_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: CONFIGURATION_SECRETS_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  keyChars: CONFIGURATION_SECRETS_LIMITS.keyChars,
  configurationEntries: CONFIGURATION_SECRETS_LIMITS.configurationEntries,
  configurationValueChars:
    CONFIGURATION_SECRETS_LIMITS.configurationValueChars,
  configurationDepth: CONFIGURATION_SECRETS_LIMITS.configurationDepth,
  configurationKeysPerLevel:
    CONFIGURATION_SECRETS_LIMITS.configurationKeysPerLevel,
  secretEntries: CONFIGURATION_SECRETS_LIMITS.secretEntries,
  secretValueChars: CONFIGURATION_SECRETS_LIMITS.secretValueChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 設定・シークレット制限まわりの分類。 */
export type ConfigurationSecretsLimitCategoryId =
  | "configuration" | "secrets" | "value"
  | "key" | "lifecycle" | "access";

/** 💡 設定・シークレット制限まわりの分類の一覧と説明。 */
export const CONFIGURATION_SECRETS_LIMIT_CATEGORY_VALUES: readonly {
  id: ConfigurationSecretsLimitCategoryId; description: string;
}[] = [
  { id: "configuration", description: "設定の件数・節・更新の上限の扱い" },
  { id: "secrets", description: "シークレットの件数・暗号化・削除の上限の扱い" },
  { id: "value", description: "設定値・シークレット値の形と大きさの上限の扱い" },
  { id: "key", description: "キーと節の形式・予約キーの上限の扱い" },
  { id: "lifecycle", description: "永続化と無効化・終了時の上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 設定・シークレット制限まわりの上限1件。単位は count / chars / ms。 */
export interface ConfigurationSecretsLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 設定・シークレット制限まわりの規則1件の公開情報。 */
export interface ConfigurationSecretsLimitRuleInfo {
  id: string; title: string; description: string;
  category: ConfigurationSecretsLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ConfigurationSecretsLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 設定・シークレット制限まわりの規則が持つ項目。 */
export const CONFIGURATION_SECRETS_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（configuration / secrets / value / key / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function csLimit(name: string, value: number,
  unit: ConfigurationSecretsLimitLimitInfo["unit"],
  description: string): ConfigurationSecretsLimitLimitInfo {
  return { name, value, unit, description };
}
const L = CONFIGURATION_SECRETS_LIMIT_LIMITS;

/** 💡 設定・シークレット制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const CONFIGURATION_SECRETS_LIMIT_RULES:
  readonly ConfigurationSecretsLimitRuleInfo[] = [
  { id: "configuration.entries", title: "設定の件数上限",
    description: "設定は拡張ごとに上限件数まで保存でき、上限に達した状態で新しいキーを追加しようとすると拒否する。既存キーの更新と削除はできる。この情報ではキー・設定値は返さない",
    category: "configuration", pattern: "workspace.getConfiguration(section)",
    examples: [],
    limits: [csLimit("configurationEntries", L.configurationEntries, "count", "保存できる設定の上限（拡張ごと）"),
      csLimit("configurationRuleCount", L.configurationRuleCount, "count", "設定まわりの規則の件数")],
    fields: [{ name: "configurationCount", required: true, description: "この拡張の設定件数（保管が無い環境では null）" }] },
  { id: "configuration.section", title: "節とキーの結合の上限",
    description: "getConfiguration(section) の節は各キーへ section.key として結合し、節を省略・空にした場合はキーだけを使う。結合後のキー全体が形式と長さの検証対象になる",
    category: "configuration", pattern: "section.key",
    examples: ["editor.fontSize"],
    limits: [csLimit("keyChars", L.keyChars, "chars", "結合後のキーの長さ")],
    fields: [] },
  { id: "configuration.get", title: "設定の取得と既定値",
    description: "get(key, defaultValue) は保存済みの値を返し、未設定の場合は指定した既定値を返す。null を保存した場合は未設定とは区別して null を返す。has(key) は保存の有無だけを返し、値そのものは返さない",
    category: "configuration", pattern: "get(key, defaultValue) / has(key)",
    examples: [], limits: [], fields: [] },
  { id: "configuration.update", title: "設定の更新・削除と頻度上限",
    description: "update(key, value) で保存し、value に undefined を渡すか delete(key) で削除する。null は削除ではなく値として保存する。更新は直列化して永続化し、操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "configuration", pattern: "update(key, value) / delete(key)",
    examples: [],
    limits: [csLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      csLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "secrets.entries", title: "シークレットの件数上限",
    description: "シークレットは拡張ごとに上限件数まで保存でき、上限に達した状態で新しいキーを追加しようとすると拒否する。既存キーの更新と削除はできる。この情報ではキー・シークレット値は返さない",
    category: "secrets", pattern: "secrets.store(key, value)",
    examples: [],
    limits: [csLimit("secretEntries", L.secretEntries, "count", "保存できるシークレットの上限（拡張ごと）"),
      csLimit("secretsRuleCount", L.secretsRuleCount, "count", "シークレットまわりの規則の件数")],
    fields: [{ name: "secretCount", required: true, description: "この拡張のシークレット件数（保管が無い環境では null）" }] },
  { id: "secrets.encryption", title: "暗号化できない環境では拒否",
    description: "シークレットは OS の安全な保管（safeStorage）で暗号化できた場合だけ保存・読み取りし、暗号化できない環境では平文で残さず拒否する（fail-closed）。値は要求した拡張だけへ復号して返し、ログ・画面・他の拡張へ出さない",
    category: "secrets", pattern: "safeStorage",
    examples: [], limits: [],
    fields: [{ name: "cipherAvailable", required: true, description: "この環境で暗号化を利用できるか（保管が無い環境では null）" }] },
  { id: "secrets.store", title: "シークレットの保存と取得",
    description: "secrets.store(key, value) は文字列の値だけを受け付け、暗号化してから保存する。secrets.get(key) は要求した拡張だけへ復号した値を返し、未保存の場合は null を返す。値はログ・画面・他の拡張へ出さない",
    category: "secrets", pattern: "secrets.store(key, value) / secrets.get(key)",
    examples: [],
    limits: [csLimit("secretValueChars", L.secretValueChars, "chars", "シークレット値1件の長さ")],
    fields: [] },
  { id: "secrets.delete", title: "シークレットの削除",
    description: "secrets.delete(key) は暗号化の可否にかかわらず削除でき、存在して削除できたかどうかを返す。未保存のキーの削除は false になる",
    category: "secrets", pattern: "secrets.delete(key)",
    examples: [], limits: [], fields: [] },
  { id: "value.configurationSize", title: "設定値の大きさの上限",
    description: "設定値は JSON 化した全体の文字数が上限を超える指定を拒否する。関数・循環参照など JSON 化できない値も拒否する。この情報では設定値は返さない",
    category: "value", pattern: "value",
    examples: [],
    limits: [csLimit("configurationValueChars", L.configurationValueChars, "chars", "JSON 化した設定値1件の長さ"),
      csLimit("valueRuleCount", L.valueRuleCount, "count", "値まわりの規則の件数")],
    fields: [] },
  { id: "value.configurationShape", title: "設定値の形の上限",
    description: "設定値は単純な JSON 値（null・真偽値・文字列・有限の数値・配列・素のオブジェクト）だけを受け付け、入れ子の深さと階層ごとの要素数に上限がある。検証済みの複製を保存し、__proto__ などの予約キーを含む値は拒否する",
    category: "value", pattern: "JSON",
    examples: [],
    limits: [csLimit("configurationDepth", L.configurationDepth, "count", "設定値の入れ子の深さ"),
      csLimit("configurationKeysPerLevel", L.configurationKeysPerLevel, "count", "階層ごとの要素")],
    fields: [] },
  { id: "value.secretSize", title: "シークレット値の大きさの上限",
    description: "シークレット値は文字列だけを受け付け、長さが上限を超える指定は拒否する。文字列でない値はホスト側と Main 側の両方で拒否し、空文字列も値として保存できる。この情報ではシークレット値は返さない",
    category: "value", pattern: "value",
    examples: [],
    limits: [csLimit("secretValueChars", L.secretValueChars, "chars", "シークレット値1件の長さ")],
    fields: [] },
  { id: "key.format", title: "キーの形式の上限",
    description: "設定とシークレットのキーは英数字で始まる上限文字以内の英数字・.・_・- だけを受け付ける。この情報ではキーは返さない",
    category: "key", pattern: "section.key",
    examples: ["api.token"],
    limits: [csLimit("keyChars", L.keyChars, "chars", "キーの長さ"),
      csLimit("keyRuleCount", L.keyRuleCount, "count", "キーまわりの規則の件数")],
    fields: [] },
  { id: "key.reserved", title: "予約キーと空の節の拒否",
    description: "空の節や __proto__ などの予約キーの節を含むキーは拒否する。節に一致するキー一覧（keys()）は節そのものと節.配下を並び替えて返し、値そのものは返さない",
    category: "key", pattern: "has(key) / keys()",
    examples: [], limits: [], fields: [] },
  { id: "lifecycle.persistence", title: "永続化と無効化・終了時の扱い",
    description: "設定とシークレットはスコープと拡張IDごとに別ファイルへ分離して永続化し、無効化・ホスト終了でも消さない。再度有効化した同じ拡張だけが読み書きできる。保管が注入されていない環境では使えず、この情報では利用可否と件数だけを返し、保管場所は返さない",
    category: "lifecycle", pattern: null,
    examples: [],
    limits: [csLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "永続化まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
      { name: "storageAvailable", required: true, description: "保管を利用できる環境か" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "設定の読み書きには configuration、シークレットには secrets の宣言が必要で、この参照は workbench.configurationSecretsLimitInfo とは分離した権限ゲートにし、設定・シークレットの情報の参照（workbench.configurationSecretsInfo）やWebview制限の情報の参照（workbench.webviewLimitInfo）とも分離する。設定値・シークレット値・キー・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "configuration / secrets", examples: [],
    limits: [csLimit("ruleCount", L.ruleCount, "count", "設定・シークレットまわりの規則の件数"),
      csLimit("categoryCount", L.categoryCount, "count", "設定・シークレットまわりの分類の件数"),
      csLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      csLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      csLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      csLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      csLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      csLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseConfigurationSecretsInfo", required: true, description: "この拡張が workbench.configurationSecretsInfo を宣言しているか" },
      { name: "canUseConfigurationSecretsLimitInfo", required: true, description: "この拡張が workbench.configurationSecretsLimitInfo を宣言しているか" },
      { name: "canUseConfiguration", required: true, description: "この拡張が configuration を宣言しているか" },
      { name: "canUseSecrets", required: true, description: "この拡張が secrets を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "設定とシークレットはスコープと拡張IDごとに分離し、他の拡張のキーや値を読み書きする経路は無い。形式・件数・大きさ・暗号化の可否・所有の検証はすべて Main 側で行い、不正な指定は拒否する。この情報の参照自体は保存・読み取りを行わず、他の拡張の件数やキーは返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから設定・シークレット制限まわりの規則を取り出す。未知のIDは null。 */
export function configurationSecretsLimitRuleForId(
  id: string,
): ConfigurationSecretsLimitRuleInfo | null {
  return CONFIGURATION_SECRETS_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
