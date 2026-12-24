// 💻 拡張のターミナル制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側のターミナルも同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで制限は変更できず、出力・入力・他の拡張の状態は返さない。

import { ACTIVATION_LIMITS } from "./activation-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ターミナル制限まわりの上限値。Main 側も同じ値を参照する。 */
export const TERMINAL_LIMITS = {
  terminalsPerExtension: 4,
  nameChars: WORKBENCH_LIMITS.terminalNameChars,
  sendTextChars: 10_000,
  ptyWriteChars: 1_000_000,
  pipeWriteCharsTotal: 8_000_000,
  defaultCols: 80,
  defaultRows: 24,
  maxDimension: 1000,
  killGraceMs: 1500,
  terminalsReturned: WORKBENCH_LIMITS.terminalsReturned,
  terminalIdChars: WORKBENCH_LIMITS.terminalIdChars,
  terminalShellChars: WORKBENCH_LIMITS.terminalShellChars,
  logEntries: ACTIVATION_LIMITS.maxLogs,
  logChars: ACTIVATION_LIMITS.maxLogChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 ターミナル制限まわりの分類。 */
export type TerminalCategoryId =
  | "creation"
  | "shell"
  | "input"
  | "output"
  | "lifecycle"
  | "access";

/** 💡 ターミナル制限まわりの分類の一覧と説明。 */
export const TERMINAL_CATEGORY_VALUES: readonly {
  id: TerminalCategoryId;
  description: string;
}[] = [
  { id: "creation", description: "ターミナルの作成件数・名前・作業場所の扱い" },
  { id: "shell", description: "シェルの選択・実行形・指定できない項目の扱い" },
  { id: "input", description: "送信文字列と書き込み量の上限の扱い" },
  { id: "output", description: "出力の記録と状態参照の扱い" },
  { id: "lifecycle", description: "終了・破棄・大きさの扱い" },
  { id: "access", description: "権限の分離と所有の扱い" },
];

/** 💡 ターミナル制限まわりの上限1件。単位は count / chars / ms。 */
export interface TerminalLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ターミナル制限まわりの規則1件の公開情報。 */
export interface TerminalRuleInfo {
  id: string;
  title: string;
  description: string;
  category: TerminalCategoryId;
  pattern: string | null;
  examples: string[];
  limits: TerminalLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ターミナル制限まわりの規則が持つ項目。 */
export const TERMINAL_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（creation / shell / input / output / lifecycle / access）",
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
  unit: TerminalLimitInfo["unit"],
  description: string,
): TerminalLimitInfo {
  return { name, value, unit, description };
}

/** 💡 ターミナル制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const TERMINAL_RULES: readonly TerminalRuleInfo[] = [
  {
    id: "creation.count",
    title: "ターミナルの作成件数上限",
    description:
      "拡張が同時に保持できるターミナルは拡張ごとに上限個数までで、上限を超える作成は拒否する。終了・破棄・無効化・ホスト終了で保持は消える",
    category: "creation",
    pattern: "createTerminal({ name })",
    examples: [],
    limits: [
      limit(
        "terminalsPerExtension",
        TERMINAL_LIMITS.terminalsPerExtension,
        "count",
        "拡張ごとのターミナル",
      ),
    ],
    fields: [
      { name: "terminalCount", required: true, description: "この拡張が保持しているターミナル件数" },
    ],
  },
  {
    id: "creation.name",
    title: "ターミナル名の上限",
    description:
      "名前は前後の空白を取り除き、上限文字で切り詰める。空の場合は拡張IDを名前として使う",
    category: "creation",
    pattern: "name",
    examples: [],
    limits: [
      limit("nameChars", TERMINAL_LIMITS.nameChars, "chars", "ターミナル名の長さ"),
    ],
    fields: [{ name: "name", required: false, description: "ターミナルの表示名" }],
  },
  {
    id: "creation.workspace",
    title: "ワークスペースと作業場所",
    description:
      "作成には開いているワークスペースが必要で、作業フォルダーはワークスペース境界内で検証する。所有ウィンドウのサービスが注入されていない場合は作成できない（fail-closed）",
    category: "creation",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" },
    ],
  },
  {
    id: "shell.selection",
    title: "アプリが選ぶシェル",
    description:
      "シェルは本体と同じ候補から Main がプラットフォームごとに選ぶ。Windows は powershell・cmd の順、それ以外は環境の SHELL の実行ファイル名・sh の順で、拡張はコマンド名を指定できない",
    category: "shell",
    pattern: "shell",
    examples: ["powershell", "cmd", "sh"],
    limits: [
      limit(
        "terminalShellChars",
        TERMINAL_LIMITS.terminalShellChars,
        "chars",
        "状態参照で返すシェル名の長さ",
      ),
    ],
    fields: [{ name: "shell", required: true, description: "アプリが選んだシェル名" }],
  },
  {
    id: "shell.mode",
    title: "pty と pipe の実行形",
    description:
      "擬似ターミナル（node-pty）を優先し、読み込めない場合や候補が起動できない場合は通常のパイプへ切り替える。方式は mode（pty / pipe）で返し、パイプ方式では shell を使わず、実行ファイル名はパスを含まない名前だけ、引数は配列で渡す",
    category: "shell",
    pattern: "mode",
    examples: ["pty", "pipe"],
    limits: [],
    fields: [
      { name: "mode", required: true, description: "実行形（pty / pipe）" },
      { name: "ptyCount", required: true, description: "この拡張の pty 方式のターミナル件数" },
      { name: "pipeCount", required: true, description: "この拡張の pipe 方式のターミナル件数" },
    ],
  },
  {
    id: "shell.forbidden",
    title: "指定できない項目",
    description:
      "拡張はコマンド・引数・作業フォルダー・環境変数・シェルを指定できない。指定できるのは名前だけである",
    category: "shell",
    pattern: "command / args / cwd / env / shell",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "input.sendText",
    title: "送信文字列の上限",
    description:
      "sendText で1回に送れる文字列は上限文字までで、超える場合は拒否する",
    category: "input",
    pattern: "sendText(text, addNewLine)",
    examples: [],
    limits: [
      limit(
        "sendTextChars",
        TERMINAL_LIMITS.sendTextChars,
        "chars",
        "1回に送れる文字列の長さ",
      ),
    ],
    fields: [{ name: "text", required: true, description: "ターミナルへ送る文字列" }],
  },
  {
    id: "input.newline",
    title: "改行の付与",
    description:
      "addNewLine を省略するか true の場合は末尾へ改行を付ける。改行は pty 方式では復帰、pipe 方式では改行文字を使う",
    category: "input",
    pattern: "addNewLine",
    examples: [],
    limits: [],
    fields: [
      { name: "addNewLine", required: false, description: "末尾へ改行を付けるか" },
    ],
  },
  {
    id: "input.writeCaps",
    title: "書き込み量の上限",
    description:
      "pty 方式では1回の書き込みを上限文字で切り詰め、pipe 方式ではセッション全体の書き込み合計が上限文字に達したらそれ以上は書き込まない",
    category: "input",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "ptyWriteChars",
        TERMINAL_LIMITS.ptyWriteChars,
        "chars",
        "pty 方式の1回の書き込み",
      ),
      limit(
        "pipeWriteCharsTotal",
        TERMINAL_LIMITS.pipeWriteCharsTotal,
        "chars",
        "pipe 方式のセッション全体の書き込み合計",
      ),
    ],
    fields: [],
  },
  {
    id: "output.log",
    title: "出力の記録上限",
    description:
      "拡張が作成したターミナルの出力は拡張のログへ記録し、1件は上限文字で切り詰め、保持は上限件数までで古いものから捨てる。この情報では出力本文は返さない",
    category: "output",
    pattern: null,
    examples: [],
    limits: [
      limit("logEntries", TERMINAL_LIMITS.logEntries, "count", "拡張ログの保持件数"),
      limit("logChars", TERMINAL_LIMITS.logChars, "chars", "拡張ログ1件の長さ"),
    ],
    fields: [],
  },
  {
    id: "output.stateList",
    title: "状態参照の上限",
    description:
      "ワークベンチのターミナル状態参照で返すのは上限件数までで、ID・名前・シェル名はそれぞれ上限文字で切る。出力と入力は返さず、利用者のターミナルへ送信・終了もできない",
    category: "output",
    pattern: "getTerminals()",
    examples: [],
    limits: [
      limit(
        "terminalsReturned",
        TERMINAL_LIMITS.terminalsReturned,
        "count",
        "状態参照で返すターミナル",
      ),
      limit(
        "terminalIdChars",
        TERMINAL_LIMITS.terminalIdChars,
        "chars",
        "ターミナルIDの長さ",
      ),
      limit("nameChars", TERMINAL_LIMITS.nameChars, "chars", "ターミナル名の長さ"),
      limit(
        "terminalShellChars",
        TERMINAL_LIMITS.terminalShellChars,
        "chars",
        "シェル名の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "lifecycle.dispose",
    title: "破棄できる範囲",
    description:
      "dispose できるのは自分が作成したターミナルだけで、他の拡張や利用者のターミナルは破棄できない。無効化・ホスト終了・所有ウィンドウの終了では自分が作成したターミナルをすべて止める",
    category: "lifecycle",
    pattern: "dispose()",
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        TERMINAL_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        TERMINAL_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [
      { name: "terminalCount", required: true, description: "この拡張が保持しているターミナル件数" },
    ],
  },
  {
    id: "lifecycle.exit",
    title: "終了の扱いと猶予",
    description:
      "プロセスが終了したら保持から外し、作成件数の枠は空く。pipe 方式の停止は SIGTERM のあと上限時間の猶予を置いて SIGKILL し、pty 方式は擬似ターミナルの終了処理に任せる",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "killGraceMs",
        TERMINAL_LIMITS.killGraceMs,
        "ms",
        "pipe 方式で SIGTERM から SIGKILL までの猶予",
      ),
    ],
    fields: [],
  },
  {
    id: "lifecycle.size",
    title: "ターミナルの大きさ",
    description:
      "pty 方式の初期の大きさは既定の列数・行数で、変更できる範囲は1以上・上限以下である。拡張APIからは大きさを変更できない",
    category: "lifecycle",
    pattern: "cols / rows",
    examples: [],
    limits: [
      limit("defaultCols", TERMINAL_LIMITS.defaultCols, "count", "既定の列数"),
      limit("defaultRows", TERMINAL_LIMITS.defaultRows, "count", "既定の行数"),
      limit(
        "maxDimension",
        TERMINAL_LIMITS.maxDimension,
        "count",
        "列数・行数の上限",
      ),
    ],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "作成・送信・破棄には terminal.create、状態参照には workbench.terminals の宣言が必要で、この情報の参照は workbench.terminalInfo とは分離した権限ゲートにする。境界・上限・所有の検証はすべて Main 側で行う",
    category: "access",
    pattern: "terminal.create / workbench.terminals",
    examples: [],
    limits: [],
    fields: [
      { name: "canCreateTerminal", required: true, description: "この拡張が terminal.create を宣言しているか" },
      { name: "canReadTerminals", required: true, description: "この拡張が workbench.terminals を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
  {
    id: "access.ownership",
    title: "所有の分離",
    description:
      "送信・破棄の対象は自分が作成したターミナルのIDだけで、未知のIDや他の拡張のIDは拒否する。他の拡張のターミナル件数や状態はこの情報では返さない",
    category: "access",
    pattern: "id",
    examples: [],
    limits: [
      limit(
        "terminalIdChars",
        TERMINAL_LIMITS.terminalIdChars,
        "chars",
        "ターミナルIDの長さ",
      ),
    ],
    fields: [{ name: "id", required: true, description: "自分が作成したターミナルのID" }],
  },
];

/** 💡 IDからターミナル制限まわりの規則を取り出す。未知のIDは null。 */
export function terminalRuleForId(id: string): TerminalRuleInfo | null {
  return TERMINAL_RULES.find((rule) => rule.id === id) ?? null;
}
