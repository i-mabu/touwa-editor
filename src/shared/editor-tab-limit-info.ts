// 🧩 エディター・タブ制限まわりの規則と上限の正本。
// 💡 上限はエディター・タブ操作の正本と同じ値を参照し、拡張APIへ返す
// 💡 情報と実際の制限がずれないようにする。参照のみで上限は変更できず、
// 💡 パス・本文・設定値・秘密情報・他の拡張の状態は返さない。
// 💡 editor / tabs とは分離した権限ゲートにする。

import { EDITOR_TAB_LIMITS } from "./editor-tab-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 エディター・タブ制限まわりの上限値。Main 側も同じ値を参照する。 */
export const EDITOR_TAB_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  editorRuleCount: 3,
  tabsRuleCount: 3,
  positionRuleCount: 2,
  requestRuleCount: 2,
  scopeRuleCount: 3,
  accessRuleCount: 3,
  textChars: EDITOR_TAB_LIMITS.textChars,
  maxPosition: EDITOR_TAB_LIMITS.maxPosition,
  pendingRequestsPerExtension:
    EDITOR_TAB_LIMITS.pendingRequestsPerExtension,
  requestsPerWindow: EDITOR_TAB_LIMITS.requestsPerWindow,
  requestWindowMs: EDITOR_TAB_LIMITS.requestWindowMs,
  requestTimeoutMs: EDITOR_TAB_LIMITS.requestTimeoutMs,
  tabsReturned: EDITOR_TAB_LIMITS.tabsReturned,
  pathChars: EDITOR_TAB_LIMITS.pathChars,
  languageIdChars: EDITOR_TAB_LIMITS.languageIdChars,
  maxGroupIndex: EDITOR_TAB_LIMITS.maxGroupIndex,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 エディター・タブ制限まわりの分類。 */
export type EditorTabLimitCategoryId =
  | "editor" | "tabs" | "position" | "request" | "scope" | "access";

