// 🧩 拡張の検索制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側の検索も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで制限は変更できず、検索結果の本文は返さない。

import { FILE_OPERATION_LIMITS, FILE_OPERATION_SKIPPED_DIRS } from "./file-operation-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 検索制限まわりの上限値。Main 側も同じ値を参照する。 */
export const SEARCH_LIMITS = {
  queryChars: WORKBENCH_LIMITS.searchQueryChars,
  resultsDefault: WORKBENCH_LIMITS.searchResultsDefault,
  resultsMax: WORKBENCH_LIMITS.searchResultsMax,
  lineChars: WORKBENCH_LIMITS.searchLineChars,
  searchesPerWindow: WORKBENCH_LIMITS.searchesPerWindow,
  searchWindowMs: WORKBENCH_LIMITS.searchWindowMs,
  globPatternChars: WORKBENCH_LIMITS.globPatternChars,
  filesScanned: FILE_OPERATION_LIMITS.listFiles,
  matchesCollected: WORKBENCH_LIMITS.searchResultsMax,
  fileBytes: 1_000_000,
  walkDepth: FILE_OPERATION_LIMITS.walkDepth,
} as const;

/** 💡 検索で降りていかないフォルダー名。一覧・検索で共通。 */
export const SEARCH_SKIPPED_DIRS: readonly string[] =
  FILE_OPERATION_SKIPPED_DIRS;

/** 💡 検索制限まわりの分類。 */
export type SearchCategoryId =
  | "query"
  | "pattern"
  | "scope"
  | "results"
  | "rate"
  | "access";

/** 💡 検索制限まわりの分類の一覧と説明。 */
export const SEARCH_CATEGORY_VALUES: readonly {
  id: SearchCategoryId;
  description: string;
}[] = [
  { id: "query", description: "検索文字列と検索オプションの扱い" },
  { id: "pattern", description: "ファイル名パターン（glob）の書き方と絞り込み" },
  { id: "scope", description: "検索対象の範囲・除外・境界の扱い" },
  { id: "results", description: "検索結果の件数・形・切り捨ての扱い" },
  { id: "rate", description: "検索の頻度の扱い" },
  { id: "access", description: "権限の分離と検証の扱い" },
];

/** 💡 検索制限まわりの上限1件。単位は count / chars / bytes / ms。 */
export interface SearchLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "bytes" | "ms";
  description: string;
}

/** 💡 検索制限まわりの規則1件の公開情報。 */
export interface SearchRuleInfo {
  id: string;
  title: string;
  description: string;
  category: SearchCategoryId;
  pattern: string | null;
  examples: string[];
  limits: SearchLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 検索制限まわりの規則が持つ項目。 */
export const SEARCH_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（query / pattern / scope / results / rate / access）",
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
  unit: SearchLimitInfo["unit"],
  description: string,
): SearchLimitInfo {
  return { name, value, unit, description };
}

