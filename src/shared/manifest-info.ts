// 🧩 拡張マニフェスト宣言の上限と形式の正本。
// 💡 Main 側のマニフェスト検証もここの値を参照し、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで宣言は変更しない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 マニフェスト宣言の上限値。Main 側の検証はすべてこの値を正本にする。 */
export const MANIFEST_LIMITS = {
  manifestBytes: 256_000,
  foldersPerLocation: 100,
  nameChars: 128,
  publisherChars: 64,
  displayNameChars: 128,
  descriptionChars: 1024,
  activationEvents: 32,
  commands: 64,
  versionRequirementChars: 128,
} as const;

/** 💡 マニフェスト宣言の分類。 */
export type ManifestCategoryId =
  | "identity"
  | "entry"
  | "contribution"
  | "capability"
  | "compatibility";

/** 💡 マニフェスト宣言の分類の一覧と説明。 */
export const MANIFEST_CATEGORY_VALUES: readonly {
  id: ManifestCategoryId;
  description: string;
}[] = [
  { id: "identity", description: "拡張の名前・版・表示名などの識別情報" },
  { id: "entry", description: "入口コードと起動契機" },
  { id: "contribution", description: "提供するコマンドの宣言" },
  { id: "capability", description: "使用する権限の宣言" },
  {
    id: "compatibility",
    description: "本体版と拡張API版への互換要件",
  },
];

/** 💡 マニフェスト宣言の上限1件。単位は chars / count / bytes のいずれか。 */
export interface ManifestLimitInfo {
  name: string;
  value: number;
  unit: "chars" | "count" | "bytes";
  description: string;
}

/** 💡 マニフェスト宣言1項目の公開情報。宣言状況は Main 側で付ける。 */
export interface ManifestDeclarationInfo {
  id: string;
  title: string;
  description: string;
  category: ManifestCategoryId;
  type: string;
  required: boolean;
  pattern: string | null;
  limits: ManifestLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 マニフェスト宣言の情報が持つ項目。 */
export const MANIFEST_DECLARATION_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "宣言項目のID（JSONのキー）" },
  { name: "title", required: true, description: "宣言項目の表示名" },
  { name: "description", required: true, description: "宣言項目の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（identity / entry / contribution / capability / compatibility）",
  },
  { name: "type", required: true, description: "宣言できる値の型" },
  {
    name: "required",
    required: true,
    description: "マニフェストとして必須か（実行に必要な任意項目は false）",
  },
  {
    name: "pattern",
    required: true,
    description: "値の形式の説明（形式が決まっていない項目は null）",
  },
  {
    name: "limits",
    required: true,
    description: "上限の一覧（名前・値・単位・説明）",
  },
  {
    name: "fields",
    required: true,
    description: "入れ子の項目の説明（入れ子が無い項目は空）",
  },
  {
    name: "declared",
    required: true,
    description:
      "この拡張で値が入っているか（既定値と区別できない項目は値の有無）",
  },
  {
    name: "currentCount",
    required: true,
    description: "この拡張の現在の件数（単一の値は入っていれば1）",
  },
];

function limit(
  name: string,
  value: number,
  unit: ManifestLimitInfo["unit"],
  description: string,
): ManifestLimitInfo {
  return { name, value, unit, description };
}

