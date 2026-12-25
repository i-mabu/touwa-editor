// 🗂️ ワークスペース・ファイル制限まわりの規則と上限の正本。
// 💡 上限はタブ・ワークスペースまわりの規則と上限、エディタ・
// 💡 タブ操作、ワークベンチ操作、権限カタログの正本と同じ値を
// 💡 参照して、拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで上限は変更できず、ファイルパス・内容・ワークスペース名・
// 💡 他の拡張の状態は返さない。タブ・ワークスペースの情報とは
// 💡 分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  TAB_WORKSPACE_CATEGORY_VALUES,
  TAB_WORKSPACE_LIMITS,
  TAB_WORKSPACE_RULES,
} from "./tab-workspace-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ワークスペース・ファイル制限まわりの上限値。Main 側も同じ値を参照する。 */
export const TAB_WORKSPACE_LIMIT_LIMITS = {
  ruleCount: TAB_WORKSPACE_RULES.length,
  categoryCount: TAB_WORKSPACE_CATEGORY_VALUES.length,
  tabRuleCount: TAB_WORKSPACE_RULES.filter(
    (rule) => rule.category === "tab",
  ).length,
  openRuleCount: TAB_WORKSPACE_RULES.filter(
    (rule) => rule.category === "open",
  ).length,
  workspaceRuleCount: TAB_WORKSPACE_RULES.filter(
    (rule) => rule.category === "workspace",
  ).length,
  requestRuleCount: TAB_WORKSPACE_RULES.filter(
    (rule) => rule.category === "request",
  ).length,
  lifecycleRuleCount: TAB_WORKSPACE_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: TAB_WORKSPACE_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  tabOperations: TAB_WORKSPACE_LIMITS.tabOperations,
  tabsReturned: TAB_WORKSPACE_LIMITS.tabsReturned,
  pathChars: TAB_WORKSPACE_LIMITS.pathChars,
  languageIdChars: TAB_WORKSPACE_LIMITS.languageIdChars,
  maxGroupIndex: TAB_WORKSPACE_LIMITS.maxGroupIndex,
  maxPosition: TAB_WORKSPACE_LIMITS.maxPosition,
  workspaceNameChars: TAB_WORKSPACE_LIMITS.workspaceNameChars,
  workspaceRootEntriesDefault:
    TAB_WORKSPACE_LIMITS.workspaceRootEntriesDefault,
  workspaceRootEntriesMax: TAB_WORKSPACE_LIMITS.workspaceRootEntriesMax,
  workspaceExtensionsReturned:
    TAB_WORKSPACE_LIMITS.workspaceExtensionsReturned,
  workspaceTopDirectoriesReturned:
    TAB_WORKSPACE_LIMITS.workspaceTopDirectoriesReturned,
  pendingRequestsPerExtension:
    TAB_WORKSPACE_LIMITS.pendingRequestsPerExtension,
  requestsPerWindow: TAB_WORKSPACE_LIMITS.requestsPerWindow,
  requestWindowMs: TAB_WORKSPACE_LIMITS.requestWindowMs,
  requestTimeoutMs: TAB_WORKSPACE_LIMITS.requestTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 ワークスペース・ファイル制限まわりの分類。 */
export type TabWorkspaceLimitCategoryId =
  | "tab" | "open" | "workspace" | "request" | "lifecycle" | "access";

/** 💡 ワークスペース・ファイル制限まわりの分類の一覧と説明。 */
export const TAB_WORKSPACE_LIMIT_CATEGORY_VALUES: readonly {
  id: TabWorkspaceLimitCategoryId; description: string;
}[] = [
  { id: "tab", description: "開いているタブの一覧と切り替えの上限の扱い" },
  { id: "open", description: "ワークスペースファイルを開く上限の扱い" },
  { id: "workspace", description: "ワークスペースの割り当てと概要の上限の扱い" },
  { id: "request", description: "所有ウィンドウへの要求と応答の上限の扱い" },
  { id: "lifecycle", description: "無効化・終了時の上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 ワークスペース・ファイル制限まわりの上限1件。単位は count / chars / ms。 */
export interface TabWorkspaceLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ワークスペース・ファイル制限まわりの規則1件の公開情報。 */
export interface TabWorkspaceLimitRuleInfo {
  id: string; title: string; description: string;
  category: TabWorkspaceLimitCategoryId; pattern: string | null;
  examples: string[]; limits: TabWorkspaceLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ワークスペース・ファイル制限まわりの規則が持つ項目。 */
export const TAB_WORKSPACE_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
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

function twlLimit(name: string, value: number,
  unit: TabWorkspaceLimitLimitInfo["unit"],
  description: string): TabWorkspaceLimitLimitInfo {
  return { name, value, unit, description };
}
const L = TAB_WORKSPACE_LIMIT_LIMITS;

/** 💡 ワークスペース・ファイル制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const TAB_WORKSPACE_LIMIT_RULES:
  readonly TabWorkspaceLimitRuleInfo[] = [
  { id: "tab.list", title: "開いているタブの一覧の上限",
    description: "一覧で返すタブには上限件数があり、超えた分は切って truncated が立つ。各タブは相対パス・言語ID・未保存状態・表示中かどうか・グループ番号・タブ番号だけで、本文と絶対パスは含めない。この情報ではファイルパスも内容も返さない",
    category: "tab", pattern: "window.getOpenTabs()", examples: ["truncated"],
    limits: [twlLimit("tabsReturned", L.tabsReturned, "count", "返すタブの件数"),
      twlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      twlLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ"),
      twlLimit("maxGroupIndex", L.maxGroupIndex, "count", "エディタグループ番号の最大値（0始まり）"),
      twlLimit("tabRuleCount", L.tabRuleCount, "count", "タブまわりの規則の件数")],
    fields: [{ name: "tabOperationCount", required: true, description: "タブ操作の種類の件数" }] },
  { id: "tab.activate", title: "タブの切り替えの上限",
    description: "切り替え先はワークスペース内の相対パスで指定し、上限文字までを受け付ける。開いていないファイルを指定した場合は applied が false になり、新しく開くことはしない",
    category: "tab", pattern: "relativePath", examples: [],
    limits: [twlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "tab.state", title: "タブの状態の表し方の上限",
    description: "表示中かどうかと未保存状態は真偽値で、グループ番号とタブ番号は0始まりの整数で表す。タブの本文・選択内容・絶対パスは一覧にもこの情報にも含めない",
    category: "tab", pattern: null, examples: [],
    limits: [twlLimit("maxGroupIndex", L.maxGroupIndex, "count", "エディタグループ番号の最大値（0始まり）"),
      twlLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "tab.noClose", title: "タブを閉じる経路は無い",
    description: "拡張APIからタブを閉じたり並び替えたりする経路は無く、できるのは一覧の取得・切り替え・ファイルを開くことだけ。未保存の変更を拡張が破棄する経路も無い",
    category: "tab", pattern: null, examples: [],
    limits: [twlLimit("tabOperations", L.tabOperations, "count", "タブ操作の種類")],
    fields: [] },
  { id: "open.file", title: "ワークスペースファイルを開く上限",
    description: "開くファイルはワークスペース内の相対パスで指定し、上限文字までを受け付ける。実在とワークスペース境界（実パス解決を含む）は Main 側で確かめ、境界の外や実在しないファイルは拒否する。この情報ではファイルパスも内容も返さない",
    category: "open", pattern: "window.openWorkspaceFile(relativePath)",
    examples: [],
    limits: [twlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      twlLimit("openRuleCount", L.openRuleCount, "count", "ファイルを開くまわりの規則の件数")],
    fields: [] },
  { id: "open.position", title: "開いた後の移動位置の上限",
    description: "開いた後に移動する行・列は任意指定で、指定する場合は1始まりの整数で上限位置までだけを受け付ける。本文の外へはみ出す場合は本文の範囲内へ寄せる",
    category: "open", pattern: "line / column", examples: [],
    limits: [twlLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "open.alreadyOpen", title: "開いているファイルの扱い",
    description: "すでに開いているファイルを指定した場合は新しいタブを作らず、そのタブへ切り替える。未保存の変更があるタブでも内容はそのまま残り、読み直しはしない",
    category: "open", pattern: null, examples: [], limits: [], fields: [] },
  { id: "workspace.required", title: "ワークスペースが必須",
    description: "タブ操作とワークスペース概要はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。ワークスペースの絶対パスは拡張へ渡さない",
    category: "workspace", pattern: null, examples: [],
    limits: [twlLimit("workspaceRuleCount", L.workspaceRuleCount, "count", "ワークスペースまわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "workspace.overview", title: "ワークスペース概要の上限",
    description: "概要で返すワークスペース名・直下の項目・拡張子の集計・上位ディレクトリにはそれぞれ上限があり、超えた分は切る。絶対パスとファイル本文は含めない。この情報ではワークスペース名もファイルパスも返さない",
    category: "workspace", pattern: null, examples: [],
    limits: [twlLimit("workspaceNameChars", L.workspaceNameChars, "chars", "ワークスペース名の長さ"),
      twlLimit("workspaceRootEntriesDefault", L.workspaceRootEntriesDefault, "count", "直下の項目の既定の件数"),
      twlLimit("workspaceRootEntriesMax", L.workspaceRootEntriesMax, "count", "直下の項目の最大件数"),
      twlLimit("workspaceExtensionsReturned", L.workspaceExtensionsReturned, "count", "拡張子の集計の件数"),
      twlLimit("workspaceTopDirectoriesReturned", L.workspaceTopDirectoriesReturned, "count", "上位ディレクトリの件数")],
    fields: [] },
  { id: "workspace.switch", title: "ワークスペース切り替わり時の扱い",
    description: "拡張の起動後にワークスペースが切り替わっていた場合や所有ウィンドウが閉じている場合は操作せず、対象なしとして返す（fail-closed）。ワークスペースの絶対パスは所有ウィンドウへも渡さない",
    category: "workspace", pattern: null, examples: [], limits: [], fields: [] },
  { id: "request.pending", title: "同時に応答を待てる要求の上限",
    description: "所有ウィンドウへの要求は拡張ごとに同時に応答を待てる件数に上限があり、超える要求は拒否する。上限はタブ操作・エディタ操作・本体コマンド実行で共通に数える",
    category: "request", pattern: null, examples: [],
    limits: [twlLimit("pendingRequestsPerExtension", L.pendingRequestsPerExtension, "count", "同時に応答を待てる要求（拡張ごと）"),
      twlLimit("requestRuleCount", L.requestRuleCount, "count", "要求まわりの規則の件数")],
    fields: [{ name: "pendingRequestCount", required: true, description: "この拡張の現在の応答待ち件数（タブ・エディタ操作と本体コマンド実行で共通）" }] },
  { id: "request.frequency", title: "要求の頻度の上限",
    description: "所有ウィンドウへの要求は拡張ごとに時間枠あたりの件数に上限があり、超える要求は拒否する。上限はタブ操作・エディタ操作・本体コマンド実行で共通に数える",
    category: "request", pattern: null, examples: [],
    limits: [twlLimit("requestsPerWindow", L.requestsPerWindow, "count", "時間枠あたりの要求（拡張ごと）"),
      twlLimit("requestWindowMs", L.requestWindowMs, "ms", "要求上限の時間枠")],
    fields: [] },
  { id: "request.timeoutValidation", title: "応答待ちの上限と応答の検証",
    description: "所有ウィンドウの応答は上限時間まで待ち、超えた要求はタイムアウトとして拒否する。返った結果は Main 側で形を検証してから要求した拡張だけへ返し、形が不正な結果は対象なしとして扱う（fail-closed）。相対パス・言語ID・位置の上限も同じ正本で確かめる",
    category: "request", pattern: null, examples: [],
    limits: [twlLimit("requestTimeoutMs", L.requestTimeoutMs, "ms", "所有ウィンドウの応答を待つ上限"),
      twlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      twlLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると応答待ちのタブ操作はすべて打ち切り、頻度の記録も消える。開いているタブと未保存の変更はそのまま残る",
    category: "lifecycle", pattern: null, examples: [],
    limits: [twlLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "無効化・終了まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "タブ操作には tabs の宣言、ワークスペース概要には workbench.workspace の宣言が必要で、この参照は workbench.tabWorkspaceLimitInfo とは分離した権限ゲートにし、タブ・ワークスペースの情報の参照（workbench.tabWorkspaceInfo）や設定・シークレット制限の情報の参照（workbench.configurationSecretsLimitInfo）とも分離する。ファイルパス・内容・ワークスペース名・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・境界・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "tabs / workbench.workspace", examples: [],
    limits: [twlLimit("ruleCount", L.ruleCount, "count", "ワークスペース・ファイルまわりの規則の件数"),
      twlLimit("categoryCount", L.categoryCount, "count", "ワークスペース・ファイルまわりの分類の件数"),
      twlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      twlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      twlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      twlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      twlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      twlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseTabWorkspaceInfo", required: true, description: "この拡張が workbench.tabWorkspaceInfo を宣言しているか" },
      { name: "canUseTabWorkspaceLimitInfo", required: true, description: "この拡張が workbench.tabWorkspaceLimitInfo を宣言しているか" },
      { name: "canUseTabs", required: true, description: "この拡張が tabs を宣言しているか" },
      { name: "canUseWorkspace", required: true, description: "この拡張が workbench.workspace を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "タブ操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。ワークスペース境界・実在・上限・所有の検証はすべて Main 側で行い、不正な指定は拒否する。この情報では件数と利用可否だけを返し、ファイルパス・内容・絶対パス・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからワークスペース・ファイル制限まわりの規則を取り出す。未知のIDは null。 */
export function tabWorkspaceLimitRuleForId(
  id: string,
): TabWorkspaceLimitRuleInfo | null {
  return TAB_WORKSPACE_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
