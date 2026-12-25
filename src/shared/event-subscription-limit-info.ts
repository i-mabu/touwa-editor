// 🔔 イベント購読制限まわりの規則と上限の正本。
// 💡 上限はイベント購読まわりの実在する制限を集約し、
// 💡 Main 側も同じ値を参照して、拡張APIへ返す情報と実際の制限が
// 💡 ずれないようにする。参照のみで上限は変更できず、パス・本文・
// 💡 設定値・秘密情報・他の拡張の状態は返さない。
// 💡 ファイル監視・ワークスペース参照の情報とは分離した権限ゲートにする。

import {
  EXTENSION_CAPABILITIES,
  EXTENSION_EVENT_TYPES,
} from "./extension-api.ts";
import type { RegistrationFieldInfo } from "./keybinding-snippet-info.ts";
import { WORKBENCH_LIMITS } from "./workbench-info.ts";

/** 💡 イベント購読制限まわりの上限値。Main 側も同じ値を参照する。 */
export const EVENT_SUBSCRIPTION_LIMIT_LIMITS = {
  ruleCount: 16,
  categoryCount: 6,
  subscriptionRuleCount: 3,
  handlerRuleCount: 3,
  deliveryRuleCount: 3,
  payloadRuleCount: 3,
  requestRuleCount: 3,
  accessRuleCount: 1,
  eventTypes: EXTENSION_EVENT_TYPES.length,
  subscriptionsPerType: 32,
  maxSubscriptions: EXTENSION_EVENT_TYPES.length * 32,
  payloadFields: 3,
  pathChars: WORKBENCH_LIMITS.pathChars,
  capabilityCatalogCount: EXTENSION_CAPABILITIES.length,
  operationsPerWindow: WORKBENCH_LIMITS.operationsPerWindow,
  operationWindowMs: WORKBENCH_LIMITS.operationWindowMs,
  rulesReturned: 100,
  ruleIdChars: 64,
} as const;

/** 💡 イベント購読制限まわりの分類。 */
export type EventSubscriptionLimitCategoryId =
  | "subscription" | "handler" | "delivery"
  | "payload" | "request" | "access";

/** 💡 イベント購読制限まわりの分類の一覧と説明。 */
export const EVENT_SUBSCRIPTION_LIMIT_CATEGORY_VALUES: readonly {
  id: EventSubscriptionLimitCategoryId; description: string;
}[] = [
  { id: "subscription", description: "イベント種別と購読件数の上限の扱い" },
  { id: "handler", description: "ハンドラーの検証・登録・解除の扱い" },
  { id: "delivery", description: "配信先の所有・準備状態・権限の扱い" },
  { id: "payload", description: "イベントへ載せる項目と相対パスの扱い" },
  { id: "request", description: "この情報の参照の頻度と一覧・IDの入力検証の扱い" },
  { id: "access", description: "参照のみであることと分離・利用可否の扱い" },
];

/** 💡 イベント購読制限まわりの上限1件。単位は count / chars / ms。 */
export interface EventSubscriptionLimitLimitInfo {
  name: string; value: number;
  unit: "count" | "chars" | "ms";
  description: string;
}

/** 💡 イベント購読制限まわりの規則1件の公開情報。 */
export interface EventSubscriptionLimitRuleInfo {
  id: string; title: string; description: string;
  category: EventSubscriptionLimitCategoryId; pattern: string | null;
  examples: string[]; limits: EventSubscriptionLimitLimitInfo[];
  fields: RegistrationFieldInfo[];
}

/** 💡 イベント購読制限まわりの規則が持つ項目。 */
export const EVENT_SUBSCRIPTION_LIMIT_RULE_FIELDS:
  readonly RegistrationFieldInfo[] = [
  { name: "id", required: true, description: "規則のID" },
  { name: "title", required: true, description: "規則の表示名" },
  { name: "description", required: true, description: "規則の説明" },
  { name: "category", required: true,
    description: "分類（subscription / handler / delivery / payload / request / access）" },
  { name: "pattern", required: true,
    description: "対象の書き方（決まっていない規則は null）" },
  { name: "examples", required: true, description: "書き方や状態の例" },
  { name: "limits", required: true,
    description: "上限の一覧（名前・値・単位・説明）" },
  { name: "fields", required: true,
    description: "入れ子の項目の説明（入れ子が無い規則は空）" },
];

function eslLimit(name: string, value: number,
  unit: EventSubscriptionLimitLimitInfo["unit"],
  description: string): EventSubscriptionLimitLimitInfo {
  return { name, value, unit, description };
}
const L = EVENT_SUBSCRIPTION_LIMIT_LIMITS;

