// ⚙️ Settings schema.
//
// 🧩 Every setting the app understands is declared here with its type,
// range, default and scope. "user"-scoped keys are security
// sensitive by policy: a workspace (which is untrusted content) can
// never set them, so they are filtered out of the workspace layer.

import {
  COLOR_THEME_IDS,
  DEFAULT_COLOR_THEME_ID,
} from "../../shared/color-themes.ts";

export type SettingValue = boolean | number | string;

export type SettingDef = {
  key: string;
  type: "number" | "string" | "boolean" | "enum";
  default: SettingValue;
  min?: number;
  max?: number;
  maxLength?: number;
  values?: string[];
  scope: "both" | "user";
};

export const SETTING_DEFS: SettingDef[] = [
  {
    key: "editor.fontSize",
    type: "number",
    default: 14,
    min: 8,
    max: 72,
    scope: "both",
  },
  {
    key: "editor.fontFamily",
    type: "string",
    default: "",
    maxLength: 200,
    scope: "both",
  },
  {
    key: "editor.tabSize",
    type: "number",
    default: 2,
    min: 1,
    max: 8,
    scope: "both",
  },
  {
    key: "editor.wordWrap",
    type: "enum",
    default: "off",
    values: ["off", "on"],
    scope: "both",
  },
  {
    key: "editor.minimap.enabled",
    type: "boolean",
    default: false,
    scope: "both",
  },
  {
    key: "workbench.colorTheme",
    type: "enum",
    default: DEFAULT_COLOR_THEME_ID,
    values: COLOR_THEME_IDS,
    scope: "user",
  },
];

/** 💡 The definition for a key, or undefined for an unknown key. */
export function settingDef(key: string): SettingDef | undefined {
  return SETTING_DEFS.find((def) => def.key === key);
}

/**
 * Validates one value against its definition and returns it
 * unchanged. Any mismatch throws with a Japanese reason.
 */
export function validateSettingValue(
  def: SettingDef,
  value: unknown,
): SettingValue {
  switch (def.type) {
    case "number": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`${def.key} は数値で指定してください。`);
      }
      if (
        (def.min !== undefined && value < def.min) ||
        (def.max !== undefined && value > def.max)
      ) {
        throw new Error(
          `${def.key} は ${def.min}〜${def.max} の範囲で指定してください。`,
        );
      }
      return value;
    }
    case "boolean": {
      if (typeof value !== "boolean") {
        throw new Error(`${def.key} は真偽値で指定してください。`);
      }
      return value;
    }
    case "string": {
      if (typeof value !== "string") {
        throw new Error(`${def.key} は文字列で指定してください。`);
      }
      if (def.maxLength !== undefined && value.length > def.maxLength) {
        throw new Error(
          `${def.key} は ${def.maxLength} 文字以内の範囲で指定してください。`,
        );
      }
      return value;
    }
    case "enum": {
      if (typeof value !== "string" || !(def.values ?? []).includes(value)) {
        throw new Error(
          `${def.key} は ${(def.values ?? []).join(" / ")} のいずれかを指定してください。`,
        );
      }
      return value;
    }
  }
}
