// 📊 拡張のステータスバー制限まわりの規則と上限の正本。
// 💡 上限値は表示系の正本と同じ値を参照し、Main 側のステータスバーも
// 💡 同じ値を参照する。参照のみで制限は変更できず、表示文字列・
// 💡 ツールチップ・コマンド名・他の拡張の状態は返さない。

import { DISPLAY_LIMITS } from "./display-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ステータスバー制限まわりの上限値。Main 側も同じ値を参照する。 */
export const STATUSBAR_LIMITS = {
  itemsPerExtension: DISPLAY_LIMITS.statusBarItemsPerExtension,
  textChars: DISPLAY_LIMITS.statusBarTextChars,
  tooltipChars: DISPLAY_LIMITS.statusBarTooltipChars,
  commandChars: 256,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 ステータスバー制限まわりの分類。 */
export type StatusBarCategoryId =
  | "item"
  | "text"
  | "command"
  | "delivery"
  | "lifecycle"
  | "access";

/** 💡 ステータスバー制限まわりの分類の一覧と説明。 */
export const STATUSBAR_CATEGORY_VALUES: readonly {
  id: StatusBarCategoryId;
  description: string;
}[] = [
  { id: "item", description: "項目の件数・作成・更新の扱い" },
  { id: "text", description: "表示文字列・ツールチップ・空表示の扱い" },
  { id: "command", description: "クリックで実行するコマンドの扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と表示可否の扱い" },
  { id: "lifecycle", description: "破棄と無効化・終了時の片付けの扱い" },
  { id: "access", description: "権限の分離と所有の扱い" },
];

/** 💡 ステータスバー制限まわりの上限1件。単位は count / chars / ms。 */
export interface StatusBarLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 ステータスバー制限まわりの規則1件の公開情報。 */
export interface StatusBarRuleInfo {
  id: string;
  title: string;
  description: string;
  category: StatusBarCategoryId;
  pattern: string | null;
  examples: string[];
  limits: StatusBarLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ステータスバー制限まわりの規則が持つ項目。 */
export const STATUSBAR_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（item / text / command / delivery / lifecycle / access）",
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
  unit: StatusBarLimitInfo["unit"],
  description: string,
): StatusBarLimitInfo {
  return { name, value, unit, description };
}

/** 💡 ステータスバー制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const STATUSBAR_RULES: readonly StatusBarRuleInfo[] = [
  {
    id: "item.count",
    title: "項目の上限",
    description:
      "ステータスバー項目は拡張ごとに上限個まで作成でき、超える作成は拒否する",
    category: "item",
    pattern: "window.createStatusBarItem(options)",
    examples: [],
    limits: [
      limit(
        "itemsPerExtension",
        STATUSBAR_LIMITS.itemsPerExtension,
        "count",
        "作成できる項目の上限（拡張ごと）",
      ),
    ],
    fields: [
      {
        name: "itemCount",
        required: true,
        description: "この拡張のステータスバー項目の件数",
      },
    ],
  },
  {
    id: "item.create",
    title: "項目の作成",
    description:
      "項目は text・tooltip・command を指定して作成し、作成直後は表示状態になる。IDは Main 側が発行する",
    category: "item",
    pattern: "window.createStatusBarItem({ text, tooltip, command })",
    examples: [],
    limits: [],
    fields: [
      { name: "text", required: false, description: "表示文字列" },
      { name: "tooltip", required: false, description: "ツールチップ" },
      {
        name: "command",
        required: false,
        description: "クリックで実行する宣言済みコマンド",
      },
    ],
  },
  {
    id: "item.update",
    title: "項目の更新",
    description:
      "自分が作成した項目だけ、text・tooltip・command・visible を部分的に更新できる。更新のたびに所有ウィンドウへ現在形を知らせる",
    category: "item",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        STATUSBAR_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        STATUSBAR_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [],
  },
  {
    id: "text.text",
    title: "表示文字列の上限",
    description:
      "text は制御文字を空白へ置き換えて上限文字で切り詰める。未指定は空として扱う",
    category: "text",
    pattern: "text",
    examples: [],
    limits: [
      limit("textChars", STATUSBAR_LIMITS.textChars, "chars", "表示文字列の長さ"),
    ],
    fields: [{ name: "text", required: false, description: "表示文字列" }],
  },
  {
    id: "text.tooltip",
    title: "ツールチップの上限",
    description:
      "tooltip は制御文字を空白へ置き換えて上限文字で切り詰める。未指定は空として扱う",
    category: "text",
    pattern: "tooltip",
    examples: [],
    limits: [
      limit(
        "tooltipChars",
        STATUSBAR_LIMITS.tooltipChars,
        "chars",
        "ツールチップの長さ",
      ),
    ],
    fields: [{ name: "tooltip", required: false, description: "ツールチップ" }],
  },
  {
    id: "text.empty",
    title: "空表示の扱い",
    description:
      "表示状態でも text が空の項目はステータスバーへ表示しない。項目自体は保持され、text を入れると表示される",
    category: "text",
    pattern: null,
    examples: ["", "表示文字列"],
    limits: [],
    fields: [],
  },
  {
    id: "command.declared",
    title: "宣言済みコマンドだけ指定可",
    description:
      "command は commands 権限を宣言し、マニフェストに宣言済みのコマンドだけを指定できる。未指定・null・空文字はコマンド無しとして扱う",
    category: "command",
    pattern: "command",
    examples: [],
    limits: [],
    fields: [
      {
        name: "command",
        required: false,
        description: "クリックで実行する宣言済みコマンド",
      },
    ],
  },
  {
    id: "command.length",
    title: "コマンド名の上限",
    description: "command は上限文字までで、超える指定は拒否する",
    category: "command",
    pattern: "command",
    examples: [],
    limits: [
      limit(
        "commandChars",
        STATUSBAR_LIMITS.commandChars,
        "chars",
        "コマンド名の長さ",
      ),
    ],
    fields: [],
  },
  {
    id: "command.click",
    title: "クリックでの実行",
    description:
      "コマンド付き項目はボタンとして表示し、クリックでは所有ウィンドウからその項目のコマンドだけを実行する。実行直前にも宣言を再検証する。コマンド無しの項目は表示だけになる",
    category: "command",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "commandItemCount",
        required: true,
        description: "この拡張のコマンド付き項目の件数",
      },
    ],
  },
  {
    id: "delivery.ownerWindow",
    title: "所有ウィンドウへの配信",
    description:
      "項目は拡張の所有ウィンドウへだけ配信する。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
    category: "delivery",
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
  {
    id: "delivery.visible",
    title: "表示・非表示の切り替え",
    description:
      "show / hide で表示状態を切り替える。visible は真偽値だけを受け付け、それ以外は拒否する。非表示の項目は保持される",
    category: "delivery",
    pattern: "show() / hide()",
    examples: ["true", "false"],
    limits: [],
    fields: [
      {
        name: "visibleCount",
        required: true,
        description: "この拡張の表示状態の項目の件数",
      },
    ],
  },
  {
    id: "lifecycle.dispose",
    title: "項目の破棄",
    description:
      "dispose で自分が作成した項目を破棄する。破棄済みの項目は変更できず、再度の dispose は何もしない",
    category: "lifecycle",
    pattern: "dispose()",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.cleanup",
    title: "無効化・終了時の片付け",
    description:
      "無効化・ホスト終了ではこの拡張の項目をすべて消し、所有ウィンドウへ知らせる。項目は保存しない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.capabilityGate",
    title: "権限ごとの分離と検証",
    description:
      "項目の作成・更新・破棄には statusbar の宣言が必要で、この情報の参照は workbench.statusBarInfo とは分離した権限ゲートにする。上限・所有の検証はすべて Main 側で行う",
    category: "access",
    pattern: "statusbar",
    examples: [],
    limits: [],
    fields: [
      {
        name: "canCreateStatusBarItem",
        required: true,
        description: "この拡張が statusbar を宣言しているか",
      },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      {
        name: "capabilityCount",
        required: true,
        description: "この拡張が宣言した権限の件数",
      },
    ],
  },
  {
    id: "access.ownership",
    title: "所有の分離",
    description:
      "項目は拡張ごとに分離して保持し、他の拡張の項目を更新・破棄・実行する経路は無い。他の拡張の件数や表示文字列はこの情報では返さない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "access.validation",
    title: "Main 側の検証",
    description:
      "件数・文字数・コマンド宣言・表示指定・所有の検証はすべて Main 側で行い、不正な指定は拒否する。この情報の参照自体は表示を行わない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
];

/** 💡 IDからステータスバー制限まわりの規則を取り出す。未知のIDは null。 */
export function statusBarRuleForId(id: string): StatusBarRuleInfo | null {
  return STATUSBAR_RULES.find((rule) => rule.id === id) ?? null;
}
