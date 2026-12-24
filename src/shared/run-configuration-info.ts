// ▶️ タスク定義・デバッグ構成の対応形式の正本。
// 💡 拡張APIへ渡すのは形式の説明だけで、実際のコマンド文字列・引数の値・
// 💡 環境変数・作業フォルダーなど実行に関わる詳細は含めない。

/** 💡 定義の項目1件の説明。値は含めない。 */
export interface RunConfigurationFieldInfo {
  name: string;
  required: boolean;
  description: string;
}

/** 💡 タスク定義の対応形式1件。 */
export interface TaskDefinitionTypeInfo {
  id: "workspace" | "npm" | "node" | "python";
  displayName: string;
  description: string;
  fields: RunConfigurationFieldInfo[];
}

/** 💡 デバッグ構成の対応形式1件。 */
export interface DebugConfigurationTypeInfo {
  id: "node" | "python" | "go" | "adapter";
  displayName: string;
  description: string;
  fields: RunConfigurationFieldInfo[];
}

/** 💡 ワークスペースタスクの定義ファイル（相対パス）。 */
export const TASK_DEFINITION_FILE = ".touwa/tasks.json";

/** 💡 デバッグアダプターの定義ファイル（相対パス）。 */
export const DEBUG_ADAPTER_FILE = ".touwa/debug.json";

const LABEL_FIELD: RunConfigurationFieldInfo = {
  name: "label",
  required: true,
  description: "表示名（100文字まで）",
};
const DETAIL_FIELD: RunConfigurationFieldInfo = {
  name: "detail",
  required: false,
  description: "説明文（256文字まで）",
};
const NAME_FIELD: RunConfigurationFieldInfo = {
  name: "name",
  required: true,
  description: "表示名（128文字まで）",
};
const PROGRAM_FIELD: RunConfigurationFieldInfo = {
  name: "program",
  required: true,
  description: "ワークスペース内の対象ファイル（相対パス）",
};

/** 💡 拡張が提供できるタスク定義の形式。実行形はアプリが決める。 */
export const TASK_DEFINITION_TYPES: readonly TaskDefinitionTypeInfo[] = [
  {
    id: "workspace",
    displayName: "ワークスペースタスク",
    description:
      ".touwa/tasks.json に定義されたタスクをラベルで参照する",
    fields: [
      LABEL_FIELD,
      DETAIL_FIELD,
      {
        name: "taskLabel",
        required: true,
        description: "tasks.json 側のラベル",
      },
    ],
  },
  {
    id: "npm",
    displayName: "npm スクリプト",
    description: "package.json のスクリプトを名前で実行する形",
    fields: [
      LABEL_FIELD,
      DETAIL_FIELD,
      {
        name: "script",
        required: true,
        description: "スクリプト名",
      },
    ],
  },
  {
    id: "node",
    displayName: "Node.js ファイル",
    description: "ワークスペース内のファイルを Node.js で実行する形",
    fields: [
      LABEL_FIELD,
      DETAIL_FIELD,
      PROGRAM_FIELD,
      {
        name: "args",
        required: false,
        description: "引数の配列（最大16件、各256文字まで）",
      },
    ],
  },
  {
    id: "python",
    displayName: "Python ファイル",
    description: "ワークスペース内のファイルを Python で実行する形",
    fields: [
      LABEL_FIELD,
      DETAIL_FIELD,
      PROGRAM_FIELD,
      {
        name: "args",
        required: false,
        description: "引数の配列（最大16件、各256文字まで）",
      },
    ],
  },
];

/** 💡 .touwa/tasks.json のタスク1件の項目。値の説明だけを持つ。 */
export const TASK_DEFINITION_FILE_FIELDS: readonly RunConfigurationFieldInfo[] =
  [
    {
      name: "label",
      required: true,
      description: "表示名で実行時の指定キー（100文字まで、重複不可）",
    },
    {
      name: "command",
      required: true,
      description: "実行ファイル名（パスを含まない名前だけ）",
    },
    {
      name: "args",
      required: true,
      description: "引数の配列（最大64件）",
    },
    {
      name: "cwd",
      required: false,
      description: "作業フォルダー（ワークスペース内の相対パス）",
    },
  ];

/** 💡 拡張が提供できるデバッグ構成の形式。後端はアプリが決める。 */
export const DEBUG_CONFIGURATION_TYPES: readonly DebugConfigurationTypeInfo[] =
  [
    {
      id: "node",
      displayName: "Node.js",
      description: "内蔵デバッガーで JavaScript / TypeScript を実行する形",
      fields: [NAME_FIELD, DETAIL_FIELD, PROGRAM_FIELD],
    },
    {
      id: "python",
      displayName: "Python",
      description: "検出できた debugpy アダプターで実行する形",
      fields: [NAME_FIELD, DETAIL_FIELD, PROGRAM_FIELD],
    },
    {
      id: "go",
      displayName: "Go",
      description: "検出できた Delve アダプターで実行する形",
      fields: [NAME_FIELD, DETAIL_FIELD, PROGRAM_FIELD],
    },
    {
      id: "adapter",
      displayName: "定義済みアダプター",
      description:
        ".touwa/debug.json のアダプターを id で参照して実行する形",
      fields: [
        NAME_FIELD,
        DETAIL_FIELD,
        PROGRAM_FIELD,
        {
          name: "adapter",
          required: true,
          description: "debug.json 側のアダプター id",
        },
      ],
    },
  ];

/** 💡 .touwa/debug.json のアダプター1件の項目。値の説明だけを持つ。 */
export const DEBUG_ADAPTER_FILE_FIELDS: readonly RunConfigurationFieldInfo[] =
  [
    {
      name: "id",
      required: true,
      description: "アダプター id（64文字まで、重複不可）",
    },
    {
      name: "command",
      required: true,
      description: "実行ファイル名（パスを含まない名前だけ）",
    },
    {
      name: "args",
      required: true,
      description: "引数の配列（最大32件、各1024文字まで）",
    },
    {
      name: "extensions",
      required: true,
      description: "対象の拡張子（最大16件）",
    },
    {
      name: "launch",
      required: false,
      description: "DAP 起動引数の追加項目（最大32キー）",
    },
  ];

function copyFields(
  fields: readonly RunConfigurationFieldInfo[],
): RunConfigurationFieldInfo[] {
  return fields.map((field) => ({ ...field }));
}

/** 💡 タスク定義の対応形式を複製して返す。 */
export function taskDefinitionTypeInfos(): TaskDefinitionTypeInfo[] {
  return TASK_DEFINITION_TYPES.map((type) => ({
    ...type,
    fields: copyFields(type.fields),
  }));
}

/** 💡 デバッグ構成の対応形式を複製して返す。 */
export function debugConfigurationTypeInfos(): DebugConfigurationTypeInfo[] {
  return DEBUG_CONFIGURATION_TYPES.map((type) => ({
    ...type,
    fields: copyFields(type.fields),
  }));
}

/** 💡 tasks.json の項目説明を複製して返す。 */
export function taskDefinitionFileFields(): RunConfigurationFieldInfo[] {
  return copyFields(TASK_DEFINITION_FILE_FIELDS);
}

/** 💡 debug.json の項目説明を複製して返す。 */
export function debugAdapterFileFields(): RunConfigurationFieldInfo[] {
  return copyFields(DEBUG_ADAPTER_FILE_FIELDS);
}
