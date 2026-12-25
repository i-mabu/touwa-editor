// 👁️ ファイル監視制限まわりの規則と上限の正本。
// 💡 上限はファイル監視まわりの実在する制限を集約し、
// 💡 Main 側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 ファイル操作の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { RESPONSE_LIMITS } from "./response-info.ts";
import { SEARCH_LIMITS } from "./search-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ファイル監視制限まわりの上限値。Main 側も同じ値を参照する。 */
export const FILE_WATCHER_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  watcherRuleCount: 3,
  patternRuleCount: 3,
  eventRuleCount: 3,
  workspaceRuleCount: 3,
  requestRuleCount: 3,
  accessRuleCount: 1,
  watchersPerExtension: 4,
  eventKinds: 3,
  ignoreFlags: 3,
  globPatternChars: SEARCH_LIMITS.globPatternChars,
  watcherEventsPerWindow: RESPONSE_LIMITS.watcherEventsPerWindow,
  watcherWindowMs: RESPONSE_LIMITS.watcherWindowMs,
  watchDepth: 12,
  watchedDirs: 2048,
  debounceMs: 250,
  skippedDirs: 6,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 ファイル監視制限まわりの分類。 */
export type FileWatcherLimitCategoryId =
  | "watcher" | "pattern" | "event"
  | "workspace" | "request" | "access";

