// 🔔 拡張の通知制限まわりの規則と上限の正本。
// 💡 上限値は表示系の正本と同じ値を参照し、Main 側の通知も
// 💡 同じ値を参照する。参照のみで制限は変更できず、本文・
// 💡 ボタン表示名・他の拡張の状態は返さない。

import { DISPLAY_LIMITS } from "./display-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 通知制限まわりの上限値。Main 側も同じ値を参照する。 */
export const NOTIFICATION_LIMITS = {
  messageChars: DISPLAY_LIMITS.notificationMessageChars,
  actions: DISPLAY_LIMITS.notificationActions,
  actionTitleChars: DISPLAY_LIMITS.notificationActionTitleChars,
  pendingPerExtension: DISPLAY_LIMITS.pendingNotificationsPerExtension,
  timeoutMs: DISPLAY_LIMITS.notificationTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 通知制限まわりの分類。 */
export type NotificationCategoryId =
  | "message"
  | "actions"
  | "pending"
  | "delivery"
  | "lifecycle"
  | "access";

/** 💡 通知制限まわりの分類の一覧と説明。 */
export const NOTIFICATION_CATEGORY_VALUES: readonly {
  id: NotificationCategoryId;
  description: string;
}[] = [
  { id: "message", description: "本文・重要度とボタンなし通知の扱い" },
  { id: "actions", description: "ボタンの個数・表示名・コマンドの扱い" },
  { id: "pending", description: "ボタン付き通知の同時表示・時間切れ・結果の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と失敗時の扱い" },
  { id: "lifecycle", description: "確定・片付け・選択受け付けの扱い" },
  { id: "access", description: "権限の分離と所有の扱い" },
];

/** 💡 通知制限まわりの上限1件。単位は count / chars / ms。 */
export interface NotificationLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 通知制限まわりの規則1件の公開情報。 */
export interface NotificationRuleInfo {
  id: string;
  title: string;
  description: string;
  category: NotificationCategoryId;
  pattern: string | null;
  examples: string[];
  limits: NotificationLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 通知制限まわりの規則が持つ項目。 */
export const NOTIFICATION_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（message / actions / pending / delivery / lifecycle / access）",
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
  unit: NotificationLimitInfo["unit"],
  description: string,
): NotificationLimitInfo {
  return { name, value, unit, description };
}

/** 💡 通知制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const NOTIFICATION_RULES: readonly NotificationRuleInfo[] = [
  {
    id: "message.body",
    title: "本文の上限",
    description:
      "本文は文字列化して上限文字で切り詰める。切り詰めで拒否はしない。この情報では本文は返さない",
    category: "message",
    pattern: "showInformationMessage(message)",
    examples: [],
    limits: [
      limit("messageChars", NOTIFICATION_LIMITS.messageChars, "chars", "本文の長さ"),
    ],
    fields: [{ name: "message", required: true, description: "通知の本文" }],
  },
  {
    id: "message.severity",
    title: "重要度の種類",
    description:
      "重要度は information / warning / error の3種類で、APIごとに決まる。未知の値は information として扱う",
    category: "message",
    pattern: "showWarningMessage / showErrorMessage",
    examples: ["information", "warning", "error"],
    limits: [],
    fields: [{ name: "severity", required: true, description: "通知の重要度" }],
  },
  {
    id: "message.noActions",
    title: "ボタンなし通知の扱い",
    description:
      "ボタンが無い通知は所有ウィンドウへ知らせてすぐ null を返す。同時表示の枠は使わず、結果を待たない",
    category: "message",
    pattern: "showInformationMessage(message)",
    examples: [],
    limits: [],
    fields: [
      { name: "pendingCount", required: true, description: "この拡張のボタン付き通知の待機件数" },
    ],
  },
  {
    id: "actions.count",
    title: "ボタンの個数上限",
    description:
      "1件の通知に付けられるボタンは上限個数までで、超える指定は拒否する",
    category: "actions",
    pattern: "actions",
    examples: [],
    limits: [
      limit("actions", NOTIFICATION_LIMITS.actions, "count", "1件あたりのボタン"),
    ],
    fields: [
      { name: "pendingActionCount", required: true, description: "この拡張の待機中通知のボタン合計" },
    ],
  },
  {
    id: "actions.title",
    title: "ボタン表示名の上限",
    description:
      "表示名は制御文字を除き前後の空白を取り除いて上限文字で切り詰める。空になる指定は拒否する。この情報では表示名は返さない",
    category: "actions",
    pattern: "title",
    examples: [],
    limits: [
      limit(
        "actionTitleChars",
        NOTIFICATION_LIMITS.actionTitleChars,
        "chars",
        "ボタン表示名の長さ",
      ),
    ],
    fields: [{ name: "title", required: true, description: "ボタンの表示名" }],
  },
  {
    id: "actions.command",
    title: "ボタンで実行できるコマンド",
    description:
      "ボタンには commands の宣言とマニフェスト宣言済みコマンドが必要で、未宣言のコマンドは拒否する。選択時にも宣言済みかを再検証してから実行する",
    category: "actions",
    pattern: "command",
    examples: [],
    limits: [],
    fields: [
      { name: "command", required: true, description: "宣言済みコマンドのID" },
      { name: "declaredCommandCount", required: true, description: "この拡張が宣言したコマンド件数" },
    ],
  },
  {
    id: "pending.count",
    title: "同時表示の上限",
    description:
      "ボタン付き通知は拡張ごとに上限件数まで同時に待機でき、上限を超える表示は拒否する。確定・時間切れ・片付けで枠は空く",
    category: "pending",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "pendingPerExtension",
        NOTIFICATION_LIMITS.pendingPerExtension,
        "count",
        "拡張ごとのボタン付き通知",
      ),
    ],
    fields: [
      { name: "pendingCount", required: true, description: "この拡張のボタン付き通知の待機件数" },
    ],
  },
  {
    id: "pending.timeout",
    title: "時間切れの扱い",
    description:
      "ボタン付き通知は上限時間で閉じたものとして扱い、待っている拡張へ null を返す",
    category: "pending",
    pattern: null,
    examples: [],
    limits: [
      limit("timeoutMs", NOTIFICATION_LIMITS.timeoutMs, "ms", "閉じたものとして扱うまでの時間"),
    ],
    fields: [],
  },
  {
    id: "pending.result",
    title: "結果の返し方",
    description:
      "ボタンが選ばれると宣言済みコマンドを実行し、表示名とコマンドを結果として返す。閉じる・時間切れ・片付けでは null を返す",
    category: "pending",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "title", required: false, description: "選ばれたボタンの表示名" },
      { name: "command", required: false, description: "実行した宣言済みコマンドのID" },
    ],
  },
  {
    id: "delivery.ownerWindow",
    title: "所有ウィンドウへの配信",
    description:
      "通知は拡張の所有ウィンドウへだけ知らせる。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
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
      "ボタン付き通知の配信で失敗した場合は閉じたものとして扱い null を返す。待機の枠は残らない",
    category: "delivery",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.settleOnce",
    title: "確定は1回だけ",
    description:
      "ボタン付き通知の確定は最初の1回だけで、確定後の選択・閉じる・時間切れは結果を変えない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        NOTIFICATION_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        NOTIFICATION_LIMITS.operationWindowMs,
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
      "無効化・ホスト終了・所有ウィンドウの終了では、待機中のボタン付き通知をすべて閉じたものとして扱う。保存はしない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.resolve",
    title: "選択の受け付け範囲",
    description:
      "ボタンの選択と閉じる操作は所有ウィンドウからだけ受け付け、範囲外のボタン番号は受け付けない",
    category: "lifecycle",
    pattern: "actionIndex",
    examples: [],
    limits: [],
    fields: [
      { name: "actionIndex", required: false, description: "選ばれたボタンの番号（閉じる場合は null）" },
    ],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "通知の表示には notifications の宣言が必要で、この情報の参照は workbench.notificationInfo とは分離した権限ゲートにする。上限・所有の検証はすべて Main 側で行う",
    category: "access",
    pattern: "notifications",
    examples: [],
    limits: [],
    fields: [
      { name: "canNotify", required: true, description: "この拡張が notifications を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
  {
    id: "access.ownership",
    title: "所有の分離",
    description:
      "待機中の通知は拡張ごとに分離して保持し、他の拡張の通知を確定させる経路は無い。他の拡張の待機件数や状態はこの情報では返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
];

/** 💡 IDから通知制限まわりの規則を取り出す。未知のIDは null。 */
export function notificationRuleForId(
  id: string,
): NotificationRuleInfo | null {
  return NOTIFICATION_RULES.find((rule) => rule.id === id) ?? null;
}
