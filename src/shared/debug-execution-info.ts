// 🐛 拡張のデバッグ実行制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側のデバッグ実行も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで制限は変更できず、コマンド文字列・引数の値・変数の値は返さない。

import { EDITOR_TAB_LIMITS } from "./editor-tab-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { RESPONSE_LIMITS } from "./response-info.ts";
import { TASK_EXECUTION_LIMITS } from "./task-execution-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 デバッグ実行制限まわりの上限値。Main 側も同じ値を参照する。 */
export const DEBUG_EXECUTION_LIMITS = {
  providersPerExtension: 8,
  providerTypes: 4,
  providedConfigurationsPerProvider: 50,
  providedConfigurationsTotal: 200,
  providedLabelChars: TASK_EXECUTION_LIMITS.providedLabelChars,
  detailChars: TASK_EXECUTION_LIMITS.detailChars,
  programPathChars: EDITOR_TAB_LIMITS.pathChars,
  adapterIdChars: 64,
  workspaceAdapters: 10,
  adapterArgs: 32,
  adapterArgChars: 1024,
  adapterExtensions: 16,
  launchKeys: 32,
  launchJsonChars: 8192,
  breakpoints: 500,
  breakpointLineMax: WORKBENCH_LIMITS.maxPosition,
  framesReturned: WORKBENCH_LIMITS.debugFramesReturned,
  reasonChars: WORKBENCH_LIMITS.debugReasonChars,
  frameNameChars: WORKBENCH_LIMITS.debugFrameNameChars,
  variablesPerScope: 100,
  stackLevels: 20,
  dapRequestTimeoutMs: 30_000,
  dapDisconnectTimeoutMs: 3_000,
  initializedGraceMs: 3_000,
  inspectorTimeoutMs: 10_000,
  providedWorkRequestsPerWindow: RESPONSE_LIMITS.providedWorkRequestsPerWindow,
  providedWorkWindowMs: RESPONSE_LIMITS.providedWorkWindowMs,
  providedWorkTimeoutMs: RESPONSE_LIMITS.providedWorkTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 デバッグ実行制限まわりの分類。 */
export type DebugExecutionCategoryId =
  | "provider"
  | "definition"
  | "adapter"
  | "execution"
  | "state"
  | "access";

/** 💡 デバッグ実行制限まわりの分類の一覧と説明。 */
export const DEBUG_EXECUTION_CATEGORY_VALUES: readonly {
  id: DebugExecutionCategoryId;
  description: string;
}[] = [
  { id: "provider", description: "デバッグ構成プロバイダーの件数・種類・取得の扱い" },
  { id: "definition", description: "提供デバッグ構成の件数・文字列・対象ファイルの扱い" },
  { id: "adapter", description: ".touwa/debug.json のアダプター定義の扱い" },
  { id: "execution", description: "後端の選択・再検証・待ち時間・停止の扱い" },
  { id: "state", description: "ブレークポイント・フレーム・変数の参照の扱い" },
  { id: "access", description: "権限の分離と検証の扱い" },
];

/** 💡 デバッグ実行制限まわりの上限1件。単位は count / chars / ms。 */
export interface DebugExecutionLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 デバッグ実行制限まわりの規則1件の公開情報。 */
export interface DebugExecutionRuleInfo {
  id: string;
  title: string;
  description: string;
  category: DebugExecutionCategoryId;
  pattern: string | null;
  examples: string[];
  limits: DebugExecutionLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 デバッグ実行制限まわりの規則が持つ項目。 */
export const DEBUG_EXECUTION_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（provider / definition / adapter / execution / state / access）",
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
  unit: DebugExecutionLimitInfo["unit"],
  description: string,
): DebugExecutionLimitInfo {
  return { name, value, unit, description };
}

/** 💡 デバッグ実行制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const DEBUG_EXECUTION_RULES: readonly DebugExecutionRuleInfo[] = [
  {
    id: "provider.count",
    title: "デバッグ構成プロバイダーの件数上限",
    description:
      "デバッグ構成プロバイダーは拡張ごとに上限個数までで、上限を超える登録は拒否する。解除・無効化・ホスト終了で登録と提供構成は消える",
    category: "provider",
    pattern: "registerDebugConfigurationProvider(type, provider)",
    examples: [],
    limits: [
      limit(
        "providersPerExtension",
        DEBUG_EXECUTION_LIMITS.providersPerExtension,
        "count",
        "拡張ごとのデバッグ構成プロバイダー",
      ),
    ],
    fields: [
      { name: "providerCount", required: true, description: "この拡張が登録済みのデバッグ構成プロバイダー件数" },
    ],
  },
  {
    id: "provider.types",
    title: "プロバイダーの種類",
    description:
      "種類は node・python・go・adapter の4種類だけで、それ以外の指定は拒否する。実行形は種類ごとにアプリが決める",
    category: "provider",
    pattern: "type",
    examples: ["node", "python", "go", "adapter"],
    limits: [
      limit("providerTypes", DEBUG_EXECUTION_LIMITS.providerTypes, "count", "プロバイダーの種類"),
    ],
    fields: [],
  },
  {
    id: "provider.fetch",
    title: "提供構成の取得頻度と応答待ち",
    description:
      "タスク／デバッグ構成プロバイダーへの取得要求は拡張ごとに時間枠あたり上限回数までで、応答は上限時間だけ待つ。失敗・時間切れのプロバイダーはその取得では除外する",
    category: "provider",
    pattern: "provideDebugConfigurations()",
    examples: [],
    limits: [
      limit(
        "providedWorkRequestsPerWindow",
        DEBUG_EXECUTION_LIMITS.providedWorkRequestsPerWindow,
        "count",
        "時間枠あたりの提供取得要求",
      ),
      limit(
        "providedWorkWindowMs",
        DEBUG_EXECUTION_LIMITS.providedWorkWindowMs,
        "ms",
        "提供取得要求上限の時間枠",
      ),
      limit(
        "providedWorkTimeoutMs",
        DEBUG_EXECUTION_LIMITS.providedWorkTimeoutMs,
        "ms",
        "提供プロバイダーの応答待ち上限",
      ),
    ],
    fields: [],
  },
  {
    id: "definition.counts",
    title: "提供構成の件数上限",
    description:
      "提供デバッグ構成はプロバイダーごとに上限件数までで、所有ウィンドウの一覧では全体の上限件数で切る。1件でも不正ならそのプロバイダー全体を拒否する",
    category: "definition",
    pattern: "configurations",
    examples: [],
    limits: [
      limit(
        "providedConfigurationsPerProvider",
        DEBUG_EXECUTION_LIMITS.providedConfigurationsPerProvider,
        "count",
        "プロバイダーごとの提供デバッグ構成",
      ),
      limit(
        "providedConfigurationsTotal",
        DEBUG_EXECUTION_LIMITS.providedConfigurationsTotal,
        "count",
        "所有ウィンドウの一覧に返す提供デバッグ構成",
      ),
    ],
    fields: [
      { name: "providedConfigurationCount", required: true, description: "この拡張が保持している提供デバッグ構成件数" },
    ],
  },
  {
    id: "definition.text",
    title: "表示名と指定文字列の上限",
    description:
      "提供構成の表示名と説明は制御文字を除いて上限文字で切り詰める。adapter 型の adapter は英数字で始まる上限文字までの id だけを受け付ける",
    category: "definition",
    pattern: "name / detail / adapter",
    examples: [],
    limits: [
      limit(
        "providedLabelChars",
        DEBUG_EXECUTION_LIMITS.providedLabelChars,
        "chars",
        "提供構成の表示名の長さ",
      ),
      limit("detailChars", DEBUG_EXECUTION_LIMITS.detailChars, "chars", "説明文の長さ"),
      limit(
        "adapterIdChars",
        DEBUG_EXECUTION_LIMITS.adapterIdChars,
        "chars",
        "アダプター id の長さ",
      ),
    ],
    fields: [
      { name: "name", required: false, description: "提供構成の表示名" },
      { name: "detail", required: false, description: "提供構成の説明文" },
      { name: "adapter", required: false, description: "adapter 型で参照するアダプター id" },
    ],
  },
  {
    id: "definition.program",
    title: "対象ファイルの形と境界",
    description:
      "program はワークスペース内の相対パスで上限文字まで。node は .js / .mjs / .cjs / .ts / .mts、python は .py、go は .go だけを受け付け、adapter 型は拡張子が必要で、絶対パス・. や .. の区切り・実在するシンボリックリンク経由の外向きは拒否する",
    category: "definition",
    pattern: "program",
    examples: ["src/main.ts", "scripts/check.py", "cmd/main.go"],
    limits: [
      limit(
        "programPathChars",
        DEBUG_EXECUTION_LIMITS.programPathChars,
        "chars",
        "対象ファイルの相対パスの長さ",
      ),
    ],
    fields: [
      { name: "program", required: true, description: "デバッグ対象ファイル" },
    ],
  },
  {
    id: "definition.forbidden",
    title: "指定できない項目",
    description:
      "提供構成では args を指定できず、adapter 型以外では adapter も指定できない。command・cwd・env・shell・launch も指定できず、黙って無視もしない",
    category: "definition",
    pattern: "args / command / cwd / env / shell / launch",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "adapter.definition",
    title: "ワークスペースアダプターの定義上限",
    description:
      ".touwa/debug.json のアダプターは上限件数までで、id は重複できず上限文字まで。command はパスを含まない実行ファイル名だけで、args は上限件数・各上限文字まで、extensions は上限件数まででドットと英数字の形だけを受け付ける",
    category: "adapter",
    pattern: ".touwa/debug.json",
    examples: [],
    limits: [
      limit(
        "workspaceAdapters",
        DEBUG_EXECUTION_LIMITS.workspaceAdapters,
        "count",
        "debug.json に定義できるアダプター",
      ),
      limit(
        "adapterIdChars",
        DEBUG_EXECUTION_LIMITS.adapterIdChars,
        "chars",
        "アダプター id の長さ",
      ),
      limit("adapterArgs", DEBUG_EXECUTION_LIMITS.adapterArgs, "count", "アダプターの引数"),
      limit(
        "adapterArgChars",
        DEBUG_EXECUTION_LIMITS.adapterArgChars,
        "chars",
        "アダプターの引数1件の長さ",
      ),
      limit(
        "adapterExtensions",
        DEBUG_EXECUTION_LIMITS.adapterExtensions,
        "count",
        "アダプターの対象拡張子",
      ),
    ],
    fields: [],
  },
  {
    id: "adapter.launch",
    title: "アダプターの launch 上限",
    description:
      "アダプターの launch は上限キー数・JSON 化して上限文字までで、program・cwd・stopOnEntry とプロトタイプ汚染につながるキーは指定できない。壊れた debug.json は部分適用せずエラーとして扱う",
    category: "adapter",
    pattern: "launch",
    examples: [],
    limits: [
      limit("launchKeys", DEBUG_EXECUTION_LIMITS.launchKeys, "count", "launch のキー"),
      limit(
        "launchJsonChars",
        DEBUG_EXECUTION_LIMITS.launchJsonChars,
        "chars",
        "launch を JSON 化した長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "execution.backend",
    title: "アプリが決める後端と実行形",
    description:
      "後端は debug.json の定義、組み込みデバッガー、検出済みの既知アダプターの順にアプリが選ぶ。組み込みは .js / .mjs / .cjs / .ts / .mts だけ、プロセスは shell を使わず、実行ファイル名はパスを含まない名前だけ、引数は配列で渡し、作業フォルダーはワークスペース境界内で検証する",
    category: "execution",
    pattern: "shell: false",
    examples: [],
    limits: [],
    fields: [
      { name: "debugging", required: true, description: "この拡張が開始したデバッグセッションがあるか" },
    ],
  },
  {
    id: "execution.revalidation",
    title: "開始直前の再検証",
    description:
      "提供構成は Main が保持した定義を id で引き、開始直前に形・パス境界・ブレークポイントを再検証する。adapter 型は debug.json のアダプター実在と対象拡張子も確かめ、拡張起動後にワークスペースが切り替わっていたら開始しない",
    category: "execution",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" },
    ],
  },
  {
    id: "execution.timeout",
    title: "接続と要求の待ち時間上限",
    description:
      "組み込みデバッガーのインスペクター接続は上限時間まで待ち、DAP 要求は上限時間で打ち切る。initialized イベントの猶予と切断要求の待ちにも上限があり、逆向き要求は未対応として返す",
    category: "execution",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "inspectorTimeoutMs",
        DEBUG_EXECUTION_LIMITS.inspectorTimeoutMs,
        "ms",
        "インスペクター接続の待ち上限",
      ),
      limit(
        "dapRequestTimeoutMs",
        DEBUG_EXECUTION_LIMITS.dapRequestTimeoutMs,
        "ms",
        "DAP 要求の応答待ち上限",
      ),
      limit(
        "initializedGraceMs",
        DEBUG_EXECUTION_LIMITS.initializedGraceMs,
        "ms",
        "initialized イベントの猶予",
      ),
      limit(
        "dapDisconnectTimeoutMs",
        DEBUG_EXECUTION_LIMITS.dapDisconnectTimeoutMs,
        "ms",
        "DAP 切断要求の応答待ち上限",
      ),
    ],
    fields: [],
  },
  {
    id: "execution.stop",
    title: "停止できる範囲と同時実行",
    description:
      "デバッグセッションは所有ウィンドウで同時に1件だけで、実行中の開始は拒否する。停止できるのは自分が開始したセッションだけで、無効化・ホスト終了・所有ウィンドウの終了では自分が開始したセッションを止める",
    category: "execution",
    pattern: "stopDebugging()",
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        DEBUG_EXECUTION_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        DEBUG_EXECUTION_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [
      { name: "debugging", required: true, description: "この拡張が開始したデバッグセッションがあるか" },
    ],
  },
  {
    id: "state.breakpoints",
    title: "ブレークポイントの上限",
    description:
      "開始時に渡せるブレークポイントは上限件数までで、対象はワークスペース内の相対パス（上限文字まで）と1以上の上限行までの行番号だけを受け付ける",
    category: "state",
    pattern: "breakpoints",
    examples: [],
    limits: [
      limit(
        "breakpoints",
        DEBUG_EXECUTION_LIMITS.breakpoints,
        "count",
        "開始時に渡せるブレークポイント",
      ),
      limit(
        "programPathChars",
        DEBUG_EXECUTION_LIMITS.programPathChars,
        "chars",
        "ブレークポイント対象の相対パスの長さ",
      ),
      limit(
        "breakpointLineMax",
        DEBUG_EXECUTION_LIMITS.breakpointLineMax,
        "count",
        "ブレークポイントの行番号の上限",
      ),
    ],
    fields: [
      { name: "relativePath", required: true, description: "ブレークポイント対象の相対パス" },
      { name: "line", required: true, description: "ブレークポイントの行番号" },
    ],
  },
  {
    id: "state.framesVariables",
    title: "フレームと変数の参照上限",
    description:
      "拡張へ返すセッション状態のフレームは一時停止中だけ上限件数までで、理由とフレーム名は上限文字で切る。DAP のスタック取得は上限段数まで、変数はスコープごとに上限件数までで、変数の値と出力はこの情報では返さない",
    category: "state",
    pattern: "getSession()",
    examples: [],
    limits: [
      limit(
        "framesReturned",
        DEBUG_EXECUTION_LIMITS.framesReturned,
        "count",
        "セッション状態で返すフレーム",
      ),
      limit("reasonChars", DEBUG_EXECUTION_LIMITS.reasonChars, "chars", "停止理由の長さ"),
      limit(
        "frameNameChars",
        DEBUG_EXECUTION_LIMITS.frameNameChars,
        "chars",
        "フレーム名の長さ",
      ),
      limit(
        "stackLevels",
        DEBUG_EXECUTION_LIMITS.stackLevels,
        "count",
        "DAP で取得するスタック段数",
      ),
      limit(
        "variablesPerScope",
        DEBUG_EXECUTION_LIMITS.variablesPerScope,
        "count",
        "スコープごとの変数",
      ),
    ],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "デバッグ開始・停止には debug.start、構成提供には debug.configurations、セッション参照には workbench.debug の宣言が必要で、この情報の参照は workbench.debugExecutionInfo とは分離した権限ゲートにする。定義・境界・上限の検証はすべて Main 側で行う",
    category: "access",
    pattern: "debug.start / debug.configurations / workbench.debug",
    examples: [],
    limits: [],
    fields: [
      { name: "canStartDebugging", required: true, description: "この拡張が debug.start を宣言しているか" },
      { name: "canProvideConfigurations", required: true, description: "この拡張が debug.configurations を宣言しているか" },
      { name: "canReadSession", required: true, description: "この拡張が workbench.debug を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
];

/** 💡 IDからデバッグ実行制限まわりの規則を取り出す。未知のIDは null。 */
export function debugExecutionRuleForId(
  id: string,
): DebugExecutionRuleInfo | null {
  return DEBUG_EXECUTION_RULES.find((rule) => rule.id === id) ?? null;
}
