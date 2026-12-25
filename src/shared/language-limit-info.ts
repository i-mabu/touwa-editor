// 🔤 言語制限まわりの規則と上限の正本。
// 💡 上限は対応言語・ファイル種別、ワークベンチ操作、権限
// 💡 カタログの正本と同じ値を参照して、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで上限は変更
// 💡 できず、パス・本文・他の拡張の状態は返さない。
// 💡 対応言語の参照とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { LANGUAGE_INFOS, fileTypeInfos } from "./language-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 言語制限まわりの上限値。Main 側も同じ値を参照する。 */
export const LANGUAGE_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  catalogRuleCount: 3,
  fileTypeRuleCount: 2,
  detectRuleCount: 4,
  supportRuleCount: 3,
  requestRuleCount: 1,
  accessRuleCount: 3,
  languageCount: LANGUAGE_INFOS.length,
  fileTypeCount: fileTypeInfos().length,
  syntaxHighlightingCount: LANGUAGE_INFOS.filter(
    (language) => language.syntaxHighlighting,
  ).length,
  languageServerCount: LANGUAGE_INFOS.filter(
    (language) => language.languageServer,
  ).length,
  debuggableCount: LANGUAGE_INFOS.filter(
    (language) => language.debuggableExtensions.length > 0,
  ).length,
  languagesReturned: 100,
  languageIdChars: 64,
  pathChars: 1024,
  detections: 100,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 言語制限まわりの分類。 */
export type LanguageLimitCategoryId =
  | "catalog" | "fileType" | "detect" | "support"
  | "request" | "access";

