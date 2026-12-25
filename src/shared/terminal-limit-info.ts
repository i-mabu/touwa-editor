// 💻 ターミナル制限まわりの規則と上限の正本。
// 💡 上限はターミナルまわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、出力・入力・
// 💡 他の拡張の状態は返さない。
// 💡 ターミナルの情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  TERMINAL_CATEGORY_VALUES,
  TERMINAL_LIMITS,
  TERMINAL_RULES,
} from "./terminal-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ターミナル制限まわりの上限値。Main 側も同じ値を参照する。 */
export const TERMINAL_LIMIT_LIMITS = {
  ruleCount: TERMINAL_RULES.length,
  categoryCount: TERMINAL_CATEGORY_VALUES.length,
  creationRuleCount: TERMINAL_RULES.filter(
    (rule) => rule.category === "creation",
  ).length,
  shellRuleCount: TERMINAL_RULES.filter(
    (rule) => rule.category === "shell",
  ).length,
  inputRuleCount: TERMINAL_RULES.filter(
    (rule) => rule.category === "input",
  ).length,
  outputRuleCount: TERMINAL_RULES.filter(
    (rule) => rule.category === "output",
  ).length,
  lifecycleRuleCount: TERMINAL_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: TERMINAL_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  terminalsPerExtension: TERMINAL_LIMITS.terminalsPerExtension,
  nameChars: TERMINAL_LIMITS.nameChars,
  sendTextChars: TERMINAL_LIMITS.sendTextChars,
  ptyWriteChars: TERMINAL_LIMITS.ptyWriteChars,
  pipeWriteCharsTotal: TERMINAL_LIMITS.pipeWriteCharsTotal,
  defaultCols: TERMINAL_LIMITS.defaultCols,
  defaultRows: TERMINAL_LIMITS.defaultRows,
  maxDimension: TERMINAL_LIMITS.maxDimension,
  killGraceMs: TERMINAL_LIMITS.killGraceMs,
  terminalsReturned: TERMINAL_LIMITS.terminalsReturned,
  terminalIdChars: TERMINAL_LIMITS.terminalIdChars,
  terminalShellChars: TERMINAL_LIMITS.terminalShellChars,
  logEntries: TERMINAL_LIMITS.logEntries,
  logChars: TERMINAL_LIMITS.logChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 ターミナル制限まわりの分類。 */
export type TerminalLimitCategoryId =
  | "creation" | "shell" | "input"
  | "output" | "lifecycle" | "access";

/** 💡 ターミナル制限まわりの分類の一覧と説明。 */
export const TERMINAL_LIMIT_CATEGORY_VALUES: readonly {
  id: TerminalLimitCategoryId; description: string;
}[] = [
  { id: "creation", description: "ターミナルの作成件数・名前・作業場所の上限の扱い" },
  { id: "shell", description: "シェルの選択・実行形・指定できない項目の上限の扱い" },
  { id: "input", description: "送信文字列と書き込み量の上限の扱い" },
  { id: "output", description: "出力の記録と状態参照の上限の扱い" },
  { id: "lifecycle", description: "終了・破棄・大きさの上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 ターミナル制限まわりの上限1件。単位は count / chars / ms。 */
export interface TerminalLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ターミナル制限まわりの規則1件の公開情報。 */
export interface TerminalLimitRuleInfo {
  id: string; title: string; description: string;
  category: TerminalLimitCategoryId; pattern: string | null;
  examples: string[]; limits: TerminalLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ターミナル制限まわりの規則が持つ項目。 */
export const TERMINAL_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（creation / shell / input / output / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function tlLimit(name: string, value: number,
  unit: TerminalLimitLimitInfo["unit"],
  description: string): TerminalLimitLimitInfo {
  return { name, value, unit, description };
}
const L = TERMINAL_LIMIT_LIMITS;

/** 💡 ターミナル制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const TERMINAL_LIMIT_RULES:
  readonly TerminalLimitRuleInfo[] = [
  { id: "creation.count", title: "ターミナルの作成件数上限",
    description: "拡張が同時に保持できるターミナルは拡張ごとに上限個数までで、上限を超える作成は拒否する。終了・破棄・無効化・ホスト終了で保持は消える",
    category: "creation", pattern: "createTerminal({ name })",
    examples: [],
    limits: [tlLimit("terminalsPerExtension", L.terminalsPerExtension, "count", "拡張ごとのターミナル"),
      tlLimit("creationRuleCount", L.creationRuleCount, "count", "作成まわりの規則の件数")],
    fields: [
      { name: "terminalCount", required: true, description: "この拡張が保持しているターミナル件数" },
      { name: "terminalsPerExtension", required: true, description: "この拡張のターミナル作成件数上限" }] },
  { id: "creation.name", title: "ターミナル名の上限",
    description: "名前は前後の空白を取り除き、上限文字で切り詰める。空の場合は拡張IDを名前として使う",
    category: "creation", pattern: "name",
    examples: [],
    limits: [tlLimit("nameChars", L.nameChars, "chars", "ターミナル名の長さ")],
    fields: [{ name: "name", required: false, description: "ターミナルの表示名" }] },
  { id: "creation.workspace", title: "ワークスペースと作業場所",
    description: "作成には開いているワークスペースが必要で、作業フォルダーはワークスペース境界内で検証する。所有ウィンドウのサービスが注入されていない場合は作成できない（fail-closed）。ワークスペースの場所そのものは返さない",
    category: "creation", pattern: null, examples: [], limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "shell.selection", title: "アプリが選ぶシェル",
    description: "シェルは本体と同じ候補から Main がプラットフォームごとに選ぶ。Windows は powershell・cmd の順、それ以外は環境の SHELL の実行ファイル名・sh の順で、拡張はコマンド名を指定できない",
    category: "shell", pattern: "shell",
    examples: ["powershell", "cmd", "sh"],
    limits: [tlLimit("terminalShellChars", L.terminalShellChars, "chars", "状態参照で返すシェル名の長さ"),
      tlLimit("shellRuleCount", L.shellRuleCount, "count", "シェルまわりの規則の件数")],
    fields: [{ name: "shell", required: true, description: "アプリが選んだシェル名" }] },
  { id: "shell.mode", title: "pty と pipe の実行形",
    description: "擬似ターミナル（node-pty）を優先し、読み込めない場合や候補が起動できない場合は通常のパイプへ切り替える。方式は mode（pty / pipe）で返し、パイプ方式では shell を使わず、実行ファイル名はパスを含まない名前だけ、引数は配列で渡す",
    category: "shell", pattern: "mode",
    examples: ["pty", "pipe"],
    limits: [],
    fields: [
      { name: "mode", required: true, description: "実行形（pty / pipe）" },
      { name: "ptyCount", required: true, description: "この拡張の pty 方式のターミナル件数" },
      { name: "pipeCount", required: true, description: "この拡張の pipe 方式のターミナル件数" }] },
  { id: "shell.forbidden", title: "指定できない項目",
    description: "拡張はコマンド・引数・作業フォルダー・環境変数・シェルを指定できない。指定できるのは名前だけである",
    category: "shell", pattern: "command / args / cwd / env / shell",
    examples: [], limits: [], fields: [] },
  { id: "input.sendText", title: "送信文字列の上限",
    description: "sendText で1回に送れる文字列は上限文字までで、超える場合は拒否する。送信した文字列そのものはこの情報では返さない",
    category: "input", pattern: "sendText(text, addNewLine)",
    examples: [],
    limits: [tlLimit("sendTextChars", L.sendTextChars, "chars", "1回に送れる文字列の長さ"),
      tlLimit("inputRuleCount", L.inputRuleCount, "count", "入力まわりの規則の件数")],
    fields: [{ name: "text", required: true, description: "ターミナルへ送る文字列" }] },
  { id: "input.newline", title: "改行の付与",
    description: "addNewLine を省略するか true の場合は末尾へ改行を付ける。改行は pty 方式では復帰、pipe 方式では改行文字を使う",
    category: "input", pattern: "addNewLine",
    examples: [], limits: [],
    fields: [
      { name: "addNewLine", required: false, description: "末尾へ改行を付けるか" }] },
  { id: "input.writeCaps", title: "書き込み量の上限",
    description: "pty 方式では1回の書き込みを上限文字で切り詰め、pipe 方式ではセッション全体の書き込み合計が上限文字に達したらそれ以上は書き込まない",
    category: "input", pattern: null, examples: [],
    limits: [tlLimit("ptyWriteChars", L.ptyWriteChars, "chars", "pty 方式の1回の書き込み"),
      tlLimit("pipeWriteCharsTotal", L.pipeWriteCharsTotal, "chars", "pipe 方式のセッション全体の書き込み合計")],
    fields: [] },
  { id: "output.log", title: "出力の記録上限",
    description: "拡張が作成したターミナルの出力は拡張のログへ記録し、1件は上限文字で切り詰め、保持は上限件数までで古いものから捨てる。この情報では出力本文は返さない",
    category: "output", pattern: null, examples: [],
    limits: [tlLimit("logEntries", L.logEntries, "count", "拡張ログの保持件数"),
      tlLimit("logChars", L.logChars, "chars", "拡張ログ1件の長さ"),
      tlLimit("outputRuleCount", L.outputRuleCount, "count", "出力まわりの規則の件数")],
    fields: [] },
  { id: "output.stateList", title: "状態参照の上限",
    description: "ワークベンチのターミナル状態参照で返すのは上限件数までで、ID・名前・シェル名はそれぞれ上限文字で切る。出力と入力は返さず、利用者のターミナルへ送信・終了もできない",
    category: "output", pattern: "getTerminals()",
    examples: [],
    limits: [tlLimit("terminalsReturned", L.terminalsReturned, "count", "状態参照で返すターミナル"),
      tlLimit("terminalIdChars", L.terminalIdChars, "chars", "ターミナルIDの長さ"),
      tlLimit("nameChars", L.nameChars, "chars", "ターミナル名の長さ"),
      tlLimit("terminalShellChars", L.terminalShellChars, "chars", "シェル名の長さ")],
    fields: [] },
  { id: "lifecycle.dispose", title: "破棄できる範囲",
    description: "dispose できるのは自分が作成したターミナルだけで、他の拡張や利用者のターミナルは破棄できない。無効化・ホスト終了・所有ウィンドウの終了では自分が作成したターミナルをすべて止める。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "lifecycle", pattern: "dispose()",
    examples: [],
    limits: [tlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      tlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      tlLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・破棄まわりの規則の件数")],
    fields: [
      { name: "terminalCount", required: true, description: "この拡張が保持しているターミナル件数" }] },
  { id: "lifecycle.exit", title: "終了の扱いと猶予",
    description: "プロセスが終了したら保持から外し、作成件数の枠は空く。pipe 方式の停止は SIGTERM のあと上限時間の猶予を置いて SIGKILL し、pty 方式は擬似ターミナルの終了処理に任せる",
    category: "lifecycle", pattern: null, examples: [],
    limits: [tlLimit("killGraceMs", L.killGraceMs, "ms", "pipe 方式で SIGTERM から SIGKILL までの猶予")],
    fields: [] },
  { id: "lifecycle.size", title: "ターミナルの大きさ",
    description: "pty 方式の初期の大きさは既定の列数・行数で、変更できる範囲は1以上・上限以下である。拡張APIからは大きさを変更できない",
    category: "lifecycle", pattern: "cols / rows",
    examples: [],
    limits: [tlLimit("defaultCols", L.defaultCols, "count", "既定の列数"),
      tlLimit("defaultRows", L.defaultRows, "count", "既定の行数"),
      tlLimit("maxDimension", L.maxDimension, "count", "列数・行数の上限")],
    fields: [] },
  { id: "access.ownership", title: "所有の分離",
    description: "送信・破棄の対象は自分が作成したターミナルのIDだけで、未知のIDや他の拡張のIDは拒否する。他の拡張のターミナル件数や状態はこの情報では返さない",
    category: "access", pattern: "id",
    examples: [],
    limits: [tlLimit("terminalIdChars", L.terminalIdChars, "chars", "ターミナルIDの長さ")],
    fields: [{ name: "id", required: true, description: "自分が作成したターミナルのID" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "作成・送信・破棄には terminal.create、状態参照には workbench.terminals の宣言が必要で、この参照は workbench.terminalLimitInfo とは分離した権限ゲートにし、ターミナルの情報の参照（workbench.terminalInfo）やデバッグ実行制限の情報の参照（workbench.debugExecutionLimitInfo）とも分離する。出力・入力・作業フォルダー・絶対パス・ワークスペースの場所・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、境界・上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "terminal.create / workbench.terminals", examples: [],
    limits: [tlLimit("ruleCount", L.ruleCount, "count", "ターミナルまわりの規則の件数"),
      tlLimit("categoryCount", L.categoryCount, "count", "ターミナルまわりの分類の件数"),
      tlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      tlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      tlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      tlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      tlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      tlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseTerminalInfo", required: true, description: "この拡張が workbench.terminalInfo を宣言しているか" },
      { name: "canUseTerminalLimitInfo", required: true, description: "この拡張が workbench.terminalLimitInfo を宣言しているか" },
      { name: "canCreateTerminal", required: true, description: "この拡張が terminal.create を宣言しているか" },
      { name: "canReadTerminals", required: true, description: "この拡張が workbench.terminals を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからターミナル制限まわりの規則を取り出す。未知のIDは null。 */
export function terminalLimitRuleForId(
  id: string,
): TerminalLimitRuleInfo | null {
  return TERMINAL_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
