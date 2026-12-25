// 🧩 Git制限まわりの規則と上限の正本。
// 💡 上限はワークベンチ操作・権限カタログの正本と同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。参照のみで
// 💡 上限は変更できず、パス・本文・設定値・秘密情報・他の拡張の状態は
// 💡 返さない。Git参照とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 Git制限まわりの上限値。Main 側も同じ値を参照する。 */
export const GIT_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  statusRuleCount: 3,
  logRuleCount: 3,
  definitionRuleCount: 4,
  scopeRuleCount: 2,
  requestRuleCount: 1,
  accessRuleCount: 3,
  statusEntriesReturned: WORKBENCH_LIMITS.gitEntriesReturned,
  logDefault: WORKBENCH_LIMITS.gitLogDefault,
  logMax: WORKBENCH_LIMITS.gitLogMax,
  labelChars: WORKBENCH_LIMITS.gitLabelChars,
  subjectChars: WORKBENCH_LIMITS.gitSubjectChars,
  authorNameChars: WORKBENCH_LIMITS.gitAuthorNameChars,
  pathChars: WORKBENCH_LIMITS.pathChars,
  statusCodeChars: 1,
  hashMinChars: 7,
  hashMaxChars: 64,
  shortHashMinChars: 4,
  shortHashMaxChars: 64,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 Git制限まわりの分類。 */
export type GitLimitCategoryId =
  | "status" | "log" | "definition" | "scope" | "request" | "access";

