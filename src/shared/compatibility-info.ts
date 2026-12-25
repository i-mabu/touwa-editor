// 🧩 互換判定の規則と上限の正本。
// 💡 バージョン範囲の上限は extension-api.ts の評価側と同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の判定がずれないようにする。参照のみで
// 💡 判定結果や宣言は変更しない。

import { VERSION_RANGE_LIMITS } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 互換判定の分類。 */
export type CompatibilityCategoryId = "target" | "range" | "status";

/** 💡 互換判定の分類の一覧と説明。 */
export const COMPATIBILITY_CATEGORY_VALUES: readonly {
  id: CompatibilityCategoryId;
  description: string;
}[] = [
  { id: "target", description: "照合する対象（本体版・拡張API版）" },
  { id: "range", description: "バージョン範囲の書き方と解釈" },
  { id: "status", description: "判定結果の状態" },
];

/** 💡 互換判定の上限1件。単位は chars / count のいずれか。 */
export interface CompatibilityLimitInfo {
  name: string;
  value: number;
  unit: "chars" | "count";
  description: string;
}

/** 💡 互換判定の規則1件の公開情報。 */
export interface CompatibilityRuleInfo {
  id: string;
  title: string;
  description: string;
  category: CompatibilityCategoryId;
  pattern: string | null;
  examples: string[];
  limits: CompatibilityLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 互換判定の規則が持つ項目。 */
export const COMPATIBILITY_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（target / range / status）",
  },
  {
    name: "pattern",
    required: true,
    description: "書き方の説明（書き方が決まっていない規則は null）",
  },
  { name: "examples", required: true, description: "書き方の例" },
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
  unit: CompatibilityLimitInfo["unit"],
  description: string,
): CompatibilityLimitInfo {
  return { name, value, unit, description };
}

function rangeLimits(): CompatibilityLimitInfo[] {
  return [
    limit(
      "maxChars",
      VERSION_RANGE_LIMITS.rangeChars,
      "chars",
      "バージョン範囲の文字数",
    ),
    limit(
      "maxClauses",
      VERSION_RANGE_LIMITS.clauses,
      "count",
      "|| で区切れる節の数",
    ),
    limit(
      "maxComparators",
      VERSION_RANGE_LIMITS.comparators,
      "count",
      "比較子の合計数",
    ),
  ];
}

/** 💡 互換判定の規則の一覧。評価側の上限と同じ値を参照する。 */
export const COMPATIBILITY_RULES: readonly CompatibilityRuleInfo[] = [
  {
    id: "engines.touwa",
    title: "本体版の照合",
    description:
      "マニフェストの engines.touwa を現在の本体版へ照合する。満たさない、または解釈できない拡張は起動しない",
    category: "target",
    pattern: "バージョン範囲",
    examples: [">=1.113.0 <2.0.0"],
    limits: rangeLimits(),
    fields: [
      {
        name: "engineRequirement",
        required: false,
        description: "宣言した本体版の要件（未宣言は null）",
      },
    ],
  },
  {
    id: "apiVersion",
    title: "拡張API版の照合",
    description:
      "マニフェストの apiVersion を現在の拡張API版へ照合する。満たさない、または解釈できない拡張は起動しない",
    category: "target",
    pattern: "バージョン範囲",
    examples: ["^1.0.0"],
    limits: rangeLimits(),
    fields: [
      {
        name: "apiVersionRequirement",
        required: false,
        description: "宣言した拡張API版の要件（未宣言は null）",
      },
    ],
  },
  {
    id: "range.exact",
    title: "完全一致",
    description: "指定した版と完全に一致する場合だけ満たす",
    category: "range",
    pattern: "x.y.z（=x.y.z も可）",
    examples: ["1.113.0", "=1.113.0"],
    limits: rangeLimits(),
    fields: [],
  },
  {
    id: "range.caret",
    title: "キャレット範囲",
    description:
      "指定した版以上で、互換性を壊さない範囲までを満たす（1.x は次のメジャー未満、0.y.z は次のマイナー未満、0.0.z は次のパッチ未満）",
    category: "range",
    pattern: "^x.y.z",
    examples: ["^1.0.0"],
    limits: rangeLimits(),
    fields: [],
  },
  {
    id: "range.tilde",
    title: "チルダ範囲",
    description: "指定した版以上で、次のマイナー未満を満たす",
    category: "range",
    pattern: "~x.y.z",
    examples: ["~1.105.0"],
    limits: rangeLimits(),
    fields: [],
  },
  {
    id: "range.comparison",
    title: "比較とAND",
    description:
      "比較演算子（> / >= / < / <= / =）を空白で並べると、すべてを満たす場合だけ満たす",
    category: "range",
    pattern: "比較子を空白区切りで並べる",
    examples: [">=1.113.0 <2.0.0"],
    limits: rangeLimits(),
    fields: [],
  },
  {
    id: "range.or",
    title: "OR",
    description: "|| で区切った節のどれか1つを満たせば満たす",
    category: "range",
    pattern: "節 || 節",
    examples: ["^1.0.0 || ^2.0.0"],
    limits: rangeLimits(),
    fields: [],
  },
  {
    id: "range.wildcard",
    title: "ワイルドカード",
    description:
      "* / x / X はすべての版、1.x はメジャー一致、1.2.x はメジャーとマイナーの一致を満たす",
    category: "range",
    pattern: "* / x / 1.x / 1.2.x",
    examples: ["*", "1.x", "1.83.x"],
    limits: rangeLimits(),
    fields: [],
  },
  {
    id: "range.unspecified",
    title: "未指定",
    description:
      "engines.touwa の未指定は照合しない。apiVersion の未指定は従来形式として互換扱いにし、明示宣言を促す。空文字も未指定と同じ",
    category: "range",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "range.invalid",
    title: "解釈できない範囲",
    description:
      "対応形式でない範囲、上限を超える範囲、空の節を含む範囲は解釈できず、互換なしとして扱う（fail-closed）",
    category: "range",
    pattern: null,
    examples: ["not-a-range"],
    limits: rangeLimits(),
    fields: [],
  },
  {
    id: "status.compatible",
    title: "互換",
    description:
      "apiVersion を宣言し、本体版と拡張API版の両方の要件を満たす状態",
    category: "status",
    pattern: "compatible",
    examples: [],
    limits: [],
    fields: [
      {
        name: "compatible",
        required: true,
        description: "起動できるか（この状態では true）",
      },
    ],
  },
  {
    id: "status.legacy",
    title: "従来形式",
    description:
      "apiVersion 未宣言で、宣言済みの要件は満たす状態。互換として起動できるが、明示宣言が推奨される",
    category: "status",
    pattern: "legacy",
    examples: [],
    limits: [],
    fields: [
      {
        name: "compatible",
        required: true,
        description: "起動できるか（この状態では true）",
      },
    ],
  },
  {
    id: "status.incompatible",
    title: "互換なし",
    description:
      "要件を満たさない、または解釈できない範囲がある状態。理由は issues に入り、拡張は起動しない",
    category: "status",
    pattern: "incompatible",
    examples: [],
    limits: [],
    fields: [
      {
        name: "compatible",
        required: true,
        description: "起動できるか（この状態では false）",
      },
      {
        name: "issues",
        required: true,
        description: "互換でない理由の一覧",
      },
    ],
  },
];

/** 💡 IDから互換判定の規則を取り出す。未知のIDは null。 */
export function compatibilityRuleForId(
  id: string,
): CompatibilityRuleInfo | null {
  return COMPATIBILITY_RULES.find((rule) => rule.id === id) ?? null;
}
