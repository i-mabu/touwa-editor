// ⚙️ Layered settings service.
//
// 💡 Effective settings are merged from three layers, lowest first:
// schema defaults < the user's settings.json < the workspace's
// .touwa/settings.json. Each file layer is validated as a whole —
// one bad key invalidates that layer (with the reason reported)
// instead of applying a partial layer. Only the user layer is
// writable, and a broken existing user file is never overwritten.

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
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

/**
 * Parses one settings file layer. Unknown keys throw; keys whose
 * scope excludes this layer are silently filtered out.
 */
export function parseSettingsFile(
  text: string,
  scope: "user" | "workspace",
): Record<string, SettingValue> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("設定ファイルの JSON が不正です。");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("設定ファイルの形式が不正です。");
  }
  const values: Record<string, SettingValue> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const def = settingDef(key);
    if (def === undefined) {
      throw new Error(`未知の設定キーです: ${key}`);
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
    values[key] = validateSettingValue(def, value);
  }
  return values;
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
    return { values: parseSettingsFile(text, scope), error: null };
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

/**
 * Writes one key to the user layer and returns the new effective
 * settings. Refuses to overwrite a broken existing user file.
 */
export async function setUserSetting(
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
  let existingText: string | null = null;
  try {
    existingText = await readFile(userSettingsPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (existingText !== null) {
    try {
      current = parseSettingsFile(existingText, "user");
    } catch (error) {
      throw new Error(
        `現在のユーザー設定に問題があります: ${error instanceof Error ? error.message : "不明なエラー"}`,
      );
    }
  }
  const next = { ...current, [key]: validated };
  await mkdir(path.dirname(userSettingsPath), { recursive: true });
  const tempPath = `${userSettingsPath}.touwa-tmp-${process.pid}`;
  await writeFile(tempPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  await rename(tempPath, userSettingsPath);
  return getEffectiveSettings(userSettingsPath, workspaceRoot);
}