/** 💡 Git制限まわりの分類の一覧と説明。 */
export const GIT_LIMIT_CATEGORY_VALUES: readonly {
  id: GitLimitCategoryId; description: string;
}[] = [
  { id: "status", description: "Git状態・変更項目・ブランチ情報の上限の扱い" },
  { id: "log", description: "Git履歴・件数指定・コミット情報の上限の扱い" },
  { id: "definition", description: "公開項目・状態コード・ハッシュ・時刻の扱い" },
  { id: "scope", description: "ワークスペースと所有ウィンドウの境界の扱い" },
  { id: "request", description: "操作の頻度と応答の検証の上限の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 Git制限まわりの上限1件。単位は count / chars / ms。 */
export interface GitLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 Git制限まわりの規則1件の公開情報。 */
export interface GitLimitRuleInfo {
  id: string; title: string; description: string;
  category: GitLimitCategoryId; pattern: string | null;
  examples: string[]; limits: GitLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 Git制限まわりの規則が持つ項目。 */
export const GIT_LIMIT_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（status / log / definition / scope / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function glLimit(name: string, value: number,
  unit: GitLimitLimitInfo["unit"],
  description: string): GitLimitLimitInfo {
  return { name, value, unit, description };
}
const L = GIT_LIMIT_LIMITS;

/** 💡 Git制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const GIT_LIMIT_RULES: readonly GitLimitRuleInfo[] = [
  { id: "status.entries", title: "変更項目の上限",
    description: "返す変更項目には上限件数があり、超えた分や検証できない項目は除いて truncated が立つ。この情報では相対パスそのものは返さない",
    category: "status", pattern: "git.getStatus()", examples: ["truncated"],
    limits: [glLimit("statusEntriesReturned", L.statusEntriesReturned, "count", "返す変更項目の件数"),
      glLimit("statusRuleCount", L.statusRuleCount, "count", "状態まわりの規則の件数")],
    fields: [{ name: "statusEntriesReturned", required: true, description: "返す変更項目の件数" }] },
  { id: "status.labels", title: "ブランチ名と上流名の制約",
    description: "ブランチ名と上流名は上限文字以内へ整え、制御文字を取り除いてから返す。空になった場合は null にする。この情報では名前そのものは返さない",
    category: "status", pattern: null, examples: [],
    limits: [glLimit("labelChars", L.labelChars, "chars", "ブランチ名・上流名の長さ")],
    fields: [] },
  { id: "status.counts", title: "進み・遅れ件数の扱い",
    description: "上流より進んだ件数と遅れた件数は負でない整数へ整えて返す。リポジトリでない場合は状態としてその旨だけを返す",
    category: "status", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "log.limit", title: "履歴件数の指定",
    description: "履歴の件数は省略時の既定値があり、指定する場合は下限から上限までの整数だけを受け付ける。不正な指定は日本語エラーで拒否する",
    category: "log", pattern: "git.getLog(limit?)", examples: [],
    limits: [glLimit("logDefault", L.logDefault, "count", "履歴の既定の件数"),
      glLimit("logMax", L.logMax, "count", "履歴の最大件数"),
      glLimit("logRuleCount", L.logRuleCount, "count", "履歴まわりの規則の件数")],
    fields: [{ name: "logMax", required: true, description: "履歴の最大件数" }] },
  { id: "log.text", title: "件名と作者名の制約",
    description: "コミット件名と作者名は項目ごとの上限文字以内へ整え、制御文字を取り除いてから返す。メールアドレスは含めない。この情報では件名や作者名そのものは返さない",
    category: "log", pattern: null, examples: [],
    limits: [glLimit("subjectChars", L.subjectChars, "chars", "コミット件名の長さ"),
      glLimit("authorNameChars", L.authorNameChars, "chars", "作者名の長さ")],
    fields: [] },
  { id: "log.hashes", title: "ハッシュの検証",
    description: "コミットハッシュと短いハッシュは決まった長さ範囲の16進文字列だけを通し、満たさない履歴項目は除く。この情報ではハッシュそのものは返さない",
    category: "log", pattern: null, examples: [],
    limits: [glLimit("hashMinChars", L.hashMinChars, "chars", "コミットハッシュの最短の長さ"),
      glLimit("hashMaxChars", L.hashMaxChars, "chars", "コミットハッシュの最長の長さ"),
      glLimit("shortHashMinChars", L.shortHashMinChars, "chars", "短いハッシュの最短の長さ"),
      glLimit("shortHashMaxChars", L.shortHashMaxChars, "chars", "短いハッシュの最長の長さ")],
    fields: [] },
  { id: "definition.statusFields", title: "状態が持つ項目",
    description: "状態はリポジトリかどうか・ブランチ・上流・進み・遅れ・変更項目・切り捨て有無だけを持ち、変更項目は相対パス・元の相対パス・索引と作業ツリーの状態・種別だけを持つ。絶対パス・差分・本文は含めない。この情報では項目名の説明だけを返す",
    category: "definition", pattern: null, examples: [],
    limits: [glLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      glLimit("definitionRuleCount", L.definitionRuleCount, "count", "公開項目まわりの規則の件数")],
    fields: [{ name: "statusEntriesReturned", required: true, description: "返す変更項目の件数" }] },
  { id: "definition.logFields", title: "履歴が持つ項目",
    description: "履歴項目はハッシュ・短いハッシュ・件名・作者名・作者時刻だけを持ち、メールアドレス・本文・差分は含めない。この情報では項目名の説明だけを返す",
    category: "definition", pattern: null, examples: [], limits: [], fields: [] },
  { id: "definition.statusCodes", title: "状態コードの制約",
    description: "索引と作業ツリーの状態はそれぞれ1文字の場合だけを通し、満たさない変更項目は除く。元の相対パスはワークスペース内の相対パスとして検証できた場合だけを返す",
    category: "definition", pattern: null, examples: [],
    limits: [glLimit("statusCodeChars", L.statusCodeChars, "chars", "状態コードの長さ"),
      glLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "definition.authorTime", title: "作者時刻の扱い",
    description: "作者時刻は正の有限数だけを整数へ整えて返し、満たさない場合は0にする。この情報では時刻そのものは返さない",
    category: "definition", pattern: null, examples: [], limits: [], fields: [] },
  { id: "scope.workspace", title: "ワークスペースの境界",
    description: "Git参照は拡張へ割り当てられたワークスペースだけを対象にし、ワークスペースが無い場合は拒否する。相対パスは絶対パス・親参照・制御文字を含むものを除く。この情報ではパスを返さない",
    category: "scope", pattern: null, examples: [],
    limits: [glLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      glLimit("scopeRuleCount", L.scopeRuleCount, "count", "境界まわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "scope.currentWorkspace", title: "所有ウィンドウと現在地の確認",
    description: "所有ウィンドウ側の経路が無い環境や、拡張起動後にワークスペースが切り替わった場合は操作しない。現在のワークスペースであることを確認してから参照する",
    category: "scope", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "request.frequency", title: "操作の頻度と応答の検証",
    description: "Git参照は拡張ごとに時間枠あたりの件数に上限があり、超える操作は拒否する。上限はワークベンチ操作とこの情報の参照で共通に数える。返る結果は Main 側で形を検証してから要求した拡張だけへ返す（fail-closed）。この情報では現在の件数と残り件数だけを返す",
    category: "request", pattern: null, examples: [],
    limits: [glLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      glLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      glLimit("requestRuleCount", L.requestRuleCount, "count", "頻度・検証まわりの規則の件数")],
    fields: [{ name: "operationCountInWindow", required: true, description: "この拡張の現在の時間枠内のワークベンチ操作の件数" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消える。リポジトリや利用者の作業はそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [glLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "Git参照には workbench.git の宣言が必要で、この参照は workbench.gitLimitInfo とは分離した権限ゲートにする。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限・リポジトリは変更できず、操作の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workbench.git", examples: [],
    limits: [glLimit("ruleCount", L.ruleCount, "count", "Git制限まわりの規則の件数"),
      glLimit("categoryCount", L.categoryCount, "count", "Git制限まわりの分類の件数"),
      glLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      glLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      glLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      glLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      glLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseGit", required: true, description: "この拡張が workbench.git を宣言しているか" },
      { name: "canUseGitLimitInfo", required: true, description: "この拡張が workbench.gitLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。未知のフィールドは黙って無視せず拒否し、操作の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、パス・本文・設定値・秘密情報・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからGit制限まわりの規則を取り出す。未知のIDは null。 */
export function gitLimitRuleForId(id: string): GitLimitRuleInfo | null {
  return GIT_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
