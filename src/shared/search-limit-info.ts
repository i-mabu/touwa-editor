// 🧩 検索制限まわりの規則と上限の正本。
// 💡 上限は検索まわりの規則と検索の上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、検索結果の
// 💡 本文・絶対パス・他の拡張の状態は返さない。
// 💡 検索の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  SEARCH_CATEGORY_VALUES,
  SEARCH_LIMITS,
  SEARCH_RULES,
  SEARCH_SKIPPED_DIRS,
} from "./search-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 検索制限まわりの上限値。Main 側も同じ値を参照する。 */
export const SEARCH_LIMIT_LIMITS = {
  ruleCount: SEARCH_RULES.length,
  categoryCount: SEARCH_CATEGORY_VALUES.length,
  queryRuleCount: SEARCH_RULES.filter(
    (rule) => rule.category === "query",
  ).length,
  patternRuleCount: SEARCH_RULES.filter(
    (rule) => rule.category === "pattern",
  ).length,
  scopeRuleCount: SEARCH_RULES.filter(
    (rule) => rule.category === "scope",
  ).length,
  resultsRuleCount: SEARCH_RULES.filter(
    (rule) => rule.category === "results",
  ).length,
  rateRuleCount: SEARCH_RULES.filter(
    (rule) => rule.category === "rate",
  ).length,
  accessRuleCount: SEARCH_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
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
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 検索制限まわりの分類。 */
export type SearchLimitCategoryId =
  | "query" | "pattern" | "scope" | "results"
  | "request" | "access";

/** 💡 検索制限まわりの分類の一覧と説明。 */
export const SEARCH_LIMIT_CATEGORY_VALUES: readonly {
  id: SearchLimitCategoryId; description: string;
}[] = [
  { id: "query", description: "検索文字列と検索オプションの上限の扱い" },
  { id: "pattern", description: "ファイル名パターンの書き方と絞り込みの上限の扱い" },
  { id: "scope", description: "検索対象の範囲・除外・境界の上限の扱い" },
  { id: "results", description: "検索結果の件数・形・切り捨ての上限の扱い" },
  { id: "request", description: "検索とこの情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 検索制限まわりの上限1件。単位は count / chars / bytes / ms。 */
export interface SearchLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "bytes" | "ms";
  description: string;
}

/** 💡 検索制限まわりの規則1件の公開情報。 */
export interface SearchLimitRuleInfo {
  id: string; title: string; description: string;
  category: SearchLimitCategoryId; pattern: string | null;
  examples: string[]; limits: SearchLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 検索制限まわりの規則が持つ項目。 */
export const SEARCH_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（query / pattern / scope / results / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function slLimit(name: string, value: number,
  unit: SearchLimitLimitInfo["unit"],
  description: string): SearchLimitLimitInfo {
  return { name, value, unit, description };
}
const L = SEARCH_LIMIT_LIMITS;

/** 💡 検索制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const SEARCH_LIMIT_RULES:
  readonly SearchLimitRuleInfo[] = [
  { id: "query.length", title: "検索文字列の長さ上限",
    description: "検索文字列は1文字以上・上限文字までで、空文字と NUL 文字を含む文字列は拒否する。超えた文字列を切り詰めて探すことはない",
    category: "query", pattern: "query", examples: ["TODO"],
    limits: [slLimit("queryChars", L.queryChars, "chars", "検索文字列の長さ"),
      slLimit("queryRuleCount", L.queryRuleCount, "count", "検索文字列まわりの規則の件数")],
    fields: [{ name: "queryChars", required: true, description: "この拡張が指定できる検索文字列の長さ上限" }] },
  { id: "query.options", title: "検索オプションの上限",
    description: "大文字小文字の区別（caseSensitive）と正規表現（regex）はどちらの検索でも指定でき、単語全体一致（wholeWord）と除外パターン（excludePattern）はワークベンチ検索（search.search）だけが受け付ける。真偽値でない指定は拒否する",
    category: "query", pattern: "caseSensitive / regex / wholeWord", examples: [],
    limits: [], fields: [] },
  { id: "query.regex", title: "正規表現の検証",
    description: "regex 指定時は検索文字列を正規表現として解釈し、解釈できないものは検索前に拒否する。指定が無ければ文字列そのものとして探す",
    category: "query", pattern: "regex: true", examples: ["^export\\s"],
    limits: [], fields: [] },
  { id: "pattern.globAndRelative", title: "glob の書き方と相対パターン",
    description: "ファイル名パターンは *（区切りを跨がない）・**（区切りを跨ぐ）・?（1文字）だけを使え、上限文字まで。未指定・空文字は **/* として扱う。波括弧・角括弧・バックスラッシュ・制御文字、絶対パス・ドライブ名で始まるパターン・空の区切りや . や .. の区切りを含むパターンは拒否し、ワークスペース内の相対パターンだけを受け付ける",
    category: "pattern", pattern: "glob / relativePattern",
    examples: ["src/**/*.ts", "*.md"],
    limits: [slLimit("globPatternChars", L.globPatternChars, "chars", "パターンの長さ"),
      slLimit("patternRuleCount", L.patternRuleCount, "count", "パターンまわりの規則の件数")],
    fields: [] },
  { id: "pattern.includeExclude", title: "対象の絞り込み",
    description: "includePattern に合うファイルだけを対象にし、ワークベンチ検索では excludePattern に合うファイルを除く。絞り込みは一致した相対パスに対して行う",
    category: "pattern", pattern: "includePattern / excludePattern", examples: [],
    limits: [], fields: [] },
  { id: "scope.workspaceRequired", title: "ワークスペースが必要",
    description: "検索はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。ワークスペースの場所そのものは返さない。この情報では割り当て有無だけを返す",
    category: "scope", pattern: null, examples: [],
    limits: [slLimit("scopeRuleCount", L.scopeRuleCount, "count", "対象範囲まわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "scope.exclusions", title: "検索の除外規則",
    description: "隠しファイルと隠しフォルダー、および依存・生成物のフォルダーの中は検索対象に含めない。読めないファイルや壊れたシンボリックリンクは読み飛ばす",
    category: "scope", pattern: null,
    examples: [...SEARCH_SKIPPED_DIRS],
    limits: [slLimit("skippedDirCount", L.skippedDirCount, "count", "検索で降りていかないフォルダー")],
    fields: [] },
  { id: "scope.fileSizeAndWalk", title: "大きなファイル・バイナリと走査の上限",
    description: "上限バイトを超えるファイルと NUL 文字を含むバイナリファイルは本文検索の対象から除く（ファイル名検索では名前だけを照合する）。検索対象の走査は上限件数のファイルまで・上限の深さまでで、それより先は対象に含めない",
    category: "scope", pattern: null, examples: [],
    limits: [slLimit("fileBytes", L.fileBytes, "bytes", "本文検索の対象になるファイルの大きさ"),
      slLimit("filesScanned", L.filesScanned, "count", "走査するファイル"),
      slLimit("walkDepth", L.walkDepth, "count", "走査で降りていく深さ")],
    fields: [] },
  { id: "results.maxResults", title: "結果の件数上限",
    description: "返す結果は既定で上限（既定値）まで、指定しても上限（最大値）を超えられない。1未満・整数でない指定は拒否する。本文検索で集める一致も上限件数で打ち切る",
    category: "results", pattern: "maxResults", examples: [],
    limits: [slLimit("resultsDefault", L.resultsDefault, "count", "結果の既定の上限"),
      slLimit("resultsMax", L.resultsMax, "count", "結果の上限の最大値"),
      slLimit("matchesCollected", L.matchesCollected, "count", "本文検索で集める一致"),
      slLimit("resultsRuleCount", L.resultsRuleCount, "count", "結果まわりの規則の件数")],
    fields: [{ name: "resultsMax", required: true, description: "この拡張が指定できる結果の件数上限の最大値" }] },
  { id: "results.lineText", title: "一致行の切り捨て上限",
    description: "一致行の文字列は上限文字で切って返し、相対パス・行・列と合わせて返す。絶対パスやファイル本文全体はこの情報でも検索結果でも返さない",
    category: "results", pattern: "lineText", examples: [],
    limits: [slLimit("lineChars", L.lineChars, "chars", "一致行の文字列の長さ")],
    fields: [] },
  { id: "results.shape", title: "結果の形と打ち切り表示",
    description: "本文検索は一致の一覧と打ち切り有無・検索したファイル数を返し、ワークベンチ検索は一致したファイル数も返す。ファイル名検索は相対パスの一覧と打ち切り有無を返す。置換は提供しない",
    category: "results", pattern: "matches / files", examples: [],
    limits: [], fields: [] },
  { id: "request.frequency", title: "検索と参照の頻度",
    description: "本文検索は拡張ごとに時間枠あたり上限回数までで、ワークスペース検索とワークベンチ検索で同じ枠を共有し、上限を超えた検索は実行せずに拒否する（ファイル名検索はこの枠に含めない）。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [slLimit("searchesPerWindow", L.searchesPerWindow, "count", "時間枠あたりの本文検索"),
      slLimit("searchWindowMs", L.searchWindowMs, "ms", "本文検索の頻度上限の時間枠"),
      slLimit("rateRuleCount", L.rateRuleCount, "count", "頻度まわりの規則の件数"),
      slLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      slLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [{ name: "recentSearchCount", required: true, description: "この拡張が直近の時間枠で実行した本文検索の回数" },
      { name: "searchesPerWindow", required: true, description: "この拡張の時間枠あたりの本文検索の上限" }] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "searchLimitInfo.getAll(options?)",
    examples: [],
    limits: [slLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      slLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.isolation", title: "本文と場所の分離",
    description: "検索結果の本文・絶対パス・ワークスペースの場所はこの情報では返さず、他の拡張の検索状態も返さない。返るのは規則とこの拡張自身の可否・上限・直近の検索回数だけ",
    category: "access", pattern: null, examples: [],
    limits: [slLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離",
    description: "ワークスペース検索（workspace.findFiles / workspace.searchText）には workspace.search、ワークベンチ検索（search.search / search.findFiles）には workbench.search の宣言が必要で、この参照は workbench.searchLimitInfo とは分離した権限ゲートにし、検索の情報の参照（workbench.searchInfo）やファイル操作制限の情報の参照（workbench.fileOperationLimitInfo）とも分離する。置換は提供しない",
    category: "access", pattern: "workspace.search / workbench.search",
    examples: [],
    limits: [slLimit("ruleCount", L.ruleCount, "count", "検索まわりの規則の件数"),
      slLimit("categoryCount", L.categoryCount, "count", "検索まわりの分類の件数"),
      slLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseSearchInfo", required: true, description: "この拡張が workbench.searchInfo を宣言しているか" },
      { name: "canUseSearchLimitInfo", required: true, description: "この拡張が workbench.searchLimitInfo を宣言しているか" },
      { name: "canSearch", required: true, description: "この拡張が workspace.search を宣言しているか" },
      { name: "canWorkbenchSearch", required: true, description: "この拡張が workbench.search を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.readOnly", title: "参照のみで上限は変更できない",
    description: "この情報は参照のみで、上限・権限の変更はできない。境界と上限の検証はすべて Main 側で行い、拡張側の申告だけで通すことはない。ワークスペースが切り替わっていたらワークベンチ検索は実行しない。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "ready", required: true, description: "activate が完了して実行可能か" }] },
];

/** 💡 IDから検索制限まわりの規則を取り出す。未知のIDは null。 */
export function searchLimitRuleForId(
  id: string,
): SearchLimitRuleInfo | null {
  return SEARCH_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
