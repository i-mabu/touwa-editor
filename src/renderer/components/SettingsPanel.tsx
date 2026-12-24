// ⚙️ Settings pane.
//
// 💡 Edits the user settings layer (the only writable layer); the
// effective values come from Main, merged over the defaults and
// the workspace layer. Text and number fields commit on blur or
// Enter, selects and checkboxes commit immediately. Number drafts
// are clamped and rounded locally before they are sent.

import { useEffect, useState } from "react";
import {
  COLOR_THEMES,
  DEFAULT_ICON_THEME_ID,
  resolveColorTheme,
} from "../../shared/color-themes.ts";
import type {
  ExtensionColorTheme,
  ExtensionIconTheme,
  SettingValue,
  SettingsLoadResult,
} from "./types.ts";

type SettingsPanelProps = {
  result: SettingsLoadResult | null;
  extensionColorThemes?: (ExtensionColorTheme & { extensionId: string })[];
  extensionIconThemes?: (ExtensionIconTheme & { extensionId: string })[];
  onSet: (key: string, value: SettingValue) => Promise<void>;
  onReload: () => Promise<void>;
};

const FONT_SIZE_MIN = 8;
const FONT_SIZE_MAX = 72;
const TAB_SIZE_MIN = 1;
const TAB_SIZE_MAX = 8;

