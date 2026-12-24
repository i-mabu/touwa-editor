// ⌨️ 拡張の入力ボックス制限まわりの規則と上限の正本。
// 💡 上限値は表示系の正本と同じ値を参照し、Main 側の入力ボックスも
// 💡 同じ値を参照する。参照のみで制限は変更できず、初期値・入力結果・
// 💡 他の拡張の状態は返さない。

import { DISPLAY_LIMITS } from "./display-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 入力ボックス制限まわりの上限値。Main 側も同じ値を参照する。 */
export const INPUTBOX_LIMITS = {
  promptChars: DISPLAY_LIMITS.inputBoxPromptChars,
  placeHolderChars: DISPLAY_LIMITS.inputBoxPlaceHolderChars,
  initialValueChars: DISPLAY_LIMITS.inputBoxInitialValueChars,
  resultChars: DISPLAY_LIMITS.inputBoxResultChars,
  timeoutMs: DISPLAY_LIMITS.inputBoxTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 入力ボックス制限まわりの分類。 */
export type InputBoxCategoryId =
  | "prompt"
  | "password"
  | "result"
  | "delivery"
  | "lifecycle"
  | "access";

/** 💡 入力ボックス制限まわりの分類の一覧と説明。 */
export const INPUTBOX_CATEGORY_VALUES: readonly {
  id: InputBoxCategoryId;
  description: string;
}[] = [
  { id: "prompt", description: "案内文・プレースホルダー・初期値の扱い" },
  { id: "password", description: "パスワード表示と秘匿の扱い" },
  { id: "result", description: "入力結果の上限・空・返し方の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信とモーダルの扱い" },
  { id: "lifecycle", description: "時間切れ・キャンセル・片付けの扱い" },
  { id: "access", description: "権限の分離と所有の扱い" },
];

/** 💡 入力ボックス制限まわりの上限1件。単位は count / chars / ms。 */
export interface InputBoxLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 入力ボックス制限まわりの規則1件の公開情報。 */
export interface InputBoxRuleInfo {
  id: string;
  title: string;
  description: string;
  category: InputBoxCategoryId;
  pattern: string | null;
  examples: string[];
  limits: InputBoxLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 入力ボックス制限まわりの規則が持つ項目。 */
export const INPUTBOX_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（prompt / password / result / delivery / lifecycle / access）",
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
  unit: InputBoxLimitInfo["unit"],
  description: string,
): InputBoxLimitInfo {
  return { name, value, unit, description };
}

/** 💡 入力ボックス制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const INPUTBOX_RULES: readonly InputBoxRuleInfo[] = [
  {
    id: "prompt.text",
    title: "案内文の上限",
    description:
      "prompt は制御文字を除いて上限文字で切り詰める。未指定は空として扱う",
    category: "prompt",
    pattern: "prompt",
    examples: [],
    limits: [
      limit("promptChars", INPUTBOX_LIMITS.promptChars, "chars", "案内文の長さ"),
    ],
    fields: [{ name: "prompt", required: false, description: "入力欄の案内文" }],
  },
  {
    id: "prompt.placeHolder",
    title: "プレースホルダーの上限",
    description:
      "placeHolder は制御文字を除いて上限文字で切り詰める。未指定は空として扱う",
    category: "prompt",
    pattern: "placeHolder",
    examples: [],
    limits: [
      limit(
        "placeHolderChars",
        INPUTBOX_LIMITS.placeHolderChars,
        "chars",
        "プレースホルダーの長さ",
      ),
    ],
    fields: [
      { name: "placeHolder", required: false, description: "入力欄の薄い案内文" },
    ],
  },
  {
    id: "prompt.initialValue",
    title: "初期値の上限",
    description:
      "初期値 value は上限文字までで、超える指定は拒否する。初期値は拡張が指定したものだけを表示し、この情報では返さない",
    category: "prompt",
    pattern: "value",
    examples: [],
    limits: [
      limit(
        "initialValueChars",
        INPUTBOX_LIMITS.initialValueChars,
        "chars",
        "初期値の長さ",
      ),
    ],
    fields: [{ name: "value", required: false, description: "入力欄の初期値" }],
  },
  {
    id: "password.flag",
    title: "パスワード指定",
    description:
      "password は真偽値だけを受け付け、true の場合だけ入力を伏せ字で表示する。指定が無ければ通常表示になる",
    category: "password",
    pattern: "password",
    examples: ["true", "false"],
    limits: [],
    fields: [
      { name: "password", required: false, description: "伏せ字で表示するか" },
      {
        name: "pendingPassword",
        required: true,
        description: "この拡張の表示中入力ボックスがパスワード表示か",
      },
    ],
  },
  {
    id: "password.secrecy",
    title: "入力結果の秘匿",
    description:
      "入力結果は要求した拡張だけへ返し、ログへは残さない。他の拡張や他のウィンドウへ渡す経路は無い",
    category: "password",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "result.chars",
    title: "入力結果の上限",
    description:
      "入力結果は上限文字まで受け付け、超える結果は受け付けない",
    category: "result",
    pattern: null,
    examples: [],
    limits: [
      limit("resultChars", INPUTBOX_LIMITS.resultChars, "chars", "入力結果の長さ"),
    ],
    fields: [],
  },
  {
    id: "result.empty",
    title: "空入力の扱い",
    description:
      "空のまま確定した場合は空文字列を返し、キャンセル・時間切れの null とは区別する",
    category: "result",
    pattern: null,
    examples: ["", "null"],
    limits: [],
    fields: [],
  },
  {
    id: "result.return",
    title: "結果の返し方",
    description:
      "確定した入力文字列を要求した拡張へだけ返す。キャンセル・時間切れ・配信失敗では null を返す",
    category: "result",
    pattern: "showInputBox(options)",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "delivery.ownerWindow",
    title: "所有ウィンドウへの配信",
    description:
      "入力ボックスは拡張の所有ウィンドウへだけ表示する。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "hasWorkspace",
        required: true,
        description: "この拡張にワークスペースが割り当てられているか",
      },
    ],
  },
  {
    id: "delivery.modal",
    title: "モーダルの同時表示",
    description:
      "同じウィンドウでは入力ボックスとクイックピックを合わせて同時に1件だけ表示し、表示中の追加要求は拒否する",
    category: "delivery",
    pattern: null,
    examples: [],
    limits: [limit("pendingPerWindow", 1, "count", "同じウィンドウのモーダル")],
    fields: [
      {
        name: "pendingCount",
        required: true,
        description: "この拡張の表示中入力ボックスの件数",
      },
    ],
  },
  {
    id: "lifecycle.timeout",
    title: "入力待ちの上限",
    description:
      "入力待ちは上限時間で打ち切り、キャンセルとして null を返す。表示は閉じる",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [
      limit("timeoutMs", INPUTBOX_LIMITS.timeoutMs, "ms", "入力待ちの上限"),
    ],
    fields: [],
  },
  {
    id: "lifecycle.cancel",
    title: "キャンセルの扱い",
    description:
      "所有ウィンドウからのキャンセルでは null を返す。確定は1回だけで、閉じた後の入力結果は受け付けない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        INPUTBOX_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        INPUTBOX_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [],
  },
  {
    id: "lifecycle.cleanup",
    title: "無効化・終了時の片付け",
    description:
      "無効化・ホスト終了では表示中の入力ボックスをキャンセルとして閉じる。入力途中の文字列は保存しない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "入力ボックスの表示には inputbox の宣言が必要で、この情報の参照は workbench.inputBoxInfo とは分離した権限ゲートにする。上限・所有の検証はすべて Main 側で行う",
    category: "access",
    pattern: "inputbox",
    examples: [],
    limits: [],
    fields: [
      {
        name: "canShowInputBox",
        required: true,
        description: "この拡張が inputbox を宣言しているか",
      },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      {
        name: "capabilityCount",
        required: true,
        description: "この拡張が宣言した権限の件数",
      },
    ],
  },
  {
    id: "access.ownership",
    title: "所有の分離",
    description:
      "表示中の入力ボックスは拡張ごとに分離して保持し、他の拡張の入力結果を受け取る経路は無い。他の拡張の件数や状態はこの情報では返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.unavailable",
    title: "利用できない環境",
    description:
      "入力ボックスを表示できない環境では表示要求を拒否する。この情報の参照自体は表示を行わない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
];

/** 💡 IDから入力ボックス制限まわりの規則を取り出す。未知のIDは null。 */
export function inputBoxRuleForId(id: string): InputBoxRuleInfo | null {
  return INPUTBOX_RULES.find((rule) => rule.id === id) ?? null;
}
