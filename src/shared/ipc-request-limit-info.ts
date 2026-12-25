// 🔌 IPCリクエスト制限まわりの規則と上限の正本。
// 💡 上限はMain側IPC検証の実在する制限を集約し、
// 💡 IPC検証側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 イベント購読・プロセス実行の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 IPCリクエスト制限まわりの上限値。IPC検証側も同じ値を参照する。 */
export const IPC_REQUEST_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  mutationRuleCount: 3,
  historyRuleCount: 3,
  debugRuleCount: 3,
  documentRuleCount: 3,
  requestRuleCount: 3,
  accessRuleCount: 1,
  mutationPaths: 200,
  mutationOperations: 3,
  logLimit: 100,
  commitMessageChars: 4000,
  breakpoints: 500,
  maxLine: 1_000_000,
  maxColumn: 100_000,
  documentChars: 2_000_000,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 IPCリクエスト制限まわりの分類。 */
export type IpcRequestLimitCategoryId =
  | "mutation" | "history" | "debug"
  | "document" | "request" | "access";

/** 💡 IPCリクエスト制限まわりの分類の一覧と説明。 */
export const IPC_REQUEST_LIMIT_CATEGORY_VALUES: readonly {
  id: IpcRequestLimitCategoryId; description: string;
}[] = [
  { id: "mutation", description: "変更対象パスの件数と要素の検証の扱い" },
  { id: "history", description: "ログ件数とコミットメッセージの上限の扱い" },
  { id: "debug", description: "ブレークポイント件数と行番号の上限の扱い" },
  { id: "document", description: "文書文字数と位置・送信元の検証の扱い" },
  { id: "request", description: "この情報の参照の頻度と一覧・IDの入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 IPCリクエスト制限まわりの上限1件。単位は count / chars / ms。 */
export interface IpcRequestLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 IPCリクエスト制限まわりの規則1件の公開情報。 */
export interface IpcRequestLimitRuleInfo {
  id: string; title: string; description: string;
  category: IpcRequestLimitCategoryId; pattern: string | null;
  examples: string[]; limits: IpcRequestLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 IPCリクエスト制限まわりの規則が持つ項目。 */
export const IPC_REQUEST_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（mutation / history / debug / document / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function irlLimit(name: string, value: number,
  unit: IpcRequestLimitLimitInfo["unit"],
  description: string): IpcRequestLimitLimitInfo {
  return { name, value, unit, description };
}
const L = IPC_REQUEST_LIMIT_LIMITS;

/** 💡 IPCリクエスト制限まわりの規則の一覧。IPC検証側と同じ上限を参照する。 */
export const IPC_REQUEST_LIMIT_RULES:
  readonly IpcRequestLimitRuleInfo[] = [
  { id: "mutation.paths", title: "変更対象パスの件数上限",
    description: "ステージ・アンステージ・破棄へ一度に渡せる変更対象パスは上限件数までで、超えた一覧は拒否する。パス自体は返さない",
    category: "mutation", pattern: null, examples: [],
    limits: [irlLimit("mutationPaths", L.mutationPaths, "count", "一度に渡せる変更対象パス"),
      irlLimit("mutationRuleCount", L.mutationRuleCount, "count", "変更対象まわりの規則の件数")],
    fields: [] },
  { id: "mutation.entries", title: "変更対象パスの要素検証",
    description: "変更対象パスの一覧は配列で、要素はすべて文字列でなければ拒否する。要素の内容は返さない",
    category: "mutation", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "mutation.operations", title: "変更操作の種類",
    description: "パス一覧の上限が掛かる変更操作はステージ・アンステージ・破棄の決まった種類だけで、他の操作へは流用しない",
    category: "mutation", pattern: null,
    examples: ["git:stage", "git:unstage", "git:discard"],
    limits: [irlLimit("mutationOperations", L.mutationOperations, "count", "パス一覧上限が掛かる変更操作")],
    fields: [] },
  { id: "history.logLimit", title: "ログ件数の上限",
    description: "履歴ログの取得件数は1件以上上限件数以下の整数だけで、それ以外の指定は拒否する",
    category: "history", pattern: null, examples: [],
    limits: [irlLimit("logLimit", L.logLimit, "count", "履歴ログの取得件数"),
      irlLimit("historyRuleCount", L.historyRuleCount, "count", "履歴まわりの規則の件数")],
    fields: [] },
  { id: "history.commitMessage", title: "コミットメッセージの長さ上限",
    description: "コミットメッセージは上限文字以内の文字列だけで、超えた指定や文字列でない指定は拒否する。本文は返さない",
    category: "history", pattern: null, examples: [],
    limits: [irlLimit("commitMessageChars", L.commitMessageChars, "chars", "コミットメッセージの長さ")],
    fields: [] },
  { id: "history.validation", title: "履歴入力の検証位置",
    description: "ログ件数とコミットメッセージはMain側で実行時検証し、レンダラー側の型は信用しない",
    category: "history", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "debug.breakpoints", title: "ブレークポイントの件数上限",
    description: "一度に渡せるブレークポイントと行番号一覧は上限件数までで、超えた一覧は拒否する。対象パスは返さない",
    category: "debug", pattern: null, examples: [],
    limits: [irlLimit("breakpoints", L.breakpoints, "count", "一度に渡せるブレークポイント"),
      irlLimit("debugRuleCount", L.debugRuleCount, "count", "デバッグまわりの規則の件数")],
    fields: [] },
  { id: "debug.line", title: "ブレークポイント行の上限",
    description: "ブレークポイントの行は1以上上限以下の整数だけで、範囲外や整数でない指定は拒否する",
    category: "debug", pattern: null, examples: [],
    limits: [irlLimit("maxLine", L.maxLine, "count", "行番号の上限")],
    fields: [] },
  { id: "debug.entry", title: "ブレークポイント要素の検証",
    description: "ブレークポイントの各要素は相対パス文字列と行番号を持つ形だけを受け付け、形が違う要素は拒否する。相対パスは返さない",
    category: "debug", pattern: null, examples: [],
    limits: [],
    fields: [
      { name: "relativePath", required: true, description: "ワークスペース内の相対パス" },
      { name: "line", required: true, description: "ブレークポイントの行" }] },
  { id: "document.chars", title: "文書文字数の上限",
    description: "IPCで渡せる文書本文は上限文字以内の文字列だけで、超えた本文や文字列でない指定は拒否する。本文は返さない",
    category: "document", pattern: null, examples: [],
    limits: [irlLimit("documentChars", L.documentChars, "chars", "文書本文の長さ"),
      irlLimit("documentRuleCount", L.documentRuleCount, "count", "文書まわりの規則の件数")],
    fields: [] },
  { id: "document.position", title: "位置の上限",
    description: "位置の行と列はどちらも1以上それぞれの上限以下の整数だけで、範囲外や整数でない指定は拒否する",
    category: "document", pattern: null, examples: [],
    limits: [irlLimit("maxLine", L.maxLine, "count", "行番号の上限"),
      irlLimit("maxColumn", L.maxColumn, "count", "列番号の上限")],
    fields: [
      { name: "line", required: true, description: "位置の行" },
      { name: "column", required: true, description: "位置の列" }] },
  { id: "document.senderScope", title: "送信元ごとの範囲",
    description: "ワークスペース操作は送信したウィンドウが開いたワークスペースの範囲に限られ、他のウィンドウの範囲へは及ばない。場所は返さない",
    category: "document", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "request.rate", title: "この情報の参照頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [irlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      irlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      irlLimit("requestRuleCount", L.requestRuleCount, "count", "参照まわりの規則の件数")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "ipcRequestLimitInfo.getAll(options?)",
    examples: [],
    limits: [irlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      irlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "request.selfCounts", title: "自身の件数の参照",
    description: "自身の参照ではこの拡張の可否と件数・上限だけを返し、パスや本文や他の拡張の状態は返さない",
    category: "request", pattern: "ipcRequestLimitInfo.getSelf()",
    examples: [], limits: [],
    fields: [
      { name: "registeredCommandCount", required: true, description: "この拡張が登録したコマンドの件数" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "この参照は workbench.ipcRequestLimitInfo の宣言が必要で、イベント購読制限の情報の参照（workbench.eventSubscriptionLimitInfo）やプロセス実行制限の情報の参照（workbench.processExecutionLimitInfo）とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限・IPC検証は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [irlLimit("ruleCount", L.ruleCount, "count", "IPCリクエストまわりの規則の件数"),
      irlLimit("categoryCount", L.categoryCount, "count", "IPCリクエストまわりの分類の件数"),
      irlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      irlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseProcessExecutionLimitInfo", required: true, description: "この拡張が workbench.processExecutionLimitInfo を宣言しているか" },
      { name: "canUseEventSubscriptionLimitInfo", required: true, description: "この拡張が workbench.eventSubscriptionLimitInfo を宣言しているか" },
      { name: "canUseIpcRequestLimitInfo", required: true, description: "この拡張が workbench.ipcRequestLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからIPCリクエスト制限まわりの規則を取り出す。未知のIDは null。 */
export function ipcRequestLimitRuleForId(
  id: string,
): IpcRequestLimitRuleInfo | null {
  return IPC_REQUEST_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
