// ▶️ タスク実行制限まわりの規則と上限の正本。
// 💡 上限はタスク実行まわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、コマンド文字列・
// 💡 引数の値・出力・他の拡張の状態は返さない。
// 💡 タスク実行の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  TASK_EXECUTION_CATEGORY_VALUES,
  TASK_EXECUTION_LIMITS,
  TASK_EXECUTION_RULES,
} from "./task-execution-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 タスク実行制限まわりの上限値。Main 側も同じ値を参照する。 */
export const TASK_EXECUTION_LIMIT_LIMITS = {
  ruleCount: TASK_EXECUTION_RULES.length,
  categoryCount: TASK_EXECUTION_CATEGORY_VALUES.length,
  providerRuleCount: TASK_EXECUTION_RULES.filter(
    (rule) => rule.category === "provider",
  ).length,
  definitionRuleCount: TASK_EXECUTION_RULES.filter(
    (rule) => rule.category === "definition",
  ).length,
  executionRuleCount: TASK_EXECUTION_RULES.filter(
    (rule) => rule.category === "execution",
  ).length,
  outputRuleCount: TASK_EXECUTION_RULES.filter(
    (rule) => rule.category === "output",
  ).length,
  concurrencyRuleCount: TASK_EXECUTION_RULES.filter(
    (rule) => rule.category === "concurrency",
  ).length,
  accessRuleCount: TASK_EXECUTION_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  providersPerExtension: TASK_EXECUTION_LIMITS.providersPerExtension,
  providerTypes: TASK_EXECUTION_LIMITS.providerTypes,
  providedTasksPerProvider: TASK_EXECUTION_LIMITS.providedTasksPerProvider,
  providedTasksTotal: TASK_EXECUTION_LIMITS.providedTasksTotal,
  workspaceTasks: TASK_EXECUTION_LIMITS.workspaceTasks,
  providedLabelChars: TASK_EXECUTION_LIMITS.providedLabelChars,
  detailChars: TASK_EXECUTION_LIMITS.detailChars,
  taskLabelChars: TASK_EXECUTION_LIMITS.taskLabelChars,
  scriptChars: TASK_EXECUTION_LIMITS.scriptChars,
  programPathChars: TASK_EXECUTION_LIMITS.programPathChars,
  providedArgs: TASK_EXECUTION_LIMITS.providedArgs,
  providedArgChars: TASK_EXECUTION_LIMITS.providedArgChars,
  workspaceArgs: TASK_EXECUTION_LIMITS.workspaceArgs,
  workspaceArgChars: TASK_EXECUTION_LIMITS.workspaceArgChars,
  runningWorkbenchTasksPerExtension:
    TASK_EXECUTION_LIMITS.runningWorkbenchTasksPerExtension,
  timeoutMs: TASK_EXECUTION_LIMITS.timeoutMs,
  killGraceMs: TASK_EXECUTION_LIMITS.killGraceMs,
  outputBytesPerStream: TASK_EXECUTION_LIMITS.outputBytesPerStream,
  returnedOutputChars: TASK_EXECUTION_LIMITS.returnedOutputChars,
  providedWorkRequestsPerWindow:
    TASK_EXECUTION_LIMITS.providedWorkRequestsPerWindow,
  providedWorkWindowMs: TASK_EXECUTION_LIMITS.providedWorkWindowMs,
  providedWorkTimeoutMs: TASK_EXECUTION_LIMITS.providedWorkTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 タスク実行制限まわりの分類。 */
export type TaskExecutionLimitCategoryId =
  | "provider" | "definition" | "execution"
  | "output" | "concurrency" | "access";

/** 💡 タスク実行制限まわりの分類の一覧と説明。 */
export const TASK_EXECUTION_LIMIT_CATEGORY_VALUES: readonly {
  id: TaskExecutionLimitCategoryId; description: string;
}[] = [
  { id: "provider", description: "タスクプロバイダーの件数・種類・取得の上限の扱い" },
  { id: "definition", description: "提供タスクとワークスペースタスク定義の上限の扱い" },
  { id: "execution", description: "実行形・再検証・待ち時間・停止の上限の扱い" },
  { id: "output", description: "標準出力・標準エラー出力の保持と返却の上限の扱い" },
  { id: "concurrency", description: "同時実行と重複実行の上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 タスク実行制限まわりの上限1件。単位は count / chars / ms / bytes。 */
export interface TaskExecutionLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms" | "bytes";
  description: string;
}

/** 💡 タスク実行制限まわりの規則1件の公開情報。 */
export interface TaskExecutionLimitRuleInfo {
  id: string; title: string; description: string;
  category: TaskExecutionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: TaskExecutionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 タスク実行制限まわりの規則が持つ項目。 */
export const TASK_EXECUTION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（provider / definition / execution / output / concurrency / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function tlLimit(name: string, value: number,
  unit: TaskExecutionLimitLimitInfo["unit"],
  description: string): TaskExecutionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = TASK_EXECUTION_LIMIT_LIMITS;

/** 💡 タスク実行制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const TASK_EXECUTION_LIMIT_RULES:
  readonly TaskExecutionLimitRuleInfo[] = [
  { id: "provider.count", title: "タスクプロバイダーの件数上限",
    description: "タスクプロバイダーは拡張ごとに上限個数までで、上限を超える登録は拒否する。解除・無効化・ホスト終了で登録と提供タスクは消える",
    category: "provider", pattern: "registerTaskProvider(type, provider)",
    examples: [],
    limits: [tlLimit("providersPerExtension", L.providersPerExtension, "count", "拡張ごとのタスクプロバイダー"),
      tlLimit("providerRuleCount", L.providerRuleCount, "count", "プロバイダーまわりの規則の件数")],
    fields: [
      { name: "providerCount", required: true, description: "この拡張が登録済みのタスクプロバイダー件数" },
      { name: "providersPerExtension", required: true, description: "この拡張のタスクプロバイダー件数上限" }] },
  { id: "provider.types", title: "プロバイダーの種類",
    description: "種類は workspace・npm・node・python の4種類だけで、それ以外の指定は拒否する。実行形は種類ごとにアプリが決める",
    category: "provider", pattern: "type",
    examples: ["workspace", "npm", "node", "python"],
    limits: [tlLimit("providerTypes", L.providerTypes, "count", "プロバイダーの種類")],
    fields: [] },
  { id: "provider.fetch", title: "提供タスクの取得頻度と応答待ち",
    description: "タスク／デバッグ構成プロバイダーへの取得要求は拡張ごとに時間枠あたり上限回数までで、応答は上限時間だけ待つ。失敗・時間切れのプロバイダーはその取得では除外する",
    category: "provider", pattern: "provideTasks()", examples: [],
    limits: [tlLimit("providedWorkRequestsPerWindow", L.providedWorkRequestsPerWindow, "count", "時間枠あたりの提供取得要求"),
      tlLimit("providedWorkWindowMs", L.providedWorkWindowMs, "ms", "提供取得要求上限の時間枠"),
      tlLimit("providedWorkTimeoutMs", L.providedWorkTimeoutMs, "ms", "提供プロバイダーの応答待ち上限")],
    fields: [] },
  { id: "definition.counts", title: "タスク定義の件数上限",
    description: "提供タスクはプロバイダーごとに上限件数までで、所有ウィンドウの一覧では全体の上限件数で切る。ワークスペースタスクは .touwa/tasks.json に上限件数まで定義できる",
    category: "definition", pattern: "tasks", examples: [],
    limits: [tlLimit("providedTasksPerProvider", L.providedTasksPerProvider, "count", "プロバイダーごとの提供タスク"),
      tlLimit("providedTasksTotal", L.providedTasksTotal, "count", "所有ウィンドウの一覧に返す提供タスク"),
      tlLimit("workspaceTasks", L.workspaceTasks, "count", "tasks.json に定義できるワークスペースタスク"),
      tlLimit("definitionRuleCount", L.definitionRuleCount, "count", "タスク定義まわりの規則の件数")],
    fields: [
      { name: "providedTaskCount", required: true, description: "この拡張が保持している提供タスク件数" },
      { name: "providedTasksTotal", required: true, description: "所有ウィンドウの一覧に返す提供タスク件数上限" }] },
  { id: "definition.text", title: "表示名と指定文字列の上限",
    description: "提供タスクの表示名と説明は制御文字を除いて上限文字で切り詰める。workspace 型の taskLabel とワークスペースタスクのラベルは上限文字までで、npm 型の script は英数字で始まる上限文字までの名前だけを受け付ける",
    category: "definition", pattern: "label / detail / taskLabel / script",
    examples: [],
    limits: [tlLimit("providedLabelChars", L.providedLabelChars, "chars", "提供タスクの表示名の長さ"),
      tlLimit("detailChars", L.detailChars, "chars", "説明文の長さ"),
      tlLimit("taskLabelChars", L.taskLabelChars, "chars", "ワークスペースタスクのラベルの長さ"),
      tlLimit("scriptChars", L.scriptChars, "chars", "npm スクリプト名の長さ")],
    fields: [
      { name: "label", required: false, description: "提供タスクの表示名" },
      { name: "detail", required: false, description: "提供タスクの説明文" },
      { name: "taskLabel", required: false, description: "workspace 型で参照するラベル" },
      { name: "script", required: false, description: "npm 型で実行するスクリプト名" }] },
  { id: "definition.program", title: "対象ファイルの形と境界",
    description: "node・python 型の program はワークスペース内の相対パスで上限文字まで。node は .js / .mjs / .cjs、python は .py だけを受け付け、絶対パス・. や .. の区切り・実在するシンボリックリンク経由の外向きは拒否する",
    category: "definition", pattern: "program",
    examples: ["scripts/build.mjs", "scripts/check.py"],
    limits: [tlLimit("programPathChars", L.programPathChars, "chars", "対象ファイルの相対パスの長さ")],
    fields: [
      { name: "program", required: false, description: "node・python 型の対象ファイル" }] },
  { id: "definition.args", title: "引数の上限と指定できない項目",
    description: "node・python 型の引数は上限件数・各上限文字までで制御文字は受け付けない。workspace・npm 型では args を指定できない。tasks.json の引数は上限件数・各上限文字まで。提供タスクでは command・cwd・env・shell・launch を指定できず、黙って無視もしない",
    category: "definition", pattern: "args", examples: [],
    limits: [tlLimit("providedArgs", L.providedArgs, "count", "提供タスクの引数"),
      tlLimit("providedArgChars", L.providedArgChars, "chars", "提供タスクの引数1件の長さ"),
      tlLimit("workspaceArgs", L.workspaceArgs, "count", "tasks.json の引数"),
      tlLimit("workspaceArgChars", L.workspaceArgChars, "chars", "tasks.json の引数1件の長さ")],
    fields: [
      { name: "args", required: false, description: "node・python 型へ渡す引数の配列" }] },
  { id: "execution.shape", title: "アプリが決める実行形",
    description: "workspace 型は tasks.json の定義、npm 型は npm run、node・python 型は対象ファイルを実行する形にアプリが組み立てる。プロセスは shell を使わず、実行ファイル名はパスを含まない名前だけ、引数は配列で渡し、作業フォルダーはワークスペース境界内で検証する",
    category: "execution", pattern: "shell: false", examples: [],
    limits: [tlLimit("executionRuleCount", L.executionRuleCount, "count", "実行まわりの規則の件数")],
    fields: [] },
  { id: "execution.revalidation", title: "実行直前の再検証",
    description: "提供タスクは Main が保持した定義を id で引き、実行直前に形とパス境界を再検証する。workspace 型とワークスペースタスクは tasks.json を読み直し、拡張起動後にワークスペースが切り替わっていたら実行しない。ワークスペースの場所そのものは返さない",
    category: "execution", pattern: null, examples: [], limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "execution.timeout", title: "実行の待ち時間上限",
    description: "タスク実行は上限時間で打ち切る。時間切れ・停止ではまず SIGTERM を送り、猶予時間に応答が無ければ SIGKILL で終了させる。子プロセスが作った孫プロセスの終了までは保証しない",
    category: "execution", pattern: null, examples: [],
    limits: [tlLimit("timeoutMs", L.timeoutMs, "ms", "タスク実行の上限時間"),
      tlLimit("killGraceMs", L.killGraceMs, "ms", "SIGTERM から SIGKILL までの猶予")],
    fields: [
      { name: "timeoutMs", required: true, description: "この拡張のタスク実行の上限時間" }] },
  { id: "execution.stop", title: "停止できる範囲",
    description: "停止できるのは自分が開始した提供タスクとワークスペースタスクだけで、利用者や他の拡張が開始したタスクは止められない。無効化・ホスト終了では自分が開始したタスクを止める",
    category: "execution", pattern: "stopTask(label)", examples: [], limits: [],
    fields: [
      { name: "runningProvidedTaskCount", required: true, description: "この拡張の実行中の提供タスク件数" },
      { name: "runningWorkbenchTaskCount", required: true, description: "この拡張が開始した実行中のワークスペースタスク件数" }] },
  { id: "output.capture", title: "出力の保持上限",
    description: "標準出力と標準エラー出力は別々に上限バイトまで保持し、超えた分は切り捨てて切り捨て有無を結果に含める",
    category: "output", pattern: "stdout / stderr", examples: [],
    limits: [tlLimit("outputBytesPerStream", L.outputBytesPerStream, "bytes", "標準出力・標準エラー出力それぞれの保持量"),
      tlLimit("outputRuleCount", L.outputRuleCount, "count", "出力まわりの規則の件数")],
    fields: [
      { name: "stdoutTruncated", required: true, description: "標準出力が切り捨てられたか" },
      { name: "stderrTruncated", required: true, description: "標準エラー出力が切り捨てられたか" }] },
  { id: "output.returned", title: "拡張へ返す直近結果の上限",
    description: "ワークスペースタスクの直近結果として拡張へ返す標準出力・標準エラー出力はそれぞれ上限文字で切り、切り捨て有無を付ける。コマンド文字列・引数の値・作業フォルダーは返さない",
    category: "output", pattern: "lastResult", examples: [],
    limits: [tlLimit("returnedOutputChars", L.returnedOutputChars, "chars", "直近結果の出力1件の長さ")],
    fields: [
      { name: "lastResultCount", required: true, description: "この拡張が保持している直近結果の件数" }] },
  { id: "concurrency.workbench", title: "ワークスペースタスクの同時実行上限",
    description: "拡張がラベル指定で開始するワークスペースタスクは、拡張ごとに上限件数まで同時に実行できる。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "concurrency", pattern: "runTask(label)", examples: [],
    limits: [tlLimit("runningWorkbenchTasksPerExtension", L.runningWorkbenchTasksPerExtension, "count", "拡張ごとの同時実行ワークスペースタスク"),
      tlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      tlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      tlLimit("concurrencyRuleCount", L.concurrencyRuleCount, "count", "同時実行まわりの規則の件数")],
    fields: [
      { name: "runningWorkbenchTaskCount", required: true, description: "この拡張が開始した実行中のワークスペースタスク件数" },
      { name: "runningWorkbenchTasksPerExtension", required: true, description: "この拡張の同時実行ワークスペースタスク件数上限" }] },
  { id: "concurrency.duplicate", title: "同じタスクの重複実行",
    description: "同じラベルのワークスペースタスクと、同じ提供タスクの二重実行は拒否する。提供タスクの内部ラベルも実行中かどうかを確認してから開始する",
    category: "concurrency", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "タスク提供には tasks、ワークスペースタスクの参照・実行・停止には workbench.tasks の宣言が必要で、この参照は workbench.taskExecutionLimitInfo とは分離した権限ゲートにし、タスク実行の情報の参照（workbench.taskExecutionInfo）や診断制限の情報の参照（workbench.diagnosticLimitInfo）とも分離する。コマンド文字列・引数の値・出力・作業フォルダー・絶対パス・ワークスペースの場所・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、定義・境界・上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "tasks / workbench.tasks", examples: [],
    limits: [tlLimit("ruleCount", L.ruleCount, "count", "タスク実行まわりの規則の件数"),
      tlLimit("categoryCount", L.categoryCount, "count", "タスク実行まわりの分類の件数"),
      tlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      tlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      tlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      tlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      tlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      tlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseTaskExecutionInfo", required: true, description: "この拡張が workbench.taskExecutionInfo を宣言しているか" },
      { name: "canUseTaskExecutionLimitInfo", required: true, description: "この拡張が workbench.taskExecutionLimitInfo を宣言しているか" },
      { name: "canProvideTasks", required: true, description: "この拡張が tasks を宣言しているか" },
      { name: "canRunWorkbenchTasks", required: true, description: "この拡張が workbench.tasks を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからタスク実行制限まわりの規則を取り出す。未知のIDは null。 */
export function taskExecutionLimitRuleForId(
  id: string,
): TaskExecutionLimitRuleInfo | null {
  return TASK_EXECUTION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
