// ⌨️ 拡張のコマンド制限まわりの規則と上限の正本。
// 💡 上限値はマニフェスト・ワークベンチ・有効化・表示系の正本と同じ値を
// 💡 参照し、Main 側のコマンド登録・実行も同じ値を参照する。参照のみで
// 💡 制限は変更できず、引数の値・他の拡張の状態は返さない。

import { ACTIVATION_LIMITS } from "./activation-info.ts";
import { DISPLAY_LIMITS } from "./display-info.ts";
import {
  KEYBINDING_SNIPPET_LIMITS,
  type RegistrationFieldInfo,
} from "./keybinding-snippet-info.ts";
import { MANIFEST_LIMITS } from "./manifest-info.ts";
import { STATUSBAR_LIMITS } from "./statusbar-info.ts";
import { WORKBENCH_COMMANDS } from "./workbench-commands.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 コマンド制限まわりの上限値。Main 側も同じ値を参照する。 */
export const COMMAND_LIMITS = {
  declaredCommands: MANIFEST_LIMITS.commands,
  statusBarCommandChars: STATUSBAR_LIMITS.commandChars,
  workbenchCommands: WORKBENCH_COMMANDS.length,
  workbenchCommandIdChars: WORKBENCH_LIMITS.commandIdChars,
  invokeTimeoutMs: ACTIVATION_LIMITS.invokeTimeoutMs,
  keybindingArgs: KEYBINDING_SNIPPET_LIMITS.keybindingArgs,
  keybindingArgChars: KEYBINDING_SNIPPET_LIMITS.keybindingArgChars,
  treeCommandArgs: DISPLAY_LIMITS.treeCommandArgs,
  treeCommandArgChars: DISPLAY_LIMITS.treeCommandArgChars,
  notificationActions: DISPLAY_LIMITS.notificationActions,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 コマンド制限まわりの分類。 */
export type CommandCategoryId =
  | "declaration"
  | "registration"
  | "execution"
  | "arguments"
  | "lifecycle"
  | "access";

/** 💡 コマンド制限まわりの分類の一覧と説明。 */
export const COMMAND_CATEGORY_VALUES: readonly {
  id: CommandCategoryId;
  description: string;
}[] = [
  { id: "declaration", description: "マニフェストでのコマンド宣言の扱い" },
  { id: "registration", description: "ハンドラーの登録と破棄の扱い" },
  { id: "execution", description: "コマンドの実行と本体コマンドの扱い" },
  { id: "arguments", description: "実行契機から渡る引数の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "権限の分離と所有・利用可否の扱い" },
];

/** 💡 コマンド制限まわりの上限1件。単位は count / chars / ms。 */
export interface CommandLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 コマンド制限まわりの規則1件の公開情報。 */
export interface CommandRuleInfo {
  id: string;
  title: string;
  description: string;
  category: CommandCategoryId;
  pattern: string | null;
  examples: string[];
  limits: CommandLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 コマンド制限まわりの規則が持つ項目。 */
export const COMMAND_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（declaration / registration / execution / arguments / lifecycle / access）",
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
  unit: CommandLimitInfo["unit"],
  description: string,
): CommandLimitInfo {
  return { name, value, unit, description };
}

/** 💡 コマンド制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const COMMAND_RULES: readonly CommandRuleInfo[] = [
  {
    id: "declaration.manifest",
    title: "マニフェストでの宣言",
    description:
      "提供するコマンドはマニフェストの contributes.commands へ { command, title } の形で宣言する。上限件数を超えた分は読み取らず、command と title が文字列でない項目は無視する",
    category: "declaration",
    pattern: "contributes.commands",
    examples: ["extension.hello"],
    limits: [
      limit(
        "declaredCommands",
        COMMAND_LIMITS.declaredCommands,
        "count",
        "宣言できるコマンド（拡張ごと）",
      ),
    ],
    fields: [
      {
        name: "declaredCommandCount",
        required: true,
        description: "この拡張が宣言したコマンドの件数",
      },
    ],
  },
  {
    id: "declaration.declaredOnly",
    title: "宣言済みコマンドだけ登録できる",
    description:
      "registerCommand で登録できるのはマニフェストに宣言したコマンドだけで、宣言していないコマンドの登録はホスト側と Main 側の両方で拒否する",
    category: "declaration",
    pattern: "commands.registerCommand(command, handler)",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "declaration.statusBarCommand",
    title: "ステータスバー項目のコマンド指定",
    description:
      "ステータスバー項目へ結び付けるコマンドは宣言済みコマンドだけを指定でき、長さの上限を超える指定は Main 側で拒否する。空・未指定は結び付けなしになる",
    category: "declaration",
    pattern: "command",
    examples: [],
    limits: [
      limit(
        "statusBarCommandChars",
        COMMAND_LIMITS.statusBarCommandChars,
        "chars",
        "ステータスバー項目のコマンドIDの長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "registration.handler",
    title: "ハンドラーの登録",
    description:
      "registerCommand のハンドラーは関数で指定する。関数でない指定は拒否し、登録できたコマンドだけが実行対象になる",
    category: "registration",
    pattern: "commands.registerCommand(command, handler)",
    examples: [],
    limits: [],
    fields: [
      {
        name: "registeredCommandCount",
        required: true,
        description: "この拡張が登録済みのコマンドの件数",
      },
    ],
  },
  {
    id: "registration.duplicate",
    title: "二重登録の拒否と破棄",
    description:
      "同じコマンドの二重登録は拒否する。登録時に返る dispose で登録を取り消せ、取り消したコマンドは実行できなくなる",
    category: "registration",
    pattern: "dispose()",
    examples: [],
    limits: [],
    fields: [
      {
        name: "unregisteredCommandCount",
        required: true,
        description: "宣言済みだが未登録のコマンドの件数",
      },
    ],
  },
  {
    id: "registration.revalidation",
    title: "Main 側での再検証",
    description:
      "登録の通知は Main 側でも commands 権限の宣言とマニフェスト宣言の有無を再検証し、宣言されていないコマンドの登録は拒否する",
    category: "registration",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "execution.invoke",
    title: "登録済みコマンドの実行",
    description:
      "コマンドは有効化が完了して実行可能で、かつ登録済みの場合だけ実行できる。未起動・未登録のコマンドの実行は拒否する",
    category: "execution",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
    ],
  },
  {
    id: "execution.timeout",
    title: "実行のタイムアウト",
    description:
      "コマンドの実行結果は上限時間だけ待ち、超えた場合はタイムアウトとして拒否する。待ち受けは取り除かれ、遅れて返った結果は捨てる",
    category: "execution",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "invokeTimeoutMs",
        COMMAND_LIMITS.invokeTimeoutMs,
        "ms",
        "コマンド実行結果の待ち時間",
      ),
    ],
    fields: [],
  },
  {
    id: "execution.workbench",
    title: "本体コマンドの許可リスト",
    description:
      "commands.executeCommand で実行できる本体コマンドは表示の切り替えだけに絞った許可リストのものだけで、保存や設定変更などは含まない。IDの長さの上限を超える指定や許可リストに無い指定は拒否する",
    category: "execution",
    pattern: "commands.executeCommand(commandId)",
    examples: ["quick-open"],
    limits: [
      limit(
        "workbenchCommands",
        COMMAND_LIMITS.workbenchCommands,
        "count",
        "実行できる本体コマンドの件数",
      ),
      limit(
        "workbenchCommandIdChars",
        COMMAND_LIMITS.workbenchCommandIdChars,
        "chars",
        "本体コマンドIDの長さ",
      ),
    ],
    fields: [
      {
        name: "workbenchCommandCount",
        required: true,
        description: "実行できる本体コマンドの件数",
      },
    ],
  },
  {
    id: "execution.triggers",
    title: "実行契機での再検証",
    description:
      "ステータスバー項目・ツリービュー項目・通知ボタン・キーバインドのクリックや押下では、実行直前に宣言済みコマンドかどうかを Main 側で再検証してから実行する",
    category: "execution",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "arguments.keybinding",
    title: "キーバインドの引数",
    description:
      "キーバインドへ付けられる引数は上限個数・各上限文字以内の文字列だけを受け付け、押下時にそのままハンドラーへ渡す。引数の値は参照APIへ返さない",
    category: "arguments",
    pattern: "args",
    examples: [],
    limits: [
      limit(
        "keybindingArgs",
        COMMAND_LIMITS.keybindingArgs,
        "count",
        "キーバインド1件の引数",
      ),
      limit(
        "keybindingArgChars",
        COMMAND_LIMITS.keybindingArgChars,
        "chars",
        "キーバインド引数1件の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "arguments.treeItem",
    title: "ツリービュー項目の引数",
    description:
      "ツリービュー項目の commandArgs は上限個数・各上限文字以内の文字列だけを受け付け、Main 側だけに保持してクリック時にハンドラーへ渡す。引数の値は参照APIへ返さない",
    category: "arguments",
    pattern: "commandArgs",
    examples: [],
    limits: [
      limit(
        "treeCommandArgs",
        COMMAND_LIMITS.treeCommandArgs,
        "count",
        "ツリービュー項目1件の引数",
      ),
      limit(
        "treeCommandArgChars",
        COMMAND_LIMITS.treeCommandArgChars,
        "chars",
        "ツリービュー項目の引数1件の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "arguments.notification",
    title: "通知ボタンのコマンド",
    description:
      "通知へ付けられるボタンは上限個までで、各ボタンは title と宣言済みコマンドの組だけを受け付ける。ボタンから引数は渡さず、選ばれたボタンが戻り値で返る",
    category: "arguments",
    pattern: "{ title, command }",
    examples: [],
    limits: [
      limit(
        "notificationActions",
        COMMAND_LIMITS.notificationActions,
        "count",
        "通知1件のボタン",
      ),
    ],
    fields: [],
  },
  {
    id: "lifecycle.cleanup",
    title: "無効化・終了時の片付け",
    description:
      "拡張を無効化するかホストが終了すると登録済みコマンドはすべて消え、再度有効化したときに activate で登録し直す必要がある",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "scope",
        required: true,
        description: "この拡張のスコープ（user / workspace）",
      },
    ],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "コマンドの登録には commands、本体コマンドの一覧取得と実行には workbench.commands の宣言が必要で、この情報の参照は workbench.commandInfo とは分離した権限ゲートにする。宣言・登録・実行の検証はすべて Main 側でも行う",
    category: "access",
    pattern: "commands / workbench.commands",
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        COMMAND_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        COMMAND_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [
      {
        name: "canRegisterCommands",
        required: true,
        description: "この拡張が commands を宣言しているか",
      },
      {
        name: "canExecuteWorkbenchCommands",
        required: true,
        description: "この拡張が workbench.commands を宣言しているか",
      },
      {
        name: "capabilityCount",
        required: true,
        description: "この拡張が宣言した権限の件数",
      },
    ],
  },
  {
    id: "access.isolation",
    title: "所有の分離と利用可否",
    description:
      "コマンドの登録と実行は拡張ごとに分離し、他の拡張のコマンドを登録・実行する経路は無い。この情報では件数と利用可否だけを返し、コマンドID・表示名・引数の値・他の拡張の状態は返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "hasWorkspace",
        required: true,
        description: "この拡張にワークスペースが割り当てられているか",
      },
    ],
  },
];

/** 💡 IDからコマンド制限まわりの規則を取り出す。未知のIDは null。 */
export function commandRuleForId(id: string): CommandRuleInfo | null {
  return COMMAND_RULES.find((rule) => rule.id === id) ?? null;
}
