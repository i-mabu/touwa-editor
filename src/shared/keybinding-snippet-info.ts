// ⌨️ 組み込みキー割り当てとスニペット登録の情報の正本。
// 💡 拡張APIへ渡すのは公開情報だけで、拡張キーバインドの args や
// 💡 スニペット本文そのものは含めない。

import { LANGUAGE_FEATURE_LIMITS } from "./language-feature-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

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

// ⌨️ キーバインド・スニペット制限まわりの規則と上限の正本。
// 💡 上限値はここを正本として Main 側の登録検証も同じ値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。参照のみで
// 💡 制限は変更できず、引数の値・スニペット本文・他の拡張の状態は返さない。


/** 💡 キーバインド・スニペット制限まわりの上限値。Main 側も同じ値を参照する。 */
export const KEYBINDING_SNIPPET_LIMITS = {
  builtinKeybindings: BUILTIN_KEYBINDINGS.length,
  keybindingRegistrationsPerExtension: 4,
  keybindingsPerRegistration: 50,
  keybindingsPerExtension: 100,
  keybindingKeyChars: 64,
  keybindingKeyParts: 5,
  keybindingWhenValues: KEYBINDING_WHEN_VALUES.length,
  keybindingArgs: 8,
  keybindingArgChars: 1024,
  snippetRegistrationsPerExtension: 4,
  snippetsPerRegistration: 100,
  snippetsPerExtension: 200,
  snippetLanguagesPerRegistration:
    LANGUAGE_FEATURE_LIMITS.languageIdsPerProvider,
  snippetLabelChars: 64,
  snippetPrefixChars: 64,
  snippetBodyChars: 4096,
  snippetDescriptionChars: 256,
  snippetDetailChars: 256,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 キーバインド・スニペット制限まわりの分類。 */
export type KeybindingSnippetCategoryId =
  | "keybinding"
  | "snippet"
  | "registration"
  | "conflict"
  | "lifecycle"
  | "access";

/** 💡 キーバインド・スニペット制限まわりの分類の一覧と説明。 */
export const KEYBINDING_SNIPPET_CATEGORY_VALUES: readonly {
  id: KeybindingSnippetCategoryId;
  description: string;
}[] = [
  { id: "keybinding", description: "キーバインドのキー・条件・引数の扱い" },
  { id: "snippet", description: "スニペットの項目と本文の扱い" },
  { id: "registration", description: "登録件数と破棄の扱い" },
  { id: "conflict", description: "重なりと本体キーとの競合の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "権限の分離と所有・利用可否の扱い" },
];

/** 💡 キーバインド・スニペット制限まわりの上限1件。単位は count / chars / ms。 */
export interface KeybindingSnippetLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 キーバインド・スニペット制限まわりの規則1件の公開情報。 */
export interface KeybindingSnippetRuleInfo {
  id: string;
  title: string;
  description: string;
  category: KeybindingSnippetCategoryId;
  pattern: string | null;
  examples: string[];
  limits: KeybindingSnippetLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 キーバインド・スニペット制限まわりの規則が持つ項目。 */
export const KEYBINDING_SNIPPET_RULE_FIELDS: readonly RegistrationFieldInfo[] =
  [
    { name: "id", required: true, description: "規則のID" },
    { name: "title", required: true, description: "規則の表示名" },
    { name: "description", required: true, description: "規則の説明" },
    {
      name: "category",
      required: true,
      description:
        "分類（keybinding / snippet / registration / conflict / lifecycle / access）",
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

function ksLimit(
  name: string,
  value: number,
  unit: KeybindingSnippetLimitInfo["unit"],
  description: string,
): KeybindingSnippetLimitInfo {
  return { name, value, unit, description };
}

/** 💡 キーバインド・スニペット制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const KEYBINDING_SNIPPET_RULES: readonly KeybindingSnippetRuleInfo[] = [
  {
    id: "keybinding.key",
    title: "キーの形式",
    description:
      "key は修飾キー＋1キーの形だけを受け付け、長さと要素数の上限を超える指定、修飾キーの重なり、通常キーの複数指定は拒否する。別名は正規化してから判定する",
    category: "keybinding",
    pattern: "key",
    examples: ["ctrl+shift+k"],
    limits: [
      ksLimit(
        "keybindingKeyChars",
        KEYBINDING_SNIPPET_LIMITS.keybindingKeyChars,
        "chars",
        "キーバインドの key の長さ",
      ),
      ksLimit(
        "keybindingKeyParts",
        KEYBINDING_SNIPPET_LIMITS.keybindingKeyParts,
        "count",
        "キーバインドの key の要素数",
      ),
    ],
    fields: [],
  },
  {
    id: "keybinding.modifier",
    title: "修飾キーの要否",
    description:
      "ファンクションキーを除き ctrl / meta / alt のいずれかが必要で、shift だけの組み合わせや修飾なしの通常キーは拒否する",
    category: "keybinding",
    pattern: "ctrl / meta / alt",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "keybinding.when",
    title: "有効な場面",
    description:
      "when は editorFocus（既定）または always だけを受け付け、それ以外の指定は拒否する",
    category: "keybinding",
    pattern: "when",
    examples: ["editorFocus", "always"],
    limits: [
      ksLimit(
        "keybindingWhenValues",
        KEYBINDING_SNIPPET_LIMITS.keybindingWhenValues,
        "count",
        "when に指定できる値の件数",
      ),
    ],
    fields: [],
  },
  {
    id: "keybinding.command",
    title: "宣言済みコマンドだけ結び付けられる",
    description:
      "command はマニフェストに宣言したコマンドだけを指定でき、宣言していないコマンドの結び付けはホスト側と Main 側の両方で拒否する",
    category: "keybinding",
    pattern: "command",
    examples: [],
    limits: [],
    fields: [
      {
        name: "declaredCommandCount",
        required: true,
        description: "この拡張が宣言したコマンドの件数",
      },
    ],
  },
  {
    id: "keybinding.args",
    title: "キーバインドの引数",
    description:
      "args は上限個数・各上限文字以内の文字列、有限の数値、真偽値、null だけを受け付け、押下時にそのままハンドラーへ渡す。引数の値は参照APIへ返さない",
    category: "keybinding",
    pattern: "args",
    examples: [],
    limits: [
      ksLimit(
        "keybindingArgs",
        KEYBINDING_SNIPPET_LIMITS.keybindingArgs,
        "count",
        "キーバインド1件の引数",
      ),
      ksLimit(
        "keybindingArgChars",
        KEYBINDING_SNIPPET_LIMITS.keybindingArgChars,
        "chars",
        "キーバインド引数1件の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "snippet.languages",
    title: "対象言語",
    description:
      "スニペット登録の対象言語は上限件数までで、言語IDの形式か全言語を表す指定だけを受け付け、重なりは取り除く",
    category: "snippet",
    pattern: "languages",
    examples: ["typescript"],
    limits: [
      ksLimit(
        "snippetLanguagesPerRegistration",
        KEYBINDING_SNIPPET_LIMITS.snippetLanguagesPerRegistration,
        "count",
        "スニペット登録1件の対象言語",
      ),
    ],
    fields: [],
  },
  {
    id: "snippet.prefixLabel",
    title: "prefix と label",
    description:
      "prefix は空白・制御文字を含まない上限文字以内の文字列だけを受け付け、省略時は label を使う。label は上限文字へ整えたうえで空の指定を拒否する",
    category: "snippet",
    pattern: "prefix / label",
    examples: [],
    limits: [
      ksLimit(
        "snippetPrefixChars",
        KEYBINDING_SNIPPET_LIMITS.snippetPrefixChars,
        "chars",
        "スニペットの prefix の長さ",
      ),
      ksLimit(
        "snippetLabelChars",
        KEYBINDING_SNIPPET_LIMITS.snippetLabelChars,
        "chars",
        "スニペットの label の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "snippet.body",
    title: "本文",
    description:
      "body はタブストップつきの文字列、または文字列の配列を改行でつないだ形を受け付ける。空・上限文字超え・制御文字を含む本文は拒否し、本文そのものは参照APIへ返さない",
    category: "snippet",
    pattern: "body",
    examples: [],
    limits: [
      ksLimit(
        "snippetBodyChars",
        KEYBINDING_SNIPPET_LIMITS.snippetBodyChars,
        "chars",
        "スニペットの body の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "snippet.descriptionDetail",
    title: "説明と補足",
    description:
      "description と detail は文字列だけを受け付け、上限文字へ整えて保持する。detail 省略時は description を使う",
    category: "snippet",
    pattern: "description / detail",
    examples: [],
    limits: [
      ksLimit(
        "snippetDescriptionChars",
        KEYBINDING_SNIPPET_LIMITS.snippetDescriptionChars,
        "chars",
        "スニペットの description の長さ",
      ),
      ksLimit(
        "snippetDetailChars",
        KEYBINDING_SNIPPET_LIMITS.snippetDetailChars,
        "chars",
        "スニペットの detail の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "registration.counts",
    title: "登録件数の上限",
    description:
      "キーバインドとスニペットは登録の回数、1回の登録の件数、拡張ごとの合計件数にそれぞれ上限があり、超える登録は拒否する",
    category: "registration",
    pattern: null,
    examples: [],
    limits: [
      ksLimit(
        "keybindingRegistrationsPerExtension",
        KEYBINDING_SNIPPET_LIMITS.keybindingRegistrationsPerExtension,
        "count",
        "キーバインド登録の回数（拡張ごと）",
      ),
      ksLimit(
        "keybindingsPerRegistration",
        KEYBINDING_SNIPPET_LIMITS.keybindingsPerRegistration,
        "count",
        "キーバインド1回の登録の件数",
      ),
      ksLimit(
        "keybindingsPerExtension",
        KEYBINDING_SNIPPET_LIMITS.keybindingsPerExtension,
        "count",
        "キーバインドの合計件数（拡張ごと）",
      ),
      ksLimit(
        "snippetRegistrationsPerExtension",
        KEYBINDING_SNIPPET_LIMITS.snippetRegistrationsPerExtension,
        "count",
        "スニペット登録の回数（拡張ごと）",
      ),
      ksLimit(
        "snippetsPerRegistration",
        KEYBINDING_SNIPPET_LIMITS.snippetsPerRegistration,
        "count",
        "スニペット1回の登録の件数",
      ),
      ksLimit(
        "snippetsPerExtension",
        KEYBINDING_SNIPPET_LIMITS.snippetsPerExtension,
        "count",
        "スニペットの合計件数（拡張ごと）",
      ),
    ],
    fields: [
      {
        name: "keybindingRegistrationCount",
        required: true,
        description: "この拡張のキーバインド登録の回数",
      },
      {
        name: "keybindingCount",
        required: true,
        description: "この拡張が登録したキーバインドの件数",
      },
      {
        name: "snippetRegistrationCount",
        required: true,
        description: "この拡張のスニペット登録の回数",
      },
      {
        name: "snippetCount",
        required: true,
        description: "この拡張が登録したスニペットの件数",
      },
    ],
  },
  {
    id: "registration.dispose",
    title: "登録の破棄と所有",
    description:
      "登録時に返る dispose で自分の登録だけを取り消せる。他の拡張の登録は取り消せず、取り消したキーバインドとスニペットは使えなくなる",
    category: "registration",
    pattern: "dispose()",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "conflict.builtinKey",
    title: "本体キーとの競合",
    description:
      "本体が使うキー割り当ては拡張の登録で上書きできず、正規化後に本体キーと重なる指定は拒否する",
    category: "conflict",
    pattern: null,
    examples: [],
    limits: [
      ksLimit(
        "builtinKeybindings",
        KEYBINDING_SNIPPET_LIMITS.builtinKeybindings,
        "count",
        "本体が使うキー割り当ての件数",
      ),
    ],
    fields: [
      {
        name: "builtinKeybindingCount",
        required: true,
        description: "本体が使うキー割り当ての件数",
      },
    ],
  },
  {
    id: "conflict.duplicates",
    title: "同じ拡張内での重なり",
    description:
      "同じ拡張内では正規化後のキーの重なりを拒否し、同じスニペット登録内では prefix の重なりを拒否する",
    category: "conflict",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.cleanup",
    title: "無効化・終了時の片付け",
    description:
      "拡張を無効化するかホストが終了すると登録済みのキーバインドとスニペットはすべて消え、再度有効化したときに activate で登録し直す必要がある",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "scope",
        required: true,
        description: "この拡張のスコープ（user / workspace）",
      },
    ],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "キーバインドの登録には keybindings と commands、スニペットの登録には snippets の宣言が必要で、この情報の参照は workbench.keybindingSnippetInfo とは分離した権限ゲートにする。登録の検証はすべて Main 側でも行う",
    category: "access",
    pattern: "keybindings / snippets",
    examples: [],
    limits: [
      ksLimit(
        "operationsPerWindow",
        KEYBINDING_SNIPPET_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      ksLimit(
        "operationWindowMs",
        KEYBINDING_SNIPPET_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [
      {
        name: "canRegisterKeybindings",
        required: true,
        description: "この拡張が keybindings を宣言しているか",
      },
      {
        name: "canRegisterSnippets",
        required: true,
        description: "この拡張が snippets を宣言しているか",
      },
      {
        name: "capabilityCount",
        required: true,
        description: "この拡張が宣言した権限の件数",
      },
    ],
  },
  {
    id: "access.isolation",
    title: "所有の分離と利用可否",
    description:
      "キーバインドとスニペットの登録は拡張ごとに分離し、他の拡張の登録を変更する経路は無い。この情報では件数と利用可否だけを返し、キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "hasWorkspace",
        required: true,
        description: "この拡張にワークスペースが割り当てられているか",
      },
    ],
  },
];

/** 💡 IDからキーバインド・スニペット制限まわりの規則を取り出す。未知のIDは null。 */
export function keybindingSnippetRuleForId(
  id: string,
): KeybindingSnippetRuleInfo | null {
  return KEYBINDING_SNIPPET_RULES.find((rule) => rule.id === id) ?? null;
}
