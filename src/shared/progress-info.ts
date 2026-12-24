// ⏳ 拡張の進捗制限まわりの規則と上限の正本。
// 💡 上限値は表示系の正本と同じ値を参照し、Main 側の進捗表示も
// 💡 同じ値を参照する。参照のみで制限は変更できず、タイトル・
// 💡 メッセージ・他の拡張の状態は返さない。

import { DISPLAY_LIMITS } from "./display-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 進捗制限まわりの上限値。Main 側も同じ値を参照する。 */
export const PROGRESS_LIMITS = {
  itemsPerExtension: DISPLAY_LIMITS.progressItemsPerExtension,
  titleChars: DISPLAY_LIMITS.progressTitleChars,
  messageChars: DISPLAY_LIMITS.progressMessageChars,
  percentMax: 100,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 進捗制限まわりの分類。 */
export type ProgressCategoryId =
  | "creation"
  | "reporting"
  | "cancellation"
  | "delivery"
  | "lifecycle"
  | "access";

/** 💡 進捗制限まわりの分類の一覧と説明。 */
export const PROGRESS_CATEGORY_VALUES: readonly {
  id: ProgressCategoryId;
  description: string;
}[] = [
  { id: "creation", description: "開始件数・タイトル・キャンセル可否の扱い" },
  { id: "reporting", description: "メッセージ・増加量・割合の扱い" },
  { id: "cancellation", description: "キャンセル要求とトークンの扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と失敗時の扱い" },
  { id: "lifecycle", description: "終了・片付け・所有の扱い" },
  { id: "access", description: "権限の分離と所有の扱い" },
];

/** 💡 進捗制限まわりの上限1件。単位は count / chars / percent / ms。 */
export interface ProgressLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "percent" | "ms";
  description: string;
}

/** 💡 進捗制限まわりの規則1件の公開情報。 */
export interface ProgressRuleInfo {
  id: string;
  title: string;
  description: string;
  category: ProgressCategoryId;
  pattern: string | null;
  examples: string[];
  limits: ProgressLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 進捗制限まわりの規則が持つ項目。 */
export const PROGRESS_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（creation / reporting / cancellation / delivery / lifecycle / access）",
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
  unit: ProgressLimitInfo["unit"],
  description: string,
): ProgressLimitInfo {
  return { name, value, unit, description };
}

