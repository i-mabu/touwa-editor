// 🧩 起動制限まわりの規則と上限の正本。
// 💡 上限は有効化まわりの規則と待ち時間・保存・ログ、マニフェスト宣言と
// 💡 操作頻度の正本と同じ値を参照して、拡張APIへ返す情報と実際の
// 💡 制限がずれないようにする。参照のみで起動条件や宣言は変更できず、
// 💡 他の拡張の状態は返さない。

import {
  ACTIVATION_CATEGORY_VALUES,
  ACTIVATION_LIMITS,
  ACTIVATION_RULES,
} from "./activation-info.ts";
import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { MANIFEST_LIMITS } from "./manifest-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 起動制限まわりの上限値。Main 側も同じ値を参照する。 */
export const ACTIVATION_LIMIT_LIMITS = {
  ruleCount: ACTIVATION_RULES.length,
  categoryCount: ACTIVATION_CATEGORY_VALUES.length,
  triggerCount: ACTIVATION_RULES.filter(
    (rule) => rule.category === "trigger",
  ).length,
  gateCount: ACTIVATION_RULES.filter((rule) => rule.category === "gate")
    .length,
  lifecycleCount: ACTIVATION_RULES.filter(
    (rule) => rule.category === "lifecycle",
  ).length,
  stateCount: ACTIVATION_RULES.filter((rule) => rule.category === "state")
    .length,
  maxEnabledIds: ACTIVATION_LIMITS.maxEnabledIds,
  activationEvents: MANIFEST_LIMITS.activationEvents,
  activationEventsReturned: MANIFEST_LIMITS.activationEvents,
  commands: MANIFEST_LIMITS.commands,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  activationTimeoutMs: ACTIVATION_LIMITS.activationTimeoutMs,
  invokeTimeoutMs: ACTIVATION_LIMITS.invokeTimeoutMs,
  deactivateGraceMs: ACTIVATION_LIMITS.deactivateGraceMs,
  maxLogs: ACTIVATION_LIMITS.maxLogs,
  maxLogChars: ACTIVATION_LIMITS.maxLogChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 起動制限まわりの分類。 */
export type ActivationLimitCategoryId =
  | "trigger" | "gate" | "lifecycle" | "state" | "request" | "access";

/** 💡 起動制限まわりの分類の一覧と説明。 */
export const ACTIVATION_LIMIT_CATEGORY_VALUES: readonly {
  id: ActivationLimitCategoryId; description: string;
}[] = [
  { id: "trigger", description: "起動する契機と保存済み有効化の制限の扱い" },
  { id: "gate", description: "起動を止める条件（fail-closed）の扱い" },
  { id: "lifecycle", description: "起動・実行・停止・片付けの制限の扱い" },
  { id: "state", description: "有効化状態の区分の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと所有・利用可否の扱い" },
];

/** 💡 起動制限まわりの上限1件。単位は count / chars / ms。 */
export interface ActivationLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 起動制限まわりの規則1件の公開情報。 */
export interface ActivationLimitRuleInfo {
  id: string; title: string; description: string;
  category: ActivationLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ActivationLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 起動制限まわりの規則が持つ項目。 */
export const ACTIVATION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（trigger / gate / lifecycle / state / request / access）" },
  { name: "pattern", required: true,
    description: "状態や契機の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function alLimit(name: string, value: number,
  unit: ActivationLimitLimitInfo["unit"],
  description: string): ActivationLimitLimitInfo {
  return { name, value, unit, description };
}
const L = ACTIVATION_LIMIT_LIMITS;

/** 💡 起動制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const ACTIVATION_LIMIT_RULES:
  readonly ActivationLimitRuleInfo[] = [
  { id: "trigger.explicit", title: "明示的有効化だけが起動する",
    description: "拡張コードは既定では実行しない。利用者が拡張パネルで明示的に有効化した拡張だけを起動し、この情報の参照自体では有効化・起動はできない",
    category: "trigger", pattern: "extensions:setEnabled", examples: [],
    limits: [alLimit("triggerCount", L.triggerCount, "count", "起動契機の規則の件数")],
    fields: [{ name: "ready", required: true, description: "この拡張のホストが起動済みか" }] },
  { id: "trigger.persisted", title: "保存済み有効化の件数上限",
    description: "有効化状態はユーザーデータへ保存され、以前に有効化された拡張は一覧取得時に自動で起動する。保存から読み取る有効化済み拡張の件数には上限があり、保存ファイルが無い・壊れている場合は何も有効化されていないものとして扱う",
    category: "trigger", pattern: "extensions-enabled.json", examples: [],
    limits: [alLimit("maxEnabledIds", L.maxEnabledIds, "count", "保存から読み取る有効化済み拡張の件数")],
    fields: [] },
  { id: "trigger.activationEvents", title: "activationEvents の宣言上限",
    description: "マニフェストの activationEvents は上限件数まで保持され公開情報に含まれるが、それ自体では起動しない。起動には明示的有効化が前提になり、有効化の情報で返す件数にも上限がある",
    category: "trigger", pattern: "activationEvents",
    examples: ["onCommand:acme.myExt.run"],
    limits: [alLimit("activationEvents", L.activationEvents, "count", "宣言できる activationEvents の件数"),
      alLimit("activationEventsReturned", L.activationEventsReturned, "count", "有効化の情報で返す activationEvents の件数")],
    fields: [{ name: "activationEventCount", required: true, description: "この拡張が宣言した activationEvents の件数" }] },
  { id: "gate.compatibility", title: "互換でない拡張は起動しない",
    description: "engines.touwa / apiVersion の要件を満たさない、または解釈できない拡張は起動しない。起動を止める条件の規則は有効化まわりの規則一覧に集約する",
    category: "gate", pattern: null, examples: [],
    limits: [alLimit("gateCount", L.gateCount, "count", "起動を止める条件の規則の件数")],
    fields: [{ name: "compatible", required: true, description: "この拡張が互換判定を満たすか" }] },
  { id: "gate.unknownCapability", title: "未知の権限の宣言は起動しない",
    description: "権限カタログに無い権限を宣言する拡張は起動しない（fail-closed）。宣言できる権限はカタログにあるものだけで、実行時に権限を付与・剥奪することはできない",
    category: "gate", pattern: null, examples: [],
    limits: [alLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [{ name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "gate.entry", title: "入口ファイルの条件",
    description: "main が未宣言、.js / .cjs でない、または拡張フォルダーの外を指す拡張は起動しない。入口の場所はこの情報では返さない",
    category: "gate", pattern: "main", examples: ["main.js"],
    limits: [], fields: [] },
  { id: "lifecycle.activate", title: "activate 完了までの待ち時間",
    description: "起動時は activate の完了（ready）まで待ち、上限を超える・致命的エラーになる・起動前に終了する場合は起動に失敗してホストを止める。既に ready な拡張の再起動要求は現在の状態を返す",
    category: "lifecycle", pattern: "activate", examples: [],
    limits: [alLimit("activationTimeoutMs", L.activationTimeoutMs, "ms", "activate 完了までの待ち時間"),
      alLimit("lifecycleCount", L.lifecycleCount, "count", "起動から停止までの規則の件数")],
    fields: [{ name: "running", required: true, description: "この拡張のホストが実行中か" }] },
  { id: "lifecycle.invoke", title: "実行結果の待ち時間とコマンド宣言",
    description: "コマンドなどの実行結果の待ち時間には上限があり、宣言されていないコマンドの登録は契約違反としてホストを止める。宣言できるコマンドの件数にも上限がある",
    category: "lifecycle", pattern: null, examples: [],
    limits: [alLimit("invokeTimeoutMs", L.invokeTimeoutMs, "ms", "コマンドなどの実行結果の待ち時間"),
      alLimit("commands", L.commands, "count", "宣言できるコマンドの件数")],
    fields: [{ name: "declaredCommandCount", required: true, description: "この拡張が宣言したコマンドの件数" },
      { name: "registeredCommandCount", required: true, description: "この拡張が登録済みのコマンドの件数" }] },
  { id: "lifecycle.failure", title: "起動・実行の失敗とログの上限",
    description: "ホストの異常終了や起動失敗の理由は拡張パネルへ表示され、他の拡張へは返さない。拡張ごとに保持するログの件数と1件の文字数には上限があり、ログ本文はこの情報では返さない",
    category: "lifecycle", pattern: null, examples: [],
    limits: [alLimit("maxLogs", L.maxLogs, "count", "拡張ごとに保持するログの件数"),
      alLimit("maxLogChars", L.maxLogChars, "chars", "ログ1件の文字数")],
    fields: [] },
  { id: "lifecycle.deactivate", title: "無効化・停止と片付け",
    description: "無効化では保存済み有効化を取り除いてから停止し、deactivate を送って猶予の後に強制終了する。所有ウィンドウが閉じるとその拡張はすべて止まり、表示物・購読・登録・自分が作成した資源は片付けるが、設定と秘密情報の保管は残る",
    category: "lifecycle", pattern: "deactivate", examples: [],
    limits: [alLimit("deactivateGraceMs", L.deactivateGraceMs, "ms", "deactivate から強制終了までの猶予")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "state.notRunning", title: "無効・有効だが未実行の状態",
    description: "有効化されていない状態ではコードは実行されず、activationEvents の宣言だけでは起動しない。有効化が保存されていても起動に失敗した場合は実行されず、理由は拡張パネルへ表示される",
    category: "state", pattern: "enabled: false / enabled: true, running: false",
    examples: [],
    limits: [alLimit("stateCount", L.stateCount, "count", "有効化状態の規則の件数")],
    fields: [] },
  { id: "state.running", title: "実行中の状態",
    description: "有効化され、activate が完了して実行可能な状態。この情報APIを呼べるのはこの状態の拡張だけで、状態の区分は有効化まわりの規則一覧に集約する",
    category: "state", pattern: "enabled: true / running: true", examples: [],
    limits: [alLimit("ruleCount", L.ruleCount, "count", "有効化まわりの規則の件数"),
      alLimit("categoryCount", L.categoryCount, "count", "有効化まわりの分類の件数")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [alLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      alLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "activationLimitInfo.getAll(options?)",
    examples: [],
    limits: [alLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      alLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.selfOnly", title: "自身の件数だけを返す",
    description: "この情報ではこの拡張自身の宣言・登録の件数だけを返し、宣言した activationEvents そのもの・入口の場所・ログ本文・起動を止める理由文・他の拡張の状態は返さない。この参照は workbench.activationLimitInfo とは分離した権限ゲートにし、有効化の情報の参照（workbench.activationInfo）とも分離する",
    category: "access",
    pattern: "workbench.activationInfo / workbench.activationLimitInfo",
    examples: [], limits: [],
    fields: [
      { name: "canUseActivationInfo", required: true, description: "この拡張が workbench.activationInfo を宣言しているか" },
      { name: "canUseActivationLimitInfo", required: true, description: "この拡張が workbench.activationLimitInfo を宣言しているか" }] },
  { id: "access.readOnly", title: "参照のみで起動条件は変更できない",
    description: "この情報は参照のみで、有効化・無効化・起動・停止や上限の変更はできない。変えるには利用者の明示的な有効化やマニフェストの宣言を直して拡張を読み直す必要があり、操作の要求と応答は拡張ごとに分離する",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [] },
];

/** 💡 IDから起動制限まわりの規則を取り出す。未知のIDは null。 */
export function activationLimitRuleForId(
  id: string,
): ActivationLimitRuleInfo | null {
  return ACTIVATION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
