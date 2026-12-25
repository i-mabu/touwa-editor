// 🧩 ワークスペース制限まわりの規則と上限の正本。
// 💡 上限はワークベンチ操作・ファイル操作・権限カタログの正本と同じ値を
// 💡 参照し、拡張APIへ返す情報と実際の制限がずれないようにする。参照のみで
// 💡 上限は変更できず、パス・本文・設定値・秘密情報・他の拡張の状態は
// 💡 返さない。ワークスペース参照とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import {
  FILE_OPERATION_LIMITS,
  FILE_OPERATION_SKIPPED_DIRS,
} from "./file-operation-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ワークスペース制限まわりの上限値。Main 側も同じ値を参照する。 */
export const WORKSPACE_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  overviewRuleCount: 3,
  entryRuleCount: 3,
  scanRuleCount: 4,
  scopeRuleCount: 2,
  requestRuleCount: 1,
  accessRuleCount: 3,
  rootEntriesDefault: WORKBENCH_LIMITS.workspaceRootEntriesDefault,
  rootEntriesMax: WORKBENCH_LIMITS.workspaceRootEntriesMax,
  nameChars: WORKBENCH_LIMITS.workspaceNameChars,
  extensionsReturned: WORKBENCH_LIMITS.workspaceExtensionsReturned,
  topDirectoriesReturned: WORKBENCH_LIMITS.workspaceTopDirectoriesReturned,
  listEntries: 1000,
  filesScanned: FILE_OPERATION_LIMITS.listFiles,
  walkDepth: FILE_OPERATION_LIMITS.walkDepth,
  skippedDirCount: FILE_OPERATION_SKIPPED_DIRS.length,
  extensionChars: 64,
  pathChars: WORKBENCH_LIMITS.pathChars,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 ワークスペース制限まわりの分類。 */
export type WorkspaceLimitCategoryId =
  | "overview" | "entry" | "scan" | "scope" | "request" | "access";

