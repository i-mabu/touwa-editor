// 🧩 起動（startup）制限まわりの規則と上限の正本。
// 💡 上限は起動まわりの規則と検出・宣言・待ち時間・ログ、権限
// 💡 カタログと操作頻度の正本と同じ値を参照して、拡張APIへ返す
// 💡 情報と実際の制限がずれないようにする。参照のみで起動条件や
// 💡 上限は変更できず、他の拡張の状態は返さない。有効化（activation）
// 💡 制限の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  STARTUP_CATEGORY_VALUES,
  STARTUP_LIMITS,
  STARTUP_RULES,
} from "./startup-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 起動制限まわりの上限値。Main 側も同じ値を参照する。 */
export const STARTUP_LIMIT_LIMITS = {
  ruleCount: STARTUP_RULES.length,
  categoryCount: STARTUP_CATEGORY_VALUES.length,
  discoveryCount: STARTUP_RULES.filter(
    (rule) => rule.category === "discovery",
  ).length,
  gateCount: STARTUP_RULES.filter((rule) => rule.category === "gate")
    .length,
  launchCount: STARTUP_RULES.filter(
    (rule) => rule.category === "launch",
  ).length,
  failureCount: STARTUP_RULES.filter(
    (rule) => rule.category === "failure",
  ).length,
  foldersPerLocation: STARTUP_LIMITS.foldersPerLocation,
  manifestBytes: STARTUP_LIMITS.manifestBytes,
  activationEvents: STARTUP_LIMITS.activationEvents,
  commands: STARTUP_LIMITS.commands,
  maxEnabledIds: STARTUP_LIMITS.maxEnabledIds,
  entryBytes: STARTUP_LIMITS.entryBytes,
  activationTimeoutMs: STARTUP_LIMITS.activationTimeoutMs,
  fatalExitDelayMs: STARTUP_LIMITS.fatalExitDelayMs,
  deactivateGraceMs: STARTUP_LIMITS.deactivateGraceMs,
  deactivateExitGraceMs: STARTUP_LIMITS.deactivateExitGraceMs,
  maxLogs: STARTUP_LIMITS.maxLogs,
  maxLogChars: STARTUP_LIMITS.maxLogChars,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 起動制限まわりの分類。 */
export type StartupLimitCategoryId =
  | "discovery" | "gate" | "launch" | "failure" | "request" | "access";

/** 💡 起動制限まわりの分類の一覧と説明。 */
export const STARTUP_LIMIT_CATEGORY_VALUES: readonly {
  id: StartupLimitCategoryId; description: string;
}[] = [
  { id: "discovery", description: "拡張の検出と宣言・有効化状態の保存の上限の扱い" },
  { id: "gate", description: "起動を止める条件（fail-closed）の扱い" },
  { id: "launch", description: "ホストの起動と activate 完了までの制限の扱い" },
  { id: "failure", description: "起動失敗・停止・ログの制限の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと所有・利用可否の扱い" },
];

/** 💡 起動制限まわりの上限1件。単位は count / bytes / chars / ms。 */
export interface StartupLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "bytes" | "chars" | "ms";
  description: string;
}

