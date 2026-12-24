// 🔐 拡張の設定・シークレット制限まわりの規則と上限の正本。
// 💡 上限値は保存系の正本と同じ値を参照し、Main 側の設定・
// 💡 シークレット操作も同じ値を参照する。参照のみで制限は変更できず、
// 💡 設定値・シークレット値・キー・他の拡張の状態は返さない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { STORAGE_LIMITS } from "./storage-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 設定・シークレット制限まわりの上限値。Main 側も同じ値を参照する。 */
export const CONFIGURATION_SECRETS_LIMITS = {
  keyChars: STORAGE_LIMITS.keyChars,
  configurationEntries: STORAGE_LIMITS.configurationEntries,
  configurationValueChars: STORAGE_LIMITS.configurationValueChars,
  configurationDepth: STORAGE_LIMITS.configurationDepth,
  configurationKeysPerLevel: STORAGE_LIMITS.configurationKeysPerLevel,
  secretEntries: STORAGE_LIMITS.secretEntries,
  secretValueChars: STORAGE_LIMITS.secretValueChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 設定・シークレット制限まわりの分類。 */
export type ConfigurationSecretsCategoryId =
  | "configuration"
  | "secrets"
  | "value"
  | "key"
  | "lifecycle"
  | "access";

/** 💡 設定・シークレット制限まわりの分類の一覧と説明。 */
export const CONFIGURATION_SECRETS_CATEGORY_VALUES: readonly {
  id: ConfigurationSecretsCategoryId;
  description: string;
}[] = [
  { id: "configuration", description: "設定の取得・更新・削除と節の扱い" },
  { id: "secrets", description: "シークレットの取得・保存・削除と暗号化の扱い" },
  { id: "value", description: "設定値・シークレット値の形と大きさの扱い" },
  { id: "key", description: "キーと節の形式・件数の扱い" },
  { id: "lifecycle", description: "永続化と無効化・終了時の扱い" },
  { id: "access", description: "権限の分離と所有・利用可否の扱い" },
];

/** 💡 設定・シークレット制限まわりの上限1件。単位は count / chars / ms。 */
export interface ConfigurationSecretsLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 設定・シークレット制限まわりの規則1件の公開情報。 */
export interface ConfigurationSecretsRuleInfo {
  id: string;
  title: string;
  description: string;
  category: ConfigurationSecretsCategoryId;
  pattern: string | null;
  examples: string[];
  limits: ConfigurationSecretsLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 設定・シークレット制限まわりの規則が持つ項目。 */
export const CONFIGURATION_SECRETS_RULE_FIELDS: readonly RegistrationFieldInfo[] =
  [
    { name: "id", required: true, description: "規則のID" },
    { name: "title", required: true, description: "規則の表示名" },
    { name: "description", required: true, description: "規則の説明" },
    {
      name: "category",
      required: true,
      description:
        "分類（configuration / secrets / value / key / lifecycle / access）",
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
  unit: ConfigurationSecretsLimitInfo["unit"],
  description: string,
): ConfigurationSecretsLimitInfo {
  return { name, value, unit, description };
}

/** 💡 設定・シークレット制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const CONFIGURATION_SECRETS_RULES: readonly ConfigurationSecretsRuleInfo[] =
  [
    {
      id: "configuration.section",
      title: "節とキーの結合",
      description:
        "getConfiguration(section) の節は各キーへ section.key として結合し、節を省略・空にした場合はキーだけを使う。結合後のキー全体が形式と長さの検証対象になる",
      category: "configuration",
      pattern: "workspace.getConfiguration(section)",
      examples: ["editor.fontSize"],
      limits: [
        limit(
          "keyChars",
          CONFIGURATION_SECRETS_LIMITS.keyChars,
          "chars",
          "結合後のキーの長さ",
        ),
      ],
      fields: [],
    },
    {
      id: "configuration.get",
      title: "設定の取得と既定値",
      description:
        "get(key, defaultValue) は保存済みの値を返し、未設定の場合は指定した既定値を返す。null を保存した場合は未設定とは区別して null を返す",
      category: "configuration",
      pattern: "get(key, defaultValue)",
      examples: [],
      limits: [],
      fields: [
        {
          name: "configurationCount",
          required: true,
          description: "この拡張の設定件数（保管が無い環境では null）",
        },
      ],
    },
    {
      id: "configuration.hasKeys",
      title: "有無とキー一覧",
      description:
        "has(key) は保存の有無だけを返し、keys() は節に一致するキー（節そのものと節.配下）を並び替えて返す。値そのものはどちらも返さない",
      category: "configuration",
      pattern: "has(key) / keys()",
      examples: [],
      limits: [
        limit(
          "configurationEntries",
          CONFIGURATION_SECRETS_LIMITS.configurationEntries,
          "count",
          "キー一覧の最大件数（拡張ごと）",
        ),
      ],
      fields: [],
    },
    {
      id: "configuration.update",
      title: "設定の更新と削除",
      description:
        "update(key, value) で保存し、value に undefined を渡すか delete(key) で削除する。null は削除ではなく値として保存する。更新は直列化して永続化する",
      category: "configuration",
      pattern: "update(key, value) / delete(key)",
      examples: [],
      limits: [
        limit(
          "operationsPerWindow",
          CONFIGURATION_SECRETS_LIMITS.operationsPerWindow,
          "count",
          "時間枠あたりのワークベンチ操作",
        ),
        limit(
          "operationWindowMs",
          CONFIGURATION_SECRETS_LIMITS.operationWindowMs,
          "ms",
          "ワークベンチ操作上限の時間枠",
        ),
      ],
      fields: [],
    },
    {
      id: "secrets.get",
      title: "シークレットの取得",
      description:
        "secrets.get(key) は要求した拡張だけへ復号した値を返し、未保存の場合は null を返す。値はログ・画面・他の拡張へ出さない",
      category: "secrets",
      pattern: "secrets.get(key)",
      examples: [],
      limits: [],
      fields: [
        {
          name: "secretCount",
          required: true,
          description: "この拡張のシークレット件数（保管が無い環境では null）",
        },
      ],
    },
    {
      id: "secrets.store",
      title: "シークレットの保存",
      description:
        "secrets.store(key, value) は文字列の値だけを受け付け、暗号化してから保存する。文字列でない値はホスト側と Main 側の両方で拒否する",
      category: "secrets",
      pattern: "secrets.store(key, value)",
      examples: [],
      limits: [
        limit(
          "secretValueChars",
          CONFIGURATION_SECRETS_LIMITS.secretValueChars,
          "chars",
          "シークレット値1件の長さ",
        ),
      ],
      fields: [],
    },
    {
      id: "secrets.delete",
      title: "シークレットの削除",
      description:
        "secrets.delete(key) は暗号化の可否にかかわらず削除でき、存在して削除できたかどうかを返す。未保存のキーの削除は false になる",
      category: "secrets",
      pattern: "secrets.delete(key)",
      examples: [],
      limits: [],
      fields: [],
    },
    {
      id: "secrets.encryption",
      title: "暗号化できない環境では拒否",
      description:
        "シークレットは OS の安全な保管で暗号化できた場合だけ保存・読み取りし、暗号化できない環境では平文で残さず拒否する（fail-closed）。削除だけは行える",
      category: "secrets",
      pattern: "safeStorage",
      examples: [],
      limits: [],
      fields: [
        {
          name: "cipherAvailable",
          required: true,
          description: "この環境で暗号化を利用できるか（保管が無い環境では null）",
        },
      ],
    },
    {
      id: "value.configurationShape",
      title: "設定値の形",
      description:
        "設定値は単純な JSON 値（null・真偽値・文字列・有限の数値・配列・素のオブジェクト）だけを受け付け、検証済みの複製を保存する。__proto__ などの予約キーを含む値は拒否する",
      category: "value",
      pattern: "JSON",
      examples: [],
      limits: [
        limit(
          "configurationDepth",
          CONFIGURATION_SECRETS_LIMITS.configurationDepth,
          "count",
          "設定値の入れ子の深さ",
        ),
        limit(
          "configurationKeysPerLevel",
          CONFIGURATION_SECRETS_LIMITS.configurationKeysPerLevel,
          "count",
          "階層ごとの要素",
        ),
      ],
      fields: [],
    },
    {
      id: "value.configurationSize",
      title: "設定値の大きさ",
      description:
        "設定値は JSON 化した全体の文字数が上限を超える指定を拒否する。関数・循環参照など JSON 化できない値も拒否する",
      category: "value",
      pattern: "value",
      examples: [],
      limits: [
        limit(
          "configurationValueChars",
          CONFIGURATION_SECRETS_LIMITS.configurationValueChars,
          "chars",
          "JSON 化した設定値1件の長さ",
        ),
      ],
      fields: [],
    },
    {
      id: "value.secretSize",
      title: "シークレット値の大きさ",
      description:
        "シークレット値は文字列の長さが上限を超える指定を拒否する。空文字列も値として保存できる",
      category: "value",
      pattern: "value",
      examples: [],
      limits: [
        limit(
          "secretValueChars",
          CONFIGURATION_SECRETS_LIMITS.secretValueChars,
          "chars",
          "シークレット値1件の長さ",
        ),
      ],
      fields: [],
    },
    {
      id: "key.format",
      title: "キーの形式",
      description:
        "設定とシークレットのキーは英数字で始まる上限文字以内の英数字・.・_・- だけを受け付け、空の節や __proto__ などの予約キーの節を含むキーは拒否する",
      category: "key",
      pattern: "section.key",
      examples: ["api.token"],
      limits: [
        limit(
          "keyChars",
          CONFIGURATION_SECRETS_LIMITS.keyChars,
          "chars",
          "キーの長さ",
        ),
      ],
      fields: [],
    },
    {
      id: "key.entries",
      title: "件数の上限",
      description:
        "設定とシークレットは拡張ごとにそれぞれ上限件数まで保存できる。上限に達した状態で新しいキーを追加しようとすると拒否し、既存キーの更新と削除はできる",
      category: "key",
      pattern: null,
      examples: [],
      limits: [
        limit(
          "configurationEntries",
          CONFIGURATION_SECRETS_LIMITS.configurationEntries,
          "count",
          "保存できる設定（拡張ごと）",
        ),
        limit(
          "secretEntries",
          CONFIGURATION_SECRETS_LIMITS.secretEntries,
          "count",
          "保存できるシークレット（拡張ごと）",
        ),
      ],
      fields: [],
    },
    {
      id: "lifecycle.persistence",
      title: "永続化と片付け",
      description:
        "設定とシークレットは拡張ごとに永続化し、無効化・ホスト終了でも消さない。再度有効化した同じ拡張だけが読み書きできる",
      category: "lifecycle",
      pattern: null,
      examples: [],
      limits: [],
      fields: [
        {
          name: "scope",
          required: true,
          description: "この拡張のスコープ（user / workspace）",
        },
      ],
    },
    {
      id: "access.capabilityGate",
      title: "権限ごとの分離と検証",
      description:
        "設定の読み書きには configuration、シークレットには secrets の宣言が必要で、この情報の参照は workbench.configurationSecretsInfo とは分離した権限ゲートにする。形式・件数・所有の検証はすべて Main 側でも行う",
      category: "access",
      pattern: "configuration / secrets",
      examples: [],
      limits: [],
      fields: [
        {
          name: "canUseConfiguration",
          required: true,
          description: "この拡張が configuration を宣言しているか",
        },
        {
          name: "canUseSecrets",
          required: true,
          description: "この拡張が secrets を宣言しているか",
        },
        {
          name: "capabilityCount",
          required: true,
          description: "この拡張が宣言した権限の件数",
        },
      ],
    },
    {
      id: "access.isolation",
      title: "所有の分離と利用可否",
      description:
        "設定とシークレットはスコープと拡張IDごとに分離し、他の拡張のキーや値を読み書きする経路は無い。保管が注入されていない環境では使えず、この情報では利用可否と件数だけを返す",
      category: "access",
      pattern: null,
      examples: [],
      limits: [],
      fields: [
        {
          name: "storageAvailable",
          required: true,
          description: "保管を利用できる環境か",
        },
        { name: "ready", required: true, description: "activate が完了して実行可能か" },
        {
          name: "hasWorkspace",
          required: true,
          description: "この拡張にワークスペースが割り当てられているか",
        },
      ],
    },
  ];

/** 💡 IDから設定・シークレット制限まわりの規則を取り出す。未知のIDは null。 */
export function configurationSecretsRuleForId(
  id: string,
): ConfigurationSecretsRuleInfo | null {
  return (
    CONFIGURATION_SECRETS_RULES.find((rule) => rule.id === id) ?? null
  );
}
