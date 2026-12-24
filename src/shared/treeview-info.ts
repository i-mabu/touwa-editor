// 🌲 拡張のツリービュー制限まわりの規則と上限の正本。
// 💡 上限値は表示系の正本と同じ値を参照し、Main 側のツリービューも
// 💡 同じ値を参照する。参照のみで制限は変更できず、タイトル・ラベル・
// 💡 説明・ツールチップ・コマンド名・引数・他の拡張の状態は返さない。

import { DISPLAY_LIMITS } from "./display-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 ツリービュー制限まわりの上限値。Main 側も同じ値を参照する。 */
export const TREEVIEW_LIMITS = {
  viewsPerExtension: DISPLAY_LIMITS.treeViewsPerExtension,
  titleChars: DISPLAY_LIMITS.treeTitleChars,
  items: DISPLAY_LIMITS.treeItems,
  depth: DISPLAY_LIMITS.treeDepth,
  labelChars: DISPLAY_LIMITS.treeLabelChars,
  descriptionChars: DISPLAY_LIMITS.treeDescriptionChars,
  tooltipChars: DISPLAY_LIMITS.treeTooltipChars,
  commandArgs: DISPLAY_LIMITS.treeCommandArgs,
  commandArgChars: DISPLAY_LIMITS.treeCommandArgChars,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 ツリービュー制限まわりの分類。 */
export type TreeViewCategoryId =
  | "view"
  | "item"
  | "command"
  | "delivery"
  | "lifecycle"
  | "access";

/** 💡 ツリービュー制限まわりの分類の一覧と説明。 */
export const TREEVIEW_CATEGORY_VALUES: readonly {
  id: TreeViewCategoryId;
  description: string;
}[] = [
  { id: "view", description: "ビューの件数・作成・更新の扱い" },
  { id: "item", description: "項目の件数・深さ・表示文字列の扱い" },
  { id: "command", description: "クリックで実行するコマンドと引数の扱い" },
  { id: "delivery", description: "所有ウィンドウへの配信と表示可否の扱い" },
  { id: "lifecycle", description: "破棄と無効化・終了時の片付けの扱い" },
  { id: "access", description: "権限の分離と所有の扱い" },
];

/** 💡 ツリービュー制限まわりの上限1件。単位は count / chars / ms / depth。 */
export interface TreeViewLimitInfo {
  name: string;
  value: number;
  unit: "count" | "chars" | "ms" | "depth";
  description: string;
}

/** 💡 ツリービュー制限まわりの規則1件の公開情報。 */
export interface TreeViewRuleInfo {
  id: string;
  title: string;
  description: string;
  category: TreeViewCategoryId;
  pattern: string | null;
  examples: string[];
  limits: TreeViewLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ツリービュー制限まわりの規則が持つ項目。 */
export const TREEVIEW_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（view / item / command / delivery / lifecycle / access）",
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
  unit: TreeViewLimitInfo["unit"],
  description: string,
): TreeViewLimitInfo {
  return { name, value, unit, description };
}

/** 💡 ツリービュー制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const TREEVIEW_RULES: readonly TreeViewRuleInfo[] = [
  {
    id: "view.count",
    title: "ビューの上限",
    description:
      "ツリービューは拡張ごとに上限個まで作成でき、超える作成は拒否する",
    category: "view",
    pattern: "window.createTreeView(options)",
    examples: [],
    limits: [
      limit(
        "viewsPerExtension",
        TREEVIEW_LIMITS.viewsPerExtension,
        "count",
        "作成できるビューの上限（拡張ごと）",
      ),
    ],
    fields: [
      {
        name: "viewCount",
        required: true,
        description: "この拡張のツリービューの件数",
      },
    ],
  },
  {
    id: "view.create",
    title: "ビューの作成",
    description:
      "ビューは title と items を指定して作成し、作成直後は表示状態になる。title は制御文字を空白へ置き換えて上限文字で切り詰め、空の場合は拡張IDを使う。IDは Main 側が発行する",
    category: "view",
    pattern: "window.createTreeView({ title, items })",
    examples: [],
    limits: [
      limit("titleChars", TREEVIEW_LIMITS.titleChars, "chars", "タイトルの長さ"),
    ],
    fields: [
      { name: "title", required: false, description: "ビューのタイトル" },
      { name: "items", required: false, description: "項目の配列" },
    ],
  },
  {
    id: "view.update",
    title: "ビューの更新",
    description:
      "自分が作成したビューだけ、title と items を部分的に更新できる。items の更新は全体の置き換えで、refresh も同じ扱いになる。更新のたびに所有ウィンドウへ現在形を知らせる",
    category: "view",
    pattern: "update(items) / refresh(items)",
    examples: [],
    limits: [
      limit(
        "operationsPerWindow",
        TREEVIEW_LIMITS.operationsPerWindow,
        "count",
        "時間枠あたりのワークベンチ操作",
      ),
      limit(
        "operationWindowMs",
        TREEVIEW_LIMITS.operationWindowMs,
        "ms",
        "ワークベンチ操作上限の時間枠",
      ),
    ],
    fields: [],
  },
  {
    id: "item.count",
    title: "項目の上限",
    description:
      "項目は子項目を含めた合計がビューごとに上限件までで、超える指定は拒否する。項目は配列で指定する",
    category: "item",
    pattern: "items",
    examples: [],
    limits: [
      limit("items", TREEVIEW_LIMITS.items, "count", "項目の合計の上限（ビューごと）"),
    ],
    fields: [
      {
        name: "totalItemCount",
        required: true,
        description: "この拡張の全ビューの項目の合計件数",
      },
    ],
  },
  {
    id: "item.depth",
    title: "入れ子の深さと展開",
    description:
      "children による入れ子は上限段までで、超える指定は拒否する。expanded は真偽値だけを受け付け、未指定は折りたたみとして扱う",
    category: "item",
    pattern: "children / expanded",
    examples: ["true", "false"],
    limits: [
      limit("depth", TREEVIEW_LIMITS.depth, "depth", "入れ子の最大の深さ"),
    ],
    fields: [
      { name: "children", required: false, description: "子項目の配列" },
      { name: "expanded", required: false, description: "展開状態" },
      {
        name: "maxDepth",
        required: true,
        description: "この拡張の項目の最大の深さ（項目が無ければ0）",
      },
    ],
  },
  {
    id: "item.text",
    title: "項目の表示文字列の上限",
    description:
      "label は必須で、制御文字を空白へ置き換えて上限文字で切り詰めたうえで空の場合は拒否する。description と tooltip も制御文字を空白へ置き換えてそれぞれ上限文字で切り詰める",
    category: "item",
    pattern: "label / description / tooltip",
    examples: [],
    limits: [
      limit("labelChars", TREEVIEW_LIMITS.labelChars, "chars", "ラベルの長さ"),
      limit(
        "descriptionChars",
        TREEVIEW_LIMITS.descriptionChars,
        "chars",
        "説明の長さ",
      ),
      limit(
        "tooltipChars",
        TREEVIEW_LIMITS.tooltipChars,
        "chars",
        "ツールチップの長さ",
      ),
    ],
    fields: [
      { name: "label", required: true, description: "項目のラベル" },
      { name: "description", required: false, description: "項目の説明" },
      { name: "tooltip", required: false, description: "項目のツールチップ" },
    ],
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
    id: "command.args",
    title: "コマンド引数の上限と保持",
    description:
      "commandArgs は上限個までの配列で、要素は文字列（上限文字まで）・有限の数値・真偽値・null だけを受け付ける。引数は Main 側だけに保持し、表示用の項目には含めない",
    category: "command",
    pattern: "commandArgs",
    examples: [],
    limits: [
      limit(
        "commandArgs",
        TREEVIEW_LIMITS.commandArgs,
        "count",
        "コマンド引数の個数",
      ),
      limit(
        "commandArgChars",
        TREEVIEW_LIMITS.commandArgChars,
        "chars",
        "文字列の引数の長さ",
      ),
    ],
    fields: [
      {
        name: "commandArgs",
        required: false,
        description: "クリック実行時に渡す引数（Main 側だけに保持）",
      },
    ],
  },
  {
    id: "command.click",
    title: "クリックでの実行",
    description:
      "表示中のビューのコマンド付き項目だけ、所有ウィンドウからのクリックでその項目のコマンドを実行する。実行直前にも宣言を再検証し、引数は Main 側の保持分だけを渡す。非表示のビューやコマンド無しの項目は実行できない",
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
      "ビューは拡張の所有ウィンドウへだけ配信する。他のウィンドウや他の拡張へは配信しない。ワークスペースは不要である",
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
      "show / hide で表示状態を切り替える。非表示のビューは保持されるが、項目のクリック実行はできない",
    category: "delivery",
    pattern: "show() / hide()",
    examples: ["true", "false"],
    limits: [],
    fields: [
      {
        name: "visibleCount",
        required: true,
        description: "この拡張の表示状態のビューの件数",
      },
    ],
  },
  {
    id: "lifecycle.dispose",
    title: "ビューの破棄",
    description:
      "dispose で自分が作成したビューを破棄する。破棄済みのビューは使えず、再度の dispose は何もしない",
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
      "無効化・ホスト終了ではこの拡張のビューをすべて消し、所有ウィンドウへ知らせる。ビューと項目は保存しない",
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
      "ビューの作成・更新・破棄には treeview の宣言が必要で、この情報の参照は workbench.treeViewInfo とは分離した権限ゲートにする。上限・所有の検証はすべて Main 側で行う",
    category: "access",
    pattern: "treeview",
    examples: [],
    limits: [],
    fields: [
      {
        name: "canCreateTreeView",
        required: true,
        description: "この拡張が treeview を宣言しているか",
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
      "ビューは拡張ごとに分離して保持し、他の拡張のビューを更新・破棄・実行する経路は無い。他の拡張の件数やラベルはこの情報では返さない",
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
      "件数・深さ・文字数・コマンド宣言・引数の形・所有の検証はすべて Main 側で行い、不正な指定は拒否する。この情報の参照自体は表示を行わない",
    category: "access",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
];

/** 💡 IDからツリービュー制限まわりの規則を取り出す。未知のIDは null。 */
export function treeViewRuleForId(id: string): TreeViewRuleInfo | null {
  return TREEVIEW_RULES.find((rule) => rule.id === id) ?? null;
}
