// 🧩 ワークベンチ操作の上限と形式の正本。
// 💡 Main 側の上限判定もここの値を参照し、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで操作は行わない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 ワークベンチ操作の上限値。Main 側の検証はすべてこの値を正本にする。 */
export const WORKBENCH_LIMITS = {
  commandIdChars: 64,
  settingKeyChars: 128,
  terminalsReturned: 50,
  terminalIdChars: 128,
  terminalNameChars: 64,
  terminalShellChars: 64,
  taskLabelChars: 100,
  taskOutputChars: 10_000,
  runningTasksPerExtension: 4,
  operationsPerWindow: 100,
  operationWindowMs: 10_000,
  debugFramesReturned: 50,
  debugReasonChars: 128,
  debugFrameNameChars: 256,
  gitEntriesReturned: 200,
  gitLogDefault: 20,
  gitLogMax: 50,
  gitLabelChars: 256,
  gitSubjectChars: 512,
  gitAuthorNameChars: 128,
  searchQueryChars: 200,
  searchResultsDefault: 200,
  searchResultsMax: 500,
  searchLineChars: 512,
  searchesPerWindow: 10,
  searchWindowMs: 10_000,
  globPatternChars: 128,
  problemsReturned: 500,
  problemMessageChars: 512,
  problemSourceChars: 64,
  problemCodeChars: 64,
  problemSourcesReturned: 50,
  workspaceNameChars: 256,
  workspaceRootEntriesDefault: 100,
  workspaceRootEntriesMax: 200,
  workspaceExtensionsReturned: 50,
  workspaceTopDirectoriesReturned: 50,
  pathChars: 1024,
  maxPosition: 1_000_000,
} as const;

/** 💡 ワークベンチ操作の分類。 */
export type WorkbenchCategoryId =
  | "commands"
  | "settings"
  | "terminals"
  | "tasks"
  | "debug"
  | "git"
  | "search"
  | "problems"
  | "workspace";

/** 💡 ワークベンチ操作の分類の一覧と説明。 */
export const WORKBENCH_CATEGORY_VALUES: readonly {
  id: WorkbenchCategoryId;
  description: string;
}[] = [
  { id: "commands", description: "安全な本体コマンドの一覧取得と実行" },
  { id: "settings", description: "本体設定の現在値の参照" },
  { id: "terminals", description: "所有ウィンドウのターミナル状態の参照" },
  { id: "tasks", description: "ワークスペースタスクの参照・実行・停止" },
  { id: "debug", description: "所有ウィンドウのデバッグセッション状態の参照" },
  { id: "git", description: "Git の状態と履歴の参照" },
  { id: "search", description: "ワークスペース検索とファイル名検索" },
  { id: "problems", description: "問題（診断）の一覧と件数の参照" },
  { id: "workspace", description: "ワークスペースの概要と項目情報の参照" },
];

/** 💡 ワークベンチ操作の上限1件。単位は chars / count / ms のいずれか。 */
export interface WorkbenchLimitInfo {
  name: string;
  value: number;
  unit: "chars" | "count" | "ms";
  description: string;
}

/** 💡 ワークベンチ操作1件の公開情報。現在の関連件数は Main 側で付ける。 */
export interface WorkbenchOperationInfo {
  id: string;
  title: string;
  description: string;
  category: WorkbenchCategoryId;
  capability: string;
  methods: string[];
  limits: WorkbenchLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 ワークベンチ操作の情報が持つ項目。 */
export const WORKBENCH_OPERATION_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "操作のID" },
  { name: "title", required: true, description: "表示名" },
  { name: "description", required: true, description: "操作の説明" },
  {
    name: "category",
    required: true,
    description:
      "分類（commands / settings / terminals / tasks / debug / git / search / problems / workspace）",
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
    description:
      "この拡張の現在の関連件数（実行中タスク・応答待ちなど。該当しない操作は0）",
  },
];