/** 💡 検索制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const SEARCH_RULES: readonly SearchRuleInfo[] = [
  {
    id: "query.length",
    title: "検索文字列の長さ",
    description:
      "検索文字列は1文字以上・上限文字までで、空文字と NUL 文字を含む文字列は拒否する",
    category: "query",
    pattern: "query",
    examples: ["TODO"],
    limits: [
      limit("queryChars", SEARCH_LIMITS.queryChars, "chars", "検索文字列の長さ"),
    ],
    fields: [],
  },
  {
    id: "query.options",
    title: "検索オプション",
    description:
      "大文字小文字の区別（caseSensitive）と正規表現（regex）はどちらの検索でも指定でき、単語全体一致（wholeWord）と除外パターン（excludePattern）はワークベンチ検索（search.search）だけが受け付ける。真偽値でない指定は拒否する",
    category: "query",
    pattern: "caseSensitive / regex / wholeWord",
    examples: [],
    limits: [],
    fields: [
      { name: "caseSensitive", required: false, description: "大文字小文字を区別するか" },
      { name: "regex", required: false, description: "正規表現として解釈するか" },
      { name: "wholeWord", required: false, description: "単語全体一致だけを返すか（ワークベンチ検索のみ）" },
    ],
  },
  {
    id: "query.regex",
    title: "正規表現の検証",
    description:
      "regex 指定時は検索文字列を正規表現として解釈し、解釈できないものは検索前に拒否する。指定が無ければ文字列そのものとして探す",
    category: "query",
    pattern: "regex: true",
    examples: ["^export\\s"],
    limits: [],
    fields: [],
  },
  {
    id: "pattern.glob",
    title: "glob の書き方",
    description:
      "ファイル名パターンは *（区切りを跨がない）・**（区切りを跨ぐ）・?（1文字）だけを使え、上限文字まで。未指定・空文字は **/* として扱う。波括弧・角括弧・バックスラッシュ・制御文字は拒否する",
    category: "pattern",
    pattern: "glob",
    examples: ["src/**/*.ts", "*.md"],
    limits: [
      limit("globPatternChars", SEARCH_LIMITS.globPatternChars, "chars", "パターンの長さ"),
    ],
    fields: [],
  },
  {
    id: "pattern.relative",
    title: "相対パターンだけを受け付ける",
    description:
      "絶対パス・ドライブ名で始まるパターン・空の区切りや . や .. の区切りを含むパターンは拒否し、ワークスペース内の相対パターンだけを受け付ける",
    category: "pattern",
    pattern: "relativePattern",
    examples: ["docs/*.md"],
    limits: [],
    fields: [],
  },
  {
    id: "pattern.includeExclude",
    title: "対象の絞り込み",
    description:
      "includePattern に合うファイルだけを対象にし、ワークベンチ検索では excludePattern に合うファイルを除く。絞り込みは一致した相対パスに対して行う",
    category: "pattern",
    pattern: "includePattern / excludePattern",
    examples: [],
    limits: [],
    fields: [
      { name: "includePattern", required: false, description: "対象に含める相対パスの glob" },
      { name: "excludePattern", required: false, description: "対象から除く相対パスの glob（ワークベンチ検索のみ）" },
    ],
  },
  {
    id: "scope.workspaceRequired",
    title: "ワークスペースが必要",
    description:
      "検索はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。ワークスペースの場所そのものは返さない",
    category: "scope",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" },
    ],
  },
  {
    id: "scope.exclusions",
    title: "検索の除外規則",
    description:
      "隠しファイルと隠しフォルダー、および依存・生成物のフォルダー（.git / node_modules / out / dist / release / .touwa）の中は検索対象に含めない。読めないファイルや壊れたシンボリックリンクは読み飛ばす",
    category: "scope",
    pattern: null,
    examples: [...SEARCH_SKIPPED_DIRS],
    limits: [],
    fields: [],
  },
  {
    id: "scope.fileSizeAndBinary",
    title: "大きなファイルとバイナリは除く",
    description:
      "上限バイトを超えるファイルと、NUL 文字を含むバイナリファイルは本文検索の対象から除く。ファイル名検索では名前だけを照合する",
    category: "scope",
    pattern: null,
    examples: [],
    limits: [
      limit("fileBytes", SEARCH_LIMITS.fileBytes, "bytes", "本文検索の対象になるファイルの大きさ"),
    ],
    fields: [],
  },
  {
    id: "scope.walk",
    title: "走査の件数と深さの上限",
    description:
      "検索対象の走査は上限件数のファイルまで・上限の深さまでで、それより先は対象に含めない",
    category: "scope",
    pattern: null,
    examples: [],
    limits: [
      limit("filesScanned", SEARCH_LIMITS.filesScanned, "count", "走査するファイル"),
      limit("walkDepth", SEARCH_LIMITS.walkDepth, "count", "走査で降りていく深さ"),
    ],
    fields: [],
  },
  {
    id: "results.maxResults",
    title: "結果の件数上限",
    description:
      "返す結果は既定で上限（既定値）まで、指定しても上限（最大値）を超えられない。1未満・整数でない指定は拒否する。本文検索で集める一致も上限件数で打ち切る",
    category: "results",
    pattern: "maxResults",
    examples: [],
    limits: [
      limit("resultsDefault", SEARCH_LIMITS.resultsDefault, "count", "結果の既定の上限"),
      limit("resultsMax", SEARCH_LIMITS.resultsMax, "count", "結果の上限の最大値"),
      limit("matchesCollected", SEARCH_LIMITS.matchesCollected, "count", "本文検索で集める一致"),
    ],
    fields: [],
  },
  {
    id: "results.lineText",
    title: "一致行の切り捨て",
    description:
      "一致行の文字列は上限文字で切って返し、相対パス・行・列と合わせて返す。絶対パスやファイル本文全体は返さない",
    category: "results",
    pattern: "lineText",
    examples: [],
    limits: [
      limit("lineChars", SEARCH_LIMITS.lineChars, "chars", "一致行の文字列の長さ"),
    ],
    fields: [
      { name: "relativePath", required: true, description: "一致したファイルの相対パス" },
      { name: "line", required: true, description: "一致した行（1始まり）" },
      { name: "column", required: true, description: "一致した列（1始まり）" },
      { name: "lineText", required: true, description: "一致行の文字列（上限で切り捨て）" },
    ],
  },
  {
    id: "results.shape",
    title: "結果の形と打ち切り表示",
    description:
      "本文検索は一致の一覧と打ち切り有無・検索したファイル数を返し、ワークベンチ検索は一致したファイル数も返す。ファイル名検索は相対パスの一覧と打ち切り有無を返す。置換は提供しない",
    category: "results",
    pattern: "matches / files",
    examples: [],
    limits: [],
    fields: [
      { name: "truncated", required: true, description: "上限で結果が打ち切られたか" },
      { name: "filesSearched", required: true, description: "本文検索で読んだファイル数" },
      { name: "filesMatched", required: false, description: "一致したファイル数（ワークベンチ検索のみ）" },
    ],
  },
  {
    id: "rate.frequency",
    title: "本文検索の頻度",
    description:
      "本文検索は拡張ごとに時間枠あたり上限回数までで、ワークスペース検索とワークベンチ検索で同じ枠を共有する。上限を超えた検索は実行せずに拒否する。ファイル名検索はこの枠に含めない",
    category: "rate",
    pattern: null,
    examples: [],
    limits: [
      limit("searchesPerWindow", SEARCH_LIMITS.searchesPerWindow, "count", "時間枠あたりの本文検索"),
      limit("searchWindowMs", SEARCH_LIMITS.searchWindowMs, "ms", "頻度上限の時間枠"),
    ],
    fields: [
      { name: "recentSearchCount", required: true, description: "この拡張が直近の時間枠で実行した本文検索の回数" },
    ],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離",
    description:
      "ワークスペース検索（workspace.findFiles / workspace.searchText）には workspace.search、ワークベンチ検索（search.search / search.findFiles）には workbench.search の宣言が必要で、この情報の参照は workbench.searchInfo とは分離した権限ゲートにする",
    category: "access",
    pattern: "workspace.search / workbench.search",
    examples: [],
    limits: [],
    fields: [
      { name: "canSearch", required: true, description: "この拡張が workspace.search を宣言しているか" },
      { name: "canWorkbenchSearch", required: true, description: "この拡張が workbench.search を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
  {
    id: "access.validation",
    title: "Main側での境界検証",
    description:
      "境界と上限の検証はすべて Main 側で行い、拡張側の申告だけで通すことはない。ワークスペースが切り替わっていたらワークベンチ検索は実行しない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
    ],
  },
];

/** 💡 IDから検索制限まわりの規則を取り出す。未知のIDは null。 */
export function searchRuleForId(id: string): SearchRuleInfo | null {
  return SEARCH_RULES.find((rule) => rule.id === id) ?? null;
}
