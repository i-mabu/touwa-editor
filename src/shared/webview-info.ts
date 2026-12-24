// 🌐 拡張の Webview 制限まわりの規則と上限の正本。
// 💡 上限値は表示系の正本と同じ値を参照し、Main 側の Webview も
// 💡 同じ値を参照する。参照のみで制限は変更できず、タイトル・HTML・
// 💡 メッセージ本文・他の拡張の状態は返さない。

import { DISPLAY_LIMITS } from "./display-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 Webview 制限まわりの上限値。Main 側も同じ値を参照する。 */
export const WEBVIEW_LIMITS = {
  panelsPerExtension: DISPLAY_LIMITS.webviewPanelsPerExtension,
  titleChars: DISPLAY_LIMITS.webviewTitleChars,
  htmlChars: DISPLAY_LIMITS.webviewHtmlChars,
  messageChars: DISPLAY_LIMITS.webviewMessageChars,
  messageDepth: DISPLAY_LIMITS.webviewMessageDepth,
  messageKeys: DISPLAY_LIMITS.webviewMessageKeys,
  messageKeyChars: 256,
  messagesPerWindow: DISPLAY_LIMITS.webviewMessagesPerWindow,
  messageWindowMs: DISPLAY_LIMITS.webviewMessageWindowMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 Webview 制限まわりの分類。 */
export type WebviewCategoryId =
  | "panel"
  | "document"
  | "message"
  | "delivery"
  | "lifecycle"
  | "access";

/** 💡 Webview 制限まわりの分類の一覧と説明。 */
export const WEBVIEW_CATEGORY_VALUES: readonly {
  id: WebviewCategoryId;
  description: string;
}[] = [
  { id: "panel", description: "パネルの件数・作成・更新の扱い" },
  { id: "document", description: "タイトル・HTML・隔離の扱い" },
  { id: "message", description: "メッセージの形・大きさ・頻度の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と表示可否の扱い" },
  { id: "lifecycle", description: "破棄と無効化・終了時の片付けの扱い" },
  { id: "access", description: "権限の分離と所有の扱い" },
];

/** 💡 Webview 制限まわりの上限1件。単位は count / chars / ms / depth。 */
export interface WebviewLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms" | "depth";
  description: string;
}

/** 💡 Webview 制限まわりの規則1件の公開情報。 */
export interface WebviewRuleInfo {
  id: string;
  title: string;
  description: string;
  category: WebviewCategoryId;
  pattern: string | null;
  examples: string[];
  limits: WebviewLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 Webview 制限まわりの規則が持つ項目。 */
export const WEBVIEW_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（panel / document / message / delivery / lifecycle / access）",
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
  unit: WebviewLimitInfo["unit"],
  description: string,
): WebviewLimitInfo {
  return { name, value, unit, description };
}

