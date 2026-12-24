// 🧩 隔離制限まわりの規則と上限の正本。
// 💡 上限は隔離まわりの規則と入口・タイマー・終了の猶予、権限
// 💡 カタログと操作頻度の正本と同じ値を参照して、拡張APIへ返す
// 💡 情報と実際の制限がずれないようにする。参照のみで隔離の形は
// 💡 変更できず、他の拡張の状態は返さない。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import {
  ISOLATION_CATEGORY_VALUES,
  ISOLATION_LIMITS,
  ISOLATION_RULES,
} from "./isolation-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 隔離制限まわりの上限値。Main 側も同じ値を参照する。 */
export const ISOLATION_LIMIT_LIMITS = {
  ruleCount: ISOLATION_RULES.length,
  categoryCount: ISOLATION_CATEGORY_VALUES.length,
  processCount: ISOLATION_RULES.filter(
    (rule) => rule.category === "process",
  ).length,
  contextCount: ISOLATION_RULES.filter(
    (rule) => rule.category === "context",
  ).length,
  globalsCount: ISOLATION_RULES.filter(
    (rule) => rule.category === "globals",
  ).length,
  bridgeCount: ISOLATION_RULES.filter(
    (rule) => rule.category === "bridge",
  ).length,
  entryBytes: ISOLATION_LIMITS.entryBytes,
  timerMaxMs: ISOLATION_LIMITS.timerMaxMs,
  fatalExitDelayMs: ISOLATION_LIMITS.fatalExitDelayMs,
  deactivateExitGraceMs: ISOLATION_LIMITS.deactivateExitGraceMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 隔離制限まわりの分類。 */
export type IsolationLimitCategoryId =
  | "process" | "context" | "globals" | "bridge" | "request" | "access";

/** 💡 隔離制限まわりの分類の一覧と説明。 */
export const ISOLATION_LIMIT_CATEGORY_VALUES: readonly {
  id: IsolationLimitCategoryId; description: string;
}[] = [
  { id: "process", description: "拡張ごとの子プロセスと入口・終了の制限の扱い" },
  { id: "context", description: "node:vm コンテキストへの閉じ込めの制限の扱い" },
  { id: "globals", description: "渡すグローバルとタイマーの制限の扱い" },
  { id: "bridge", description: "Main との受け渡しと権限・境界検証の制限の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと所有・利用可否の扱い" },
];

/** 💡 隔離制限まわりの上限1件。単位は count / bytes / chars / ms。 */
export interface IsolationLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "bytes" | "chars" | "ms";
  description: string;
}

