// ⚙️ Layered settings service.
//
// 💡 有効設定は既定値 < ユーザーの settings.json < ワークスペースの
// 💡 .touwa/settings.json の順に重ねる。未知キーや不正値はその
// 💡 キーだけを読み飛ばして警告し、他は適用する。書けるのは
// 💡 ユーザー層だけで、JSON自体が壊れたファイルは上書きしない。

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseJsonFileText } from "../json-file.ts";
import {
  DEFAULT_COLOR_THEME_ID,
  DEFAULT_ICON_THEME_ID,
  isColorThemeSettingId,
  isIconThemeSettingId,
} from "../../shared/color-themes.ts";
import {
  SETTING_DEFS,
  settingDef,
  validateSettingValue,
  type SettingValue,
} from "./settings-schema.ts";

export type SettingsLoadResult = {
  effective: Record<string, SettingValue>;
  errors: { user: string | null; workspace: string | null };
};

/** 💡 設定ファイル1層分の解析結果。未知キー等は警告に分けて残す。 */
export interface ParsedSettingsFile {
  values: Record<string, SettingValue>;
  warnings: string[];
  preserved: Record<string, unknown>;
}

/**
 * 💡 設定ファイル1層分を解析する。未知キーや不正値はそのキーだけを
 * 💡 読み飛ばして警告にし、他のキーは適用する（新版で追加された
 * 💡 キーを含む設定を旧版で開いても層全体を失わないため）。
 * 💡 JSON自体が壊れている場合だけ例外にする。
 */
export function parseSettingsFileDetailed(
  text: string,
  scope: "user" | "workspace",
): ParsedSettingsFile {
  let data: unknown;
  try {
    data = parseJsonFileText(text);
  } catch {
    throw new Error("設定ファイルの JSON が不正です。");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("設定ファイルの形式が不正です。");
  }
  const values: Record<string, SettingValue> = {};
  const warnings: string[] = [];
  const preserved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const def = settingDef(key);
    if (def === undefined) {
      warnings.push(`未知の設定キーを読み飛ばしました: ${key}`);
      preserved[key] = value;
      continue;
    }
    if (scope === "workspace" && def.scope === "user") continue;
    // 💡 Names saved before themes were implemented (any string was
    // accepted then) migrate to the default instead of invalidating
    // the whole layer.
    if (
      key === "workbench.colorTheme" &&
      typeof value === "string" &&
      !isColorThemeSettingId(value)
    ) {
      values[key] = DEFAULT_COLOR_THEME_ID;
      continue;
    }
    if (
      key === "workbench.iconTheme" &&
      typeof value === "string" &&
      !isIconThemeSettingId(value)
    ) {
      values[key] = DEFAULT_ICON_THEME_ID;
      continue;
    }
    try {
      values[key] = validateSettingValue(def, value);
    } catch (error) {
      warnings.push(
        `設定 ${key} を読み飛ばしました: ${error instanceof Error ? error.message : "値が不正です。"}`,
      );
      preserved[key] = value;
    }
  }
  return { values, warnings, preserved };
}

/** 💡 設定ファイル1層分の有効な値だけを返す簡易版。 */
export function parseSettingsFile(
  text: string,
  scope: "user" | "workspace",
): Record<string, SettingValue> {
  return parseSettingsFileDetailed(text, scope).values;
}

/** 💡 Merges validated layers over the schema defaults, per key. */
export function mergeSettings(
  ...layers: Record<string, SettingValue>[]
): Record<string, SettingValue> {
  const merged: Record<string, SettingValue> = {};
  for (const def of SETTING_DEFS) merged[def.key] = def.default;
  for (const layer of layers) {
    for (const [key, value] of Object.entries(layer)) {
      if (settingDef(key) !== undefined) merged[key] = value;
    }
  }
  return merged;
}

async function readLayer(
  filePath: string,
  scope: "user" | "workspace",
): Promise<{ values: Record<string, SettingValue>; error: string | null }> {
  let text: string;
  try {
    text = await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { values: {}, error: null };
    }
    return {
      values: {},
      error:
        error instanceof Error
          ? error.message
          : "設定ファイルを読めませんでした。",
    };
  }
  try {
    const parsed = parseSettingsFileDetailed(text, scope);
    return {
      values: parsed.values,
      error: parsed.warnings.length > 0 ? parsed.warnings.join(" ") : null,
    };
  } catch (error) {
    return {
      values: {},
      error:
        error instanceof Error ? error.message : "設定ファイルが不正です。",
    };
  }
}

function workspaceSettingsPath(workspaceRoot: string): string {
  return path.join(workspaceRoot, ".touwa", "settings.json");
}

/** 💡 Computes the effective settings for the current layers. */
export async function getEffectiveSettings(
  userSettingsPath: string,
  workspaceRoot: string | null,
): Promise<SettingsLoadResult> {
  const user = await readLayer(userSettingsPath, "user");
  const workspace =
    workspaceRoot === null
      ? { values: {}, error: null }
      : await readLayer(workspaceSettingsPath(workspaceRoot), "workspace");
  return {
    effective: mergeSettings(user.values, workspace.values),
    errors: { user: user.error, workspace: workspace.error },
  };
}

// 💡 同じ設定ファイルへの書き込みを直列化し、並行更新の消失を防ぐ。
const writeQueues = new Map<string, Promise<unknown>>();

/**
 * 💡 ユーザー層へ1キーを書き、新しい有効設定を返す。JSON自体が
 * 💡 壊れた既存ファイルは上書きせず、未知キーや不正値は保持した
 * 💡 まま書き戻す（前方互換）。
 */
export function setUserSetting(
  userSettingsPath: string,
  workspaceRoot: string | null,
  key: string,
  value: SettingValue,
): Promise<SettingsLoadResult> {
  const previous = writeQueues.get(userSettingsPath) ?? Promise.resolve();
  const run = previous.then(() =>
    setUserSettingNow(userSettingsPath, workspaceRoot, key, value),
  );
  writeQueues.set(
    userSettingsPath,
    run.catch(() => undefined),
  );
  return run;
}

async function setUserSettingNow(
  userSettingsPath: string,
  workspaceRoot: string | null,
  key: string,
  value: SettingValue,
): Promise<SettingsLoadResult> {
  const def = settingDef(key);
  if (def === undefined) {
    throw new Error(`未知の設定キーです: ${key}`);
  }
  const validated = validateSettingValue(def, value);

  let current: Record<string, SettingValue> = {};
  let preserved: Record<string, unknown> = {};
  let existingText: string | null = null;
  try {
    existingText = await readFile(userSettingsPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (existingText !== null) {
    try {
      const parsed = parseSettingsFileDetailed(existingText, "user");
      current = parsed.values;
      preserved = parsed.preserved;
    } catch (error) {
      throw new Error(
        `現在のユーザー設定に問題があります: ${error instanceof Error ? error.message : "不明なエラー"}`,
      );
    }
  }
  const next = { ...preserved, ...current, [key]: validated };
  await mkdir(path.dirname(userSettingsPath), { recursive: true });
  const tempPath = `${userSettingsPath}.touwa-tmp-${process.pid}-${randomUUID()}`;
  await writeFile(tempPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  await rename(tempPath, userSettingsPath);
  return getEffectiveSettings(userSettingsPath, workspaceRoot);
}
