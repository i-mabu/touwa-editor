// 🎨 テーマ・アイコン制限まわりの規則と上限の正本。
// 💡 上限はテーマ・アイコンまわりの規則と上限、
// 💡 ワークベンチ操作、権限カタログの正本と同じ値を参照して、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで上限は変更できず、テーマ・アイコンの id・表示名・
// 💡 色・グリフ・対応付け・他の拡張の状態は返さない。
// 💡 テーマ・アイコンの情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import {
  THEME_ICON_LIMITS,
  THEME_ICON_RULES,
} from "./theme-icon-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 テーマ・アイコン制限まわりの上限値。Main 側も同じ値を参照する。 */
export const THEME_ICON_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  themeRuleCount: 5,
  iconRuleCount: 4,
  registrationRuleCount: 2,
  conflictRuleCount: 2,
  lifecycleRuleCount: 1,
  accessRuleCount: 2,
  themeIconInfoRuleCount: THEME_ICON_RULES.length,
  builtinColorThemes: THEME_ICON_LIMITS.builtinColorThemes,
  builtinIconThemes: THEME_ICON_LIMITS.builtinIconThemes,
  colorSchemeValues: THEME_ICON_LIMITS.colorSchemeValues,
  monacoBaseValues: THEME_ICON_LIMITS.monacoBaseValues,
  themeRegistrationsPerExtension:
    THEME_ICON_LIMITS.themeRegistrationsPerExtension,
  themesPerRegistration: THEME_ICON_LIMITS.themesPerRegistration,
  themesPerExtension: THEME_ICON_LIMITS.themesPerExtension,
  themeIdChars: THEME_ICON_LIMITS.themeIdChars,
  themeLabelChars: THEME_ICON_LIMITS.themeLabelChars,
  themeColorKeys: THEME_ICON_LIMITS.themeColorKeys,
  requiredThemeColorKeys: THEME_ICON_LIMITS.requiredThemeColorKeys,
  editorColorKeys: THEME_ICON_LIMITS.editorColorKeys,
  tokenColorsPerTheme: THEME_ICON_LIMITS.tokenColorsPerTheme,
  tokenChars: THEME_ICON_LIMITS.tokenChars,
  fontStyleValues: THEME_ICON_LIMITS.fontStyleValues,
  iconThemeRegistrationsPerExtension:
    THEME_ICON_LIMITS.iconThemeRegistrationsPerExtension,
  iconThemesPerRegistration:
    THEME_ICON_LIMITS.iconThemesPerRegistration,
  iconThemesPerExtension: THEME_ICON_LIMITS.iconThemesPerExtension,
  iconsPerTheme: THEME_ICON_LIMITS.iconsPerTheme,
  iconIdChars: THEME_ICON_LIMITS.iconIdChars,
  iconLabelChars: THEME_ICON_LIMITS.iconLabelChars,
  iconGlyphCodePoints: THEME_ICON_LIMITS.iconGlyphCodePoints,
  iconAssociations: THEME_ICON_LIMITS.iconAssociations,
  iconExtensionChars: THEME_ICON_LIMITS.iconExtensionChars,
  iconFileNameChars: THEME_ICON_LIMITS.iconFileNameChars,
  defaultIconsPerKind: THEME_ICON_LIMITS.defaultIconsPerKind,
  resourceFields: THEME_ICON_LIMITS.resourceFields,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 テーマ・アイコン制限まわりの分類。 */
export type ThemeIconLimitCategoryId =
  | "theme" | "icon" | "registration" | "conflict"
  | "lifecycle" | "access";

