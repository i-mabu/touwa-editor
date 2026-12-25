// 📤 出力制限まわりの規則と上限の正本。
// 💡 上限は出力まわりの規則と上限、権限カタログと操作頻度の
// 💡 正本と同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、出力本文・
// 💡 チャンネル名・他の拡張の状態は返さない。
// 💡 出力の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  OUTPUT_CATEGORY_VALUES,
  OUTPUT_LIMITS,
  OUTPUT_RULES,
} from "./output-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 出力制限まわりの上限値。Main 側も同じ値を参照する。 */
export const OUTPUT_LIMIT_LIMITS = {
  ruleCount: OUTPUT_RULES.length,
  categoryCount: OUTPUT_CATEGORY_VALUES.length,
  creationRuleCount: OUTPUT_RULES.filter(
    (rule) => rule.category === "creation",
  ).length,
  writingRuleCount: OUTPUT_RULES.filter(
    (rule) => rule.category === "writing",
  ).length,
  retentionRuleCount: OUTPUT_RULES.filter(
    (rule) => rule.category === "retention",
  ).length,
  displayRuleCount: OUTPUT_RULES.filter(
    (rule) => rule.category === "display",
  ).length,
  lifecycleRuleCount: OUTPUT_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: OUTPUT_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  channelsPerExtension: OUTPUT_LIMITS.channelsPerExtension,
  nameChars: OUTPUT_LIMITS.nameChars,
  appendChars: OUTPUT_LIMITS.appendChars,
  retainedChars: OUTPUT_LIMITS.retainedChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 出力制限まわりの分類。 */
export type OutputLimitCategoryId =
  | "creation" | "writing" | "retention"
  | "display" | "lifecycle" | "access";

/** 💡 出力制限まわりの分類の一覧と説明。 */
export const OUTPUT_LIMIT_CATEGORY_VALUES: readonly {
  id: OutputLimitCategoryId; description: string;
}[] = [
  { id: "creation", description: "出力チャンネルの作成件数・名前・分離の上限の扱い" },
  { id: "writing", description: "書き込み量・改行・制御文字の上限の扱い" },
  { id: "retention", description: "保持量・切り詰め・消去の上限の扱い" },
  { id: "display", description: "表示・非表示と所有ウィンドウへの配信の上限の扱い" },
  { id: "lifecycle", description: "破棄と無効化・終了時の片付けの上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 出力制限まわりの上限1件。単位は count / chars / ms。 */
export interface OutputLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 出力制限まわりの規則1件の公開情報。 */
export interface OutputLimitRuleInfo {
  id: string; title: string; description: string;
  category: OutputLimitCategoryId; pattern: string | null;
  examples: string[]; limits: OutputLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 出力制限まわりの規則が持つ項目。 */
export const OUTPUT_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（creation / writing / retention / display / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function olLimit(name: string, value: number,
  unit: OutputLimitLimitInfo["unit"],
  description: string): OutputLimitLimitInfo {
  return { name, value, unit, description };
}
const L = OUTPUT_LIMIT_LIMITS;

/** 💡 出力制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const OUTPUT_LIMIT_RULES:
  readonly OutputLimitRuleInfo[] = [
  { id: "creation.count", title: "出力チャンネルの作成件数上限",
    description: "拡張が同時に保持できる出力チャンネルは拡張ごとに上限個数までで、上限を超える作成は拒否する。破棄・無効化・ホスト終了で保持は消える",
    category: "creation", pattern: "createOutputChannel(name)",
    examples: [],
    limits: [olLimit("channelsPerExtension", L.channelsPerExtension, "count", "拡張ごとの出力チャンネル"),
      olLimit("creationRuleCount", L.creationRuleCount, "count", "作成まわりの規則の件数")],
    fields: [
      { name: "channelCount", required: true, description: "この拡張が保持している出力チャンネル件数" },
      { name: "channelsPerExtension", required: true, description: "この拡張の出力チャンネル作成件数上限" }] },
  { id: "creation.name", title: "チャンネル名の上限",
    description: "名前は制御文字を除き前後の空白を取り除いて上限文字で切り詰める。空の場合は拡張IDを名前として使う。この情報では名前は返さない",
    category: "creation", pattern: "name",
    examples: [],
    limits: [olLimit("nameChars", L.nameChars, "chars", "チャンネル名の長さ")],
    fields: [{ name: "name", required: false, description: "チャンネルの表示名" }] },
  { id: "creation.isolation", title: "拡張ごとの分離",
    description: "出力チャンネルは拡張ごとに分離して保持し、他の拡張のチャンネルへ書き込む・消す・表示する経路は無い。ワークスペースは不要である",
    category: "creation", pattern: null, examples: [], limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "writing.append", title: "1回の書き込み量の上限",
    description: "append / appendLine で1回に書ける文字列は上限文字までで、超える場合は拒否する。書き込みは末尾への追記だけである。書き込んだ文字列そのものはこの情報では返さない",
    category: "writing", pattern: "append(text)",
    examples: [],
    limits: [olLimit("appendChars", L.appendChars, "chars", "1回に書ける文字列の長さ"),
      olLimit("writingRuleCount", L.writingRuleCount, "count", "書き込みまわりの規則の件数")],
    fields: [{ name: "text", required: true, description: "チャンネルへ書く文字列" }] },
  { id: "writing.newline", title: "改行の付与",
    description: "appendLine は書き込んだ文字列の末尾へ改行を1つ付ける。append はそのまま追記する",
    category: "writing", pattern: "appendLine(text)",
    examples: [], limits: [],
    fields: [{ name: "text", required: true, description: "チャンネルへ書く文字列" }] },
  { id: "writing.sanitize", title: "制御文字の除去",
    description: "書き込む文字列の制御文字（改行・タブ以外）は空白へ置き換える。文字列でない値は文字列化してから扱う",
    category: "writing", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "retention.retained", title: "保持量の上限",
    description: "チャンネルごとに保持する本文は上限文字までで、超えた分は古い行から落とす。この情報では本文は返さず、保持文字数の合計だけを返す",
    category: "retention", pattern: null, examples: [],
    limits: [olLimit("retainedChars", L.retainedChars, "chars", "チャンネルごとに保持する本文の長さ"),
      olLimit("retentionRuleCount", L.retentionRuleCount, "count", "保持まわりの規則の件数")],
    fields: [
      { name: "retainedChars", required: true, description: "この拡張の全チャンネルの保持文字数の合計" },
      { name: "retainedCharsPerChannel", required: true, description: "チャンネルごとの保持文字数上限" }] },
  { id: "retention.trim", title: "切り詰めの形",
    description: "保持上限を超えた場合は末尾の上限文字分を残し、途中で切れた先頭の行は次の改行まで落とす。改行が無い場合はそのまま残す",
    category: "retention", pattern: null, examples: [],
    limits: [olLimit("retainedChars", L.retainedChars, "chars", "切り詰め後に残す本文の長さ")],
    fields: [] },
  { id: "retention.clear", title: "消去の扱い",
    description: "clear は自分のチャンネルの本文だけを空にする。チャンネル自体と表示状態は残り、作成件数の枠は空かない",
    category: "retention", pattern: "clear()",
    examples: [], limits: [], fields: [] },
  { id: "display.visibility", title: "表示と非表示",
    description: "作成直後のチャンネルは非表示で、show / hide で表示状態を切り替える。この情報では表示中の件数だけを返す",
    category: "display", pattern: "show() / hide()",
    examples: ["show", "hide"],
    limits: [olLimit("displayRuleCount", L.displayRuleCount, "count", "表示まわりの規則の件数")],
    fields: [
      { name: "visibleCount", required: true, description: "この拡張の表示中のチャンネル件数" }] },
  { id: "display.delivery", title: "所有ウィンドウへの配信",
    description: "作成・書き込み・消去・表示切り替え・破棄のたびに、現在形を所有ウィンドウへだけ知らせる。所有ウィンドウが閉じている場合はそのまま進む",
    category: "display", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "display.noRead", title: "読み戻しの不可",
    description: "拡張が出力本文を読み戻す経路は無く、この情報でも本文・チャンネル名・他の拡張の状態は返さない",
    category: "display", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "lifecycle.dispose", title: "破棄できる範囲",
    description: "dispose できるのは自分が作成したチャンネルだけで、破棄後は同じチャンネルへの操作は拒否する。破棄で作成件数の枠は空く。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "lifecycle", pattern: "dispose()",
    examples: [],
    limits: [olLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      olLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      olLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "破棄・片付けまわりの規則の件数")],
    fields: [
      { name: "channelCount", required: true, description: "この拡張が保持している出力チャンネル件数" }] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "無効化・ホスト終了・所有ウィンドウの終了では、この拡張の出力チャンネルをすべて消して所有ウィンドウへ知らせる。保存はしない",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "作成・書き込み・消去・表示・破棄には output の宣言が必要で、この参照は workbench.outputLimitInfo とは分離した権限ゲートにし、出力の情報の参照（workbench.outputInfo）やターミナル制限の情報の参照（workbench.terminalLimitInfo）とも分離する。本文・チャンネル名・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "output", examples: [],
    limits: [olLimit("ruleCount", L.ruleCount, "count", "出力まわりの規則の件数"),
      olLimit("categoryCount", L.categoryCount, "count", "出力まわりの分類の件数"),
      olLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      olLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      olLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      olLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      olLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      olLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseOutputInfo", required: true, description: "この拡張が workbench.outputInfo を宣言しているか" },
      { name: "canUseOutputLimitInfo", required: true, description: "この拡張が workbench.outputLimitInfo を宣言しているか" },
      { name: "canWriteOutput", required: true, description: "この拡張が output を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.ownership", title: "所有の分離",
    description: "操作の対象は自分が作成したチャンネルのIDだけで、未知のIDや他の拡張のIDは拒否する。他の拡張のチャンネル件数や状態はこの情報では返さない",
    category: "access", pattern: "id",
    examples: [], limits: [],
    fields: [{ name: "id", required: true, description: "自分が作成したチャンネルのID" }] },
];

/** 💡 IDから出力制限まわりの規則を取り出す。未知のIDは null。 */
export function outputLimitRuleForId(
  id: string,
): OutputLimitRuleInfo | null {
  return OUTPUT_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
