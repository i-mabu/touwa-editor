// 🧩 保存制限まわりの規則と上限の正本。
// 💡 上限は保存まわりの規則と設定・秘密情報・保管ファイルの上限、
// 💡 権限カタログと操作頻度の正本と同じ値を参照して、拡張APIへ
// 💡 返す情報と実際の制限がずれないようにする。参照のみで保存
// 💡 条件や上限は変更できず、キー・値・保管場所・他の拡張の状態は
// 💡 返さない。保存の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  STORAGE_CATEGORY_VALUES,
  STORAGE_LIMITS,
  STORAGE_RULES,
} from "./storage-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 保存制限まわりの上限値。Main 側も同じ値を参照する。 */
export const STORAGE_LIMIT_LIMITS = {
  ruleCount: STORAGE_RULES.length,
  categoryCount: STORAGE_CATEGORY_VALUES.length,
  configurationRuleCount: STORAGE_RULES.filter(
    (rule) => rule.category === "configuration",
  ).length,
  secretsRuleCount: STORAGE_RULES.filter(
    (rule) => rule.category === "secrets",
  ).length,
  fileRuleCount: STORAGE_RULES.filter(
    (rule) => rule.category === "file",
  ).length,
  accessRuleCount: STORAGE_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  keyChars: STORAGE_LIMITS.keyChars,
  configurationEntries: STORAGE_LIMITS.configurationEntries,
  configurationValueChars: STORAGE_LIMITS.configurationValueChars,
  configurationDepth: STORAGE_LIMITS.configurationDepth,
  configurationKeysPerLevel: STORAGE_LIMITS.configurationKeysPerLevel,
  secretEntries: STORAGE_LIMITS.secretEntries,
  secretValueChars: STORAGE_LIMITS.secretValueChars,
  storageFileChars: STORAGE_LIMITS.storageFileChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 保存制限まわりの分類。 */
export type StorageLimitCategoryId =
  | "configuration" | "secrets" | "file" | "integrity"
  | "request" | "access";

/** 💡 保存制限まわりの分類の一覧と説明。 */
export const STORAGE_LIMIT_CATEGORY_VALUES: readonly {
  id: StorageLimitCategoryId; description: string;
}[] = [
  { id: "configuration", description: "設定の件数・値・キーの上限の扱い" },
  { id: "secrets", description: "秘密情報の件数・値・暗号化の扱い" },
  { id: "file", description: "保管ファイルの分離・権限・書き込みの扱い" },
  { id: "integrity", description: "壊れた保管と利用できない環境の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 保存制限まわりの上限1件。単位は count / chars / ms。 */
export interface StorageLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 保存制限まわりの規則1件の公開情報。 */
export interface StorageLimitRuleInfo {
  id: string; title: string; description: string;
  category: StorageLimitCategoryId; pattern: string | null;
  examples: string[]; limits: StorageLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 保存制限まわりの規則が持つ項目。 */
export const STORAGE_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（configuration / secrets / file / integrity / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function slLimit(name: string, value: number,
  unit: StorageLimitLimitInfo["unit"],
  description: string): StorageLimitLimitInfo {
  return { name, value, unit, description };
}
const L = STORAGE_LIMIT_LIMITS;

/** 💡 保存制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const STORAGE_LIMIT_RULES:
  readonly StorageLimitRuleInfo[] = [
  { id: "configuration.entries", title: "設定の件数上限",
    description: "設定は拡張ごとに上限件数まで保存できる。上限に達した状態で新しいキーを追加しようとすると拒否し、既存キーの更新と削除はできる。キーや値そのものはこの情報では返さない",
    category: "configuration", pattern: "getConfiguration", examples: [],
    limits: [slLimit("configurationEntries", L.configurationEntries, "count", "拡張ごとに保存できる設定"),
      slLimit("configurationRuleCount", L.configurationRuleCount, "count", "設定まわりの規則の件数")],
    fields: [{ name: "configurationCount", required: true, description: "この拡張の現在の設定件数（保管が無い環境では null）" }] },
  { id: "configuration.valueSizeAndShape", title: "設定値の大きさと形",
    description: "設定値は単純な JSON 値だけを受け付け、JSON 化した文字数が上限を超える値は拒否する。入れ子は上限の深さまで、配列とオブジェクトの要素は階層ごとに上限件数までで、__proto__ などの予約キーを含む値は拒否する",
    category: "configuration", pattern: "update(key, value)", examples: [],
    limits: [slLimit("configurationValueChars", L.configurationValueChars, "chars", "設定値1件の JSON 文字数"),
      slLimit("configurationDepth", L.configurationDepth, "count", "設定値の入れ子の深さ"),
      slLimit("configurationKeysPerLevel", L.configurationKeysPerLevel, "count", "階層ごとの要素")],
    fields: [] },
  { id: "configuration.keys", title: "設定キーの形式",
    description: "キーは英数字で始まる上限文字以内の英数字・.・_・- だけを受け付け、空の節や予約キーの節を含むキーは拒否する。section を付けるとキーは section.key になる",
    category: "configuration", pattern: "section.key", examples: ["editor.fontSize"],
    limits: [slLimit("keyChars", L.keyChars, "chars", "キーの文字数")],
    fields: [] },
  { id: "secrets.entries", title: "秘密情報の件数上限",
    description: "秘密情報は拡張ごとに上限件数まで保存できる。上限に達した状態で新しいキーを追加しようとすると拒否し、既存キーの更新と削除はできる。キーや値そのものはこの情報では返さない",
    category: "secrets", pattern: "secrets.store", examples: [],
    limits: [slLimit("secretEntries", L.secretEntries, "count", "拡張ごとに保存できる秘密情報"),
      slLimit("secretsRuleCount", L.secretsRuleCount, "count", "秘密情報まわりの規則の件数")],
    fields: [{ name: "secretCount", required: true, description: "この拡張の現在の秘密情報件数（保管が無い環境では null）" }] },
  { id: "secrets.valueSizeAndKey", title: "秘密情報の大きさとキー",
    description: "秘密情報の値は上限文字まで、キーは設定と同じ形式（英数字で始まる上限文字以内の英数字・.・_・-）だけを受け付ける",
    category: "secrets", pattern: "secrets.store(key, value)", examples: [],
    limits: [slLimit("secretValueChars", L.secretValueChars, "chars", "秘密情報1件の文字数"),
      slLimit("keyChars", L.keyChars, "chars", "キーの文字数")],
    fields: [] },
  { id: "secrets.encryptionAndDeletion", title: "暗号化できた場合だけ保存と削除",
    description: "秘密情報は OS の安全な保管で暗号化できた場合だけ保存し、暗号化した形で保管する。平文のままファイルへ残すことはない。削除は暗号化の可否にかかわらず行え、削除できたかどうかを返す",
    category: "secrets", pattern: "safeStorage / secrets.delete", examples: [],
    limits: [],
    fields: [{ name: "cipherAvailable", required: true, description: "この環境で暗号化を利用できるか（保管が無い環境では null）" }] },
  { id: "file.perExtensionAndPermissions", title: "拡張ごとの保管ファイルと権限",
    description: "設定と秘密情報はスコープと拡張IDごとに別ファイルへ分離する。ファイル名は同一性キーのハッシュで、拡張IDからパスを組み立てない。保管フォルダーは所有者だけが読み書き・実行でき、保管ファイルは所有者だけが読み書きできる権限で作る。場所は返さない",
    category: "file", pattern: "scope + extensionId", examples: [],
    limits: [slLimit("fileRuleCount", L.fileRuleCount, "count", "保管ファイルまわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "file.atomicWrite", title: "直列化と原子的な置き換え",
    description: "同じ拡張への読み書きは直列化して同時更新で取りこぼさず、書き込みは一時ファイルへ書いてから置き換える。失敗した一時ファイルは片付ける",
    category: "file", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "file.size", title: "保管ファイルの大きさ",
    description: "上限を超える保管ファイルは読み込まず、失敗として知らせる。空として扱って上書きすることはない",
    category: "file", pattern: null, examples: [],
    limits: [slLimit("storageFileChars", L.storageFileChars, "chars", "保管ファイルの文字数")],
    fields: [] },
  { id: "integrity.corrupt", title: "壊れた保管の扱い",
    description: "壊れた保管ファイルは空として上書きせず失敗として知らせる。検証を通らない保存済み項目は読み飛ばし、件数にも含めない",
    category: "integrity", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "integrity.unavailable", title: "利用できない環境の扱い",
    description: "保管が注入されていない環境では設定・秘密情報を使えず、暗号化できない環境では秘密情報の保存・読み取りを拒否する（fail-closed）。この情報では利用可否と件数だけを返す",
    category: "integrity", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "storageAvailable", required: true, description: "保管を利用できる環境か" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" }] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [slLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      slLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "storageLimitInfo.getAll(options?)",
    examples: [],
    limits: [slLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      slLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.isolation", title: "値の分離",
    description: "設定と秘密情報の値は他の拡張・レンダラー・ログ・画面へ渡さない。この情報が返すのは規則と件数だけで、キーや値そのもの・保管場所は返さない",
    category: "access", pattern: null, examples: [],
    limits: [slLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離",
    description: "設定の読み書きには configuration、秘密情報には secrets の宣言が必要で、この参照は workbench.storageLimitInfo とは分離した権限ゲートにし、保存の情報の参照（workbench.storageInfo）や応答制限の情報の参照（workbench.responseLimitInfo）とも分離する",
    category: "access", pattern: "configuration / secrets", examples: [],
    limits: [slLimit("ruleCount", L.ruleCount, "count", "保存まわりの規則の件数"),
      slLimit("categoryCount", L.categoryCount, "count", "保存まわりの分類の件数"),
      slLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseStorageInfo", required: true, description: "この拡張が workbench.storageInfo を宣言しているか" },
      { name: "canUseStorageLimitInfo", required: true, description: "この拡張が workbench.storageLimitInfo を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.readOnly", title: "参照のみで保存条件は変更できない",
    description: "この情報は参照のみで、保存条件・上限・権限の変更はできない。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [], fields: [] },
];

/** 💡 IDから保存制限まわりの規則を取り出す。未知のIDは null。 */
export function storageLimitRuleForId(
  id: string,
): StorageLimitRuleInfo | null {
  return STORAGE_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
