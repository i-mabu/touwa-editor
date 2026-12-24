// 🧩 拡張のファイル操作制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側の読み書き・一覧も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで制限は変更できず、絶対パスや本文は返さない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 ファイル操作制限まわりの上限値。Main 側も同じ値を参照する。 */
export const FILE_OPERATION_LIMITS = {
  readFileBytes: 20_000_000,
  writeChars: 2_000_000,
  writeBytes: 20_000_000,
  listFiles: 2_000,
  walkDepth: 12,
} as const;

/** 💡 一覧で降りていかないフォルダー名。Main 側も同じ値を参照する。 */
export const FILE_OPERATION_SKIPPED_DIRS: readonly string[] = [
  ".git",
  "node_modules",
  "out",
  "dist",
  "release",
  ".touwa",
];

/** 💡 ファイル操作制限まわりの分類。 */
export type FileOperationCategoryId =
  | "boundary"
  | "read"
  | "write"
  | "list"
  | "access";

/** 💡 ファイル操作制限まわりの分類の一覧と説明。 */
export const FILE_OPERATION_CATEGORY_VALUES: readonly {
  id: FileOperationCategoryId;
  description: string;
}[] = [
  { id: "boundary", description: "相対パス・シンボリックリンク・ワークスペース境界の扱い" },
  { id: "read", description: "ファイル読み取りの対象・大きさ・文字コードの扱い" },
  { id: "write", description: "ファイル書き込みの対象・大きさ・置き換えの扱い" },
  { id: "list", description: "ファイル一覧の件数・深さ・除外の扱い" },
  { id: "access", description: "権限の分離と提供していない操作の扱い" },
];

/** 💡 ファイル操作制限まわりの上限1件。単位は count / chars / bytes。 */
export interface FileOperationLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "bytes";
  description: string;
}

/** 💡 ファイル操作制限まわりの規則1件の公開情報。 */
export interface FileOperationRuleInfo {
  id: string;
  title: string;
  description: string;
  category: FileOperationCategoryId;
  pattern: string | null;
  examples: string[];
  limits: FileOperationLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ファイル操作制限まわりの規則が持つ項目。 */
export const FILE_OPERATION_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（boundary / read / write / list / access）",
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
  unit: FileOperationLimitInfo["unit"],
  description: string,
): FileOperationLimitInfo {
  return { name, value, unit, description };
}