const limit = (
  name: string,
  value: number,
  unit: WorkbenchLimitInfo["unit"],
  description: string,
): WorkbenchLimitInfo => ({ name, value, unit, description });

// 💡 ワークベンチ操作に共通する頻度の上限（拡張ごと）。
const operationLimits = (): WorkbenchLimitInfo[] => [
  limit(
    "operationsPerWindow",
    WORKBENCH_LIMITS.operationsPerWindow,
    "count",
    "時間枠あたりのワークベンチ操作の上限（拡張ごと）",
  ),
  limit(
    "operationWindowMs",
    WORKBENCH_LIMITS.operationWindowMs,
    "ms",
    "ワークベンチ操作上限の時間枠",
  ),
];

const pathLimit = (): WorkbenchLimitInfo =>
  limit(
    "pathChars",
    WORKBENCH_LIMITS.pathChars,
    "chars",
    "ワークスペース内の相対パスの最大文字数",
  );

const positionLimit = (): WorkbenchLimitInfo =>
  limit(
    "maxPosition",
    WORKBENCH_LIMITS.maxPosition,
    "count",
    "行・列などの位置の最大値",
  );

const taskLabelLimit = (): WorkbenchLimitInfo =>
  limit(
    "taskLabelChars",
    WORKBENCH_LIMITS.taskLabelChars,
    "chars",
    "ワークスペースタスクのラベルの最大文字数",
  );

