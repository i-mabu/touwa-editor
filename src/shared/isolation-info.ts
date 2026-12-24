// 🧩 拡張ホストの隔離まわりの規則と上限の正本。
// 💡 ホスト側の入口・タイマー・終了処理もここの値を参照し、
// 💡 拡張APIへ返す情報と実際の制限がずれないようにする。
// 💡 参照のみで隔離の形は変更できない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";

/** 💡 隔離まわりの上限値。ホスト側の判定はすべてこの値を正本にする。 */
export const ISOLATION_LIMITS = {
  entryBytes: 1_000_000,
  timerMaxMs: 60_000,
  fatalExitDelayMs: 50,
  deactivateExitGraceMs: 2_000,
} as const;

/** 💡 隔離まわりの分類。 */
export type IsolationCategoryId =
  | "process"
  | "context"
  | "globals"
  | "bridge";

/** 💡 隔離まわりの分類の一覧と説明。 */
export const ISOLATION_CATEGORY_VALUES: readonly {
  id: IsolationCategoryId;
  description: string;
}[] = [
  { id: "process", description: "拡張ごとの子プロセスと入口の条件" },
  { id: "context", description: "node:vm コンテキストへの閉じ込め" },
  { id: "globals", description: "拡張へ渡すグローバルと使えないもの" },
  { id: "bridge", description: "Main との受け渡しと権限・境界の検証" },
];

/** 💡 隔離まわりの上限1件。単位は ms / bytes のいずれか。 */
export interface IsolationLimitInfo {
  name: string;
  value: number;
  unit: "ms" | "bytes";
  description: string;
}

/** 💡 隔離まわりの規則1件の公開情報。 */
export interface IsolationRuleInfo {
  id: string;
  title: string;
  description: string;
  category: IsolationCategoryId;
  pattern: string | null;
  examples: string[];
  limits: IsolationLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 隔離まわりの規則が持つ項目。 */
export const ISOLATION_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（process / context / globals / bridge）",
  },
  {
    name: "pattern",
    required: true,
    description: "隔離の形の書き方（決まっていない規則は null）",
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
  unit: IsolationLimitInfo["unit"],
  description: string,
): IsolationLimitInfo {
  return { name, value, unit, description };
}

