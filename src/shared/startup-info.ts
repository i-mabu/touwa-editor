// 🧩 拡張ホストの起動制限まわりの規則と上限の正本。
// 💡 上限値は有効化・隔離・マニフェスト宣言の各正本と同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで起動条件や上限は変更できない。

import { ACTIVATION_LIMITS } from "./activation-info.ts";
import { ISOLATION_LIMITS } from "./isolation-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { MANIFEST_LIMITS } from "./manifest-info.ts";

/** 💡 起動制限まわりの上限値。各正本と同じ値を参照する。 */
export const STARTUP_LIMITS = {
  foldersPerLocation: MANIFEST_LIMITS.foldersPerLocation,
  manifestBytes: MANIFEST_LIMITS.manifestBytes,
  activationEvents: MANIFEST_LIMITS.activationEvents,
  commands: MANIFEST_LIMITS.commands,
  maxEnabledIds: ACTIVATION_LIMITS.maxEnabledIds,
  entryBytes: ISOLATION_LIMITS.entryBytes,
  activationTimeoutMs: ACTIVATION_LIMITS.activationTimeoutMs,
  fatalExitDelayMs: ISOLATION_LIMITS.fatalExitDelayMs,
  deactivateGraceMs: ACTIVATION_LIMITS.deactivateGraceMs,
  deactivateExitGraceMs: ISOLATION_LIMITS.deactivateExitGraceMs,
  maxLogs: ACTIVATION_LIMITS.maxLogs,
  maxLogChars: ACTIVATION_LIMITS.maxLogChars,
} as const;

/** 💡 起動制限まわりの分類。 */
export type StartupCategoryId =
  | "discovery"
  | "gate"
  | "launch"
  | "failure";

/** 💡 起動制限まわりの分類の一覧と説明。 */
export const STARTUP_CATEGORY_VALUES: readonly {
  id: StartupCategoryId;
  description: string;
}[] = [
  { id: "discovery", description: "拡張の検出と有効化状態の保存の上限" },
  { id: "gate", description: "起動を止める条件（fail-closed）" },
  { id: "launch", description: "ホストの起動と activate 完了までの制限" },
  { id: "failure", description: "起動失敗・停止・ログの扱い" },
];

/** 💡 起動制限まわりの上限1件。単位は ms / count / chars / bytes。 */
export interface StartupLimitInfo {
  name: string;
  value: number;
  unit: "ms" | "count" | "chars" | "bytes";
  description: string;
}

/** 💡 起動制限まわりの規則1件の公開情報。 */
export interface StartupRuleInfo {
  id: string;
  title: string;
  description: string;
  category: StartupCategoryId;
  pattern: string | null;
  examples: string[];
  limits: StartupLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 起動制限まわりの規則が持つ項目。 */
export const STARTUP_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（discovery / gate / launch / failure）",
  },
  {
    name: "pattern",
    required: true,
    description: "起動条件の書き方（決まっていない規則は null）",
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
  unit: StartupLimitInfo["unit"],
  description: string,
): StartupLimitInfo {
  return { name, value, unit, description };
}