/** 💡 ワークベンチ操作の一覧。全17件。 */
export const WORKBENCH_OPERATIONS: readonly WorkbenchOperationInfo[] = [
  {
    id: "getCommands",
    title: "本体コマンドの一覧",
    description:
      "拡張が実行できる安全な本体コマンド（表示切り替えなど）の一覧を返す。保存・タブを閉じる・テーマ変更などは含まない",
    category: "commands",
    capability: "workbench.commands",
    methods: ["commands.getCommands"],
    limits: [
      limit(
        "commandIdChars",
        WORKBENCH_LIMITS.commandIdChars,
        "chars",
        "本体コマンドIDの最大文字数",
      ),
    ],
    fields: [
      { name: "id", required: true, description: "本体コマンドID" },
      { name: "title", required: true, description: "表示名" },
      {
        name: "shortcut",
        required: true,
        description: "ショートカット（無い場合は null）",
      },
    ],
  },
  {
    id: "executeCommand",
    title: "本体コマンドの実行",
    description:
      "許可リストにある本体コマンドだけを所有ウィンドウで実行する。引数は渡せない",
    category: "commands",
    capability: "workbench.commands",
    methods: ["commands.executeCommand"],
    limits: [
      limit(
        "commandIdChars",
        WORKBENCH_LIMITS.commandIdChars,
        "chars",
        "本体コマンドIDの最大文字数（許可リスト外は拒否）",
      ),
      ...operationLimits(),
    ],
    fields: [
      {
        name: "commandId",
        required: true,
        description: "実行する本体コマンドID（許可リストにあるものだけ）",
      },
      {
        name: "applied",
        required: true,
        description: "実行できたか（結果として返る）",
      },
      {
        name: "command",
        required: true,
        description: "実行した本体コマンド（結果として返る）",
      },
    ],
  },
  {
    id: "getSettings",
    title: "本体設定の一覧参照",
    description:
      "本体設定の実効値を既知のキーだけに絞って返す。参照のみで変更はできない",
    category: "settings",
    capability: "workbench.settings",
    methods: ["settings.getAll"],
    limits: [
      limit(
        "settingKeyChars",
        WORKBENCH_LIMITS.settingKeyChars,
        "chars",
        "本体設定キーの最大文字数",
      ),
    ],
    fields: [
      {
        name: "key",
        required: true,
        description: "本体設定キー（既知のものだけ）",
      },
      {
        name: "value",
        required: true,
        description: "実効値（スキーマで検証済み）",
      },
    ],
  },
  {
    id: "getSetting",
    title: "本体設定1件の参照",
    description:
      "本体設定の実効値をキーで1件返す。未知のキーは拒否する。参照のみで変更はできない",
    category: "settings",
    capability: "workbench.settings",
    methods: ["settings.get"],
    limits: [
      limit(
        "settingKeyChars",
        WORKBENCH_LIMITS.settingKeyChars,
        "chars",
        "本体設定キーの最大文字数",
      ),
    ],
    fields: [
      {
        name: "key",
        required: true,
        description: "参照する本体設定キー（既知のものだけ）",
      },
      {
        name: "value",
        required: true,
        description: "実効値（結果として返る）",
      },
    ],
  },
  {
    id: "getTerminals",
    title: "ターミナル状態の参照",
    description:
      "所有ウィンドウのターミナル状態を返す。出力・入力は含めず、利用者のターミナルへの送信・終了はできない",
    category: "terminals",
    capability: "workbench.terminals",
    methods: ["window.getTerminals"],
    limits: [
      limit(
        "terminalsReturned",
        WORKBENCH_LIMITS.terminalsReturned,
        "count",
        "返すターミナルの最大件数（超えた分は切って truncated が立つ）",
      ),
      limit(
        "terminalIdChars",
        WORKBENCH_LIMITS.terminalIdChars,
        "chars",
        "ターミナルIDの最大文字数",
      ),
      limit(
        "terminalNameChars",
        WORKBENCH_LIMITS.terminalNameChars,
        "chars",
        "ターミナル名の最大文字数",
      ),
      limit(
        "terminalShellChars",
        WORKBENCH_LIMITS.terminalShellChars,
        "chars",
        "シェル名の最大文字数",
      ),
      ...operationLimits(),
    ],
    fields: [
      { name: "id", required: true, description: "ターミナルID" },
      { name: "name", required: true, description: "表示名" },
      { name: "shell", required: true, description: "シェル名" },
      { name: "mode", required: true, description: "方式（pty / pipe）" },
      {
        name: "source",
        required: true,
        description: "由来（user / extension）",
      },
      {
        name: "ownedByExtension",
        required: true,
        description: "この拡張が作成したものか",
      },
      { name: "running", required: true, description: "実行中か" },
    ],
  },
  {
    id: "getTasks",
    title: "ワークスペースタスクの一覧",
    description:
      "ワークスペースタスクのラベル・実行状態・自分が開始したタスクの直近結果を返す。command / args / cwd は含めない",
    category: "tasks",
    capability: "workbench.tasks",
    methods: ["tasks.getTasks"],
    limits: [
      taskLabelLimit(),
      limit(
        "taskOutputChars",
        WORKBENCH_LIMITS.taskOutputChars,
        "chars",
        "直近結果の標準出力・標準エラーの最大文字数（それぞれ）",
      ),
      ...operationLimits(),
    ],
    fields: [
      { name: "label", required: true, description: "タスクのラベル" },
      { name: "running", required: true, description: "実行中か" },
      {
        name: "lastResult",
        required: true,
        description:
          "自分が開始したタスクの直近結果（終了コード・出力など。無ければ null）",
      },
      {
        name: "error",
        required: true,
        description: "定義の読み込みエラー（無ければ null）",
      },
    ],
  },
  {
    id: "runTask",
    title: "ワークスペースタスクの実行",
    description:
      "ラベル指定だけでワークスペースタスクを開始する。定義は実行直前に読み直し、既存のタスク実行経路を通す",
    category: "tasks",
    capability: "workbench.tasks",
    methods: ["tasks.runTask"],
    limits: [
      taskLabelLimit(),
      limit(
        "runningTasksPerExtension",
        WORKBENCH_LIMITS.runningTasksPerExtension,
        "count",
        "同時に実行できるワークスペースタスクの上限（拡張ごと）",
      ),
      ...operationLimits(),
    ],
    fields: [
      {
        name: "label",
        required: true,
        description: "開始するタスクのラベル（コマンド文字列は指定できない）",
      },
      {
        name: "started",
        required: true,
        description: "開始できたか（結果として返る）",
      },
      {
        name: "running",
        required: true,
        description: "実行中か（結果として返る）",
      },
    ],
  },
  {
    id: "stopTask",
    title: "ワークスペースタスクの停止",
    description: "自分が開始したワークスペースタスクだけを止める",
    category: "tasks",
    capability: "workbench.tasks",
    methods: ["tasks.stopTask"],
    limits: [taskLabelLimit(), ...operationLimits()],
    fields: [
      {
        name: "label",
        required: true,
        description: "止めるタスクのラベル",
      },
      {
        name: "stopped",
        required: true,
        description: "止めたか（結果として返る）",
      },
      {
        name: "running",
        required: true,
        description: "まだ実行中か（結果として返る）",
      },
    ],
  },
  {
    id: "getDebugSession",
    title: "デバッグセッション状態の参照",
    description:
      "所有ウィンドウのデバッグセッション状態を返す。変数の値・出力は含めず、他のウィンドウのセッションは見せない",
    category: "debug",
    capability: "workbench.debug",
    methods: ["debug.getSession"],
    limits: [
      limit(
        "debugFramesReturned",
        WORKBENCH_LIMITS.debugFramesReturned,
        "count",
        "一時停止中に返すフレームの最大件数",
      ),
      limit(
        "debugReasonChars",
        WORKBENCH_LIMITS.debugReasonChars,
        "chars",
        "停止理由の最大文字数",
      ),
      limit(
        "debugFrameNameChars",
        WORKBENCH_LIMITS.debugFrameNameChars,
        "chars",
        "フレーム名の最大文字数",
      ),
      pathLimit(),
      positionLimit(),
      ...operationLimits(),
    ],
    fields: [
      { name: "active", required: true, description: "セッションが有効か" },
      {
        name: "backend",
        required: true,
        description: "後端（builtin / dap / null）",
      },
      {
        name: "status",
        required: true,
        description: "状態（idle / running / paused / terminated）",
      },
      {
        name: "reason",
        required: true,
        description: "停止理由（無ければ null）",
      },
      {
        name: "relativePath",
        required: true,
        description: "対象ファイルの相対パス（無ければ null）",
      },
      {
        name: "ownedByExtension",
        required: true,
        description: "この拡張が開始したものか",
      },
      {
        name: "frames",
        required: true,
        description:
          "一時停止中のフレーム { name, relativePath, line, column }",
      },
      {
        name: "framesTruncated",
        required: true,
        description: "フレームを上限で切ったか",
      },
    ],
  },
  {
    id: "getGitStatus",
    title: "Git 状態の参照",
    description:
      "Git の状態を返す。ステージ・コミット・プッシュなどの書き込みはできない",
    category: "git",
    capability: "workbench.git",
    methods: ["git.getStatus"],
    limits: [
      limit(
        "gitEntriesReturned",
        WORKBENCH_LIMITS.gitEntriesReturned,
        "count",
        "返す変更項目の最大件数（超えた分は切って truncated が立つ）",
      ),
      limit(
        "gitLabelChars",
        WORKBENCH_LIMITS.gitLabelChars,
        "chars",
        "ブランチ名・上流名の最大文字数",
      ),
      pathLimit(),
      ...operationLimits(),
    ],
    fields: [
      {
        name: "isRepository",
        required: true,
        description: "Git リポジトリか",
      },
      { name: "branch", required: true, description: "ブランチ名" },
      { name: "upstream", required: true, description: "上流ブランチ名" },
      { name: "ahead", required: true, description: "上流より進んだ件数" },
      { name: "behind", required: true, description: "上流より遅れた件数" },
      {
        name: "entries",
        required: true,
        description:
          "変更項目 { relativePath, originalPath, indexStatus, worktreeStatus, kind }",
      },
      {
        name: "truncated",
        required: true,
        description: "変更項目を上限で切ったか",
      },
    ],
  },
  {
    id: "getGitLog",
    title: "Git 履歴の参照",
    description:
      "Git の履歴を返す。メールアドレスは含めず、書き込みはできない",
    category: "git",
    capability: "workbench.git",
    methods: ["git.getLog"],
    limits: [
      limit(
        "gitLogDefault",
        WORKBENCH_LIMITS.gitLogDefault,
        "count",
        "件数を省略したときに返す履歴の件数",
      ),
      limit(
        "gitLogMax",
        WORKBENCH_LIMITS.gitLogMax,
        "count",
        "指定できる履歴件数の最大値",
      ),
      limit(
        "gitSubjectChars",
        WORKBENCH_LIMITS.gitSubjectChars,
        "chars",
        "コミット件名の最大文字数",
      ),
      limit(
        "gitAuthorNameChars",
        WORKBENCH_LIMITS.gitAuthorNameChars,
        "chars",
        "作者名の最大文字数",
      ),
      ...operationLimits(),
    ],
    fields: [
      {
        name: "limit",
        required: false,
        description: "返す履歴の件数（省略時は既定値）",
      },
      { name: "hash", required: true, description: "コミットハッシュ" },
      { name: "shortHash", required: true, description: "短いハッシュ" },
      { name: "subject", required: true, description: "件名" },
      { name: "authorName", required: true, description: "作者名" },
      { name: "authorTime", required: true, description: "作者時刻" },
    ],
  },
  {
    id: "search",
    title: "ワークスペース検索",
    description:
      "既存の検索経路（境界検証・除外規則）で本文検索を実行し、一致行だけを返す。置換はできない",
    category: "search",
    capability: "workbench.search",
    methods: ["search.search"],
    limits: [
      limit(
        "searchQueryChars",
        WORKBENCH_LIMITS.searchQueryChars,
        "chars",
        "検索文字列の最大文字数",
      ),
      limit(
        "searchResultsDefault",
        WORKBENCH_LIMITS.searchResultsDefault,
        "count",
        "上限を省略したときに返す一致の件数",
      ),
      limit(
        "searchResultsMax",
        WORKBENCH_LIMITS.searchResultsMax,
        "count",
        "指定できる一致件数の最大値",
      ),
      limit(
        "searchLineChars",
        WORKBENCH_LIMITS.searchLineChars,
        "chars",
        "一致行の最大文字数",
      ),
      limit(
        "globPatternChars",
        WORKBENCH_LIMITS.globPatternChars,
        "chars",
        "include / exclude パターンの最大文字数",
      ),
      limit(
        "searchesPerWindow",
        WORKBENCH_LIMITS.searchesPerWindow,
        "count",
        "時間枠あたりの本文検索の上限（拡張ごと）",
      ),
      limit(
        "searchWindowMs",
        WORKBENCH_LIMITS.searchWindowMs,
        "ms",
        "本文検索上限の時間枠",
      ),
      pathLimit(),
      ...operationLimits(),
    ],
    fields: [
      { name: "query", required: true, description: "検索文字列" },
      {
        name: "caseSensitive",
        required: false,
        description: "大文字・小文字を区別するか",
      },
      {
        name: "regex",
        required: false,
        description: "正規表現として扱うか",
      },
      {
        name: "wholeWord",
        required: false,
        description: "単語全体一致だけにするか",
      },
      {
        name: "includePattern",
        required: false,
        description: "対象を絞る glob パターン",
      },
      {
        name: "excludePattern",
        required: false,
        description: "対象から除く glob パターン",
      },
      {
        name: "maxResults",
        required: false,
        description: "返す一致の上限",
      },
      {
        name: "matches",
        required: true,
        description: "一致 { relativePath, line, column, lineText }",
      },
      {
        name: "truncated",
        required: true,
        description: "一致を上限で切ったか",
      },
      {
        name: "filesSearched",
        required: true,
        description: "検索したファイル数",
      },
      {
        name: "filesMatched",
        required: true,
        description: "一致したファイル数",
      },
    ],
  },
  {
    id: "findFiles",
    title: "ファイル名検索",
    description:
      "既存の一覧経路（除外規則）でファイル名を glob 検索し、相対パスだけを返す",
    category: "search",
    capability: "workbench.search",
    methods: ["search.findFiles"],
    limits: [
      limit(
        "globPatternChars",
        WORKBENCH_LIMITS.globPatternChars,
        "chars",
        "glob パターンの最大文字数",
      ),
      limit(
        "searchResultsDefault",
        WORKBENCH_LIMITS.searchResultsDefault,
        "count",
        "上限を省略したときに返すファイルの件数",
      ),
      limit(
        "searchResultsMax",
        WORKBENCH_LIMITS.searchResultsMax,
        "count",
        "指定できるファイル件数の最大値",
      ),
      pathLimit(),
      ...operationLimits(),
    ],
    fields: [
      { name: "pattern", required: true, description: "glob パターン" },
      {
        name: "maxResults",
        required: false,
        description: "返すファイルの上限",
      },
      {
        name: "files",
        required: true,
        description: "一致したファイルの相対パス",
      },
      {
        name: "truncated",
        required: true,
        description: "ファイルを上限で切ったか",
      },
    ],
  },
  {
    id: "getProblems",
    title: "問題の一覧",
    description:
      "所有ウィンドウの問題（tsc・言語サーバー・同じ所有ウィンドウの拡張の診断）を重要度順に返す。参照のみで変更はできない",
    category: "problems",
    capability: "workbench.problems",
    methods: ["problems.getAll"],
    limits: [
      limit(
        "problemsReturned",
        WORKBENCH_LIMITS.problemsReturned,
        "count",
        "返す問題の最大件数（超えた分は切って truncated が立つ）",
      ),
      limit(
        "problemMessageChars",
        WORKBENCH_LIMITS.problemMessageChars,
        "chars",
        "問題メッセージの最大文字数",
      ),
      limit(
        "problemSourceChars",
        WORKBENCH_LIMITS.problemSourceChars,
        "chars",
        "発生元の最大文字数",
      ),
      limit(
        "problemCodeChars",
        WORKBENCH_LIMITS.problemCodeChars,
        "chars",
        "問題コードの最大文字数",
      ),
      pathLimit(),
      positionLimit(),
      ...operationLimits(),
    ],
    fields: [
      {
        name: "severity",
        required: false,
        description: "重要度で絞る（error / warning / information / hint）",
      },
      { name: "source", required: false, description: "発生元で絞る" },
      {
        name: "relativePath",
        required: false,
        description: "相対パスで絞る",
      },
      {
        name: "maxResults",
        required: false,
        description: "返す問題の上限",
      },
      {
        name: "problems",
        required: true,
        description:
          "問題 { relativePath, line, column, endLine, endColumn, severity, message, source, code }",
      },
      {
        name: "truncated",
        required: true,
        description: "問題を上限で切ったか",
      },
      { name: "total", required: true, description: "絞り込み後の総件数" },
    ],
  },
  {
    id: "getProblemCounts",
    title: "問題の件数集計",
    description: "所有ウィンドウの問題を重要度別・発生元別に集計して返す",
    category: "problems",
    capability: "workbench.problems",
    methods: ["problems.getCounts"],
    limits: [
      limit(
        "problemSourcesReturned",
        WORKBENCH_LIMITS.problemSourcesReturned,
        "count",
        "返す発生元の最大件数",
      ),
      limit(
        "problemSourceChars",
        WORKBENCH_LIMITS.problemSourceChars,
        "chars",
        "発生元の最大文字数",
      ),
      ...operationLimits(),
    ],
    fields: [
      { name: "total", required: true, description: "問題の総件数" },
      {
        name: "bySeverity",
        required: true,
        description: "重要度別の件数",
      },
      {
        name: "bySource",
        required: true,
        description: "発生元別の件数 { source, count }",
      },
    ],
  },
  {
    id: "getWorkspaceInfo",
    title: "ワークスペースの概要",
    description:
      "既存の一覧経路（境界検証・除外規則）でワークスペースの概要を返す。絶対パスと本文は含めない",
    category: "workspace",
    capability: "workbench.workspace",
    methods: ["workspace.getInfo"],
    limits: [
      limit(
        "workspaceRootEntriesDefault",
        WORKBENCH_LIMITS.workspaceRootEntriesDefault,
        "count",
        "上限を省略したときに返すルート項目の件数",
      ),
      limit(
        "workspaceRootEntriesMax",
        WORKBENCH_LIMITS.workspaceRootEntriesMax,
        "count",
        "指定できるルート項目件数の最大値",
      ),
      limit(
        "workspaceNameChars",
        WORKBENCH_LIMITS.workspaceNameChars,
        "chars",
        "フォルダー名・項目名の最大文字数",
      ),
      limit(
        "workspaceExtensionsReturned",
        WORKBENCH_LIMITS.workspaceExtensionsReturned,
        "count",
        "返す拡張子別集計の最大件数",
      ),
      limit(
        "workspaceTopDirectoriesReturned",
        WORKBENCH_LIMITS.workspaceTopDirectoriesReturned,
        "count",
        "返す最上位フォルダー別集計の最大件数",
      ),
      pathLimit(),
      ...operationLimits(),
    ],
    fields: [
      {
        name: "maxEntries",
        required: false,
        description: "返すルート項目の上限",
      },
      { name: "name", required: true, description: "フォルダー名" },
      {
        name: "rootEntries",
        required: true,
        description: "ルート項目 { name, relativePath, kind, size, mtimeMs }",
      },
      {
        name: "rootEntriesTruncated",
        required: true,
        description: "ルート項目を上限で切ったか",
      },
      {
        name: "rootFileCount",
        required: true,
        description: "ルート直下のファイル数",
      },
      {
        name: "rootDirectoryCount",
        required: true,
        description: "ルート直下のフォルダー数",
      },
      { name: "fileCount", required: true, description: "ファイル総数" },
      {
        name: "filesTruncated",
        required: true,
        description: "走査上限で切ったか",
      },
      { name: "maxDepth", required: true, description: "最大の深さ" },
      {
        name: "extensions",
        required: true,
        description: "拡張子別の集計 { extension, count }",
      },
      {
        name: "topLevelDirectories",
        required: true,
        description: "最上位フォルダー別の集計 { name, fileCount }",
      },
    ],
  },
  {
    id: "getWorkspaceEntry",
    title: "ワークスペース項目の参照",
    description:
      "ワークスペース内の項目1件を返す。存在しない・ワークスペース外を指す場合は区別せず null を返す",
    category: "workspace",
    capability: "workbench.workspace",
    methods: ["workspace.getEntry"],
    limits: [
      limit(
        "workspaceNameChars",
        WORKBENCH_LIMITS.workspaceNameChars,
        "chars",
        "項目名の最大文字数",
      ),
      pathLimit(),
      ...operationLimits(),
    ],
    fields: [
      {
        name: "relativePath",
        required: true,
        description: "参照する項目の相対パス",
      },
      { name: "name", required: true, description: "項目名" },
      {
        name: "kind",
        required: true,
        description: "種別（file / directory）",
      },
      {
        name: "size",
        required: true,
        description: "大きさ（フォルダーは null）",
      },
      { name: "mtimeMs", required: true, description: "更新時刻" },
    ],
  },
];

/** 💡 IDからワークベンチ操作を取り出す。未知のIDは null。 */
export function workbenchOperationForId(
  id: string,
): WorkbenchOperationInfo | null {
  return WORKBENCH_OPERATIONS.find((operation) => operation.id === id) ?? null;
}
