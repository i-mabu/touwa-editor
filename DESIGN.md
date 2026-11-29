# DESIGN — Touwa Editor 再構築（v1.0.0）

このドキュメントは、Touwa Editor をゼロから再構築する際のパリティ（同等性）一覧と、再構築にあたって行った判断の記録です。

## パリティ一覧

### 維持したもの（preserved）

| 領域 | 内容 |
| --- | --- |
| スタック | Electron 45.3.1 / React 19 / TypeScript 5.9 / Monaco Editor 0.52 + @monaco-editor/react 4.6 / electron-vite 6 / electron-builder 26 / node-pty 1.1 / typescript-language-server 6.1（すべて従来と同一バージョン帯） |
| 編集 | ファイル開閉・保存（mtime 競合検出）、タブ、最大2エディタグループ、外部変更検出（ウォッチャー + 5秒ポーリング）、競合バナー、コマンドパレット、クイックオープン、行へ移動 |
| 検索 | 全文検索・置換（上限: 2000ファイル走査 / 500件 / 1MB・ファイル、深さ12）、正規表現・大文字小文字区別、置換は検索上限に縛られない |
| ワークスペース操作 | 一覧（ディレクトリ優先・隠しファイル除外、上限1000件）、作成（排他）、名前変更、削除、`.git` 等の保護パス、シンボリックリンク脱出の拒否（実パス検証） |
| Git | porcelain v2 ステータス、ログ、ステージ／アンステージ／破棄、コミット、フェッチ／プル（--ff-only）／プッシュ（上流なしは `-u origin`） |
| 診断 | ワークスペース同梱 TypeScript による `tsc --noEmit`（上限500件）と LSP 常駐診断の統合表示 |
| LSP | typescript-language-server（ワークスペース側を優先、なければ同梱分）、全文同期、補完（上限200件）・ホバー・シグネチャヘルプ、診断の購読ウィンドウへの配信 |
| ターミナル | PTY 優先・パイプフォールバック、シェル候補（Windows: PowerShell → cmd、他: $SHELL → sh） |
| デバッガー（内蔵） | Node.js `--inspect-brk` + CDP、ブレークポイント、コールスタック、変数検査（上限100件） |
| デバッガー（外部） | `.touwa/debug.json` の DAP アダプター定義、DAP セッション（初期化→起動→ブレークポイント→configurationDone） |
| タスク | `.touwa/tasks.json`（最大20件、全有全無のパース検証）、手動実行のみ、120秒タイムアウト |
| 設定 | 6キー（fontSize / fontFamily / tabSize / wordWrap / minimap.enabled / colorTheme）、既定値 ← ユーザー ← ワークスペースの3層、ユーザー層のみ書き込み可 |
| 拡張機能 | マニフェスト検出・検証・権限（capabilities）の既知／未知の切り分け、エンジン互換チェック（fail-closed）、実行はしない |
| IPC 表面 | チャンネル名・引数・戻り値の契約は従来どおり（docs/IPC_API.md） |
| セキュリティ | contextIsolation / sandbox、ナビゲーション・権限リクエストの全面拒否、引数の実行時検証、ターミナル／デバッグの所有ウィンドウ制限 |
| パッケージング | appId `com.touwa.editor`、productName「Touwa Editor」、Windows NSIS（x64、非ワンクリック、インストール先変更可）、出力 `release/` |
| CI | windows-latest / Node 22.18.0、typecheck → test → verify:all → build。release（タグ）、scheduled-ci（平日）、lockfile 更新の各ワークフロー |
| テスト | 従来のテストスイート（66件）を再現し、実サーバー／実デバッガー／実アダプターの統合テスト等を追加して69件に拡張 |
| ビルドスクリプト | ルートの `build.sh` / `build.bat`（install → typecheck → test → verify:all → build） |

### 意図的に変えたもの（intentionally different）

