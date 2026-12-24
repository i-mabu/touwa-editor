// 🧩 言語機能制限まわりの規則と上限の正本。
// 💡 上限は言語機能まわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、文書本文・
// 💡 絶対パス・他の拡張の状態は返さない。
// 💡 言語機能の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  LANGUAGE_FEATURE_CATEGORY_VALUES,
  LANGUAGE_FEATURE_LIMITS,
  LANGUAGE_FEATURE_RULES,
} from "./language-feature-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 言語機能制限まわりの上限値。Main 側も同じ値を参照する。 */
export const LANGUAGE_FEATURE_LIMIT_LIMITS = {
  ruleCount: LANGUAGE_FEATURE_RULES.length,
  categoryCount: LANGUAGE_FEATURE_CATEGORY_VALUES.length,
  providerRuleCount: LANGUAGE_FEATURE_RULES.filter(
    (rule) => rule.category === "provider",
  ).length,
  selectorRuleCount: LANGUAGE_FEATURE_RULES.filter(
    (rule) => rule.category === "selector",
  ).length,
  completionRuleCount: LANGUAGE_FEATURE_RULES.filter(
    (rule) => rule.category === "completion",
  ).length,
  hoverRuleCount: LANGUAGE_FEATURE_RULES.filter(
    (rule) => rule.category === "hover",
  ).length,
  definitionRuleCount: LANGUAGE_FEATURE_RULES.filter(
    (rule) => rule.category === "definition",
  ).length,
  requestRuleCount: LANGUAGE_FEATURE_RULES.filter(
    (rule) => rule.category === "request",
  ).length,
  accessRuleCount: LANGUAGE_FEATURE_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  providersPerExtension: LANGUAGE_FEATURE_LIMITS.providersPerExtension,
  languageIdsPerProvider: LANGUAGE_FEATURE_LIMITS.languageIdsPerProvider,
  languageIdChars: LANGUAGE_FEATURE_LIMITS.languageIdChars,
  triggerCharacters: LANGUAGE_FEATURE_LIMITS.triggerCharacters,
  triggerCharacterChars: LANGUAGE_FEATURE_LIMITS.triggerCharacterChars,
  completionItemsPerProvider:
    LANGUAGE_FEATURE_LIMITS.completionItemsPerProvider,
  completionItemsTotal: LANGUAGE_FEATURE_LIMITS.completionItemsTotal,
  completionLabelChars: LANGUAGE_FEATURE_LIMITS.completionLabelChars,
  completionDetailChars: LANGUAGE_FEATURE_LIMITS.completionDetailChars,
  completionDocumentationChars:
    LANGUAGE_FEATURE_LIMITS.completionDocumentationChars,
  completionInsertChars: LANGUAGE_FEATURE_LIMITS.completionInsertChars,
  completionKinds: LANGUAGE_FEATURE_LIMITS.completionKinds,
  hoverContentsChars: LANGUAGE_FEATURE_LIMITS.hoverContentsChars,
  definitionsPerProvider: LANGUAGE_FEATURE_LIMITS.definitionsPerProvider,
  positionMax: LANGUAGE_FEATURE_LIMITS.positionMax,
  wordChars: LANGUAGE_FEATURE_LIMITS.wordChars,
  lineChars: LANGUAGE_FEATURE_LIMITS.lineChars,
  pathChars: LANGUAGE_FEATURE_LIMITS.pathChars,
  requestsPerWindow: LANGUAGE_FEATURE_LIMITS.requestsPerWindow,
  requestWindowMs: LANGUAGE_FEATURE_LIMITS.requestWindowMs,
  requestTimeoutMs: LANGUAGE_FEATURE_LIMITS.requestTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 言語機能制限まわりの分類。 */
export type LanguageFeatureLimitCategoryId =
  | "provider" | "selector" | "completion" | "hover"
  | "definition" | "request" | "access";

/** 💡 言語機能制限まわりの分類の一覧と説明。 */
export const LANGUAGE_FEATURE_LIMIT_CATEGORY_VALUES: readonly {
  id: LanguageFeatureLimitCategoryId; description: string;
}[] = [
  { id: "provider", description: "言語機能プロバイダーの種類・件数・登録の上限の扱い" },
  { id: "selector", description: "対象言語とトリガー文字の上限の扱い" },
  { id: "completion", description: "補完候補の件数・文字列・種類の上限の扱い" },
  { id: "hover", description: "ホバーの本文と範囲の上限の扱い" },
  { id: "definition", description: "定義位置の件数・パス・範囲の上限の扱い" },
  { id: "request", description: "要求の内容・頻度・応答待ちとこの情報の参照の入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 言語機能制限まわりの上限1件。単位は count / chars / ms。 */
export interface LanguageFeatureLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 言語機能制限まわりの規則1件の公開情報。 */
export interface LanguageFeatureLimitRuleInfo {
  id: string; title: string; description: string;
  category: LanguageFeatureLimitCategoryId; pattern: string | null;
  examples: string[]; limits: LanguageFeatureLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 言語機能制限まわりの規則が持つ項目。 */
export const LANGUAGE_FEATURE_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（provider / selector / completion / hover / definition / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function lflLimit(name: string, value: number,
  unit: LanguageFeatureLimitLimitInfo["unit"],
  description: string): LanguageFeatureLimitLimitInfo {
  return { name, value, unit, description };
}
const L = LANGUAGE_FEATURE_LIMIT_LIMITS;

/** 💡 言語機能制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const LANGUAGE_FEATURE_LIMIT_RULES:
  readonly LanguageFeatureLimitRuleInfo[] = [
  { id: "provider.kinds", title: "提供できる言語機能の種類",
    description: "提供できるのは補完（completion）・ホバー（hover）・定義（definition）の3種類だけで、それ以外の種類は拒否する",
    category: "provider", pattern: "completion / hover / definition",
    examples: ["completion", "hover", "definition"],
    limits: [lflLimit("providerRuleCount", L.providerRuleCount, "count", "プロバイダーまわりの規則の件数")],
    fields: [] },
  { id: "provider.count", title: "プロバイダーの件数上限",
    description: "言語機能プロバイダーは種類を問わず拡張ごとに上限件数までで、上限を超える登録は拒否する",
    category: "provider", pattern: null, examples: [],
    limits: [lflLimit("providersPerExtension", L.providersPerExtension, "count", "拡張ごとのプロバイダー")],
    fields: [
      { name: "providerCount", required: true, description: "この拡張が登録済みのプロバイダー件数" },
      { name: "completionProviderCount", required: true, description: "この拡張の補完プロバイダー件数" },
      { name: "hoverProviderCount", required: true, description: "この拡張のホバープロバイダー件数" },
      { name: "definitionProviderCount", required: true, description: "この拡張の定義プロバイダー件数" },
      { name: "providersPerExtension", required: true, description: "この拡張のプロバイダー件数上限" }] },
  { id: "provider.registration", title: "登録と解除",
    description: "登録はワークスペースが開かれている場合だけでき、activate 中の登録は ready 前に完了する。解除できるのは自分が登録したプロバイダーだけで、無効化・ホスト終了で消える。ワークスペースの場所そのものは返さない",
    category: "provider",
    pattern: "registerCompletionItemProvider / registerHoverProvider / registerDefinitionProvider",
    examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "selector.languages", title: "対象言語の指定",
    description: "対象は言語IDの文字列・{ language }・その配列で、上限件数まで。* は全言語を表す。言語IDは英数字で始まる上限文字までで、重複は取り除く",
    category: "selector", pattern: "selector", examples: ["typescript", "*"],
    limits: [lflLimit("languageIdsPerProvider", L.languageIdsPerProvider, "count", "プロバイダーごとの対象言語"),
      lflLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ"),
      lflLimit("selectorRuleCount", L.selectorRuleCount, "count", "対象指定まわりの規則の件数")],
    fields: [] },
  { id: "selector.triggerCharacters", title: "補完のトリガー文字",
    description: "トリガー文字は上限件数までで、各要素は上限文字まで。空文字と制御文字は拒否し、重複は取り除く",
    category: "selector", pattern: "triggerCharacters", examples: ["."],
    limits: [lflLimit("triggerCharacters", L.triggerCharacters, "count", "トリガー文字"),
      lflLimit("triggerCharacterChars", L.triggerCharacterChars, "chars", "トリガー文字1件の長さ")],
    fields: [] },
  { id: "completion.items", title: "補完候補の件数上限",
    description: "補完候補はプロバイダーごとに上限件数までで、集約後は上限件数で打ち切る。上限を超える戻り値はそのプロバイダーの結果として使わない",
    category: "completion", pattern: "items", examples: [],
    limits: [lflLimit("completionItemsPerProvider", L.completionItemsPerProvider, "count", "プロバイダーごとの補完候補"),
      lflLimit("completionItemsTotal", L.completionItemsTotal, "count", "集約後の補完候補"),
      lflLimit("completionRuleCount", L.completionRuleCount, "count", "補完まわりの規則の件数")],
    fields: [{ name: "completionItemsTotal", required: true, description: "この拡張の補完候補の集約上限" }] },
  { id: "completion.text", title: "補完候補の文字列上限",
    description: "label は必須で上限文字まで切り詰め、空になった候補は使わない。detail・documentation・insertText・filterText・sortText も上限で切り詰め、insertText 未指定時は label、filterText と sortText 未指定時は label を使う",
    category: "completion", pattern: "label / detail / documentation / insertText",
    examples: [],
    limits: [lflLimit("completionLabelChars", L.completionLabelChars, "chars", "label・filterText・sortText の長さ"),
      lflLimit("completionDetailChars", L.completionDetailChars, "chars", "detail の長さ"),
      lflLimit("completionDocumentationChars", L.completionDocumentationChars, "chars", "documentation の長さ"),
      lflLimit("completionInsertChars", L.completionInsertChars, "chars", "insertText の長さ")],
    fields: [
      { name: "label", required: true, description: "補完候補の表示名" },
      { name: "detail", required: false, description: "補完候補の詳細" },
      { name: "documentation", required: false, description: "補完候補の説明" },
      { name: "insertText", required: false, description: "挿入する文字列" }] },
  { id: "completion.kind", title: "補完候補の種類",
    description: "kind は名前か LSP の数値で指定でき、未知の種類は text に落とす",
    category: "completion", pattern: "kind", examples: ["function", "keyword"],
    limits: [lflLimit("completionKinds", L.completionKinds, "count", "補完候補の種類")],
    fields: [] },
  { id: "hover.contents", title: "ホバーの本文上限",
    description: "ホバーの contents は文字列か文字列配列で、連結後に上限文字で切り詰める。空のホバーは結果に含めない",
    category: "hover", pattern: "contents", examples: [],
    limits: [lflLimit("hoverContentsChars", L.hoverContentsChars, "chars", "ホバーの本文の長さ"),
      lflLimit("hoverRuleCount", L.hoverRuleCount, "count", "ホバーまわりの規則の件数")],
    fields: [{ name: "contents", required: true, description: "ホバーの表示用テキスト" }] },
  { id: "hover.range", title: "ホバーの範囲",
    description: "範囲は行・列とも1始まりで上限まで、終了位置は開始位置より前にできない。範囲が無ければ null として扱う",
    category: "hover", pattern: "range", examples: [],
    limits: [lflLimit("positionMax", L.positionMax, "count", "行・列の最大値")],
    fields: [
      { name: "startLine", required: true, description: "開始行（1始まり）" },
      { name: "startColumn", required: true, description: "開始列（1始まり）" },
      { name: "endLine", required: false, description: "終了行（未指定時は開始行）" },
      { name: "endColumn", required: false, description: "終了列（未指定時は開始列）" }] },
  { id: "definition.locations", title: "定義位置の件数とパス",
    description: "定義位置はプロバイダーごとに上限件数までで、ワークスペース内の相対パスだけを受け付ける。絶対パス・..・ワークスペース外へのシンボリックリンクが1件でも含まれれば全体を使わない",
    category: "definition", pattern: "relativePath", examples: ["src/main.ts"],
    limits: [lflLimit("definitionsPerProvider", L.definitionsPerProvider, "count", "プロバイダーごとの定義位置"),
      lflLimit("definitionRuleCount", L.definitionRuleCount, "count", "定義まわりの規則の件数")],
    fields: [{ name: "relativePath", required: true, description: "定義先の相対パス" }] },
  { id: "definition.range", title: "定義位置の範囲",
    description: "定義位置には行が必要で、行・列とも1始まりで上限まで、終了位置は開始位置より前にできない",
    category: "definition", pattern: "line / column", examples: [],
    limits: [lflLimit("positionMax", L.positionMax, "count", "行・列の最大値")],
    fields: [
      { name: "line", required: true, description: "定義先の行（1始まり）" },
      { name: "column", required: false, description: "定義先の列（1始まり）" },
      { name: "endLine", required: false, description: "終了行（未指定時は開始行）" },
      { name: "endColumn", required: false, description: "終了列（未指定時は開始列）" }] },
  { id: "request.payload", title: "要求で渡す内容",
    description: "要求は言語ID・相対パス・行・列・単語・現在行だけに絞り、文書本文全体や絶対パスは渡さない。単語と現在行は上限文字で切り詰め、形が不正な要求は結果なしとして扱う",
    category: "request", pattern: "document / position", examples: [],
    limits: [lflLimit("wordChars", L.wordChars, "chars", "単語の長さ"),
      lflLimit("lineChars", L.lineChars, "chars", "現在行の長さ"),
      lflLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      lflLimit("positionMax", L.positionMax, "count", "行・列の最大値"),
      lflLimit("requestRuleCount", L.requestRuleCount, "count", "要求まわりの規則の件数")],
    fields: [
      { name: "relativePath", required: true, description: "対象ファイルの相対パス" },
      { name: "languageId", required: true, description: "対象ファイルの言語ID" },
      { name: "lineText", required: true, description: "現在行の文字列（上限で切り捨て）" },
      { name: "word", required: true, description: "カーソル位置の単語（上限で切り捨て）" }] },
  { id: "request.frequency", title: "要求と参照の頻度・応答待ち",
    description: "言語機能の要求は拡張ごとに時間枠あたり上限回数までで、補完・ホバー・定義で同じ枠を共有し、上限を超えた拡張へは要求しない。応答は上限時間まで待ち、時間切れや失敗したプロバイダーは結果から外して他の結果は使う。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [lflLimit("requestsPerWindow", L.requestsPerWindow, "count", "時間枠あたりの要求"),
      lflLimit("requestWindowMs", L.requestWindowMs, "ms", "頻度上限の時間枠"),
      lflLimit("requestTimeoutMs", L.requestTimeoutMs, "ms", "応答待ちの上限"),
      lflLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      lflLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [
      { name: "recentRequestCount", required: true, description: "この拡張が直近の時間枠で受けた要求の回数" },
      { name: "requestsPerWindow", required: true, description: "この拡張の時間枠あたりの要求の上限" }] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "languageFeatureLimitInfo.getAll(options?)",
    examples: [],
    limits: [lflLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      lflLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "言語機能の提供には languages の宣言が必要で、この参照は workbench.languageFeatureLimitInfo とは分離した権限ゲートにし、言語機能の情報の参照（workbench.languageFeatureInfo）や検索制限の情報の参照（workbench.searchLimitInfo）とも分離する。文書本文・絶対パス・ワークスペースの場所・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限は変更できず、境界と上限の検証はすべて Main 側で行い、所有ウィンドウの対象言語に合うプロバイダーだけへ要求する。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "languages", examples: [],
    limits: [lflLimit("ruleCount", L.ruleCount, "count", "言語機能まわりの規則の件数"),
      lflLimit("categoryCount", L.categoryCount, "count", "言語機能まわりの分類の件数"),
      lflLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      lflLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseLanguageFeatureInfo", required: true, description: "この拡張が workbench.languageFeatureInfo を宣言しているか" },
      { name: "canUseLanguageFeatureLimitInfo", required: true, description: "この拡張が workbench.languageFeatureLimitInfo を宣言しているか" },
      { name: "canProvideLanguageFeatures", required: true, description: "この拡張が languages を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDから言語機能制限まわりの規則を取り出す。未知のIDは null。 */
export function languageFeatureLimitRuleForId(
  id: string,
): LanguageFeatureLimitRuleInfo | null {
  return LANGUAGE_FEATURE_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
