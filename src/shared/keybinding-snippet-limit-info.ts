// ⌨️ キーバインド・スニペット制限まわりの規則と上限の正本。
// 💡 上限はキーバインド・スニペットまわりの規則と上限、
// 💡 ワークベンチ操作、権限カタログの正本と同じ値を参照して、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで上限は変更できず、キー・コマンドID・引数の値・
// 💡 prefix・本文・他の拡張の状態は返さない。
// 💡 キーバインド・スニペットの情報とは分離した権限ゲートにする。

import { EXTENSION_CAPABILITIES } from "./extension-api.ts";
import {
  KEYBINDING_SNIPPET_LIMITS,
  KEYBINDING_SNIPPET_RULES,
  type RegistrationFieldInfo,
} from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 キーバインド・スニペット制限まわりの上限値。Main 側も同じ値を参照する。 */
export const KEYBINDING_SNIPPET_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  keybindingRuleCount: 4,
  snippetRuleCount: 4,
  registrationRuleCount: 3,
  conflictRuleCount: 2,
  lifecycleRuleCount: 1,
  accessRuleCount: 2,
  keybindingSnippetInfoRuleCount: KEYBINDING_SNIPPET_RULES.length,
  builtinKeybindings: KEYBINDING_SNIPPET_LIMITS.builtinKeybindings,
  keybindingRegistrationsPerExtension:
    KEYBINDING_SNIPPET_LIMITS.keybindingRegistrationsPerExtension,
  keybindingsPerRegistration:
    KEYBINDING_SNIPPET_LIMITS.keybindingsPerRegistration,
  keybindingsPerExtension:
    KEYBINDING_SNIPPET_LIMITS.keybindingsPerExtension,
  keybindingKeyChars: KEYBINDING_SNIPPET_LIMITS.keybindingKeyChars,
  keybindingKeyParts: KEYBINDING_SNIPPET_LIMITS.keybindingKeyParts,
  keybindingWhenValues: KEYBINDING_SNIPPET_LIMITS.keybindingWhenValues,
  keybindingArgs: KEYBINDING_SNIPPET_LIMITS.keybindingArgs,
  keybindingArgChars: KEYBINDING_SNIPPET_LIMITS.keybindingArgChars,
  snippetRegistrationsPerExtension:
    KEYBINDING_SNIPPET_LIMITS.snippetRegistrationsPerExtension,
  snippetsPerRegistration:
    KEYBINDING_SNIPPET_LIMITS.snippetsPerRegistration,
  snippetsPerExtension: KEYBINDING_SNIPPET_LIMITS.snippetsPerExtension,
  snippetLanguagesPerRegistration:
    KEYBINDING_SNIPPET_LIMITS.snippetLanguagesPerRegistration,
  snippetLabelChars: KEYBINDING_SNIPPET_LIMITS.snippetLabelChars,
  snippetPrefixChars: KEYBINDING_SNIPPET_LIMITS.snippetPrefixChars,
  snippetBodyChars: KEYBINDING_SNIPPET_LIMITS.snippetBodyChars,
  snippetDescriptionChars:
    KEYBINDING_SNIPPET_LIMITS.snippetDescriptionChars,
  snippetDetailChars: KEYBINDING_SNIPPET_LIMITS.snippetDetailChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 キーバインド・スニペット制限まわりの分類。 */
export type KeybindingSnippetLimitCategoryId =
  | "keybinding" | "snippet" | "registration" | "conflict"
  | "lifecycle" | "access";

