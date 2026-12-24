// 🧩 拡張の有効化まわりの規則と上限の正本。
// 💡 Main 側の起動・停止判定もここの値を参照し、拡張APIへ返す情報と
// 💡 実際の制限がずれないようにする。参照のみで有効化・無効化はしない。

import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { MANIFEST_LIMITS } from "./manifest-info.ts";

/** 💡 有効化まわりの上限値。Main 側の判定はすべてこの値を正本にする。 */
export const ACTIVATION_LIMITS = {
  activationTimeoutMs: 10_000,
  invokeTimeoutMs: 30_000,
  deactivateGraceMs: 2_500,
  maxEnabledIds: 200,
  maxLogs: 100,
  maxLogChars: 500,
} as const;

/** 💡 有効化まわりの分類。 */
export type ActivationCategoryId =
  | "trigger"
  | "gate"
  | "lifecycle"
  | "state";

/** 💡 有効化まわりの分類の一覧と説明。 */
export const ACTIVATION_CATEGORY_VALUES: readonly {
  id: ActivationCategoryId;
  description: string;
}[] = [
  { id: "trigger", description: "起動する契機（明示的有効化など）" },
  { id: "gate", description: "起動を止める条件（fail-closed）" },
  { id: "lifecycle", description: "起動から停止までの流れ" },
  { id: "state", description: "有効化状態の区分" },
];

/** 💡 有効化まわりの上限1件。単位は ms / count / chars のいずれか。 */
export interface ActivationLimitInfo {
  name: string;
  value: number;
  unit: "ms" | "count" | "chars";
  description: string;
}

