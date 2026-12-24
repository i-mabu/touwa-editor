// 🖥️ 通知・出力チャンネルなど表示系の上限と形式の正本。
// 💡 Main 側の上限判定もここの値を参照し、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで表示は行わない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 表示系の上限値。Main 側の検証はすべてこの値を正本にする。 */
export const DISPLAY_LIMITS = {
  notificationMessageChars: 1000,
  notificationActions: 4,
  notificationActionTitleChars: 64,
  pendingNotificationsPerExtension: 4,
  notificationTimeoutMs: 120_000,
  outputChannelsPerExtension: 4,
  outputNameChars: 64,
  outputAppendChars: 10_000,
  outputRetainedChars: 50_000,
  statusBarItemsPerExtension: 4,
  statusBarTextChars: 128,
  statusBarTooltipChars: 256,
  quickPickItems: 200,
  quickPickLabelChars: 128,
  quickPickDescriptionChars: 256,
  quickPickDetailChars: 512,
  quickPickPlaceHolderChars: 128,
  quickPickValueChars: 1024,
  quickPickTimeoutMs: 120_000,
  inputBoxPromptChars: 128,
  inputBoxPlaceHolderChars: 128,
  inputBoxInitialValueChars: 1024,
  inputBoxResultChars: 4096,
  inputBoxTimeoutMs: 120_000,
  progressItemsPerExtension: 4,
  progressTitleChars: 128,
  progressMessageChars: 256,
  treeViewsPerExtension: 4,
  treeTitleChars: 64,
  treeItems: 500,
  treeDepth: 8,
  treeLabelChars: 128,
  treeDescriptionChars: 256,
  treeTooltipChars: 256,
  treeCommandArgs: 8,
  treeCommandArgChars: 1024,
  webviewPanelsPerExtension: 4,
  webviewTitleChars: 64,
  webviewHtmlChars: 262_144,
  webviewMessageChars: 65_536,
  webviewMessageDepth: 8,
  webviewMessageKeys: 256,
  webviewMessagesPerWindow: 100,
  webviewMessageWindowMs: 10_000,
} as const;

/** 💡 表示系の分類。 */
export type DisplayCategoryId =
  | "message"
  | "panel"
  | "bar"
  | "modal"
  | "indicator";

/** 💡 表示系の分類の一覧と説明。 */
export const DISPLAY_CATEGORY_VALUES: readonly {
  id: DisplayCategoryId;
  description: string;
}[] = [
  { id: "message", description: "利用者へ知らせる一時的な表示" },
  { id: "panel", description: "拡張パネルへ継続して表示する面" },
  { id: "bar", description: "ステータスバーへの常時表示" },
  { id: "modal", description: "利用者の入力・選択を待つ表示" },
  { id: "indicator", description: "処理の進み具合を示す表示" },
];

/** 💡 表示系の上限1件。単位は chars / count / ms / depth のいずれか。 */
export interface DisplayLimitInfo {
  name: string;
  value: number;
  unit: "chars" | "count" | "ms" | "depth";
  description: string;
}

/** 💡 表示系1件の公開情報。現在の使用件数は Main 側で付ける。 */
export interface DisplaySurfaceInfo {
  id: string;
  title: string;
  description: string;
  category: DisplayCategoryId;
  capability: string;
  methods: string[];
  limits: DisplayLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 表示系の情報が持つ項目。 */
export const DISPLAY_SURFACE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "表示系のID" },
  { name: "title", required: true, description: "表示名" },
  { name: "description", required: true, description: "表示系の説明" },
  {
    name: "category",
    required: true,
    description: "分類（message / panel / bar / modal / indicator）",
  },
  {
    name: "capability",
    required: true,
    description: "その表示を使うために必要な権限",
  },
  { name: "methods", required: true, description: "対応するAPIの名前の一覧" },
  {
    name: "limits",
    required: true,
    description: "上限の一覧（name / value / unit / description）",
  },
  {
    name: "fields",
    required: true,
    description: "指定できる項目の一覧（name / required / description）",
  },
  {
    name: "currentCount",
    required: true,
    description: "この拡張が現在使っている件数",
  },
];