/** 💡 隔離まわりの規則の一覧。ホスト側の上限と同じ値を参照する。 */
export const ISOLATION_RULES: readonly IsolationRuleInfo[] = [
  {
    id: "process.forkPerExtension",
    title: "拡張ごとの子プロセス",
    description:
      "有効化された拡張は1つにつき1つの子プロセス（Extension Host）を fork して実行し、Main / Renderer とは分離する。所有ウィンドウが閉じる・無効化されると、その拡張のホストは止まる",
    category: "process",
    pattern: "fork",
    examples: [],
    limits: [],
    fields: [
      {
        name: "scope",
        required: true,
        description: "この拡張のスコープ（user / workspace）",
      },
      {
        name: "running",
        required: true,
        description: "実行中か（ready と同じ）",
      },
    ],
  },
  {
    id: "process.minimalEnvironment",
    title: "最小限の起動環境",
    description:
      "ホストは環境変数 ELECTRON_RUN_AS_NODE だけを渡し、追加の実行引数は渡さずに起動する。標準入力は閉じ、標準出力・標準エラーはパイプ、Main との通信は IPC チャンネルだけを使う",
    category: "process",
    pattern: "ELECTRON_RUN_AS_NODE",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "process.entryLimit",
    title: "入口ファイルの上限",
    description:
      "入口は拡張フォルダー内の .js / .cjs 単一ファイルで、上限を超える入口やファイルでないものは実行しない。入口の場所は返さない",
    category: "process",
    pattern: "main",
    examples: ["main.js"],
    limits: [
      limit(
        "entryBytes",
        ISOLATION_LIMITS.entryBytes,
        "bytes",
        "入口ファイルの大きさ",
      ),
    ],
    fields: [],
  },
  {
    id: "process.exit",
    title: "異常時と停止時の終了",
    description:
      "起動に失敗したホストは理由を Main へ知らせてから短い猶予で終了する。無効化では deactivate の完了を待ち、上限を超えたらホスト側でも終了する",
    category: "process",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "fatalExitDelayMs",
        ISOLATION_LIMITS.fatalExitDelayMs,
        "ms",
        "起動失敗を知らせてから終了するまでの猶予",
      ),
      limit(
        "deactivateExitGraceMs",
        ISOLATION_LIMITS.deactivateExitGraceMs,
        "ms",
        "deactivate の完了を待つ上限",
      ),
    ],
    fields: [],
  },
  {
    id: "context.vmContext",
    title: "vm コンテキストへの閉じ込め",
    description:
      "入口コードはプロトタイプを持たない空のサンドボックスを基にした node:vm コンテキストの中で実行する。ホスト側のオブジェクトはそのまま渡さない",
    category: "context",
    pattern: "node:vm",
    examples: [],
    limits: [],
    fields: [
      {
        name: "isolationMode",
        required: true,
        description: "この拡張の隔離の形",
      },
    ],
  },
  {
    id: "context.codeGenerationDisabled",
    title: "コード生成の無効化",
    description:
      "vm コンテキストでは文字列からのコード生成と Wasm の生成を無効にする。eval や Function 経由で新しいコードを作ることはできない",
    category: "context",
    pattern: "codeGeneration: strings/wasm disabled",
    examples: [],
    limits: [],
    fields: [
      {
        name: "codeGeneration",
        required: true,
        description: "この拡張でのコード生成の可否",
      },
    ],
  },
  {
    id: "context.bootstrapInContext",
    title: "コンテキスト内で作るAPI",
    description:
      "touwa API・console・タイマーはコンテキスト内で作った関数だけを渡し、Main との橋渡しはクロージャの中だけに保持する。ホスト側のコンストラクタへたどる経路は断ち、ブートストラップ自体も入口実行前に取り除く",
    category: "context",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "globals.touwaOnlyRequire",
    title: "require は 'touwa' だけ",
    description:
      "拡張が require できるのは 'touwa' だけで、それ以外は日本語エラーで拒否する。Node.js の組み込みモジュールや相対パスの読み込みはできない",
    category: "globals",
    pattern: "require(\"touwa\")",
    examples: ["const touwa = require(\"touwa\");"],
    limits: [],
    fields: [
      {
        name: "requireScope",
        required: true,
        description: "この拡張が require できる範囲",
      },
    ],
  },
  {
    id: "globals.providedGlobals",
    title: "渡すグローバル",
    description:
      "グローバルとして渡すのは touwa・console・setTimeout / clearTimeout・setInterval / clearInterval・queueMicrotask だけで、入口は module / exports / require を受け取る形で実行する",
    category: "globals",
    pattern: "touwa / console / timers",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "globals.noProcessOrNode",
    title: "process と Node API なし",
    description:
      "拡張からは process へ触れず、ファイルシステムや子プロセスなどの Node.js API も渡さない。ワークスペース操作は touwa API 経由で Main の境界検証を通る",
    category: "globals",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "processAccess",
        required: true,
        description: "この拡張から process へ触れるか",
      },
    ],
  },
  {
    id: "globals.consoleShim",
    title: "console はログへ",
    description:
      "console.log / info / warn / error は文字列化して拡張のログとして Main へ送る。ホストの標準出力へ直接は書かない",
    category: "globals",
    pattern: "console.log",
    examples: ["console.log(\"ready\");"],
    limits: [],
    fields: [],
  },
  {
    id: "globals.timers",
    title: "タイマーの上限",
    description:
      "setTimeout / setInterval の待ち時間は0から上限までに丸め、Main 経由で刻む。無効化・停止では未実行のタイマーをすべて取り消す",
    category: "globals",
    pattern: "setTimeout / setInterval",
    examples: ["setTimeout(fn, 1000);"],
    limits: [
      limit(
        "timerMaxMs",
        ISOLATION_LIMITS.timerMaxMs,
        "ms",
        "タイマー1回分の待ち時間",
      ),
    ],
    fields: [],
  },
  {
    id: "bridge.jsonBridge",
    title: "JSON での受け渡し",
    description:
      "API 呼び出しと結果は JSON 文字列で Main と受け渡し、要求ごとにIDを付けて対応付ける。関数やホスト側オブジェクトそのものは渡らない",
    category: "bridge",
    pattern: "JSON",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "bridge.doubleCapabilityCheck",
    title: "権限の二重検証",
    description:
      "宣言した権限の範囲内かは、ホスト側の API 入口と Main 側の実行直前の両方で検証する。宣言外の操作はどちらでも拒否する",
    category: "bridge",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "capabilityCount",
        required: true,
        description: "この拡張が宣言した権限の件数",
      },
    ],
  },
  {
    id: "bridge.mainBoundaryValidation",
    title: "Main 側の境界検証",
    description:
      "ワークスペース境界・所有ウィンドウ・宣言済みコマンド・件数と文字数の上限は Main 側で検証してから実行する。結果の形も Main 側で検証してから返す",
    category: "bridge",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "declaredCommandCount",
        required: true,
        description: "宣言済みコマンドの件数",
      },
      {
        name: "registeredCommandCount",
        required: true,
        description: "登録済みコマンドの件数",
      },
    ],
  },
  {
    id: "bridge.frozenApi",
    title: "凍結されたAPI面",
    description:
      "touwa API と各名前空間、activate へ渡す context は凍結して渡す。API 面そのものを書き換えて権限判定を迂回することはできない",
    category: "bridge",
    pattern: "Object.freeze",
    examples: [],
    limits: [],
    fields: [
      {
        name: "ready",
        required: true,
        description: "activate が完了して実行可能か",
      },
    ],
  },
];

/** 💡 IDから隔離まわりの規則を取り出す。未知のIDは null。 */
export function isolationRuleForId(id: string): IsolationRuleInfo | null {
  return ISOLATION_RULES.find((rule) => rule.id === id) ?? null;
}
