// 🧩 拡張ホストの応答制限まわりの規則と上限の正本。
// 💡 上限値は有効化・表示・エディター・ワークベンチの各正本と同じ値を
// 💡 参照し、言語・提供・監視の頻度と待ち時間はここを正本として
// 💡 Main 側も同じ値を参照する。返す情報と実際の制限をずらさない。
// 💡 参照のみで応答条件や上限は変更できない。

import { ACTIVATION_LIMITS } from "./activation-info.ts";
import { DISPLAY_LIMITS } from "./display-info.ts";
import { EDITOR_TAB_LIMITS } from "./editor-tab-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 言語・提供・監視まわりの応答上限の正本。Main 側も同じ値を参照する。 */
const RESPONSE_OWN_LIMITS = {
  languageRequestsPerWindow: 200,
  languageWindowMs: 10_000,
  languageTimeoutMs: 5_000,
  providedWorkRequestsPerWindow: 20,
  providedWorkWindowMs: 10_000,
  providedWorkTimeoutMs: 5_000,
  watcherEventsPerWindow: 100,
  watcherWindowMs: 10_000,
} as const;

/** 💡 応答制限まわりの上限値。各正本と同じ値を参照する。 */
export const RESPONSE_LIMITS = {
  invokeTimeoutMs: ACTIVATION_LIMITS.invokeTimeoutMs,
  languageTimeoutMs: RESPONSE_OWN_LIMITS.languageTimeoutMs,
  providedWorkTimeoutMs: RESPONSE_OWN_LIMITS.providedWorkTimeoutMs,
  editorRequestTimeoutMs: EDITOR_TAB_LIMITS.requestTimeoutMs,
  quickPickTimeoutMs: DISPLAY_LIMITS.quickPickTimeoutMs,
  inputBoxTimeoutMs: DISPLAY_LIMITS.inputBoxTimeoutMs,
  notificationTimeoutMs: DISPLAY_LIMITS.notificationTimeoutMs,
  pendingEditorRequestsPerExtension: EDITOR_TAB_LIMITS.pendingRequestsPerExtension,
  pendingNotificationsPerExtension: DISPLAY_LIMITS.pendingNotificationsPerExtension,
  runningTasksPerExtension: WORKBENCH_LIMITS.runningTasksPerExtension,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  editorRequestsPerWindow: EDITOR_TAB_LIMITS.requestsPerWindow,
  editorRequestWindowMs: EDITOR_TAB_LIMITS.requestWindowMs,
  searchesPerWindow: WORKBENCH_LIMITS.searchesPerWindow,
  searchWindowMs: WORKBENCH_LIMITS.searchWindowMs,
  languageRequestsPerWindow: RESPONSE_OWN_LIMITS.languageRequestsPerWindow,
  languageWindowMs: RESPONSE_OWN_LIMITS.languageWindowMs,
  providedWorkRequestsPerWindow: RESPONSE_OWN_LIMITS.providedWorkRequestsPerWindow,
  providedWorkWindowMs: RESPONSE_OWN_LIMITS.providedWorkWindowMs,
  watcherEventsPerWindow: RESPONSE_OWN_LIMITS.watcherEventsPerWindow,
  watcherWindowMs: RESPONSE_OWN_LIMITS.watcherWindowMs,
  webviewMessagesPerWindow: DISPLAY_LIMITS.webviewMessagesPerWindow,
  webviewMessageWindowMs: DISPLAY_LIMITS.webviewMessageWindowMs,
} as const;

/** 💡 応答制限まわりの分類。 */
export type ResponseCategoryId =
  | "timeout"
  | "pending"
  | "rate"
  | "cancellation";

/** 💡 応答制限まわりの分類の一覧と説明。 */
export const RESPONSE_CATEGORY_VALUES: readonly {
  id: ResponseCategoryId;
  description: string;
}[] = [
  { id: "timeout", description: "応答を待つ上限時間" },
  { id: "pending", description: "同時に応答待ち・実行できる件数" },
  { id: "rate", description: "時間窓あたりの操作・要求の頻度" },
  { id: "cancellation", description: "打ち切り・失敗・拒否の扱い" },
];

/** 💡 応答制限まわりの上限1件。単位は ms / count のいずれか。 */
export interface ResponseLimitInfo {
  name: string;
  value: number;
  unit: "ms" | "count";
  description: string;
}

/** 💡 応答制限まわりの規則1件の公開情報。 */
export interface ResponseRuleInfo {
  id: string;
  title: string;
  description: string;
  category: ResponseCategoryId;
  pattern: string | null;
  examples: string[];
  limits: ResponseLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 応答制限まわりの規則が持つ項目。 */
export const RESPONSE_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（timeout / pending / rate / cancellation）",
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
  unit: ResponseLimitInfo["unit"],
  description: string,
): ResponseLimitInfo {
  return { name, value, unit, description };
}

