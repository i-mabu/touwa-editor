// 🔎 クイックピック制限まわりの規則と上限の正本。
// 💡 上限はクイックピックまわりの規則と上限、権限カタログと
// 💡 操作頻度の正本と同じ値を参照して、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで上限は変更できず、
// 💡 タイトル・項目・他の拡張の状態は返さない。
// 💡 クイックピックの情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  QUICKPICK_CATEGORY_VALUES,
  QUICKPICK_LIMITS,
  QUICKPICK_RULES,
} from "./quickpick-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 クイックピック制限まわりの上限値。Main 側も同じ値を参照する。 */
export const QUICKPICK_LIMIT_LIMITS = {
  ruleCount: QUICKPICK_RULES.length,
  categoryCount: QUICKPICK_CATEGORY_VALUES.length,
  itemsRuleCount: QUICKPICK_RULES.filter(
    (rule) => rule.category === "items",
  ).length,
  textRuleCount: QUICKPICK_RULES.filter(
    (rule) => rule.category === "text",
  ).length,
  selectionRuleCount: QUICKPICK_RULES.filter(
    (rule) => rule.category === "selection",
  ).length,
  deliveryRuleCount: QUICKPICK_RULES.filter(
    (rule) => rule.category === "delivery",
  ).length,
  lifecycleRuleCount: QUICKPICK_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: QUICKPICK_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  items: QUICKPICK_LIMITS.items,
  labelChars: QUICKPICK_LIMITS.labelChars,
  descriptionChars: QUICKPICK_LIMITS.descriptionChars,
  detailChars: QUICKPICK_LIMITS.detailChars,
  placeHolderChars: QUICKPICK_LIMITS.placeHolderChars,
  valueChars: QUICKPICK_LIMITS.valueChars,
  pendingPerWindow: 1,
  timeoutMs: QUICKPICK_LIMITS.timeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 クイックピック制限まわりの分類。 */
export type QuickPickLimitCategoryId =
  | "items" | "text" | "selection"
  | "delivery" | "lifecycle" | "access";

/** 💡 クイックピック制限まわりの分類の一覧と説明。 */
export const QUICKPICK_LIMIT_CATEGORY_VALUES: readonly {
  id: QuickPickLimitCategoryId; description: string;
}[] = [
  { id: "items", description: "候補の件数・表示名・value の上限の扱い" },
  { id: "text", description: "説明・詳細・プレースホルダーの上限の扱い" },
  { id: "selection", description: "複数選択・添字・結果の上限の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信とモーダルの上限の扱い" },
  { id: "lifecycle", description: "時間切れ・キャンセル・片付けの上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 クイックピック制限まわりの上限1件。単位は count / chars / ms。 */
export interface QuickPickLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 クイックピック制限まわりの規則1件の公開情報。 */
export interface QuickPickLimitRuleInfo {
  id: string; title: string; description: string;
  category: QuickPickLimitCategoryId; pattern: string | null;
  examples: string[]; limits: QuickPickLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 クイックピック制限まわりの規則が持つ項目。 */
export const QUICKPICK_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（items / text / selection / delivery / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function qlLimit(name: string, value: number,
  unit: QuickPickLimitLimitInfo["unit"],
  description: string): QuickPickLimitLimitInfo {
  return { name, value, unit, description };
}
const L = QUICKPICK_LIMIT_LIMITS;

/** 💡 クイックピック制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const QUICKPICK_LIMIT_RULES:
  readonly QuickPickLimitRuleInfo[] = [
  { id: "items.count", title: "候補件数の上限",
    description: "候補は1件以上上限件数までで、空や上限超えは拒否する。この情報ではタイトル・項目は返さない",
    category: "items", pattern: "showQuickPick(items, options)",
    examples: [],
    limits: [qlLimit("items", L.items, "count", "候補の件数"),
      qlLimit("itemsRuleCount", L.itemsRuleCount, "count", "候補まわりの規則の件数")],
    fields: [
      { name: "pendingItemCount", required: true, description: "この拡張の表示中クイックピックの候補件数" },
      { name: "items", required: true, description: "候補件数の上限" }] },
  { id: "items.label", title: "表示名の上限",
    description: "候補の label は必須で、制御文字を除いて上限文字で切り詰める。空になる候補は拒否する。文字列だけの候補は label として扱う。この情報では表示名は返さない",
    category: "items", pattern: "label",
    examples: [],
    limits: [qlLimit("labelChars", L.labelChars, "chars", "表示名の長さ")],
    fields: [{ name: "label", required: true, description: "候補の表示名" }] },
  { id: "items.value", title: "value の上限と保持",
    description: "value は文字列・有限な数値・真偽値・null だけを受け付け、文字列は上限文字まで。未指定なら label を使う。value は Main 側だけに保持し、所有ウィンドウへ渡さない。この情報では value は返さない",
    category: "items", pattern: "value",
    examples: [],
    limits: [qlLimit("valueChars", L.valueChars, "chars", "value の文字列の長さ")],
    fields: [{ name: "value", required: false, description: "選択時に返す値" }] },
  { id: "text.description", title: "説明の上限",
    description: "候補の description は制御文字を除いて上限文字で切り詰める。未指定は空として扱う。この情報では説明は返さない",
    category: "text", pattern: "description",
    examples: [],
    limits: [qlLimit("descriptionChars", L.descriptionChars, "chars", "説明の長さ"),
      qlLimit("textRuleCount", L.textRuleCount, "count", "文字列まわりの規則の件数")],
    fields: [{ name: "description", required: false, description: "候補の説明" }] },
  { id: "text.detail", title: "詳細の上限",
    description: "候補の detail は制御文字を除いて上限文字で切り詰める。未指定は空として扱う。この情報では詳細は返さない",
    category: "text", pattern: "detail",
    examples: [],
    limits: [qlLimit("detailChars", L.detailChars, "chars", "詳細の長さ")],
    fields: [{ name: "detail", required: false, description: "候補の詳細" }] },
  { id: "text.placeHolder", title: "プレースホルダーの上限",
    description: "placeHolder は制御文字を除いて上限文字で切り詰める。未指定は空として扱う。この情報ではプレースホルダーは返さない",
    category: "text", pattern: "placeHolder",
    examples: [],
    limits: [qlLimit("placeHolderChars", L.placeHolderChars, "chars", "プレースホルダーの長さ")],
    fields: [{ name: "placeHolder", required: false, description: "入力欄の案内文" }] },
  { id: "selection.canPickMany", title: "複数選択の指定",
    description: "canPickMany は真偽値だけを受け付け、true の場合だけ複数候補を選べる。指定が無ければ1件だけ選べる",
    category: "selection", pattern: "canPickMany",
    examples: ["true", "false"],
    limits: [qlLimit("selectionRuleCount", L.selectionRuleCount, "count", "選択まわりの規則の件数")],
    fields: [
      { name: "canPickMany", required: false, description: "複数選択できるか" }] },
  { id: "selection.indices", title: "選択結果の添字",
    description: "所有ウィンドウからは候補の添字だけを受け付け、範囲外・重複・単一選択での複数指定は受け付けない。value は Main 側の保持分から返す",
    category: "selection", pattern: null,
    examples: [], limits: [],
    fields: [{ name: "index", required: true, description: "選ばれた候補の添字" }] },
  { id: "selection.result", title: "結果の返し方",
    description: "単一選択では選ばれた候補1件、複数選択では選ばれた候補の一覧を返す。キャンセル・時間切れ・配信失敗では null を返す",
    category: "selection", pattern: null,
    examples: [], limits: [], fields: [] },
  { id: "delivery.ownerWindow", title: "所有ウィンドウへの配信",
    description: "クイックピックは拡張の所有ウィンドウへだけ表示し、表示文字列と添字だけを渡す。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery", pattern: null, examples: [],
    limits: [qlLimit("deliveryRuleCount", L.deliveryRuleCount, "count", "配信まわりの規則の件数")],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "delivery.modal", title: "モーダルの同時表示の上限",
    description: "同じウィンドウではクイックピックと入力ボックスを合わせて同時に上限件数だけ表示し、表示中の追加要求は拒否する",
    category: "delivery", pattern: null, examples: [],
    limits: [qlLimit("pendingPerWindow", L.pendingPerWindow, "count", "同じウィンドウのモーダル")],
    fields: [
      { name: "pendingCount", required: true, description: "この拡張の表示中クイックピックの件数" }] },
  { id: "lifecycle.timeout", title: "選択待ちの上限",
    description: "選択待ちは上限時間で打ち切り、キャンセルとして null を返す。表示は閉じる",
    category: "lifecycle", pattern: null, examples: [],
    limits: [qlLimit("timeoutMs", L.timeoutMs, "ms", "選択待ちの上限"),
      qlLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・片付けまわりの規則の件数")],
    fields: [] },
  { id: "lifecycle.cancel", title: "キャンセルの扱い",
    description: "所有ウィンドウからのキャンセルでは null を返す。確定は1回だけで、閉じた後の選択結果は受け付けない。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "lifecycle", pattern: null, examples: [],
    limits: [qlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      qlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "無効化・ホスト終了では表示中のクイックピックをキャンセルとして閉じる。保存はしない",
    category: "lifecycle", pattern: null, examples: [], limits: [], fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "クイックピックの表示には quickpick の宣言が必要で、この参照は workbench.quickPickLimitInfo とは分離した権限ゲートにし、クイックピックの情報の参照（workbench.quickPickInfo）や進捗制限の情報の参照（workbench.progressLimitInfo）とも分離する。タイトル・項目・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "quickpick", examples: [],
    limits: [qlLimit("ruleCount", L.ruleCount, "count", "クイックピックまわりの規則の件数"),
      qlLimit("categoryCount", L.categoryCount, "count", "クイックピックまわりの分類の件数"),
      qlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      qlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      qlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      qlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      qlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      qlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseQuickPickInfo", required: true, description: "この拡張が workbench.quickPickInfo を宣言しているか" },
      { name: "canUseQuickPickLimitInfo", required: true, description: "この拡張が workbench.quickPickLimitInfo を宣言しているか" },
      { name: "canShowQuickPick", required: true, description: "この拡張が quickpick を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.ownership", title: "所有の分離",
    description: "表示中のクイックピックは拡張ごとに分離して保持し、他の拡張の選択結果を受け取る経路は無い。他の拡張の件数や状態はこの情報では返さない",
    category: "access", pattern: null, examples: [], limits: [], fields: [] },
];

/** 💡 IDからクイックピック制限まわりの規則を取り出す。未知のIDは null。 */
export function quickPickLimitRuleForId(
  id: string,
): QuickPickLimitRuleInfo | null {
  return QUICKPICK_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
