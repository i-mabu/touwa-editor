// 🎨 カラーテーマとファイルアイコンテーマの情報の正本。
// 💡 拡張APIへ渡すのは公開情報だけで、外部リソースや任意CSSに
// 💡 つながる指定は登録時と同じく受け付けない。

import { COLOR_THEMES } from "./color-themes.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 組み込みファイルアイコンテーマ1件。 */
export interface BuiltinIconThemeInfo {
  id: string;
  label: string;
}

/** 💡 本体が用意するファイルアイコンテーマ。 */
export const BUILTIN_ICON_THEMES: readonly BuiltinIconThemeInfo[] = [
  { id: "touwa-default", label: "Touwa Default" },
];

/** 💡 カラーテーマで選べる配色の向き。 */
export const COLOR_SCHEME_VALUES: readonly {
  id: "dark" | "light";
  description: string;
}[] = [
  { id: "dark", description: "暗い配色" },
  { id: "light", description: "明るい配色" },
];

/** 💡 カラーテーマが継承できる Monaco の土台。 */
export const MONACO_BASE_VALUES: readonly {
  id: "vs" | "vs-dark" | "hc-black";
  description: string;
}[] = [
  { id: "vs", description: "明るい配色の土台" },
  { id: "vs-dark", description: "暗い配色の土台" },
  { id: "hc-black", description: "ハイコントラストの土台" },
];

/** 💡 拡張カラーテーマ登録の項目。色は16進表記だけを受け付ける。 */
export const COLOR_THEME_REGISTRATION_FIELDS: readonly RegistrationFieldInfo[] =
  [
    {
      name: "id",
      required: true,
      description: "小文字英数字から始まる64文字までの識別子",
    },
    {
      name: "label",
      required: true,
      description: "表示名（64文字まで）",
    },
    {
      name: "colorScheme",
      required: false,
      description: "dark（既定）または light",
    },
    {
      name: "monacoBase",
      required: false,
      description: "vs / vs-dark / hc-black（配色の向きと合わせる）",
    },
    {
      name: "colors",
      required: true,
      description:
        "画面色の対応表（許可キーだけ、background / text / accent / editorBackground / editorForeground は必須）",
    },
    {
      name: "editorColors",
      required: false,
      description: "エディタ色の対応表（許可キーだけ）",
    },
    {
      name: "tokenColors",
      required: false,
      description: "トークン色の配列（最大100件）",
    },
  ];

/** 💡 拡張ファイルアイコンテーマ登録の項目。画像やSVGは受け付けない。 */
export const ICON_THEME_REGISTRATION_FIELDS: readonly RegistrationFieldInfo[] =
  [
    {
      name: "id",
      required: true,
      description: "小文字英数字から始まる64文字までの識別子",
    },
    {
      name: "label",
      required: true,
      description: "表示名（64文字まで）",
    },
    {
      name: "icons",
      required: true,
      description: "アイコンの配列（最大200件、短いグリフと16進色だけ）",
    },
  ];

/** 💡 組み込みファイルアイコンテーマの一覧を複製して返す。 */
export function builtinIconThemeInfos(): BuiltinIconThemeInfo[] {
  return BUILTIN_ICON_THEMES.map((theme) => ({ ...theme }));
}

// 🎨 テーマ・アイコン制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側の登録検証も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。参照のみで
// 💡 制限は変更できず、定義値・他の拡張の状態は返さない。

/** 💡 テーマで指定できる画面色。CSS変数へ直接つながるキーだけに絞る。 */
export const THEME_COLOR_KEYS: readonly string[] = [
  "background", "surface", "surfaceAlt", "surfaceRaised", "surfaceCard",
  "border", "text", "textStrong", "muted", "muted2", "faint", "accent",
  "hover", "buttonBackground", "buttonBorder", "editorBackground",
  "editorForeground", "error", "warning", "success", "info", "ignored",
  "terminalBackground", "statusBackground", "statusText", "statusHover",
  "bannerBackground", "bannerText", "variableName", "variableValue",
  "breakpoint", "pausedLine", "overlay", "shadow",
];

/** 💡 カラーテーマで必須の画面色。 */
export const REQUIRED_THEME_COLOR_KEYS: readonly string[] = [
  "background", "text", "accent", "editorBackground", "editorForeground",
];

