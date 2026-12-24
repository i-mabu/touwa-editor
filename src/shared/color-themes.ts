// 🎨 Built-in color theme catalog.
//
// 💡 The single source of truth for the themes the
// `workbench.colorTheme` setting can select. Main validates the
// setting against these ids, the renderer mirrors the active id
// onto the document element for the CSS variables in styles.css,
// and Monaco registers one editor theme per entry. Theme ids are
// user-scoped settings, so a workspace can never recolor the app.

/** 💡 Monaco base themes a built-in theme can inherit from. */
export type MonacoThemeBase = "vs" | "vs-dark" | "hc-black";

/** 💡 One built-in color theme. */
export interface ColorTheme {
  id: string;
  label: string;
  colorScheme: "dark" | "light";
  monacoBase: MonacoThemeBase;
  monacoColors: Record<string, string>;
}

/** 💡 Theme applied when the setting is missing or unknown. */
export const DEFAULT_COLOR_THEME_ID = "touwa-dark";

/** 💡 File icon theme applied when no extension theme is selected. */
export const DEFAULT_ICON_THEME_ID = "touwa-default";

/**
 * 💡 Extension-provided themes are namespaced by scope and extension
 * id, so two extensions can use the same local theme id safely.
 */
export const EXTENSION_THEME_ID_PATTERN =
  /^extension:(?:user|workspace):[A-Za-z0-9][A-Za-z0-9._-]{0,127}:[a-z0-9][a-z0-9._-]{0,63}$/;

/** 💡 Whether a setting value can name a built-in or extension theme. */
export function isColorThemeSettingId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 256 &&
    (isColorThemeId(value) || EXTENSION_THEME_ID_PATTERN.test(value))
  );
}

/** 💡 Whether a setting value can name the default or extension icons. */
export function isIconThemeSettingId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 256 &&
    (value === DEFAULT_ICON_THEME_ID ||
      EXTENSION_THEME_ID_PATTERN.test(value))
  );
}

/** 💡 Every built-in theme, in settings-panel order. */
export const COLOR_THEMES: ColorTheme[] = [
  {
    id: "touwa-dark",
    label: "Touwa Dark（ダーク）",
    colorScheme: "dark",
    monacoBase: "vs-dark",
    monacoColors: {
      "editor.background": "#1e1e1e",
      "editor.foreground": "#d9e1ee",
      "editor.lineHighlightBackground": "#25334a66",
      "editor.selectionBackground": "#61a8ff55",
      "editorCursor.foreground": "#61a8ff",
      "editorLineNumber.foreground": "#738198",
      "editorLineNumber.activeForeground": "#d9e1ee",
      "editorWidget.background": "#1e2531",
      "editorWidget.border": "#2b3443",
    },
  },
  {
    id: "touwa-light",
    label: "Touwa Light（ライト）",
    colorScheme: "light",
    monacoBase: "vs",
    monacoColors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#1f2733",
      "editor.lineHighlightBackground": "#e8eef7",
      "editor.selectionBackground": "#2f6fd055",
      "editorCursor.foreground": "#2f6fd0",
      "editorLineNumber.foreground": "#8a94a6",
      "editorLineNumber.activeForeground": "#1f2733",
      "editorWidget.background": "#f4f6fa",
      "editorWidget.border": "#c9d2df",
    },
  },
  {
    id: "touwa-high-contrast",
    label: "Touwa High Contrast（ハイコントラスト）",
    colorScheme: "dark",
    monacoBase: "hc-black",
    monacoColors: {
      "editor.background": "#000000",
      "editor.foreground": "#ffffff",
      "editor.lineHighlightBackground": "#1a1a1a",
      "editor.selectionBackground": "#ffff0066",
      "editorCursor.foreground": "#ffff00",
      "editorLineNumber.foreground": "#c8c8c8",
      "editorLineNumber.activeForeground": "#ffffff",
      "editorWidget.background": "#000000",
      "editorWidget.border": "#ffffff",
    },
  },
];

/** 💡 Ids accepted by the `workbench.colorTheme` setting. */
export const COLOR_THEME_IDS: string[] = COLOR_THEMES.map(
  (theme) => theme.id,
);

/** 💡 Whether a value names a built-in theme. */
export function isColorThemeId(value: unknown): value is string {
  return typeof value === "string" && COLOR_THEME_IDS.includes(value);
}

/**
 * Resolves an arbitrary setting value to a built-in theme.
 * Unknown values (for example a name saved before themes were
 * implemented) fall back to the default instead of breaking.
 */
export function resolveColorTheme(value: unknown): ColorTheme {
  return (
    COLOR_THEMES.find((theme) => theme.id === value) ??
    COLOR_THEMES.find((theme) => theme.id === DEFAULT_COLOR_THEME_ID) ??
    COLOR_THEMES[0]
  );
}