/** 💡 進捗制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const PROGRESS_RULES: readonly ProgressRuleInfo[] = [
  {
    id: "creation.count",
    title: "同時表示の上限",
    description:
      "進捗表示は拡張ごとに上限件数まで同時に開始でき、上限を超える開始は拒否する。終了・片付けで枠は空く",
    category: "creation",
    pattern: "withProgress(options, task)",
    examples: [],
    limits: [
      limit(
        "itemsPerExtension",
        PROGRESS_LIMITS.itemsPerExtension,
        "count",
        "拡張ごとの進捗表示",
      ),
    ],
    fields: [
      { name: "activeCount", required: true, description: "この拡張の進捗表示の件数" },
    ],
  },
  {
    id: "creation.title",
    title: "タイトルの上限",
    description:
      "タイトルは制御文字を除いて上限文字で切り詰める。切り詰めで拒否はしない。この情報ではタイトルは返さない",
    category: "creation",
    pattern: "title",
    examples: [],
    limits: [
      limit("titleChars", PROGRESS_LIMITS.titleChars, "chars", "タイトルの長さ"),
    ],
    fields: [{ name: "title", required: false, description: "進捗表示のタイトル" }],
  },
  {
    id: "creation.cancellable",
    title: "キャンセル可否の指定",
    description:
      "cancellable は真偽値だけを受け付け、true の場合だけ所有ウィンドウからキャンセルできる。指定が無ければキャンセルできない",
    category: "creation",
    pattern: "cancellable",
    examples: ["true", "false"],
    limits: [],
    fields: [
      { name: "cancellable", required: false, description: "キャンセルできるか" },
      { name: "cancellableCount", required: true, description: "この拡張のキャンセル可能な進捗表示の件数" },
    ],
  },
  {
    id: "reporting.message",
    title: "メッセージの上限",
    description:
      "報告メッセージは制御文字を除いて上限文字で切り詰める。未指定の報告では直前のメッセージを保つ。この情報ではメッセージは返さない",
    category: "reporting",
    pattern: "report({ message })",
    examples: [],
    limits: [
      limit(
        "messageChars",
        PROGRESS_LIMITS.messageChars,
        "chars",
        "報告メッセージの長さ",
      ),
    ],
    fields: [{ name: "message", required: false, description: "進捗の説明" }],
  },
  {
    id: "reporting.increment",
    title: "増加量の範囲",
    description:
      "increment は0以上100以下の有限な数だけを受け付け、範囲外や数でない指定は拒否する。割合は累計で増える",
    category: "reporting",
    pattern: "report({ increment })",
    examples: [],
    limits: [
      limit("percentMax", PROGRESS_LIMITS.percentMax, "percent", "割合の上限"),
    ],
    fields: [{ name: "increment", required: false, description: "割合の増加量" }],
  },
  {
    id: "reporting.percent",
    title: "割合の上限と不定",
    description:
      "割合は上限で止まり、increment を一度も指定していない間は不定として扱う。割合を直接下げる経路は無い",
    category: "reporting",
    pattern: null,
    examples: [],
    limits: [
      limit("percentMax", PROGRESS_LIMITS.percentMax, "percent", "割合の上限"),
    ],
    fields: [
      { name: "determinateCount", required: true, description: "この拡張の割合が定まっている進捗表示の件数" },
    ],
  },
  {
    id: "cancellation.ownerWindow",
    title: "キャンセルの受け付け範囲",
    description:
      "キャンセル要求は所有ウィンドウからだけ受け付け、cancellable な進捗表示だけを対象にする",
    category: "cancellation",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "cancelledCount", required: true, description: "この拡張のキャンセル済み進捗表示の件数" },
    ],
  },
  {
    id: "cancellation.token",
    title: "キャンセルトークン",
    description:
      "タスクにはキャンセル状態と通知の受け付けだけを持つトークンを渡す。キャンセル後に登録した受け手へも通知する",
    category: "cancellation",
    pattern: "token.onCancellationRequested(listener)",
    examples: [],
    limits: [],
    fields: [
      { name: "isCancellationRequested", required: true, description: "キャンセルが要求されたか" },
    ],
  },
  {
    id: "cancellation.once",
    title: "キャンセルは1回だけ",
    description:
      "キャンセル済みの進捗表示への再要求は受け付けず、状態は戻らない。タスク自体の停止は拡張側の責任である",
    category: "cancellation",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        PROGRESS_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        PROGRESS_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [],
  },
  {
    id: "delivery.ownerWindow",
    title: "所有ウィンドウへの配信",
    description:
      "進捗表示は拡張の所有ウィンドウへだけ知らせる。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" },
    ],
  },
  {
    id: "delivery.failure",
    title: "配信失敗時の扱い",
    description:
      "所有ウィンドウが閉じているなど配信で失敗しても、進捗表示の開始・報告・終了はそのまま進む",
    category: "delivery",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.end",
    title: "タスク終了時の扱い",
    description:
      "タスクが完了・失敗のどちらで終わっても進捗表示を終了し、枠を空ける。結果や例外はそのまま拡張へ返す",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.cleanup",
    title: "無効化・終了時の片付け",
    description:
      "無効化・ホスト終了では進捗表示をすべて取り除く。保存はしない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.ownedOnly",
    title: "操作できる範囲",
    description:
      "報告と終了は自分が開始した進捗表示だけを対象にでき、他の拡張の進捗表示を指定すると拒否する",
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
      "進捗表示には progress の宣言が必要で、この情報の参照は workbench.progressInfo とは分離した権限ゲートにする。上限・所有の検証はすべて Main 側で行う",
    category: "access",
    pattern: "progress",
    examples: [],
    limits: [],
    fields: [
      { name: "canReportProgress", required: true, description: "この拡張が progress を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
  {
    id: "access.ownership",
    title: "所有の分離",
    description:
      "進捗表示は拡張ごとに分離して保持し、他の拡張の進捗表示を操作する経路は無い。他の拡張の件数や状態はこの情報では返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
];

/** 💡 IDから進捗制限まわりの規則を取り出す。未知のIDは null。 */
export function progressRuleForId(id: string): ProgressRuleInfo | null {
  return PROGRESS_RULES.find((rule) => rule.id === id) ?? null;
}
