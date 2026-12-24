// 📝 ワークベンチ操作制限まわりの規則と上限の正本。
// 💡 上限値はワークベンチ操作の正本と同じ値を参照し、Main 側の検証も
// 💡 同じ値を参照して、拡張APIへ返す情報と実際の制限がずれないように
// 💡 する。参照のみで制限は変更できず、本文・絶対パス・他の拡張の
// 💡 状態は返さない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_COMMANDS } from "./workbench-commands.ts";
import { WORKBENCH_LIMITS, WORKBENCH_OPERATIONS } from "./workbench-info.ts";

/** 💡 ワークベンチ操作制限まわりの上限値。Main 側も同じ値を参照する。 */
export const WORKBENCH_OPERATION_LIMITS = {
  operations: WORKBENCH_OPERATIONS.length,
  builtinCommands: WORKBENCH_COMMANDS.length,
  commandIdChars: WORKBENCH_LIMITS.commandIdChars,
  settingKeyChars: WORKBENCH_LIMITS.settingKeyChars,
  terminalsReturned: WORKBENCH_LIMITS.terminalsReturned,
  terminalIdChars: WORKBENCH_LIMITS.terminalIdChars,
  terminalNameChars: WORKBENCH_LIMITS.terminalNameChars,
  terminalShellChars: WORKBENCH_LIMITS.terminalShellChars,
  taskLabelChars: WORKBENCH_LIMITS.taskLabelChars,
  taskOutputChars: WORKBENCH_LIMITS.taskOutputChars,
  runningTasksPerExtension: WORKBENCH_LIMITS.runningTasksPerExtension,
  debugFramesReturned: WORKBENCH_LIMITS.debugFramesReturned,
  debugReasonChars: WORKBENCH_LIMITS.debugReasonChars,
  debugFrameNameChars: WORKBENCH_LIMITS.debugFrameNameChars,
  gitEntriesReturned: WORKBENCH_LIMITS.gitEntriesReturned,
  gitLogDefault: WORKBENCH_LIMITS.gitLogDefault,
  gitLogMax: WORKBENCH_LIMITS.gitLogMax,
  gitLabelChars: WORKBENCH_LIMITS.gitLabelChars,
  gitSubjectChars: WORKBENCH_LIMITS.gitSubjectChars,
  gitAuthorNameChars: WORKBENCH_LIMITS.gitAuthorNameChars,
  searchQueryChars: WORKBENCH_LIMITS.searchQueryChars,
  searchResultsDefault: WORKBENCH_LIMITS.searchResultsDefault,
  searchResultsMax: WORKBENCH_LIMITS.searchResultsMax,
  searchLineChars: WORKBENCH_LIMITS.searchLineChars,
  searchesPerWindow: WORKBENCH_LIMITS.searchesPerWindow,
  searchWindowMs: WORKBENCH_LIMITS.searchWindowMs,
  globPatternChars: WORKBENCH_LIMITS.globPatternChars,
  problemsReturned: WORKBENCH_LIMITS.problemsReturned,
  problemMessageChars: WORKBENCH_LIMITS.problemMessageChars,
  problemSourceChars: WORKBENCH_LIMITS.problemSourceChars,
  problemCodeChars: WORKBENCH_LIMITS.problemCodeChars,
  problemSourcesReturned: WORKBENCH_LIMITS.problemSourcesReturned,
  workspaceNameChars: WORKBENCH_LIMITS.workspaceNameChars,
  workspaceRootEntriesDefault: WORKBENCH_LIMITS.workspaceRootEntriesDefault,
  workspaceRootEntriesMax: WORKBENCH_LIMITS.workspaceRootEntriesMax,
  workspaceExtensionsReturned: WORKBENCH_LIMITS.workspaceExtensionsReturned,
  workspaceTopDirectoriesReturned:
    WORKBENCH_LIMITS.workspaceTopDirectoriesReturned,
  pathChars: WORKBENCH_LIMITS.pathChars,
  maxPosition: WORKBENCH_LIMITS.maxPosition,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 ワークベンチ操作制限まわりの分類。 */
export type WorkbenchOperationCategoryId =
  | "command" | "settings" | "terminal" | "task" | "debug" | "git"
  | "search" | "problems" | "workspace" | "request" | "lifecycle"
  | "access";

/** 💡 ワークベンチ操作制限まわりの分類の一覧と説明。 */
export const WORKBENCH_OPERATION_CATEGORY_VALUES: readonly {
  id: WorkbenchOperationCategoryId; description: string;
}[] = [
  { id: "command", description: "安全な本体コマンドの一覧と実行の扱い" },
  { id: "settings", description: "本体設定の参照の扱い" },
  { id: "terminal", description: "ターミナル状態の参照の扱い" },
  { id: "task", description: "ワークスペースタスクの参照・実行・停止の扱い" },
  { id: "debug", description: "デバッグセッション状態の参照の扱い" },
  { id: "git", description: "Git の状態と履歴の参照の扱い" },
  { id: "search", description: "本文検索とファイル名検索の扱い" },
  { id: "problems", description: "問題の一覧と件数の参照の扱い" },
  { id: "workspace", description: "ワークスペースの概要と項目の参照の扱い" },
  { id: "request", description: "操作の頻度と応答の検証の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "権限の分離と所有・利用可否の扱い" },
];

/** 💡 ワークベンチ操作制限まわりの上限1件。単位は count / chars / ms。 */
export interface WorkbenchOperationLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ワークベンチ操作制限まわりの規則1件の公開情報。 */
export interface WorkbenchOperationRuleInfo {
  id: string; title: string; description: string;
  category: WorkbenchOperationCategoryId; pattern: string | null;
  examples: string[]; limits: WorkbenchOperationLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ワークベンチ操作制限まわりの規則が持つ項目。 */
export const WORKBENCH_OPERATION_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（command / settings / terminal / task / debug / git / search / problems / workspace / request / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function woLimit(name: string, value: number,
  unit: WorkbenchOperationLimitInfo["unit"],
  description: string): WorkbenchOperationLimitInfo {
  return { name, value, unit, description };
}
const L = WORKBENCH_OPERATION_LIMITS;

/** 💡 ワークベンチ操作制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const WORKBENCH_OPERATION_RULES:
  readonly WorkbenchOperationRuleInfo[] = [
  { id: "command.allowlist", title: "実行できる本体コマンドの許可リスト",
    description: "実行できるのは表示切り替えなど安全な本体コマンドだけの許可リストに限られ、保存・タブを閉じる・テーマ変更などファイルや設定を変えるものは含めない。コマンドIDには上限文字があり、許可リスト外は拒否する。この情報ではコマンドIDを返さない",
    category: "command", pattern: "commands.executeCommand(commandId)",
    examples: [],
    limits: [woLimit("builtinCommands", L.builtinCommands, "count", "公開する本体コマンドの件数"),
      woLimit("commandIdChars", L.commandIdChars, "chars", "本体コマンドIDの長さ")],
    fields: [{ name: "builtinCommandCount", required: true, description: "公開する本体コマンドの件数" }] },
  { id: "command.noArguments", title: "本体コマンドへ引数は渡せない",
    description: "本体コマンドの実行に引数は渡せず、所有ウィンドウで実行したかどうかだけを返す。ワークベンチ操作の種類にも上限があり、この情報では件数だけを返す",
    category: "command", pattern: null, examples: [],
    limits: [woLimit("operations", L.operations, "count", "ワークベンチ操作の種類")],
    fields: [{ name: "operationCount", required: true, description: "ワークベンチ操作の種類の件数" }] },
  { id: "settings.readOnly", title: "本体設定は参照のみ",
    description: "本体設定は既知のキーの実効値を参照するだけで変更はできない。キーには上限文字があり、未知のキーは拒否する。値の形はスキーマで検証する",
    category: "settings", pattern: "settings.get(key)", examples: [],
    limits: [woLimit("settingKeyChars", L.settingKeyChars, "chars", "本体設定キーの長さ")],
    fields: [] },
  { id: "terminal.state", title: "ターミナル状態の参照",
    description: "返すターミナルには上限件数があり、超えた分は切って truncated が立つ。ID・名前・シェル名には上限文字があり、出力・入力は含めず、利用者のターミナルへの送信・終了はできない。この情報ではターミナル名を返さない",
    category: "terminal", pattern: "window.getTerminals()",
    examples: ["truncated"],
    limits: [woLimit("terminalsReturned", L.terminalsReturned, "count", "返すターミナルの件数"),
      woLimit("terminalIdChars", L.terminalIdChars, "chars", "ターミナルIDの長さ"),
      woLimit("terminalNameChars", L.terminalNameChars, "chars", "ターミナル名の長さ"),
      woLimit("terminalShellChars", L.terminalShellChars, "chars", "シェル名の長さ")],
    fields: [] },
  { id: "task.run", title: "ワークスペースタスクの実行",
    description: "開始できるのはラベル指定のワークスペースタスクだけで、コマンド文字列・引数・作業フォルダーは指定できない。同時に実行できる件数には拡張ごとの上限があり、ラベルには上限文字がある",
    category: "task", pattern: "tasks.runTask(label)", examples: [],
    limits: [woLimit("taskLabelChars", L.taskLabelChars, "chars", "タスクのラベルの長さ"),
      woLimit("runningTasksPerExtension", L.runningTasksPerExtension, "count", "同時に実行できるタスク（拡張ごと）")],
    fields: [] },
  { id: "task.result", title: "タスクの直近結果と停止",
    description: "直近結果は自分が開始したタスクのものだけを返し、標準出力・標準エラーにはそれぞれ上限文字がある。止められるのも自分が開始したタスクだけで、他の拡張や利用者のタスクは止められない。この情報では出力を返さない",
    category: "task", pattern: "tasks.stopTask(label)", examples: [],
    limits: [woLimit("taskOutputChars", L.taskOutputChars, "chars", "直近結果の出力の長さ（それぞれ）")],
    fields: [] },
  { id: "debug.session", title: "デバッグセッション状態の参照",
    description: "所有ウィンドウのセッション状態だけを返し、変数の値・出力は含めない。一時停止中のフレームには上限件数があり、停止理由・フレーム名・相対パス・位置にも上限がある。この情報では相対パスを返さない",
    category: "debug", pattern: "debug.getSession()", examples: [],
    limits: [woLimit("debugFramesReturned", L.debugFramesReturned, "count", "返すフレームの件数"),
      woLimit("debugReasonChars", L.debugReasonChars, "chars", "停止理由の長さ"),
      woLimit("debugFrameNameChars", L.debugFrameNameChars, "chars", "フレーム名の長さ"),
      woLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      woLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "git.readOnly", title: "Git は参照のみ",
    description: "Git の状態と履歴を参照するだけで、ステージ・コミット・プッシュなどの書き込みはできない。変更項目と履歴には上限件数があり、ブランチ名・件名・作者名・相対パスにも上限がある。メールアドレスは含めない。この情報ではブランチ名を返さない",
    category: "git", pattern: "git.getStatus() / git.getLog(limit)",
    examples: ["truncated"],
    limits: [woLimit("gitEntriesReturned", L.gitEntriesReturned, "count", "返す変更項目の件数"),
      woLimit("gitLogDefault", L.gitLogDefault, "count", "履歴の既定の件数"),
      woLimit("gitLogMax", L.gitLogMax, "count", "履歴の最大件数"),
      woLimit("gitLabelChars", L.gitLabelChars, "chars", "ブランチ名・上流名の長さ"),
      woLimit("gitSubjectChars", L.gitSubjectChars, "chars", "コミット件名の長さ"),
      woLimit("gitAuthorNameChars", L.gitAuthorNameChars, "chars", "作者名の長さ")],
    fields: [] },
  { id: "search.content", title: "本文検索の上限",
    description: "本文検索は既存の検索経路（境界検証・除外規則）で実行し、一致行だけを返して置換はできない。検索文字列・一致件数・一致行・glob パターンには上限があり、本文検索の頻度にも拡張ごとの上限がある。この情報では一致行を返さない",
    category: "search", pattern: "search.search(query)", examples: [],
    limits: [woLimit("searchQueryChars", L.searchQueryChars, "chars", "検索文字列の長さ"),
      woLimit("searchResultsDefault", L.searchResultsDefault, "count", "一致の既定の件数"),
      woLimit("searchResultsMax", L.searchResultsMax, "count", "一致の最大件数"),
      woLimit("searchLineChars", L.searchLineChars, "chars", "一致行の長さ"),
      woLimit("globPatternChars", L.globPatternChars, "chars", "glob パターンの長さ"),
      woLimit("searchesPerWindow", L.searchesPerWindow, "count", "時間枠あたりの本文検索（拡張ごと）"),
      woLimit("searchWindowMs", L.searchWindowMs, "ms", "本文検索上限の時間枠")],
    fields: [] },
  { id: "search.files", title: "ファイル名検索の上限",
    description: "ファイル名検索は既存の一覧経路（除外規則）で glob 検索し、相対パスだけを返す。パターン・件数・相対パスには上限がある。この情報では相対パスを返さない",
    category: "search", pattern: "search.findFiles(pattern)", examples: [],
    limits: [woLimit("globPatternChars", L.globPatternChars, "chars", "glob パターンの長さ"),
      woLimit("searchResultsMax", L.searchResultsMax, "count", "ファイルの最大件数"),
      woLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "problems.list", title: "問題の一覧と件数",
    description: "所有ウィンドウの問題を重要度順に返し、参照のみで変更はできない。問題・発生元の集計には上限件数があり、メッセージ・発生元・コード・相対パス・位置にも上限がある。この情報ではメッセージを返さない",
    category: "problems", pattern: "problems.getAll() / problems.getCounts()",
    examples: ["truncated"],
    limits: [woLimit("problemsReturned", L.problemsReturned, "count", "返す問題の件数"),
      woLimit("problemMessageChars", L.problemMessageChars, "chars", "問題メッセージの長さ"),
      woLimit("problemSourceChars", L.problemSourceChars, "chars", "発生元の長さ"),
      woLimit("problemCodeChars", L.problemCodeChars, "chars", "問題コードの長さ"),
      woLimit("problemSourcesReturned", L.problemSourcesReturned, "count", "返す発生元の件数")],
    fields: [] },
  { id: "workspace.overview", title: "ワークスペースの概要と項目",
    description: "ワークスペースの概要と項目1件を既存の一覧経路（境界検証・除外規則）で返し、絶対パスと本文は含めない。名前・直下の項目・拡張子の集計・上位ディレクトリ・相対パスには上限があり、存在しない項目と境界の外は区別せず null を返す。この情報ではワークスペース名を返さない",
    category: "workspace", pattern: "workspace.getInfo() / workspace.getEntry(relativePath)",
    examples: [],
    limits: [woLimit("workspaceNameChars", L.workspaceNameChars, "chars", "ワークスペース名・項目名の長さ"),
      woLimit("workspaceRootEntriesDefault", L.workspaceRootEntriesDefault, "count", "直下の項目の既定の件数"),
      woLimit("workspaceRootEntriesMax", L.workspaceRootEntriesMax, "count", "直下の項目の最大件数"),
      woLimit("workspaceExtensionsReturned", L.workspaceExtensionsReturned, "count", "拡張子の集計の件数"),
      woLimit("workspaceTopDirectoriesReturned", L.workspaceTopDirectoriesReturned, "count", "上位ディレクトリの件数"),
      woLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "request.frequency", title: "操作の頻度と応答の検証",
    description: "ワークベンチ操作は拡張ごとに時間枠あたりの件数に上限があり、超える操作は拒否する。上限は操作とこの情報の参照で共通に数える。所有ウィンドウから返った結果は Main 側で形を検証してから要求した拡張だけへ返し、形が不正な結果は対象なしとして扱う（fail-closed）",
    category: "request", pattern: null, examples: [],
    limits: [woLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      woLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消え、自分が開始したタスクの直近結果も参照できなくなる。利用者の作業や開いているタブはそのまま残る",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と検証",
    description: "操作ごとに workbench.commands / settings / terminals / tasks / debug / git / search / problems / workspace の宣言が必要で、互いに分離する。この情報の参照は workbench.workbenchOperationInfo とは分離した権限ゲートにし、操作の検証はすべて Main 側でも行う",
    category: "access",
    pattern: "workbench.commands / settings / terminals / tasks / debug / git / search / problems / workspace",
    examples: [], limits: [],
    fields: [
      { name: "canUseCommands", required: true, description: "この拡張が workbench.commands を宣言しているか" },
      { name: "canUseSettings", required: true, description: "この拡張が workbench.settings を宣言しているか" },
      { name: "canUseTerminals", required: true, description: "この拡張が workbench.terminals を宣言しているか" },
      { name: "canUseTasks", required: true, description: "この拡張が workbench.tasks を宣言しているか" },
      { name: "canUseDebug", required: true, description: "この拡張が workbench.debug を宣言しているか" },
      { name: "canUseGit", required: true, description: "この拡張が workbench.git を宣言しているか" },
      { name: "canUseSearch", required: true, description: "この拡張が workbench.search を宣言しているか" },
      { name: "canUseProblems", required: true, description: "この拡張が workbench.problems を宣言しているか" },
      { name: "canUseWorkspace", required: true, description: "この拡張が workbench.workspace を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と利用可否",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。ワークスペースが切り替わっていた場合や所有ウィンドウが閉じている場合は操作しない（fail-closed）。この情報では件数と利用可否だけを返し、本文・絶対パス・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからワークベンチ操作制限まわりの規則を取り出す。未知のIDは null。 */
export function workbenchOperationRuleForId(
  id: string,
): WorkbenchOperationRuleInfo | null {
  return WORKBENCH_OPERATION_RULES.find((rule) => rule.id === id) ?? null;
}
