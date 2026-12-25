// ⏳ 進捗制限まわりの規則と上限の正本。
// 💡 上限は進捗まわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、タイトル・
// 💡 メッセージ・他の拡張の状態は返さない。
// 💡 進捗の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  PROGRESS_CATEGORY_VALUES,
  PROGRESS_LIMITS,
  PROGRESS_RULES,
} from "./progress-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 進捗制限まわりの上限値。Main 側も同じ値を参照する。 */
export const PROGRESS_LIMIT_LIMITS = {
  ruleCount: PROGRESS_RULES.length,
  categoryCount: PROGRESS_CATEGORY_VALUES.length,
  creationRuleCount: PROGRESS_RULES.filter(
    (rule) => rule.category === "creation",
  ).length,
  reportingRuleCount: PROGRESS_RULES.filter(
    (rule) => rule.category === "reporting",
  ).length,
  cancellationRuleCount: PROGRESS_RULES.filter(
    (rule) => rule.category === "cancellation",
  ).length,
  deliveryRuleCount: PROGRESS_RULES.filter(
    (rule) => rule.category === "delivery",
  ).length,
  lifecycleRuleCount: PROGRESS_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: PROGRESS_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  itemsPerExtension: PROGRESS_LIMITS.itemsPerExtension,
  titleChars: PROGRESS_LIMITS.titleChars,
  messageChars: PROGRESS_LIMITS.messageChars,
  percentMax: PROGRESS_LIMITS.percentMax,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 進捗制限まわりの分類。 */
export type ProgressLimitCategoryId =
  | "creation" | "reporting" | "cancellation"
  | "delivery" | "lifecycle" | "access";

/** 💡 進捗制限まわりの分類の一覧と説明。 */
export const PROGRESS_LIMIT_CATEGORY_VALUES: readonly {
  id: ProgressLimitCategoryId; description: string;
}[] = [
  { id: "creation", description: "開始件数・タイトル・キャンセル可否の上限の扱い" },
  { id: "reporting", description: "メッセージ・増加量・割合の上限の扱い" },
  { id: "cancellation", description: "キャンセル要求とトークンの上限の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と失敗時の上限の扱い" },
  { id: "lifecycle", description: "終了・片付け・所有の上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 進捗制限まわりの上限1件。単位は count / chars / percent / ms。 */
export interface ProgressLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "percent" | "ms";
  description: string;
}

/** 💡 進捗制限まわりの規則1件の公開情報。 */
export interface ProgressLimitRuleInfo {
  id: string; title: string; description: string;
  category: ProgressLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ProgressLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 進捗制限まわりの規則が持つ項目。 */
export const PROGRESS_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（creation / reporting / cancellation / delivery / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function plLimit(name: string, value: number,
  unit: ProgressLimitLimitInfo["unit"],
  description: string): ProgressLimitLimitInfo {
  return { name, value, unit, description };
}
const L = PROGRESS_LIMIT_LIMITS;

/** 💡 進捗制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const PROGRESS_LIMIT_RULES:
  readonly ProgressLimitRuleInfo[] = [
  { id: "creation.count", title: "同時表示の上限",
    description: "進捗表示は拡張ごとに上限件数まで同時に開始でき、上限を超える開始は拒否する。終了・片付けで枠は空く",
    category: "creation", pattern: "withProgress(options, task)",
    examples: [],
    limits: [plLimit("itemsPerExtension", L.itemsPerExtension, "count", "拡張ごとの進捗表示"),
      plLimit("creationRuleCount", L.creationRuleCount, "count", "開始まわりの規則の件数")],
    fields: [
      { name: "activeCount", required: true, description: "この拡張の進捗表示の件数" },
      { name: "itemsPerExtension", required: true, description: "この拡張の同時表示上限" }] },
  { id: "creation.title", title: "タイトルの上限",
    description: "タイトルは制御文字を除いて上限文字で切り詰める。切り詰めで拒否はしない。この情報ではタイトルは返さない",
    category: "creation", pattern: "title",
    examples: [],
    limits: [plLimit("titleChars", L.titleChars, "chars", "タイトルの長さ")],
    fields: [{ name: "title", required: false, description: "進捗表示のタイトル" }] },
  { id: "creation.cancellable", title: "キャンセル可否の指定",
    description: "cancellable は真偽値だけを受け付け、true の場合だけ所有ウィンドウからキャンセルできる。指定が無ければキャンセルできない",
    category: "creation", pattern: "cancellable",
    examples: ["true", "false"], limits: [],
    fields: [
      { name: "cancellable", required: false, description: "キャンセルできるか" },
      { name: "cancellableCount", required: true, description: "この拡張のキャンセル可能な進捗表示の件数" }] },
  { id: "reporting.message", title: "メッセージの上限",
    description: "報告メッセージは制御文字を除いて上限文字で切り詰める。未指定の報告では直前のメッセージを保つ。この情報ではメッセージは返さない",
    category: "reporting", pattern: "report({ message })",
    examples: [],
    limits: [plLimit("messageChars", L.messageChars, "chars", "報告メッセージの長さ"),
      plLimit("reportingRuleCount", L.reportingRuleCount, "count", "報告まわりの規則の件数")],
    fields: [{ name: "message", required: false, description: "進捗の説明" }] },
  { id: "reporting.increment", title: "増加量の範囲",
    description: "increment は0以上100以下の有限な数だけを受け付け、範囲外や数でない指定は拒否する。割合は累計で増える",
    category: "reporting", pattern: "report({ increment })",
    examples: [],
    limits: [plLimit("percentMax", L.percentMax, "percent", "割合の上限")],
    fields: [{ name: "increment", required: false, description: "割合の増加量" }] },
  { id: "reporting.percent", title: "割合の上限と不定",
    description: "割合は上限で止まり、increment を一度も指定していない間は不定として扱う。割合を直接下げる経路は無い",
    category: "reporting", pattern: null,
    examples: [],
    limits: [plLimit("percentMax", L.percentMax, "percent", "割合の上限")],
    fields: [
      { name: "determinateCount", required: true, description: "この拡張の割合が定まっている進捗表示の件数" }] },
  { id: "cancellation.ownerWindow", title: "キャンセルの受け付け範囲",
    description: "キャンセル要求は所有ウィンドウからだけ受け付け、cancellable な進捗表示だけを対象にする",
    category: "cancellation", pattern: null, examples: [],
    limits: [plLimit("cancellationRuleCount", L.cancellationRuleCount, "count", "キャンセルまわりの規則の件数")],
    fields: [
      { name: "cancelledCount", required: true, description: "この拡張のキャンセル済み進捗表示の件数" }] },
  { id: "cancellation.token", title: "キャンセルトークン",
    description: "タスクにはキャンセル状態と通知の受け付けだけを持つトークンを渡す。キャンセル後に登録した受け手へも通知する",
    category: "cancellation", pattern: "token.onCancellationRequested(listener)",
    examples: [], limits: [],
    fields: [
      { name: "isCancellationRequested", required: true, description: "キャンセルが要求されたか" }] },
  { id: "cancellation.once", title: "キャンセルは1回だけ",
    description: "キャンセル済みの進捗表示への再要求は受け付けず、状態は戻らない。タスク自体の停止は拡張側の責任である。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "cancellation", pattern: null, examples: [],
    limits: [plLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      plLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "delivery.ownerWindow", title: "所有ウィンドウへの配信",
    description: "進捗表示は拡張の所有ウィンドウへだけ知らせる。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery", pattern: null, examples: [],
    limits: [plLimit("deliveryRuleCount", L.deliveryRuleCount, "count", "配信まわりの規則の件数")],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "delivery.failure", title: "配信失敗時の扱い",
    description: "所有ウィンドウが閉じているなど配信で失敗しても、進捗表示の開始・報告・終了はそのまま進む",
    category: "delivery", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "lifecycle.end", title: "タスク終了時の扱い",
    description: "タスクが完了・失敗のどちらで終わっても進捗表示を終了し、枠を空ける。結果や例外はそのまま拡張へ返す",
    category: "lifecycle", pattern: null, examples: [],
    limits: [plLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・片付けまわりの規則の件数")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "無効化・ホスト終了では進捗表示をすべて取り除く。保存はしない",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "lifecycle.ownedOnly", title: "操作できる範囲",
    description: "報告と終了は自分が開始した進捗表示だけを対象にでき、他の拡張の進捗表示を指定すると拒否する",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "進捗表示には progress の宣言が必要で、この参照は workbench.progressLimitInfo とは分離した権限ゲートにし、進捗の情報の参照（workbench.progressInfo）や通知制限の情報の参照（workbench.notificationLimitInfo）とも分離する。タイトル・メッセージ・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "progress", examples: [],
    limits: [plLimit("ruleCount", L.ruleCount, "count", "進捗まわりの規則の件数"),
      plLimit("categoryCount", L.categoryCount, "count", "進捗まわりの分類の件数"),
      plLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      plLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      plLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      plLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      plLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      plLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseProgressInfo", required: true, description: "この拡張が workbench.progressInfo を宣言しているか" },
      { name: "canUseProgressLimitInfo", required: true, description: "この拡張が workbench.progressLimitInfo を宣言しているか" },
      { name: "canReportProgress", required: true, description: "この拡張が progress を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.ownership", title: "所有の分離",
    description: "進捗表示は拡張ごとに分離して保持し、他の拡張の進捗表示を操作する経路は無い。他の拡張の件数や状態はこの情報では返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [] },
];

/** 💡 IDから進捗制限まわりの規則を取り出す。未知のIDは null。 */
export function progressLimitRuleForId(
  id: string,
): ProgressLimitRuleInfo | null {
  return PROGRESS_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