/** 💡 マニフェスト宣言項目の一覧。検証側の上限と同じ値を参照する。 */
export const MANIFEST_DECLARATIONS: readonly ManifestDeclarationInfo[] = [
  {
    id: "name",
    title: "名前",
    description: "拡張の名前。publisher と合わせて拡張IDになる",
    category: "identity",
    type: "string",
    required: true,
    pattern: "英数字で始まり、英数字・ハイフン・ドット・アンダースコアのみ",
    limits: [
      limit("maxChars", MANIFEST_LIMITS.nameChars, "chars", "名前の文字数"),
    ],
    fields: [],
  },
  {
    id: "version",
    title: "版",
    description: "拡張自身の版",
    category: "identity",
    type: "string",
    required: true,
    pattern: "x.y.z 形式（数値3つをドットで区切る）",
    limits: [],
    fields: [],
  },
  {
    id: "publisher",
    title: "発行者",
    description: "発行者の名前。拡張IDの前半になる",
    category: "identity",
    type: "string",
    required: false,
    pattern: null,
    limits: [
      limit(
        "maxChars",
        MANIFEST_LIMITS.publisherChars,
        "chars",
        "発行者の文字数",
      ),
    ],
    fields: [],
  },
  {
    id: "displayName",
    title: "表示名",
    description: "拡張パネルへ表示する名前。未指定時は name を使う",
    category: "identity",
    type: "string",
    required: false,
    pattern: null,
    limits: [
      limit(
        "maxChars",
        MANIFEST_LIMITS.displayNameChars,
        "chars",
        "表示名の文字数",
      ),
    ],
    fields: [],
  },
  {
    id: "description",
    title: "説明",
    description: "拡張の説明文。上限を超えた分は切り取られる",
    category: "identity",
    type: "string",
    required: false,
    pattern: null,
    limits: [
      limit(
        "maxChars",
        MANIFEST_LIMITS.descriptionChars,
        "chars",
        "説明文の文字数",
      ),
    ],
    fields: [],
  },
  {
    id: "main",
    title: "入口",
    description:
      "入口コードの相対パス。検出だけなら任意だが、実行には必要で、拡張フォルダーの外は指せない",
    category: "entry",
    type: "string",
    required: false,
    pattern: "拡張フォルダー内の .js または .cjs ファイルへの相対パス",
    limits: [],
    fields: [],
  },
  {
    id: "activationEvents",
    title: "起動契機",
    description: "起動契機の文字列の一覧。上限を超えた分は切り取られる",
    category: "entry",
    type: "string[]",
    required: false,
    pattern: null,
    limits: [
      limit(
        "maxCount",
        MANIFEST_LIMITS.activationEvents,
        "count",
        "起動契機の件数",
      ),
    ],
    fields: [],
  },
  {
    id: "contributes.commands",
    title: "提供コマンド",
    description:
      "提供するコマンドの一覧。登録できるのはここで宣言したコマンドだけ",
    category: "contribution",
    type: "object[]",
    required: false,
    pattern: null,
    limits: [
      limit("maxCount", MANIFEST_LIMITS.commands, "count", "コマンドの件数"),
    ],
    fields: [
      { name: "command", required: true, description: "コマンドID" },
      { name: "title", required: true, description: "コマンドの表示名" },
    ],
  },
  {
    id: "capabilities",
    title: "権限",
    description:
      "使用する権限IDの一覧。未知の権限を宣言する拡張は起動しない",
    category: "capability",
    type: "string[]",
    required: false,
    pattern: "権限カタログにある権限ID",
    limits: [],
    fields: [],
  },
  {
    id: "engines.touwa",
    title: "本体版の要件",
    description: "本体版へのバージョン範囲。満たさない拡張は起動しない",
    category: "compatibility",
    type: "string",
    required: false,
    pattern: "バージョン範囲（完全一致・^・~・比較・||・ワイルドカード）",
    limits: [
      limit(
        "maxChars",
        MANIFEST_LIMITS.versionRequirementChars,
        "chars",
        "要件の文字数",
      ),
    ],
    fields: [],
  },
  {
    id: "apiVersion",
    title: "拡張API版の要件",
    description:
      "拡張API版へのバージョン範囲。未指定は従来形式として互換扱い",
    category: "compatibility",
    type: "string",
    required: false,
    pattern: "バージョン範囲（完全一致・^・~・比較・||・ワイルドカード）",
    limits: [
      limit(
        "maxChars",
        MANIFEST_LIMITS.versionRequirementChars,
        "chars",
        "要件の文字数",
      ),
    ],
    fields: [],
  },
];

/** 💡 IDからマニフェスト宣言項目を取り出す。未知のIDは null。 */
export function manifestDeclarationForId(
  id: string,
): ManifestDeclarationInfo | null {
  return (
    MANIFEST_DECLARATIONS.find((declaration) => declaration.id === id) ?? null
  );
}
