// 💡 画面表示用エラーメッセージの整形。
//
// 💡 ElectronのIPC経由で届くエラーは
// 「Error invoking remote method 'git:status': Error: ...」
// のような生の接頭辞付きで、ワークスペース未オープンなど
// 通常状態まで英語の赤文字エラーとして見えてしまう。
// 接頭辞を取り除き、既知の通常状態は日本語の案内へ寄せる。

export const NO_WORKSPACE_MESSAGE =
  "フォルダーが開かれていません。「フォルダーを開く」からワークスペースを開いてください。";

const IPC_PREFIX = /^Error invoking remote method '[^']*':\s*/;
const ERROR_PREFIX = /^Error:\s*/;

export function isNoWorkspaceError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.includes("No workspace is open");
}

export function displayErrorMessage(error: unknown): string {
  if (isNoWorkspaceError(error)) return NO_WORKSPACE_MESSAGE;
  const raw = error instanceof Error ? error.message : String(error);
  const stripped = raw.replace(IPC_PREFIX, "").replace(ERROR_PREFIX, "");
  return stripped === "" ? raw : stripped;
}