/** 💡 応答制限まわりの規則の一覧。各正本の上限と同じ値を参照する。 */
export const RESPONSE_RULES: readonly ResponseRuleInfo[] = [
  {
    id: "timeout.invoke",
    title: "コマンド実行の待ち時間",
    description:
      "拡張コマンドの実行結果は上限時間だけ待つ。超えた場合は実行失敗として扱い、遅れて届いた結果は捨てる",
    category: "timeout",
    pattern: "invoke",
    examples: [],
    limits: [
      limit("invokeTimeoutMs", ACTIVATION_LIMITS.invokeTimeoutMs, "ms", "コマンド実行結果を待つ上限"),
    ],
    fields: [
      { name: "pendingInvokeCount", required: true, description: "この拡張の実行結果待ち件数" },
    ],
  },
  {
    id: "timeout.provider",
    title: "プロバイダー応答の待ち時間",
    description:
      "言語機能プロバイダーとタスク／デバッグ構成プロバイダーの応答は上限時間だけ待つ。超えたプロバイダーはその要求では除外する",
    category: "timeout",
    pattern: "provider",
    examples: [],
    limits: [
      limit("languageTimeoutMs", RESPONSE_OWN_LIMITS.languageTimeoutMs, "ms", "言語機能プロバイダーの応答待ち上限"),
      limit("providedWorkTimeoutMs", RESPONSE_OWN_LIMITS.providedWorkTimeoutMs, "ms", "提供プロバイダーの応答待ち上限"),
    ],
    fields: [],
  },
  {
    id: "timeout.editorRequest",
    title: "エディター要求の待ち時間",
    description:
      "所有ウィンドウへのエディター・タブ・ワークベンチ要求の応答は上限時間だけ待つ。超えた要求は失敗として扱う",
    category: "timeout",
    pattern: "editorRequest",
    examples: [],
    limits: [
      limit("editorRequestTimeoutMs", EDITOR_TAB_LIMITS.requestTimeoutMs, "ms", "所有ウィンドウへの要求の応答待ち上限"),
    ],
    fields: [
      { name: "pendingEditorRequestCount", required: true, description: "この拡張の所有ウィンドウ要求の応答待ち件数" },
    ],
  },
  {
    id: "timeout.modal",
    title: "モーダルと通知ボタンの待ち時間",
    description:
      "クイックピック・入力ボックス・ボタン付き通知の選択は上限時間だけ待つ。超えた場合はキャンセル（null）として閉じる",
    category: "timeout",
    pattern: "quickPick / inputBox / notification",
    examples: [],
    limits: [
      limit("quickPickTimeoutMs", DISPLAY_LIMITS.quickPickTimeoutMs, "ms", "クイックピックの選択待ち上限"),
      limit("inputBoxTimeoutMs", DISPLAY_LIMITS.inputBoxTimeoutMs, "ms", "入力ボックスの入力待ち上限"),
      limit("notificationTimeoutMs", DISPLAY_LIMITS.notificationTimeoutMs, "ms", "ボタン付き通知の選択待ち上限"),
    ],
    fields: [
      { name: "pendingModalCount", required: true, description: "この拡張のモーダル応答待ち件数" },
      { name: "pendingNotificationCount", required: true, description: "この拡張のボタン付き通知の応答待ち件数" },
    ],
  },
  {
    id: "pending.editorRequests",
    title: "同時応答待ちの上限",
    description:
      "所有ウィンドウへの要求は拡張ごとに上限件数まで同時に応答待ちにできる。超える要求は拒否する",
    category: "pending",
    pattern: "editorRequest",
    examples: [],
    limits: [
      limit("pendingEditorRequestsPerExtension", EDITOR_TAB_LIMITS.pendingRequestsPerExtension, "count", "同時に応答待ちにできる所有ウィンドウ要求"),
    ],
    fields: [],
  },
  {
    id: "pending.notifications",
    title: "ボタン付き通知の同時上限",
    description:
      "ボタン付き通知は拡張ごとに上限件数まで同時に選択待ちにできる。超える通知は拒否する",
    category: "pending",
    pattern: "notification",
    examples: [],
    limits: [
      limit("pendingNotificationsPerExtension", DISPLAY_LIMITS.pendingNotificationsPerExtension, "count", "同時に選択待ちにできるボタン付き通知"),
    ],
    fields: [],
  },
  {
    id: "pending.modalSingle",
    title: "モーダルは同時に1件",
    description:
      "クイックピックと入力ボックスは同じモーダル枠を共有し、所有ウィンドウでは同時に1件だけを表示する",
    category: "pending",
    pattern: "quickPick / inputBox",
    examples: [],
    limits: [
      limit("modalPerWindow", 1, "count", "所有ウィンドウで同時に表示するモーダル"),
    ],
    fields: [],
  },
  {
    id: "pending.runningTasks",
    title: "同時実行タスクの上限",
    description:
      "拡張が開始したワークスペースタスクは拡張ごとに上限件数まで同時に実行できる。完了結果は一覧で参照する",
    category: "pending",
    pattern: "runTask",
    examples: [],
    limits: [
      limit("runningTasksPerExtension", WORKBENCH_LIMITS.runningTasksPerExtension, "count", "同時に実行できる開始済みタスク"),
    ],
    fields: [],
  },
  {
    id: "rate.workbenchOperations",
    title: "ワークベンチ操作の頻度",
    description:
      "ワークベンチ操作と情報参照は拡張ごとに時間窓あたり上限回数まで。超える操作は拒否する",
    category: "rate",
    pattern: "workbench",
    examples: [],
    limits: [
      limit("operationsPerWindow", WORKBENCH_LIMITS.operationsPerWindow, "count", "時間窓あたりのワークベンチ操作"),
      limit("operationWindowMs", WORKBENCH_LIMITS.operationWindowMs, "ms", "頻度を数える時間窓"),
    ],
    fields: [],
  },
  {
    id: "rate.editorRequests",
    title: "エディター要求の頻度",
    description:
      "エディター・タブ操作の要求は拡張ごとに時間窓あたり上限回数まで。超える要求は拒否する",
    category: "rate",
    pattern: "editorRequest",
    examples: [],
    limits: [
      limit("editorRequestsPerWindow", EDITOR_TAB_LIMITS.requestsPerWindow, "count", "時間窓あたりのエディター要求"),
      limit("editorRequestWindowMs", EDITOR_TAB_LIMITS.requestWindowMs, "ms", "頻度を数える時間窓"),
    ],
    fields: [],
  },
  {
    id: "rate.searchAndLanguage",
    title: "検索と言語要求の頻度",
    description:
      "ワークスペース検索と言語機能の要求は拡張ごとに時間窓あたり上限回数まで。超える要求は拒否または除外する",
    category: "rate",
    pattern: "search / languages",
    examples: [],
    limits: [
      limit("searchesPerWindow", WORKBENCH_LIMITS.searchesPerWindow, "count", "時間窓あたりのワークスペース検索"),
      limit("searchWindowMs", WORKBENCH_LIMITS.searchWindowMs, "ms", "検索の頻度を数える時間窓"),
      limit("languageRequestsPerWindow", RESPONSE_OWN_LIMITS.languageRequestsPerWindow, "count", "時間窓あたりの言語機能の要求"),
      limit("languageWindowMs", RESPONSE_OWN_LIMITS.languageWindowMs, "ms", "言語要求の頻度を数える時間窓"),
    ],
    fields: [],
  },
  {
    id: "rate.providedAndEvents",
    title: "提供取得とイベントの頻度",
    description:
      "提供タスク／デバッグ構成の取得、ファイル監視イベント、Webview メッセージは時間窓あたり上限件数までで頭打ちにする",
    category: "rate",
    pattern: "provided / watcher / webview",
    examples: [],
    limits: [
      limit("providedWorkRequestsPerWindow", RESPONSE_OWN_LIMITS.providedWorkRequestsPerWindow, "count", "時間窓あたりの提供取得"),
      limit("providedWorkWindowMs", RESPONSE_OWN_LIMITS.providedWorkWindowMs, "ms", "提供取得の頻度を数える時間窓"),
      limit("watcherEventsPerWindow", RESPONSE_OWN_LIMITS.watcherEventsPerWindow, "count", "監視ごとに時間窓あたり届けるイベント"),
      limit("watcherWindowMs", RESPONSE_OWN_LIMITS.watcherWindowMs, "ms", "監視イベントの頻度を数える時間窓"),
      limit("webviewMessagesPerWindow", DISPLAY_LIMITS.webviewMessagesPerWindow, "count", "時間窓あたりの Webview メッセージ"),
      limit("webviewMessageWindowMs", DISPLAY_LIMITS.webviewMessageWindowMs, "ms", "Webview メッセージの頻度を数える時間窓"),
    ],
    fields: [],
  },
  {
    id: "cancellation.disable",
    title: "無効化での打ち切り",
    description:
      "無効化・ホスト終了では応答待ちの要求・モーダル・ボタン付き通知を打ち切り、モーダルと通知はキャンセルとして閉じる",
    category: "cancellation",
    pattern: "disable",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "cancellation.hostExit",
    title: "ホスト終了での失敗",
    description:
      "ホストが終了したら実行結果待ちはすべて失敗として扱い、実行中一覧から外す。直近のエラーは保持する",
    category: "cancellation",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
    ],
  },
  {
    id: "cancellation.workspaceSwitch",
    title: "ワークスペース切替での拒否",
    description:
      "拡張起動後にワークスペースが切り替わっていたら、所有ウィンドウへの要求やワークベンチ操作は行わず拒否する",
    category: "cancellation",
    pattern: "workspace",
    examples: [],
    limits: [],
    fields: [
      { name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
    ],
  },
  {
    id: "cancellation.invalidResult",
    title: "不正な応答の除外",
    description:
      "所有ウィンドウやプロバイダーの応答は Main 側で形・件数・文字数を検証し、不正な応答は落とすか要求を失敗として扱う",
    category: "cancellation",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
];

/** 💡 IDから応答制限まわりの規則を取り出す。未知のIDは null。 */
export function responseRuleForId(id: string): ResponseRuleInfo | null {
  return RESPONSE_RULES.find((rule) => rule.id === id) ?? null;
}
