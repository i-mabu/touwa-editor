// 🌿 Git操作実行制限まわりの規則と上限の正本。
// 💡 上限はMain側Git実行の実在する制限を集約し、
// 💡 実行側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 Git制限・型チェック実行制限の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 Git操作実行制限まわりの上限値。実行側も同じ値を参照する。 */
export const GIT_OPERATION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  readingRuleCount: 3,
  mutationRuleCount: 3,
  commitRuleCount: 3,
  syncRuleCount: 3,
  requestRuleCount: 3,
  accessRuleCount: 1,
  baseArguments: 3,
  statusEntries: 2000,
  statusEntryKinds: 5,
  logDefault: 30,
  logMax: 100,
  logFields: 5,
  mutationPaths: 200,
  mutationOperations: 3,
  commitMessageChars: 4000,
  syncTimeoutMs: 60_000,
  syncOperations: 3,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 Git操作実行制限まわりの分類。 */
export type GitOperationLimitCategoryId =
  | "reading" | "mutation" | "commit"
  | "sync" | "request" | "access";

/** 💡 Git操作実行制限まわりの分類の一覧と説明。 */
export const GIT_OPERATION_LIMIT_CATEGORY_VALUES: readonly {
  id: GitOperationLimitCategoryId; description: string;
}[] = [
  { id: "reading", description: "状態と履歴の取得件数・項目・種類の上限の扱い" },
  { id: "mutation", description: "変更対象パスの件数・境界検証・操作の種類の扱い" },
  { id: "commit", description: "コミット文の必須条件・文字数・固定形式の扱い" },
  { id: "sync", description: "取得・取り込み・送信の形式と実行時間の上限の扱い" },
  { id: "request", description: "この情報の参照の頻度と一覧・IDの入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 Git操作実行制限まわりの上限1件。単位は count / chars / ms / bytes。 */
export interface GitOperationLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms" | "bytes";
  description: string;
}

/** 💡 Git操作実行制限まわりの規則1件の公開情報。 */
export interface GitOperationLimitRuleInfo {
  id: string; title: string; description: string;
  category: GitOperationLimitCategoryId; pattern: string | null;
  examples: string[]; limits: GitOperationLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 Git操作実行制限まわりの規則が持つ項目。 */
export const GIT_OPERATION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（reading / mutation / commit / sync / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function golLimit(name: string, value: number,
  unit: GitOperationLimitLimitInfo["unit"],
  description: string): GitOperationLimitLimitInfo {
  return { name, value, unit, description };
}
const L = GIT_OPERATION_LIMIT_LIMITS;

/** 💡 Git操作実行制限まわりの規則の一覧。実行側と同じ上限を参照する。 */
export const GIT_OPERATION_LIMIT_RULES:
  readonly GitOperationLimitRuleInfo[] = [
  { id: "reading.statusEntries", title: "状態項目の上限",
    description: "状態の変更項目は上限件数までで、超えた場合は先頭から上限件数だけを返して切り詰め有無を示す。パスはこの情報では返さない",
    category: "reading", pattern: "git status --porcelain=v2 --branch", examples: [],
    limits: [golLimit("statusEntries", L.statusEntries, "count", "返す状態項目の件数"),
      golLimit("readingRuleCount", L.readingRuleCount, "count", "読み取りまわりの規則の件数")],
    fields: [{ name: "truncated", required: true, description: "状態項目が切り詰められたか" }] },
  { id: "reading.statusKinds", title: "状態項目の種類",
    description: "状態項目の種類は決まった種類だけで、それ以外の行は項目として取り込まない",
    category: "reading", pattern: "kind",
    examples: ["tracked", "renamed", "unmerged", "untracked", "ignored"],
    limits: [golLimit("statusEntryKinds", L.statusEntryKinds, "count", "状態項目の種類")],
    fields: [] },
  { id: "reading.logLimit", title: "履歴件数の上限",
    description: "履歴は既定件数で取得し、指定があっても上限件数までに丸める。件名と作者名はこの情報では返さない",
    category: "reading", pattern: "git log -n<limit>", examples: [],
    limits: [golLimit("logDefault", L.logDefault, "count", "履歴の既定の件数"),
      golLimit("logMax", L.logMax, "count", "履歴の最大件数"),
      golLimit("logFields", L.logFields, "count", "履歴1件の項目")],
    fields: [] },
  { id: "mutation.paths", title: "変更対象パスの上限",
    description: "一度の変更で渡せるパスには上限件数があり、空の一覧と上限超過は拒否する。パスはこの情報では返さない",
    category: "mutation", pattern: null, examples: [],
    limits: [golLimit("mutationPaths", L.mutationPaths, "count", "一度に渡せる変更対象パス"),
      golLimit("mutationRuleCount", L.mutationRuleCount, "count", "変更まわりの規則の件数")],
    fields: [] },
  { id: "mutation.boundary", title: "変更対象の境界検証",
    description: "変更対象はワークスペース境界で再検証してから区切りの後ろへ渡し、境界の外へは及ばない。場所は返さない",
    category: "mutation", pattern: "-- <paths>", examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "mutation.operations", title: "変更操作の種類",
    description: "パス一覧の上限が掛かる変更操作は決まった種類だけで、任意のコマンドは実行できない",
    category: "mutation", pattern: null,
    examples: ["stage", "unstage", "discard"],
    limits: [golLimit("mutationOperations", L.mutationOperations, "count", "パス一覧上限が掛かる変更操作")],
    fields: [] },
  { id: "commit.messageRequired", title: "コミット文の必須条件",
    description: "コミット文が無い、または空白だけの場合は拒否する。本文はこの情報では返さない",
    category: "commit", pattern: "git commit -m <message>", examples: [],
    limits: [golLimit("commitRuleCount", L.commitRuleCount, "count", "コミットまわりの規則の件数")],
    fields: [] },
  { id: "commit.messageChars", title: "コミット文の文字数上限",
    description: "コミット文には上限文字があり、超えた指定は拒否する。本文はこの情報では返さない",
    category: "commit", pattern: null, examples: [],
    limits: [golLimit("commitMessageChars", L.commitMessageChars, "chars", "コミット文の長さ")],
    fields: [] },
  { id: "commit.fixedForm", title: "コミットの固定形式",
    description: "コミットは決まった形式で実行し、拡張や利用者の指定で引数を増やしたり差し替えたりできない",
    category: "commit", pattern: "commit -m", examples: [],
    limits: [], fields: [] },
  { id: "sync.timeout", title: "同期の実行時間上限",
    description: "取得・取り込み・送信の実行時間には上限があり、上限を超えた実行はプロセス実行側の制限で打ち切る",
    category: "sync", pattern: null, examples: [],
    limits: [golLimit("syncTimeoutMs", L.syncTimeoutMs, "ms", "同期操作の実行時間"),
      golLimit("syncRuleCount", L.syncRuleCount, "count", "同期まわりの規則の件数")],
    fields: [] },
  { id: "sync.operations", title: "同期操作の種類と形式",
    description: "同期操作は決まった種類と形式だけで、取り込みは早送りのみ、取得は不要な参照の整理つきで行う",
    category: "sync", pattern: null,
    examples: ["fetch --prune", "pull --ff-only", "push"],
    limits: [golLimit("syncOperations", L.syncOperations, "count", "同期操作の種類")],
    fields: [] },
  { id: "sync.credentials", title: "認証の扱い",
    description: "認証の対話入力は無効化し、認証は利用者自身のGit設定からだけ行う。秘密情報はこの情報では返さない",
    category: "sync", pattern: "GIT_TERMINAL_PROMPT=0", examples: [],
    limits: [golLimit("baseArguments", L.baseArguments, "count", "全操作へ付ける共通引数")],
    fields: [] },
  { id: "request.rate", title: "この情報の参照頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [golLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      golLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      golLimit("requestRuleCount", L.requestRuleCount, "count", "参照まわりの規則の件数")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "gitOperationLimitInfo.getAll(options?)",
    examples: [],
    limits: [golLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      golLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "request.selfCounts", title: "自身の件数の参照",
    description: "自身の参照ではこの拡張の可否と件数・上限だけを返し、パスや本文や他の拡張の状態は返さない",
    category: "request", pattern: "gitOperationLimitInfo.getSelf()",
    examples: [], limits: [],
    fields: [
      { name: "registeredCommandCount", required: true, description: "この拡張が登録したコマンドの件数" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "この参照は workbench.gitOperationLimitInfo の宣言が必要で、Git制限の情報の参照（workbench.gitLimitInfo）や型チェック実行制限の情報の参照（workbench.typecheckExecutionLimitInfo）とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限・Git操作は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [golLimit("ruleCount", L.ruleCount, "count", "Git操作実行まわりの規則の件数"),
      golLimit("categoryCount", L.categoryCount, "count", "Git操作実行まわりの分類の件数"),
      golLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      golLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseGitLimitInfo", required: true, description: "この拡張が workbench.gitLimitInfo を宣言しているか" },
      { name: "canUseTypecheckExecutionLimitInfo", required: true, description: "この拡張が workbench.typecheckExecutionLimitInfo を宣言しているか" },
      { name: "canUseGitOperationLimitInfo", required: true, description: "この拡張が workbench.gitOperationLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからGit操作実行制限まわりの規則を取り出す。未知のIDは null。 */
export function gitOperationLimitRuleForId(
  id: string,
): GitOperationLimitRuleInfo | null {
  return GIT_OPERATION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