/** 💡 ワークスペース制限まわりの分類の一覧と説明。 */
export const WORKSPACE_LIMIT_CATEGORY_VALUES: readonly {
  id: WorkspaceLimitCategoryId; description: string;
}[] = [
  { id: "overview", description: "ワークスペースの概要・ルート項目・件数の上限の扱い" },
  { id: "entry", description: "ワークスペース項目の公開項目・相対パス・値の扱い" },
  { id: "scan", description: "ファイル走査・一覧・集計・除外の上限の扱い" },
  { id: "scope", description: "ワークスペースと所有ウィンドウの境界の扱い" },
  { id: "request", description: "操作の頻度と応答の検証の上限の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 ワークスペース制限まわりの上限1件。単位は count / chars / ms。 */
export interface WorkspaceLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ワークスペース制限まわりの規則1件の公開情報。 */
export interface WorkspaceLimitRuleInfo {
  id: string; title: string; description: string;
  category: WorkspaceLimitCategoryId; pattern: string | null;
  examples: string[]; limits: WorkspaceLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ワークスペース制限まわりの規則が持つ項目。 */
export const WORKSPACE_LIMIT_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（overview / entry / scan / scope / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function wlLimit(name: string, value: number,
  unit: WorkspaceLimitLimitInfo["unit"],
  description: string): WorkspaceLimitLimitInfo {
  return { name, value, unit, description };
}
const L = WORKSPACE_LIMIT_LIMITS;

/** 💡 ワークスペース制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const WORKSPACE_LIMIT_RULES: readonly WorkspaceLimitRuleInfo[] = [
  { id: "overview.rootEntries", title: "ルート項目の上限",
    description: "返すルート項目には省略時の既定件数と指定できる上限件数があり、超えた分は除いて truncated が立つ。指定は下限から上限までの整数だけを受け付け、不正な指定は日本語エラーで拒否する。この情報では相対パスそのものは返さない",
    category: "overview", pattern: "workspace.getInfo(maxEntries?)", examples: ["rootEntriesTruncated"],
    limits: [wlLimit("rootEntriesDefault", L.rootEntriesDefault, "count", "省略時に返すルート項目の件数"),
      wlLimit("rootEntriesMax", L.rootEntriesMax, "count", "指定できるルート項目の最大件数"),
      wlLimit("overviewRuleCount", L.overviewRuleCount, "count", "概要まわりの規則の件数")],
    fields: [{ name: "rootEntriesMax", required: true, description: "指定できるルート項目の最大件数" }] },
  { id: "overview.name", title: "フォルダー名の制約",
    description: "ワークスペースのフォルダー名は上限文字以内へ整え、制御文字を取り除いてから返す。絶対パスは含めない。この情報では名前そのものは返さない",
    category: "overview", pattern: null, examples: [],
    limits: [wlLimit("nameChars", L.nameChars, "chars", "フォルダー名・項目名の長さ")],
    fields: [] },
  { id: "overview.counts", title: "件数と深さの扱い",
    description: "ルート直下のファイル数・フォルダー数、ファイル総数、最大の深さは走査できた範囲で数えて返し、走査上限で切れた場合は filesTruncated が立つ。本文は含めない",
    category: "overview", pattern: null, examples: ["filesTruncated"], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "entry.fields", title: "項目が持つ項目",
    description: "項目は名前・相対パス・種別・大きさ・更新時刻だけを持ち、絶対パス・本文は含めない。名前は上限文字以内へ整え、空になった項目は除く。この情報では項目名の説明だけを返す",
    category: "entry", pattern: "workspace.getEntry(relativePath)", examples: [],
    limits: [wlLimit("nameChars", L.nameChars, "chars", "項目名の長さ"),
      wlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      wlLimit("entryRuleCount", L.entryRuleCount, "count", "項目まわりの規則の件数")],
    fields: [{ name: "nameChars", required: true, description: "項目名の長さ" }] },
  { id: "entry.path", title: "相対パスの検証",
    description: "相対パスは上限文字以内で、絶対パス・ドライブ指定・親参照・空の区切り・制御文字を含むものを拒否する。存在しない項目とワークスペース外を指す項目は区別せず null を返し、外の有無を漏らさない。この情報ではパスを返さない",
    category: "entry", pattern: null, examples: [],
    limits: [wlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "entry.values", title: "大きさと更新時刻の扱い",
    description: "大きさはファイルの場合だけ負でない整数へ整えて返し、フォルダーは null にする。更新時刻は負でない有限数だけを整数へ整え、満たさない場合は null にする。ファイルでもフォルダーでもない項目は返さない",
    category: "entry", pattern: null, examples: [], limits: [], fields: [] },
  { id: "scan.files", title: "ファイル走査の上限",
    description: "概要のファイル総数と集計は上限件数までの走査で数え、超えた場合は切り捨てとして filesTruncated が立つ。走査の深さにも上限がある",
    category: "scan", pattern: null, examples: ["filesTruncated"],
    limits: [wlLimit("filesScanned", L.filesScanned, "count", "走査するファイルの件数"),
      wlLimit("walkDepth", L.walkDepth, "count", "走査の深さ"),
      wlLimit("scanRuleCount", L.scanRuleCount, "count", "走査・集計まわりの規則の件数")],
    fields: [{ name: "filesScanned", required: true, description: "走査するファイルの件数" }] },
  { id: "scan.list", title: "一覧の上限",
    description: "1つのフォルダーの一覧には上限件数があり、ルート項目の元になる一覧もその範囲で返す。読めない項目や壊れたリンクは除く",
    category: "scan", pattern: null, examples: [],
    limits: [wlLimit("listEntries", L.listEntries, "count", "1つのフォルダーの一覧の件数")],
    fields: [] },
  { id: "scan.aggregates", title: "集計の上限",
    description: "拡張子別の集計と最上位フォルダー別の集計にはそれぞれ返す上限件数があり、件数の多い順に返す。拡張子は上限文字以内で決まった文字だけの場合に数え、満たさない場合は拡張子なしとして数える。この情報では名前そのものは返さない",
    category: "scan", pattern: null, examples: [],
    limits: [wlLimit("extensionsReturned", L.extensionsReturned, "count", "返す拡張子別集計の件数"),
      wlLimit("topDirectoriesReturned", L.topDirectoriesReturned, "count", "返す最上位フォルダー別集計の件数"),
      wlLimit("extensionChars", L.extensionChars, "chars", "拡張子の長さ"),
      wlLimit("nameChars", L.nameChars, "chars", "最上位フォルダー名の長さ")],
    fields: [] },
  { id: "scan.exclusions", title: "走査の除外",
    description: "隠し項目と決まった除外フォルダーの中は走査せず、一覧・検索と共通の除外規則を使う。除外フォルダー名は大小を畳んで比べる。この情報では除外名そのものは返さず件数だけを返す",
    category: "scan", pattern: null, examples: [],
    limits: [wlLimit("skippedDirCount", L.skippedDirCount, "count", "除外フォルダーの件数")],
    fields: [] },
  { id: "scope.workspace", title: "ワークスペースの境界",
    description: "ワークスペース参照は拡張へ割り当てられたワークスペースだけを対象にし、ワークスペースが無い場合は拒否する。実パスがワークスペース外へ出る項目は返さない。この情報ではパスを返さない",
    category: "scope", pattern: null, examples: [],
    limits: [wlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      wlLimit("scopeRuleCount", L.scopeRuleCount, "count", "境界まわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "scope.currentWorkspace", title: "所有ウィンドウと現在地の確認",
    description: "所有ウィンドウ側の経路が無い環境や、拡張起動後にワークスペースが切り替わった場合は操作しない。現在のワークスペースであることを確認してから参照する",
    category: "scope", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "request.frequency", title: "操作の頻度と応答の検証",
    description: "ワークスペース参照は拡張ごとに時間枠あたりの件数に上限があり、超える操作は拒否する。上限はワークベンチ操作とこの情報の参照で共通に数える。返る結果は Main 側で形を検証してから要求した拡張だけへ返す（fail-closed）。この情報では現在の件数と残り件数だけを返す",
    category: "request", pattern: null, examples: [],
    limits: [wlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      wlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      wlLimit("requestRuleCount", L.requestRuleCount, "count", "頻度・検証まわりの規則の件数")],
    fields: [{ name: "operationCountInWindow", required: true, description: "この拡張の現在の時間枠内のワークベンチ操作の件数" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消える。ワークスペースや利用者の作業はそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [wlLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "ワークスペース参照には workbench.workspace の宣言が必要で、この参照は workbench.workspaceLimitInfo とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限・ワークスペースは変更できず、操作の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workbench.workspace", examples: [],
    limits: [wlLimit("ruleCount", L.ruleCount, "count", "ワークスペース制限まわりの規則の件数"),
      wlLimit("categoryCount", L.categoryCount, "count", "ワークスペース制限まわりの分類の件数"),
      wlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      wlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      wlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      wlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      wlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseWorkspace", required: true, description: "この拡張が workbench.workspace を宣言しているか" },
      { name: "canUseWorkspaceLimitInfo", required: true, description: "この拡張が workbench.workspaceLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。未知のフィールドは黙って無視せず拒否し、操作の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、パス・本文・設定値・秘密情報・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからワークスペース制限まわりの規則を取り出す。未知のIDは null。 */
export function workspaceLimitRuleForId(
  id: string,
): WorkspaceLimitRuleInfo | null {
  return WORKSPACE_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
