// 📝 エディター操作・タブ操作の上限と形式の正本。
// 💡 Main 側の上限判定もここの値を参照し、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで操作は行わない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 エディター・タブ操作の上限値。Main 側の検証はすべてこの値を正本にする。 */
export const EDITOR_TAB_LIMITS = {
  textChars: 100_000,
  maxPosition: 1_000_000,
  pendingRequestsPerExtension: 4,
  requestsPerWindow: 100,
  requestWindowMs: 10_000,
  requestTimeoutMs: 5_000,
  tabsReturned: 200,
  pathChars: 1024,
  languageIdChars: 64,
  maxGroupIndex: 7,
} as const;

/** 💡 エディター・タブ操作の分類。 */
export type EditorTabCategoryId = "editor" | "tabs";

/** 💡 エディター・タブ操作の分類の一覧と説明。 */
export const EDITOR_TAB_CATEGORY_VALUES: readonly {
  id: EditorTabCategoryId;
  description: string;
}[] = [
  { id: "editor", description: "現在開いているエディタへの操作" },
  { id: "tabs", description: "開いているタブとファイルを開く操作" },
];

/** 💡 エディター・タブ操作の上限1件。単位は chars / count / ms のいずれか。 */
export interface EditorTabLimitInfo {
  name: string;
  value: number;
  unit: "chars" | "count" | "ms";
  description: string;
}

/** 💡 エディター・タブ操作1件の公開情報。現在の応答待ち件数は Main 側で付ける。 */
export interface EditorTabOperationInfo {
  id: string;
  title: string;
  description: string;
  category: EditorTabCategoryId;
  capability: string;
  methods: string[];
  limits: EditorTabLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 エディター・タブ操作の情報が持つ項目。 */
export const EDITOR_TAB_OPERATION_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "操作のID" },
  { name: "title", required: true, description: "表示名" },
  { name: "description", required: true, description: "操作の説明" },
  {
    name: "category",
    required: true,
    description: "分類（editor / tabs）",
  },
  {
    name: "capability",
    required: true,
    description: "その操作を使うために必要な権限",
  },
  { name: "methods", required: true, description: "対応するAPIの名前の一覧" },
  {
    name: "limits",
    required: true,
    description: "上限の一覧（name / value / unit / description）",
  },
  {
    name: "fields",
    required: true,
    description: "指定・取得できる項目の一覧（name / required / description）",
  },
  {
    name: "currentCount",
    required: true,
    description: "この拡張の現在の応答待ち件数（エディター・タブ操作共通）",
  },
];

const limit = (
  name: string,
  value: number,
  unit: EditorTabLimitInfo["unit"],
  description: string,
): EditorTabLimitInfo => ({ name, value, unit, description });

// 💡 所有ウィンドウへの要求に共通する上限。頻度・同時応答待ち・応答時間。
const requestLimits = (): EditorTabLimitInfo[] => [
  limit(
    "pendingRequestsPerExtension",
    EDITOR_TAB_LIMITS.pendingRequestsPerExtension,
    "count",
    "同時に応答を待てる要求の上限（拡張ごと、エディター・タブ操作共通）",
  ),
  limit(
    "requestsPerWindow",
    EDITOR_TAB_LIMITS.requestsPerWindow,
    "count",
    "時間枠あたりの要求の上限（拡張ごと）",
  ),
  limit(
    "requestWindowMs",
    EDITOR_TAB_LIMITS.requestWindowMs,
    "ms",
    "要求上限の時間枠",
  ),
  limit(
    "requestTimeoutMs",
    EDITOR_TAB_LIMITS.requestTimeoutMs,
    "ms",
    "所有ウィンドウの応答を待つ上限",
  ),
];

const positionLimit = (): EditorTabLimitInfo =>
  limit(
    "maxPosition",
    EDITOR_TAB_LIMITS.maxPosition,
    "count",
    "行・列などの位置の最大値（1始まり）",
  );

const pathLimit = (): EditorTabLimitInfo =>
  limit(
    "pathChars",
    EDITOR_TAB_LIMITS.pathChars,
    "chars",
    "ワークスペース内の相対パスの最大文字数",
  );

const languageIdLimit = (): EditorTabLimitInfo =>
  limit(
    "languageIdChars",
    EDITOR_TAB_LIMITS.languageIdChars,
    "chars",
    "言語IDの最大文字数",
  );

