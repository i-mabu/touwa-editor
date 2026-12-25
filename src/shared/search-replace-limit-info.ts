// 🔎 検索・置換制限まわりの規則と上限の正本。
// 💡 上限は検索まわりの規則と上限、エディタ操作の上限、
// 💡 ワークベンチ操作、権限カタログの正本と同じ値を参照して、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで上限は変更できず、検索語・置換文字列・ファイルパス・
// 💡 他の拡張の状態は返さない。検索の情報・検索制限の情報とは
// 💡 分離した権限ゲートにする。

import { EDITOR_TAB_LIMITS } from "./editor-tab-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  SEARCH_LIMITS,
  SEARCH_RULES,
  SEARCH_SKIPPED_DIRS,
} from "./search-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 検索・置換制限まわりの上限値。Main 側も同じ値を参照する。 */
export const SEARCH_REPLACE_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  searchRuleCount: 3,
  replaceRuleCount: 4,
  scopeRuleCount: 3,
  resultsRuleCount: 2,
  requestRuleCount: 2,
  accessRuleCount: 2,
  searchInfoRuleCount: SEARCH_RULES.length,
  queryChars: SEARCH_LIMITS.queryChars,
  globPatternChars: SEARCH_LIMITS.globPatternChars,
  resultsDefault: SEARCH_LIMITS.resultsDefault,
  resultsMax: SEARCH_LIMITS.resultsMax,
  lineChars: SEARCH_LIMITS.lineChars,
  searchesPerWindow: SEARCH_LIMITS.searchesPerWindow,
  searchWindowMs: SEARCH_LIMITS.searchWindowMs,
  filesScanned: SEARCH_LIMITS.filesScanned,
  matchesCollected: SEARCH_LIMITS.matchesCollected,
  fileBytes: SEARCH_LIMITS.fileBytes,
  walkDepth: SEARCH_LIMITS.walkDepth,
  skippedDirCount: SEARCH_SKIPPED_DIRS.length,
  replacementTextChars: EDITOR_TAB_LIMITS.textChars,
  maxPosition: EDITOR_TAB_LIMITS.maxPosition,
  pathChars: EDITOR_TAB_LIMITS.pathChars,
  pendingRequestsPerExtension:
    EDITOR_TAB_LIMITS.pendingRequestsPerExtension,
  requestsPerWindow: EDITOR_TAB_LIMITS.requestsPerWindow,
  requestWindowMs: EDITOR_TAB_LIMITS.requestWindowMs,
  requestTimeoutMs: EDITOR_TAB_LIMITS.requestTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 検索・置換制限まわりの分類。 */
export type SearchReplaceLimitCategoryId =
  | "search" | "replace" | "scope" | "results"
  | "request" | "access";