/** 💡 イベント購読制限まわりの規則の一覧。Main 側と同じ上限を参照する。 */
export const EVENT_SUBSCRIPTION_LIMIT_RULES:
  readonly EventSubscriptionLimitRuleInfo[] = [
  { id: "subscription.types", title: "購読できるイベント種別",
    description: "購読できるのは保存・ファイル変更・作成・削除・改名・ワークスペース変更の決まった種別だけで、未知の種別は日本語エラーで拒否する",
    category: "subscription", pattern: "workspace.onDidSaveTextDocument(handler)",
    examples: [...EXTENSION_EVENT_TYPES],
    limits: [eslLimit("eventTypes", L.eventTypes, "count", "購読できるイベント種別"),
      eslLimit("subscriptionRuleCount", L.subscriptionRuleCount, "count", "購読まわりの規則の件数")],
    fields: [] },
  { id: "subscription.perType", title: "種別ごとの購読上限",
    description: "同じイベント種別の購読は拡張ごとに上限件数までで、超えた購読は拒否する。購読先や本文は返さない",
    category: "subscription", pattern: null, examples: [],
    limits: [eslLimit("subscriptionsPerType", L.subscriptionsPerType, "count", "同じ種別の購読件数（拡張ごと）")],
    fields: [] },
  { id: "subscription.total", title: "全種別の購読上限",
    description: "全種別を上限まで購読した場合の合計が拡張ごとの最大購読件数になる。種別ごとの上限を超えては購読できない",
    category: "subscription", pattern: null, examples: [],
    limits: [eslLimit("maxSubscriptions", L.maxSubscriptions, "count", "全種別の購読件数の合計（拡張ごと）")],
    fields: [{ name: "subscriptionCount", required: true, description: "この拡張の現在の購読件数" }] },
  { id: "handler.function", title: "ハンドラーの検証",
    description: "ハンドラーは関数だけを受け付け、関数でない指定は日本語エラーで拒否する。ハンドラー自体は返さない",
    category: "handler", pattern: null, examples: [],
    limits: [eslLimit("handlerRuleCount", L.handlerRuleCount, "count", "ハンドラーまわりの規則の件数")],
    fields: [] },
  { id: "handler.registration", title: "購読登録の扱い",
    description: "購読は拡張ホスト側のハンドラー集合とMain側の種別ごとの件数の両方へ登録し、Main側の検証を通らない購読へは配信しない",
    category: "handler", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "handler.dispose", title: "購読解除の扱い",
    description: "返された購読を破棄するとハンドラーを外し、Main側の種別ごとの件数を減らす。件数が無くなった種別へは配信しない",
    category: "handler", pattern: "subscription.dispose()", examples: [],
    limits: [], fields: [] },
  { id: "delivery.owner", title: "所有ウィンドウへの配信",
    description: "イベントは発生した所有ウィンドウに属する拡張だけへ届け、他のウィンドウの拡張へは届けない",
    category: "delivery", pattern: null, examples: [],
    limits: [eslLimit("deliveryRuleCount", L.deliveryRuleCount, "count", "配信まわりの規則の件数")],
    fields: [] },
  { id: "delivery.ready", title: "準備完了後の配信",
    description: "activateが完了して実行可能になった拡張だけへ配信し、準備中や終了済みの拡張へは届けない",
    category: "delivery", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "ready", required: true, description: "activate が完了して実行可能か" }] },
  { id: "delivery.capability", title: "権限と購読の両方による配信",
    description: "workspace.eventsを宣言し、その種別を購読している拡張だけへ配信する。権限だけ、または購読だけでは届かない",
    category: "delivery", pattern: null, examples: [],
    limits: [], fields: [] },
  { id: "payload.fields", title: "イベントへ載せる項目",
    description: "イベントへ載せるのは相対パス・新しい相対パス・ワークスペース有無の最小限の項目だけで、本文や絶対パスは含めない。この情報では項目名の説明だけを返す",
    category: "payload", pattern: null,
    examples: ["relativePath", "newRelativePath", "hasWorkspace"],
    limits: [eslLimit("payloadFields", L.payloadFields, "count", "イベントへ載せる項目"),
      eslLimit("payloadRuleCount", L.payloadRuleCount, "count", "ペイロードまわりの規則の件数")],
    fields: [
      { name: "relativePath", required: false, description: "ワークスペース内の相対パス" },
      { name: "newRelativePath", required: false, description: "改名後のワークスペース内の相対パス" },
      { name: "hasWorkspace", required: false, description: "ワークスペースがあるか" }] },
  { id: "payload.path", title: "相対パスの検証",
    description: "相対パスは空でなく上限文字以内で、絶対パスでないものだけを載せる。検証できないパスは項目ごと落とす。この情報ではパスを返さない",
    category: "payload", pattern: null, examples: [],
    limits: [eslLimit("pathChars", L.pathChars, "chars", "相対パスの長さ")],
    fields: [] },
  { id: "payload.workspace", title: "ワークスペース有無の扱い",
    description: "ワークスペース有無は真偽値へ整えて載せ、設定値やフォルダーの場所は含めない",
    category: "payload", pattern: null, examples: [],
    limits: [],
    fields: [{ name: "hasWorkspace", required: true, description: "この拡張にワークスペースが割り当てられているか" }] },
  { id: "request.rate", title: "この情報の参照頻度",
    description: "この情報の参照はワークベンチ操作と共通に拡張ごとの時間枠あたりの件数で数え、上限を超える参照は拒否する",
    category: "request", pattern: null, examples: [],
    limits: [eslLimit("operationsPerWindow", L.operationsPerWindow, "count", "時間枠あたりのワークベンチ操作（拡張ごと）"),
      eslLimit("operationWindowMs", L.operationWindowMs, "ms", "ワークベンチ操作上限の時間枠"),
      eslLimit("requestRuleCount", L.requestRuleCount, "count", "参照まわりの規則の件数")],
    fields: [] },
  { id: "request.validation", title: "一覧とIDの入力検証",
    description: "規則の一覧には返す上限件数があり、分類は決まった値だけを受け付ける。規則IDには上限文字があり、形式が不正な指定は日本語エラーで拒否し、未知のIDは null を返す",
    category: "request", pattern: "eventSubscriptionLimitInfo.getAll(options?)",
    examples: [],
    limits: [eslLimit("rulesReturned", L.rulesReturned, "count", "返す規則の件数"),
      eslLimit("ruleIdChars", L.ruleIdChars, "chars", "規則IDの長さ")],
    fields: [] },
  { id: "request.selfCounts", title: "自身の件数の参照",
    description: "自身の参照ではこの拡張の可否と購読件数・上限だけを返し、購読先のパスや他の拡張の購読は返さない",
    category: "request", pattern: "eventSubscriptionLimitInfo.getSelf()",
    examples: [], limits: [],
    fields: [
      { name: "subscribedTypeCount", required: true, description: "この拡張が購読している種別の件数" },
      { name: "subscriptionCount", required: true, description: "この拡張の現在の購読件数" },
      { name: "registeredCommandCount", required: true, description: "この拡張が登録したコマンドの件数" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
  { id: "access.capabilityGate", title: "権限ごとの分離と参照のみ",
    description: "イベント購読には workspace.events の宣言が必要で、この参照は workbench.eventSubscriptionLimitInfo とは分離した権限ゲートにし、ファイル監視制限の情報の参照（workbench.fileWatcherLimitInfo）やプロセス実行制限の情報の参照（workbench.processExecutionLimitInfo）とも分離する。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、返るのは規則とこの拡張自身の可否・件数・上限だけ。参照のみで上限・権限・購読は変更できず、境界と上限の検証はすべて Main 側で行う。既定無効・隔離・fail-closed の扱いはこの参照では緩められない",
    category: "access", pattern: null, examples: [],
    limits: [eslLimit("ruleCount", L.ruleCount, "count", "イベント購読まわりの規則の件数"),
      eslLimit("categoryCount", L.categoryCount, "count", "イベント購読まわりの分類の件数"),
      eslLimit("accessRuleCount", L.accessRuleCount, "count", "分離・権限まわりの規則の件数"),
      eslLimit("capabilityCatalogCount", L.capabilityCatalogCount, "count", "権限カタログの件数")],
    fields: [
      { name: "canUseWorkspaceEvents", required: true, description: "この拡張が workspace.events を宣言しているか" },
      { name: "canUseFileWatcherLimitInfo", required: true, description: "この拡張が workbench.fileWatcherLimitInfo を宣言しているか" },
      { name: "canUseProcessExecutionLimitInfo", required: true, description: "この拡張が workbench.processExecutionLimitInfo を宣言しているか" },
      { name: "canUseEventSubscriptionLimitInfo", required: true, description: "この拡張が workbench.eventSubscriptionLimitInfo を宣言しているか" },
      { name: "ready", required: true, description: "activate が完了して実行可能か" },
      { name: "capabilityCount", required: true, description: "この拡張が宣言した権限の件数" }] },
];

/** 💡 IDからイベント購読制限まわりの規則を取り出す。未知のIDは null。 */
export function eventSubscriptionLimitRuleForId(
  id: string,
): EventSubscriptionLimitRuleInfo | null {
  return EVENT_SUBSCRIPTION_LIMIT_RULES.find((rule) => rule.id === id) ?? null;
}