/** 💡 エディター・タブ制限まわりの分類の一覧と説明。 */
export const EDITOR_TAB_LIMIT_CATEGORY_VALUES: readonly {
  id: EditorTabLimitCategoryId; description: string;
}[] = [
  { id: "editor", description: "現在のエディタの取得・編集・選択範囲の上限の扱い" },
  { id: "tabs", description: "タブの一覧・切り替え・ファイルを開く操作の上限の扱い" },
  { id: "position", description: "行・列・グループ番号などの位置の上限の扱い" },
  { id: "request", description: "所有ウィンドウへの要求の頻度・応答待ち・応答時間の上限の扱い" },
  { id: "scope", description: "相対パス・ワークスペース境界・所有ウィンドウの扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 エディター・タブ制限まわりの上限1件。単位は count / chars / ms。 */
export interface EditorTabLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 エディター・タブ制限まわりの規則1件の公開情報。 */
export interface EditorTabLimitRuleInfo {
  id: string; title: string; description: string;
  category: EditorTabLimitCategoryId; pattern: string | null;
  examples: string[]; limits: EditorTabLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 エディター・タブ制限まわりの規則が持つ項目。 */
export const EDITOR_TAB_LIMIT_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（editor / tabs / position / request / scope / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function etLimit(name: string, value: number,
  unit: EditorTabLimitLimitInfo["unit"],
  description: string): EditorTabLimitLimitInfo {
  return { name, value, unit, description };
}
const L = EDITOR_TAB_LIMIT_LIMITS;

/** 💡 エディター・タブ制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const EDITOR_TAB_LIMIT_RULES: readonly EditorTabLimitRuleInfo[] = [
  { id: "editor.selectionText", title: "選択範囲の文字列の上限",
    description: "現在のエディタの取得で返す選択範囲の文字列には上限文字があり、超えた分は切って textTruncated が立つ。本文全体や絶対パスは含めない。この情報では本文そのものは返さない",
    category: "editor", pattern: "window.getActiveTextEditor()", examples: ["textTruncated"],
    limits: [etLimit("textChars", L.textChars, "chars", "選択範囲の文字列の長さ"),
      etLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ"),
      etLimit("editorRuleCount", L.editorRuleCount, "count", "エディタまわりの規則の件数")],
    fields: [{ name: "textChars", required: true, description: "選択範囲の文字列の長さ" }] },
  { id: "editor.editText", title: "書き込む文字列の上限",
    description: "現在のエディタの編集で書き込む文字列には上限文字があり、NULは使えない。編集はタブの内容への反映までで、ファイルへの保存は利用者の保存操作に委ねる。空文字で削除になる",
    category: "editor", pattern: "window.editActiveTextEditor(text, range?)", examples: [],
    limits: [etLimit("textChars", L.textChars, "chars", "書き込む文字列の長さ")],
    fields: [] },
  { id: "editor.selection", title: "選択範囲と表示行の指定",
    description: "選択範囲の設定は開始が終了以下である範囲だけを受け付け、指定行の表示は1始まりの行だけを受け付ける。開いているエディタが無い場合は操作しない",
    category: "editor", pattern: "window.setEditorSelection(selection)", examples: [],
    limits: [etLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "tabs.list", title: "タブ一覧の上限",
    description: "開いているタブの一覧には返す上限件数があり、超えた分は切って truncated が立つ。本文や絶対パスは含めず、相対パス・言語ID・未保存状態・現在表示中か・グループ番号・タブ番号だけを返す。この情報ではパスそのものは返さない",
    category: "tabs", pattern: "window.getOpenTabs()", examples: ["truncated"],
    limits: [etLimit("tabsReturned", L.tabsReturned, "count", "返すタブの件数"),
      etLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      etLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ"),
      etLimit("tabsRuleCount", L.tabsRuleCount, "count", "タブまわりの規則の件数")],
    fields: [{ name: "tabsReturned", required: true, description: "返すタブの件数" }] },
  { id: "tabs.activate", title: "タブの切り替え",
    description: "タブの切り替えはワークスペース内の相対パスで指定し、開いていないファイルは applied が false になる。ワークスペース外を指す指定は操作しない",
    category: "tabs", pattern: "window.activateTab(relativePath)", examples: [],
    limits: [etLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "tabs.open", title: "ファイルを開く操作",
    description: "ワークスペース内のファイルを開くか開いているタブへ切り替え、開いた後に移動する行・列は任意で指定できる。実在とワークスペース境界は Main 側で確かめる",
    category: "tabs", pattern: "window.openWorkspaceFile(relativePath, line?, column?)", examples: [],
    limits: [etLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      etLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "position.coordinates", title: "行・列の上限",
    description: "行・列などの位置は1始まりで上限値までの整数だけを受け付け、不正な指定は日本語エラーで拒否する。選択範囲・編集範囲・表示行・開いた後の移動先で共通に使う",
    category: "position", pattern: null, examples: [],
    limits: [etLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）"),
      etLimit("positionRuleCount", L.positionRuleCount, "count", "位置まわりの規則の件数")],
    fields: [{ name: "maxPosition", required: true, description: "行・列などの位置の最大値（1始まり）" }] },
  { id: "position.groupIndex", title: "エディタグループ番号の上限",
    description: "エディタグループ番号は0始まりで上限値までの整数だけを返し、満たさないタブ情報は除く。タブ番号はグループ内の順序で返す",
    category: "position", pattern: null, examples: [],
    limits: [etLimit("maxGroupIndex", L.maxGroupIndex, "count", "エディタグループ番号の最大値（0始まり）")],
    fields: [] },
  { id: "request.frequency", title: "要求の頻度と同時応答待ちの上限",
    description: "所有ウィンドウへの要求は拡張ごとに同時に応答を待てる件数と時間枠あたりの件数に上限があり、超える操作は拒否する。エディター操作とタブ操作で共通に数える。この情報では現在の件数と残り件数だけを返す",
    category: "request", pattern: null, examples: [],
    limits: [etLimit("pendingRequestsPerExtension", L.pendingRequestsPerExtension, "count", "同時に応答を待てる要求の件数（拡張ごと）"),
      etLimit("requestsPerWindow", L.requestsPerWindow, "count", "時間枠あたりの要求の件数（拡張ごと）"),
      etLimit("requestWindowMs", L.requestWindowMs, "ms", "要求上限の時間枠"),
      etLimit("requestRuleCount", L.requestRuleCount, "count", "頻度・応答まわりの規則の件数")],
    fields: [{ name: "pendingRequestCount", required: true, description: "この拡張の現在の応答待ち件数" }] },
  { id: "request.timeout", title: "応答時間の上限と検証",
    description: "所有ウィンドウの応答は上限時間まで待ち、超えた場合は日本語エラーで拒否する。返る結果は Main 側で形を検証してから要求した拡張だけへ返す（fail-closed）",
    category: "request", pattern: null, examples: [],
    limits: [etLimit("requestTimeoutMs", L.requestTimeoutMs, "ms", "所有ウィンドウの応答を待つ時間")],
    fields: [] },
  { id: "scope.path", title: "相対パスの検証",
    description: "相対パスは上限文字以内で、絶対パス・ドライブ指定・親参照・空の区切り・制御文字を含むものを拒否する。この情報ではパスを返さない",
    category: "scope", pattern: null, examples: [],
    limits: [etLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      etLimit("scopeRuleCount", L.scopeRuleCount, "count", "境界まわりの規則の件数")],
    fields: [{ name: "pathChars", required: true, description: "相対パスの長さ" }] },
  { id: "scope.workspace", title: "ワークスペースの境界",
    description: "エディター・タブ操作は拡張へ割り当てられたワークスペースだけを対象にし、ワークスペースが無い場合は拒否する。実パスがワークスペース外へ出る項目は操作しない。この情報ではパスを返さない",
    category: "scope", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "scope.ownerWindow", title: "所有ウィンドウの確認",
    description: "所有ウィンドウ側の経路が無い環境ではエディタ操作を利用できず、日本語エラーで拒否する。要求と応答は所有ウィンドウごとに分離する",
    category: "scope", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると応答待ちと頻度の記録は消える。開いているタブや利用者の作業はそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [etLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "エディター操作には editor、タブ操作には tabs の宣言が必要で、この参照は workbench.editorTabLimitInfo とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限・タブは変更できず、操作の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workbench.editorTabLimitInfo", examples: [],
    limits: [etLimit("ruleCount", L.ruleCount, "count", "エディター・タブ制限まわりの規則の件数"),
      etLimit("categoryCount", L.categoryCount, "count", "エディター・タブ制限まわりの分類の件数"),
      etLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      etLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      etLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      etLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      etLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseEditor", required: true, description: "この拡張が editor を宣言しているか" },
      { name: "canUseTabs", required: true, description: "この拡張が tabs を宣言しているか" },
      { name: "canUseEditorTabLimitInfo", required: true, description: "この拡張が workbench.editorTabLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。未知のフィールドは黙って無視せず拒否し、操作の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、パス・本文・設定値・秘密情報・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからエディター・タブ制限まわりの規則を取り出す。未知のIDは null。 */
export function editorTabLimitRuleForId(
  id: string,
): EditorTabLimitRuleInfo | null {
  return EDITOR_TAB_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