/** 💡 隔離制限まわりの規則1件の公開情報。 */
export interface IsolationLimitRuleInfo {
  id: string; title: string; description: string;
  category: IsolationLimitCategoryId; pattern: string | null;
  examples: string[]; limits: IsolationLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 隔離制限まわりの規則が持つ項目。 */
export const ISOLATION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（process / context / globals / bridge / request / access）" },
  { name: "pattern", required: true,
    description: "隔離の形の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function ilLimit(name: string, value: number,
  unit: IsolationLimitLimitInfo["unit"],
  description: string): IsolationLimitLimitInfo {
  return { name, value, unit, description };
}
const L = ISOLATION_LIMIT_LIMITS;

/** 💡 隔離制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const ISOLATION_LIMIT_RULES:
  readonly IsolationLimitRuleInfo[] = [
  { id: "process.forkPerExtension", title: "拡張ごとの子プロセス",
    description: "有効化された拡張は1つにつき1つの子プロセス（Extension Host）を fork して実行し、Main / Renderer とは分離する。所有ウィンドウが閉じる・無効化されると、その拡張のホストは止まり、この情報の参照自体では起動・停止はできない",
    category: "process", pattern: "fork", examples: [],
    limits: [ilLimit("processCount", L.processCount, "count", "子プロセスまわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
      { name: "running", required: true, description: "この拡張のホストが実行中か" }] },
  { id: "process.minimalEnvironment", title: "最小限の起動環境",
    description: "ホストは環境変数 ELECTRON_RUN_AS_NODE だけを渡し、追加の実行引数は渡さずに起動する。標準入力は閉じ、標準出力・標準エラーはパイプ、Main との通信は IPC チャンネルだけを使い、環境変数の値はこの情報では返さない",
    category: "process", pattern: "ELECTRON_RUN_AS_NODE", examples: [],
    limits: [], fields: [] },
  { id: "process.entryLimit", title: "入口ファイルの上限",
    description: "入口は拡張フォルダー内の .js / .cjs 単一ファイルで、上限を超える入口やファイルでないものは実行しない。入口の場所や本文はこの情報では返さない",
    category: "process", pattern: "main", examples: ["main.js"],
    limits: [ilLimit("entryBytes", L.entryBytes, "bytes", "入口ファイルの大きさ")],
    fields: [] },
  { id: "context.vmContext", title: "vm コンテキストへの閉じ込め",
    description: "入口コードはプロトタイプを持たない空のサンドボックスを基にした node:vm コンテキストの中で実行する。ホスト側のオブジェクトはそのまま渡さず、隔離の形はこの情報の参照では変更できない",
    category: "context", pattern: "node:vm", examples: [],
    limits: [ilLimit("contextCount", L.contextCount, "count", "コンテキストまわりの規則の件数")],
    fields: [{ name: "isolationMode", required: true, description: "この拡張の隔離の形" }] },
  { id: "context.codeGenerationDisabled", title: "コード生成の無効化",
    description: "vm コンテキストでは文字列からのコード生成と Wasm の生成を無効にする。eval や Function 経由で新しいコードを作ることはできず、この制限は実行時に緩めることはできない",
    category: "context", pattern: "codeGeneration: strings/wasm disabled",
    examples: [], limits: [],
    fields: [{ name: "codeGeneration", required: true, description: "この拡張でのコード生成の可否" }] },
  { id: "context.bootstrapInContext", title: "コンテキスト内で作るAPI",
    description: "touwa API・console・タイマーはコンテキスト内で作った関数だけを渡し、Main との橋渡しはクロージャの中だけに保持する。ホスト側のコンストラクタへたどる経路は断ち、ブートストラップ自体も入口実行前に取り除く",
    category: "context", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "globals.touwaOnlyRequire", title: "require は 'touwa' だけ",
    description: "拡張が require できるのは 'touwa' だけで、それ以外は日本語エラーで拒否する。Node.js の組み込みモジュールや相対パスの読み込みはできない",
    category: "globals", pattern: "require(\"touwa\")",
    examples: ["const touwa = require(\"touwa\");"],
    limits: [ilLimit("globalsCount", L.globalsCount, "count", "グローバルまわりの規則の件数")],
    fields: [{ name: "requireScope", required: true, description: "この拡張が require できる範囲" }] },
  { id: "globals.providedGlobals", title: "渡すグローバルと process なし",
    description: "グローバルとして渡すのは touwa・console・setTimeout / clearTimeout・setInterval / clearInterval・queueMicrotask だけで、process やファイルシステム・子プロセスなどの Node.js API へは触れない。ワークスペース操作は touwa API 経由で Main の境界検証を通る",
    category: "globals", pattern: "touwa / console / timers", examples: [],
    limits: [],
    fields: [{ name: "processAccess", required: true, description: "この拡張から process へ触れるか" }] },
  { id: "globals.timersAndConsole", title: "タイマーの上限と console の扱い",
    description: "setTimeout / setInterval の待ち時間は0から上限までに丸め、Main 経由で刻む。無効化・停止では未実行のタイマーをすべて取り消す。console.log / info / warn / error は文字列化して拡張のログとして Main へ送り、ログ本文はこの情報では返さない",
    category: "globals", pattern: "setTimeout / setInterval",
    examples: ["setTimeout(fn, 1000);"],
    limits: [ilLimit("timerMaxMs", L.timerMaxMs, "ms", "タイマー1回分の待ち時間")],
    fields: [] },
  { id: "bridge.jsonBridge", title: "JSON での受け渡し",
    description: "API 呼び出しと結果は JSON 文字列で Main と受け渡し、要求ごとにIDを付けて対応付ける。関数やホスト側オブジェクトそのものは渡らず、操作の要求と応答は拡張ごとに分離する",
    category: "bridge", pattern: "JSON", examples: [],
    limits: [ilLimit("bridgeCount", L.bridgeCount, "count", "受け渡しまわりの規則の件数")],
    fields: [] },
  { id: "bridge.doubleCapabilityCheck", title: "権限の二重検証",
    description: "宣言した権限の範囲内かは、ホスト側の API 入口と Main 側の実行直前の両方で検証する。宣言外の操作はどちらでも拒否し、宣言できる権限はカタログにあるものだけで、実行時に権限を付与・剥奪することはできない",
    category: "bridge", pattern: null, examples: [],
    limits: [ilLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [{ name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "bridge.boundaryAndFrozenApi", title: "Main 側の境界検証と凍結されたAPI面",
    description: "ワークスペース境界・所有ウィンドウ・宣言済みコマンド・件数と文字数の上限は Main 側で検証してから実行し、結果の形も検証してから返す。touwa API と各名前空間、activate へ渡す context は凍結して渡し、API 面そのものを書き換えて権限判定を迂回することはできない",
    category: "bridge", pattern: "Object.freeze", examples: [], limits: [],
    fields: [{ name: "declaredCommandCount", required: true, description: "この拡張が宣言したコマンドの件数" },
      { name: "registeredCommandCount", required: true, description: "この拡張が登録済みのコマンドの件数" }] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [ilLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      ilLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "isolationLimitInfo.getAll(options?)",
    examples: [],
    limits: [ilLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      ilLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.selfOnly", title: "自身の状態と件数だけを返す",
    description: "この情報ではこの拡張自身の隔離の形と宣言・登録の件数だけを返し、入口の場所や本文・環境変数の値・ログ本文・他の拡張の状態は返さない。この参照は workbench.isolationLimitInfo とは分離した権限ゲートにし、隔離の情報の参照（workbench.isolationInfo）とも分離する",
    category: "access",
    pattern: "workbench.isolationInfo / workbench.isolationLimitInfo",
    examples: [],
    limits: [ilLimit("ruleCount", L.ruleCount, "count", "隔離まわりの規則の件数"),
      ilLimit("categoryCount", L.categoryCount, "count", "隔離まわりの分類の件数")],
    fields: [
      { name: "canUseIsolationInfo", required: true, description: "この拡張が workbench.isolationInfo を宣言しているか" },
      { name: "canUseIsolationLimitInfo", required: true, description: "この拡張が workbench.isolationLimitInfo を宣言しているか" }] },
  { id: "access.readOnly", title: "参照のみで隔離の形は変更できない",
    description: "この情報は参照のみで、隔離の形・上限・権限の変更はできない。異常時と停止時の終了の猶予にも上限があり、起動に失敗したホストは理由を Main へ知らせてから短い猶予で終了し、無効化では deactivate の完了を待って上限を超えたらホスト側でも終了する",
    category: "access", pattern: null, examples: [],
    limits: [ilLimit("fatalExitDelayMs", L.fatalExitDelayMs, "ms", "起動失敗を知らせてから終了するまでの猶予"),
      ilLimit("deactivateExitGraceMs", L.deactivateExitGraceMs, "ms", "deactivate の完了を待つ上限")],
    fields: [{ name: "ready", required: true, description: "この拡張のホストが起動済みか" },
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDから隔離制限まわりの規則を取り出す。未知のIDは null。 */
export function isolationLimitRuleForId(
  id: string,
): IsolationLimitRuleInfo | null {
  return ISOLATION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
