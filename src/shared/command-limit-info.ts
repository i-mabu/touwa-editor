// ⌨️ コマンド制限まわりの規則と上限の正本。
// 💡 上限はコマンドまわりの規則と上限、ワークベンチ操作、
// 💡 権限カタログの正本と同じ値を参照して、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで上限は変更できず、
// 💡 コマンド名・表示名・引数・他の拡張の状態は返さない。
// 💡 コマンドの情報とは分離した権限ゲートにする。

import {
  COMMAND_LIMITS,
  COMMAND_RULES,
} from "./command-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 コマンド制限まわりの上限値。Main 側も同じ値を参照する。 */
export const COMMAND_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  declarationRuleCount: 3,
  registrationRuleCount: 3,
  executionRuleCount: 4,
  argumentsRuleCount: 3,
  lifecycleRuleCount: 1,
  accessRuleCount: 2,
  commandInfoRuleCount: COMMAND_RULES.length,
  declaredCommands: COMMAND_LIMITS.declaredCommands,
  statusBarCommandChars: COMMAND_LIMITS.statusBarCommandChars,
  workbenchCommands: COMMAND_LIMITS.workbenchCommands,
  workbenchCommandIdChars: COMMAND_LIMITS.workbenchCommandIdChars,
  invokeTimeoutMs: COMMAND_LIMITS.invokeTimeoutMs,
  keybindingArgs: COMMAND_LIMITS.keybindingArgs,
  keybindingArgChars: COMMAND_LIMITS.keybindingArgChars,
  treeCommandArgs: COMMAND_LIMITS.treeCommandArgs,
  treeCommandArgChars: COMMAND_LIMITS.treeCommandArgChars,
  notificationActions: COMMAND_LIMITS.notificationActions,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 コマンド制限まわりの分類。 */
export type CommandLimitCategoryId =
  | "declaration" | "registration" | "execution" | "arguments"
  | "lifecycle" | "access";

