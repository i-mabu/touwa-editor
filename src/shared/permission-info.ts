// 🧩 権限カタログの分類と形式の正本。
// 💡 権限そのものは extension-api.ts のカタログを正本とし、ここでは
// 💡 分類だけを対応付ける。参照のみで権限の付与・剥奪は行わない。

import {
  EXTENSION_CAPABILITIES,
  type ExtensionCapabilityDefinition,
} from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 権限の分類。 */
export type PermissionCategoryId =
  | "contribution"
  | "workspace"
  | "window"
  | "execution"
  | "storage"
  | "editor"
  | "workbench";

/** 💡 権限の分類の一覧と説明。 */
export const PERMISSION_CATEGORY_VALUES: readonly {
  id: PermissionCategoryId;
  description: string;
}[] = [
  {
    id: "contribution",
    description: "コマンド・言語機能・タスク・テーマなどの提供",
  },
  {
    id: "workspace",
    description: "ワークスペース内のファイルの読み書き・監視・検索",
  },
  {
    id: "window",
    description: "通知・入力・進捗・ツリービューなどの表示",
  },
  { id: "execution", description: "ターミナル作成とデバッグ開始" },
  {
    id: "storage",
    description: "拡張ごとの設定と秘密情報の保管",
  },
  {
    id: "editor",
    description: "エディター・タブの操作と診断情報の表示",
  },
  {
    id: "workbench",
    description: "本体・ワークスペースまわりの情報の参照と安全な操作",
  },
];

/** 💡 権限IDから分類への対応。カタログの全権限を網羅する。 */
const PERMISSION_CATEGORIES: Readonly<Record<string, PermissionCategoryId>> = {
  commands: "contribution",
  languages: "contribution",
  tasks: "contribution",
  "debug.configurations": "contribution",
  snippets: "contribution",
  keybindings: "contribution",
  themes: "contribution",
  icons: "contribution",
  "workspace.read": "workspace",
  "workspace.write": "workspace",
  "workspace.events": "workspace",
  "workspace.watch": "workspace",
  "workspace.search": "workspace",
  notifications: "window",
  statusbar: "window",
  quickpick: "window",
  inputbox: "window",
  progress: "window",
  output: "window",
  treeview: "window",
  webview: "window",
  "terminal.create": "execution",
  "debug.start": "execution",
  configuration: "storage",
  secrets: "storage",
  diagnostics: "editor",
  editor: "editor",
  tabs: "editor",
};

/** 💡 権限1件の公開情報。この拡張が宣言しているかは Main 側で付ける。 */
export interface PermissionInfo {
  id: string;
  since: string;
  description: string;
  category: PermissionCategoryId;
  namespace: string;
}

/** 💡 権限の情報が持つ項目。 */
export const PERMISSION_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "権限ID" },
  {
    name: "since",
    required: true,
    description: "その権限が拡張APIへ入った版",
  },
  { name: "description", required: true, description: "権限の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（contribution / workspace / window / execution / storage / editor / workbench）",
  },
  {
    name: "namespace",
    required: true,
    description: "権限IDの名前空間（最初の区切りまでの部分）",
  },
  {
    name: "declared",
    required: true,
    description: "この拡張がマニフェストで宣言しているか",
  },
];

/** 💡 権限IDの分類を返す。workbench.* はまとめて workbench 分類。 */
export function permissionCategoryForId(id: string): PermissionCategoryId {
  if (id.startsWith("workbench.")) return "workbench";
  return PERMISSION_CATEGORIES[id] ?? "contribution";
}

function asPermissionInfo(
  capability: ExtensionCapabilityDefinition,
): PermissionInfo {
  const separator = capability.id.indexOf(".");
  return {
    id: capability.id,
    since: capability.since,
    description: capability.description,
    category: permissionCategoryForId(capability.id),
    namespace:
      separator === -1 ? capability.id : capability.id.slice(0, separator),
  };
}

/** 💡 権限カタログの一覧。extension-api.ts のカタログから生成する。 */
export const PERMISSIONS: readonly PermissionInfo[] =
  EXTENSION_CAPABILITIES.map(asPermissionInfo);

/** 💡 IDから権限を取り出す。未知のIDは null。 */
export function permissionForId(id: string): PermissionInfo | null {
  return PERMISSIONS.find((permission) => permission.id === id) ?? null;
}