/** 💡 Monacoへ渡せるエディタ色。未知のキーは受け付けない。 */
export const EDITOR_COLOR_KEYS: readonly string[] = [
  "editor.background", "editor.foreground",
  "editor.lineHighlightBackground", "editor.selectionBackground",
  "editor.inactiveSelectionBackground", "editor.findMatchBackground",
  "editor.findMatchHighlightBackground", "editorCursor.foreground",
  "editorLineNumber.foreground", "editorLineNumber.activeForeground",
  "editorWidget.background", "editorWidget.border",
  "editorWhitespace.foreground", "editorIndentGuide.background1",
  "editorIndentGuide.activeBackground1", "editorBracketMatch.background",
  "editorBracketMatch.border", "scrollbarSlider.background",
  "scrollbarSlider.hoverBackground", "scrollbarSlider.activeBackground",
];

/** 💡 外部リソースや任意CSSにつながる指定。黙って無視せず拒否する。 */
export const APPEARANCE_RESOURCE_FIELDS: readonly string[] = [
  "css", "url", "path", "iconPath", "image", "svg", "html", "font",
  "fontFamily", "backgroundImage", "src", "href",
];

/** 💡 テーマ・アイコン制限まわりの上限値。Main 側も同じ値を参照する。 */
export const THEME_ICON_LIMITS = {
  builtinColorThemes: COLOR_THEMES.length,
  builtinIconThemes: BUILTIN_ICON_THEMES.length,
  colorSchemeValues: COLOR_SCHEME_VALUES.length,
  monacoBaseValues: MONACO_BASE_VALUES.length,
  themeRegistrationsPerExtension: 4,
  themesPerRegistration: 20,
  themesPerExtension: 50,
  themeIdChars: 64,
  themeLabelChars: 64,
  themeColorKeys: THEME_COLOR_KEYS.length,
  requiredThemeColorKeys: REQUIRED_THEME_COLOR_KEYS.length,
  editorColorKeys: EDITOR_COLOR_KEYS.length,
  tokenColorsPerTheme: 100,
  tokenChars: 128,
  fontStyleValues: 4,
  iconThemeRegistrationsPerExtension: 4,
  iconThemesPerRegistration: 20,
  iconThemesPerExtension: 50,
  iconsPerTheme: 200,
  iconIdChars: 64,
  iconLabelChars: 64,
  iconGlyphCodePoints: 8,
  iconAssociations: 50,
  iconExtensionChars: 64,
  iconFileNameChars: 128,
  defaultIconsPerKind: 1,
  resourceFields: APPEARANCE_RESOURCE_FIELDS.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 テーマ・アイコン制限まわりの分類。 */
export type ThemeIconCategoryId =
  | "theme" | "icon" | "registration" | "conflict" | "lifecycle" | "access";

/** 💡 テーマ・アイコン制限まわりの分類の一覧と説明。 */
export const THEME_ICON_CATEGORY_VALUES: readonly {
  id: ThemeIconCategoryId; description: string;
}[] = [
  { id: "theme", description: "カラーテーマの項目と色の扱い" },
  { id: "icon", description: "ファイルアイコンの項目と対応付けの扱い" },
  { id: "registration", description: "登録件数と破棄の扱い" },
  { id: "conflict", description: "重なりと名前空間の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "権限の分離と所有・利用可否の扱い" },
];

/** 💡 テーマ・アイコン制限まわりの上限1件。単位は count / chars / ms。 */
export interface ThemeIconLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 テーマ・アイコン制限まわりの規則1件の公開情報。 */
export interface ThemeIconRuleInfo {
  id: string; title: string; description: string;
  category: ThemeIconCategoryId; pattern: string | null;
  examples: string[]; limits: ThemeIconLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 テーマ・アイコン制限まわりの規則が持つ項目。 */
export const THEME_ICON_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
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

function tiLimit(name: string, value: number,
  unit: ThemeIconLimitInfo["unit"], description: string): ThemeIconLimitInfo {
  return { name, value, unit, description };
}
const L = THEME_ICON_LIMITS;

/** 💡 テーマ・アイコン制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const THEME_ICON_RULES: readonly ThemeIconRuleInfo[] = [
  { id: "theme.idLabel", title: "テーマの id と label",
    description: "カラーテーマの id は小文字英数字から始まる上限文字までの識別子だけを受け付け、label は上限文字へ整えたうえで空の指定を拒否する。定義値は参照APIへ返さない",
    category: "theme", pattern: "id / label", examples: [],
    limits: [tiLimit("themeIdChars", L.themeIdChars, "chars", "カラーテーマの id の長さ"),
      tiLimit("themeLabelChars", L.themeLabelChars, "chars", "カラーテーマの label の長さ")],
    fields: [] },
  { id: "theme.schemeBase", title: "配色の向きと土台",
    description: "colorScheme は dark（既定）または light、monacoBase は vs / vs-dark / hc-black だけを受け付け、配色の向きと合わない土台の組み合わせは拒否する",
    category: "theme", pattern: "colorScheme / monacoBase",
    examples: ["dark", "vs-dark"],
    limits: [tiLimit("colorSchemeValues", L.colorSchemeValues, "count", "colorScheme に指定できる値の件数"),
      tiLimit("monacoBaseValues", L.monacoBaseValues, "count", "monacoBase に指定できる値の件数")],
    fields: [] },
  { id: "theme.colors", title: "画面色",
    description: "colors は許可キーだけの対応表を受け付け、必須キーが欠ける指定と許可キー数を超える指定は拒否する。色は16進表記だけを受け付け、任意CSSは受け付けない",
    category: "theme", pattern: "colors", examples: [],
    limits: [tiLimit("themeColorKeys", L.themeColorKeys, "count", "画面色の許可キー"),
      tiLimit("requiredThemeColorKeys", L.requiredThemeColorKeys, "count", "画面色の必須キー")],
    fields: [] },
  { id: "theme.editorColors", title: "エディタ色",
    description: "editorColors は許可キーだけの対応表を受け付け、未知のキーと許可キー数を超える指定は拒否する。色は16進表記だけを受け付ける",
    category: "theme", pattern: "editorColors", examples: [],
    limits: [tiLimit("editorColorKeys", L.editorColorKeys, "count", "エディタ色の許可キー")],
    fields: [] },
  { id: "theme.tokenColors", title: "トークン色",
    description: "tokenColors は上限件数までで、各項目は上限文字までの token と foreground / background / fontStyle のいずれかが必要。fontStyle は決められた語の重ならない組み合わせだけを受け付け、色は16進表記だけを受け付ける",
    category: "theme", pattern: "tokenColors", examples: ["italic"],
    limits: [tiLimit("tokenColorsPerTheme", L.tokenColorsPerTheme, "count", "テーマ1件のトークン色"),
      tiLimit("tokenChars", L.tokenChars, "chars", "トークン色の token の長さ"),
      tiLimit("fontStyleValues", L.fontStyleValues, "count", "fontStyle に指定できる語の件数")],
    fields: [] },
  { id: "icon.idLabel", title: "アイコンテーマとアイコンの id と label",
    description: "アイコンテーマとアイコンの id は小文字英数字から始まる上限文字までの識別子だけを受け付け、label は上限文字へ整えたうえで空の指定を拒否する。アイコンの label 省略時は id を使う。定義値は参照APIへ返さない",
    category: "icon", pattern: "id / label", examples: [],
    limits: [tiLimit("iconIdChars", L.iconIdChars, "chars", "アイコンの id の長さ"),
      tiLimit("iconLabelChars", L.iconLabelChars, "chars", "アイコンの label の長さ")],
    fields: [] },
  { id: "icon.glyphColor", title: "グリフと色",
    description: "glyph は上限コードポイントまでの短い文字列だけを受け付け、制御文字とHTML等に使える記号を含む指定は拒否する。color は16進表記だけを受け付け、画像・SVGは受け付けない",
    category: "icon", pattern: "glyph / color", examples: [],
    limits: [tiLimit("iconGlyphCodePoints", L.iconGlyphCodePoints, "count", "アイコンの glyph のコードポイント数")],
    fields: [] },
  { id: "icon.associations", title: "対応付け",
    description: "extensions / fileNames / languages は各上限件数までで、拡張子は正規化後の形式、ファイル名は区切りと制御文字を含まない上限文字以内、言語は言語IDの形式だけを受け付け、同じ種類の重なりは拒否する。フォルダーアイコンには extensions / languages を指定できない",
    category: "icon", pattern: "extensions / fileNames / languages", examples: [],
    limits: [tiLimit("iconAssociations", L.iconAssociations, "count", "アイコン1件の対応付け（種類ごと）"),
      tiLimit("iconExtensionChars", L.iconExtensionChars, "chars", "アイコンの extensions 1件の長さ"),
      tiLimit("iconFileNameChars", L.iconFileNameChars, "chars", "アイコンの fileNames 1件の長さ")],
    fields: [] },
  { id: "icon.defaults", title: "既定アイコンとフォルダー",
    description: "既定ファイルアイコンと既定フォルダーアイコンはテーマごとに各上限件数までで、既定ファイルは folder にできず、既定フォルダーには folder: true が必要。folder / defaultFile / defaultFolder は真偽値だけを受け付ける",
    category: "icon", pattern: "folder / defaultFile / defaultFolder", examples: [],
    limits: [tiLimit("defaultIconsPerKind", L.defaultIconsPerKind, "count", "テーマ1件の既定アイコン（種類ごと）"),
      tiLimit("iconsPerTheme", L.iconsPerTheme, "count", "アイコンテーマ1件のアイコン")],
    fields: [] },
  { id: "registration.counts", title: "登録件数の上限",
    description: "カラーテーマとアイコンテーマは登録の回数、1回の登録の件数、拡張ごとの合計件数にそれぞれ上限があり、超える登録は拒否する",
    category: "registration", pattern: null, examples: [],
    limits: [tiLimit("themeRegistrationsPerExtension", L.themeRegistrationsPerExtension, "count", "カラーテーマ登録の回数（拡張ごと）"),
      tiLimit("themesPerRegistration", L.themesPerRegistration, "count", "カラーテーマ1回の登録の件数"),
      tiLimit("themesPerExtension", L.themesPerExtension, "count", "カラーテーマの合計件数（拡張ごと）"),
      tiLimit("iconThemeRegistrationsPerExtension", L.iconThemeRegistrationsPerExtension, "count", "アイコンテーマ登録の回数（拡張ごと）"),
      tiLimit("iconThemesPerRegistration", L.iconThemesPerRegistration, "count", "アイコンテーマ1回の登録の件数"),
      tiLimit("iconThemesPerExtension", L.iconThemesPerExtension, "count", "アイコンテーマの合計件数（拡張ごと）")],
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
    limits: [tiLimit("builtinColorThemes", L.builtinColorThemes, "count", "組み込みカラーテーマの件数"),
      tiLimit("builtinIconThemes", L.builtinIconThemes, "count", "組み込みアイコンテーマの件数")],
    fields: [
      { name: "builtinColorThemeCount", required: true, description: "組み込みカラーテーマの件数" },
      { name: "builtinIconThemeCount", required: true, description: "組み込みアイコンテーマの件数" }] },
  { id: "conflict.duplicates", title: "同じ拡張内での重なり",
    description: "同じ拡張内ではカラーテーマ・アイコンテーマの id の重なりを拒否し、同じアイコンテーマ内ではアイコンの id と対応付けの重なりを拒否する",
    category: "conflict", pattern: null, examples: [], limits: [], fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると登録済みのカラーテーマとアイコンテーマはすべて消え、再度有効化したときに activate で登録し直す必要がある。選択中の拡張が無効な間は組み込み表示へ戻り、保存値は保持される",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と検証",
    description: "カラーテーマの登録には themes、アイコンテーマの登録には icons の宣言が必要で、この情報の参照は workbench.themeIconInfo とは分離した権限ゲートにする。外部リソースや任意CSSにつながる指定と未知のフィールドは黙って無視せず拒否し、登録の検証はすべて Main 側でも行う",
    category: "access", pattern: "themes / icons", examples: [],
    limits: [tiLimit("resourceFields", L.resourceFields, "count", "拒否する外部リソース指定の項目"),
      tiLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      tiLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [
      { name: "canRegisterColorThemes", required: true, description: "この拡張が themes を宣言しているか" },
      { name: "canRegisterIconThemes", required: true, description: "この拡張が icons を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と利用可否",
    description: "カラーテーマとアイコンテーマの登録は拡張ごとに分離し、他の拡張の登録を変更する経路は無い。この情報では件数と利用可否だけを返し、テーマ・アイコンの id・表示名・色・グリフ・対応付け・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからテーマ・アイコン制限まわりの規則を取り出す。未知のIDは null。 */
export function themeIconRuleForId(id: string): ThemeIconRuleInfo | null {
  return THEME_ICON_RULES.find((rule) => rule.id === id) ?? null;
}
