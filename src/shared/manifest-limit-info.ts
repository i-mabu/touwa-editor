// 🧩 宣言制限まわりの規則と上限の正本。
// 💡 上限はマニフェスト宣言の正本と宣言項目の一覧、操作頻度の正本と
// 💡 同じ値を参照して、拡張APIへ返す情報と実際の制限がずれないように
// 💡 する。参照のみで宣言は変更できず、他の拡張の状態は返さない。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import { ISOLATION_LIMITS } from "./isolation-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  MANIFEST_CATEGORY_VALUES,
  MANIFEST_DECLARATIONS,
  MANIFEST_LIMITS,
} from "./manifest-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 宣言制限まわりの上限値。Main 側も同じ値を参照する。 */
export const MANIFEST_LIMIT_LIMITS = {
  declarationCount: MANIFEST_DECLARATIONS.length,
  declarationCategoryCount: MANIFEST_CATEGORY_VALUES.length,
  requiredCount: MANIFEST_DECLARATIONS.filter(
    (item) => item.required,
  ).length,
  foldersPerLocation: MANIFEST_LIMITS.foldersPerLocation,
  manifestBytes: MANIFEST_LIMITS.manifestBytes,
  nameChars: MANIFEST_LIMITS.nameChars,
  publisherChars: MANIFEST_LIMITS.publisherChars,
  displayNameChars: MANIFEST_LIMITS.displayNameChars,
  descriptionChars: MANIFEST_LIMITS.descriptionChars,
  activationEvents: MANIFEST_LIMITS.activationEvents,
  commands: MANIFEST_LIMITS.commands,
  versionRequirementChars: MANIFEST_LIMITS.versionRequirementChars,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  entryBytes: ISOLATION_LIMITS.entryBytes,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 宣言制限まわりの分類。 */
export type ManifestLimitCategoryId =
  | "scan" | "identity" | "entry" | "declaration" | "request"
  | "lifecycle" | "access";

/** 💡 宣言制限まわりの分類の一覧と説明。 */
export const MANIFEST_LIMIT_CATEGORY_VALUES: readonly {
  id: ManifestLimitCategoryId; description: string;
}[] = [
  { id: "scan", description: "拡張フォルダーとマニフェストの読み取りの扱い" },
  { id: "identity", description: "名前・版・表示名など識別情報の制限の扱い" },
  { id: "entry", description: "入口コードと起動契機の制限の扱い" },
  { id: "declaration", description: "提供コマンド・権限・互換要件の宣言の扱い" },
  { id: "request", description: "この情報の参照の頻度と入力検証の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "参照のみであることと所有・利用可否の扱い" },
];

/** 💡 宣言制限まわりの上限1件。単位は count / chars / ms / bytes。 */
export interface ManifestLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms" | "bytes";
  description: string;
}

/** 💡 宣言制限まわりの規則1件の公開情報。 */
export interface ManifestLimitRuleInfo {
  id: string; title: string; description: string;
  category: ManifestLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ManifestLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 宣言制限まわりの規則が持つ項目。 */
export const MANIFEST_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（scan / identity / entry / declaration / request / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function mlLimit(name: string, value: number,
  unit: ManifestLimitLimitInfo["unit"],
  description: string): ManifestLimitLimitInfo {
  return { name, value, unit, description };
}
const L = MANIFEST_LIMIT_LIMITS;

/** 💡 宣言制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const MANIFEST_LIMIT_RULES:
  readonly ManifestLimitRuleInfo[] = [
  { id: "scan.folders", title: "場所ごとに読む拡張フォルダー",
    description: "利用者用とワークスペース用の場所ごとに、名前順で上限件数までの拡張フォルダーだけを読み取る。上限を超えたフォルダーは読み取らず、場所が無い場合は空として扱う",
    category: "scan", pattern: null, examples: [],
    limits: [mlLimit("foldersPerLocation", L.foldersPerLocation, "count", "場所ごとに読む拡張フォルダー")],
    fields: [] },
  { id: "scan.manifestBytes", title: "マニフェストの大きさ",
    description: "package.json は上限バイトを超えると大きすぎるものとして読み飛ばし、その拡張は検出結果へ入らない。壊れたフォルダーがあっても残りの読み取りは止まらない",
    category: "scan", pattern: "package.json", examples: [],
    limits: [mlLimit("manifestBytes", L.manifestBytes, "bytes", "マニフェストの大きさ")],
    fields: [] },
  { id: "scan.jsonShape", title: "JSONと形の扱い",
    description: "package.json が見つからない、JSONとして読めない、オブジェクトでない場合はそのフォルダーだけをエラーとして報告し、他の拡張の検出は続ける。未知のキーは宣言として扱わない",
    category: "scan", pattern: null, examples: [],
    limits: [mlLimit("declarationCount", L.declarationCount, "count", "宣言項目の件数"),
      mlLimit("declarationCategoryCount", L.declarationCategoryCount, "count", "宣言項目の分類の件数"),
      mlLimit("requiredCount", L.requiredCount, "count", "必須の宣言項目の件数")],
    fields: [{ name: "declarationCount", required: true, description: "宣言項目の件数" }] },
  { id: "identity.nameVersion", title: "名前と版は必須",
    description: "name は英数字で始まり英数字・ハイフン・ドット・アンダースコアだけで上限文字以内、version は数値3つをドットで区切る x.y.z 形式が必須で、どちらか不正ならマニフェスト自体を拒否する",
    category: "identity", pattern: "\"name\": \"my-ext\", \"version\": \"1.0.0\"",
    examples: [],
    limits: [mlLimit("nameChars", L.nameChars, "chars", "名前の文字数")],
    fields: [] },
  { id: "identity.publisherDisplay", title: "発行者と表示名",
    description: "publisher と displayName は任意で、それぞれ上限文字以内の文字列だけを受け付け、不正ならマニフェスト自体を拒否する。拡張IDは publisher がある場合だけ publisher.name になり、表示名が無い場合は name を使う",
    category: "identity", pattern: null, examples: [],
    limits: [mlLimit("publisherChars", L.publisherChars, "chars", "発行者の文字数"),
      mlLimit("displayNameChars", L.displayNameChars, "chars", "表示名の文字数")],
    fields: [] },
  { id: "identity.description", title: "説明文の切り取り",
    description: "description は上限文字を超えた分を切り取って保持し、文字列でない場合は空として扱う。切り取りでマニフェスト自体が拒否されることはない",
    category: "identity", pattern: null, examples: [],
    limits: [mlLimit("descriptionChars", L.descriptionChars, "chars", "説明文の文字数")],
    fields: [] },
  { id: "entry.main", title: "入口コードの制限",
    description: "main は検出だけなら任意だが実行には必要で、拡張フォルダー内の .js / .cjs ファイルへの相対パスだけを受け付ける。実パスで解決してフォルダーの外を指す入口は拒否し、入口ファイル自体にも上限バイトがある",
    category: "entry", pattern: "\"main\": \"main.js\"", examples: [],
    limits: [mlLimit("entryBytes", L.entryBytes, "bytes", "入口ファイルの大きさ")],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "entry.activationEvents", title: "起動契機の切り取り",
    description: "activationEvents は文字列の要素だけを上限件数まで保持し、超えた分と文字列でない要素は読み飛ばす。一覧でない場合は宣言なしとして扱い、起動契機の宣言だけで拡張が実行されることはない",
    category: "entry", pattern: null, examples: [],
    limits: [mlLimit("activationEvents", L.activationEvents, "count", "起動契機の件数")],
    fields: [{ name: "activationEventCount", required: true, description: "この拡張が宣言した起動契機の件数" }] },
  { id: "declaration.commands", title: "提供コマンドの上限",
    description: "contributes.commands は command と title がどちらも文字列の要素だけを上限件数まで保持し、形の違う要素は読み飛ばす。登録できるのはここで宣言したコマンドだけで、宣言していないコマンドは登録できない",
    category: "declaration",
    pattern: "\"contributes\": { \"commands\": [...] }", examples: [],
    limits: [mlLimit("commands", L.commands, "count", "提供コマンドの件数")],
    fields: [{ name: "commandCount", required: true, description: "この拡張が宣言した提供コマンドの件数" }] },
  { id: "declaration.capabilities", title: "権限宣言の扱い",
    description: "capabilities は権限カタログにある文字列だけを宣言として数え、文字列でない要素は読み飛ばす。カタログに無い権限を宣言する拡張は黙って許可されず起動もしない（fail-closed）",
    category: "declaration", pattern: "\"capabilities\": [\"commands\"]",
    examples: [],
    limits: [mlLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [{ name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "declaration.compatibility", title: "互換要件の制限",
    description: "engines.touwa と apiVersion は上限文字以内のバージョン範囲だけを受け付け、空白だけの指定は未指定として扱う。engines がオブジェクトでない場合や要件が不正な場合はマニフェスト自体を拒否し、満たさない拡張は起動しない",
    category: "declaration", pattern: "\"apiVersion\": \"^1.61.0\"",
    examples: [],
    limits: [mlLimit("versionRequirementChars", L.versionRequirementChars, "chars", "互換要件の文字数")],
    fields: [] },
  { id: "request.frequency", title: "参照の頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [mlLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      mlLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "manifestLimitInfo.getAll(options?)",
    examples: [],
    limits: [mlLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      mlLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると頻度の記録は消え、その拡張として参照する経路も閉じる。マニフェストの宣言自体は残り、再度有効化すれば同じ宣言で検証される",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" },
      { name: "running", required: true, description: "この拡張のホストが実行中か" }] },
  { id: "access.selfOnly", title: "自身の件数だけを返す",
    description: "この情報ではこの拡張自身の宣言件数だけを返し、宣言した値そのもの・入口の場所・他の拡張の宣言や状態は返さない。この参照は workbench.manifestLimitInfo とは分離した権限ゲートにし、宣言項目の参照（workbench.manifestInfo）とも分離する",
    category: "access",
    pattern: "workbench.manifestInfo / workbench.manifestLimitInfo",
    examples: [], limits: [],
    fields: [
      { name: "canUseManifestInfo", required: true, description: "この拡張が workbench.manifestInfo を宣言しているか" },
      { name: "canUseManifestLimitInfo", required: true, description: "この拡張が workbench.manifestLimitInfo を宣言しているか" },
      { name: "declaredCount", required: true, description: "この拡張で値が入っている宣言項目の件数" }] },
  { id: "access.readOnly", title: "参照のみで宣言は変更できない",
    description: "この情報は参照のみで、宣言や上限の変更はできない。変えるにはマニフェストを直して拡張を読み直す必要があり、操作の要求と応答は拡張ごとに分離する",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "ready", required: true, description: "この拡張のホストが起動済みか" }] },
];

/** 💡 IDから宣言制限まわりの規則を取り出す。未知のIDは null。 */
export function manifestLimitRuleForId(
  id: string,
): ManifestLimitRuleInfo | null {
  return MANIFEST_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
