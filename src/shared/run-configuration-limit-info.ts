// ▶️ 実行構成制限まわりの規則と上限の正本。
// 💡 上限は実行構成・タスク実行・デバッグ実行の正本と同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。参照のみで
// 💡 上限は変更できず、パス・コマンド・引数の値・設定値・秘密情報・
// 💡 他の拡張の状態は返さない。taskDefinitions / debugConfigurations
// 💡 とは分離した権限ゲートにする。

import { DEBUG_EXECUTION_LIMITS } from "./debug-execution-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { RUN_CONFIGURATION_LIMITS } from "./run-configuration-info.ts";
import { TASK_EXECUTION_LIMITS } from "./task-execution-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 実行構成制限まわりの上限値。Main 側も同じ値を参照する。 */
export const RUN_CONFIGURATION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  taskRuleCount: 3,
  debugRuleCount: 3,
  fileRuleCount: 3,
  requestRuleCount: 2,
  scopeRuleCount: 2,
  accessRuleCount: 3,
  returned: RUN_CONFIGURATION_LIMITS.returned,
  taskTypes: RUN_CONFIGURATION_LIMITS.taskTypes,
  debugTypes: RUN_CONFIGURATION_LIMITS.debugTypes,
  taskProvidersPerExtension: TASK_EXECUTION_LIMITS.providersPerExtension,
  debugProvidersPerExtension: DEBUG_EXECUTION_LIMITS.providersPerExtension,
  providedTasksPerProvider: TASK_EXECUTION_LIMITS.providedTasksPerProvider,
  providedTasksTotal: TASK_EXECUTION_LIMITS.providedTasksTotal,
  providedConfigurationsPerProvider:
    DEBUG_EXECUTION_LIMITS.providedConfigurationsPerProvider,
  providedConfigurationsTotal:
    DEBUG_EXECUTION_LIMITS.providedConfigurationsTotal,
  taskLabelChars: RUN_CONFIGURATION_LIMITS.taskLabelChars,
  workspaceTaskLabelChars: RUN_CONFIGURATION_LIMITS.workspaceTaskLabelChars,
  debugNameChars: RUN_CONFIGURATION_LIMITS.debugNameChars,
  detailChars: RUN_CONFIGURATION_LIMITS.detailChars,
  scriptChars: TASK_EXECUTION_LIMITS.scriptChars,
  programPathChars: TASK_EXECUTION_LIMITS.programPathChars,
  providedArgs: RUN_CONFIGURATION_LIMITS.providedArgs,
  providedArgChars: RUN_CONFIGURATION_LIMITS.providedArgChars,
  workspaceTasks: RUN_CONFIGURATION_LIMITS.workspaceTasks,
  workspaceArgs: RUN_CONFIGURATION_LIMITS.workspaceArgs,
  workspaceArgChars: RUN_CONFIGURATION_LIMITS.workspaceArgChars,
  workspaceAdapters: RUN_CONFIGURATION_LIMITS.workspaceAdapters,
  adapterIdChars: RUN_CONFIGURATION_LIMITS.adapterIdChars,
  adapterArgs: RUN_CONFIGURATION_LIMITS.adapterArgs,
  adapterArgChars: RUN_CONFIGURATION_LIMITS.adapterArgChars,
  adapterExtensions: RUN_CONFIGURATION_LIMITS.adapterExtensions,
  launchKeys: RUN_CONFIGURATION_LIMITS.launchKeys,
  launchJsonChars: RUN_CONFIGURATION_LIMITS.launchJsonChars,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 実行構成制限まわりの分類。 */
export type RunConfigurationLimitCategoryId =
  | "task" | "debug" | "file" | "request" | "scope" | "access";

