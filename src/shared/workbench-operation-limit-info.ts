// 📝 ワークベンチ操作制限まわりの規則と上限の正本。
// 💡 上限はワークベンチ操作と権限カタログの正本と同じ値を
// 💡 参照して、拡張APIへ返す情報と実際の制限がずれないように
// 💡 する。参照のみで上限は変更できず、コマンド名・パス・本文・
// 💡 他の拡張の状態は返さない。
// 💡 ワークベンチ操作の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  WORKBENCH_OPERATION_LIMITS,
  WORKBENCH_OPERATION_RULES,
} from "./workbench-operation-info.ts";

/** 💡 ワークベンチ操作制限まわりの上限値。Main 側も同じ値を参照する。 */
export const WORKBENCH_OPERATION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  commandRuleCount: 3,
  runtimeRuleCount: 3,
  inspectRuleCount: 3,
  searchWorkspaceRuleCount: 3,
  requestRuleCount: 1,
  accessRuleCount: 3,
  workbenchOperationInfoRuleCount: WORKBENCH_OPERATION_RULES.length,
  ...WORKBENCH_OPERATION_LIMITS,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 ワークベンチ操作制限まわりの分類。 */
export type WorkbenchOperationLimitCategoryId =
  | "command" | "runtime" | "inspect" | "searchWorkspace"
  | "request" | "access";

/** 💡 ワークベンチ操作制限まわりの分類の一覧と説明。 */
export const WORKBENCH_OPERATION_LIMIT_CATEGORY_VALUES: readonly {
  id: WorkbenchOperationLimitCategoryId; description: string;
}[] = [
  { id: "command", description: "本体コマンドと本体設定の上限の扱い" },
  { id: "runtime", description: "ターミナルとタスクの上限の扱い" },
  { id: "inspect", description: "デバッグ・Git・問題の参照の上限の扱い" },
  { id: "searchWorkspace", description: "検索とワークスペース参照の上限の扱い" },
  { id: "request", description: "操作の頻度と応答の検証の上限の扱い" },
  { id: "access", description: "終了・片付け、参照のみであることと分離・利用可否の扱い" },
];

