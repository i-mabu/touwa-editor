// 🧩 応答制限まわりの規則と上限の正本。
// 💡 上限は応答まわりの規則と待ち時間・同時件数・頻度、権限
// 💡 カタログと操作頻度の正本と同じ値を参照して、拡張APIへ返す
// 💡 情報と実際の制限がずれないようにする。参照のみで応答条件や
// 💡 上限は変更できず、他の拡張の状態は返さない。応答の情報とは
// 💡 分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  RESPONSE_CATEGORY_VALUES,
  RESPONSE_LIMITS,
  RESPONSE_RULES,
} from "./response-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 応答制限まわりの上限値。Main 側も同じ値を参照する。 */
export const RESPONSE_LIMIT_LIMITS = {
  ruleCount: RESPONSE_RULES.length,
  categoryCount: RESPONSE_CATEGORY_VALUES.length,
  timeoutCount: RESPONSE_RULES.filter(
    (rule) => rule.category === "timeout",
  ).length,
  pendingCount: RESPONSE_RULES.filter(
    (rule) => rule.category === "pending",
  ).length,
  rateCount: RESPONSE_RULES.filter(
    (rule) => rule.category === "rate",
  ).length,
  cancellationCount: RESPONSE_RULES.filter(
    (rule) => rule.category === "cancellation",
  ).length,
  invokeTimeoutMs: RESPONSE_LIMITS.invokeTimeoutMs,
  languageTimeoutMs: RESPONSE_LIMITS.languageTimeoutMs,
  providedWorkTimeoutMs: RESPONSE_LIMITS.providedWorkTimeoutMs,
  editorRequestTimeoutMs: RESPONSE_LIMITS.editorRequestTimeoutMs,
  quickPickTimeoutMs: RESPONSE_LIMITS.quickPickTimeoutMs,
  inputBoxTimeoutMs: RESPONSE_LIMITS.inputBoxTimeoutMs,
  notificationTimeoutMs: RESPONSE_LIMITS.notificationTimeoutMs,
  pendingEditorRequestsPerExtension:
    RESPONSE_LIMITS.pendingEditorRequestsPerExtension,
  pendingNotificationsPerExtension:
    RESPONSE_LIMITS.pendingNotificationsPerExtension,
  modalPerWindow: 1,
  runningTasksPerExtension: RESPONSE_LIMITS.runningTasksPerExtension,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  editorRequestsPerWindow: RESPONSE_LIMITS.editorRequestsPerWindow,
  editorRequestWindowMs: RESPONSE_LIMITS.editorRequestWindowMs,
  searchesPerWindow: RESPONSE_LIMITS.searchesPerWindow,
  searchWindowMs: RESPONSE_LIMITS.searchWindowMs,
  languageRequestsPerWindow: RESPONSE_LIMITS.languageRequestsPerWindow,
  languageWindowMs: RESPONSE_LIMITS.languageWindowMs,
  providedWorkRequestsPerWindow:
    RESPONSE_LIMITS.providedWorkRequestsPerWindow,
  providedWorkWindowMs: RESPONSE_LIMITS.providedWorkWindowMs,
  watcherEventsPerWindow: RESPONSE_LIMITS.watcherEventsPerWindow,
  watcherWindowMs: RESPONSE_LIMITS.watcherWindowMs,
  webviewMessagesPerWindow: RESPONSE_LIMITS.webviewMessagesPerWindow,
  webviewMessageWindowMs: RESPONSE_LIMITS.webviewMessageWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 応答制限まわりの分類。 */
export type ResponseLimitCategoryId =
  | "timeout" | "pending" | "rate" | "cancellation"
  | "request" | "access";

/** 💡 応答制限まわりの分類の一覧と説明。 */
export const RESPONSE_LIMIT_CATEGORY_VALUES: readonly {
  id: ResponseLimitCategoryId; description: string;
}[] = [
  { id: "timeout", description: "応答を待つ上限時間の扱い" },
  { id: "pending", description: "同時に応答待ち・実行できる件数の扱い" },
  { id: "rate", description: "時間窓あたりの操作・要求の頻度の扱い" },
  { id: "cancellation", description: "打ち切り・失敗・拒否の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと所有・利用可否の扱い" },
];

/** 💡 応答制限まわりの上限1件。単位は count / chars / ms。 */
export interface ResponseLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 応答制限まわりの規則1件の公開情報。 */
export interface ResponseLimitRuleInfo {
  id: string; title: string; description: string;
  category: ResponseLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ResponseLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 応答制限まわりの規則が持つ項目。 */
export const RESPONSE_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（timeout / pending / rate / cancellation / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function rlLimit(name: string, value: number,
  unit: ResponseLimitLimitInfo["unit"],
  description: string): ResponseLimitLimitInfo {
  return { name, value, unit, description };
}
const L = RESPONSE_LIMIT_LIMITS;

/** 💡 応答制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const RESPONSE_LIMIT_RULES:
  readonly ResponseLimitRuleInfo[] = [
  { id: "timeout.invoke", title: "コマンド実行の待ち時間",
    description: "拡張コマンドの実行結果は上限時間だけ待つ。超えた場合は実行失敗として扱い、遅れて届いた結果は捨てる。応答の本文はこの情報では返さない",
    category: "timeout", pattern: "invoke", examples: ["invoke"],
    limits: [rlLimit("invokeTimeoutMs", L.invokeTimeoutMs, "ms", "コマンド実行結果を待つ上限"),
      rlLimit("timeoutCount", L.timeoutCount, "count", "待ち時間まわりの規則の件数")],
    fields: [{ name: "pendingInvokeCount", required: true, description: "この拡張の実行結果待ち件数" }] },
  { id: "timeout.provider", title: "プロバイダー応答の待ち時間",
    description: "言語機能プロバイダーとタスク／デバッグ構成プロバイダーの応答は上限時間だけ待つ。超えたプロバイダーはその要求では除外する",
    category: "timeout", pattern: "provider", examples: [],
    limits: [rlLimit("languageTimeoutMs", L.languageTimeoutMs, "ms", "言語機能プロバイダーの応答待ち上限"),
      rlLimit("providedWorkTimeoutMs", L.providedWorkTimeoutMs, "ms", "提供プロバイダーの応答待ち上限")],
    fields: [] },
  { id: "timeout.editorAndModal", title: "エディター要求とモーダルの待ち時間",
    description: "所有ウィンドウへのエディター・タブ・ワークベンチ要求と、クイックピック・入力ボックス・ボタン付き通知の選択は上限時間だけ待つ。超えた要求は失敗、モーダルと通知はキャンセル（null）として扱う",
    category: "timeout", pattern: "editorRequest / quickPick / inputBox / notification", examples: [],
    limits: [rlLimit("editorRequestTimeoutMs", L.editorRequestTimeoutMs, "ms", "所有ウィンドウへの要求の応答待ち上限"),
      rlLimit("quickPickTimeoutMs", L.quickPickTimeoutMs, "ms", "クイックピックの選択待ち上限"),
      rlLimit("inputBoxTimeoutMs", L.inputBoxTimeoutMs, "ms", "入力ボックスの入力待ち上限"),
      rlLimit("notificationTimeoutMs", L.notificationTimeoutMs, "ms", "ボタン付き通知の選択待ち上限")],
    fields: [{ name: "pendingEditorRequestCount", required: true, description: "この拡張の所有ウィンドウ要求の応答待ち件数" },
      { name: "pendingModalCount", required: true, description: "この拡張のモーダル応答待ち件数" },
      { name: "pendingNotificationCount", required: true, description: "この拡張のボタン付き通知の応答待ち件数" }] },
  { id: "pending.editorRequests", title: "同時応答待ちの上限",
    description: "所有ウィンドウへの要求は拡張ごとに上限件数まで同時に応答待ちにできる。超える要求は拒否する",
    category: "pending", pattern: "editorRequest", examples: [],
    limits: [rlLimit("pendingEditorRequestsPerExtension", L.pendingEditorRequestsPerExtension, "count", "同時に応答待ちにできる所有ウィンドウ要求"),
      rlLimit("pendingCount", L.pendingCount, "count", "同時件数まわりの規則の件数")],
    fields: [] },
  { id: "pending.notificationsAndModal", title: "通知とモーダルの同時上限",
    description: "ボタン付き通知は拡張ごとに上限件数まで同時に選択待ちにできる。クイックピックと入力ボックスは同じモーダル枠を共有し、所有ウィンドウでは同時に1件だけを表示する",
    category: "pending", pattern: "notification / quickPick / inputBox", examples: [],
    limits: [rlLimit("pendingNotificationsPerExtension", L.pendingNotificationsPerExtension, "count", "同時に選択待ちにできるボタン付き通知"),
      rlLimit("modalPerWindow", L.modalPerWindow, "count", "所有ウィンドウで同時に表示するモーダル")],
    fields: [] },
  { id: "pending.runningTasks", title: "同時実行タスクの上限",
    description: "拡張が開始したワークスペースタスクは拡張ごとに上限件数まで同時に実行できる。完了結果は一覧で参照し、この情報では実行中の本文は返さない",
    category: "pending", pattern: "runTask", examples: ["runTask"],
    limits: [rlLimit("runningTasksPerExtension", L.runningTasksPerExtension, "count", "同時に実行できる開始済みタスク")],
    fields: [] },
  { id: "rate.workbenchOperations", title: "ワークベンチ操作の頻度",
    description: "ワークベンチ操作と情報参照は拡張ごとに時間窓あたり上限回数まで。超える操作は拒否する",
    category: "rate", pattern: "workbench", examples: [],
    limits: [rlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間窓あたりのワークベンチ操作"),
      rlLimit("operationWindowMs", L.operationWindowMs, "ms", "頻度を数える時間窓"),
      rlLimit("rateCount", L.rateCount, "count", "頻度まわりの規則の件数")],
    fields: [] },
  { id: "rate.editorRequests", title: "エディター要求の頻度",
    description: "エディター・タブ操作の要求は拡張ごとに時間窓あたり上限回数まで。超える要求は拒否する",
    category: "rate", pattern: "editorRequest", examples: [],
    limits: [rlLimit("editorRequestsPerWindow", L.editorRequestsPerWindow, "count", "時間窓あたりのエディター要求"),
      rlLimit("editorRequestWindowMs", L.editorRequestWindowMs, "ms", "頻度を数える時間窓")],
    fields: [] },
  { id: "rate.searchAndLanguage", title: "検索と言語要求の頻度",
    description: "ワークスペース検索と言語機能の要求は拡張ごとに時間窓あたり上限回数まで。超える要求は拒否または除外する",
    category: "rate", pattern: "search / languages", examples: [],
    limits: [rlLimit("searchesPerWindow", L.searchesPerWindow, "count", "時間窓あたりのワークスペース検索"),
      rlLimit("searchWindowMs", L.searchWindowMs, "ms", "検索の頻度を数える時間窓"),
      rlLimit("languageRequestsPerWindow", L.languageRequestsPerWindow, "count", "時間窓あたりの言語機能の要求"),
      rlLimit("languageWindowMs", L.languageWindowMs, "ms", "言語要求の頻度を数える時間窓")],
    fields: [] },
  { id: "rate.providedAndEvents", title: "提供取得とイベントの頻度",
    description: "提供タスク／デバッグ構成の取得、ファイル監視イベント、Webview メッセージは時間窓あたり上限件数までで頭打ちにする",
    category: "rate", pattern: "provided / watcher / webview", examples: [],
    limits: [rlLimit("providedWorkRequestsPerWindow", L.providedWorkRequestsPerWindow, "count", "時間窓あたりの提供取得"),
      rlLimit("providedWorkWindowMs", L.providedWorkWindowMs, "ms", "提供取得の頻度を数える時間窓"),
      rlLimit("watcherEventsPerWindow", L.watcherEventsPerWindow, "count", "監視ごとに時間窓あたり届けるイベント"),
      rlLimit("watcherWindowMs", L.watcherWindowMs, "ms", "監視イベントの頻度を数える時間窓"),
      rlLimit("webviewMessagesPerWindow", L.webviewMessagesPerWindow, "count", "時間窓あたりの Webview メッセージ"),
      rlLimit("webviewMessageWindowMs", L.webviewMessageWindowMs, "ms", "Webview メッセージの頻度を数える時間窓")],
    fields: [] },
  { id: "cancellation.disableAndHostExit", title: "無効化とホスト終了での打ち切り",
    description: "無効化・ホスト終了では応答待ちの要求・モーダル・ボタン付き通知を打ち切り、モーダルと通知はキャンセルとして閉じる。ホストが終了したら実行結果待ちはすべて失敗として扱い、実行中一覧から外す",
    category: "cancellation", pattern: "disable", examples: [],
    limits: [rlLimit("cancellationCount", L.cancellationCount, "count", "打ち切りまわりの規則の件数")],
    fields: [{ name: "ready", required: true, description: "activate が完了して実行可能か" }] },
  { id: "cancellation.workspaceAndInvalid", title: "ワークスペース切替と不正な応答",
    description: "拡張起動後にワークスペースが切り替わっていたら、所有ウィンドウへの要求やワークベンチ操作は行わず拒否する。所有ウィンドウやプロバイダーの応答は Main 側で形・件数・文字数を検証し、不正な応答は落とすか要求を失敗として扱う",
    category: "cancellation", pattern: "workspace", examples: [],
    limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [rlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      rlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "responseLimitInfo.getAll(options?)",
    examples: [],
    limits: [rlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      rlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.selfOnly", title: "自身の状態と件数だけを返す",
    description: "この情報ではこの拡張自身の応答待ち状態と宣言・登録の件数だけを返し、応答の本文・他の拡張の状態は返さない。この参照は workbench.responseLimitInfo とは分離した権限ゲートにし、応答の情報の参照（workbench.responseInfo）や起動制限の情報の参照（workbench.startupLimitInfo）とも分離する",
    category: "access",
    pattern: "workbench.responseInfo / workbench.responseLimitInfo",
    examples: [],
    limits: [rlLimit("ruleCount", L.ruleCount, "count", "応答まわりの規則の件数"),
      rlLimit("categoryCount", L.categoryCount, "count", "応答まわりの分類の件数"),
      rlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseResponseInfo", required: true, description: "この拡張が workbench.responseInfo を宣言しているか" },
      { name: "canUseResponseLimitInfo", required: true, description: "この拡張が workbench.responseLimitInfo を宣言しているか" }] },
  { id: "access.readOnly", title: "参照のみで応答条件は変更できない",
    description: "この情報は参照のみで、応答条件・上限・権限の変更はできない。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [], fields: [] },
];

/** 💡 IDから応答制限まわりの規則を取り出す。未知のIDは null。 */
export function responseLimitRuleForId(
  id: string,
): ResponseLimitRuleInfo | null {
  return RESPONSE_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