| 変更 | 理由 |
| --- | --- |
| バージョンを 0.1.0 → **1.0.0** にリセット | 再構築の標準ルール |
| CI（ci.yml）に `workflow_dispatch` を追加 | 手動実行できることが再構築後の標準。従来は push / pull_request のみ |
| `LICENSE` ファイルを追加 | 従来は package.json の `license: MIT` 宣言のみでファイルが存在しなかった |
| LSP サーバーをワークスペース切替時に破棄する | 従来はアプリ終了までサーバープロセスが残る既知の問題があった（docs/KNOWN_ISSUES.md）。切替時に dispose して解消 |
| `assertBareCommand` が空白を含むコマンド名を拒否する | 「裸の実行ファイル名のみ」という契約の徹底（`"node -e"` のような指定をタスク定義等で早期に弾く） |
| Git ステータスの上限を2000件 + truncated フラグで明示 | 大規模リポジトリでの無制限パースを避けるため |
| Issue テンプレートのセキュリティ連絡先 URL を正しい組織（i-mabu/touwa-editor）に修正 | 従来の config.yml は別組織のリポジトリを指していた |
| リリースノートを `docs/RELEASE_NOTES_1.0.0.md` に改名 | バージョンリセットに合わせたもの（内容は本バージョン分） |

### 削除したもの（dropped）

なし。従来の機能・ドキュメント・ワークフローはすべて再現した。

### バイナリ資産の持ち越し

なし。従来リポジトリにはアイコン等のバイナリ資産が存在しなかった（ビルドは electron-builder の既定アイコン）ため、持ち越しは発生していない。すべてのファイルを新規に作成した。

## 判断記録

1. **Monaco はセルフホストする** — @monaco-editor/react の既定 CDN ローダーはパッケージ版（オフライン）で動かないため、同梱の monaco-editor を `loader.config` で指定し、ワーカーもバンドルする。
2. **LSP / DAP のフレーミングは共通実装** — Content-Length 形式のパーサー（32MB 上限）を両プロトコルで共有する。
3. **デバッグセッションは単一・所有ウィンドウ制** — 同時に動くデバッグは1つだけとし、開始したウィンドウ以外からの操作は `Invalid debug session.` で拒否する。ターミナルも同様に所有制。
4. **設定の書き込みはユーザー層のみ** — ワークスペース設定は共有物として読み取り専用にし、アプリからの変更で他人の環境を壊さない。
5. **拡張機能は検出のみ** — マニフェスト検証と権限の可視化までを実装範囲とし、コード実行（Extension Host）は行わない。エンジン範囲が解釈できない場合は互換なし（fail-closed）として扱う。
6. **カラーテーマ設定は保存のみ** — `workbench.colorTheme` は設定として保持するが、現行バージョンではエディタ配色に反映しない（既知の制約として明記）。
7. **テストは実物で検証する** — LSP は実際の typescript-language-server、デバッガーは実際の Node.js CDP、アダプターは疑似 DAP アダプターを相手に統合テストする。GUI そのもの（Monaco の描画、ウィンドウ操作）はヘッドレス環境では検証できないため未検証として扱う。
8. **Windows CI のテスト失敗3件の修正（2026-11-29、Issue #10）** — 再作成後の初回 CI（windows-latest）で Linux では再現しない3件の失敗を確認し、それぞれ原因を確定して修正した。(1) git 実リポジトリテスト: ランナーのグローバル設定 `core.autocrlf=true` により `git restore` が CRLF で書き戻し、内容アサーションが失敗。git サービスは周囲の git 設定に従うのが仕様（旧実装と同一）のため、サービスではなくテスト側の一時リポジトリに `core.autocrlf false` を固定した。(2) runDiagnostics テスト: 再実装した `parseTscOutput` が改行を `\n` のみで分割し末尾の `\r` を除去しなかったため、Windows の CRLF 出力ではアンカー付き正規表現が一致せず診断が空になった。旧実装どおり `/\r?\n/` 分割＋各行 trim に戻し（あわせてパス部の正規表現も旧実装の非貪欲に統一）、CRLF 入力の回帰テストを追加した。(3) DebugService テスト: 起動は実パス化したスクリプトで行うのに、フレーム変換用のルートは字句パスのまま保持していたため、Windows の 8.3 短縮名（RUNNER~1 等）と正規名で前置一致せず `relativePath` が空になった。旧実装どおりルートも realpath 化して保持するよう戻し、シンボリックリンク経由のルートで同じ字句／実パスのずれを再現する回帰テストを追加した。