/** 💡 テーマ・アイコン制限まわりの分類の一覧と説明。 */
export const THEME_ICON_LIMIT_CATEGORY_VALUES: readonly {
  id: ThemeIconLimitCategoryId; description: string;
}[] = [
  { id: "theme", description: "カラーテーマの項目・色・トークン色の上限の扱い" },
  { id: "icon", description: "ファイルアイコンの項目・グリフ・対応付けの上限の扱い" },
  { id: "registration", description: "登録件数・破棄・所有の扱い" },
  { id: "conflict", description: "名前空間化と重なりの扱い" },
  { id: "lifecycle", description: "無効化・終了時の片付けの扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 テーマ・アイコン制限まわりの上限1件。単位は count / chars / ms。 */
export interface ThemeIconLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 テーマ・アイコン制限まわりの規則1件の公開情報。 */
export interface ThemeIconLimitRuleInfo {
  id: string; title: string; description: string;
  category: ThemeIconLimitCategoryId; pattern: string | null;
  examples: string[]; limits: ThemeIconLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 テーマ・アイコン制限まわりの規則が持つ項目。 */
export const THEME_ICON_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（theme / icon / registration / conflict / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function tilLimit(name: string, value: number,
  unit: ThemeIconLimitLimitInfo["unit"],
  description: string): ThemeIconLimitLimitInfo {
  return { name, value, unit, description };
}
const L = THEME_ICON_LIMIT_LIMITS;

/** 💡 テーマ・アイコン制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const THEME_ICON_LIMIT_RULES:
  readonly ThemeIconLimitRuleInfo[] = [
  { id: "theme.idLabel", title: "テーマの id と label の上限",
    description: "カラーテーマの id は小文字英数字から始まる上限文字までの識別子だけを受け付け、label は上限文字へ整えたうえで空の指定を拒否する。id と表示名はこの情報へ返さない",
    category: "theme", pattern: "id / label", examples: [],
    limits: [tilLimit("themeIdChars", L.themeIdChars, "chars", "カラーテーマの id の長さ"),
      tilLimit("themeLabelChars", L.themeLabelChars, "chars", "カラーテーマの label の長さ"),
      tilLimit("themeRuleCount", L.themeRuleCount, "count", "テーマまわりの規則の件数")],
    fields: [] },
  { id: "theme.schemeBase", title: "配色の向きと土台の上限",
    description: "colorScheme は dark（既定）または light、monacoBase は vs / vs-dark / hc-black だけを受け付け、配色の向きと合わない土台の組み合わせは拒否する",
    category: "theme", pattern: "colorScheme / monacoBase",
    examples: ["dark", "vs-dark"],
    limits: [tilLimit("colorSchemeValues", L.colorSchemeValues, "count", "colorScheme に指定できる値の件数"),
      tilLimit("monacoBaseValues", L.monacoBaseValues, "count", "monacoBase に指定できる値の件数")],
    fields: [] },
  { id: "theme.colors", title: "画面色の上限",
    description: "colors は許可キーだけの対応表を受け付け、必須キーが欠ける指定と許可キー数を超える指定は拒否する。色は16進表記だけを受け付け、任意CSSと色の値はこの情報へ返さない",
    category: "theme", pattern: "colors", examples: [],
    limits: [tilLimit("themeColorKeys", L.themeColorKeys, "count", "画面色の許可キー"),
      tilLimit("requiredThemeColorKeys", L.requiredThemeColorKeys, "count", "画面色の必須キー")],
    fields: [] },
  { id: "theme.editorColors", title: "エディタ色の上限",
    description: "editorColors は許可キーだけの対応表を受け付け、未知のキーと許可キー数を超える指定は拒否する。色は16進表記だけを受け付け、色の値はこの情報へ返さない",
    category: "theme", pattern: "editorColors", examples: [],
    limits: [tilLimit("editorColorKeys", L.editorColorKeys, "count", "エディタ色の許可キー")],
    fields: [] },
  { id: "theme.tokenColors", title: "トークン色の上限",
    description: "tokenColors は上限件数までで、各項目は上限文字までの token と foreground / background / fontStyle のいずれかが必要。fontStyle は決められた語の重ならない組み合わせだけを受け付け、色は16進表記だけを受け付ける",
    category: "theme", pattern: "tokenColors", examples: ["italic"],
    limits: [tilLimit("tokenColorsPerTheme", L.tokenColorsPerTheme, "count", "テーマ1件のトークン色"),
      tilLimit("tokenChars", L.tokenChars, "chars", "トークン色の token の長さ"),
      tilLimit("fontStyleValues", L.fontStyleValues, "count", "fontStyle に指定できる語の件数")],
    fields: [] },
  { id: "icon.idLabel", title: "アイコンテーマとアイコンの id と label の上限",
    description: "アイコンテーマとアイコンの id は小文字英数字から始まる上限文字までの識別子だけを受け付け、label は上限文字へ整えたうえで空の指定を拒否する。アイコンの label 省略時は id を使い、id と表示名はこの情報へ返さない",
    category: "icon", pattern: "id / label", examples: [],
    limits: [tilLimit("iconIdChars", L.iconIdChars, "chars", "アイコンの id の長さ"),
      tilLimit("iconLabelChars", L.iconLabelChars, "chars", "アイコンの label の長さ"),
      tilLimit("iconRuleCount", L.iconRuleCount, "count", "アイコンまわりの規則の件数")],
    fields: [] },
  { id: "icon.glyphColor", title: "グリフと色の上限",
    description: "glyph は上限コードポイントまでの短い文字列だけを受け付け、制御文字とHTML等に使える記号を含む指定は拒否する。color は16進表記だけを受け付け、画像・SVGとグリフ・色の値はこの情報へ返さない",
    category: "icon", pattern: "glyph / color", examples: [],
    limits: [tilLimit("iconGlyphCodePoints", L.iconGlyphCodePoints, "count", "アイコンの glyph のコードポイント数")],
    fields: [] },
  { id: "icon.associations", title: "対応付けの上限",
    description: "extensions / fileNames / languages は各上限件数までで、拡張子は正規化後の形式、ファイル名は区切りと制御文字を含まない上限文字以内、言語は言語IDの形式だけを受け付け、同じ種類の重なりは拒否する。対応付けはこの情報へ返さない",
    category: "icon", pattern: "extensions / fileNames / languages", examples: [],
    limits: [tilLimit("iconAssociations", L.iconAssociations, "count", "アイコン1件の対応付け（種類ごと）"),
      tilLimit("iconExtensionChars", L.iconExtensionChars, "chars", "アイコンの extensions 1件の長さ"),
      tilLimit("iconFileNameChars", L.iconFileNameChars, "chars", "アイコンの fileNames 1件の長さ")],
    fields: [] },
  { id: "icon.defaults", title: "既定アイコンとフォルダーの上限",
    description: "既定ファイルアイコンと既定フォルダーアイコンはテーマごとに各上限件数までで、既定ファイルは folder にできず、既定フォルダーには folder: true が必要。folder / defaultFile / defaultFolder は真偽値だけを受け付ける",
    category: "icon", pattern: "folder / defaultFile / defaultFolder", examples: [],
    limits: [tilLimit("defaultIconsPerKind", L.defaultIconsPerKind, "count", "テーマ1件の既定アイコン（種類ごと）"),
      tilLimit("iconsPerTheme", L.iconsPerTheme, "count", "アイコンテーマ1件のアイコン")],
    fields: [] },
  { id: "registration.counts", title: "登録件数の上限",
    description: "カラーテーマとアイコンテーマは登録の回数、1回の登録の件数、拡張ごとの合計件数にそれぞれ上限があり、超える登録は拒否する。この情報では現在の件数と残り件数だけを返す",
    category: "registration", pattern: null, examples: [],
    limits: [tilLimit("themeRegistrationsPerExtension", L.themeRegistrationsPerExtension, "count", "カラーテーマ登録の回数（拡張ごと）"),
      tilLimit("themesPerRegistration", L.themesPerRegistration, "count", "カラーテーマ1回の登録の件数"),
      tilLimit("themesPerExtension", L.themesPerExtension, "count", "カラーテーマの合計件数（拡張ごと）"),
      tilLimit("iconThemeRegistrationsPerExtension", L.iconThemeRegistrationsPerExtension, "count", "アイコンテーマ登録の回数（拡張ごと）"),
      tilLimit("iconThemesPerRegistration", L.iconThemesPerRegistration, "count", "アイコンテーマ1回の登録の件数"),
      tilLimit("iconThemesPerExtension", L.iconThemesPerExtension, "count", "アイコンテーマの合計件数（拡張ごと）"),
      tilLimit("registrationRuleCount", L.registrationRuleCount, "count", "登録まわりの規則の件数")],
    fields: [
      { name: "colorThemeRegistrationCount", required: true, description: "この拡張のカラーテーマ登録の回数" },
      { name: "colorThemeCount", required: true, description: "この拡張が登録したカラーテーマの件数" },
      { name: "iconThemeRegistrationCount", required: true, description: "この拡張のアイコンテーマ登録の回数" },
      { name: "iconThemeCount", required: true, description: "この拡張が登録したアイコンテーマの件数" },
      { name: "iconCount", required: true, description: "この拡張が登録したアイコンの合計件数" }] },
  { id: "registration.dispose", title: "登録の破棄と所有",
    description: "登録時に返る dispose で自分の登録だけを取り消せる。他の拡張の登録は取り消せず、取り消したテーマとアイコンテーマは使えなくなる",
    category: "registration", pattern: "dispose()", examples: [], limits: [], fields: [] },
  { id: "conflict.namespace", title: "名前空間化",
    description: "テーマIDは Main がスコープと拡張IDで名前空間化するため、別の拡張と同じローカルIDでも衝突しない。組み込みテーマは拡張の登録で上書きできない",
    category: "conflict", pattern: null, examples: [],
    limits: [tilLimit("builtinColorThemes", L.builtinColorThemes, "count", "組み込みカラーテーマの件数"),
      tilLimit("builtinIconThemes", L.builtinIconThemes, "count", "組み込みアイコンテーマの件数"),
      tilLimit("conflictRuleCount", L.conflictRuleCount, "count", "競合まわりの規則の件数")],
    fields: [
      { name: "builtinColorThemeCount", required: true, description: "組み込みカラーテーマの件数" },
      { name: "builtinIconThemeCount", required: true, description: "組み込みアイコンテーマの件数" }] },
  { id: "conflict.duplicates", title: "同じ拡張内での重なり",
    description: "同じ拡張内ではカラーテーマ・アイコンテーマの id の重なりを拒否し、同じアイコンテーマ内ではアイコンの id と対応付けの重なりを拒否する",
    category: "conflict", pattern: null, examples: [], limits: [], fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると登録済みのカラーテーマとアイコンテーマはすべて消え、再度有効化したときに activate で登録し直す必要がある。選択中の拡張が無効な間は組み込み表示へ戻り、保存値は保持される",
    category: "lifecycle", pattern: null, examples: [],
    limits: [tilLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・片付けまわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "カラーテーマの登録には themes、アイコンテーマの登録には icons の宣言が必要で、この参照は workbench.themeIconLimitInfo とは分離した権限ゲートにし、テーマ・アイコンの情報の参照（workbench.themeIconInfo）とも分離する。テーマ・アイコンの id・表示名・色・グリフ・対応付け・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、登録の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "themes / icons", examples: [],
    limits: [tilLimit("ruleCount", L.ruleCount, "count", "テーマ・アイコン制限まわりの規則の件数"),
      tilLimit("categoryCount", L.categoryCount, "count", "テーマ・アイコン制限まわりの分類の件数"),
      tilLimit("themeIconInfoRuleCount", L.themeIconInfoRuleCount, "count", "テーマ・アイコンまわりの規則の件数"),
      tilLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      tilLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      tilLimit("resourceFields", L.resourceFields, "count", "拒否する外部リソース指定の項目"),
      tilLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      tilLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      tilLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      tilLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseThemeIconInfo", required: true, description: "この拡張が workbench.themeIconInfo を宣言しているか" },
      { name: "canUseThemeIconLimitInfo", required: true, description: "この拡張が workbench.themeIconLimitInfo を宣言しているか" },
      { name: "canRegisterColorThemes", required: true, description: "この拡張が themes を宣言しているか" },
      { name: "canRegisterIconThemes", required: true, description: "この拡張が icons を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "カラーテーマとアイコンテーマの登録は拡張ごとに分離し、外部リソースや任意CSSにつながる指定と未知のフィールドは黙って無視せず拒否する。登録の検証はすべて Main 側で行い、この情報では件数と利用可否だけを返し、テーマ・アイコンの id・表示名・色・グリフ・対応付け・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからテーマ・アイコン制限まわりの規則を取り出す。未知のIDは null。 */
export function themeIconLimitRuleForId(
  id: string,
): ThemeIconLimitRuleInfo | null {
  return THEME_ICON_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
