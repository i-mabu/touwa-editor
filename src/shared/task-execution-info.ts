// ▶️ 拡張のタスク実行制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側のタスク実行も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで制限は変更できず、コマンド文字列・引数の値・出力は返さない。

import { EDITOR_TAB_LIMITS } from "./editor-tab-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { RESPONSE_LIMITS } from "./response-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 タスク実行制限まわりの上限値。Main 側も同じ値を参照する。 */
export const TASK_EXECUTION_LIMITS = {
  providersPerExtension: 8,
  providerTypes: 4,
  providedTasksPerProvider: 50,
  providedTasksTotal: 200,
  workspaceTasks: 20,
  providedLabelChars: 128,
  detailChars: 256,
  taskLabelChars: WORKBENCH_LIMITS.taskLabelChars,
  scriptChars: 64,
  programPathChars: EDITOR_TAB_LIMITS.pathChars,
  providedArgs: 16,
  providedArgChars: 256,
  workspaceArgs: 64,
  workspaceArgChars: 32_768,
  runningWorkbenchTasksPerExtension:
    WORKBENCH_LIMITS.runningTasksPerExtension,
  timeoutMs: 120_000,
  killGraceMs: 1_500,
  outputBytesPerStream: 1_000_000,
  returnedOutputChars: WORKBENCH_LIMITS.taskOutputChars,
  providedWorkRequestsPerWindow: RESPONSE_LIMITS.providedWorkRequestsPerWindow,
  providedWorkWindowMs: RESPONSE_LIMITS.providedWorkWindowMs,
  providedWorkTimeoutMs: RESPONSE_LIMITS.providedWorkTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 タスク実行制限まわりの分類。 */
export type TaskExecutionCategoryId =
  | "provider"
  | "definition"
  | "execution"
  | "output"
  | "concurrency"
  | "access";

/** 💡 タスク実行制限まわりの分類の一覧と説明。 */
export const TASK_EXECUTION_CATEGORY_VALUES: readonly {
  id: TaskExecutionCategoryId;
  description: string;
}[] = [
  { id: "provider", description: "タスクプロバイダーの件数・種類・取得の扱い" },
  { id: "definition", description: "提供タスクとワークスペースタスク定義の扱い" },
  { id: "execution", description: "実行形・再検証・待ち時間・停止の扱い" },
  { id: "output", description: "標準出力・標準エラー出力の保持と返却の扱い" },
  { id: "concurrency", description: "同時実行と重複実行の扱い" },
  { id: "access", description: "権限の分離と検証の扱い" },
];

/** 💡 タスク実行制限まわりの上限1件。単位は count / chars / ms / bytes。 */
export interface TaskExecutionLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms" | "bytes";
  description: string;
}

/** 💡 タスク実行制限まわりの規則1件の公開情報。 */
export interface TaskExecutionRuleInfo {
  id: string;
  title: string;
  description: string;
  category: TaskExecutionCategoryId;
  pattern: string | null;
  examples: string[];
  limits: TaskExecutionLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 タスク実行制限まわりの規則が持つ項目。 */
export const TASK_EXECUTION_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（provider / definition / execution / output / concurrency / access）",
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
  unit: TaskExecutionLimitInfo["unit"],
  description: string,
): TaskExecutionLimitInfo {
  return { name, value, unit, description };
}

