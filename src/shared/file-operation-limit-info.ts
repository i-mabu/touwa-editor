// 🧩 ファイル操作制限まわりの規則と上限の正本。
// 💡 上限はファイル操作まわりの規則と読み書き・一覧の上限、
// 💡 権限カタログと操作頻度の正本と同じ値を参照して、拡張APIへ
// 💡 返す情報と実際の制限がずれないようにする。参照のみで境界や
// 💡 上限は変更できず、絶対パス・本文・他の拡張の状態は返さない。
// 💡 ファイル操作の情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import {
  FILE_OPERATION_CATEGORY_VALUES,
  FILE_OPERATION_LIMITS,
  FILE_OPERATION_RULES,
  FILE_OPERATION_SKIPPED_DIRS,
} from "./file-operation-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ファイル操作制限まわりの上限値。Main 側も同じ値を参照する。 */
export const FILE_OPERATION_LIMIT_LIMITS = {
  ruleCount: FILE_OPERATION_RULES.length,
  categoryCount: FILE_OPERATION_CATEGORY_VALUES.length,
  boundaryRuleCount: FILE_OPERATION_RULES.filter(
    (rule) => rule.category === "boundary",
  ).length,
  readRuleCount: FILE_OPERATION_RULES.filter(
    (rule) => rule.category === "read",
  ).length,
  writeRuleCount: FILE_OPERATION_RULES.filter(
    (rule) => rule.category === "write",
  ).length,
  listRuleCount: FILE_OPERATION_RULES.filter(
    (rule) => rule.category === "list",
  ).length,
  accessRuleCount: FILE_OPERATION_RULES.filter(
    (rule) => rule.category === "access",
  ).length,
  readFileBytes: FILE_OPERATION_LIMITS.readFileBytes,
  writeChars: FILE_OPERATION_LIMITS.writeChars,
  writeBytes: FILE_OPERATION_LIMITS.writeBytes,
  listFiles: FILE_OPERATION_LIMITS.listFiles,
  walkDepth: FILE_OPERATION_LIMITS.walkDepth,
  skippedDirCount: FILE_OPERATION_SKIPPED_DIRS.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 ファイル操作制限まわりの分類。 */
export type FileOperationLimitCategoryId =
  | "boundary" | "read" | "write" | "list"
  | "request" | "access";

/** 💡 ファイル操作制限まわりの分類の一覧と説明。 */
export const FILE_OPERATION_LIMIT_CATEGORY_VALUES: readonly {
  id: FileOperationLimitCategoryId; description: string;
}[] = [
  { id: "boundary", description: "相対パス・実体・ワークスペース境界の上限の扱い" },
  { id: "read", description: "読み取りの対象・大きさ・文字コードの上限の扱い" },
  { id: "write", description: "書き込みの大きさ・置き換え・通知の上限の扱い" },
  { id: "list", description: "一覧の件数・深さ・除外の上限の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 ファイル操作制限まわりの上限1件。単位は count / chars / bytes / ms。 */
export interface FileOperationLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "bytes" | "ms";
  description: string;
}

/** 💡 ファイル操作制限まわりの規則1件の公開情報。 */
export interface FileOperationLimitRuleInfo {
  id: string; title: string; description: string;
  category: FileOperationLimitCategoryId; pattern: string | null;
  examples: string[]; limits: FileOperationLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ファイル操作制限まわりの規則が持つ項目。 */
export const FILE_OPERATION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（boundary / read / write / list / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function folLimit(name: string, value: number,
  unit: FileOperationLimitLimitInfo["unit"],
  description: string): FileOperationLimitLimitInfo {
  return { name, value, unit, description };
}
const L = FILE_OPERATION_LIMIT_LIMITS;

/** 💡 ファイル操作制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const FILE_OPERATION_LIMIT_RULES:
  readonly FileOperationLimitRuleInfo[] = [
  { id: "boundary.relativePath", title: "相対パスだけを受け付ける",
    description: "読み書きと一覧の対象はワークスペースからの相対パスだけを受け付け、絶対パス・空のパス・NUL文字を含むパス・ワークスペースの外へ出るパスは拒否する。ワークスペースの場所そのものは返さない",
    category: "boundary", pattern: "relativePath", examples: ["src/main.ts"],
    limits: [folLimit("boundaryRuleCount", L.boundaryRuleCount, "count", "境界まわりの規則の件数")],
    fields: [] },
  { id: "boundary.realpathAndParent", title: "実体も境界内と新規の親確認",
    description: "既にある対象は実体（realpath）もワークスペース内にあることを確認し、シンボリックリンクで外へ出る読み書きは拒否する。まだ無いファイルへの書き込みは親フォルダーが既にあり、その実体が境界内にある場合だけ受け付け、親フォルダーの作成はしない",
    category: "boundary", pattern: "realpath", examples: [],
    limits: [], fields: [] },
  { id: "boundary.workspaceRequired", title: "ワークスペースが必要",
    description: "読み書きと一覧はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。この情報では割り当て有無だけを返す",
    category: "boundary", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "read.existingFile", title: "既にあるファイルだけを読む",
    description: "読み取りは既にある通常ファイルだけを対象とし、フォルダーや存在しないパスは拒否する。本文は読み取りAPIでのみ返し、この情報では返さない",
    category: "read", pattern: "workspace.readFile", examples: [],
    limits: [folLimit("readRuleCount", L.readRuleCount, "count", "読み取りまわりの規則の件数")],
    fields: [] },
  { id: "read.size", title: "読み取りの大きさ上限",
    description: "上限バイトを超えるファイルは読み込まずに拒否する。大きさは読み込む前に確認し、部分的に読み込むことはない",
    category: "read", pattern: null, examples: [],
    limits: [folLimit("readFileBytes", L.readFileBytes, "bytes", "読み取れるファイルの大きさ")],
    fields: [{ name: "readFileBytes", required: true, description: "この拡張が読み取れるファイルの大きさ上限" }] },
  { id: "read.encoding", title: "UTF-8として読む",
    description: "ファイルは UTF-8 の文字列として読み取る。バイナリの読み取りは提供しない",
    category: "read", pattern: "utf8", examples: [],
    limits: [], fields: [] },
  { id: "write.size", title: "書き込みの大きさ上限",
    description: "書き込む内容は上限文字までで、UTF-8 バイト数でも上限を超える内容は拒否する。超えた内容を切り詰めて書くことはない",
    category: "write", pattern: "workspace.writeFile", examples: [],
    limits: [folLimit("writeChars", L.writeChars, "chars", "書き込める内容の文字数"),
      folLimit("writeBytes", L.writeBytes, "bytes", "書き込める内容の UTF-8 バイト数"),
      folLimit("writeRuleCount", L.writeRuleCount, "count", "書き込みまわりの規則の件数")],
    fields: [{ name: "writeChars", required: true, description: "この拡張が書き込める内容の文字数上限" },
      { name: "writeBytes", required: true, description: "この拡張が書き込める内容のバイト数上限" }] },
  { id: "write.atomic", title: "原子的な置き換え",
    description: "書き込みは同じフォルダーの一時ファイルへ書いてから置き換え、途中で失敗した一時ファイルは片付ける。追記は提供せず、内容全体を置き換える",
    category: "write", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "write.encodingAndSaveEvent", title: "UTF-8として書き保存イベントを知らせる",
    description: "内容は UTF-8 の文字列として書き込む。バイナリの書き込みは提供しない。書き込みが成功すると保存イベント（相対パスのみ）を同じウィンドウの購読中の拡張へ知らせ、本文や絶対パスは含めない",
    category: "write", pattern: "utf8 / didSaveTextDocument", examples: [],
    limits: [], fields: [] },
  { id: "list.limit", title: "一覧の件数と深さの上限",
    description: "ファイル一覧は上限件数までを返し、上限の深さより下へは降りていかない。相対パスだけを返し、本文や絶対パスは含めない",
    category: "list", pattern: "workspace.listFiles", examples: [],
    limits: [folLimit("listFiles", L.listFiles, "count", "一覧で返すファイル"),
      folLimit("walkDepth", L.walkDepth, "count", "一覧で降りていく深さ"),
      folLimit("listRuleCount", L.listRuleCount, "count", "一覧まわりの規則の件数")],
    fields: [{ name: "listFiles", required: true, description: "この拡張が一覧で返せるファイルの件数上限" },
      { name: "walkDepth", required: true, description: "この拡張が一覧で降りていける深さ上限" }] },
  { id: "list.exclusions", title: "一覧の除外規則",
    description: "隠しファイルと隠しフォルダー、および依存・生成物のフォルダーの中は一覧に含めない。読めないフォルダーや壊れたシンボリックリンクは読み飛ばす",
    category: "list", pattern: null,
    examples: [...FILE_OPERATION_SKIPPED_DIRS],
    limits: [folLimit("skippedDirCount", L.skippedDirCount, "count", "一覧で降りていかないフォルダー")],
    fields: [] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [folLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      folLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "fileOperationLimitInfo.getAll(options?)",
    examples: [],
    limits: [folLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      folLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "access.isolation", title: "本文と場所の分離",
    description: "ファイルの本文・絶対パス・ワークスペースの場所はこの情報では返さず、他の拡張の読み書き状態も返さない。返るのは規則とこの拡張自身の可否・上限だけ",
    category: "access", pattern: null, examples: [],
    limits: [folLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数")],
    fields: [] },
  { id: "access.capabilityGate", title: "権限ごとの分離",
    description: "読み取りと一覧には workspace.read、書き込みには workspace.write の宣言が必要で、この参照は workbench.fileOperationLimitInfo とは分離した権限ゲートにし、ファイル操作の情報の参照（workbench.fileOperationInfo）や保存制限の情報の参照（workbench.storageLimitInfo）とも分離する。削除・名前変更・フォルダー作成・追記・バイナリの読み書きは提供しない",
    category: "access", pattern: "workspace.read / workspace.write", examples: [],
    limits: [folLimit("ruleCount", L.ruleCount, "count", "ファイル操作まわりの規則の件数"),
      folLimit("categoryCount", L.categoryCount, "count", "ファイル操作まわりの分類の件数"),
      folLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseFileOperationInfo", required: true, description: "この拡張が workbench.fileOperationInfo を宣言しているか" },
      { name: "canUseFileOperationLimitInfo", required: true, description: "この拡張が workbench.fileOperationLimitInfo を宣言しているか" },
      { name: "canRead", required: true, description: "この拡張が workspace.read を宣言しているか" },
      { name: "canWrite", required: true, description: "この拡張が workspace.write を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.readOnly", title: "参照のみで境界と上限は変更できない",
    description: "この情報は参照のみで、境界・上限・権限の変更はできない。境界と上限の検証はすべて Main 側で行い、拡張側の申告だけで通すことはない。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "ready", required: true, description: "activate が完了して実行可能か" }] },
];

/** 💡 IDからファイル操作制限まわりの規則を取り出す。未知のIDは null。 */
export function fileOperationLimitRuleForId(
  id: string,
): FileOperationLimitRuleInfo | null {
  return FILE_OPERATION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
