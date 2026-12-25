// 🔤 言語サーバー制限まわりの規則と上限の正本。
// 💡 上限は言語サーバー（LSP）まわりの実在する制限を集約し、
// 💡 Main 側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 言語機能の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 言語サーバー制限まわりの上限値。Main 側も同じ値を参照する。 */
export const LANGUAGE_SERVER_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  serverRuleCount: 3,
  documentRuleCount: 3,
  completionRuleCount: 3,
  diagnosticsRuleCount: 2,
  requestRuleCount: 4,
  accessRuleCount: 1,
  serversPerWorkspace: 1,
  serverSearchDepth: 6,
  bufferBytes: 32_000_000,
  requestTimeoutMs: 30_000,
  shutdownTimeoutMs: 3_000,
  completionItems: 200,
  requestMethods: 3,
  diagnosticSeverities: 2,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 言語サーバー制限まわりの分類。 */
export type LanguageServerLimitCategoryId =
  | "server" | "document" | "completion"
  | "diagnostics" | "request" | "access";

/** 💡 言語サーバー制限まわりの分類の一覧と説明。 */
export const LANGUAGE_SERVER_LIMIT_CATEGORY_VALUES: readonly {
  id: LanguageServerLimitCategoryId; description: string;
}[] = [
  { id: "server", description: "言語サーバーの件数・探索・起動と停止の上限の扱い" },
  { id: "document", description: "文書の同期とワークスペース境界の扱い" },
  { id: "completion", description: "補完候補・ホバー・シグネチャヘルプの上限の扱い" },
  { id: "diagnostics", description: "診断の写像と深刻度の扱い" },
  { id: "request", description: "要求の種類・応答待ち・受信バッファとこの情報の参照の入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 言語サーバー制限まわりの上限1件。単位は count / bytes / chars / ms。 */
export interface LanguageServerLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "bytes" | "chars" | "ms";
  description: string;
}

/** 💡 言語サーバー制限まわりの規則1件の公開情報。 */
export interface LanguageServerLimitRuleInfo {
  id: string; title: string; description: string;
  category: LanguageServerLimitCategoryId; pattern: string | null;
  examples: string[]; limits: LanguageServerLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 言語サーバー制限まわりの規則が持つ項目。 */
export const LANGUAGE_SERVER_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（server / document / completion / diagnostics / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function lslLimit(name: string, value: number,
  unit: LanguageServerLimitLimitInfo["unit"],
  description: string): LanguageServerLimitLimitInfo {
  return { name, value, unit, description };
}
const L = LANGUAGE_SERVER_LIMIT_LIMITS;

/** 💡 言語サーバー制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const LANGUAGE_SERVER_LIMIT_RULES:
  readonly LanguageServerLimitRuleInfo[] = [
  { id: "server.single", title: "ワークスペースごとのサーバー件数",
    description: "言語サーバーはワークスペースごとに1件だけを遅延起動し、別のワークスペースへ切り替えると前のサーバーを終了する。サーバーの場所そのものは返さない",
    category: "server", pattern: null, examples: [],
    limits: [lslLimit("serversPerWorkspace", L.serversPerWorkspace, "count", "ワークスペースごとの言語サーバー"),
      lslLimit("serverRuleCount", L.serverRuleCount, "count", "サーバーまわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "server.discovery", title: "サーバー入口の探索",
    description: "サーバーの入口はワークスペース側を先に探し、無ければ本体同梱側を探す。探索は上限階層までで、見つからなければ言語サーバーなしとして扱う。探索したパスは返さない",
    category: "server", pattern: null, examples: [],
    limits: [lslLimit("serverSearchDepth", L.serverSearchDepth, "count", "入口探索の階層")],
    fields: [] },
  { id: "server.lifecycle", title: "起動と停止",
    description: "起動は最初の対象文書を開いたときに行い、初期化に失敗したら言語サーバーなしとして扱う。停止は shutdown の応答を上限時間まで待ち、時間切れでも終了を続ける",
    category: "server", pattern: "initialize / shutdown / exit", examples: [],
    limits: [lslLimit("shutdownTimeoutMs", L.shutdownTimeoutMs, "ms", "停止時の応答待ちの上限")],
    fields: [] },
  { id: "document.sync", title: "文書の同期方式",
    description: "開いた文書は全文同期で写し、変更のたびに版番号を1つ進めて全文を送る。対象言語でない文書は同期しない。文書本文はこの情報では返さない",
    category: "document", pattern: "didOpen / didChange / didClose", examples: [],
    limits: [lslLimit("documentRuleCount", L.documentRuleCount, "count", "文書まわりの規則の件数")],
    fields: [] },
  { id: "document.reopen", title: "開き直しと閉じ方",
    description: "既に開いている文書を開き直すと変更として扱い、閉じるとその文書の診断を空にして知らせる",
    category: "document", pattern: null, examples: [], limits: [], fields: [] },
  { id: "document.scope", title: "ワークスペース境界",
    description: "サーバーから届いた診断はワークスペース内の相対パスへ写せるものだけを受け付け、ワークスペース外の診断は使わない。絶対パスは返さない",
    category: "document", pattern: null, examples: [], limits: [], fields: [] },
  { id: "completion.items", title: "補完候補の件数上限",
    description: "補完候補は上限件数で打ち切り、label が空の候補は使わない",
    category: "completion", pattern: "textDocument/completion", examples: [],
    limits: [lslLimit("completionItems", L.completionItems, "count", "補完候補"),
      lslLimit("completionRuleCount", L.completionRuleCount, "count", "補完まわりの規則の件数")],
    fields: [{ name: "completionItems", required: true, description: "補完候補の集約上限" }] },
  { id: "completion.mapping", title: "補完候補の写像",
    description: "挿入文字列は textEdit・insertText・label の順に選び、範囲は1始まりへ写す。詳細と説明は文字列として写し、形が不正な候補は使わない",
    category: "completion", pattern: "label / detail / documentation / insertText",
    examples: [], limits: [],
    fields: [
      { name: "label", required: true, description: "補完候補の表示名" },
      { name: "detail", required: false, description: "補完候補の詳細" },
      { name: "documentation", required: false, description: "補完候補の説明" },
      { name: "insertText", required: false, description: "挿入する文字列" }] },
  { id: "completion.hoverSignature", title: "ホバーとシグネチャヘルプ",
    description: "ホバーは本文が空なら結果なしとして扱い、シグネチャヘルプは署名が無ければ結果なしとして扱う。本文はこの情報では返さない",
    category: "completion", pattern: "textDocument/hover / textDocument/signatureHelp",
    examples: [], limits: [], fields: [] },
  { id: "diagnostics.mapping", title: "診断の写像",
    description: "診断は行・列を1始まりへ写し、コードとメッセージは文字列として写す。形が不正な診断は既定値で写す",
    category: "diagnostics", pattern: "publishDiagnostics", examples: [],
    limits: [lslLimit("diagnosticsRuleCount", L.diagnosticsRuleCount, "count", "診断まわりの規則の件数")],
    fields: [] },
  { id: "diagnostics.severity", title: "診断の深刻度",
    description: "深刻度は error と warning の2種類へ写し、error 以外は warning として扱う",
    category: "diagnostics", pattern: "error / warning", examples: ["error", "warning"],
    limits: [lslLimit("diagnosticSeverities", L.diagnosticSeverities, "count", "診断の深刻度の種類")],
    fields: [] },
  { id: "request.methods", title: "要求できる種類",
    description: "文書への要求は補完・ホバー・シグネチャヘルプの3種類だけで、開いていない文書への要求は結果なしとして扱う",
    category: "request",
    pattern: "textDocument/completion / textDocument/hover / textDocument/signatureHelp",
    examples: [],
    limits: [lslLimit("requestMethods", L.requestMethods, "count", "要求の種類"),
      lslLimit("requestRuleCount", L.requestRuleCount, "count", "要求まわりの規則の件数")],
    fields: [] },
  { id: "request.timeout", title: "応答待ちの上限",
    description: "要求の応答は上限時間まで待ち、時間切れ・失敗・サーバー終了の場合は結果なしとして扱う。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [lslLimit("requestTimeoutMs", L.requestTimeoutMs, "ms", "応答待ちの上限"),
      lslLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      lslLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.buffer", title: "受信バッファの上限",
    description: "受信バッファは上限バイトまでで、超えた場合や枠組みが壊れた場合はその流れを捨てる。ヘッダーが不正なメッセージは受け付けない",
    category: "request", pattern: "Content-Length", examples: [],
    limits: [lslLimit("bufferBytes", L.bufferBytes, "bytes", "受信バッファの大きさ")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "languageServerLimitInfo.getAll(options?)",
    examples: [],
    limits: [lslLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      lslLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "言語サーバーの利用は本体の文書操作に属し、この参照は workbench.languageServerLimitInfo とは分離した権限ゲートにし、言語機能制限の情報の参照（workbench.languageFeatureLimitInfo）や言語制限の情報の参照（workbench.languageLimitInfo）とも分離する。パス・文書本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [lslLimit("ruleCount", L.ruleCount, "count", "言語サーバーまわりの規則の件数"),
      lslLimit("categoryCount", L.categoryCount, "count", "言語サーバーまわりの分類の件数"),
      lslLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      lslLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseLanguageFeatureLimitInfo", required: true, description: "この拡張が workbench.languageFeatureLimitInfo を宣言しているか" },
      { name: "canUseLanguageLimitInfo", required: true, description: "この拡張が workbench.languageLimitInfo を宣言しているか" },
      { name: "canUseLanguageServerLimitInfo", required: true, description: "この拡張が workbench.languageServerLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDから言語サーバー制限まわりの規則を取り出す。未知のIDは null。 */
export function languageServerLimitRuleForId(
  id: string,
): LanguageServerLimitRuleInfo | null {
  return LANGUAGE_SERVER_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