/** 💡 言語制限まわりの分類の一覧と説明。 */
export const LANGUAGE_LIMIT_CATEGORY_VALUES: readonly {
  id: LanguageLimitCategoryId; description: string;
}[] = [
  { id: "catalog", description: "対応言語の一覧と取得の上限の扱い" },
  { id: "fileType", description: "ファイル種別の一覧と取得の上限の扱い" },
  { id: "detect", description: "ファイル名からの判定の上限の扱い" },
  { id: "support", description: "強調・言語サーバー・デバッグ対応の扱い" },
  { id: "request", description: "操作の頻度と応答の検証の上限の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 言語制限まわりの上限1件。単位は count / chars / ms。 */
export interface LanguageLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 言語制限まわりの規則1件の公開情報。 */
export interface LanguageLimitRuleInfo {
  id: string; title: string; description: string;
  category: LanguageLimitCategoryId; pattern: string | null;
  examples: string[]; limits: LanguageLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 言語制限まわりの規則が持つ項目。 */
export const LANGUAGE_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（catalog / fileType / detect / support / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function llLimit(name: string, value: number,
  unit: LanguageLimitLimitInfo["unit"],
  description: string): LanguageLimitLimitInfo {
  return { name, value, unit, description };
}
const L = LANGUAGE_LIMIT_LIMITS;

/** 💡 言語制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const LANGUAGE_LIMIT_RULES:
  readonly LanguageLimitRuleInfo[] = [
  { id: "catalog.list", title: "対応言語の一覧の上限",
    description: "返す対応言語には上限件数があり、超えた分は切って truncated が立つ。各項目はID・表示名・別名・ファイル種別・拡張子・ファイル名・対応の有無だけで、本文や実ファイルは読まない。この情報では言語名を返さない",
    category: "catalog", pattern: "languages.getAll(options?)",
    examples: ["truncated"],
    limits: [llLimit("languageCount", L.languageCount, "count", "対応言語の件数"),
      llLimit("languagesReturned", L.languagesReturned, "count", "返す対応言語の件数"),
      llLimit("catalogRuleCount", L.catalogRuleCount, "count", "対応言語まわりの規則の件数")],
    fields: [{ name: "languageCount", required: true, description: "対応言語の件数" }] },
  { id: "catalog.get", title: "言語IDによる取得の上限",
    description: "言語IDまたは別名は大文字小文字を区別せずに照合し、無い場合は null を返す。IDには上限文字があり、形式が不正な指定は拒否する",
    category: "catalog", pattern: "languages.get(id) / isSupported(id)",
    examples: [],
    limits: [llLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ")],
    fields: [] },
  { id: "catalog.aliases", title: "別名と拡張子の対応表",
    description: "判定は対応表の拡張子とファイル名だけに基づき、本文や実ファイルは読まない。未知の拡張子は plaintext へ落とし、対応表そのものはこの情報では変更できない",
    category: "catalog", pattern: null, examples: ["plaintext"],
    limits: [llLimit("languageCount", L.languageCount, "count", "対応言語の件数")],
    fields: [] },
  { id: "fileType.list", title: "ファイル種別の一覧の上限",
    description: "返すファイル種別には上限件数があり、超えた分は切って truncated が立つ。各項目はID・表示名・説明・言語IDと拡張子の集計だけで、この情報では種別名を返さない",
    category: "fileType", pattern: "languages.getFileTypes(options?)",
    examples: ["truncated"],
    limits: [llLimit("fileTypeCount", L.fileTypeCount, "count", "ファイル種別の件数"),
      llLimit("languagesReturned", L.languagesReturned, "count", "返すファイル種別の件数"),
      llLimit("fileTypeRuleCount", L.fileTypeRuleCount, "count", "ファイル種別まわりの規則の件数")],
    fields: [{ name: "fileTypeCount", required: true, description: "ファイル種別の件数" }] },
  { id: "fileType.get", title: "ファイル種別IDによる取得の上限",
    description: "ファイル種別IDは大文字小文字を区別せずに照合し、無い場合は null を返す。IDには上限文字があり、形式が不正な指定は拒否する",
    category: "fileType", pattern: "languages.getFileType(id)",
    examples: [],
    limits: [llLimit("languageIdChars", L.languageIdChars, "chars", "ファイル種別IDの長さ")],
    fields: [] },
  { id: "detect.single", title: "ファイル名からの判定",
    description: "ファイル名またはパスから言語とファイル種別を判定し、本文・実ファイルは読まない。絶対パスはファイル名だけを返し、この情報ではパスを返さない",
    category: "detect", pattern: "languages.detect(path)",
    examples: [],
    limits: [llLimit("pathChars", L.pathChars, "chars", "判定するファイル名またはパスの長さ"),
      llLimit("detectRuleCount", L.detectRuleCount, "count", "判定まわりの規則の件数")],
    fields: [] },
  { id: "detect.many", title: "まとめて判定する件数の上限",
    description: "まとめて判定できる件数には上限があり、範囲外の指定は拒否する。各項目は単体判定と同じ検証を通す",
    category: "detect", pattern: "languages.detectMany(paths)",
    examples: [],
    limits: [llLimit("detections", L.detections, "count", "まとめて判定できる件数"),
      llLimit("pathChars", L.pathChars, "chars", "判定するファイル名またはパスの長さ")],
    fields: [] },
  { id: "detect.path", title: "判定対象の検証",
    description: "空・上限文字超・制御文字を含む指定と、ファイル名が空・ドットだけになる指定は拒否する。検証はすべて Main 側でも行う",
    category: "detect", pattern: null, examples: [],
    limits: [llLimit("pathChars", L.pathChars, "chars", "判定するファイル名またはパスの長さ")],
    fields: [] },
  { id: "detect.fallback", title: "未知の拡張子の扱い",
    description: "対応表にない拡張子は plaintext / unknown として返し、既知かどうかもあわせて返す。未知であることを理由に判定そのものは失敗しない",
    category: "detect", pattern: null, examples: ["plaintext", "unknown"],
    limits: [],
    fields: [{ name: "known", required: true, description: "対応表にある言語かどうか" }] },
  { id: "support.highlighting", title: "シンタックス強調の対応",
    description: "強調に対応する言語は対応表で決まり、この情報では件数だけを返す。強調の有無は変更できない",
    category: "support", pattern: null, examples: [],
    limits: [llLimit("syntaxHighlightingCount", L.syntaxHighlightingCount, "count", "強調に対応する言語の件数"),
      llLimit("supportRuleCount", L.supportRuleCount, "count", "対応まわりの規則の件数")],
    fields: [{ name: "syntaxHighlightingCount", required: true, description: "強調に対応する言語の件数" }] },
  { id: "support.languageServer", title: "言語サーバーの対応",
    description: "言語サーバーへ渡すIDはエディタの言語IDと分けて対応表で決め、この情報では件数だけを返す。サーバーの起動や停止はできない",
    category: "support", pattern: null, examples: [],
    limits: [llLimit("languageServerCount", L.languageServerCount, "count", "言語サーバーに対応する言語の件数")],
    fields: [{ name: "languageServerCount", required: true, description: "言語サーバーに対応する言語の件数" }] },
  { id: "support.debuggable", title: "デバッグ対象の対応",
    description: "デバッグできる拡張子は対応表で決まり、この情報では言語の件数だけを返す。デバッグの開始はできない",
    category: "support", pattern: null, examples: [],
    limits: [llLimit("debuggableCount", L.debuggableCount, "count", "デバッグ対象の拡張子を持つ言語の件数")],
    fields: [{ name: "debuggableCount", required: true, description: "デバッグ対象の拡張子を持つ言語の件数" }] },
  { id: "request.frequency", title: "操作の頻度と応答の検証",
    description: "対応言語の参照と判定は拡張ごとに時間枠あたりの件数に上限があり、超える操作は拒否する。上限はワークベンチ操作とこの情報の参照で共通に数える。返る結果は Main 側で形を検証してから要求した拡張だけへ返す（fail-closed）。この情報では現在の件数と残り件数だけを返す",
    category: "request", pattern: null, examples: [],
    limits: [llLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      llLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      llLimit("requestRuleCount", L.requestRuleCount, "count", "頻度・検証まわりの規則の件数")],
    fields: [{ name: "operationCountInWindow", required: true, description: "この拡張の現在の時間枠内のワークベンチ操作の件数" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消える。対応表や利用者の作業はそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [llLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "対応言語の参照と判定には workbench.languages の宣言が必要で、この参照は workbench.languageLimitInfo とは分離した権限ゲートにする。パス・本文・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、操作の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workbench.languages",
    examples: [],
    limits: [llLimit("ruleCount", L.ruleCount, "count", "言語制限まわりの規則の件数"),
      llLimit("categoryCount", L.categoryCount, "count", "言語制限まわりの分類の件数"),
      llLimit("languageCount", L.languageCount, "count", "対応言語の件数"),
      llLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      llLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      llLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      llLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      llLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseLanguages", required: true, description: "この拡張が workbench.languages を宣言しているか" },
      { name: "canUseLanguageLimitInfo", required: true, description: "この拡張が workbench.languageLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。未知のフィールドは黙って無視せず拒否し、操作の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、パス・本文・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから言語制限まわりの規則を取り出す。未知のIDは null。 */
export function languageLimitRuleForId(
  id: string,
): LanguageLimitRuleInfo | null {
  return LANGUAGE_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