/** 💡 起動制限まわりの規則の一覧。各正本の上限と同じ値を参照する。 */
export const STARTUP_RULES: readonly StartupRuleInfo[] = [
  {
    id: "discovery.scanLocations",
    title: "検出場所と件数",
    description:
      "拡張はユーザーフォルダーとワークスペースの .touwa/extensions から検出し、場所ごとに上限件数のフォルダーまでを読む。検出だけではコードを実行しない",
    category: "discovery",
    pattern: "user / workspace",
    examples: [],
    limits: [
      limit("foldersPerLocation", MANIFEST_LIMITS.foldersPerLocation, "count", "場所ごとに読む拡張フォルダー"),
    ],
    fields: [],
  },
  {
    id: "discovery.manifestSize",
    title: "マニフェストの大きさ",
    description:
      "マニフェストが上限を超える拡張は読み込まない。壊れたマニフェストも起動対象にしない",
    category: "discovery",
    pattern: "package.json",
    examples: ["package.json"],
    limits: [
      limit("manifestBytes", MANIFEST_LIMITS.manifestBytes, "bytes", "マニフェストの大きさ"),
    ],
    fields: [],
  },
  {
    id: "discovery.declarationCaps",
    title: "宣言の件数上限",
    description:
      "activationEvents と宣言コマンドは上限件数までを取り込む。activationEvents の宣言自体では起動しない",
    category: "discovery",
    pattern: "activationEvents / contributes.commands",
    examples: [],
    limits: [
      limit("activationEvents", MANIFEST_LIMITS.activationEvents, "count", "activationEvents の件数"),
      limit("commands", MANIFEST_LIMITS.commands, "count", "宣言コマンドの件数"),
    ],
    fields: [
      { name: "declaredCommandCount", required: true, description: "宣言済みコマンドの件数" },
    ],
  },
  {
    id: "discovery.enabledRegistry",
    title: "有効化済みの保存上限",
    description:
      "有効化状態はユーザーデータへ保存し、保存する拡張IDは上限件数まで。保存されていても互換判定と起動条件を満たさなければ起動しない",
    category: "discovery",
    pattern: "extensions-enabled.json",
    examples: [],
    limits: [
      limit("maxEnabledIds", ACTIVATION_LIMITS.maxEnabledIds, "count", "保存する有効化済み拡張ID"),
    ],
    fields: [],
  },
  {
    id: "gate.explicitEnable",
    title: "明示的有効化が前提",
    description:
      "拡張コードは既定では実行せず、利用者が拡張パネルで明示的に有効化した拡張だけを起動する",
    category: "gate",
    pattern: "有効化",
    examples: [],
    limits: [],
    fields: [
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
    ],
  },
  {
    id: "gate.compatibility",
    title: "互換でなければ起動しない",
    description:
      "apiVersion と engines.touwa の互換判定を満たさない、または解釈できない拡張は起動しない（fail-closed）",
    category: "gate",
    pattern: "apiVersion / engines.touwa",
    examples: [],
    limits: [],
    fields: [
      { name: "startBlocker", required: true, description: "この拡張の起動を止める理由（無ければ null）" },
    ],
  },
  {
    id: "gate.unknownCapability",
    title: "未知の権限は起動しない",
    description:
      "権限カタログに無い権限を宣言する拡張は起動しない。使えるAPIは宣言した既知の権限の範囲内だけ",
    category: "gate",
    pattern: "capabilities",
    examples: [],
    limits: [],
    fields: [
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
  {
    id: "gate.entryDeclaration",
    title: "入口の宣言と境界",
    description:
      "入口は main で宣言した拡張フォルダー内の .js / .cjs 単一ファイルだけ。未宣言・拡張子違い・実パスがフォルダーの外を指す入口は起動しない。入口の場所は返さない",
    category: "gate",
    pattern: "main",
    examples: ["main.js"],
    limits: [],
    fields: [],
  },
  {
    id: "launch.singleHost",
    title: "拡張ごとに1ホスト",
    description:
      "同じスコープとIDの拡張が既に実行中なら、二重に起動せず既存の状態を返す。所有ウィンドウが閉じるとホストは止まる",
    category: "launch",
    pattern: "fork",
    examples: [],
    limits: [],
    fields: [
      { name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
      { name: "running", required: true, description: "実行中か（ready と同じ）" },
    ],
  },
  {
    id: "launch.minimalEnvironment",
    title: "最小限の起動環境",
    description:
      "ホストは環境変数 ELECTRON_RUN_AS_NODE だけを渡し、追加の実行引数は渡さずに起動する。標準入力は閉じ、通信は IPC チャンネルだけを使う",
    category: "launch",
    pattern: "ELECTRON_RUN_AS_NODE",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "launch.entrySize",
    title: "入口ファイルの上限",
    description:
      "上限を超える入口やファイルでないものは実行しない。入口コードは vm コンテキストの中で実行する",
    category: "launch",
    pattern: "main",
    examples: ["main.js"],
    limits: [
      limit("entryBytes", ISOLATION_LIMITS.entryBytes, "bytes", "入口ファイルの大きさ"),
    ],
    fields: [],
  },
  {
    id: "launch.activationTimeout",
    title: "activate の待ち時間",
    description:
      "起動から activate 完了（ready）までは上限時間だけ待つ。activate 中の登録は Main へ届いてから ready にする",
    category: "launch",
    pattern: "activate",
    examples: [],
    limits: [
      limit("activationTimeoutMs", ACTIVATION_LIMITS.activationTimeoutMs, "ms", "activate 完了を待つ上限"),
    ],
    fields: [
      { name: "registeredCommandCount", required: true, description: "登録済みコマンドの件数" },
    ],
  },
  {
    id: "failure.fatalBeforeReady",
    title: "ready 前の失敗",
    description:
      "入口の読み込み・activate の例外は理由を Main へ知らせてから短い猶予でホストを終了し、起動失敗として扱う",
    category: "failure",
    pattern: null,
    examples: [],
    limits: [
      limit("fatalExitDelayMs", ISOLATION_LIMITS.fatalExitDelayMs, "ms", "起動失敗を知らせてから終了するまでの猶予"),
    ],
    fields: [],
  },
  {
    id: "failure.timeoutAndExit",
    title: "タイムアウトと異常終了",
    description:
      "activate が上限時間を超える、または ready 前にホストが終了した場合は起動失敗とし、ホストを強制終了して実行中一覧から外す。直近のエラーは保持する",
    category: "failure",
    pattern: "SIGKILL",
    examples: [],
    limits: [
      limit("activationTimeoutMs", ACTIVATION_LIMITS.activationTimeoutMs, "ms", "activate 完了を待つ上限"),
    ],
    fields: [],
  },
  {
    id: "failure.deactivateGrace",
    title: "停止時の猶予",
    description:
      "無効化では deactivate の完了を猶予時間だけ待ち、上限を超えたら強制終了する。ホスト側でも完了待ち上限で終了する",
    category: "failure",
    pattern: "deactivate",
    examples: [],
    limits: [
      limit("deactivateGraceMs", ACTIVATION_LIMITS.deactivateGraceMs, "ms", "Main が deactivate 完了を待つ猶予"),
      limit("deactivateExitGraceMs", ISOLATION_LIMITS.deactivateExitGraceMs, "ms", "ホスト側の deactivate 完了待ち上限"),
    ],
    fields: [],
  },
  {
    id: "failure.logs",
    title: "起動まわりのログ上限",
    description:
      "ホストの標準出力・標準エラーと console は拡張ごとのログへ上限件数・上限文字数で保持する。ログ本文はこのAPIでは返さず、件数だけを返す",
    category: "failure",
    pattern: "console.log",
    examples: ["console.log(\"ready\");"],
    limits: [
      limit("maxLogs", ACTIVATION_LIMITS.maxLogs, "count", "保持するログの件数"),
      limit("maxLogChars", ACTIVATION_LIMITS.maxLogChars, "chars", "ログ1件の文字数"),
    ],
    fields: [
      { name: "logCount", required: true, description: "この拡張の現在のログ件数" },
    ],
  },
];

/** 💡 IDから起動制限まわりの規則を取り出す。未知のIDは null。 */
export function startupRuleForId(id: string): StartupRuleInfo | null {
  return STARTUP_RULES.find((rule) => rule.id === id) ?? null;
}