const limit = (
  name: string,
  value: number,
  unit: DisplayLimitInfo["unit"],
  description: string,
): DisplayLimitInfo => ({ name, value, unit, description });

/** 💡 表示系の一覧。通知・出力チャンネルを含む8件。 */
export const DISPLAY_SURFACES: readonly DisplaySurfaceInfo[] = [
  {
    id: "notification",
    title: "通知",
    description:
      "重要度つき通知を拡張パネルへ表示する。ボタンは宣言済みコマンドだけを実行できる",
    category: "message",
    capability: "notifications",
    methods: [
      "window.showInformationMessage",
      "window.showWarningMessage",
      "window.showErrorMessage",
    ],
    limits: [
      limit(
        "messageChars",
        DISPLAY_LIMITS.notificationMessageChars,
        "chars",
        "本文の最大文字数（制御文字は除く）",
      ),
      limit(
        "actions",
        DISPLAY_LIMITS.notificationActions,
        "count",
        "ボタンの最大個数",
      ),
      limit(
        "actionTitleChars",
        DISPLAY_LIMITS.notificationActionTitleChars,
        "chars",
        "ボタンの表示名の最大文字数",
      ),
      limit(
        "pendingPerExtension",
        DISPLAY_LIMITS.pendingNotificationsPerExtension,
        "count",
        "ボタン付き通知の同時表示の上限（拡張ごと）",
      ),
      limit(
        "timeoutMs",
        DISPLAY_LIMITS.notificationTimeoutMs,
        "ms",
        "ボタン付き通知を閉じたものとして扱うまでの時間",
      ),
    ],
    fields: [
      { name: "message", required: true, description: "通知の本文" },
      {
        name: "actions",
        required: false,
        description: "ボタン { title, command } の一覧",
      },
    ],
  },
  {
    id: "output",
    title: "出力チャンネル",
    description:
      "拡張ごとに分離した出力チャンネルへ書き込む。保持上限を超えた分は古い行から落ちる",
    category: "panel",
    capability: "output",
    methods: ["window.createOutputChannel"],
    limits: [
      limit(
        "channelsPerExtension",
        DISPLAY_LIMITS.outputChannelsPerExtension,
        "count",
        "作成できるチャンネルの上限（拡張ごと）",
      ),
      limit(
        "nameChars",
        DISPLAY_LIMITS.outputNameChars,
        "chars",
        "チャンネル名の最大文字数",
      ),
      limit(
        "appendChars",
        DISPLAY_LIMITS.outputAppendChars,
        "chars",
        "1回の書き込みの最大文字数",
      ),
      limit(
        "retainedChars",
        DISPLAY_LIMITS.outputRetainedChars,
        "chars",
        "保持する本文の最大文字数",
      ),
    ],
    fields: [
      { name: "name", required: true, description: "チャンネル名" },
      {
        name: "append / appendLine",
        required: false,
        description: "本文の追記（自分のチャンネルだけ）",
      },
      {
        name: "clear / show / hide / dispose",
        required: false,
        description: "消去・表示・非表示・破棄",
      },
    ],
  },
  {
    id: "statusBar",
    title: "ステータスバー項目",
    description:
      "ステータスバーへ項目を表示する。クリックでは宣言済みコマンドだけを実行できる",
    category: "bar",
    capability: "statusbar",
    methods: ["window.createStatusBarItem"],
    limits: [
      limit(
        "itemsPerExtension",
        DISPLAY_LIMITS.statusBarItemsPerExtension,
        "count",
        "作成できる項目の上限（拡張ごと）",
      ),
      limit(
        "textChars",
        DISPLAY_LIMITS.statusBarTextChars,
        "chars",
        "表示文字の最大文字数",
      ),
      limit(
        "tooltipChars",
        DISPLAY_LIMITS.statusBarTooltipChars,
        "chars",
        "ツールチップの最大文字数",
      ),
    ],
    fields: [
      { name: "text", required: true, description: "表示文字" },
      { name: "tooltip", required: false, description: "ツールチップ" },
      {
        name: "command",
        required: false,
        description: "クリックで実行する宣言済みコマンド",
      },
    ],
  },
  {
    id: "quickPick",
    title: "クイックピック",
    description:
      "候補から利用者に選択させる。候補の値は Main 側にだけ保持する",
    category: "modal",
    capability: "quickpick",
    methods: ["window.showQuickPick"],
    limits: [
      limit("items", DISPLAY_LIMITS.quickPickItems, "count", "候補の最大件数"),
      limit(
        "labelChars",
        DISPLAY_LIMITS.quickPickLabelChars,
        "chars",
        "候補の表示名の最大文字数",
      ),
      limit(
        "descriptionChars",
        DISPLAY_LIMITS.quickPickDescriptionChars,
        "chars",
        "候補の説明の最大文字数",
      ),
      limit(
        "detailChars",
        DISPLAY_LIMITS.quickPickDetailChars,
        "chars",
        "候補の詳細の最大文字数",
      ),
      limit(
        "placeHolderChars",
        DISPLAY_LIMITS.quickPickPlaceHolderChars,
        "chars",
        "入力欄の案内の最大文字数",
      ),
      limit(
        "valueChars",
        DISPLAY_LIMITS.quickPickValueChars,
        "chars",
        "候補の値（文字列の場合）の最大文字数",
      ),
      limit(
        "timeoutMs",
        DISPLAY_LIMITS.quickPickTimeoutMs,
        "ms",
        "取り消しとして扱うまでの時間",
      ),
    ],
    fields: [
      {
        name: "items",
        required: true,
        description: "候補（文字列、または { label, description, detail, value }）",
      },
      {
        name: "placeHolder",
        required: false,
        description: "入力欄の案内",
      },
      {
        name: "canPickMany",
        required: false,
        description: "複数選択を許可するか",
      },
    ],
  },
  {
    id: "inputBox",
    title: "入力ボックス",
    description:
      "利用者に入力させる。入力は要求した拡張にだけ返し、記録には残さない",
    category: "modal",
    capability: "inputbox",
    methods: ["window.showInputBox"],
    limits: [
      limit(
        "promptChars",
        DISPLAY_LIMITS.inputBoxPromptChars,
        "chars",
        "案内の最大文字数",
      ),
      limit(
        "placeHolderChars",
        DISPLAY_LIMITS.inputBoxPlaceHolderChars,
        "chars",
        "入力欄の案内の最大文字数",
      ),
      limit(
        "initialValueChars",
        DISPLAY_LIMITS.inputBoxInitialValueChars,
        "chars",
        "初期値の最大文字数",
      ),
      limit(
        "resultChars",
        DISPLAY_LIMITS.inputBoxResultChars,
        "chars",
        "確定できる入力の最大文字数",
      ),
      limit(
        "timeoutMs",
        DISPLAY_LIMITS.inputBoxTimeoutMs,
        "ms",
        "取り消しとして扱うまでの時間",
      ),
    ],
    fields: [
      { name: "prompt", required: false, description: "入力の案内" },
      {
        name: "placeHolder",
        required: false,
        description: "入力欄の案内",
      },
      { name: "value", required: false, description: "初期値" },
      {
        name: "password",
        required: false,
        description: "入力を伏せ字で表示するか",
      },
    ],
  },
  {
    id: "progress",
    title: "進捗表示",
    description: "処理の進み具合を表示する。取り消し可能な表示も作れる",
    category: "indicator",
    capability: "progress",
    methods: ["window.withProgress"],
    limits: [
      limit(
        "itemsPerExtension",
        DISPLAY_LIMITS.progressItemsPerExtension,
        "count",
        "同時表示の上限（拡張ごと）",
      ),
      limit(
        "titleChars",
        DISPLAY_LIMITS.progressTitleChars,
        "chars",
        "題名の最大文字数",
      ),
      limit(
        "messageChars",
        DISPLAY_LIMITS.progressMessageChars,
        "chars",
        "進捗メッセージの最大文字数",
      ),
    ],
    fields: [
      { name: "title", required: true, description: "進捗の題名" },
      {
        name: "cancellable",
        required: false,
        description: "利用者が取り消せるか",
      },
      {
        name: "report",
        required: false,
        description: "進捗の報告 { message, increment }",
      },
    ],
  },
  {
    id: "treeView",
    title: "ツリービュー",
    description:
      "入れ子の項目を拡張パネルへ表示する。クリックでは宣言済みコマンドだけを実行できる",
    category: "panel",
    capability: "treeview",
    methods: ["window.createTreeView"],
    limits: [
      limit(
        "viewsPerExtension",
        DISPLAY_LIMITS.treeViewsPerExtension,
        "count",
        "作成できるツリーの上限（拡張ごと）",
      ),
      limit(
        "titleChars",
        DISPLAY_LIMITS.treeTitleChars,
        "chars",
        "題名の最大文字数",
      ),
      limit("items", DISPLAY_LIMITS.treeItems, "count", "項目の合計の上限"),
      limit("depth", DISPLAY_LIMITS.treeDepth, "depth", "入れ子の最大の深さ"),
      limit(
        "labelChars",
        DISPLAY_LIMITS.treeLabelChars,
        "chars",
        "項目の表示名の最大文字数",
      ),
      limit(
        "descriptionChars",
        DISPLAY_LIMITS.treeDescriptionChars,
        "chars",
        "項目の説明の最大文字数",
      ),
      limit(
        "tooltipChars",
        DISPLAY_LIMITS.treeTooltipChars,
        "chars",
        "ツールチップの最大文字数",
      ),
      limit(
        "commandArgs",
        DISPLAY_LIMITS.treeCommandArgs,
        "count",
        "コマンド引数の最大個数",
      ),
      limit(
        "commandArgChars",
        DISPLAY_LIMITS.treeCommandArgChars,
        "chars",
        "コマンド引数（文字列の場合）の最大文字数",
      ),
    ],
    fields: [
      { name: "title", required: true, description: "ツリーの題名" },
      {
        name: "items",
        required: true,
        description:
          "項目 { label, description, tooltip, expanded, command, commandArgs, children } の一覧",
      },
    ],
  },
  {
    id: "webview",
    title: "Webview パネル",
    description:
      "サンドボックス化した Webview パネルを表示する。外部資源への接続はできない",
    category: "panel",
    capability: "webview",
    methods: ["window.createWebviewPanel"],
    limits: [
      limit(
        "panelsPerExtension",
        DISPLAY_LIMITS.webviewPanelsPerExtension,
        "count",
        "作成できるパネルの上限（拡張ごと）",
      ),
      limit(
        "titleChars",
        DISPLAY_LIMITS.webviewTitleChars,
        "chars",
        "題名の最大文字数",
      ),
      limit(
        "htmlChars",
        DISPLAY_LIMITS.webviewHtmlChars,
        "chars",
        "HTML本文の最大文字数",
      ),
      limit(
        "messageChars",
        DISPLAY_LIMITS.webviewMessageChars,
        "chars",
        "双方向メッセージの最大文字数",
      ),
      limit(
        "messageDepth",
        DISPLAY_LIMITS.webviewMessageDepth,
        "depth",
        "メッセージの入れ子の最大の深さ",
      ),
      limit(
        "messageKeys",
        DISPLAY_LIMITS.webviewMessageKeys,
        "count",
        "メッセージのキーの最大個数",
      ),
      limit(
        "messagesPerWindow",
        DISPLAY_LIMITS.webviewMessagesPerWindow,
        "count",
        "Webview からのメッセージの上限（時間枠ごと）",
      ),
      limit(
        "messageWindowMs",
        DISPLAY_LIMITS.webviewMessageWindowMs,
        "ms",
        "メッセージ上限の時間枠",
      ),
    ],
    fields: [
      { name: "title", required: true, description: "パネルの題名" },
      { name: "html", required: true, description: "本文のHTML断片" },
      {
        name: "postMessage / onDidReceiveMessage",
        required: false,
        description: "単純なJSON値だけの双方向メッセージ",
      },
    ],
  },
];

/** 💡 IDから表示系を取り出す。未知のIDは null。 */
export function displaySurfaceForId(id: string): DisplaySurfaceInfo | null {
  return DISPLAY_SURFACES.find((surface) => surface.id === id) ?? null;
}