export function SettingsPanel({
  result,
  extensionColorThemes = [],
  extensionIconThemes = [],
  onSet,
  onReload,
}: SettingsPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDrafts({});
  }, [result]);

  const value = (key: string): SettingValue | undefined =>
    result?.effective[key];

  const commit = (key: string, next: SettingValue): void => {
    setError(null);
    void onSet(key, next).catch((commitError: unknown) =>
      setError(
        commitError instanceof Error
          ? commitError.message
          : String(commitError),
      ),
    );
  };

  const numberDraft = (
    key: string,
    fallback: number,
  ): {
    text: string;
    setText: (text: string) => void;
    commitNumber: () => void;
  } => {
    const current = value(key);
    const text =
      drafts[key] ?? String(typeof current === "number" ? current : fallback);
    return {
      text,
      setText: (next: string) =>
        setDrafts((existing) => ({ ...existing, [key]: next })),
      commitNumber: () => {
        const parsed = Number(text);
        if (!Number.isFinite(parsed)) {
          setDrafts((existing) => {
            const next = { ...existing };
            delete next[key];
            return next;
          });
          return;
        }
        const min = key === "editor.fontSize" ? FONT_SIZE_MIN : TAB_SIZE_MIN;
        const max = key === "editor.fontSize" ? FONT_SIZE_MAX : TAB_SIZE_MAX;
        commit(key, Math.min(max, Math.max(min, Math.round(parsed))));
      },
    };
  };

  const fontSize = numberDraft("editor.fontSize", 14);
  // 💡 The draft fallback for tab size is 4 (the schema default of 2
  // applies whenever a real value exists in the merged settings).
  const tabSize = numberDraft("editor.tabSize", 4);
  const fontFamilyCurrent = value("editor.fontFamily");
  const fontFamilyText =
    drafts["editor.fontFamily"] ??
    (typeof fontFamilyCurrent === "string" ? fontFamilyCurrent : "");
  const selectedColorTheme = value("workbench.colorTheme");
  const colorTheme =
    typeof selectedColorTheme === "string" &&
    extensionColorThemes.some((theme) => theme.id === selectedColorTheme)
      ? selectedColorTheme
      : resolveColorTheme(selectedColorTheme).id;
  const selectedIconTheme = value("workbench.iconTheme");
  const iconTheme =
    typeof selectedIconTheme === "string" &&
    extensionIconThemes.some((theme) => theme.id === selectedIconTheme)
      ? selectedIconTheme
      : DEFAULT_ICON_THEME_ID;
  const wordWrap = value("editor.wordWrap") === "on" ? "on" : "off";
  const minimap = value("editor.minimap.enabled") !== false;

  return (
    <div className="settings-panel">
      <div className="pane-header">
        <span>SETTINGS</span>
        <span className="pane-actions">
          <button onClick={() => void onReload()}>再読み込み</button>
        </span>
      </div>
      {result?.errors.user && (
        <p className="error-text">
          ユーザー設定の読み込みエラー: {result.errors.user}
        </p>
      )}
      {result?.errors.workspace && (
        <p className="error-text">
          ワークスペース設定の読み込みエラー: {result.errors.workspace}
        </p>
      )}
      {error && <p className="error-text">{error}</p>}

      <label className="field-label" htmlFor="setting-font-size">
        フォントサイズ（8–72）
      </label>
      <input
        id="setting-font-size"
        className="text-input"
        type="number"
        min={FONT_SIZE_MIN}
        max={FONT_SIZE_MAX}
        value={fontSize.text}
        onChange={(event) => fontSize.setText(event.target.value)}
        onBlur={fontSize.commitNumber}
        onKeyDown={(event) => {
          if (event.key === "Enter") fontSize.commitNumber();
        }}
      />

      <label className="field-label" htmlFor="setting-font-family">
        フォントファミリー（空欄で既定）
      </label>
      <input
        id="setting-font-family"
        className="text-input"
        value={fontFamilyText}
        onChange={(event) =>
          setDrafts((existing) => ({
            ...existing,
            "editor.fontFamily": event.target.value,
          }))
        }
        onBlur={() => commit("editor.fontFamily", fontFamilyText)}
        onKeyDown={(event) => {
          if (event.key === "Enter")
            commit("editor.fontFamily", fontFamilyText);
        }}
      />

      <label className="field-label" htmlFor="setting-tab-size">
        タブサイズ（1–8）
      </label>
      <input
        id="setting-tab-size"
        className="text-input"
        type="number"
        min={TAB_SIZE_MIN}
        max={TAB_SIZE_MAX}
        value={tabSize.text}
        onChange={(event) => tabSize.setText(event.target.value)}
        onBlur={tabSize.commitNumber}
        onKeyDown={(event) => {
          if (event.key === "Enter") tabSize.commitNumber();
        }}
      />

      <label className="field-label" htmlFor="setting-word-wrap">
        ワードラップ
      </label>
      <select
        id="setting-word-wrap"
        className="text-input"
        value={wordWrap}
        onChange={(event) => commit("editor.wordWrap", event.target.value)}
      >
        <option value="off">off</option>
        <option value="on">on</option>
      </select>

      <label className="check-row">
        <input
          type="checkbox"
          checked={minimap}
          onChange={(event) =>
            commit("editor.minimap.enabled", event.target.checked)
          }
        />
        ミニマップを表示
      </label>

      <label className="field-label" htmlFor="setting-color-theme">
        カラーテーマ
      </label>
      <select
        id="setting-color-theme"
        className="text-input"
        value={colorTheme}
        onChange={(event) =>
          commit("workbench.colorTheme", event.target.value)
        }
      >
        {COLOR_THEMES.map((theme) => (
          <option key={theme.id} value={theme.id}>
            {theme.label}
          </option>
        ))}
        {extensionColorThemes.map((theme) => (
          <option key={theme.id} value={theme.id}>
            {theme.label}（{theme.extensionId}）
          </option>
        ))}
      </select>

      <label className="field-label" htmlFor="setting-icon-theme">
        ファイルアイコンテーマ
      </label>
      <select
        id="setting-icon-theme"
        className="text-input"
        value={iconTheme}
        onChange={(event) =>
          commit("workbench.iconTheme", event.target.value)
        }
      >
        <option value={DEFAULT_ICON_THEME_ID}>Touwa Default</option>
        {extensionIconThemes.map((theme) => (
          <option key={theme.id} value={theme.id}>
            {theme.label}（{theme.extensionId}）
          </option>
        ))}
      </select>
      <p className="hint-text">
        カラーテーマとファイルアイコンテーマは選択するとすぐに反映され、ユーザー設定に保存されます。有効化した拡張が提供するテーマも選べます。拡張を無効化している間は組み込み表示へ戻り、再び有効化すると選択が反映されます。ワークスペース設定（.touwa/settings.json）は読み取り専用で、ユーザー設定より優先されます（テーマはユーザー設定専用のためワークスペースでは指定できません）。
      </p>
    </div>
  );
}