/** 💡 起動制限まわりの規則1件の公開情報。 */
export interface StartupLimitRuleInfo {
  id: string; title: string; description: string;
  category: StartupLimitCategoryId; pattern: string | null;
  examples: string[]; limits: StartupLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 起動制限まわりの規則が持つ項目。 */
export const STARTUP_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（discovery / gate / launch / failure / request / access）" },
  { name: "pattern", required: true,
    description: "起動条件の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function slLimit(name: string, value: number,
  unit: StartupLimitLimitInfo["unit"],
  description: string): StartupLimitLimitInfo {
  return { name, value, unit, description };
}
const L = STARTUP_LIMIT_LIMITS;

/** 💡 起動制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const STARTUP_LIMIT_RULES:
  readonly StartupLimitRuleInfo[] = [
  { id: "discovery.scanLocations", title: "検出場所と件数",
    description: "拡張はユーザーフォルダーとワークスペースの .touwa/extensions から検出し、場所ごとに上限件数のフォルダーまでを読む。検出だけではコードを実行せず、検出場所の実パスはこの情報では返さない",
    category: "discovery", pattern: "user / workspace", examples: [],
    limits: [slLimit("foldersPerLocation", L.foldersPerLocation, "count", "場所ごとに読む拡張フォルダー"),
      slLimit("discoveryCount", L.discoveryCount, "count", "検出まわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "discovery.manifestAndDeclarations", title: "マニフェストと宣言の上限",
    description: "マニフェストが上限を超える拡張や壊れたマニフェストは読み込まない。activationEvents と宣言コマンドは上限件数までを取り込み、activationEvents の宣言自体では起動しない",
    category: "discovery", pattern: "package.json", examples: ["package.json"],
    limits: [slLimit("manifestBytes", L.manifestBytes, "bytes", "マニフェストの大きさ"),
      slLimit("activationEvents", L.activationEvents, "count", "activationEvents の件数"),
      slLimit("commands", L.commands, "count", "宣言コマンドの件数")],
    fields: [{ name: "declaredCommandCount", required: true, description: "この拡張が宣言したコマンドの件数" }] },
  { id: "discovery.enabledRegistry", title: "有効化済みの保存上限",
    description: "有効化状態はユーザーデータへ保存し、保存する拡張IDは上限件数まで。保存されていても互換判定と起動条件を満たさなければ起動しない",
    category: "discovery", pattern: "extensions-enabled.json", examples: [],
    limits: [slLimit("maxEnabledIds", L.maxEnabledIds, "count", "保存する有効化済み拡張ID")],
    fields: [] },
  { id: "gate.explicitEnable", title: "明示的有効化が前提",
    description: "拡張コードは既定では実行せず、利用者が拡張パネルで明示的に有効化した拡張だけを起動する。この情報の参照自体では有効化・起動はできない",
    category: "gate", pattern: "有効化", examples: [],
    limits: [slLimit("gateCount", L.gateCount, "count", "起動を止める条件まわりの規則の件数")],
    fields: [{ name: "ready", required: true, description: "この拡張の activate が完了して実行可能か" }] },
  { id: "gate.compatibility", title: "互換でなければ起動しない",
    description: "apiVersion と engines.touwa の互換判定を満たさない、または解釈できない拡張は起動しない（fail-closed）。この拡張の起動を止める理由がある場合はその理由だけを返し、他の拡張の理由は返さない",
    category: "gate", pattern: "apiVersion / engines.touwa", examples: [],
    limits: [],
    fields: [{ name: "startBlocker", required: true, description: "この拡張の起動を止める理由（無ければ null）" }] },
  { id: "gate.unknownCapabilityAndEntry", title: "未知の権限と入口の条件",
    description: "権限カタログに無い権限を宣言する拡張は起動しない。入口は main で宣言した拡張フォルダー内の .js / .cjs 単一ファイルだけで、未宣言・拡張子違い・実パスがフォルダーの外を指す入口は起動しない。入口の場所は返さない",
    category: "gate", pattern: "capabilities / main", examples: ["main.js"],
    limits: [slLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [{ name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "launch.singleHost", title: "拡張ごとに1ホスト",
    description: "同じスコープとIDの拡張が既に実行中なら、二重に起動せず既存の状態を返す。所有ウィンドウが閉じる・無効化されるとホストは止まり、この情報の参照自体では起動・停止はできない",
    category: "launch", pattern: "fork", examples: [],
    limits: [slLimit("launchCount", L.launchCount, "count", "起動まわりの規則の件数")],
    fields: [{ name: "running", required: true, description: "この拡張が実行中か" },
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "launch.minimalEnvironment", title: "最小限の起動環境",
    description: "ホストは環境変数 ELECTRON_RUN_AS_NODE だけを渡し、追加の実行引数は渡さずに起動する。標準入力は閉じ、標準出力・標準エラーはパイプ、Main との通信は IPC チャンネルだけを使い、環境変数の値はこの情報では返さない",
    category: "launch", pattern: "ELECTRON_RUN_AS_NODE", examples: [],
    limits: [], fields: [] },
  { id: "launch.entrySize", title: "入口ファイルの上限",
    description: "上限を超える入口やファイルでないものは実行しない。入口コードは vm コンテキストの中で実行し、入口の場所や本文はこの情報では返さない",
    category: "launch", pattern: "main", examples: ["main.js"],
    limits: [slLimit("entryBytes", L.entryBytes, "bytes", "入口ファイルの大きさ")],
    fields: [] },
  { id: "launch.activationTimeout", title: "activate の待ち時間",
    description: "起動から activate 完了（ready）までは上限時間だけ待つ。activate 中の登録は Main へ届いてから ready にし、上限を超えた場合は起動失敗として扱う",
    category: "launch", pattern: "activate", examples: [],
    limits: [slLimit("activationTimeoutMs", L.activationTimeoutMs, "ms", "activate 完了を待つ上限")],
    fields: [{ name: "registeredCommandCount", required: true, description: "この拡張が登録済みのコマンドの件数" }] },
  { id: "failure.fatalAndTimeout", title: "ready 前の失敗と異常終了",
    description: "入口の読み込み・activate の例外は理由を Main へ知らせてから短い猶予でホストを終了し、起動失敗として扱う。activate が上限時間を超える、または ready 前にホストが終了した場合も起動失敗とし、ホストを強制終了して実行中一覧から外す",
    category: "failure", pattern: null, examples: [],
    limits: [slLimit("fatalExitDelayMs", L.fatalExitDelayMs, "ms", "起動失敗を知らせてから終了するまでの猶予"),
      slLimit("failureCount", L.failureCount, "count", "失敗・停止まわりの規則の件数")],
    fields: [] },
  { id: "failure.deactivateAndLogs", title: "停止時の猶予とログ上限",
    description: "無効化では deactivate の完了を猶予時間だけ待ち、上限を超えたら強制終了する。ホスト側でも完了待ち上限で終了する。ホストの標準出力・標準エラーと console は拡張ごとのログへ上限件数・上限文字数で保持し、ログ本文は返さず件数だけを返す",
    category: "failure", pattern: "deactivate / console.log",
    examples: ["console.log(\"ready\");"],
    limits: [slLimit("deactivateGraceMs", L.deactivateGraceMs, "ms", "Main が deactivate 完了を待つ猶予"),
      slLimit("deactivateExitGraceMs", L.deactivateExitGraceMs, "ms", "ホスト側の deactivate 完了待ち上限"),
      slLimit("maxLogs", L.maxLogs, "count", "保持するログの件数"),
      slLimit("maxLogChars", L.maxLogChars, "chars", "ログ1件の文字数")],
    fields: [{ name: "logCount", required: true, description: "この拡張の現在のログ件数" }] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [slLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      slLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "startupLimitInfo.getAll(options?)",
    examples: [],
    limits: [slLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      slLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.selfOnly", title: "自身の状態と件数だけを返す",
    description: "この情報ではこの拡張自身の起動状態と宣言・登録・ログの件数だけを返し、入口の場所や本文・環境変数の値・ログ本文・他の拡張の状態は返さない。この参照は workbench.startupLimitInfo とは分離した権限ゲートにし、起動の情報の参照（workbench.startupInfo）や有効化制限の情報の参照（workbench.activationLimitInfo）とも分離する",
    category: "access",
    pattern: "workbench.startupInfo / workbench.startupLimitInfo",
    examples: [],
    limits: [slLimit("ruleCount", L.ruleCount, "count", "起動まわりの規則の件数"),
      slLimit("categoryCount", L.categoryCount, "count", "起動まわりの分類の件数")],
    fields: [
      { name: "canUseStartupInfo", required: true, description: "この拡張が workbench.startupInfo を宣言しているか" },
      { name: "canUseStartupLimitInfo", required: true, description: "この拡張が workbench.startupLimitInfo を宣言しているか" }] },
  { id: "access.readOnly", title: "参照のみで起動条件は変更できない",
    description: "この情報は参照のみで、起動条件・上限・権限・有効化状態の変更はできない。既定無効・明示的有効化・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [], fields: [] },
];

/** 💡 IDから起動制限まわりの規則を取り出す。未知のIDは null。 */
export function startupLimitRuleForId(
  id: string,
): StartupLimitRuleInfo | null {
  return STARTUP_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
