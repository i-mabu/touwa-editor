// 📝 エディタ操作制限まわりの規則と上限の正本。
// 💡 上限値はエディター・タブ操作の正本と同じ値を参照し、Main 側の
// 💡 検証も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで制限は変更できず、本文・選択内容・
// 💡 他の拡張の状態は返さない。

import { EDITOR_TAB_LIMITS, EDITOR_TAB_OPERATIONS } from "./editor-tab-info.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 エディタ操作制限まわりの上限値。Main 側も同じ値を参照する。 */
export const EDITOR_OPERATION_LIMITS = {
  editorOperations: EDITOR_TAB_OPERATIONS.filter(
    (operation) => operation.category === "editor",
  ).length,
  textChars: EDITOR_TAB_LIMITS.textChars,
  maxPosition: EDITOR_TAB_LIMITS.maxPosition,
  pathChars: EDITOR_TAB_LIMITS.pathChars,
  languageIdChars: EDITOR_TAB_LIMITS.languageIdChars,
  pendingRequestsPerExtension: EDITOR_TAB_LIMITS.pendingRequestsPerExtension,
  requestsPerWindow: EDITOR_TAB_LIMITS.requestsPerWindow,
  requestWindowMs: EDITOR_TAB_LIMITS.requestWindowMs,
  requestTimeoutMs: EDITOR_TAB_LIMITS.requestTimeoutMs,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
} as const;

/** 💡 エディタ操作制限まわりの分類。 */
export type EditorOperationCategoryId =
  | "target" | "read" | "edit" | "selection" | "request" | "lifecycle"
  | "access";

/** 💡 エディタ操作制限まわりの分類の一覧と説明。 */
export const EDITOR_OPERATION_CATEGORY_VALUES: readonly {
  id: EditorOperationCategoryId; description: string;
}[] = [
  { id: "target", description: "操作対象のエディタとワークスペースの扱い" },
  { id: "read", description: "現在のエディタ情報の取得の扱い" },
  { id: "edit", description: "本文の書き換えの扱い" },
  { id: "selection", description: "選択範囲と表示位置の扱い" },
  { id: "request", description: "所有ウィンドウへの要求と応答の扱い" },
  { id: "lifecycle", description: "無効化・終了時の扱い" },
  { id: "access", description: "権限の分離と所有・利用可否の扱い" },
];