/** 💡 検索・置換制限まわりの分類の一覧と説明。 */
export const SEARCH_REPLACE_LIMIT_CATEGORY_VALUES: readonly {
  id: SearchReplaceLimitCategoryId; description: string;
}[] = [
  { id: "search", description: "検索文字列・オプション・パターンの上限の扱い" },
  { id: "replace", description: "置換文字列と置き換える範囲の上限の扱い" },
  { id: "scope", description: "検索対象の範囲・除外・境界の上限の扱い" },
  { id: "results", description: "検索結果の件数・形・切り捨ての上限の扱い" },
  { id: "request", description: "検索・置換とこの情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 検索・置換制限まわりの上限1件。単位は count / chars / bytes / ms。 */
export interface SearchReplaceLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "bytes" | "ms";
  description: string;
}

/** 💡 検索・置換制限まわりの規則1件の公開情報。 */
export interface SearchReplaceLimitRuleInfo {
  id: string; title: string; description: string;
  category: SearchReplaceLimitCategoryId; pattern: string | null;
  examples: string[]; limits: SearchReplaceLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 検索・置換制限まわりの規則が持つ項目。 */
export const SEARCH_REPLACE_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（search / replace / scope / results / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function srlLimit(name: string, value: number,
  unit: SearchReplaceLimitLimitInfo["unit"],
  description: string): SearchReplaceLimitLimitInfo {
  return { name, value, unit, description };
}
const L = SEARCH_REPLACE_LIMIT_LIMITS;

/** 💡 検索・置換制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const SEARCH_REPLACE_LIMIT_RULES:
  readonly SearchReplaceLimitRuleInfo[] = [
  { id: "search.query", title: "検索文字列の長さ上限",
    description: "検索文字列は1文字以上・上限文字までで、空文字と NUL 文字を含む文字列は拒否する。超えた文字列を切り詰めて探すことはない。この情報では検索語を返さない",
    category: "search", pattern: "query", examples: ["TODO"],
    limits: [srlLimit("queryChars", L.queryChars, "chars", "検索文字列の長さ"),
      srlLimit("searchRuleCount", L.searchRuleCount, "count", "検索まわりの規則の件数")],
    fields: [{ name: "queryChars", required: true, description: "この拡張が指定できる検索文字列の長さ上限" }] },
  { id: "search.options", title: "検索オプションと正規表現の上限",
    description: "大文字小文字の区別（caseSensitive）と正規表現（regex）はどちらの検索でも指定でき、単語全体一致（wholeWord）と除外パターン（excludePattern）はワークベンチ検索（search.search）だけが受け付ける。真偽値でない指定は拒否する。regex 指定時は検索文字列を正規表現として解釈し、解釈できないものは検索前に拒否する",
    category: "search", pattern: "caseSensitive / regex / wholeWord",
    examples: ["^export\\s"], limits: [], fields: [] },
  { id: "search.pattern", title: "glob の書き方と相対パターンの上限",
    description: "ファイル名パターンは *（区切りを跨がない）・**（区切りを跨ぐ）・?（1文字）だけを使え、上限文字まで。未指定・空文字は **/* として扱う。波括弧・角括弧・バックスラッシュ・制御文字、絶対パス・ドライブ名で始まるパターン・空の区切りや . や .. の区切りを含むパターンは拒否し、ワークスペース内の相対パターンだけを受け付ける。includePattern に合うファイルだけを対象にし、ワークベンチ検索では excludePattern に合うファイルを除く",
    category: "search", pattern: "glob / relativePattern",
    examples: ["src/**/*.ts", "*.md"],
    limits: [srlLimit("globPatternChars", L.globPatternChars, "chars", "パターンの長さ")],
    fields: [] },
  { id: "replace.text", title: "置換文字列の長さ上限",
    description: "置き換える文字列は必須で上限文字まで、NULを含む指定は拒否する。空文字は範囲の削除として扱う。置換文字列はこの情報へ返さない",
    category: "replace", pattern: "text", examples: [],
    limits: [srlLimit("replacementTextChars", L.replacementTextChars, "chars", "置換文字列の長さ"),
      srlLimit("replaceRuleCount", L.replaceRuleCount, "count", "置換まわりの規則の件数")],
    fields: [{ name: "replacementTextChars", required: true, description: "この拡張が指定できる置換文字列の長さ上限" }] },
  { id: "replace.range", title: "置き換える範囲の上限",
    description: "範囲は行・列とも1始まりの整数で上限位置まで、開始が終了以下のものだけを受け付ける。省略時は現在の選択範囲を置き換え、範囲が本文の外へはみ出す場合は本文の範囲内へ寄せる",
    category: "replace", pattern: "range", examples: [],
    limits: [srlLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "replace.activeOnly", title: "置換の対象は現在のエディタだけ",
    description: "置換の対象は所有ウィンドウで現在表示中のエディタだけで、任意のタブやファイルを指定して置き換える経路は無い。検索結果から直接ファイルを書き換える一括置換の経路も無く、対象が無い場合は applied が false になる。この情報ではファイルパスも内容も返さない",
    category: "replace", pattern: "window.editActiveTextEditor({ text, range })",
    examples: ["applied: false"],
    limits: [srlLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "replace.noSave", title: "置換では保存は行わない",
    description: "置換はメモリ上のタブの内容への反映までで、ファイルへの保存は行わない。保存は利用者の保存操作（既存のワークスペース境界検証を通る経路）に委ね、置換は取り消し操作で戻せる単位として記録する",
    category: "replace", pattern: null, examples: [], limits: [], fields: [] },
  { id: "scope.workspaceRequired", title: "ワークスペースが必要",
    description: "検索と置換はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。ワークスペースの場所そのものは返さない。この情報では割り当て有無だけを返す",
    category: "scope", pattern: null, examples: [],
    limits: [srlLimit("scopeRuleCount", L.scopeRuleCount, "count", "対象範囲まわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "scope.exclusions", title: "検索の除外規則",
    description: "隠しファイルと隠しフォルダー、および依存・生成物のフォルダーの中は検索対象に含めない。読めないファイルや壊れたシンボリックリンクは読み飛ばす",
    category: "scope", pattern: null,
    examples: [...SEARCH_SKIPPED_DIRS],
    limits: [srlLimit("skippedDirCount", L.skippedDirCount, "count", "検索で降りていかないフォルダー")],
    fields: [] },
  { id: "scope.fileSizeAndWalk", title: "大きなファイル・バイナリと走査の上限",
    description: "上限バイトを超えるファイルと NUL 文字を含むバイナリファイルは本文検索の対象から除く（ファイル名検索では名前だけを照合する）。検索対象の走査は上限件数のファイルまで・上限の深さまでで、それより先は対象に含めない",
    category: "scope", pattern: null, examples: [],
    limits: [srlLimit("fileBytes", L.fileBytes, "bytes", "本文検索の対象になるファイルの大きさ"),
      srlLimit("filesScanned", L.filesScanned, "count", "走査するファイル"),
      srlLimit("walkDepth", L.walkDepth, "count", "走査で降りていく深さ")],
    fields: [] },
  { id: "results.maxResults", title: "結果の件数上限",
    description: "返す結果は既定で上限（既定値）まで、指定しても上限（最大値）を超えられない。1未満・整数でない指定は拒否する。本文検索で集める一致も上限件数で打ち切る",
    category: "results", pattern: "maxResults", examples: [],
    limits: [srlLimit("resultsDefault", L.resultsDefault, "count", "結果の既定の上限"),
      srlLimit("resultsMax", L.resultsMax, "count", "結果の上限の最大値"),
      srlLimit("matchesCollected", L.matchesCollected, "count", "本文検索で集める一致"),
      srlLimit("resultsRuleCount", L.resultsRuleCount, "count", "結果まわりの規則の件数")],
    fields: [{ name: "resultsMax", required: true, description: "この拡張が指定できる結果の件数上限の最大値" }] },
  { id: "results.shape", title: "結果の形と一致行の切り捨て上限",
    description: "本文検索は一致の一覧と打ち切り有無・検索したファイル数を返し、ワークベンチ検索は一致したファイル数も返す。ファイル名検索は相対パスの一覧と打ち切り有無を返す。一致行の文字列は上限文字で切って返し、絶対パスやファイル本文全体はこの情報でも検索結果でも返さない",
    category: "results", pattern: "matches / files", examples: [],
    limits: [srlLimit("lineChars", L.lineChars, "chars", "一致行の文字列の長さ")],
    fields: [] },
  { id: "request.frequency", title: "検索・置換と参照の頻度",
    description: "本文検索は拡張ごとに時間枠あたり上限回数までで、ワークスペース検索とワークベンチ検索で同じ枠を共有し、上限を超えた検索は実行せずに拒否する（ファイル名検索はこの枠に含めない）。置換を含む所有ウィンドウへの要求は拡張ごとに同時に応答を待てる件数と時間枠あたりの件数に上限があり、エディタ操作・タブ操作・本体コマンド実行で共通に数える。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [srlLimit("searchesPerWindow", L.searchesPerWindow, "count", "時間枠あたりの本文検索"),
      srlLimit("searchWindowMs", L.searchWindowMs, "ms", "本文検索の頻度上限の時間枠"),
      srlLimit("pendingRequestsPerExtension", L.pendingRequestsPerExtension, "count", "同時に応答を待てる要求（拡張ごと）"),
      srlLimit("requestsPerWindow", L.requestsPerWindow, "count", "時間枠あたりの要求（拡張ごと）"),
      srlLimit("requestWindowMs", L.requestWindowMs, "ms", "要求上限の時間枠"),
      srlLimit("requestTimeoutMs", L.requestTimeoutMs, "ms", "所有ウィンドウの応答を待つ上限"),
      srlLimit("requestRuleCount", L.requestRuleCount, "count", "要求まわりの規則の件数")],
    fields: [{ name: "recentSearchCount", required: true, description: "この拡張が直近の時間枠で実行した本文検索の回数" },
      { name: "pendingRequestCount", required: true, description: "この拡張の現在の応答待ち件数（エディタ・タブ操作と本体コマンド実行で共通）" }] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。所有ウィンドウから返った置換の結果は Main 側で形を検証してから要求した拡張だけへ返し、形が不正な結果は対象なしとして扱う（fail-closed）",
    category: "request", pattern: "searchReplaceLimitInfo.getAll(options?)",
    examples: [],
    limits: [srlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      srlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "ワークスペース検索（workspace.findFiles / workspace.searchText）には workspace.search、ワークベンチ検索（search.search / search.findFiles）には workbench.search、置換（window.editActiveTextEditor）には editor の宣言が必要で、この参照は workbench.searchReplaceLimitInfo とは分離した権限ゲートにし、検索の情報の参照（workbench.searchInfo）や検索制限の情報の参照（workbench.searchLimitInfo）とも分離する。検索語・置換文字列・ファイルパス・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限は変更できず、境界と上限の検証はすべて Main 側で行う。ワークスペースが切り替わっていたら検索も置換も実行しない。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workspace.search / workbench.search / editor",
    examples: [],
    limits: [srlLimit("ruleCount", L.ruleCount, "count", "検索・置換まわりの規則の件数"),
      srlLimit("categoryCount", L.categoryCount, "count", "検索・置換まわりの分類の件数"),
      srlLimit("searchInfoRuleCount", L.searchInfoRuleCount, "count", "検索まわりの規則の件数"),
      srlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      srlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      srlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      srlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [
      { name: "canUseSearchInfo", required: true, description: "この拡張が workbench.searchInfo を宣言しているか" },
      { name: "canUseSearchLimitInfo", required: true, description: "この拡張が workbench.searchLimitInfo を宣言しているか" },
      { name: "canUseSearchReplaceLimitInfo", required: true, description: "この拡張が workbench.searchReplaceLimitInfo を宣言しているか" },
      { name: "canSearch", required: true, description: "この拡張が workspace.search を宣言しているか" },
      { name: "canWorkbenchSearch", required: true, description: "この拡張が workbench.search を宣言しているか" },
      { name: "canUseEditor", required: true, description: "この拡張が editor を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "検索と置換の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。ワークスペース境界・上限・所有の検証はすべて Main 側で行い、不正な指定は拒否する。この情報では件数と利用可否だけを返し、検索語・置換文字列・ファイルパス・内容・絶対パス・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから検索・置換制限まわりの規則を取り出す。未知のIDは null。 */
export function searchReplaceLimitRuleForId(
  id: string,
): SearchReplaceLimitRuleInfo | null {
  return SEARCH_REPLACE_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