/** 💡 実行構成制限まわりの分類の一覧と説明。 */
export const RUN_CONFIGURATION_LIMIT_CATEGORY_VALUES: readonly {
  id: RunConfigurationLimitCategoryId; description: string;
}[] = [
  { id: "task", description: "タスク定義の形式・件数・文字列の上限の扱い" },
  { id: "debug", description: "デバッグ構成の形式・件数・文字列の上限の扱い" },
  { id: "file", description: "tasks.json / debug.json の定義ファイルの上限の扱い" },
  { id: "request", description: "一覧の返却件数と絞り込みの上限の扱い" },
  { id: "scope", description: "ワークスペース境界と実行形の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 実行構成制限まわりの上限1件。単位は count / chars / ms。 */
export interface RunConfigurationLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 実行構成制限まわりの規則1件の公開情報。 */
export interface RunConfigurationLimitRuleInfo {
  id: string; title: string; description: string;
  category: RunConfigurationLimitCategoryId; pattern: string | null;
  examples: string[]; limits: RunConfigurationLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 実行構成制限まわりの規則が持つ項目。 */
export const RUN_CONFIGURATION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（task / debug / file / request / scope / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function rcLimit(name: string, value: number,
  unit: RunConfigurationLimitLimitInfo["unit"],
  description: string): RunConfigurationLimitLimitInfo {
  return { name, value, unit, description };
}
const L = RUN_CONFIGURATION_LIMIT_LIMITS;

/** 💡 実行構成制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const RUN_CONFIGURATION_LIMIT_RULES:
  readonly RunConfigurationLimitRuleInfo[] = [
  { id: "task.types", title: "タスク定義の対応形式",
    description: "拡張が提供できるタスク定義の形式は決まった種類だけを受け付け、実行形はアプリが決める。コマンド文字列・作業フォルダー・環境変数・シェルの指定は受け付けない。この情報では値そのものは返さない",
    category: "task", pattern: "tasks.getDefinitionTypes()", examples: ["workspace", "npm"],
    limits: [rcLimit("taskTypes", L.taskTypes, "count", "タスク定義の形式の種類"),
      rcLimit("taskRuleCount", L.taskRuleCount, "count", "タスクまわりの規則の件数")],
    fields: [{ name: "taskTypes", required: true, description: "タスク定義の形式の種類" }] },
  { id: "task.providers", title: "タスクプロバイダーと提供件数の上限",
    description: "タスクプロバイダーは拡張ごとに上限件数まで登録でき、提供タスクはプロバイダーごとと全体に上限がある。1件でも不正ならプロバイダー全体を拒否する。この情報では現在の件数だけを返す",
    category: "task", pattern: "tasks.registerTaskProvider(type, provider)", examples: [],
    limits: [rcLimit("taskProvidersPerExtension", L.taskProvidersPerExtension, "count", "タスクプロバイダーの件数（拡張ごと）"),
      rcLimit("providedTasksPerProvider", L.providedTasksPerProvider, "count", "提供タスクの件数（プロバイダーごと）"),
      rcLimit("providedTasksTotal", L.providedTasksTotal, "count", "提供タスクの件数（全体）")],
    fields: [{ name: "taskProviderCount", required: true, description: "この拡張のタスクプロバイダー件数" }] },
  { id: "task.fields", title: "タスク定義の文字列と引数の上限",
    description: "提供タスクの表示名・説明文・スクリプト名・対象ファイルの相対パス・引数には上限があり、超える指定や制御文字を含む指定は拒否するか表示文字列として切る。この情報ではパス・引数の値は返さない",
    category: "task", pattern: null, examples: [],
    limits: [rcLimit("taskLabelChars", L.taskLabelChars, "chars", "表示名の長さ"),
      rcLimit("detailChars", L.detailChars, "chars", "説明文の長さ"),
      rcLimit("scriptChars", L.scriptChars, "chars", "npm スクリプト名の長さ"),
      rcLimit("programPathChars", L.programPathChars, "chars", "対象ファイルの相対パスの長さ"),
      rcLimit("providedArgs", L.providedArgs, "count", "引数の件数"),
      rcLimit("providedArgChars", L.providedArgChars, "chars", "引数1件の長さ")],
    fields: [] },
  { id: "debug.types", title: "デバッグ構成の対応形式",
    description: "拡張が提供できるデバッグ構成の形式は決まった種類だけを受け付け、後端はアプリが決める。コマンド文字列・作業フォルダー・環境変数・シェル・launch の指定は受け付けない。この情報では値そのものは返さない",
    category: "debug", pattern: "debug.getConfigurationTypes()", examples: ["node", "adapter"],
    limits: [rcLimit("debugTypes", L.debugTypes, "count", "デバッグ構成の形式の種類"),
      rcLimit("debugRuleCount", L.debugRuleCount, "count", "デバッグまわりの規則の件数")],
    fields: [{ name: "debugTypes", required: true, description: "デバッグ構成の形式の種類" }] },
  { id: "debug.providers", title: "デバッグ構成プロバイダーと提供件数の上限",
    description: "デバッグ構成プロバイダーは拡張ごとに上限件数まで登録でき、提供構成はプロバイダーごとと全体に上限がある。1件でも不正ならプロバイダー全体を拒否する。この情報では現在の件数だけを返す",
    category: "debug", pattern: "debug.registerDebugConfigurationProvider(type, provider)", examples: [],
    limits: [rcLimit("debugProvidersPerExtension", L.debugProvidersPerExtension, "count", "デバッグ構成プロバイダーの件数（拡張ごと）"),
      rcLimit("providedConfigurationsPerProvider", L.providedConfigurationsPerProvider, "count", "提供デバッグ構成の件数（プロバイダーごと）"),
      rcLimit("providedConfigurationsTotal", L.providedConfigurationsTotal, "count", "提供デバッグ構成の件数（全体）")],
    fields: [{ name: "debugProviderCount", required: true, description: "この拡張のデバッグ構成プロバイダー件数" }] },
  { id: "debug.fields", title: "デバッグ構成の文字列の上限",
    description: "提供デバッグ構成の表示名・説明文・対象ファイルの相対パス・アダプター id には上限があり、超える指定や制御文字を含む指定は拒否するか表示文字列として切る。この情報ではパスそのものは返さない",
    category: "debug", pattern: null, examples: [],
    limits: [rcLimit("debugNameChars", L.debugNameChars, "chars", "表示名の長さ"),
      rcLimit("detailChars", L.detailChars, "chars", "説明文の長さ"),
      rcLimit("programPathChars", L.programPathChars, "chars", "対象ファイルの相対パスの長さ"),
      rcLimit("adapterIdChars", L.adapterIdChars, "chars", "アダプター id の長さ")],
    fields: [] },
  { id: "file.tasks", title: "tasks.json の上限",
    description: ".touwa/tasks.json のタスクには件数・ラベル・引数の上限があり、ラベルの重複やパスを含むコマンド名は拒否する。壊れた定義は部分適用せずエラーとして扱う。この情報ではコマンド・引数の値は返さない",
    category: "file", pattern: ".touwa/tasks.json", examples: [],
    limits: [rcLimit("workspaceTasks", L.workspaceTasks, "count", "ワークスペースタスクの件数"),
      rcLimit("workspaceTaskLabelChars", L.workspaceTaskLabelChars, "chars", "ラベルの長さ"),
      rcLimit("workspaceArgs", L.workspaceArgs, "count", "引数の件数"),
      rcLimit("workspaceArgChars", L.workspaceArgChars, "chars", "引数1件の長さ"),
      rcLimit("fileRuleCount", L.fileRuleCount, "count", "定義ファイルまわりの規則の件数")],
    fields: [{ name: "workspaceTasks", required: true, description: "ワークスペースタスクの件数" }] },
  { id: "file.debugAdapters", title: "debug.json のアダプターの上限",
    description: ".touwa/debug.json のアダプターには件数・id・引数・対象拡張子の上限があり、id の重複やパスを含むコマンド名は拒否する。壊れた定義は部分適用せずエラーとして扱う。この情報ではコマンド・引数の値は返さない",
    category: "file", pattern: ".touwa/debug.json", examples: [],
    limits: [rcLimit("workspaceAdapters", L.workspaceAdapters, "count", "ワークスペースアダプターの件数"),
      rcLimit("adapterIdChars", L.adapterIdChars, "chars", "アダプター id の長さ"),
      rcLimit("adapterArgs", L.adapterArgs, "count", "引数の件数"),
      rcLimit("adapterArgChars", L.adapterArgChars, "chars", "引数1件の長さ"),
      rcLimit("adapterExtensions", L.adapterExtensions, "count", "対象拡張子の件数")],
    fields: [] },
  { id: "file.launch", title: "launch 追加項目の上限",
    description: "アダプターの launch 追加項目にはキー件数と JSON 文字数の上限があり、program・cwd・stopOnEntry などアプリが決めるキーは受け付けない。この情報では launch の値は返さない",
    category: "file", pattern: null, examples: [],
    limits: [rcLimit("launchKeys", L.launchKeys, "count", "launch のキー件数"),
      rcLimit("launchJsonChars", L.launchJsonChars, "chars", "launch の JSON 文字数")],
    fields: [] },
  { id: "request.list", title: "一覧の返却件数の上限",
    description: "タスク定義・デバッグ構成の形式と一覧には返す上限件数があり、指定は1から上限までの整数だけを受け付ける。超えた分は切って truncated が立つ。この情報では定義の値そのものは返さない",
    category: "request", pattern: null, examples: ["truncated"],
    limits: [rcLimit("returned", L.returned, "count", "返す形式・定義の件数"),
      rcLimit("requestRuleCount", L.requestRuleCount, "count", "一覧まわりの規則の件数")],
    fields: [{ name: "returned", required: true, description: "返す形式・定義の件数" }] },
  { id: "request.filter", title: "由来・形式の絞り込み",
    description: "一覧の由来やデバッグ構成の形式による絞り込みは決まった値だけを受け付け、不正な指定は日本語エラーで拒否する。未指定は全件を対象にする",
    category: "request", pattern: null, examples: [],
    limits: [rcLimit("taskTypes", L.taskTypes, "count", "タスク定義の形式の種類"),
      rcLimit("debugTypes", L.debugTypes, "count", "デバッグ構成の形式の種類")],
    fields: [] },
  { id: "scope.workspace", title: "ワークスペースの境界",
    description: "対象ファイルと作業フォルダーは拡張へ割り当てられたワークスペース内だけを対象にし、実パスがワークスペース外へ出る項目は拒否する。この情報ではパスを返さない",
    category: "scope", pattern: null, examples: [],
    limits: [rcLimit("programPathChars", L.programPathChars, "chars", "対象ファイルの相対パスの長さ"),
      rcLimit("scopeRuleCount", L.scopeRuleCount, "count", "境界まわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "scope.executionShape", title: "実行形はアプリが決める",
    description: "拡張が指定できるのは表示名・説明・参照キー・対象ファイル・引数などの決まった項目だけで、実行ファイルやシェルなどの実行形はアプリが決める。未知の実行指定は黙って無視せず拒否する",
    category: "scope", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了するとプロバイダーと提供分の記録は消える。ワークスペースの定義ファイルや利用者の作業はそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [rcLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "タスク定義の参照には workbench.taskDefinitions、デバッグ構成の参照には workbench.debugConfigurations の宣言が必要で、この参照は workbench.runConfigurationLimitInfo とは分離した権限ゲートにする。パス・コマンド・引数の値・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限・定義は変更できず、検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "workbench.runConfigurationLimitInfo", examples: [],
    limits: [rcLimit("ruleCount", L.ruleCount, "count", "実行構成制限まわりの規則の件数"),
      rcLimit("categoryCount", L.categoryCount, "count", "実行構成制限まわりの分類の件数"),
      rcLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      rcLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      rcLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      rcLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      rcLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseTaskDefinitions", required: true, description: "この拡張が workbench.taskDefinitions を宣言しているか" },
      { name: "canUseDebugConfigurations", required: true, description: "この拡張が workbench.debugConfigurations を宣言しているか" },
      { name: "canUseRunConfigurationLimitInfo", required: true, description: "この拡張が workbench.runConfigurationLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "プロバイダーと提供分は拡張ごとに分離し、他の拡張の提供分へ割り込む経路は無い。未知のフィールドは黙って無視せず拒否し、検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、パス・コマンド・引数の値・設定値・秘密情報・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから実行構成制限まわりの規則を取り出す。未知のIDは null。 */
export function runConfigurationLimitRuleForId(
  id: string,
): RunConfigurationLimitRuleInfo | null {
  return RUN_CONFIGURATION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
