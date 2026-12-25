// 🖥️ 表示制限まわりの規則と上限の正本。
// 💡 上限は表示系、ワークベンチ操作、権限カタログの正本と
// 💡 同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、
// 💡 表示本文・候補・入力値・他の拡張の状態は返さない。
// 💡 表示の情報とは分離した権限ゲートにする。

import { DISPLAY_LIMITS, DISPLAY_SURFACES } from "./display-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 表示制限まわりの上限値。Main 側も同じ値を参照する。 */
export const DISPLAY_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  messageRuleCount: 2,
  panelRuleCount: 5,
  barRuleCount: 1,
  modalRuleCount: 4,
  indicatorRuleCount: 1,
  accessRuleCount: 3,
  displayInfoSurfaceCount: DISPLAY_SURFACES.length,
  ...DISPLAY_LIMITS,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 表示制限まわりの分類。 */
export type DisplayLimitCategoryId =
  | "message" | "panel" | "bar" | "modal"
  | "indicator" | "access";

/** 💡 表示制限まわりの分類の一覧と説明。 */
export const DISPLAY_LIMIT_CATEGORY_VALUES: readonly {
  id: DisplayLimitCategoryId; description: string;
}[] = [
  { id: "message", description: "通知の本文・ボタン・同時表示の上限の扱い" },
  { id: "panel", description: "出力・ツリービュー・Webview の上限の扱い" },
  { id: "bar", description: "ステータスバー項目の上限の扱い" },
  { id: "modal", description: "クイックピック・入力ボックスの上限の扱い" },
  { id: "indicator", description: "進捗表示の上限の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 表示制限まわりの上限1件。単位は count / chars / ms / depth。 */
export interface DisplayLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms" | "depth";
  description: string;
}

/** 💡 表示制限まわりの規則1件の公開情報。 */
export interface DisplayLimitRuleInfo {
  id: string; title: string; description: string;
  category: DisplayLimitCategoryId; pattern: string | null;
  examples: string[]; limits: DisplayLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 表示制限まわりの規則が持つ項目。 */
export const DISPLAY_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（message / panel / bar / modal / indicator / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function dlLimit(name: string, value: number,
  unit: DisplayLimitLimitInfo["unit"],
  description: string): DisplayLimitLimitInfo {
  return { name, value, unit, description };
}
const L = DISPLAY_LIMIT_LIMITS;

/** 💡 表示制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const DISPLAY_LIMIT_RULES:
  readonly DisplayLimitRuleInfo[] = [
  { id: "message.notificationText", title: "通知の本文とボタンの上限",
    description: "通知の本文は上限文字までで制御文字を除き、ボタンは上限個数まで、各ボタンの表示名は上限文字までを受け付ける。本文と表示名はこの情報へ返さない",
    category: "message", pattern: "message / actions", examples: [],
    limits: [dlLimit("notificationMessageChars", L.notificationMessageChars, "chars", "通知の本文の長さ"),
      dlLimit("notificationActions", L.notificationActions, "count", "通知のボタンの個数"),
      dlLimit("notificationActionTitleChars", L.notificationActionTitleChars, "chars", "通知のボタンの表示名の長さ"),
      dlLimit("messageRuleCount", L.messageRuleCount, "count", "通知まわりの規則の件数")],
    fields: [] },
  { id: "message.notificationPending", title: "ボタン付き通知の同時表示と期限",
    description: "ボタン付き通知は拡張ごとに上限件数まで同時に表示でき、期限を過ぎたものは閉じたものとして扱う。この情報では現在の件数と残り件数だけを返す",
    category: "message", pattern: null, examples: [],
    limits: [dlLimit("pendingNotificationsPerExtension", L.pendingNotificationsPerExtension, "count", "ボタン付き通知の同時表示（拡張ごと）"),
      dlLimit("notificationTimeoutMs", L.notificationTimeoutMs, "ms", "ボタン付き通知を閉じたものとして扱うまでの時間")],
    fields: [{ name: "pendingNotificationCount", required: true, description: "この拡張のボタン付き通知の件数" }] },
  { id: "panel.outputChannels", title: "出力チャンネルの件数と名前の上限",
    description: "出力チャンネルは拡張ごとに上限件数まで作成でき、名前は上限文字までを受け付ける。名前はこの情報へ返さない",
    category: "panel", pattern: "createOutputChannel(name)", examples: [],
    limits: [dlLimit("outputChannelsPerExtension", L.outputChannelsPerExtension, "count", "出力チャンネルの件数（拡張ごと）"),
      dlLimit("outputNameChars", L.outputNameChars, "chars", "出力チャンネル名の長さ"),
      dlLimit("panelRuleCount", L.panelRuleCount, "count", "パネルまわりの規則の件数")],
    fields: [{ name: "outputChannelCount", required: true, description: "この拡張の出力チャンネルの件数" }] },
  { id: "panel.outputText", title: "出力本文の書き込みと保持の上限",
    description: "出力への1回の書き込みは上限文字までで、保持する本文は上限文字までとし、超えた分は古い行から落とす。本文はこの情報へ返さない",
    category: "panel", pattern: "append / appendLine", examples: [],
    limits: [dlLimit("outputAppendChars", L.outputAppendChars, "chars", "出力への1回の書き込みの長さ"),
      dlLimit("outputRetainedChars", L.outputRetainedChars, "chars", "出力で保持する本文の長さ")],
    fields: [] },
  { id: "panel.treeViews", title: "ツリービューの件数と項目の上限",
    description: "ツリービューは拡張ごとに上限件数まで作成でき、題名は上限文字まで、項目は合計上限件数まで、入れ子は上限の深さまでを受け付ける。題名と項目はこの情報へ返さない",
    category: "panel", pattern: "createTreeView(title, items)", examples: [],
    limits: [dlLimit("treeViewsPerExtension", L.treeViewsPerExtension, "count", "ツリービューの件数（拡張ごと）"),
      dlLimit("treeTitleChars", L.treeTitleChars, "chars", "ツリービューの題名の長さ"),
      dlLimit("treeItems", L.treeItems, "count", "ツリービューの項目の合計件数"),
      dlLimit("treeDepth", L.treeDepth, "depth", "ツリービューの入れ子の深さ")],
    fields: [{ name: "treeViewCount", required: true, description: "この拡張のツリービューの件数" }] },
  { id: "panel.treeText", title: "ツリー項目の文字と引数の上限",
    description: "ツリー項目の表示名・説明・ツールチップはそれぞれ上限文字まで、コマンド引数は上限個数までで文字列の引数は上限文字までを受け付ける。表示文字列と引数の値はこの情報へ返さない",
    category: "panel", pattern: "label / description / tooltip / commandArgs", examples: [],
    limits: [dlLimit("treeLabelChars", L.treeLabelChars, "chars", "ツリー項目の表示名の長さ"),
      dlLimit("treeDescriptionChars", L.treeDescriptionChars, "chars", "ツリー項目の説明の長さ"),
      dlLimit("treeTooltipChars", L.treeTooltipChars, "chars", "ツリー項目のツールチップの長さ"),
      dlLimit("treeCommandArgs", L.treeCommandArgs, "count", "ツリー項目のコマンド引数の個数"),
      dlLimit("treeCommandArgChars", L.treeCommandArgChars, "chars", "ツリー項目の文字列引数の長さ")],
    fields: [] },
  { id: "panel.webviews", title: "Webview パネルとメッセージの上限",
    description: "Webview パネルは拡張ごとに上限件数まで作成でき、題名とHTML本文は上限文字まで、双方向メッセージは文字数・入れ子の深さ・キーの個数・時間枠あたりの件数に上限がある。題名・HTML・メッセージ本文はこの情報へ返さない",
    category: "panel", pattern: "createWebviewPanel(title, html)", examples: [],
    limits: [dlLimit("webviewPanelsPerExtension", L.webviewPanelsPerExtension, "count", "Webview パネルの件数（拡張ごと）"),
      dlLimit("webviewTitleChars", L.webviewTitleChars, "chars", "Webview パネルの題名の長さ"),
      dlLimit("webviewHtmlChars", L.webviewHtmlChars, "chars", "Webview のHTML本文の長さ"),
      dlLimit("webviewMessageChars", L.webviewMessageChars, "chars", "Webview メッセージの長さ"),
      dlLimit("webviewMessageDepth", L.webviewMessageDepth, "depth", "Webview メッセージの入れ子の深さ"),
      dlLimit("webviewMessageKeys", L.webviewMessageKeys, "count", "Webview メッセージのキーの個数"),
      dlLimit("webviewMessagesPerWindow", L.webviewMessagesPerWindow, "count", "時間枠あたりの Webview メッセージ"),
      dlLimit("webviewMessageWindowMs", L.webviewMessageWindowMs, "ms", "Webview メッセージ上限の時間枠")],
    fields: [{ name: "webviewPanelCount", required: true, description: "この拡張の Webview パネルの件数" }] },
  { id: "bar.statusBar", title: "ステータスバー項目の上限",
    description: "ステータスバー項目は拡張ごとに上限件数まで作成でき、表示文字とツールチップはそれぞれ上限文字までを受け付ける。表示文字列とツールチップはこの情報へ返さない",
    category: "bar", pattern: "createStatusBarItem(text)", examples: [],
    limits: [dlLimit("statusBarItemsPerExtension", L.statusBarItemsPerExtension, "count", "ステータスバー項目の件数（拡張ごと）"),
      dlLimit("statusBarTextChars", L.statusBarTextChars, "chars", "ステータスバー項目の表示文字の長さ"),
      dlLimit("statusBarTooltipChars", L.statusBarTooltipChars, "chars", "ステータスバー項目のツールチップの長さ"),
      dlLimit("barRuleCount", L.barRuleCount, "count", "ステータスバーまわりの規則の件数")],
    fields: [{ name: "statusBarItemCount", required: true, description: "この拡張のステータスバー項目の件数" }] },
  { id: "modal.quickPickItems", title: "クイックピック候補の上限",
    description: "クイックピックの候補は上限件数までで、表示名・説明・詳細・入力欄の案内・文字列の値はそれぞれ上限文字までを受け付ける。候補の表示文字列と値はこの情報へ返さない",
    category: "modal", pattern: "showQuickPick(items, options?)", examples: [],
    limits: [dlLimit("quickPickItems", L.quickPickItems, "count", "クイックピック候補の件数"),
      dlLimit("quickPickLabelChars", L.quickPickLabelChars, "chars", "クイックピック候補の表示名の長さ"),
      dlLimit("quickPickDescriptionChars", L.quickPickDescriptionChars, "chars", "クイックピック候補の説明の長さ"),
      dlLimit("quickPickDetailChars", L.quickPickDetailChars, "chars", "クイックピック候補の詳細の長さ"),
      dlLimit("quickPickPlaceHolderChars", L.quickPickPlaceHolderChars, "chars", "クイックピックの入力欄の案内の長さ"),
      dlLimit("quickPickValueChars", L.quickPickValueChars, "chars", "クイックピック候補の文字列の値の長さ"),
      dlLimit("modalRuleCount", L.modalRuleCount, "count", "モーダルまわりの規則の件数")],
    fields: [] },
  { id: "modal.quickPickPending", title: "クイックピックの応答待ちと期限",
    description: "クイックピックは拡張ごとに同時に1件だけ応答待ちにでき、期限を過ぎたものは取り消しとして扱う。この情報では応答待ちの有無だけを返す",
    category: "modal", pattern: null, examples: [],
    limits: [dlLimit("quickPickTimeoutMs", L.quickPickTimeoutMs, "ms", "クイックピックを取り消しとして扱うまでの時間")],
    fields: [{ name: "pendingQuickPickCount", required: true, description: "この拡張の応答待ちクイックピックの件数" }] },
  { id: "modal.inputBoxText", title: "入力ボックスの文字の上限",
    description: "入力ボックスの案内・入力欄の案内・初期値・確定できる入力はそれぞれ上限文字までを受け付ける。初期値と入力結果はこの情報へ返さない",
    category: "modal", pattern: "showInputBox(options?)", examples: [],
    limits: [dlLimit("inputBoxPromptChars", L.inputBoxPromptChars, "chars", "入力ボックスの案内の長さ"),
      dlLimit("inputBoxPlaceHolderChars", L.inputBoxPlaceHolderChars, "chars", "入力ボックスの入力欄の案内の長さ"),
      dlLimit("inputBoxInitialValueChars", L.inputBoxInitialValueChars, "chars", "入力ボックスの初期値の長さ"),
      dlLimit("inputBoxResultChars", L.inputBoxResultChars, "chars", "入力ボックスで確定できる入力の長さ")],
    fields: [] },
  { id: "modal.inputBoxPending", title: "入力ボックスの応答待ちと期限",
    description: "入力ボックスは拡張ごとに同時に1件だけ応答待ちにでき、期限を過ぎたものは取り消しとして扱う。この情報では応答待ちの有無だけを返す",
    category: "modal", pattern: null, examples: [],
    limits: [dlLimit("inputBoxTimeoutMs", L.inputBoxTimeoutMs, "ms", "入力ボックスを取り消しとして扱うまでの時間")],
    fields: [{ name: "pendingInputBoxCount", required: true, description: "この拡張の応答待ち入力ボックスの件数" }] },
  { id: "indicator.progress", title: "進捗表示の上限",
    description: "進捗表示は拡張ごとに上限件数まで同時に表示でき、題名と進捗メッセージはそれぞれ上限文字までを受け付ける。題名とメッセージはこの情報へ返さない",
    category: "indicator", pattern: "withProgress(options, task)", examples: [],
    limits: [dlLimit("progressItemsPerExtension", L.progressItemsPerExtension, "count", "進捗表示の同時表示（拡張ごと）"),
      dlLimit("progressTitleChars", L.progressTitleChars, "chars", "進捗表示の題名の長さ"),
      dlLimit("progressMessageChars", L.progressMessageChars, "chars", "進捗メッセージの長さ"),
      dlLimit("indicatorRuleCount", L.indicatorRuleCount, "count", "進捗表示まわりの規則の件数")],
    fields: [{ name: "progressItemCount", required: true, description: "この拡張の進捗表示の件数" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると通知・出力チャンネル・ステータスバー項目・進捗表示・ツリービュー・Webview パネルはすべて消え、応答待ちのクイックピックと入力ボックスは取り消しとして扱う。再度有効化したときに activate で作り直す必要がある",
    category: "access", pattern: null, examples: [],
    limits: [dlLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "通知には notifications、出力には output、ステータスバーには statusbar、クイックピックには quickpick、入力ボックスには inputbox、進捗には progress、ツリービューには treeview、Webview には webview の宣言が必要で、この参照は workbench.displayLimitInfo とは分離した権限ゲートにし、表示の情報の参照（workbench.displayInfo）とも分離する。表示本文・候補・入力値・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、表示の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "notifications / output / statusbar / quickpick / inputbox / progress / treeview / webview", examples: [],
    limits: [dlLimit("ruleCount", L.ruleCount, "count", "表示制限まわりの規則の件数"),
      dlLimit("categoryCount", L.categoryCount, "count", "表示制限まわりの分類の件数"),
      dlLimit("displayInfoSurfaceCount", L.displayInfoSurfaceCount, "count", "表示系の件数"),
      dlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      dlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      dlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      dlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      dlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseDisplayInfo", required: true, description: "この拡張が workbench.displayInfo を宣言しているか" },
      { name: "canUseDisplayLimitInfo", required: true, description: "この拡張が workbench.displayLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "表示系は拡張ごとに分離し、自分の通知・出力チャンネル・ステータスバー項目・進捗表示・ツリービュー・Webview パネルだけを操作できる。未知のフィールドは黙って無視せず拒否し、表示の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、表示本文・候補・入力値・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから表示制限まわりの規則を取り出す。未知のIDは null。 */
export function displayLimitRuleForId(
  id: string,
): DisplayLimitRuleInfo | null {
  return DISPLAY_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
