// 📝 タブ・ワークスペース制限まわりの規則と上限の正本。
// 💡 上限値はエディター・タブ操作とワークベンチ操作の正本と同じ値を
// 💡 参照し、Main 側の検証も同じ値を参照して、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで制限は変更できず、
// 💡 本文・絶対パス・他の拡張の状態は返さない。

import { EDITOR_TAB_LIMITS, EDITOR_TAB_OPERATIONS } from "./editor-tab-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 タブ・ワークスペース制限まわりの上限値。Main 側も同じ値を参照する。 */
export const TAB_WORKSPACE_LIMITS = {
  tabOperations: EDITOR_TAB_OPERATIONS.filter(
    (operation) => operation.category === "tabs",
  ).length,
  tabsReturned: EDITOR_TAB_LIMITS.tabsReturned,
  pathChars: EDITOR_TAB_LIMITS.pathChars,
  languageIdChars: EDITOR_TAB_LIMITS.languageIdChars,
  maxGroupIndex: EDITOR_TAB_LIMITS.maxGroupIndex,
  maxPosition: EDITOR_TAB_LIMITS.maxPosition,
  workspaceNameChars: WORKBENCH_LIMITS.workspaceNameChars,
  workspaceRootEntriesDefault: WORKBENCH_LIMITS.workspaceRootEntriesDefault,
  workspaceRootEntriesMax: WORKBENCH_LIMITS.workspaceRootEntriesMax,
  workspaceExtensionsReturned: WORKBENCH_LIMITS.workspaceExtensionsReturned,
  workspaceTopDirectoriesReturned:
    WORKBENCH_LIMITS.workspaceTopDirectoriesReturned,
  pendingRequestsPerExtension: EDITOR_TAB_LIMITS.pendingRequestsPerExtension,
  requestsPerWindow: EDITOR_TAB_LIMITS.requestsPerWindow,
  requestWindowMs: EDITOR_TAB_LIMITS.requestWindowMs,
  requestTimeoutMs: EDITOR_TAB_LIMITS.requestTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 タブ・ワークスペース制限まわりの分類。 */
export type TabWorkspaceCategoryId =
  | "tab" | "open" | "workspace" | "request" | "lifecycle" | "access";

/** 💡 タブ・ワークスペース制限まわりの分類の一覧と説明。 */
export const TAB_WORKSPACE_CATEGORY_VALUES: readonly {
  id: TabWorkspaceCategoryId; description: string;
}[] = [
  { id: "tab", description: "開いているタブの一覧と切り替えの扱い" },
  { id: "open", description: "ワークスペースファイルを開く扱い" },
  { id: "workspace", description: "ワークスペースの割り当てと概要の扱い" },
  { id: "request", description: "所有ウィンドウへの要求と応答の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "権限の分離と所有・利用可否の扱い" },
];

/** 💡 タブ・ワークスペース制限まわりの上限1件。単位は count / chars / ms。 */
export interface TabWorkspaceLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 タブ・ワークスペース制限まわりの規則1件の公開情報。 */
export interface TabWorkspaceRuleInfo {
  id: string; title: string; description: string;
  category: TabWorkspaceCategoryId; pattern: string | null;
  examples: string[]; limits: TabWorkspaceLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 タブ・ワークスペース制限まわりの規則が持つ項目。 */
export const TAB_WORKSPACE_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（tab / open / workspace / request / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function twLimit(name: string, value: number,
  unit: TabWorkspaceLimitInfo["unit"],
  description: string): TabWorkspaceLimitInfo {
  return { name, value, unit, description };
}
const L = TAB_WORKSPACE_LIMITS;

/** 💡 タブ・ワークスペース制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const TAB_WORKSPACE_RULES: readonly TabWorkspaceRuleInfo[] = [
  { id: "tab.list", title: "開いているタブの一覧",
    description: "一覧で返すタブには上限件数があり、超えた分は切って truncated が立つ。各タブは相対パス・言語ID・未保存状態・表示中かどうか・グループ番号・タブ番号だけで、本文と絶対パスは含めない。この情報では相対パスを返さない",
    category: "tab", pattern: "window.getOpenTabs()", examples: ["truncated"],
    limits: [twLimit("tabsReturned", L.tabsReturned, "count", "返すタブの件数"),
      twLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      twLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ"),
      twLimit("maxGroupIndex", L.maxGroupIndex, "count", "エディタグループ番号の最大値（0始まり）")],
    fields: [{ name: "tabOperationCount", required: true, description: "タブ操作の種類の件数" }] },
  { id: "tab.activate", title: "タブの切り替え",
    description: "切り替え先はワークスペース内の相対パスで指定し、上限文字までを受け付ける。開いていないファイルを指定した場合は applied が false になり、新しく開くことはしない",
    category: "tab", pattern: "relativePath", examples: [],
    limits: [twLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "tab.state", title: "タブの状態の表し方",
    description: "表示中かどうかと未保存状態は真偽値で、グループ番号とタブ番号は0始まりの整数で表す。タブの本文・選択内容・絶対パスは一覧にもこの情報にも含めない",
    category: "tab", pattern: null, examples: [],
    limits: [twLimit("maxGroupIndex", L.maxGroupIndex, "count", "エディタグループ番号の最大値（0始まり）"),
      twLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "tab.noClose", title: "タブを閉じる経路は無い",
    description: "拡張APIからタブを閉じたり並び替えたりする経路は無く、できるのは一覧の取得・切り替え・ファイルを開くことだけ。未保存の変更を拡張が破棄する経路も無い",
    category: "tab", pattern: null, examples: [],
    limits: [twLimit("tabOperations", L.tabOperations, "count", "タブ操作の種類")],
    fields: [] },
  { id: "open.file", title: "ワークスペースファイルを開く",
    description: "開くファイルはワークスペース内の相対パスで指定し、上限文字までを受け付ける。実在とワークスペース境界（実パス解決を含む）は Main 側で確かめ、境界の外や実在しないファイルは拒否する",
    category: "open", pattern: "window.openWorkspaceFile(relativePath)",
    examples: [],
    limits: [twLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "open.position", title: "開いた後の移動位置",
    description: "開いた後に移動する行・列は任意指定で、指定する場合は1始まりの整数で上限位置までだけを受け付ける。本文の外へはみ出す場合は本文の範囲内へ寄せる",
    category: "open", pattern: "line / column", examples: [],
    limits: [twLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "open.alreadyOpen", title: "開いているファイルの扱い",
    description: "すでに開いているファイルを指定した場合は新しいタブを作らず、そのタブへ切り替える。未保存の変更があるタブでも内容はそのまま残り、読み直しはしない",
    category: "open", pattern: null, examples: [], limits: [], fields: [] },
  { id: "workspace.required", title: "ワークスペースが必須",
    description: "タブ操作とワークスペース概要はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。ワークスペースの絶対パスは拡張へ渡さない",
    category: "workspace", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "workspace.overview", title: "ワークスペース概要の上限",
    description: "概要で返すワークスペース名・直下の項目・拡張子の集計・上位ディレクトリにはそれぞれ上限があり、超えた分は切る。絶対パスとファイル本文は含めない。この情報ではワークスペース名も返さない",
    category: "workspace", pattern: null, examples: [],
    limits: [twLimit("workspaceNameChars", L.workspaceNameChars, "chars", "ワークスペース名の長さ"),
      twLimit("workspaceRootEntriesDefault", L.workspaceRootEntriesDefault, "count", "直下の項目の既定の件数"),
      twLimit("workspaceRootEntriesMax", L.workspaceRootEntriesMax, "count", "直下の項目の最大件数"),
      twLimit("workspaceExtensionsReturned", L.workspaceExtensionsReturned, "count", "拡張子の集計の件数"),
      twLimit("workspaceTopDirectoriesReturned", L.workspaceTopDirectoriesReturned, "count", "上位ディレクトリの件数")],
    fields: [] },
  { id: "workspace.switch", title: "ワークスペース切り替わり時の扱い",
    description: "拡張の起動後にワークスペースが切り替わっていた場合や所有ウィンドウが閉じている場合は操作せず、対象なしとして返す（fail-closed）。ワークスペースの絶対パスは所有ウィンドウへも渡さない",
    category: "workspace", pattern: null, examples: [], limits: [], fields: [] },
  { id: "request.pending", title: "同時に応答を待てる要求",
    description: "所有ウィンドウへの要求は拡張ごとに同時に応答を待てる件数に上限があり、超える要求は拒否する。上限はタブ操作・エディタ操作・本体コマンド実行で共通に数える",
    category: "request", pattern: null, examples: [],
    limits: [twLimit("pendingRequestsPerExtension", L.pendingRequestsPerExtension, "count", "同時に応答を待てる要求（拡張ごと）")],
    fields: [{ name: "pendingRequestCount", required: true, description: "この拡張の現在の応答待ち件数（タブ・エディタ操作と本体コマンド実行で共通）" }] },
  { id: "request.frequency", title: "要求の頻度",
    description: "所有ウィンドウへの要求は拡張ごとに時間枠あたりの件数に上限があり、超える要求は拒否する。上限はタブ操作・エディタ操作・本体コマンド実行で共通に数える",
    category: "request", pattern: null, examples: [],
    limits: [twLimit("requestsPerWindow", L.requestsPerWindow, "count", "時間枠あたりの要求（拡張ごと）"),
      twLimit("requestWindowMs", L.requestWindowMs, "ms", "要求上限の時間枠")],
    fields: [] },
  { id: "request.timeoutValidation", title: "応答待ちの上限と応答の検証",
    description: "所有ウィンドウの応答は上限時間まで待ち、超えた要求はタイムアウトとして拒否する。返った結果は Main 側で形を検証してから要求した拡張だけへ返し、形が不正な結果は対象なしとして扱う（fail-closed）。相対パス・言語ID・位置の上限も同じ正本で確かめる",
    category: "request", pattern: null, examples: [],
    limits: [twLimit("requestTimeoutMs", L.requestTimeoutMs, "ms", "所有ウィンドウの応答を待つ上限"),
      twLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      twLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると応答待ちのタブ操作はすべて打ち切り、頻度の記録も消える。開いているタブと未保存の変更はそのまま残る",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と検証",
    description: "タブ操作には tabs の宣言、ワークスペース概要には workbench.workspace の宣言が必要で、互いに分離する。この情報の参照は workbench.tabWorkspaceInfo とは分離した権限ゲートにし、操作の検証はすべて Main 側でも行う",
    category: "access", pattern: "tabs / workbench.workspace", examples: [],
    limits: [twLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      twLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [
      { name: "canUseTabs", required: true, description: "この拡張が tabs を宣言しているか" },
      { name: "canUseWorkspace", required: true, description: "この拡張が workbench.workspace を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と利用可否",
    description: "タブ操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。この情報では件数と利用可否だけを返し、相対パス・本文・絶対パス・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからタブ・ワークスペース制限まわりの規則を取り出す。未知のIDは null。 */
export function tabWorkspaceRuleForId(
  id: string,
): TabWorkspaceRuleInfo | null {
  return TAB_WORKSPACE_RULES.find((rule) => rule.id === id) ?? null;
}
