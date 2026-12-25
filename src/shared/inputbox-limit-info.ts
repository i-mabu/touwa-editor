// ⌨️ 入力ボックス制限まわりの規則と上限の正本。
// 💡 上限は入力ボックスまわりの規則と上限、権限カタログと
// 💡 操作頻度の正本と同じ値を参照して、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで上限は変更できず、
// 💡 案内文・初期値・入力結果・他の拡張の状態は返さない。
// 💡 入力ボックスの情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import {
  INPUTBOX_CATEGORY_VALUES,
  INPUTBOX_LIMITS,
  INPUTBOX_RULES,
} from "./inputbox-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 入力ボックス制限まわりの上限値。Main 側も同じ値を参照する。 */
export const INPUTBOX_LIMIT_LIMITS = {
  ruleCount: INPUTBOX_RULES.length,
  categoryCount: INPUTBOX_CATEGORY_VALUES.length,
  promptRuleCount: INPUTBOX_RULES.filter(
    (rule) => rule.category === "prompt",
  ).length,
  passwordRuleCount: INPUTBOX_RULES.filter(
    (rule) => rule.category === "password",
  ).length,
  resultRuleCount: INPUTBOX_RULES.filter(
    (rule) => rule.category === "result",
  ).length,
  deliveryRuleCount: INPUTBOX_RULES.filter(
    (rule) => rule.category === "delivery",
  ).length,
  lifecycleRuleCount: INPUTBOX_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: INPUTBOX_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  promptChars: INPUTBOX_LIMITS.promptChars,
  placeHolderChars: INPUTBOX_LIMITS.placeHolderChars,
  initialValueChars: INPUTBOX_LIMITS.initialValueChars,
  resultChars: INPUTBOX_LIMITS.resultChars,
  pendingPerWindow: 1,
  timeoutMs: INPUTBOX_LIMITS.timeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 入力ボックス制限まわりの分類。 */
export type InputBoxLimitCategoryId =
  | "prompt" | "password" | "result"
  | "delivery" | "lifecycle" | "access";

/** 💡 入力ボックス制限まわりの分類の一覧と説明。 */
export const INPUTBOX_LIMIT_CATEGORY_VALUES: readonly {
  id: InputBoxLimitCategoryId; description: string;
}[] = [
  { id: "prompt", description: "案内文・プレースホルダー・初期値の上限の扱い" },
  { id: "password", description: "パスワード表示と秘匿の上限の扱い" },
  { id: "result", description: "入力結果の上限・空・返し方の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信とモーダルの上限の扱い" },
  { id: "lifecycle", description: "時間切れ・キャンセル・片付けの上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 入力ボックス制限まわりの上限1件。単位は count / chars / ms。 */
export interface InputBoxLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 入力ボックス制限まわりの規則1件の公開情報。 */
export interface InputBoxLimitRuleInfo {
  id: string; title: string; description: string;
  category: InputBoxLimitCategoryId; pattern: string | null;
  examples: string[]; limits: InputBoxLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 入力ボックス制限まわりの規則が持つ項目。 */
export const INPUTBOX_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（prompt / password / result / delivery / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function ilLimit(name: string, value: number,
  unit: InputBoxLimitLimitInfo["unit"],
  description: string): InputBoxLimitLimitInfo {
  return { name, value, unit, description };
}
const L = INPUTBOX_LIMIT_LIMITS;

/** 💡 入力ボックス制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const INPUTBOX_LIMIT_RULES:
  readonly InputBoxLimitRuleInfo[] = [
  { id: "prompt.text", title: "案内文の上限",
    description: "prompt は制御文字を除いて上限文字で切り詰める。未指定は空として扱う。この情報では案内文は返さない",
    category: "prompt", pattern: "prompt",
    examples: [],
    limits: [ilLimit("promptChars", L.promptChars, "chars", "案内文の長さ"),
      ilLimit("promptRuleCount", L.promptRuleCount, "count", "案内文まわりの規則の件数")],
    fields: [{ name: "prompt", required: false, description: "入力欄の案内文" }] },
  { id: "prompt.placeHolder", title: "プレースホルダーの上限",
    description: "placeHolder は制御文字を除いて上限文字で切り詰める。未指定は空として扱う。この情報ではプレースホルダーは返さない",
    category: "prompt", pattern: "placeHolder",
    examples: [],
    limits: [ilLimit("placeHolderChars", L.placeHolderChars, "chars", "プレースホルダーの長さ")],
    fields: [{ name: "placeHolder", required: false, description: "入力欄の薄い案内文" }] },
  { id: "prompt.initialValue", title: "初期値の上限",
    description: "初期値 value は上限文字までで、超える指定は拒否する。初期値は拡張が指定したものだけを表示し、この情報では返さない",
    category: "prompt", pattern: "value",
    examples: [],
    limits: [ilLimit("initialValueChars", L.initialValueChars, "chars", "初期値の長さ")],
    fields: [{ name: "value", required: false, description: "入力欄の初期値" }] },
  { id: "password.flag", title: "パスワード指定",
    description: "password は真偽値だけを受け付け、true の場合だけ入力を伏せ字で表示する。指定が無ければ通常表示になる",
    category: "password", pattern: "password",
    examples: ["true", "false"],
    limits: [ilLimit("passwordRuleCount", L.passwordRuleCount, "count", "パスワードまわりの規則の件数")],
    fields: [
      { name: "password", required: false, description: "伏せ字で表示するか" },
      { name: "pendingPassword", required: true, description: "この拡張の表示中入力ボックスがパスワード表示か" }] },
  { id: "password.secrecy", title: "入力結果の秘匿",
    description: "入力結果は要求した拡張だけへ返し、ログへは残さない。他の拡張や他のウィンドウへ渡す経路は無い。この情報では入力結果は返さない",
    category: "password", pattern: null,
    examples: [], limits: [], fields: [] },
  { id: "result.chars", title: "入力結果の上限",
    description: "入力結果は上限文字まで受け付け、超える結果は受け付けない。この情報では入力結果は返さない",
    category: "result", pattern: null,
    examples: [],
    limits: [ilLimit("resultChars", L.resultChars, "chars", "入力結果の長さ"),
      ilLimit("resultRuleCount", L.resultRuleCount, "count", "結果まわりの規則の件数")],
    fields: [] },
  { id: "result.empty", title: "空入力の扱い",
    description: "空のまま確定した場合は空文字列を返し、キャンセル・時間切れの null とは区別する",
    category: "result", pattern: null,
    examples: ["", "null"], limits: [], fields: [] },
  { id: "result.return", title: "結果の返し方",
    description: "確定した入力文字列を要求した拡張へだけ返す。キャンセル・時間切れ・配信失敗では null を返す",
    category: "result", pattern: "showInputBox(options)",
    examples: [], limits: [], fields: [] },
  { id: "delivery.ownerWindow", title: "所有ウィンドウへの配信",
    description: "入力ボックスは拡張の所有ウィンドウへだけ表示する。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery", pattern: null, examples: [],
    limits: [ilLimit("deliveryRuleCount", L.deliveryRuleCount, "count", "配信まわりの規則の件数")],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "delivery.modal", title: "モーダルの同時表示の上限",
    description: "同じウィンドウでは入力ボックスとクイックピックを合わせて同時に上限件数だけ表示し、表示中の追加要求は拒否する",
    category: "delivery", pattern: null, examples: [],
    limits: [ilLimit("pendingPerWindow", L.pendingPerWindow, "count", "同じウィンドウのモーダル")],
    fields: [
      { name: "pendingCount", required: true, description: "この拡張の表示中入力ボックスの件数" }] },
  { id: "lifecycle.timeout", title: "入力待ちの上限",
    description: "入力待ちは上限時間で打ち切り、キャンセルとして null を返す。表示は閉じる",
    category: "lifecycle", pattern: null, examples: [],
    limits: [ilLimit("timeoutMs", L.timeoutMs, "ms", "入力待ちの上限"),
      ilLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・片付けまわりの規則の件数")],
    fields: [] },
  { id: "lifecycle.cancel", title: "キャンセルの扱い",
    description: "所有ウィンドウからのキャンセルでは null を返す。確定は1回だけで、閉じた後の入力結果は受け付けない。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "lifecycle", pattern: null, examples: [],
    limits: [ilLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      ilLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "無効化・ホスト終了では表示中の入力ボックスをキャンセルとして閉じる。入力途中の文字列は保存しない",
    category: "lifecycle", pattern: null, examples: [], limits: [], fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "入力ボックスの表示には inputbox の宣言が必要で、この参照は workbench.inputBoxLimitInfo とは分離した権限ゲートにし、入力ボックスの情報の参照（workbench.inputBoxInfo）やクイックピック制限の情報の参照（workbench.quickPickLimitInfo）とも分離する。案内文・初期値・入力結果・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "inputbox", examples: [],
    limits: [ilLimit("ruleCount", L.ruleCount, "count", "入力ボックスまわりの規則の件数"),
      ilLimit("categoryCount", L.categoryCount, "count", "入力ボックスまわりの分類の件数"),
      ilLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      ilLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      ilLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      ilLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      ilLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      ilLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseInputBoxInfo", required: true, description: "この拡張が workbench.inputBoxInfo を宣言しているか" },
      { name: "canUseInputBoxLimitInfo", required: true, description: "この拡張が workbench.inputBoxLimitInfo を宣言しているか" },
      { name: "canShowInputBox", required: true, description: "この拡張が inputbox を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.ownership", title: "所有の分離",
    description: "表示中の入力ボックスは拡張ごとに分離して保持し、他の拡張の入力結果を受け取る経路は無い。他の拡張の件数や状態はこの情報では返さない",
    category: "access", pattern: null, examples: [], limits: [], fields: [] },
  { id: "access.unavailable", title: "利用できない環境",
    description: "入力ボックスを表示できない環境では表示要求を拒否する。この情報の参照自体は表示を行わない",
    category: "access", pattern: null, examples: [], limits: [], fields: [] },
];

/** 💡 IDから入力ボックス制限まわりの規則を取り出す。未知のIDは null。 */
export function inputBoxLimitRuleForId(
  id: string,
): InputBoxLimitRuleInfo | null {
  return INPUTBOX_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