/** 💡 Webview 制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const WEBVIEW_RULES: readonly WebviewRuleInfo[] = [
  {
    id: "panel.count",
    title: "パネルの上限",
    description:
      "Webview パネルは拡張ごとに上限個まで作成でき、超える作成は拒否する",
    category: "panel",
    pattern: "window.createWebviewPanel(options)",
    examples: [],
    limits: [
      limit(
        "panelsPerExtension",
        WEBVIEW_LIMITS.panelsPerExtension,
        "count",
        "作成できるパネルの上限（拡張ごと）",
      ),
    ],
    fields: [
      {
        name: "panelCount",
        required: true,
        description: "この拡張の Webview パネルの件数",
      },
    ],
  },
  {
    id: "panel.create",
    title: "パネルの作成",
    description:
      "パネルは title と html を指定して作成し、作成直後は表示状態になる。IDは Main 側が発行する",
    category: "panel",
    pattern: "window.createWebviewPanel({ title, html })",
    examples: [],
    limits: [],
    fields: [
      { name: "title", required: false, description: "パネルのタイトル" },
      { name: "html", required: false, description: "本文の HTML 断片" },
    ],
  },
  {
    id: "panel.update",
    title: "パネルの更新",
    description:
      "自分が作成したパネルだけ、title と html を部分的に更新できる。更新のたびに所有ウィンドウへ現在形を知らせる",
    category: "panel",
    pattern: "panel.title / panel.html / panel.setHtml(html)",
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        WEBVIEW_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        WEBVIEW_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [],
  },
  {
    id: "document.title",
    title: "タイトルの上限",
    description:
      "title は制御文字を空白へ置き換えて上限文字で切り詰め、空の場合は拡張IDを使う。文書へ組み込む際はエスケープする",
    category: "document",
    pattern: "title",
    examples: [],
    limits: [
      limit("titleChars", WEBVIEW_LIMITS.titleChars, "chars", "タイトルの長さ"),
    ],
    fields: [],
  },
  {
    id: "document.html",
    title: "HTML の上限と組み立て",
    description:
      "html は文字列の本文断片だけを受け付け、上限文字を超える指定は拒否する。Main 側が CSP とブリッジつきの文書へ組み立てる",
    category: "document",
    pattern: "html",
    examples: [],
    limits: [
      limit("htmlChars", WEBVIEW_LIMITS.htmlChars, "chars", "HTML 断片の長さ"),
    ],
    fields: [
      {
        name: "totalDocumentChars",
        required: true,
        description: "この拡張の全パネルの組み立て済み文書の合計文字数",
      },
    ],
  },
  {
    id: "document.isolation",
    title: "文書の隔離",
    description:
      "文書は default-src 'none' の CSP とサンドボックス化した iframe（allow-scripts のみ、不透明オリジン）で表示し、外部資源・接続・フォーム送信・フレーム埋め込み・リンク遷移を遮断する。インラインのスクリプトとスタイル、data: の画像・フォント・メディアだけを許可し、Node や親 DOM への経路は渡さない",
    category: "document",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "message.shape",
    title: "メッセージの形",
    description:
      "双方向のメッセージは単純な JSON 値（null・真偽値・文字列・有限の数値・配列・素のオブジェクト）だけを受け付け、プロトタイプ汚染につながるキーは拒否する。検証済みの複製だけを届ける",
    category: "message",
    pattern: "panel.postMessage(message) / touwaWebview.postMessage(message)",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "message.size",
    title: "メッセージの大きさの上限",
    description:
      "メッセージは JSON 化した全体の文字数・入れ子の深さ・キー数の合計・キー1件の長さに上限があり、超える指定は拒否する",
    category: "message",
    pattern: "message",
    examples: [],
    limits: [
      limit(
        "messageChars",
        WEBVIEW_LIMITS.messageChars,
        "chars",
        "JSON 化したメッセージの長さ",
      ),
      limit(
        "messageDepth",
        WEBVIEW_LIMITS.messageDepth,
        "depth",
        "入れ子の最大の深さ",
      ),
      limit(
        "messageKeys",
        WEBVIEW_LIMITS.messageKeys,
        "count",
        "キー数の合計の上限",
      ),
      limit(
        "messageKeyChars",
        WEBVIEW_LIMITS.messageKeyChars,
        "chars",
        "キー1件の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "message.rate",
    title: "受信メッセージの頻度上限",
    description:
      "Webview から拡張へのメッセージはパネルごとに時間枠あたり上限件までで、超えた分は届けない。拡張から Webview への送信は表示中のパネルへだけできる",
    category: "message",
    pattern: "touwaWebview.postMessage(message)",
    examples: [],
    limits: [
      limit(
        "messagesPerWindow",
        WEBVIEW_LIMITS.messagesPerWindow,
        "count",
        "時間枠あたりの受信メッセージ",
      ),
      limit(
        "messageWindowMs",
        WEBVIEW_LIMITS.messageWindowMs,
        "ms",
        "受信メッセージ上限の時間枠",
      ),
    ],
    fields: [],
  },
  {
    id: "delivery.ownerWindow",
    title: "所有ウィンドウへの配信",
    description:
      "パネルは拡張の所有ウィンドウへだけ配信し、受信メッセージも所有ウィンドウからだけ受け付ける。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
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
    id: "delivery.visible",
    title: "表示・非表示の切り替え",
    description:
      "show / hide で表示状態を切り替える。非表示のパネルは保持されるが、表示されず、双方向のメッセージもやり取りできない",
    category: "delivery",
    pattern: "panel.show() / panel.hide()",
    examples: ["true", "false"],
    limits: [],
    fields: [
      {
        name: "visibleCount",
        required: true,
        description: "この拡張の表示状態のパネルの件数",
      },
    ],
  },
  {
    id: "lifecycle.dispose",
    title: "パネルの破棄",
    description:
      "dispose で自分が作成したパネルを破棄し、受信頻度の記録も消す。破棄済みのパネルは使えず、再度の dispose は何もしない。破棄通知の受け手は1回だけ呼ばれる",
    category: "lifecycle",
    pattern: "panel.dispose()",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.cleanup",
    title: "無効化・終了時の片付け",
    description:
      "無効化・ホスト終了ではこの拡張のパネルと受信頻度の記録をすべて消し、所有ウィンドウへ知らせる。パネルと文書は保存しない",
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
      "パネルの作成・更新・送信・破棄には webview の宣言が必要で、この情報の参照は workbench.webviewInfo とは分離した権限ゲートにする。上限・所有の検証はすべて Main 側で行う",
    category: "access",
    pattern: "webview",
    examples: [],
    limits: [],
    fields: [
      {
        name: "canCreateWebviewPanel",
        required: true,
        description: "この拡張が webview を宣言しているか",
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
      "パネルは拡張ごとに分離して保持し、他の拡張のパネルを更新・送信・破棄する経路は無い。他の拡張の件数やタイトルはこの情報では返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.validation",
    title: "Main 側の検証",
    description:
      "件数・文字数・メッセージの形と大きさと頻度・所有・表示状態の検証はすべて Main 側で行い、不正な指定は拒否する。この情報の参照自体は表示を行わない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
];

/** 💡 IDから Webview 制限まわりの規則を取り出す。未知のIDは null。 */
export function webviewRuleForId(id: string): WebviewRuleInfo | null {
  return WEBVIEW_RULES.find((rule) => rule.id === id) ?? null;
}