/** 💡 ファイル監視制限まわりの分類の一覧と説明。 */
export const FILE_WATCHER_LIMIT_CATEGORY_VALUES: readonly {
  id: FileWatcherLimitCategoryId; description: string;
}[] = [
  { id: "watcher", description: "監視の件数・作成・破棄の上限の扱い" },
  { id: "pattern", description: "対象パターンの既定値・検証・照合の扱い" },
  { id: "event", description: "変化の種類・除外指定・配信頻度の扱い" },
  { id: "workspace", description: "ワークスペース監視の深度・件数・除外の扱い" },
  { id: "request", description: "この情報の参照の頻度と一覧・IDの入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 ファイル監視制限まわりの上限1件。単位は count / bytes / chars / ms。 */
export interface FileWatcherLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "bytes" | "chars" | "ms";
  description: string;
}

/** 💡 ファイル監視制限まわりの規則1件の公開情報。 */
export interface FileWatcherLimitRuleInfo {
  id: string; title: string; description: string;
  category: FileWatcherLimitCategoryId; pattern: string | null;
  examples: string[]; limits: FileWatcherLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ファイル監視制限まわりの規則が持つ項目。 */
export const FILE_WATCHER_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（watcher / pattern / event / workspace / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function fwlLimit(name: string, value: number,
  unit: FileWatcherLimitLimitInfo["unit"],
  description: string): FileWatcherLimitLimitInfo {
  return { name, value, unit, description };
}
const L = FILE_WATCHER_LIMIT_LIMITS;

/** 💡 ファイル監視制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const FILE_WATCHER_LIMIT_RULES:
  readonly FileWatcherLimitRuleInfo[] = [
  { id: "watcher.count", title: "拡張ごとの監視件数",
    description: "ファイル監視は拡張ごとに上限件数までで、超えた作成は日本語エラーで拒否する。他の拡張の監視件数は返さない",
    category: "watcher", pattern: null, examples: [],
    limits: [fwlLimit("watchersPerExtension", L.watchersPerExtension, "count", "拡張ごとのファイル監視"),
      fwlLimit("watcherRuleCount", L.watcherRuleCount, "count", "監視まわりの規則の件数")],
    fields: [{ name: "watcherCount", required: true, description: "この拡張が作成したファイル監視の件数" }] },
  { id: "watcher.creation", title: "監視の作成条件",
    description: "監視の作成には workspace.watch 権限とワークスペースの割り当てが必要で、対象はワークスペース内だけに限る。ワークスペースのパスは返さない",
    category: "watcher", pattern: "workspace.createFileWatcher", examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "watcher.dispose", title: "監視の破棄",
    description: "破棄できるのはこの拡張が作成した監視だけで、破棄済みの監視は使えない。拡張の終了時は監視も片付ける",
    category: "watcher", pattern: "workspace.disposeFileWatcher", examples: [],
    limits: [], fields: [] },
  { id: "pattern.default", title: "対象パターンの既定値",
    description: "パターンを省略・空にするとワークスペース内のすべてを対象にする既定パターンになる",
    category: "pattern", pattern: "**/*", examples: ["**/*"],
    limits: [fwlLimit("patternRuleCount", L.patternRuleCount, "count", "パターンまわりの規則の件数")],
    fields: [] },
  { id: "pattern.validation", title: "対象パターンの検証",
    description: "パターンは上限文字以内のワークスペース内相対パターンだけで、絶対パス・親への遡り・空の区画・制御文字・波括弧と角括弧は受け付けない",
    category: "pattern", pattern: "src/**/*.ts", examples: ["src/**/*.ts"],
    limits: [fwlLimit("globPatternChars", L.globPatternChars, "chars", "パターンの長さ")],
    fields: [] },
  { id: "pattern.matching", title: "対象パターンの照合",
    description: "二重の星は階層をまたぎ、星は区画内の任意の文字列、疑問符は区画内の1文字に一致する。照合はワークスペース内相対パスに対して行い、絶対パスは返さない",
    category: "pattern", pattern: "** / * / ?", examples: [],
    limits: [], fields: [] },
  { id: "event.kinds", title: "変化の種類",
    description: "届ける変化は作成・変更・削除の3種類で、改名は削除と作成に分けて届ける。外部変更で種類を特定できないものは変更として扱う",
    category: "event", pattern: "create / change / delete",
    examples: ["create", "change", "delete"],
    limits: [fwlLimit("eventKinds", L.eventKinds, "count", "変化の種類"),
      fwlLimit("eventRuleCount", L.eventRuleCount, "count", "イベントまわりの規則の件数")],
    fields: [] },
  { id: "event.ignoreFlags", title: "変化の除外指定",
    description: "作成・変更・削除は種類ごとに除外でき、除外指定は真偽値だけを受け付ける",
    category: "event", pattern: "ignoreCreate / ignoreChange / ignoreDelete",
    examples: [],
    limits: [fwlLimit("ignoreFlags", L.ignoreFlags, "count", "除外指定の種類")],
    fields: [] },
  { id: "event.rate", title: "イベント配信の頻度上限",
    description: "監視ごとに時間窓あたり上限件数まで届け、超えたイベントは頭打ちにする。ファイル本文は届けない",
    category: "event", pattern: null, examples: [],
    limits: [fwlLimit("watcherEventsPerWindow", L.watcherEventsPerWindow, "count", "監視ごとに時間窓あたり届けるイベント"),
      fwlLimit("watcherWindowMs", L.watcherWindowMs, "ms", "監視イベントの頻度を数える時間窓")],
    fields: [] },
  { id: "workspace.depthDirs", title: "ワークスペース監視の深度と件数",
    description: "再帰監視が使えない環境ではフォルダーごとに監視し、深度と監視フォルダー件数に上限を設ける。上限の外は定期確認で拾う",
    category: "workspace", pattern: null, examples: [],
    limits: [fwlLimit("watchDepth", L.watchDepth, "count", "監視の深度"),
      fwlLimit("watchedDirs", L.watchedDirs, "count", "監視するフォルダーの件数"),
      fwlLimit("workspaceRuleCount", L.workspaceRuleCount, "count", "ワークスペースまわりの規則の件数")],
    fields: [] },
  { id: "workspace.debounce", title: "変化のまとめ方",
    description: "同じパスへの連続した変化は上限時間だけ待って1件にまとめて知らせる",
    category: "workspace", pattern: null, examples: [],
    limits: [fwlLimit("debounceMs", L.debounceMs, "ms", "変化をまとめる待ち時間")],
    fields: [] },
  { id: "workspace.skipped", title: "監視しない場所",
    description: "隠しフォルダーと重いフォルダー、一時ファイルは監視対象から外し、シンボリックリンクの先はたどらない",
    category: "workspace", pattern: null, examples: [],
    limits: [fwlLimit("skippedDirs", L.skippedDirs, "count", "名前で除外するフォルダーの件数")],
    fields: [] },
  { id: "request.rate", title: "この情報の参照頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [fwlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      fwlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      fwlLimit("requestRuleCount", L.requestRuleCount, "count", "参照まわりの規則の件数")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "fileWatcherLimitInfo.getAll(options?)",
    examples: [],
    limits: [fwlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      fwlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "request.selfCounts", title: "自身の件数の参照",
    description: "自身の参照ではこの拡張の監視件数と残り件数だけを返し、監視対象のパターンやパスは返さない",
    category: "request", pattern: "fileWatcherLimitInfo.getSelf()",
    examples: [], limits: [],
    fields: [
      { name: "watcherCount", required: true, description: "この拡張が作成したファイル監視の件数" },
      { name: "watcherRemaining", required: true, description: "この拡張があと作成できるファイル監視の件数" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "ファイル監視の作成は workspace.watch に属し、この参照は workbench.fileWatcherLimitInfo とは分離した権限ゲートにし、ファイル操作制限の情報の参照（workbench.fileOperationLimitInfo）や検索制限の情報の参照（workbench.searchLimitInfo）とも分離する。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [fwlLimit("ruleCount", L.ruleCount, "count", "ファイル監視まわりの規則の件数"),
      fwlLimit("categoryCount", L.categoryCount, "count", "ファイル監視まわりの分類の件数"),
      fwlLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      fwlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseWorkspaceWatch", required: true, description: "この拡張が workspace.watch を宣言しているか" },
      { name: "canUseFileOperationLimitInfo", required: true, description: "この拡張が workbench.fileOperationLimitInfo を宣言しているか" },
      { name: "canUseSearchLimitInfo", required: true, description: "この拡張が workbench.searchLimitInfo を宣言しているか" },
      { name: "canUseFileWatcherLimitInfo", required: true, description: "この拡張が workbench.fileWatcherLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからファイル監視制限まわりの規則を取り出す。未知のIDは null。 */
export function fileWatcherLimitRuleForId(
  id: string,
): FileWatcherLimitRuleInfo | null {
  return FILE_WATCHER_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
