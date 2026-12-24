// 🎨 カラーテーマとファイルアイコンテーマの情報の正本。
// 💡 拡張APIへ渡すのは公開情報だけで、外部リソースや任意CSSに
// 💡 つながる指定は登録時と同じく受け付けない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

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
