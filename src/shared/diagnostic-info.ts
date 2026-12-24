// 🩺 拡張の診断制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側の診断も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで制限は変更できず、診断の本文やパスは返さない。

import { EDITOR_TAB_LIMITS } from "./editor-tab-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { LANGUAGE_FEATURE_LIMITS } from "./language-feature-info.ts";

/** 💡 診断制限まわりの上限値。Main 側も同じ値を参照する。 */
export const DIAGNOSTIC_LIMITS = {
  collectionsPerExtension: 4,
  diagnosticsPerCollection: 500,
  collectionNameChars: 64,
  messageChars: 512,
  sourceChars: 64,
  codeChars: 64,
  severities: 4,
  positionMax: LANGUAGE_FEATURE_LIMITS.positionMax,
  pathChars: EDITOR_TAB_LIMITS.pathChars,
} as const;

/** 💡 診断制限まわりの分類。 */
export type DiagnosticCategoryId =
  | "collection"
  | "item"
  | "severity"
  | "range"
  | "text"
  | "path"
  | "access";

/** 💡 診断制限まわりの分類の一覧と説明。 */
export const DIAGNOSTIC_CATEGORY_VALUES: readonly {
  id: DiagnosticCategoryId;
  description: string;
}[] = [
  { id: "collection", description: "診断コレクションの件数・名前・寿命の扱い" },
  { id: "item", description: "診断1件の件数・形・操作の扱い" },
  { id: "severity", description: "重要度の種類と既定値の扱い" },
  { id: "range", description: "位置と範囲の扱い" },
  { id: "text", description: "message・source・code の文字列の扱い" },
  { id: "path", description: "診断対象パスの形と境界の扱い" },
  { id: "access", description: "権限の分離と検証の扱い" },
];

/** 💡 診断制限まわりの上限1件。単位は count / chars。 */
export interface DiagnosticLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars";
  description: string;
}

/** 💡 診断制限まわりの規則1件の公開情報。 */
export interface DiagnosticRuleInfo {
  id: string;
  title: string;
  description: string;
  category: DiagnosticCategoryId;
  pattern: string | null;
  examples: string[];
  limits: DiagnosticLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 診断制限まわりの規則が持つ項目。 */
export const DIAGNOSTIC_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（collection / item / severity / range / text / path / access）",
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
  unit: DiagnosticLimitInfo["unit"],
  description: string,
): DiagnosticLimitInfo {
  return { name, value, unit, description };
}