/** 💡 ファイル操作制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const FILE_OPERATION_RULES: readonly FileOperationRuleInfo[] = [
  {
    id: "boundary.relativePath",
    title: "相対パスだけを受け付ける",
    description:
      "読み書きの対象はワークスペースからの相対パスだけを受け付け、絶対パス・空のパス・NUL文字を含むパス・ワークスペースの外へ出るパスは拒否する",
    category: "boundary",
    pattern: "relativePath",
    examples: ["src/main.ts"],
    limits: [],
    fields: [],
  },
  {
    id: "boundary.symlink",
    title: "シンボリックリンクの実体も境界内",
    description:
      "既にある対象は実体（realpath）もワークスペース内にあることを確認し、シンボリックリンクで外へ出る読み書きは拒否する",
    category: "boundary",
    pattern: "realpath",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "boundary.newFileParent",
    title: "新規ファイルは親フォルダーを確認",
    description:
      "まだ無いファイルへの書き込みは親フォルダーが既にあり、その実体がワークスペース内にある場合だけ受け付ける。親フォルダーの作成はしない",
    category: "boundary",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "boundary.workspaceRequired",
    title: "ワークスペースが必要",
    description:
      "読み書きと一覧はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。ワークスペースの場所そのものは返さない",
    category: "boundary",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" },
    ],
  },
  {
    id: "read.existingFile",
    title: "既にあるファイルだけを読む",
    description:
      "読み取りは既にある通常ファイルだけを対象とし、フォルダーや存在しないパスは拒否する。本文は読み取りAPIでのみ返し、この情報APIでは返さない",
    category: "read",
    pattern: "workspace.readFile",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "read.size",
    title: "読み取りの大きさ上限",
    description:
      "上限バイトを超えるファイルは読み込まずに拒否する。大きさは読み込む前に確認する",
    category: "read",
    pattern: null,
    examples: [],
    limits: [
      limit("readFileBytes", FILE_OPERATION_LIMITS.readFileBytes, "bytes", "読み取れるファイルの大きさ"),
    ],
    fields: [],
  },
  {
    id: "read.encoding",
    title: "UTF-8として読む",
    description:
      "ファイルは UTF-8 の文字列として読み取る。バイナリの読み取りは提供しない",
    category: "read",
    pattern: "utf8",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "write.size",
    title: "書き込みの大きさ上限",
    description:
      "書き込む内容は上限文字までで、UTF-8 バイト数でも上限を超える内容は拒否する",
    category: "write",
    pattern: "workspace.writeFile",
    examples: [],
    limits: [
      limit("writeChars", FILE_OPERATION_LIMITS.writeChars, "chars", "書き込める内容の文字数"),
      limit("writeBytes", FILE_OPERATION_LIMITS.writeBytes, "bytes", "書き込める内容の UTF-8 バイト数"),
    ],
    fields: [],
  },
  {
    id: "write.atomic",
    title: "原子的な置き換え",
    description:
      "書き込みは同じフォルダーの一時ファイルへ書いてから置き換え、途中で失敗した一時ファイルは片付ける。追記は提供せず、内容全体を置き換える",
    category: "write",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "write.encoding",
    title: "UTF-8として書く",
    description:
      "内容は UTF-8 の文字列として書き込む。バイナリの書き込みは提供しない",
    category: "write",
    pattern: "utf8",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "write.saveEvent",
    title: "書き込み後の保存イベント",
    description:
      "書き込みが成功すると保存イベント（相対パスのみ）を同じウィンドウの購読中の拡張へ知らせる。本文や絶対パスは含めない",
    category: "write",
    pattern: "didSaveTextDocument",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "list.limit",
    title: "一覧の件数と深さの上限",
    description:
      "ファイル一覧は上限件数までを返し、上限の深さより下へは降りていかない。相対パスだけを返し、本文や絶対パスは含めない",
    category: "list",
    pattern: "workspace.listFiles",
    examples: [],
    limits: [
      limit("listFiles", FILE_OPERATION_LIMITS.listFiles, "count", "一覧で返すファイル"),
      limit("walkDepth", FILE_OPERATION_LIMITS.walkDepth, "count", "一覧で降りていく深さ"),
    ],
    fields: [],
  },
  {
    id: "list.exclusions",
    title: "一覧の除外規則",
    description:
      "隠しファイルと隠しフォルダー、および依存・生成物のフォルダー（.git / node_modules / out / dist / release / .touwa）の中は一覧に含めない。読めないフォルダーや壊れたシンボリックリンクは読み飛ばす",
    category: "list",
    pattern: null,
    examples: [...FILE_OPERATION_SKIPPED_DIRS],
    limits: [],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離",
    description:
      "読み取りと一覧には workspace.read、書き込みには workspace.write の宣言が必要で、この情報の参照は workbench.fileOperationInfo とは分離した権限ゲートにする",
    category: "access",
    pattern: "workspace.read / workspace.write",
    examples: [],
    limits: [],
    fields: [
      { name: "canRead", required: true, description: "この拡張が workspace.read を宣言しているか" },
      { name: "canWrite", required: true, description: "この拡張が workspace.write を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" },
    ],
  },
  {
    id: "access.unavailableOperations",
    title: "提供していない操作",
    description:
      "拡張APIでは削除・名前変更・フォルダー作成・追記・バイナリの読み書きは提供しない。できるのは境界内の読み取り・全体の書き込み・一覧だけ",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.validation",
    title: "Main側での境界検証",
    description:
      "境界と上限の検証はすべて Main 側で行い、拡張側の申告だけで通すことはない。検証を通らない操作は失敗として知らせ、部分的に実行しない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
    ],
  },
];

/** 💡 IDからファイル操作制限まわりの規則を取り出す。未知のIDは null。 */
export function fileOperationRuleForId(
  id: string,
): FileOperationRuleInfo | null {
  return FILE_OPERATION_RULES.find((rule) => rule.id === id) ?? null;
}
