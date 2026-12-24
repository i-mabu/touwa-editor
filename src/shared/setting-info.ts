// ⚙️ 設定項目の定義情報の正本。
// 💡 拡張APIへ渡すのは型・既定値・説明などの公開情報だけで、
// 💡 現在値の変更経路は提供しない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 設定項目の型。 */
export type SettingTypeId = "number" | "string" | "boolean" | "enum";

/** 💡 設定項目を指定できる範囲。user はワークスペースから指定できない。 */
export type SettingScopeId = "both" | "user";

/** 💡 設定項目の分類（キーの先頭要素）。 */
export type SettingCategoryId = "editor" | "workbench";

/** 💡 設定項目の型の一覧と説明。 */
export const SETTING_TYPE_VALUES: readonly {
  id: SettingTypeId;
  description: string;
}[] = [
  { id: "number", description: "数値（範囲があれば min〜max）" },
  { id: "string", description: "文字列（最大文字数や形式の制約がありうる）" },
  { id: "boolean", description: "真偽値" },
  { id: "enum", description: "values のいずれかの文字列" },
];

/** 💡 設定項目の範囲の一覧と説明。 */
export const SETTING_SCOPE_VALUES: readonly {
  id: SettingScopeId;
  description: string;
}[] = [
  {
    id: "both",
    description: "ユーザー設定とワークスペース設定のどちらでも指定できる",
  },
  {
    id: "user",
    description: "ユーザー設定だけで指定できる（ワークスペースからは指定不可）",
  },
];

/** 💡 設定項目の分類の一覧と説明。 */
export const SETTING_CATEGORY_VALUES: readonly {
  id: SettingCategoryId;
  description: string;
}[] = [
  { id: "editor", description: "エディタの表示と編集" },
  { id: "workbench", description: "ワークベンチ全体の見た目" },
];

/** 💡 設定項目の定義が持つ項目。 */
export const SETTING_DEFINITION_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "key", required: true, description: "設定キー（128文字まで）" },
  { name: "title", required: true, description: "表示名" },
  { name: "description", required: true, description: "項目の説明" },
  {
    name: "category",
    required: true,
    description: "分類（editor / workbench、キーの先頭要素）",
  },
  {
    name: "type",
    required: true,
    description: "型（number / string / boolean / enum）",
  },
  { name: "default", required: true, description: "既定値" },
  { name: "min", required: false, description: "数値の下限（無ければ null）" },
  { name: "max", required: false, description: "数値の上限（無ければ null）" },
  {
    name: "maxLength",
    required: false,
    description: "文字列の最大文字数（無ければ null）",
  },
  {
    name: "values",
    required: false,
    description: "enum で選べる値の一覧（enum 以外は空）",
  },
  {
    name: "pattern",
    required: false,
    description: "文字列の形式を表す正規表現（無ければ null）",
  },
  {
    name: "scope",
    required: true,
    description: "指定できる範囲（both / user）",
  },
  {
    name: "workspaceAllowed",
    required: true,
    description: "ワークスペース設定から指定できるか",
  },
];

/** 💡 設定キーから分類を取り出す。未知の先頭要素は null。 */
export function settingCategoryOf(key: string): SettingCategoryId | null {
  const head = key.split(".")[0];
  return head === "editor" || head === "workbench" ? head : null;
}
