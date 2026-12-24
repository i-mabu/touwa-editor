// 🧩 拡張の保存制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側の保管も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで保存条件や上限は変更できず、値そのものは返さない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 保存制限まわりの上限値。Main 側の保管も同じ値を参照する。 */
export const STORAGE_LIMITS = {
  keyChars: 128,
  configurationEntries: 256,
  configurationValueChars: 16_384,
  configurationDepth: 8,
  configurationKeysPerLevel: 256,
  secretEntries: 64,
  secretValueChars: 8_192,
  storageFileChars: 1_048_576,
} as const;

/** 💡 保存制限まわりの分類。 */
export type StorageCategoryId =
  | "configuration"
  | "secrets"
  | "file"
  | "access";

/** 💡 保存制限まわりの分類の一覧と説明。 */
export const STORAGE_CATEGORY_VALUES: readonly {
  id: StorageCategoryId;
  description: string;
}[] = [
  { id: "configuration", description: "拡張ごとの設定の件数・値・キーの上限" },
  { id: "secrets", description: "秘密情報の件数・値・暗号化の扱い" },
  { id: "file", description: "保管ファイルの分離・権限・書き込みの扱い" },
  { id: "access", description: "分離・権限・壊れた保管と利用不可の扱い" },
];

/** 💡 保存制限まわりの上限1件。単位は count / chars のいずれか。 */
export interface StorageLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars";
  description: string;
}

/** 💡 保存制限まわりの規則1件の公開情報。 */
export interface StorageRuleInfo {
  id: string;
  title: string;
  description: string;
  category: StorageCategoryId;
  pattern: string | null;
  examples: string[];
  limits: StorageLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 保存制限まわりの規則が持つ項目。 */
export const STORAGE_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（configuration / secrets / file / access）",
  },
  {
    name: "pattern",
    required: true,
    description: "対象の書き方（決まっていない規則は null）",
  },
  { name: "examples", required: true, description: "書き方や状態の例" },
  {
    name: "limits",
    required: true,
    description: "上限の一覧（名前・値・単位・説明）",
  },
  {
    name: "fields",
    required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）",
  },
];

function limit(
  name: string,
  value: number,
  unit: StorageLimitInfo["unit"],
  description: string,
): StorageLimitInfo {
  return { name, value, unit, description };
}

