// 🧩 権限制限まわりの規則と上限の正本。
// 💡 件数は権限カタログと分類の正本から数え、マニフェスト上限と操作
// 💡 頻度も既存の正本と同じ値を参照して、拡張APIへ返す情報と実際の
// 💡 制限がずれないようにする。参照のみで権限の付与・剥奪はできず、
// 💡 他の拡張の状態は返さない。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { MANIFEST_LIMITS } from "./manifest-info.ts";
import {
  PERMISSION_CATEGORY_VALUES,
  PERMISSIONS,
} from "./permission-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 権限制限まわりの上限値。Main 側も同じ値を参照する。 */
export const PERMISSION_LIMIT_LIMITS = {
  catalogCount: EXTENSION_CAPABILITIES.length,
  categoryCount: PERMISSION_CATEGORY_VALUES.length,
  namespaceCount: new Set(PERMISSIONS.map((item) => item.namespace)).size,
  workbenchCount: PERMISSIONS.filter(
    (item) => item.category === "workbench",
  ).length,
  permissionIdChars: Math.max(
    ...EXTENSION_CAPABILITIES.map((item) => item.id.length),
  ),
  descriptionChars: Math.max(
    ...EXTENSION_CAPABILITIES.map((item) => item.description.length),
  ),
  manifestBytes: MANIFEST_LIMITS.manifestBytes,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 権限制限まわりの分類。 */
export type PermissionLimitCategoryId =
  | "catalog" | "declaration" | "gate" | "request" | "lifecycle"
  | "access";

/** 💡 権限制限まわりの分類の一覧と説明。 */
export const PERMISSION_LIMIT_CATEGORY_VALUES: readonly {
  id: PermissionLimitCategoryId; description: string;
}[] = [
  { id: "catalog", description: "権限カタログの件数・分類・名前空間の扱い" },
  { id: "declaration", description: "マニフェストでの権限宣言の扱い" },
  { id: "gate", description: "権限ゲートの検証と分離の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "参照のみであることと所有・利用可否の扱い" },
];

/** 💡 権限制限まわりの上限1件。単位は count / chars / ms / bytes。 */
export interface PermissionLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms" | "bytes";
  description: string;
}

/** 💡 権限制限まわりの規則1件の公開情報。 */
export interface PermissionLimitRuleInfo {
  id: string; title: string; description: string;
  category: PermissionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: PermissionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 権限制限まわりの規則が持つ項目。 */
export const PERMISSION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（catalog / declaration / gate / request / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function plLimit(name: string, value: number,
  unit: PermissionLimitLimitInfo["unit"],
  description: string): PermissionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = PERMISSION_LIMIT_LIMITS;

/** 💡 権限制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const PERMISSION_LIMIT_RULES:
  readonly PermissionLimitRuleInfo[] = [
  { id: "catalog.count", title: "権限カタログの件数",
    description: "宣言できる権限は現在の拡張APIカタログにあるものだけに限られ、カタログ外の権限は許可しない。この情報ではカタログの件数だけを返し、権限IDの一覧は返さない",
    category: "catalog", pattern: "capabilities: [...]",
    examples: [],
    limits: [plLimit("catalogCount", L.catalogCount, "count", "権限カタログの件数"),
      plLimit("workbenchCount", L.workbenchCount, "count", "workbench 分類の権限の件数")],
    fields: [{ name: "catalogCount", required: true, description: "権限カタログの件数" }] },
  { id: "catalog.category", title: "権限の分類",
    description: "権限は提供・ワークスペース・表示・実行・保管・エディター・ワークベンチの分類に分かれ、workbench. で始まる権限はまとめてワークベンチ分類になる。分類は参照用の整理で、分類が同じでも権限同士は互いに代わりにならない",
    category: "catalog", pattern: null,
    examples: ["contribution", "workbench"],
    limits: [plLimit("categoryCount", L.categoryCount, "count", "権限の分類の件数")],
    fields: [{ name: "categoryCount", required: true, description: "権限の分類の件数" }] },
  { id: "catalog.namespace", title: "権限IDの名前空間と長さ",
    description: "権限IDの名前空間は最初の区切りまでの部分で、説明文とあわせてカタログ側で決まる。拡張側で新しい名前空間や権限IDを作る経路は無い。この情報ではIDの長さの上限だけを返す",
    category: "catalog", pattern: null, examples: [],
    limits: [plLimit("namespaceCount", L.namespaceCount, "count", "権限IDの名前空間の件数"),
      plLimit("permissionIdChars", L.permissionIdChars, "chars", "権限IDの長さ"),
      plLimit("descriptionChars", L.descriptionChars, "chars", "権限の説明の長さ")],
    fields: [{ name: "namespaceCount", required: true, description: "権限IDの名前空間の件数" }] },
  { id: "declaration.manifest", title: "権限はマニフェストで宣言する",
    description: "権限はマニフェストの capabilities へ文字列の一覧で宣言し、マニフェスト自体にも上限バイトがある。宣言していない権限は実行時に追加できず、利用者が明示的に有効化した拡張だけが実行される",
    category: "declaration", pattern: "\"capabilities\": [\"commands\"]",
    examples: [],
    limits: [plLimit("manifestBytes", L.manifestBytes, "bytes", "マニフェストの大きさ")],
    fields: [{ name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "declaration.shape", title: "宣言の形の扱い",
    description: "capabilities が一覧でない場合は宣言なしとして扱い、一覧の中の文字列でない要素は読み飛ばす。文字列の要素はカタログと完全一致するものだけを宣言として数える",
    category: "declaration", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "declaration.unknown", title: "未知の権限は起動しない",
    description: "カタログに無い権限を宣言する拡張は未知の権限として分けて報告され、黙って許可されることはなく起動もしない（fail-closed）。この情報では未知の権限名を返さない",
    category: "declaration", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "declaration.noGrant", title: "実行時の付与・剥奪はできない",
    description: "権限の付与・剥奪・変更は実行時にはできず、この情報の参照でも制限は変更できない。変えるにはマニフェストの宣言を直して拡張を読み直す必要がある",
    category: "declaration", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "gate.doubleCheck", title: "権限の二重検証",
    description: "API呼び出しは拡張ホスト側と Main 側の両方で宣言済み権限を検証し、宣言していない権限の操作は日本語エラーで拒否する。ホスト側の検証だけに頼らない",
    category: "gate", pattern: null, examples: [], limits: [],
    fields: [] },
  { id: "gate.separation", title: "権限ごとの分離",
    description: "権限は操作ごとに分離し、ある権限の宣言が別の権限の操作を許可することはない。この情報の参照も workbench.permissionLimitInfo とは分離した権限ゲートにし、権限カタログの参照（workbench.permissionInfo）とも分離する",
    category: "gate",
    pattern: "workbench.permissionInfo / workbench.permissionLimitInfo",
    examples: [], limits: [],
    fields: [
      { name: "canUsePermissionInfo", required: true, description: "この拡張が workbench.permissionInfo を宣言しているか" },
      { name: "canUsePermissionLimitInfo", required: true, description: "この拡張が workbench.permissionLimitInfo を宣言しているか" }] },
  { id: "gate.boundary", title: "権限は境界検証を置き換えない",
    description: "権限を宣言していてもワークスペース境界・実パス解決・引数の形の検証は省略されず、境界の外や不正な指定は権限の有無にかかわらず拒否する",
    category: "gate", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "gate.failClosed", title: "互換なし・無効化時は実行しない",
    description: "互換判定を満たさない拡張、未知の権限を宣言する拡張、入口が拡張フォルダーの外を指す拡張は起動せず、既定では拡張コードを実行しない。明示的に有効化された拡張だけが隔離されたホストで動く",
    category: "gate", pattern: null, examples: [], limits: [],
    fields: [{ name: "ready", required: true, description: "この拡張のホストが起動済みか" }] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [plLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      plLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "permissionLimitInfo.getAll(options?)",
    examples: [],
    limits: [plLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      plLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消え、その拡張の権限で操作する経路も閉じる。マニフェストの宣言自体は残り、再度有効化すれば同じ宣言で検証される",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
      { name: "running", required: true, description: "この拡張のホストが実行中か" }] },
  { id: "access.selfOnly", title: "自身の件数だけを返す",
    description: "この情報ではこの拡張自身の宣言件数と分類別の件数だけを返し、宣言した権限IDの一覧・他の拡張の宣言や状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [
      { name: "workbenchDeclaredCount", required: true, description: "この拡張が宣言した workbench 分類の権限の件数" },
      { name: "otherDeclaredCount", required: true, description: "この拡張が宣言した workbench 以外の権限の件数" }] },
  { id: "access.readOnly", title: "参照のみで制限は変更できない",
    description: "この情報は参照のみで、権限の付与・剥奪・上限の変更はできない。操作の要求と応答は拡張ごとに分離し、他の拡張の権限へ割り込む経路は無い",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDから権限制限まわりの規則を取り出す。未知のIDは null。 */
export function permissionLimitRuleForId(
  id: string,
): PermissionLimitRuleInfo | null {
  return PERMISSION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