/** 💡 エディタ操作制限まわりの上限1件。単位は count / chars / ms。 */
export interface EditorOperationLimitInfo {
  name: string; value: number; unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 エディタ操作制限まわりの規則1件の公開情報。 */
export interface EditorOperationRuleInfo {
  id: string; title: string; description: string;
  category: EditorOperationCategoryId; pattern: string | null;
  examples: string[]; limits: EditorOperationLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 エディタ操作制限まわりの規則が持つ項目。 */
export const EDITOR_OPERATION_RULE_FIELDS: readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（target / read / edit / selection / request / lifecycle / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function eoLimit(name: string, value: number,
  unit: EditorOperationLimitInfo["unit"],
  description: string): EditorOperationLimitInfo {
  return { name, value, unit, description };
}
const L = EDITOR_OPERATION_LIMITS;

/** 💡 エディタ操作制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const EDITOR_OPERATION_RULES: readonly EditorOperationRuleInfo[] = [
  { id: "target.activeOnly", title: "現在のエディタだけが対象",
    description: "エディタ操作の対象は所有ウィンドウで現在表示中のエディタだけで、任意のタブやファイルを指定して読み書きする経路は無い。対象が無い場合は取得は null、編集・選択・表示は applied が false になる",
    category: "target", pattern: null, examples: [],
    limits: [eoLimit("editorOperations", L.editorOperations, "count", "エディタ操作の種類")],
    fields: [{ name: "editorOperationCount", required: true, description: "エディタ操作の種類の件数" }] },
  { id: "target.workspaceRequired", title: "ワークスペースが必須",
    description: "エディタ操作はワークスペースが開かれている場合だけ使え、開かれていない場合は拒否する。ワークスペースの絶対パスは拡張へ渡さない",
    category: "target", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "target.workspaceSwitch", title: "ワークスペース切り替わり時の扱い",
    description: "拡張の起動後にワークスペースが切り替わっていた場合や所有ウィンドウが閉じている場合は操作せず、対象なしとして返す（fail-closed）。ワークスペースの絶対パスは所有ウィンドウへも渡さない",
    category: "target", pattern: null, examples: [], limits: [], fields: [] },
  { id: "read.activeEditor", title: "現在のエディタの取得",
    description: "取得できるのは相対パス・言語ID・行数・未保存状態・選択範囲だけで、本文全体と絶対パスは含めない。選択範囲の文字列は上限文字で切り、切った場合は textTruncated が立つ。この情報では相対パス・選択内容を返さない",
    category: "read", pattern: "window.getActiveTextEditor()",
    examples: ["textTruncated"],
    limits: [eoLimit("textChars", L.textChars, "chars", "選択範囲の文字列の長さ"),
      eoLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      eoLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ"),
      eoLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "edit.text", title: "書き込む文字列",
    description: "書き込む文字列は必須で上限文字まで、NULを含む指定は拒否する。空文字は範囲の削除として扱う。書き込んだ内容はこの情報へ返さない",
    category: "edit", pattern: "text", examples: [],
    limits: [eoLimit("textChars", L.textChars, "chars", "書き込む文字列の長さ")],
    fields: [] },
  { id: "edit.range", title: "置き換える範囲",
    description: "範囲は行・列とも1始まりの整数で上限位置まで、開始が終了以下のものだけを受け付ける。省略時は現在の選択範囲を置き換え、範囲が本文の外へはみ出す場合は本文の範囲内へ寄せる",
    category: "edit", pattern: "range", examples: [],
    limits: [eoLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "edit.noSave", title: "保存は行わない",
    description: "編集はメモリ上のタブの内容への反映までで、ファイルへの保存は行わない。保存は利用者の保存操作（既存のワークスペース境界検証を通る経路）に委ね、編集は取り消し操作で戻せる単位として記録する",
    category: "edit", pattern: null, examples: [], limits: [], fields: [] },
  { id: "selection.range", title: "選択範囲の設定",
    description: "選択範囲は行・列とも1始まりの整数で上限位置まで、開始が終了以下のものだけを受け付ける。本文の外へはみ出す場合は本文の範囲内へ寄せ、設定後はその範囲を表示する。この情報では選択内容を返さない",
    category: "selection", pattern: "selection", examples: [],
    limits: [eoLimit("maxPosition", L.maxPosition, "count", "行・列などの位置の最大値（1始まり）")],
    fields: [] },
  { id: "selection.reveal", title: "指定行の表示",
    description: "表示する行は1始まりの整数で上限位置までだけを受け付け、本文の行数を超える指定は最終行へ寄せる。選択範囲自体は変更しない",
    category: "selection", pattern: "line", examples: [],
    limits: [eoLimit("maxPosition", L.maxPosition, "count", "行の最大値（1始まり）")],
    fields: [] },
  { id: "request.pending", title: "同時に応答を待てる要求",
    description: "所有ウィンドウへの要求は拡張ごとに同時に応答を待てる件数に上限があり、超える要求は拒否する。上限はエディタ操作・タブ操作・本体コマンド実行で共通に数える",
    category: "request", pattern: null, examples: [],
    limits: [eoLimit("pendingRequestsPerExtension", L.pendingRequestsPerExtension, "count", "同時に応答を待てる要求（拡張ごと）")],
    fields: [{ name: "pendingRequestCount", required: true, description: "この拡張の現在の応答待ち件数（エディタ・タブ操作と本体コマンド実行で共通）" }] },
  { id: "request.frequency", title: "要求の頻度",
    description: "所有ウィンドウへの要求は拡張ごとに時間枠あたりの件数に上限があり、超える要求は拒否する。上限はエディタ操作・タブ操作・本体コマンド実行で共通に数える",
    category: "request", pattern: null, examples: [],
    limits: [eoLimit("requestsPerWindow", L.requestsPerWindow, "count", "時間枠あたりの要求（拡張ごと）"),
      eoLimit("requestWindowMs", L.requestWindowMs, "ms", "要求上限の時間枠")],
    fields: [] },
  { id: "request.timeout", title: "応答待ちの上限",
    description: "所有ウィンドウの応答は上限時間まで待ち、超えた要求はタイムアウトとして拒否する。所有ウィンドウへの経路が無い環境では操作を利用できないものとして拒否する",
    category: "request", pattern: null, examples: [],
    limits: [eoLimit("requestTimeoutMs", L.requestTimeoutMs, "ms", "所有ウィンドウの応答を待つ上限")],
    fields: [] },
  { id: "request.resultValidation", title: "応答の検証",
    description: "所有ウィンドウから返った結果は Main 側で形を検証してから要求した拡張だけへ返し、形が不正な結果は対象なしとして扱う（fail-closed）。相対パス・言語ID・位置・選択文字列の上限も同じ正本で確かめる",
    category: "request", pattern: null, examples: [],
    limits: [eoLimit("textChars", L.textChars, "chars", "選択範囲の文字列の長さ"),
      eoLimit("pathChars", L.pathChars, "chars", "相対パスの長さ"),
      eoLimit("languageIdChars", L.languageIdChars, "chars", "言語IDの長さ")],
    fields: [] },
  { id: "lifecycle.cleanup", title: "無効化・終了時の片付け",
    description: "拡張を無効化するかホストが終了すると応答待ちのエディタ操作はすべて打ち切り、頻度の記録も消える。編集済みのタブの内容はそのまま残り、保存されていない変更は未保存状態として扱う",
    category: "lifecycle", pattern: null, examples: [], limits: [],
    fields: [{ name: "scope", required: true, description: "この拡張のスコープ（user / workspace）" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と検証",
    description: "エディタ操作には editor の宣言が必要で、タブ操作の tabs とは分離する。この情報の参照は workbench.editorOperationInfo とは分離した権限ゲートにし、操作の検証はすべて Main 側でも行う",
    category: "access", pattern: "editor / tabs", examples: [],
    limits: [eoLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作"),
      eoLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠")],
    fields: [
      { name: "canUseEditor", required: true, description: "この拡張が editor を宣言しているか" },
      { name: "canUseTabs", required: true, description: "この拡張が tabs を宣言しているか" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.isolation", title: "所有の分離と利用可否",
    description: "エディタ操作の要求と応答は拡張ごとに分離し、他の拡張の要求へ割り込む経路は無い。この情報では件数と利用可否だけを返し、相対パス・本文・選択内容・他の拡張の状態は返さない",
    category: "access", pattern: null, examples: [], limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
];

/** 💡 IDからエディタ操作制限まわりの規則を取り出す。未知のIDは null。 */
export function editorOperationRuleForId(
  id: string,
): EditorOperationRuleInfo | null {
  return EDITOR_OPERATION_RULES.find((rule) => rule.id === id) ?? null;
}