/** 💡 コマンド制限まわりの分類の一覧と説明。 */
export const COMMAND_LIMIT_CATEGORY_VALUES: readonly {
  id: CommandLimitCategoryId; description: string;
}[] = [
  { id: "declaration", description: "マニフェストでのコマンド宣言の上限の扱い" },
  { id: "registration", description: "ハンドラーの登録・破棄の上限の扱い" },
  { id: "execution", description: "コマンド実行と本体コマンドの上限の扱い" },
  { id: "arguments", description: "実行契機から渡る引数の上限の扱い" },
  { id: "lifecycle", description: "無効化・終了時の片付けの扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 コマンド制限まわりの上限1件。単位は count / chars / ms。 */
export interface CommandLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 コマンド制限まわりの規則1件の公開情報。 */
export interface CommandLimitRuleInfo {
  id: string; title: string; description: string;
  category: CommandLimitCategoryId; pattern: string | null;
  examples: string[]; limits: CommandLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 コマンド制限まわりの規則が持つ項目。 */
export const COMMAND_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（declaration / registration / execution / arguments / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function clLimit(name: string, value: number,
  unit: CommandLimitLimitInfo["unit"],
  description: string): CommandLimitLimitInfo {
  return { name, value, unit, description };
}
const L = COMMAND_LIMIT_LIMITS;

/** 💡 コマンド制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const COMMAND_LIMIT_RULES:
  readonly CommandLimitRuleInfo[] = [
  { id: "declaration.manifest", title: "マニフェストでの宣言の上限",
    description: "提供するコマンドはマニフェストの contributes.commands へ { command, title } の形で宣言する。上限件数を超えた分は読み取らず、command と title が文字列でない項目は無視する。この情報ではコマンド名・表示名を返さない",
    category: "declaration", pattern: "contributes.commands",
    examples: ["extension.hello"],
    limits: [clLimit("declaredCommands", L.declaredCommands, "count", "宣言できるコマンド（拡張ごと）"),
      clLimit("declarationRuleCount", L.declarationRuleCount, "count", "宣言まわりの規則の件数")],
    fields: [{ name: "declaredCommandCount", required: true, description: "この拡張が宣言したコマンドの件数" }] },
  { id: "declaration.declaredOnly", title: "宣言済みコマンドだけ登録できる",
    description: "registerCommand で登録できるのはマニフェストに宣言したコマンドだけで、宣言していないコマンドの登録はホスト側と Main 側の両方で拒否する",
    category: "declaration", pattern: "commands.registerCommand(command, handler)",
    examples: [], limits: [], fields: [] },
  { id: "declaration.statusBarCommand", title: "ステータスバー項目のコマンド指定の上限",
    description: "ステータスバー項目へ結び付けるコマンドは宣言済みコマンドだけを指定でき、長さの上限を超える指定は Main 側で拒否する。空・未指定は結び付けなしになる",
    category: "declaration", pattern: "command", examples: [],
    limits: [clLimit("statusBarCommandChars", L.statusBarCommandChars, "chars", "ステータスバー項目のコマンドIDの長さ")],
    fields: [] },
  { id: "registration.handler", title: "ハンドラーの登録",
    description: "registerCommand のハンドラーは関数で指定する。関数でない指定は拒否し、登録できたコマンドだけが実行対象になる",
    category: "registration", pattern: "commands.registerCommand(command, handler)",
    examples: [],
    limits: [clLimit("registrationRuleCount", L.registrationRuleCount, "count", "登録まわりの規則の件数")],
    fields: [{ name: "registeredCommandCount", required: true, description: "この拡張が登録済みのコマンドの件数" }] },
  { id: "registration.duplicate", title: "二重登録の拒否と破棄",
    description: "同じコマンドの二重登録は拒否する。登録時に返る dispose で登録を取り消せ、取り消したコマンドは実行できなくなる",
    category: "registration", pattern: "dispose()", examples: [], limits: [],
    fields: [{ name: "unregisteredCommandCount", required: true, description: "宣言済みだが未登録のコマンドの件数" }] },
  { id: "registration.revalidation", title: "Main 側での再検証",
    description: "登録の通知は Main 側でも commands 権限の宣言とマニフェスト宣言の有無を再検証し、宣言されていないコマンドの登録は拒否する",
    category: "registration", pattern: null, examples: [], limits: [], fields: [] },
  { id: "execution.invoke", title: "登録済みコマンドの実行",
    description: "コマンドは有効化が完了して実行可能で、かつ登録済みの場合だけ実行できる。未起動・未登録のコマンドの実行は拒否する",
    category: "execution", pattern: null, examples: [],
    limits: [clLimit("executionRuleCount", L.executionRuleCount, "count", "実行まわりの規則の件数")],
    fields: [{ name: "ready", required: true, description: "activate が完了して実行可能か" }] },
  { id: "execution.timeout", title: "実行のタイムアウト上限",
    description: "コマンドの実行結果は上限時間だけ待ち、超えた場合はタイムアウトとして拒否する。待ち受けは取り除かれ、遅れて返った結果は捨てる",
    category: "execution", pattern: null, examples: [],
    limits: [clLimit("invokeTimeoutMs", L.invokeTimeoutMs, "ms", "コマンド実行結果の待ち時間")],
    fields: [] },
  { id: "execution.workbench", title: "本体コマンドの許可リストの上限",
    description: "commands.executeCommand で実行できる本体コマンドは表示の切り替えだけに絞った許可リストのものだけで、保存や設定変更などは含まない。IDの長さの上限を超える指定や許可リストに無い指定は拒否する",
    category: "execution", pattern: "commands.executeCommand(commandId)",
    examples: ["quick-open"],
    limits: [clLimit("workbenchCommands", L.workbenchCommands, "count", "実行できる本体コマンドの件数"),
      clLimit("workbenchCommandIdChars", L.workbenchCommandIdChars, "chars", "本体コマンドIDの長さ")],
    fields: [{ name: "workbenchCommandCount", required: true, description: "実行できる本体コマンドの件数" }] },
  { id: "execution.triggers", title: "実行契機での再検証",
    description: "ステータスバー項目・ツリービュー項目・通知ボタン・キーバインドのクリックや押下では、実行直前に宣言済みコマンドかどうかを Main 側で再検証してから実行する",
    category: "execution", pattern: null, examples: [], limits: [], fields: [] },
  { id: "arguments.keybinding", title: "キーバインドの引数の上限",
    description: "キーバインドへ付けられる引数は上限個数・各上限文字以内の文字列だけを受け付け、押下時にそのままハンドラーへ渡す。引数の値はこの情報へ返さない",
    category: "arguments", pattern: "args", examples: [],
    limits: [clLimit("keybindingArgs", L.keybindingArgs, "count", "キーバインド1件の引数"),
      clLimit("keybindingArgChars", L.keybindingArgChars, "chars", "キーバインド引数1件の長さ"),
      clLimit("argumentsRuleCount", L.argumentsRuleCount, "count", "引数まわりの規則の件数")],
    fields: [] },
  { id: "arguments.treeItem", title: "ツリービュー項目の引数の上限",
    description: "ツリービュー項目の commandArgs は上限個数・各上限文字以内の文字列だけを受け付け、Main 側だけに保持してクリック時にハンドラーへ渡す。引数の値はこの情報へ返さない",
    category: "arguments", pattern: "commandArgs", examples: [],
    limits: [clLimit("treeCommandArgs", L.treeCommandArgs, "count", "ツリービュー項目1件の引数"),
      clLimit("treeCommandArgChars", L.treeCommandArgChars, "chars", "ツリービュー項目の引数1件の長さ")],
    fields: [] },
  { id: "arguments.notification", title: "通知ボタンのコマンドの上限",
    description: "通知へ付けられるボタンは上限個までで、各ボタンは title と宣言済みコマンドの組だけを受け付ける。ボタンから引数は渡さず、選ばれたボタンが戻り値で返る",
    category: "arguments", pattern: "{ title, command }", examples: [],
    limits: [clLimit("notificationActions", L.notificationActions, "count", "通知1件のボタン")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると登録済みコマンドはすべて消え、再度有効化したときに activate で登録し直す必要がある",
    category: "lifecycle", pattern: null, examples: [],
    limits: [clLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・片付けまわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "コマンドの登録には commands、本体コマンドの一覧取得と実行には workbench.commands の宣言が必要で、この参照は workbench.commandLimitInfo とは分離した権限ゲートにし、コマンドの情報の参照（workbench.commandInfo）とも分離する。コマンド名・表示名・引数・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、宣言・登録・実行の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "commands / workbench.commands",
    examples: [],
    limits: [clLimit("ruleCount", L.ruleCount, "count", "コマンドまわりの規則の件数"),
      clLimit("categoryCount", L.categoryCount, "count", "コマンドまわりの分類の件数"),
      clLimit("commandInfoRuleCount", L.commandInfoRuleCount, "count", "コマンドまわりの規則の件数"),
      clLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      clLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      clLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      clLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      clLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      clLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseCommandInfo", required: true, description: "この拡張が workbench.commandInfo を宣言しているか" },
      { name: "canUseCommandLimitInfo", required: true, description: "この拡張が workbench.commandLimitInfo を宣言しているか" },
      { name: "canRegisterCommands", required: true, description: "この拡張が commands を宣言しているか" },
      { name: "canExecuteWorkbenchCommands", required: true, description: "この拡張が workbench.commands を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "コマンドの登録と実行は拡張ごとに分離し、他の拡張のコマンドを登録・実行する経路は無い。宣言・登録・実行の検証はすべて Main 側で行い、不正な指定は拒否する。この情報では件数と利用可否だけを返し、コマンドID・表示名・引数の値・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからコマンド制限まわりの規則を取り出す。未知のIDは null。 */
export function commandLimitRuleForId(
  id: string,
): CommandLimitRuleInfo | null {
  return COMMAND_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