/** 💡 タスク実行制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const TASK_EXECUTION_RULES: readonly TaskExecutionRuleInfo[] = [
  {
    id: "provider.count",
    title: "タスクプロバイダーの件数上限",
    description:
      "タスクプロバイダーは拡張ごとに上限個数までで、上限を超える登録は拒否する。解除・無効化・ホスト終了で登録と提供タスクは消える",
    category: "provider",
    pattern: "registerTaskProvider(type, provider)",
    examples: [],
    limits: [
      limit(
        "providersPerExtension",
        TASK_EXECUTION_LIMITS.providersPerExtension,
        "count",
        "拡張ごとのタスクプロバイダー",
      ),
    ],
    fields: [
      { name: "providerCount", required: true, description: "この拡張が登録済みのタスクプロバイダー件数" },
    ],
  },
  {
    id: "provider.types",
    title: "プロバイダーの種類",
    description:
      "種類は workspace・npm・node・python の4種類だけで、それ以外の指定は拒否する。実行形は種類ごとにアプリが決める",
    category: "provider",
    pattern: "type",
    examples: ["workspace", "npm", "node", "python"],
    limits: [
      limit("providerTypes", TASK_EXECUTION_LIMITS.providerTypes, "count", "プロバイダーの種類"),
    ],
    fields: [],
  },
  {
    id: "provider.fetch",
    title: "提供タスクの取得頻度と応答待ち",
    description:
      "タスク／デバッグ構成プロバイダーへの取得要求は拡張ごとに時間枠あたり上限回数までで、応答は上限時間だけ待つ。失敗・時間切れのプロバイダーはその取得では除外する",
    category: "provider",
    pattern: "provideTasks()",
    examples: [],
    limits: [
      limit(
        "providedWorkRequestsPerWindow",
        TASK_EXECUTION_LIMITS.providedWorkRequestsPerWindow,
        "count",
        "時間枠あたりの提供取得要求",
      ),
      limit(
        "providedWorkWindowMs",
        TASK_EXECUTION_LIMITS.providedWorkWindowMs,
        "ms",
        "提供取得要求上限の時間枠",
      ),
      limit(
        "providedWorkTimeoutMs",
        TASK_EXECUTION_LIMITS.providedWorkTimeoutMs,
        "ms",
        "提供プロバイダーの応答待ち上限",
      ),
    ],
    fields: [],
  },
  {
    id: "definition.counts",
    title: "タスク定義の件数上限",
    description:
      "提供タスクはプロバイダーごとに上限件数までで、所有ウィンドウの一覧では全体の上限件数で切る。ワークスペースタスクは .touwa/tasks.json に上限件数まで定義できる",
    category: "definition",
    pattern: "tasks",
    examples: [],
    limits: [
      limit(
        "providedTasksPerProvider",
        TASK_EXECUTION_LIMITS.providedTasksPerProvider,
        "count",
        "プロバイダーごとの提供タスク",
      ),
      limit(
        "providedTasksTotal",
        TASK_EXECUTION_LIMITS.providedTasksTotal,
        "count",
        "所有ウィンドウの一覧に返す提供タスク",
      ),
      limit(
        "workspaceTasks",
        TASK_EXECUTION_LIMITS.workspaceTasks,
        "count",
        "tasks.json に定義できるワークスペースタスク",
      ),
    ],
    fields: [
      { name: "providedTaskCount", required: true, description: "この拡張が保持している提供タスク件数" },
    ],
  },
  {
    id: "definition.text",
    title: "表示名と指定文字列の上限",
    description:
      "提供タスクの表示名と説明は制御文字を除いて上限文字で切り詰める。workspace 型の taskLabel とワークスペースタスクのラベルは上限文字までで、npm 型の script は英数字で始まる上限文字までの名前だけを受け付ける",
    category: "definition",
    pattern: "label / detail / taskLabel / script",
    examples: [],
    limits: [
      limit(
        "providedLabelChars",
        TASK_EXECUTION_LIMITS.providedLabelChars,
        "chars",
        "提供タスクの表示名の長さ",
      ),
      limit("detailChars", TASK_EXECUTION_LIMITS.detailChars, "chars", "説明文の長さ"),
      limit(
        "taskLabelChars",
        TASK_EXECUTION_LIMITS.taskLabelChars,
        "chars",
        "ワークスペースタスクのラベルの長さ",
      ),
      limit("scriptChars", TASK_EXECUTION_LIMITS.scriptChars, "chars", "npm スクリプト名の長さ"),
    ],
    fields: [
      { name: "label", required: false, description: "提供タスクの表示名" },
      { name: "detail", required: false, description: "提供タスクの説明文" },
      { name: "taskLabel", required: false, description: "workspace 型で参照するラベル" },
      { name: "script", required: false, description: "npm 型で実行するスクリプト名" },
    ],
  },
  {
    id: "definition.program",
    title: "対象ファイルの形と境界",
    description:
      "node・python 型の program はワークスペース内の相対パスで上限文字まで。node は .js / .mjs / .cjs、python は .py だけを受け付け、絶対パス・. や .. の区切り・実在するシンボリックリンク経由の外向きは拒否する",
    category: "definition",
    pattern: "program",
    examples: ["scripts/build.mjs", "scripts/check.py"],
    limits: [
      limit(
        "programPathChars",
        TASK_EXECUTION_LIMITS.programPathChars,
        "chars",
        "対象ファイルの相対パスの長さ",
      ),
    ],
    fields: [
      { name: "program", required: false, description: "node・python 型の対象ファイル" },
    ],
  },
  {
    id: "definition.args",
    title: "引数の上限と指定できない項目",
    description:
      "node・python 型の引数は上限件数・各上限文字までで制御文字は受け付けない。workspace・npm 型では args を指定できない。tasks.json の引数は上限件数・各上限文字まで。提供タスクでは command・cwd・env・shell・launch を指定できず、黙って無視もしない",
    category: "definition",
    pattern: "args",
    examples: [],
    limits: [
      limit("providedArgs", TASK_EXECUTION_LIMITS.providedArgs, "count", "提供タスクの引数"),
      limit(
        "providedArgChars",
        TASK_EXECUTION_LIMITS.providedArgChars,
        "chars",
        "提供タスクの引数1件の長さ",
      ),
      limit("workspaceArgs", TASK_EXECUTION_LIMITS.workspaceArgs, "count", "tasks.json の引数"),
      limit(
        "workspaceArgChars",
        TASK_EXECUTION_LIMITS.workspaceArgChars,
        "chars",
        "tasks.json の引数1件の長さ",
      ),
    ],
    fields: [
      { name: "args", required: false, description: "node・python 型へ渡す引数の配列" },
    ],
  },
  {
    id: "execution.shape",
    title: "アプリが決める実行形",
    description:
      "workspace 型は tasks.json の定義、npm 型は npm run、node・python 型は対象ファイルを実行する形にアプリが組み立てる。プロセスは shell を使わず、実行ファイル名はパスを含まない名前だけ、引数は配列で渡し、作業フォルダーはワークスペース境界内で検証する",
    category: "execution",
    pattern: "shell: false",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "execution.revalidation",
    title: "実行直前の再検証",
    description:
      "提供タスクは Main が保持した定義を id で引き、実行直前に形とパス境界を再検証する。workspace 型とワークスペースタスクは tasks.json を読み直し、拡張起動後にワークスペースが切り替わっていたら実行しない",
    category: "execution",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" },
    ],
  },
  {
    id: "execution.timeout",
    title: "実行の待ち時間上限",
    description:
      "タスク実行は上限時間で打ち切る。時間切れ・停止ではまず SIGTERM を送り、猶予時間に応答が無ければ SIGKILL で終了させる。子プロセスが作った孫プロセスの終了までは保証しない",
    category: "execution",
    pattern: null,
    examples: [],
    limits: [
      limit("timeoutMs", TASK_EXECUTION_LIMITS.timeoutMs, "ms", "タスク実行の上限時間"),
      limit("killGraceMs", TASK_EXECUTION_LIMITS.killGraceMs, "ms", "SIGTERM から SIGKILL までの猶予"),
    ],
    fields: [],
  },
  {
    id: "execution.stop",
    title: "停止できる範囲",
    description:
      "停止できるのは自分が開始した提供タスクとワークスペースタスクだけで、利用者や他の拡張が開始したタスクは止められない。無効化・ホスト終了では自分が開始したタスクを止める",
    category: "execution",
    pattern: "stopTask(label)",
    examples: [],
    limits: [],
    fields: [
      { name: "runningProvidedTaskCount", required: true, description: "この拡張の実行中の提供タスク件数" },
      { name: "runningWorkbenchTaskCount", required: true, description: "この拡張が開始した実行中のワークスペースタスク件数" },
    ],
  },
  {
    id: "output.capture",
    title: "出力の保持上限",
    description:
      "標準出力と標準エラー出力は別々に上限バイトまで保持し、超えた分は切り捨てて切り捨て有無を結果に含める",
    category: "output",
    pattern: "stdout / stderr",
    examples: [],
    limits: [
      limit(
        "outputBytesPerStream",
        TASK_EXECUTION_LIMITS.outputBytesPerStream,
        "bytes",
        "標準出力・標準エラー出力それぞれの保持量",
      ),
    ],
    fields: [
      { name: "stdoutTruncated", required: true, description: "標準出力が切り捨てられたか" },
      { name: "stderrTruncated", required: true, description: "標準エラー出力が切り捨てられたか" },
    ],
  },
  {
    id: "output.returned",
    title: "拡張へ返す直近結果の上限",
    description:
      "ワークスペースタスクの直近結果として拡張へ返す標準出力・標準エラー出力はそれぞれ上限文字で切り、切り捨て有無を付ける。コマンド文字列・引数の値・作業フォルダーは返さない",
    category: "output",
    pattern: "lastResult",
    examples: [],
    limits: [
      limit(
        "returnedOutputChars",
        TASK_EXECUTION_LIMITS.returnedOutputChars,
        "chars",
        "直近結果の出力1件の長さ",
      ),
    ],
    fields: [
      { name: "lastResultCount", required: true, description: "この拡張が保持している直近結果の件数" },
    ],
  },
  {
    id: "concurrency.workbench",
    title: "ワークスペースタスクの同時実行上限",
    description:
      "拡張がラベル指定で開始するワークスペースタスクは、拡張ごとに上限件数まで同時に実行できる。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "concurrency",
    pattern: "runTask(label)",
    examples: [],
    limits: [
      limit(
        "runningWorkbenchTasksPerExtension",
        TASK_EXECUTION_LIMITS.runningWorkbenchTasksPerExtension,
        "count",
        "拡張ごとの同時実行ワークスペースタスク",
      ),
      limit(
        "operationsPerWindow",
        TASK_EXECUTION_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        TASK_EXECUTION_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [
      { name: "runningWorkbenchTaskCount", required: true, description: "この拡張が開始した実行中のワークスペースタスク件数" },
    ],
  },
  {
    id: "concurrency.duplicate",
    title: "同じタスクの重複実行",
    description:
      "同じラベルのワークスペースタスクと、同じ提供タスクの二重実行は拒否する。提供タスクの内部ラベルも実行中かどうかを確認してから開始する",
    category: "concurrency",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "タスク提供には tasks、ワークスペースタスクの参照・実行・停止には workbench.tasks の宣言が必要で、この情報の参照は workbench.taskExecutionInfo とは分離した権限ゲートにする。定義・境界・上限の検証はすべて Main 側で行う",
    category: "access",
    pattern: "tasks / workbench.tasks",
    examples: [],
    limits: [],
    fields: [
      { name: "canProvideTasks", required: true, description: "この拡張が tasks を宣言しているか" },
      { name: "canRunWorkbenchTasks", required: true, description: "この拡張が workbench.tasks を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
];

/** 💡 IDからタスク実行制限まわりの規則を取り出す。未知のIDは null。 */
export function taskExecutionRuleForId(
  id: string,
): TaskExecutionRuleInfo | null {
  return TASK_EXECUTION_RULES.find((rule) => rule.id === id) ?? null;
}
