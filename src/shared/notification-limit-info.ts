// 🔔 通知制限まわりの規則と上限の正本。
// 💡 上限は通知まわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、本文・
// 💡 ボタン表示名・他の拡張の状態は返さない。
// 💡 通知の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  NOTIFICATION_CATEGORY_VALUES,
  NOTIFICATION_LIMITS,
  NOTIFICATION_RULES,
} from "./notification-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 通知制限まわりの上限値。Main 側も同じ値を参照する。 */
export const NOTIFICATION_LIMIT_LIMITS = {
  ruleCount: NOTIFICATION_RULES.length,
  categoryCount: NOTIFICATION_CATEGORY_VALUES.length,
  messageRuleCount: NOTIFICATION_RULES.filter(
    (rule) => rule.category === "message",
  ).length,
  actionsRuleCount: NOTIFICATION_RULES.filter(
    (rule) => rule.category === "actions",
  ).length,
  pendingRuleCount: NOTIFICATION_RULES.filter(
    (rule) => rule.category === "pending",
  ).length,
  deliveryRuleCount: NOTIFICATION_RULES.filter(
    (rule) => rule.category === "delivery",
  ).length,
  lifecycleRuleCount: NOTIFICATION_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: NOTIFICATION_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  messageChars: NOTIFICATION_LIMITS.messageChars,
  actions: NOTIFICATION_LIMITS.actions,
  actionTitleChars: NOTIFICATION_LIMITS.actionTitleChars,
  pendingPerExtension: NOTIFICATION_LIMITS.pendingPerExtension,
  timeoutMs: NOTIFICATION_LIMITS.timeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 通知制限まわりの分類。 */
export type NotificationLimitCategoryId =
  | "message" | "actions" | "pending"
  | "delivery" | "lifecycle" | "access";

/** 💡 通知制限まわりの分類の一覧と説明。 */
export const NOTIFICATION_LIMIT_CATEGORY_VALUES: readonly {
  id: NotificationLimitCategoryId; description: string;
}[] = [
  { id: "message", description: "本文・重要度とボタンなし通知の上限の扱い" },
  { id: "actions", description: "ボタンの個数・表示名・コマンドの上限の扱い" },
  { id: "pending", description: "ボタン付き通知の同時表示・時間切れ・結果の上限の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と失敗時の上限の扱い" },
  { id: "lifecycle", description: "確定・片付け・選択受け付けの上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 通知制限まわりの上限1件。単位は count / chars / ms。 */
export interface NotificationLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 通知制限まわりの規則1件の公開情報。 */
export interface NotificationLimitRuleInfo {
  id: string; title: string; description: string;
  category: NotificationLimitCategoryId; pattern: string | null;
  examples: string[]; limits: NotificationLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 通知制限まわりの規則が持つ項目。 */
export const NOTIFICATION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（message / actions / pending / delivery / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function nlLimit(name: string, value: number,
  unit: NotificationLimitLimitInfo["unit"],
  description: string): NotificationLimitLimitInfo {
  return { name, value, unit, description };
}
const L = NOTIFICATION_LIMIT_LIMITS;

/** 💡 通知制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const NOTIFICATION_LIMIT_RULES:
  readonly NotificationLimitRuleInfo[] = [
  { id: "message.body", title: "本文の上限",
    description: "本文は文字列化して上限文字で切り詰める。切り詰めで拒否はしない。この情報では本文は返さない",
    category: "message", pattern: "showInformationMessage(message)",
    examples: [],
    limits: [nlLimit("messageChars", L.messageChars, "chars", "本文の長さ"),
      nlLimit("messageRuleCount", L.messageRuleCount, "count", "本文まわりの規則の件数")],
    fields: [{ name: "message", required: true, description: "通知の本文" }] },
  { id: "message.severity", title: "重要度の種類",
    description: "重要度は information / warning / error の3種類で、APIごとに決まる。未知の値は information として扱う",
    category: "message", pattern: "showWarningMessage / showErrorMessage",
    examples: ["information", "warning", "error"], limits: [],
    fields: [{ name: "severity", required: true, description: "通知の重要度" }] },
  { id: "message.noActions", title: "ボタンなし通知の扱い",
    description: "ボタンが無い通知は所有ウィンドウへ知らせてすぐ null を返す。同時表示の枠は使わず、結果を待たない",
    category: "message", pattern: "showInformationMessage(message)",
    examples: [], limits: [],
    fields: [
      { name: "pendingCount", required: true, description: "この拡張のボタン付き通知の待機件数" }] },
  { id: "actions.count", title: "ボタンの個数上限",
    description: "1件の通知に付けられるボタンは上限個数までで、超える指定は拒否する。この情報では待機中通知のボタン合計だけを返す",
    category: "actions", pattern: "actions",
    examples: [],
    limits: [nlLimit("actions", L.actions, "count", "1件あたりのボタン"),
      nlLimit("actionsRuleCount", L.actionsRuleCount, "count", "ボタンまわりの規則の件数")],
    fields: [
      { name: "pendingActionCount", required: true, description: "この拡張の待機中通知のボタン合計" }] },
  { id: "actions.title", title: "ボタン表示名の上限",
    description: "表示名は制御文字を除き前後の空白を取り除いて上限文字で切り詰める。空になる指定は拒否する。この情報では表示名は返さない",
    category: "actions", pattern: "title",
    examples: [],
    limits: [nlLimit("actionTitleChars", L.actionTitleChars, "chars", "ボタン表示名の長さ")],
    fields: [{ name: "title", required: true, description: "ボタンの表示名" }] },
  { id: "actions.command", title: "ボタンで実行できるコマンド",
    description: "ボタンには commands の宣言とマニフェスト宣言済みコマンドが必要で、未宣言のコマンドは拒否する。選択時にも宣言済みかを再検証してから実行する",
    category: "actions", pattern: "command",
    examples: [], limits: [],
    fields: [
      { name: "command", required: true, description: "宣言済みコマンドのID" },
      { name: "declaredCommandCount", required: true, description: "この拡張が宣言したコマンド件数" }] },
  { id: "pending.count", title: "同時表示の上限",
    description: "ボタン付き通知は拡張ごとに上限件数まで同時に待機でき、上限を超える表示は拒否する。確定・時間切れ・片付けで枠は空く",
    category: "pending", pattern: null, examples: [],
    limits: [nlLimit("pendingPerExtension", L.pendingPerExtension, "count", "拡張ごとのボタン付き通知"),
      nlLimit("pendingRuleCount", L.pendingRuleCount, "count", "待機まわりの規則の件数")],
    fields: [
      { name: "pendingCount", required: true, description: "この拡張のボタン付き通知の待機件数" },
      { name: "pendingPerExtension", required: true, description: "この拡張のボタン付き通知の同時表示上限" }] },
  { id: "pending.timeout", title: "時間切れの扱い",
    description: "ボタン付き通知は上限時間で閉じたものとして扱い、待っている拡張へ null を返す",
    category: "pending", pattern: null, examples: [],
    limits: [nlLimit("timeoutMs", L.timeoutMs, "ms", "閉じたものとして扱うまでの時間")],
    fields: [] },
  { id: "pending.result", title: "結果の返し方",
    description: "ボタンが選ばれると宣言済みコマンドを実行し、表示名とコマンドを結果として返す。閉じる・時間切れ・片付けでは null を返す",
    category: "pending", pattern: null, examples: [], limits: [],
    fields: [
      { name: "title", required: false, description: "選ばれたボタンの表示名" },
      { name: "command", required: false, description: "実行した宣言済みコマンドのID" }] },
  { id: "delivery.ownerWindow", title: "所有ウィンドウへの配信",
    description: "通知は拡張の所有ウィンドウへだけ知らせる。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery", pattern: null, examples: [],
    limits: [nlLimit("deliveryRuleCount", L.deliveryRuleCount, "count", "配信まわりの規則の件数")],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "delivery.failure", title: "配信失敗時の扱い",
    description: "ボタン付き通知の配信で失敗した場合は閉じたものとして扱い null を返す。待機の枠は残らない",
    category: "delivery", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "lifecycle.settleOnce", title: "確定は1回だけ",
    description: "ボタン付き通知の確定は最初の1回だけで、確定後の選択・閉じる・時間切れは結果を変えない。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "lifecycle", pattern: null, examples: [],
    limits: [nlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      nlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      nlLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "確定・片付けまわりの規則の件数")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "無効化・ホスト終了・所有ウィンドウの終了では、待機中のボタン付き通知をすべて閉じたものとして扱う。保存はしない",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "lifecycle.resolve", title: "選択の受け付け範囲",
    description: "ボタンの選択と閉じる操作は所有ウィンドウからだけ受け付け、範囲外のボタン番号は受け付けない",
    category: "lifecycle", pattern: "actionIndex",
    examples: [], limits: [],
    fields: [
      { name: "actionIndex", required: false, description: "選ばれたボタンの番号（閉じる場合は null）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "通知の表示には notifications の宣言が必要で、この参照は workbench.notificationLimitInfo とは分離した権限ゲートにし、通知の情報の参照（workbench.notificationInfo）や出力制限の情報の参照（workbench.outputLimitInfo）とも分離する。本文・ボタン表示名・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "notifications", examples: [],
    limits: [nlLimit("ruleCount", L.ruleCount, "count", "通知まわりの規則の件数"),
      nlLimit("categoryCount", L.categoryCount, "count", "通知まわりの分類の件数"),
      nlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      nlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      nlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      nlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      nlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      nlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseNotificationInfo", required: true, description: "この拡張が workbench.notificationInfo を宣言しているか" },
      { name: "canUseNotificationLimitInfo", required: true, description: "この拡張が workbench.notificationLimitInfo を宣言しているか" },
      { name: "canNotify", required: true, description: "この拡張が notifications を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.ownership", title: "所有の分離",
    description: "待機中の通知は拡張ごとに分離して保持し、他の拡張の通知を確定させる経路は無い。他の拡張の待機件数や状態はこの情報では返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [] },
];

/** 💡 IDから通知制限まわりの規則を取り出す。未知のIDは null。 */
export function notificationLimitRuleForId(
  id: string,
): NotificationLimitRuleInfo | null {
  return NOTIFICATION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
