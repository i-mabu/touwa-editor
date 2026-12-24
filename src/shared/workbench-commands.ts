// 🧩 拡張から実行できる本体コマンドの正本。
// 💡 保存・タブを閉じる・フォルダーを開く・テーマ変更など、ファイルや
// 💡 設定を変えるものは含めない。表示の切り替えだけに絞ることで、
// 💡 拡張が利用者の作業や設定を勝手に変えられないようにする。

/** 💡 拡張へ公開する本体コマンド1件。 */
export interface WorkbenchCommandDefinition {
  id: string;
  title: string;
  shortcut: string | null;
}

/** 💡 拡張が一覧取得・実行できる本体コマンド。 */
export const WORKBENCH_COMMANDS: readonly WorkbenchCommandDefinition[] = [
  { id: "quick-open", title: "Go to File...", shortcut: "Ctrl+P" },
  { id: "go-to-line", title: "Go to Line...", shortcut: "Ctrl+G" },
  { id: "split-right", title: "View: Split Editor Right", shortcut: null },
  {
    id: "toggle-sidebar",
    title: "View: Toggle Sidebar",
    shortcut: "Ctrl+B",
  },
  {
    id: "show-explorer",
    title: "View: Show Explorer",
    shortcut: "Ctrl+Shift+E",
  },
  {
    id: "show-search",
    title: "View: Show Search",
    shortcut: "Ctrl+Shift+F",
  },
  {
    id: "show-git",
    title: "View: Show Source Control",
    shortcut: "Ctrl+Shift+G",
  },
  {
    id: "show-problems",
    title: "View: Show Problems",
    shortcut: "Ctrl+Shift+M",
  },
  { id: "show-tasks", title: "View: Show Tasks", shortcut: null },
  {
    id: "show-terminal",
    title: "View: Show Terminal",
    shortcut: "Ctrl+`",
  },
  {
    id: "show-debug",
    title: "View: Show Debug",
    shortcut: "Ctrl+Shift+D",
  },
  {
    id: "show-extensions",
    title: "View: Show Extensions",
    shortcut: "Ctrl+Shift+X",
  },
  {
    id: "show-settings",
    title: "Preferences: Open Settings",
    shortcut: "Ctrl+,",
  },
];

/** 💡 本体コマンドIDが拡張へ公開されているかを返す。 */
export function isWorkbenchCommandId(id: string): boolean {
  return WORKBENCH_COMMANDS.some((command) => command.id === id);
}