/** 💡 保存制限まわりの規則の一覧。保管側と同じ上限を参照する。 */
export const STORAGE_RULES: readonly StorageRuleInfo[] = [
  {
    id: "configuration.entries",
    title: "設定の件数上限",
    description:
      "設定は拡張ごとに上限件数まで保存できる。上限に達した状態で新しいキーを追加しようとすると拒否し、既存キーの更新と削除はできる",
    category: "configuration",
    pattern: "getConfiguration",
    examples: [],
    limits: [
      limit("configurationEntries", STORAGE_LIMITS.configurationEntries, "count", "拡張ごとに保存できる設定"),
    ],
    fields: [
      { name: "configurationCount", required: true, description: "この拡張の現在の設定件数（保管が無い環境では null）" },
    ],
  },
  {
    id: "configuration.valueSize",
    title: "設定値の大きさ",
    description:
      "設定値は単純な JSON 値だけを受け付け、JSON 化した文字数が上限を超える値は拒否する",
    category: "configuration",
    pattern: "update(key, value)",
    examples: [],
    limits: [
      limit("configurationValueChars", STORAGE_LIMITS.configurationValueChars, "chars", "設定値1件の JSON 文字数"),
    ],
    fields: [],
  },
  {
    id: "configuration.valueShape",
    title: "設定値の形",
    description:
      "設定値の入れ子は上限の深さまで、配列とオブジェクトの要素は階層ごとに上限件数まで。__proto__ などの予約キーを含む値は拒否する",
    category: "configuration",
    pattern: "JSON",
    examples: [],
    limits: [
      limit("configurationDepth", STORAGE_LIMITS.configurationDepth, "count", "設定値の入れ子の深さ"),
      limit("configurationKeysPerLevel", STORAGE_LIMITS.configurationKeysPerLevel, "count", "階層ごとの要素"),
    ],
    fields: [],
  },
  {
    id: "configuration.keys",
    title: "設定キーの形式",
    description:
      "キーは英数字で始まる上限文字以内の英数字・.・_・- だけを受け付け、空の節や予約キーの節を含むキーは拒否する。section を付けるとキーは section.key になる",
    category: "configuration",
    pattern: "section.key",
    examples: ["editor.fontSize"],
    limits: [
      limit("keyChars", STORAGE_LIMITS.keyChars, "chars", "キーの文字数"),
    ],
    fields: [],
  },
  {
    id: "secrets.entries",
    title: "秘密情報の件数上限",
    description:
      "秘密情報は拡張ごとに上限件数まで保存できる。上限に達した状態で新しいキーを追加しようとすると拒否し、既存キーの更新と削除はできる",
    category: "secrets",
    pattern: "secrets.store",
    examples: [],
    limits: [
      limit("secretEntries", STORAGE_LIMITS.secretEntries, "count", "拡張ごとに保存できる秘密情報"),
    ],
    fields: [
      { name: "secretCount", required: true, description: "この拡張の現在の秘密情報件数（保管が無い環境では null）" },
    ],
  },
  {
    id: "secrets.valueSize",
    title: "秘密情報の大きさとキー",
    description:
      "秘密情報の値は上限文字まで、キーは設定と同じ形式（英数字で始まる上限文字以内の英数字・.・_・-）だけを受け付ける",
    category: "secrets",
    pattern: "secrets.store(key, value)",
    examples: [],
    limits: [
      limit("secretValueChars", STORAGE_LIMITS.secretValueChars, "chars", "秘密情報1件の文字数"),
      limit("keyChars", STORAGE_LIMITS.keyChars, "chars", "キーの文字数"),
    ],
    fields: [],
  },
  {
    id: "secrets.encryption",
    title: "暗号化できた場合だけ保存",
    description:
      "秘密情報は OS の安全な保管で暗号化できた場合だけ保存し、暗号化した形で保管する。平文のままファイルへ残すことはない",
    category: "secrets",
    pattern: "safeStorage",
    examples: [],
    limits: [],
    fields: [
      { name: "cipherAvailable", required: true, description: "この環境で暗号化を利用できるか（保管が無い環境では null）" },
    ],
  },
  {
    id: "secrets.deletion",
    title: "秘密情報の削除",
    description:
      "秘密情報の削除は暗号化の可否にかかわらず行え、削除できたかどうかを返す。値そのものはこのAPIでは返さない",
    category: "secrets",
    pattern: "secrets.delete",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "file.perExtension",
    title: "拡張ごとの保管ファイル",
    description:
      "設定と秘密情報はスコープと拡張IDごとに別ファイルへ分離する。ファイル名は同一性キーのハッシュで、拡張IDからパスを組み立てない。場所は返さない",
    category: "file",
    pattern: "scope + extensionId",
    examples: [],
    limits: [],
    fields: [
      { name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
    ],
  },
  {
    id: "file.permissions",
    title: "保管ファイルの権限",
    description:
      "保管フォルダーは所有者だけが読み書き・実行でき、保管ファイルは所有者だけが読み書きできる権限で作る",
    category: "file",
    pattern: "0700 / 0600",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "file.atomicWrite",
    title: "直列化と原子的な置き換え",
    description:
      "同じ拡張への読み書きは直列化して同時更新で取りこぼさず、書き込みは一時ファイルへ書いてから置き換える。失敗した一時ファイルは片付ける",
    category: "file",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "file.size",
    title: "保管ファイルの大きさ",
    description:
      "上限を超える保管ファイルは読み込まず、失敗として知らせる。空として扱って上書きすることはない",
    category: "file",
    pattern: null,
    examples: [],
    limits: [
      limit("storageFileChars", STORAGE_LIMITS.storageFileChars, "chars", "保管ファイルの文字数"),
    ],
    fields: [],
  },
  {
    id: "access.isolation",
    title: "値の分離",
    description:
      "設定と秘密情報の値は他の拡張・レンダラー・ログ・画面へ渡さない。このAPIが返すのは規則と件数だけで、キーや値そのものは返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離",
    description:
      "設定の読み書きには configuration、秘密情報には secrets の宣言が必要で、この情報の参照は workbench.storageInfo とは分離した権限ゲートにする",
    category: "access",
    pattern: "configuration / secrets",
    examples: [],
    limits: [],
    fields: [
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
  {
    id: "access.corrupt",
    title: "壊れた保管の扱い",
    description:
      "壊れた保管ファイルは空として上書きせず失敗として知らせる。検証を通らない保存済み項目は読み飛ばし、件数にも含めない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.unavailable",
    title: "利用できない環境の扱い",
    description:
      "保管が注入されていない環境では設定・秘密情報を使えず、暗号化できない環境では秘密情報の保存・読み取りを拒否する（fail-closed）。このAPIでは利用可否と件数だけを返す",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "storageAvailable", required: true, description: "保管を利用できる環境か" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
    ],
  },
];

/** 💡 IDから保存制限まわりの規則を取り出す。未知のIDは null。 */
export function storageRuleForId(id: string): StorageRuleInfo | null {
  return STORAGE_RULES.find((rule) => rule.id === id) ?? null;
}