/** 💡 診断制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const DIAGNOSTIC_RULES: readonly DiagnosticRuleInfo[] = [
  {
    id: "collection.count",
    title: "診断コレクションの件数上限",
    description:
      "診断コレクションは拡張ごとに上限個数までで、上限を超える作成は拒否する",
    category: "collection",
    pattern: "createDiagnosticCollection(name)",
    examples: [],
    limits: [
      limit(
        "collectionsPerExtension",
        DIAGNOSTIC_LIMITS.collectionsPerExtension,
        "count",
        "拡張ごとの診断コレクション",
      ),
    ],
    fields: [
      { name: "collectionCount", required: true, description: "この拡張が作成済みの診断コレクション件数" },
    ],
  },
  {
    id: "collection.name",
    title: "診断コレクションの名前",
    description:
      "名前は制御文字を除いて上限文字で切り詰め、前後の空白を取り除く。空になった場合は拡張IDを名前として使う",
    category: "collection",
    pattern: "name",
    examples: ["lint"],
    limits: [
      limit(
        "collectionNameChars",
        DIAGNOSTIC_LIMITS.collectionNameChars,
        "chars",
        "診断コレクション名の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "collection.lifecycle",
    title: "作成と寿命",
    description:
      "作成はワークスペースが開かれている場合だけできる。操作できるのは自分が作成したコレクションだけで、破棄済みのコレクションは使えず、無効化・ホスト終了で診断は消える",
    category: "collection",
    pattern: "dispose()",
    examples: [],
    limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" },
    ],
  },
  {
    id: "item.count",
    title: "診断の件数上限",
    description:
      "診断はコレクションごとに上限件数まで。set は同じパスの既存分を置き換え、他のパスの分と合わせても上限を超える場合は拒否する",
    category: "item",
    pattern: "set(relativePath, diagnostics)",
    examples: [],
    limits: [
      limit(
        "diagnosticsPerCollection",
        DIAGNOSTIC_LIMITS.diagnosticsPerCollection,
        "count",
        "コレクションごとの診断",
      ),
    ],
    fields: [
      { name: "diagnosticCount", required: true, description: "この拡張の全コレクションの診断件数" },
      { name: "maxDiagnosticsInCollection", required: true, description: "この拡張のコレクション1件あたりの最大診断件数" },
    ],
  },
  {
    id: "item.shape",
    title: "診断1件の形",
    description:
      "診断は message を持つオブジェクトで、位置・重要度・source・code を任意で指定できる。未知の項目は保持しない",
    category: "item",
    pattern: "{ line, column, endLine, endColumn, severity, message, source, code }",
    examples: [],
    limits: [],
    fields: [
      { name: "message", required: true, description: "診断の本文" },
      { name: "line", required: false, description: "開始行（1始まり）" },
      { name: "column", required: false, description: "開始列（1始まり）" },
      { name: "endLine", required: false, description: "終了行（1始まり）" },
      { name: "endColumn", required: false, description: "終了列（1始まり）" },
      { name: "severity", required: false, description: "重要度" },
      { name: "source", required: false, description: "発生元" },
      { name: "code", required: false, description: "診断コード" },
    ],
  },
  {
    id: "item.operations",
    title: "診断の操作",
    description:
      "set・get・has・delete はパス単位で、clear はコレクション内をすべて消し、dispose はコレクション自体を破棄する。表示は Problems パネルへ統合される",
    category: "item",
    pattern: "set / get / has / delete / clear / dispose",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "severity.values",
    title: "重要度の種類",
    description:
      "重要度は error・warning・information・hint の4種類だけで、それ以外の指定は拒否する",
    category: "severity",
    pattern: "severity",
    examples: ["error", "warning", "information", "hint"],
    limits: [
      limit("severities", DIAGNOSTIC_LIMITS.severities, "count", "重要度の種類"),
    ],
    fields: [
      { name: "errorCount", required: true, description: "この拡張の error の診断件数" },
      { name: "warningCount", required: true, description: "この拡張の warning の診断件数" },
      { name: "informationCount", required: true, description: "この拡張の information の診断件数" },
      { name: "hintCount", required: true, description: "この拡張の hint の診断件数" },
    ],
  },
  {
    id: "severity.default",
    title: "重要度の既定値",
    description:
      "severity を省略した診断は error として扱う",
    category: "severity",
    pattern: null,
    examples: ["error"],
    limits: [],
    fields: [],
  },
  {
    id: "range.position",
    title: "位置の既定値と上限",
    description:
      "line と column の既定は1で、endLine と endColumn の既定は開始位置と同じ。行・列とも整数で1から上限まで",
    category: "range",
    pattern: "line / column / endLine / endColumn",
    examples: [],
    limits: [
      limit("positionMax", DIAGNOSTIC_LIMITS.positionMax, "count", "行・列の最大値"),
    ],
    fields: [],
  },
  {
    id: "range.order",
    title: "範囲の順序",
    description:
      "終了位置は開始位置より前にできず、逆転した範囲は拒否する",
    category: "range",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "text.message",
    title: "message の上限",
    description:
      "message は必須で、空白だけのものは拒否する。上限文字を超えるものは拒否し、制御文字を除いて前後の空白を取り除いて保持する",
    category: "text",
    pattern: "message",
    examples: [],
    limits: [
      limit("messageChars", DIAGNOSTIC_LIMITS.messageChars, "chars", "message の長さ"),
    ],
    fields: [
      { name: "message", required: true, description: "診断の本文" },
    ],
  },
  {
    id: "text.source",
    title: "source の上限と既定値",
    description:
      "source を省略した場合はコレクション名を使う。指定した場合は文字列だけを受け付け、制御文字を除いて上限文字で切り詰める",
    category: "text",
    pattern: "source",
    examples: [],
    limits: [
      limit("sourceChars", DIAGNOSTIC_LIMITS.sourceChars, "chars", "source の長さ"),
    ],
    fields: [
      { name: "source", required: false, description: "発生元" },
    ],
  },
  {
    id: "text.code",
    title: "code の上限と既定値",
    description:
      "code を省略した場合は空文字を使う。指定した場合は文字列だけを受け付け、制御文字を除いて上限文字で切り詰める",
    category: "text",
    pattern: "code",
    examples: [],
    limits: [
      limit("codeChars", DIAGNOSTIC_LIMITS.codeChars, "chars", "code の長さ"),
    ],
    fields: [
      { name: "code", required: false, description: "診断コード" },
    ],
  },
  {
    id: "path.relative",
    title: "対象パスの形",
    description:
      "対象はワークスペース内の相対パスだけで、上限文字まで。絶対パス・空の区切り・. や .. の区切り・NUL文字は拒否する",
    category: "path",
    pattern: "relativePath",
    examples: ["src/main.ts"],
    limits: [
      limit("pathChars", DIAGNOSTIC_LIMITS.pathChars, "chars", "相対パスの長さ"),
    ],
    fields: [
      { name: "relativePath", required: true, description: "診断対象の相対パス" },
    ],
  },
  {
    id: "path.boundary",
    title: "ワークスペース境界",
    description:
      "実在する対象は実パスでも境界内かを確認し、シンボリックリンク経由でワークスペース外を指すパスは拒否する。まだ存在しないファイルへの指定は字句検証だけで通す",
    category: "path",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "診断の表示には diagnostics の宣言が必要で、この情報の参照は workbench.diagnosticInfo とは分離した権限ゲートにする。コレクションは拡張ごとに分離され、境界と上限の検証はすべて Main 側で行う",
    category: "access",
    pattern: "diagnostics",
    examples: [],
    limits: [],
    fields: [
      { name: "canPublishDiagnostics", required: true, description: "この拡張が diagnostics を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
];

/** 💡 IDから診断制限まわりの規則を取り出す。未知のIDは null。 */
export function diagnosticRuleForId(id: string): DiagnosticRuleInfo | null {
  return DIAGNOSTIC_RULES.find((rule) => rule.id === id) ?? null;
}