/** 💡 エディター・タブ操作の一覧。エディター4件とタブ3件。 */
export const EDITOR_TAB_OPERATIONS: readonly EditorTabOperationInfo[] = [
  {
    id: "getActiveEditor",
    title: "現在のエディタの取得",
    description:
      "現在開いているエディタの相対パス・言語ID・行数・未保存状態・選択範囲を返す。本文全体や絶対パスは含めない",
    category: "editor",
    capability: "editor",
    methods: ["window.getActiveTextEditor"],
    limits: [
      limit(
        "selectionTextChars",
        EDITOR_TAB_LIMITS.textChars,
        "chars",
        "選択範囲の文字列の最大文字数（超えた分は切って textTruncated が立つ）",
      ),
      positionLimit(),
      languageIdLimit(),
      ...requestLimits(),
    ],
    fields: [
      { name: "relativePath", required: true, description: "ワークスペース内の相対パス" },
      { name: "languageId", required: true, description: "言語ID" },
      { name: "lineCount", required: true, description: "行数" },
      { name: "isDirty", required: true, description: "未保存の変更があるか" },
      {
        name: "selection",
        required: true,
        description:
          "選択範囲 { startLine, startColumn, endLine, endColumn, text, textTruncated }（1始まり）",
      },
    ],
  },
  {
    id: "editActiveEditor",
    title: "現在のエディタの編集",
    description:
      "現在の選択範囲または指定範囲を置き換える。編集はタブの内容への反映までで、ファイルへの保存は利用者の保存操作に委ねる",
    category: "editor",
    capability: "editor",
    methods: ["window.editActiveTextEditor"],
    limits: [
      limit(
        "textChars",
        EDITOR_TAB_LIMITS.textChars,
        "chars",
        "書き込む文字列の最大文字数（NULは使えない）",
      ),
      positionLimit(),
      ...requestLimits(),
    ],
    fields: [
      {
        name: "text",
        required: true,
        description: "書き込む文字列（空文字で削除）",
      },
      {
        name: "range",
        required: false,
        description:
          "置き換える範囲 { startLine, startColumn, endLine, endColumn }（省略時は現在の選択範囲）",
      },
    ],
  },
  {
    id: "setEditorSelection",
    title: "選択範囲の設定",
    description: "現在開いているエディタの選択範囲を設定する",
    category: "editor",
    capability: "editor",
    methods: ["window.setEditorSelection"],
    limits: [positionLimit(), ...requestLimits()],
    fields: [
      {
        name: "selection",
        required: true,
        description:
          "選択範囲 { startLine, startColumn, endLine, endColumn }（1始まり、開始が終了以下）",
      },
    ],
  },
  {
    id: "revealEditorLine",
    title: "指定行の表示",
    description: "現在開いているエディタで指定行を表示する",
    category: "editor",
    capability: "editor",
    methods: ["window.revealEditorLine"],
    limits: [positionLimit(), ...requestLimits()],
    fields: [
      { name: "line", required: true, description: "表示する行（1始まり）" },
    ],
  },
  {
    id: "getOpenTabs",
    title: "開いているタブの一覧",
    description:
      "開いているタブの一覧を返す。本文や絶対パスは含めない",
    category: "tabs",
    capability: "tabs",
    methods: ["window.getOpenTabs"],
    limits: [
      limit(
        "tabsReturned",
        EDITOR_TAB_LIMITS.tabsReturned,
        "count",
        "返すタブの最大件数（超えた分は切って truncated が立つ）",
      ),
      pathLimit(),
      languageIdLimit(),
      limit(
        "maxGroupIndex",
        EDITOR_TAB_LIMITS.maxGroupIndex,
        "count",
        "エディタグループ番号の最大値（0始まり）",
      ),
      positionLimit(),
      ...requestLimits(),
    ],
    fields: [
      { name: "relativePath", required: true, description: "ワークスペース内の相対パス" },
      { name: "languageId", required: true, description: "言語ID" },
      { name: "isDirty", required: true, description: "未保存の変更があるか" },
      { name: "isActive", required: true, description: "現在表示中か" },
      { name: "groupIndex", required: true, description: "エディタグループ番号（0始まり）" },
      { name: "tabIndex", required: true, description: "グループ内のタブ番号（0始まり）" },
    ],
  },
  {
    id: "activateTab",
    title: "タブの切り替え",
    description:
      "開いているタブへ切り替える。開いていないファイルは applied が false になる",
    category: "tabs",
    capability: "tabs",
    methods: ["window.activateTab"],
    limits: [pathLimit(), ...requestLimits()],
    fields: [
      {
        name: "relativePath",
        required: true,
        description: "切り替え先のワークスペース内の相対パス",
      },
    ],
  },
  {
    id: "openWorkspaceFile",
    title: "ワークスペースファイルを開く",
    description:
      "ワークスペース内のファイルを開くか、開いているタブへ切り替える。実在とワークスペース境界は Main 側で確かめる",
    category: "tabs",
    capability: "tabs",
    methods: ["window.openWorkspaceFile"],
    limits: [pathLimit(), positionLimit(), ...requestLimits()],
    fields: [
      {
        name: "relativePath",
        required: true,
        description: "開くファイルのワークスペース内の相対パス",
      },
      { name: "line", required: false, description: "開いた後に移動する行（1始まり）" },
      { name: "column", required: false, description: "開いた後に移動する列（1始まり）" },
    ],
  },
];

/** 💡 IDからエディター・タブ操作を取り出す。未知のIDは null。 */
export function editorTabOperationForId(
  id: string,
): EditorTabOperationInfo | null {
  return (
    EDITOR_TAB_OPERATIONS.find((operation) => operation.id === id) ?? null
  );
}