/** 💡 有効化まわりの規則1件の公開情報。 */
export interface ActivationRuleInfo {
  id: string;
  title: string;
  description: string;
  category: ActivationCategoryId;
  pattern: string | null;
  examples: string[];
  limits: ActivationLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 有効化まわりの規則が持つ項目。 */
export const ACTIVATION_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  {
    name: "category",
    required: true,
    description: "分類（trigger / gate / lifecycle / state）",
  },
  {
    name: "pattern",
    required: true,
    description: "状態や契機の書き方（決まっていない規則は null）",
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
  unit: ActivationLimitInfo["unit"],
  description: string,
): ActivationLimitInfo {
  return { name, value, unit, description };
}

/** 💡 有効化まわりの規則の一覧。判定側の上限と同じ値を参照する。 */
export const ACTIVATION_RULES: readonly ActivationRuleInfo[] = [
  {
    id: "trigger.explicit",
    title: "明示的有効化",
    description:
      "拡張コードは既定では実行しない。利用者が拡張パネルで明示的に有効化した拡張だけを起動する",
    category: "trigger",
    pattern: "extensions:setEnabled",
    examples: [],
    limits: [],
    fields: [
      {
        name: "enabled",
        required: true,
        description: "利用者が有効化しているか",
      },
    ],
  },
  {
    id: "trigger.persisted",
    title: "保存済み有効化の自動起動",
    description:
      "有効化状態はユーザーデータへ保存され、以前に有効化された拡張は一覧取得時に自動で起動する。保存ファイルが無い・壊れている場合は何も有効化されていないものとして扱う",
    category: "trigger",
    pattern: "extensions-enabled.json",
    examples: [],
    limits: [
      limit(
        "maxEnabledIds",
        ACTIVATION_LIMITS.maxEnabledIds,
        "count",
        "保存から読み取る有効化済み拡張の件数",
      ),
    ],
    fields: [],
  },
  {
    id: "trigger.activationEvents",
    title: "activationEvents 宣言",
    description:
      "マニフェストの activationEvents は保持され公開情報に含まれるが、それ自体では起動しない。起動には明示的有効化が前提になる",
    category: "trigger",
    pattern: "activationEvents",
    examples: ["onCommand:acme.myExt.run"],
    limits: [
      limit(
        "maxActivationEvents",
        MANIFEST_LIMITS.activationEvents,
        "count",
        "宣言できる activationEvents の件数",
      ),
    ],
    fields: [
      {
        name: "activationEvents",
        required: true,
        description: "この拡張が宣言した起動契機の一覧",
      },
    ],
  },
  {
    id: "gate.compatibility",
    title: "互換でない拡張",
    description:
      "engines.touwa / apiVersion の要件を満たさない、または解釈できない拡張は起動しない",
    category: "gate",
    pattern: null,
    examples: [],
    limits: [],
    fields: [
      {
        name: "compatible",
        required: true,
        description: "互換判定を満たすか",
      },
      {
        name: "startBlocker",
        required: true,
        description: "起動を止める理由（起動できる場合は null）",
      },
    ],
  },
  {
    id: "gate.unknownCapability",
    title: "未知の権限の宣言",
    description:
      "権限カタログに無い権限を宣言する拡張は起動しない（fail-closed）",
    category: "gate",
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
    id: "gate.entry",
    title: "入口ファイルの条件",
    description:
      "main が未宣言、.js / .cjs でない、または拡張フォルダーの外を指す拡張は起動しない。入口の場所は返さない",
    category: "gate",
    pattern: "main",
    examples: ["main.js"],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.isolation",
    title: "隔離して実行",
    description:
      "拡張ごとに子プロセスを fork し、node:vm コンテキスト（文字列・Wasm のコード生成は無効）へ入口コードを閉じ込める。渡すのは touwa API と console・タイマーだけで、process や 'touwa' 以外の require へは触れない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [
      limit(
        "maxLogs",
        ACTIVATION_LIMITS.maxLogs,
        "count",
        "拡張ごとに保持するログの件数",
      ),
      limit(
        "maxLogChars",
        ACTIVATION_LIMITS.maxLogChars,
        "chars",
        "ログ1件の文字数",
      ),
    ],
    fields: [],
  },
  {
    id: "lifecycle.activate",
    title: "activate の完了待ち",
    description:
      "起動時は activate の完了（ready）まで待ち、上限を超える・致命的エラーになる・起動前に終了する場合は起動に失敗してホストを止める",
    category: "lifecycle",
    pattern: "activate",
    examples: [],
    limits: [
      limit(
        "activationTimeoutMs",
        ACTIVATION_LIMITS.activationTimeoutMs,
        "ms",
        "activate 完了までの待ち時間",
      ),
      limit(
        "invokeTimeoutMs",
        ACTIVATION_LIMITS.invokeTimeoutMs,
        "ms",
        "コマンドなどの実行結果の待ち時間",
      ),
    ],
    fields: [
      {
        name: "ready",
        required: true,
        description: "activate が完了して実行可能か",
      },
    ],
  },
  {
    id: "lifecycle.ready",
    title: "実行可能",
    description:
      "activate が完了すると ready になり、登録済みコマンドなどを実行できる。既に ready な拡張の再起動要求は現在の状態を返す",
    category: "lifecycle",
    pattern: "ready",
    examples: [],
    limits: [],
    fields: [
      {
        name: "running",
        required: true,
        description: "実行中か（ready と同じ）",
      },
      {
        name: "registeredCommandCount",
        required: true,
        description: "登録済みコマンドの件数",
      },
      {
        name: "declaredCommandCount",
        required: true,
        description: "宣言済みコマンドの件数",
      },
    ],
  },
  {
    id: "lifecycle.failure",
    title: "起動・実行の失敗",
    description:
      "宣言されていないコマンドの登録は契約違反としてホストを止める。ホストの異常終了や起動失敗の理由は拡張パネルへ表示され、他の拡張へは返さない",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "lifecycle.deactivate",
    title: "無効化と停止",
    description:
      "無効化では保存済み有効化を取り除いてから停止し、deactivate を送って猶予の後に強制終了する。所有ウィンドウが閉じると、その拡張はすべて止まる",
    category: "lifecycle",
    pattern: "deactivate",
    examples: [],
    limits: [
      limit(
        "deactivateGraceMs",
        ACTIVATION_LIMITS.deactivateGraceMs,
        "ms",
        "deactivate から強制終了までの猶予",
      ),
    ],
    fields: [],
  },
  {
    id: "lifecycle.cleanup",
    title: "停止時の片付け",
    description:
      "無効化・ホスト終了では、表示物・購読・登録・自分が作成したターミナルや開始したタスクなど、その拡張の資源を片付ける。設定と秘密情報の保管は残る",
    category: "lifecycle",
    pattern: null,
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "state.disabled",
    title: "無効",
    description:
      "有効化されていない状態。コードは実行されず、activationEvents の宣言だけでは起動しない",
    category: "state",
    pattern: "enabled: false",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "state.enabledNotRunning",
    title: "有効だが未実行",
    description:
      "有効化が保存されているが、起動に失敗したなどの理由で実行されていない状態。理由は拡張パネルへ表示される",
    category: "state",
    pattern: "enabled: true / running: false",
    examples: [],
    limits: [],
    fields: [],
  },
  {
    id: "state.running",
    title: "実行中",
    description:
      "有効化され、activate が完了して実行可能な状態。この情報APIを呼べるのはこの状態の拡張だけ",
    category: "state",
    pattern: "enabled: true / running: true",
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
];

/** 💡 IDから有効化まわりの規則を取り出す。未知のIDは null。 */
export function activationRuleForId(id: string): ActivationRuleInfo | null {
  return ACTIVATION_RULES.find((rule) => rule.id === id) ?? null;
}
