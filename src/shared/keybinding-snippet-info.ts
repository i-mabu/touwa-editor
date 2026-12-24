// ⌨️ 組み込みキー割り当てとスニペット登録の情報の正本。
// 💡 拡張APIへ渡すのは公開情報だけで、拡張キーバインドの args や
// 💡 スニペット本文そのものは含めない。

/** 💡 キーバインドが有効な場面。アプリが決めた値だけを受け付ける。 */
export type KeybindingWhen = "always" | "editorFocus";

/** 💡 組み込みキー割り当て1件。key は正規化後の形。 */
export interface BuiltinKeybindingInfo {
  key: string;
  displayKey: string;
  command: string;
  title: string;
  when: KeybindingWhen;
}

/** 💡 本体が使うキー割り当て。拡張の登録では上書きできない。 */
export const BUILTIN_KEYBINDINGS: readonly BuiltinKeybindingInfo[] = [
  {
    key: "f1",
    displayKey: "F1",
    command: "command-palette",
    title: "Command Palette",
    when: "always",
  },
  {
    key: "ctrl+p",
    displayKey: "Ctrl+P",
    command: "quick-open",
    title: "Go to File...",
    when: "always",
  },
  {
    key: "ctrl+g",
    displayKey: "Ctrl+G",
    command: "go-to-line",
    title: "Go to Line...",
    when: "always",
  },
  {
    key: "ctrl+s",
    displayKey: "Ctrl+S",
    command: "save",
    title: "File: Save",
    when: "always",
  },
  {
    key: "ctrl+shift+s",
    displayKey: "Ctrl+Shift+S",
    command: "save-all",
    title: "File: Save All",
    when: "always",
  },
  {
    key: "ctrl+w",
    displayKey: "Ctrl+W",
    command: "close-tab",
    title: "View: Close Editor",
    when: "always",
  },
  {
    key: "ctrl+b",
    displayKey: "Ctrl+B",
    command: "toggle-sidebar",
    title: "View: Toggle Sidebar",
    when: "always",
  },
  {
    key: "ctrl+tab",
    displayKey: "Ctrl+Tab",
    command: "next-tab",
    title: "View: Next Editor",
    when: "always",
  },
  {
    key: "ctrl+shift+tab",
    displayKey: "Ctrl+Shift+Tab",
    command: "previous-tab",
    title: "View: Previous Editor",
    when: "always",
  },
  {
    key: "ctrl+shift+e",
    displayKey: "Ctrl+Shift+E",
    command: "show-explorer",
    title: "View: Show Explorer",
    when: "always",
  },
  {
    key: "ctrl+shift+f",
    displayKey: "Ctrl+Shift+F",
    command: "show-search",
    title: "View: Show Search",
    when: "always",
  },
  {
    key: "ctrl+shift+g",
    displayKey: "Ctrl+Shift+G",
    command: "show-git",
    title: "View: Show Source Control",
    when: "always",
  },
  {
    key: "ctrl+shift+m",
    displayKey: "Ctrl+Shift+M",
    command: "show-problems",
    title: "View: Show Problems",
    when: "always",
  },
  {
    key: "ctrl+shift+d",
    displayKey: "Ctrl+Shift+D",
    command: "show-debug",
    title: "View: Show Debug",
    when: "always",
  },
  {
    key: "ctrl+shift+x",
    displayKey: "Ctrl+Shift+X",
    command: "show-extensions",
    title: "View: Show Extensions",
    when: "always",
  },
  {
    key: "ctrl+,",
    displayKey: "Ctrl+,",
    command: "show-settings",
    title: "Preferences: Open Settings",
    when: "always",
  },
  {
    key: "ctrl+`",
    displayKey: "Ctrl+`",
    command: "show-terminal",
    title: "View: Show Terminal",
    when: "always",
  },
];

/** 💡 拡張キーバインドで使える修飾キーと別名。 */
export const KEYBINDING_MODIFIER_ALIASES: Readonly<
  Record<string, readonly string[]>
> = {
  ctrl: ["ctrl", "control"],
  alt: ["alt", "option"],
  shift: ["shift"],
  meta: ["meta", "cmd", "command"],
};

/** 💡 拡張キーバインドで使える when の値と説明。 */
export const KEYBINDING_WHEN_VALUES: readonly {
  id: KeybindingWhen;
  description: string;
}[] = [
  { id: "editorFocus", description: "エディタにフォーカスがあるとき" },
  { id: "always", description: "いつでも（フォーム入力中を除く）" },
];

/** 💡 登録項目1件の説明。値は含めない。 */
export interface RegistrationFieldInfo {
  name: string;
  required: boolean;
  description: string;
}

/** 💡 拡張キーバインド登録の項目。args の値は参照APIへ返さない。 */
export const KEYBINDING_REGISTRATION_FIELDS: readonly RegistrationFieldInfo[] =
  [
    {
      name: "key",
      required: true,
      description: "修飾キー＋1キー（64文字まで、本体のキーと重複不可）",
    },
    {
      name: "command",
      required: true,
      description: "マニフェスト宣言済みコマンド",
    },
    {
      name: "args",
      required: false,
      description: "引数の配列（最大8件、各1024文字まで）",
    },
    {
      name: "when",
      required: false,
      description: "editorFocus（既定）または always",
    },
  ];

/** 💡 拡張スニペット登録の項目。本文は参照APIへ返さない。 */
export const SNIPPET_REGISTRATION_FIELDS: readonly RegistrationFieldInfo[] = [
  {
    name: "label",
    required: false,
    description: "表示名（64文字まで、省略時は prefix）",
  },
  {
    name: "prefix",
    required: false,
    description: "補完のきっかけ（64文字まで、空白・制御文字不可）",
  },
  {
    name: "body",
    required: true,
    description: "タブストップつき本文（4096文字まで）",
  },
  {
    name: "description",
    required: false,
    description: "説明文（256文字まで）",
  },
  {
    name: "detail",
    required: false,
    description: "補足（256文字まで）",
  },
];

/** 💡 組み込みキー割り当ての一覧を複製して返す。 */
export function builtinKeybindingInfos(): BuiltinKeybindingInfo[] {
  return BUILTIN_KEYBINDINGS.map((binding) => ({ ...binding }));
}
