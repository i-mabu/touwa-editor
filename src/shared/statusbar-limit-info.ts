// 📊 ステータスバー制限まわりの規則と上限の正本。
// 💡 上限はステータスバーまわりの規則と上限、権限カタログと
// 💡 操作頻度の正本と同じ値を参照して、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで上限は変更できず、
// 💡 表示文字列・ツールチップ・コマンド名・他の拡張の状態は返さない。
// 💡 ステータスバーの情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  STATUSBAR_CATEGORY_VALUES,
  STATUSBAR_LIMITS,
  STATUSBAR_RULES,
} from "./statusbar-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ステータスバー制限まわりの上限値。Main 側も同じ値を参照する。 */
export const STATUSBAR_LIMIT_LIMITS = {
  ruleCount: STATUSBAR_RULES.length,
  categoryCount: STATUSBAR_CATEGORY_VALUES.length,
  itemRuleCount: STATUSBAR_RULES.filter(
    (rule) => rule.category === "item",
  ).length,
  textRuleCount: STATUSBAR_RULES.filter(
    (rule) => rule.category === "text",
  ).length,
  commandRuleCount: STATUSBAR_RULES.filter(
    (rule) => rule.category === "command",
  ).length,
  deliveryRuleCount: STATUSBAR_RULES.filter(
    (rule) => rule.category === "delivery",
  ).length,
  lifecycleRuleCount: STATUSBAR_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  accessRuleCount: STATUSBAR_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  itemsPerExtension: STATUSBAR_LIMITS.itemsPerExtension,
  textChars: STATUSBAR_LIMITS.textChars,
  tooltipChars: STATUSBAR_LIMITS.tooltipChars,
  commandChars: STATUSBAR_LIMITS.commandChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 ステータスバー制限まわりの分類。 */
export type StatusBarLimitCategoryId =
  | "item" | "text" | "command"
  | "delivery" | "lifecycle" | "access";

/** 💡 ステータスバー制限まわりの分類の一覧と説明。 */
export const STATUSBAR_LIMIT_CATEGORY_VALUES: readonly {
  id: StatusBarLimitCategoryId; description: string;
}[] = [
  { id: "item", description: "項目の件数・作成・更新の上限の扱い" },
  { id: "text", description: "表示文字列・ツールチップ・空表示の上限の扱い" },
  { id: "command", description: "クリックで実行するコマンドの上限の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と表示可否の上限の扱い" },
  { id: "lifecycle", description: "破棄と無効化・終了時の片付けの上限の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 ステータスバー制限まわりの上限1件。単位は count / chars / ms。 */
export interface StatusBarLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ステータスバー制限まわりの規則1件の公開情報。 */
export interface StatusBarLimitRuleInfo {
  id: string; title: string; description: string;
  category: StatusBarLimitCategoryId; pattern: string | null;
  examples: string[]; limits: StatusBarLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ステータスバー制限まわりの規則が持つ項目。 */
export const STATUSBAR_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（item / text / command / delivery / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function slLimit(name: string, value: number,
  unit: StatusBarLimitLimitInfo["unit"],
  description: string): StatusBarLimitLimitInfo {
  return { name, value, unit, description };
}
const L = STATUSBAR_LIMIT_LIMITS;

/** 💡 ステータスバー制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const STATUSBAR_LIMIT_RULES:
  readonly StatusBarLimitRuleInfo[] = [
  { id: "item.count", title: "項目の上限",
    description: "ステータスバー項目は拡張ごとに上限個まで作成でき、超える作成は拒否する。この情報では表示文字列は返さない",
    category: "item", pattern: "window.createStatusBarItem(options)",
    examples: [],
    limits: [slLimit("itemsPerExtension", L.itemsPerExtension, "count", "作成できる項目の上限（拡張ごと）"),
      slLimit("itemRuleCount", L.itemRuleCount, "count", "項目まわりの規則の件数")],
    fields: [{ name: "itemCount", required: true, description: "この拡張のステータスバー項目の件数" }] },
  { id: "item.create", title: "項目の作成",
    description: "項目は text・tooltip・command を指定して作成し、作成直後は表示状態になる。IDは Main 側が発行する。この情報では表示文字列・ツールチップ・コマンド名は返さない",
    category: "item", pattern: "window.createStatusBarItem({ text, tooltip, command })",
    examples: [], limits: [],
    fields: [
      { name: "text", required: false, description: "表示文字列" },
      { name: "tooltip", required: false, description: "ツールチップ" },
      { name: "command", required: false, description: "クリックで実行する宣言済みコマンド" }] },
  { id: "item.update", title: "項目の更新",
    description: "自分が作成した項目だけ、text・tooltip・command・visible を部分的に更新できる。更新のたびに所有ウィンドウへ現在形を知らせる。操作自体も拡張ごとに時間枠あたり上限回数まで",
    category: "item", pattern: null, examples: [],
    limits: [slLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      slLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "text.text", title: "表示文字列の上限",
    description: "text は制御文字を空白へ置き換えて上限文字で切り詰める。未指定は空として扱う。この情報では表示文字列は返さない",
    category: "text", pattern: "text", examples: [],
    limits: [slLimit("textChars", L.textChars, "chars", "表示文字列の長さ"),
      slLimit("textRuleCount", L.textRuleCount, "count", "表示まわりの規則の件数")],
    fields: [{ name: "text", required: false, description: "表示文字列" }] },
  { id: "text.tooltip", title: "ツールチップの上限",
    description: "tooltip は制御文字を空白へ置き換えて上限文字で切り詰める。未指定は空として扱う。この情報ではツールチップは返さない",
    category: "text", pattern: "tooltip", examples: [],
    limits: [slLimit("tooltipChars", L.tooltipChars, "chars", "ツールチップの長さ")],
    fields: [{ name: "tooltip", required: false, description: "ツールチップ" }] },
  { id: "text.empty", title: "空表示の扱い",
    description: "表示状態でも text が空の項目はステータスバーへ表示しない。項目自体は保持され、text を入れると表示される",
    category: "text", pattern: null,
    examples: ["", "表示文字列"], limits: [], fields: [] },
  { id: "command.declared", title: "宣言済みコマンドだけ指定可",
    description: "command は commands 権限を宣言し、マニフェストに宣言済みのコマンドだけを指定できる。未指定・null・空文字はコマンド無しとして扱う。この情報ではコマンド名は返さない",
    category: "command", pattern: "command", examples: [], limits: [],
    fields: [{ name: "command", required: false, description: "クリックで実行する宣言済みコマンド" }] },
  { id: "command.length", title: "コマンド名の上限",
    description: "command は上限文字までで、超える指定は拒否する",
    category: "command", pattern: "command", examples: [],
    limits: [slLimit("commandChars", L.commandChars, "chars", "コマンド名の長さ"),
      slLimit("commandRuleCount", L.commandRuleCount, "count", "コマンドまわりの規則の件数")],
    fields: [] },
  { id: "command.click", title: "クリックでの実行",
    description: "コマンド付き項目はボタンとして表示し、クリックでは所有ウィンドウからその項目のコマンドだけを実行する。実行直前にも宣言を再検証する。コマンド無しの項目は表示だけになる",
    category: "command", pattern: null, examples: [], limits: [],
    fields: [{ name: "commandItemCount", required: true, description: "この拡張のコマンド付き項目の件数" }] },
  { id: "delivery.ownerWindow", title: "所有ウィンドウへの配信",
    description: "項目は拡張の所有ウィンドウへだけ配信する。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery", pattern: null, examples: [],
    limits: [slLimit("deliveryRuleCount", L.deliveryRuleCount, "count", "配信まわりの規則の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "delivery.visible", title: "表示・非表示の切り替え",
    description: "show / hide で表示状態を切り替える。visible は真偽値だけを受け付け、それ以外は拒否する。非表示の項目は保持される",
    category: "delivery", pattern: "show() / hide()",
    examples: ["true", "false"], limits: [],
    fields: [{ name: "visibleCount", required: true, description: "この拡張の表示状態の項目の件数" }] },
  { id: "lifecycle.dispose", title: "項目の破棄",
    description: "dispose で自分が作成した項目を破棄する。破棄済みの項目は変更できず、再度の dispose は何もしない",
    category: "lifecycle", pattern: "dispose()",
    examples: [], limits: [], fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "無効化・ホスト終了ではこの拡張の項目をすべて消し、所有ウィンドウへ知らせる。項目は保存しない",
    category: "lifecycle", pattern: null, examples: [],
    limits: [slLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・片付けまわりの規則の件数")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "項目の作成・更新・破棄には statusbar の宣言が必要で、この参照は workbench.statusBarLimitInfo とは分離した権限ゲートにし、ステータスバーの情報の参照（workbench.statusBarInfo）や入力ボックス制限の情報の参照（workbench.inputBoxLimitInfo）とも分離する。表示文字列・ツールチップ・コマンド名・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、上限・所有の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "statusbar", examples: [],
    limits: [slLimit("ruleCount", L.ruleCount, "count", "ステータスバーまわりの規則の件数"),
      slLimit("categoryCount", L.categoryCount, "count", "ステータスバーまわりの分類の件数"),
      slLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      slLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      slLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      slLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      slLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      slLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseStatusBarInfo", required: true, description: "この拡張が workbench.statusBarInfo を宣言しているか" },
      { name: "canUseStatusBarLimitInfo", required: true, description: "この拡張が workbench.statusBarLimitInfo を宣言しているか" },
      { name: "canCreateStatusBarItem", required: true, description: "この拡張が statusbar を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.ownership", title: "所有の分離",
    description: "項目は拡張ごとに分離して保持し、他の拡張の項目を更新・破棄・実行する経路は無い。他の拡張の件数や表示文字列はこの情報では返さない",
    category: "access", pattern: null, examples: [], limits: [], fields: [] },
  { id: "access.validation", title: "Main 側の検証",
    description: "件数・文字数・コマンド宣言・表示指定・所有の検証はすべて Main 側で行い、不正な指定は拒否する。この情報の参照自体は表示を行わない",
    category: "access", pattern: null, examples: [], limits: [], fields: [] },
];

/** 💡 IDからステータスバー制限まわりの規則を取り出す。未知のIDは null。 */
export function statusBarLimitRuleForId(
  id: string,
): StatusBarLimitRuleInfo | null {
  return STATUSBAR_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