/** 💡 ワークベンチ操作制限まわりの上限1件。単位は count / chars / ms。 */
export interface WorkbenchOperationLimitLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ワークベンチ操作制限まわりの規則1件の公開情報。 */
export interface WorkbenchOperationLimitRuleInfo {
  id: string; title: string; description: string;
  category: WorkbenchOperationLimitCategoryId; pattern: string | null;
  examples: string[]; limits: WorkbenchOperationLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ワークベンチ操作制限まわりの規則が持つ項目。 */
export const WORKBENCH_OPERATION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（command / runtime / inspect / searchWorkspace / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function wolLimit(name: string, value: number,
  unit: WorkbenchOperationLimitLimitInfo["unit"],
  description: string): WorkbenchOperationLimitLimitInfo {
  return { name, value, unit, description };
}
const L = WORKBENCH_OPERATION_LIMIT_LIMITS;

/** 💡 ワークベンチ操作制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const WORKBENCH_OPERATION_LIMIT_RULES:
  readonly WorkbenchOperationLimitRuleInfo[] = [
  { id: "command.allowlist", title: "実行できる本体コマンドの許可リスト",
    description: "実行できるのは表示切り替えなど安全な本体コマンドだけの許可リストに限られ、保存・タブを閉じる・テーマ変更などファイルや設定を変えるものは含めない。コマンドIDには上限文字があり、許可リスト外は拒否する。この情報ではコマンド名を返さない",
    category: "command", pattern: "commands.executeCommand(commandId)",
    examples: [],
    limits: [wolLimit("builtinCommands", L.builtinCommands, "count", "公開する本体コマンドの件数"),
      wolLimit("commandIdChars", L.commandIdChars, "chars", "本体コマンドIDの長さ"),
      wolLimit("commandRuleCount", L.commandRuleCount, "count", "コマンド・設定まわりの規則の件数")],
    fields: [{ name: "builtinCommandCount", required: true, description: "公開する本体コマンドの件数" }] },
  { id: "command.noArguments", title: "本体コマンドへ引数は渡せない",
    description: "本体コマンドの実行に引数は渡せず、所有ウィンドウで実行したかどうかだけを返す。ワークベンチ操作の種類にも上限があり、この情報では件数だけを返す",
    category: "command", pattern: null, examples: [],
    limits: [wolLimit("operations", L.operations, "count", "ワークベンチ操作の種類")],
    fields: [{ name: "operationCount", required: true, description: "ワークベンチ操作の種類の件数" }] },
  { id: "command.settings", title: "本体設定は参照のみ",
    description: "本体設定は既知のキーの実効値を参照するだけで変更はできない。キーには上限文字があり、未知のキーは拒否する。値の形はスキーマで検証する",
    category: "command", pattern: "settings.get(key)", examples: [],
    limits: [wolLimit("settingKeyChars", L.settingKeyChars, "chars", "本体設定キーの長さ")],
    fields: [] },
  { id: "runtime.terminal", title: "ターミナル状態の参照",
    description: "返すターミナルには上限件数があり、超えた分は切って truncated が立つ。ID・名前・シェル名には上限文字があり、出力・入力は含めず、利用者のターミナルへの送信・終了はできない。この情報ではターミナル名を返さない",
    category: "runtime", pattern: "window.getTerminals()",
    examples: ["truncated"],
    limits: [wolLimit("terminalsReturned", L.terminalsReturned, "count", "返すターミナルの件数"),
      wolLimit("terminalIdChars", L.terminalIdChars, "chars", "ターミナルIDの長さ"),
      wolLimit("terminalNameChars", L.terminalNameChars, "chars", "ターミナル名の長さ"),
      wolLimit("terminalShellChars", L.terminalShellChars, "chars", "シェル名の長さ"),
      wolLimit("runtimeRuleCount", L.runtimeRuleCount, "count", "ターミナル・タスクまわりの規則の件数")],
    fields: [] },
  { id: "runtime.taskRun", title: "ワークスペースタスクの実行",
    description: "開始できるのはラベル指定のワークスペースタスクだけで、コマンド文字列・引数・作業フォルダーは指定できない。同時に実行できる件数には拡張ごとの上限があり、ラベルには上限文字がある",
    category: "runtime", pattern: "tasks.runTask(label)", examples: [],
    limits: [wolLimit("taskLabelChars", L.taskLabelChars, "chars", "タスクのラベルの長さ"),
      wolLimit("runningTasksPerExtension", L.runningTasksPerExtension, "count", "同時に実行できるタスク（拡張ごと）")],
    fields: [] },
  { id: "runtime.taskResult", title: "タスクの直近結果と停止",
    description: "直近結果は自分が開始したタスクのものだけを返し、標準出力・標準エラーにはそれぞれ上限文字がある。止められるのも自分が開始したタスクだけで、他の拡張や利用者のタスクは止められない。この情報では出力を返さない",
    category: "runtime", pattern: "tasks.stopTask(label)", examples: [],
    limits: [wolLimit("taskOutputChars", L.taskOutputChars, "chars", "直近結果の出力の長さ（それぞれ）")],
    fields: [] },
  { id: "inspect.debug", title: "デバッグセッション状態の参照",
    description: "所有ウィンドウのセッション状態だけを返し、変数の値・出力は含めない。一時停止中のフレームには上限件数があり、停止理由・フレーム名・相対パス・位置にも上限がある。この情報ではパスを返さない",
    category: "inspect", pattern: "debug.getSession()", examples: [],
    limits: [wolLimit("debugFramesReturned", L.debugFramesReturned, "count", "返すフレームの件数"),
      wolLimit("debugReasonChars", L.debugReasonChars, "chars", "停止理由の長さ"),
      wolLimit("debugFrameNameChars", L.debugFrameNameChars, "chars", "フレーム名の長さ"),
      wolLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      wolLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）"),
      wolLimit("inspectRuleCount", L.inspectRuleCount, "count", "デバッグ・Git・問題まわりの規則の件数")],
    fields: [] },
  { id: "inspect.git", title: "Git は参照のみ",
    description: "Git の状態と履歴を参照するだけで、ステージ・コミット・プッシュなどの書き込みはできない。変更項目と履歴には上限件数があり、ブランチ名・件名・作者名・相対パスにも上限がある。メールアドレスは含めない。この情報ではブランチ名を返さない",
    category: "inspect", pattern: "git.getStatus() / git.getLog(limit)",
    examples: ["truncated"],
    limits: [wolLimit("gitEntriesReturned", L.gitEntriesReturned, "count", "返す変更項目の件数"),
      wolLimit("gitLogDefault", L.gitLogDefault, "count", "履歴の既定の件数"),
      wolLimit("gitLogMax", L.gitLogMax, "count", "履歴の最大件数"),
      wolLimit("gitLabelChars", L.gitLabelChars, "chars", "ブランチ名・上流名の長さ"),
      wolLimit("gitSubjectChars", L.gitSubjectChars, "chars", "コミット件名の長さ"),
      wolLimit("gitAuthorNameChars", L.gitAuthorNameChars, "chars", "作者名の長さ")],
    fields: [] },
  { id: "inspect.problems", title: "問題の一覧と件数",
    description: "所有ウィンドウの問題を重要度順に返し、参照のみで変更はできない。問題・発生元の集計には上限件数があり、メッセージ・発生元・コード・相対パス・位置にも上限がある。この情報ではメッセージを返さない",
    category: "inspect", pattern: "problems.getAll() / problems.getCounts()",
    examples: ["truncated"],
    limits: [wolLimit("problemsReturned", L.problemsReturned, "count", "返す問題の件数"),
      wolLimit("problemMessageChars", L.problemMessageChars, "chars", "問題メッセージの長さ"),
      wolLimit("problemSourceChars", L.problemSourceChars, "chars", "発生元の長さ"),
      wolLimit("problemCodeChars", L.problemCodeChars, "chars", "問題コードの長さ"),
      wolLimit("problemSourcesReturned", L.problemSourcesReturned, "count", "返す発生元の件数")],
    fields: [] },
  { id: "searchWorkspace.content", title: "本文検索の上限",
    description: "本文検索は既存の検索経路（境界検証・除外規則）で実行し、一致行だけを返して置換はできない。検索文字列・一致件数・一致行・glob パターンには上限があり、本文検索の頻度にも拡張ごとの上限がある。この情報では一致行を返さない",
    category: "searchWorkspace", pattern: "search.search(query)", examples: [],
    limits: [wolLimit("searchQueryChars", L.searchQueryChars, "chars", "検索文字列の長さ"),
      wolLimit("searchResultsDefault", L.searchResultsDefault, "count", "一致の既定の件数"),
      wolLimit("searchResultsMax", L.searchResultsMax, "count", "一致の最大件数"),
      wolLimit("searchLineChars", L.searchLineChars, "chars", "一致行の長さ"),
      wolLimit("globPatternChars", L.globPatternChars, "chars", "glob パターンの長さ"),
      wolLimit("searchesPerWindow", L.searchesPerWindow, "count", "時間枠あたりの本文検索（拡張ごと）"),
      wolLimit("searchWindowMs", L.searchWindowMs, "ms", "本文検索上限の時間枠"),
      wolLimit("searchWorkspaceRuleCount", L.searchWorkspaceRuleCount, "count", "検索・ワークスペースまわりの規則の件数")],
    fields: [] },
  { id: "searchWorkspace.files", title: "ファイル名検索の上限",
    description: "ファイル名検索は既存の一覧経路（除外規則）で glob 検索し、相対パスだけを返す。パターン・件数・相対パスには上限がある。この情報ではパスを返さない",
    category: "searchWorkspace", pattern: "search.findFiles(pattern)", examples: [],
    limits: [wolLimit("globPatternChars", L.globPatternChars, "chars", "glob パターンの長さ"),
      wolLimit("searchResultsMax", L.searchResultsMax, "count", "ファイルの最大件数"),
      wolLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "searchWorkspace.overview", title: "ワークスペースの概要と項目",
    description: "ワークスペースの概要と項目1件を既存の一覧経路（境界検証・除外規則）で返し、絶対パスと本文は含めない。名前・直下の項目・拡張子の集計・上位ディレクトリ・相対パスには上限があり、存在しない項目と境界の外は区別せず null を返す。この情報ではワークスペース名を返さない",
    category: "searchWorkspace", pattern: "workspace.getInfo() / workspace.getEntry(relativePath)",
    examples: [],
    limits: [wolLimit("workspaceNameChars", L.workspaceNameChars, "chars", "ワークスペース名・項目名の長さ"),
      wolLimit("workspaceRootEntriesDefault", L.workspaceRootEntriesDefault, "count", "直下の項目の既定の件数"),
      wolLimit("workspaceRootEntriesMax", L.workspaceRootEntriesMax, "count", "直下の項目の最大件数"),
      wolLimit("workspaceExtensionsReturned", L.workspaceExtensionsReturned, "count", "拡張子の集計の件数"),
      wolLimit("workspaceTopDirectoriesReturned", L.workspaceTopDirectoriesReturned, "count", "上位ディレクトリの件数"),
      wolLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "request.frequency", title: "操作の頻度と応答の検証",
    description: "ワークベンチ操作は拡張ごとに時間枠あたりの件数に上限があり、超える操作は拒否する。上限は操作とこの情報の参照で共通に数える。所有ウィンドウから返った結果は Main 側で形を検証してから要求した拡張だけへ返し、形が不正な結果は対象なしとして扱う（fail-closed）。この情報では現在の件数と残り件数だけを返す",
    category: "request", pattern: null, examples: [],
    limits: [wolLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      wolLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      wolLimit("requestRuleCount", L.requestRuleCount, "count", "頻度・検証まわりの規則の件数")],
    fields: [{ name: "operationCountInWindow", required: true, description: "この拡張の現在の時間枠内のワークベンチ操作の件数" }] },
  { id: "access.lifecycle", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消え、自分が開始したタスクの直近結果も参照できなくなる。利用者の作業や開いているタブはそのまま残る",
    category: "access", pattern: null, examples: [],
    limits: [wolLimit("accessRuleCount", L.accessRuleCount, "count", "終了・分離・権限まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "操作ごとに workbench.commands / settings / terminals / tasks / debug / git / search / problems / workspace の宣言が必要で、互いに分離する。この参照は workbench.workbenchOperationLimitInfo とは分離した権限ゲートにし、ワークベンチ操作の情報の参照（workbench.workbenchOperationInfo）とも分離する。コマンド名・パス・本文・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、操作の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access",
    pattern: "workbench.commands / settings / terminals / tasks / debug / git / search / problems / workspace",
    examples: [],
    limits: [wolLimit("ruleCount", L.ruleCount, "count", "ワークベンチ操作制限まわりの規則の件数"),
      wolLimit("categoryCount", L.categoryCount, "count", "ワークベンチ操作制限まわりの分類の件数"),
      wolLimit("workbenchOperationInfoRuleCount", L.workbenchOperationInfoRuleCount, "count", "ワークベンチ操作の情報の規則の件数"),
      wolLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      wolLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      wolLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      wolLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      wolLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseWorkbenchOperationInfo", required: true, description: "この拡張が workbench.workbenchOperationInfo を宣言しているか" },
      { name: "canUseWorkbenchOperationLimitInfo", required: true, description: "この拡張が workbench.workbenchOperationLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。ワークスペースが切り替わっていた場合や所有ウィンドウが閉じている場合は操作しない（fail-closed）。未知のフィールドは黙って無視せず拒否し、操作の検証はすべて Main 側で行う。この情報では件数と利用可否だけを返し、コマンド名・パス・本文・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからワークベンチ操作制限まわりの規則を取り出す。未知のIDは null。 */
export function workbenchOperationLimitRuleForId(
  id: string,
): WorkbenchOperationLimitRuleInfo | null {
  return WORKBENCH_OPERATION_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