/** 💡 キーバインド・スニペット制限まわりの分類の一覧と説明。 */
export const KEYBINDING_SNIPPET_LIMIT_CATEGORY_VALUES: readonly {
  id: KeybindingSnippetLimitCategoryId; description: string;
}[] = [
  { id: "keybinding", description: "キーバインドのキー・条件・結び付け・引数の上限の扱い" },
  { id: "snippet", description: "スニペットの対象言語・項目・本文の上限の扱い" },
  { id: "registration", description: "登録件数・破棄・Main 側での再検証の扱い" },
  { id: "conflict", description: "本体キーとの競合と重なりの扱い" },
  { id: "lifecycle", description: "無効化・終了時の片付けの扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 キーバインド・スニペット制限まわりの上限1件。単位は count / chars / ms。 */
export interface KeybindingSnippetLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 キーバインド・スニペット制限まわりの規則1件の公開情報。 */
export interface KeybindingSnippetLimitRuleInfo {
  id: string; title: string; description: string;
  category: KeybindingSnippetLimitCategoryId; pattern: string | null;
  examples: string[]; limits: KeybindingSnippetLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 キーバインド・スニペット制限まわりの規則が持つ項目。 */
export const KEYBINDING_SNIPPET_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（keybinding / snippet / registration / conflict / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function kslLimit(name: string, value: number,
  unit: KeybindingSnippetLimitLimitInfo["unit"],
  description: string): KeybindingSnippetLimitLimitInfo {
  return { name, value, unit, description };
}
const L = KEYBINDING_SNIPPET_LIMIT_LIMITS;

/** 💡 キーバインド・スニペット制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const KEYBINDING_SNIPPET_LIMIT_RULES:
  readonly KeybindingSnippetLimitRuleInfo[] = [
  { id: "keybinding.key", title: "キーの形式と長さの上限",
    description: "key は修飾キー＋1キーの形だけを受け付け、長さと要素数の上限を超える指定、修飾キーの重なり、通常キーの複数指定は拒否する。別名は正規化してから判定し、キーそのものはこの情報へ返さない",
    category: "keybinding", pattern: "key",
    examples: ["ctrl+shift+k"],
    limits: [kslLimit("keybindingKeyChars", L.keybindingKeyChars, "chars", "キーバインドの key の長さ"),
      kslLimit("keybindingKeyParts", L.keybindingKeyParts, "count", "キーバインドの key の要素数"),
      kslLimit("keybindingRuleCount", L.keybindingRuleCount, "count", "キーバインドまわりの規則の件数")],
    fields: [] },
  { id: "keybinding.modifierWhen", title: "修飾キーと有効な場面の上限",
    description: "ファンクションキーを除き ctrl / meta / alt のいずれかが必要で、shift だけの組み合わせや修飾なしの通常キーは拒否する。when は editorFocus（既定）または always だけを受け付ける",
    category: "keybinding", pattern: "when",
    examples: ["editorFocus", "always"],
    limits: [kslLimit("keybindingWhenValues", L.keybindingWhenValues, "count", "when に指定できる値の件数")],
    fields: [] },
  { id: "keybinding.command", title: "宣言済みコマンドだけ結び付けられる",
    description: "command はマニフェストに宣言したコマンドだけを指定でき、宣言していないコマンドの結び付けはホスト側と Main 側の両方で拒否する。コマンドIDはこの情報へ返さない",
    category: "keybinding", pattern: "command", examples: [], limits: [],
    fields: [{ name: "declaredCommandCount", required: true, description: "この拡張が宣言したコマンドの件数" }] },
  { id: "keybinding.args", title: "キーバインドの引数の上限",
    description: "args は上限個数・各上限文字以内の文字列、有限の数値、真偽値、null だけを受け付け、押下時にそのままハンドラーへ渡す。引数の値は Main 側だけに保持し、この情報へ返さない",
    category: "keybinding", pattern: "args", examples: [],
    limits: [kslLimit("keybindingArgs", L.keybindingArgs, "count", "キーバインド1件の引数"),
      kslLimit("keybindingArgChars", L.keybindingArgChars, "chars", "キーバインド引数1件の長さ")],
    fields: [] },
  { id: "snippet.languages", title: "スニペットの対象言語の上限",
    description: "スニペット登録の対象言語は上限件数までで、言語IDの形式か全言語を表す指定だけを受け付け、重なりは取り除く。対象言語の一覧はこの情報へ返さない",
    category: "snippet", pattern: "languages", examples: ["typescript"],
    limits: [kslLimit("snippetLanguagesPerRegistration", L.snippetLanguagesPerRegistration, "count", "スニペット登録1件の対象言語"),
      kslLimit("snippetRuleCount", L.snippetRuleCount, "count", "スニペットまわりの規則の件数")],
    fields: [] },
  { id: "snippet.prefixLabel", title: "スニペットの prefix と label の上限",
    description: "prefix は空白・制御文字を含まない上限文字以内の文字列だけを受け付け、省略時は label を使う。label は上限文字へ整えたうえで空の指定を拒否する。prefix と label はこの情報へ返さない",
    category: "snippet", pattern: "prefix / label", examples: [],
    limits: [kslLimit("snippetPrefixChars", L.snippetPrefixChars, "chars", "スニペットの prefix の長さ"),
      kslLimit("snippetLabelChars", L.snippetLabelChars, "chars", "スニペットの label の長さ")],
    fields: [] },
  { id: "snippet.body", title: "スニペット本文の上限",
    description: "body はタブストップつきの文字列、または文字列の配列を改行でつないだ形を受け付ける。空・上限文字超え・制御文字を含む本文は拒否し、本文そのものはこの情報へ返さない",
    category: "snippet", pattern: "body", examples: [],
    limits: [kslLimit("snippetBodyChars", L.snippetBodyChars, "chars", "スニペットの body の長さ")],
    fields: [] },
  { id: "snippet.descriptionDetail", title: "スニペットの説明と補足の上限",
    description: "description と detail は文字列だけを受け付け、上限文字へ整えて保持する。detail 省略時は description を使い、説明と補足はこの情報へ返さない",
    category: "snippet", pattern: "description / detail", examples: [],
    limits: [kslLimit("snippetDescriptionChars", L.snippetDescriptionChars, "chars", "スニペットの description の長さ"),
      kslLimit("snippetDetailChars", L.snippetDetailChars, "chars", "スニペットの detail の長さ")],
    fields: [] },
  { id: "registration.counts", title: "登録件数の上限",
    description: "キーバインドとスニペットは登録の回数、1回の登録の件数、拡張ごとの合計件数にそれぞれ上限があり、超える登録は拒否する。この情報では現在の件数と残り件数だけを返す",
    category: "registration", pattern: null, examples: [],
    limits: [kslLimit("keybindingRegistrationsPerExtension", L.keybindingRegistrationsPerExtension, "count", "キーバインド登録の回数（拡張ごと）"),
      kslLimit("keybindingsPerRegistration", L.keybindingsPerRegistration, "count", "キーバインド1回の登録の件数"),
      kslLimit("keybindingsPerExtension", L.keybindingsPerExtension, "count", "キーバインドの合計件数（拡張ごと）"),
      kslLimit("snippetRegistrationsPerExtension", L.snippetRegistrationsPerExtension, "count", "スニペット登録の回数（拡張ごと）"),
      kslLimit("snippetsPerRegistration", L.snippetsPerRegistration, "count", "スニペット1回の登録の件数"),
      kslLimit("snippetsPerExtension", L.snippetsPerExtension, "count", "スニペットの合計件数（拡張ごと）"),
      kslLimit("registrationRuleCount", L.registrationRuleCount, "count", "登録まわりの規則の件数")],
    fields: [
      { name: "keybindingRegistrationCount", required: true, description: "この拡張のキーバインド登録の回数" },
      { name: "keybindingCount", required: true, description: "この拡張が登録したキーバインドの件数" },
      { name: "snippetRegistrationCount", required: true, description: "この拡張のスニペット登録の回数" },
      { name: "snippetCount", required: true, description: "この拡張が登録したスニペットの件数" }] },
  { id: "registration.dispose", title: "登録の破棄と所有",
    description: "登録時に返る dispose で自分の登録だけを取り消せる。他の拡張の登録は取り消せず、取り消したキーバインドとスニペットは使えなくなる",
    category: "registration", pattern: "dispose()", examples: [], limits: [], fields: [] },
  { id: "registration.revalidation", title: "Main 側での再検証",
    description: "登録の通知は Main 側でも権限の宣言、件数、形式、宣言済みコマンド、競合を再検証し、不正な登録は拒否する。実行直前にも宣言済みコマンドかどうかを再検証する",
    category: "registration", pattern: null, examples: [], limits: [], fields: [] },
  { id: "conflict.builtinKey", title: "本体キーとの競合",
    description: "本体が使うキー割り当ては拡張の登録で上書きできず、正規化後に本体キーと重なる指定は拒否する。本体キーの一覧はこの情報へ返さない",
    category: "conflict", pattern: null, examples: [],
    limits: [kslLimit("builtinKeybindings", L.builtinKeybindings, "count", "本体が使うキー割り当ての件数"),
      kslLimit("conflictRuleCount", L.conflictRuleCount, "count", "競合まわりの規則の件数")],
    fields: [{ name: "builtinKeybindingCount", required: true, description: "本体が使うキー割り当ての件数" }] },
  { id: "conflict.duplicates", title: "同じ拡張内での重なり",
    description: "同じ拡張内では正規化後のキーの重なりを拒否し、同じスニペット登録内では prefix の重なりを拒否する",
    category: "conflict", pattern: null, examples: [], limits: [], fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると登録済みのキーバインドとスニペットはすべて消え、再度有効化したときに activate で登録し直す必要がある",
    category: "lifecycle", pattern: null, examples: [],
    limits: [kslLimit("lifecycleRuleCount", L.lifecycleRuleCount, "count", "終了・片付けまわりの規則の件数")],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "キーバインドの登録には keybindings と commands、スニペットの登録には snippets の宣言が必要で、この参照は workbench.keybindingSnippetLimitInfo とは分離した権限ゲートにし、キーバインド・スニペットの情報の参照（workbench.keybindingSnippetInfo）とも分離する。キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する。規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す。参照のみで上限・権限は変更できず、登録の検証はすべて Main 側でも行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: "keybindings / snippets", examples: [],
    limits: [kslLimit("ruleCount", L.ruleCount, "count", "キーバインド・スニペット制限まわりの規則の件数"),
      kslLimit("categoryCount", L.categoryCount, "count", "キーバインド・スニペット制限まわりの分類の件数"),
      kslLimit("keybindingSnippetInfoRuleCount", L.keybindingSnippetInfoRuleCount, "count", "キーバインド・スニペットまわりの規則の件数"),
      kslLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      kslLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数"),
      kslLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      kslLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      kslLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      kslLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [
      { name: "canUseKeybindingSnippetInfo", required: true, description: "この拡張が workbench.keybindingSnippetInfo を宣言しているか" },
      { name: "canUseKeybindingSnippetLimitInfo", required: true, description: "この拡張が workbench.keybindingSnippetLimitInfo を宣言しているか" },
      { name: "canRegisterKeybindings", required: true, description: "この拡張が keybindings を宣言しているか" },
      { name: "canRegisterSnippets", required: true, description: "この拡張が snippets を宣言しているか" },
      { name: "canRegisterCommands", required: true, description: "この拡張が commands を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と Main 側の検証",
    description: "キーバインドとスニペットの登録は拡張ごとに分離し、他の拡張の登録を変更する経路は無い。登録と実行の検証はすべて Main 側で行い、不正な指定は拒否する。この情報では件数と利用可否だけを返し、キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからキーバインド・スニペット制限まわりの規則を取り出す。未知のIDは null。 */
export function keybindingSnippetLimitRuleForId(
  id: string,
): KeybindingSnippetLimitRuleInfo | null {
  return KEYBINDING_SNIPPET_LIMIT_RULES.find(
    (rule) => rule.id === id,
  ) ?? null;
}
