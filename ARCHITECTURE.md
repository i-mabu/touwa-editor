# ARCHITECTURE

Touwa Editor の構成と設計判断の概要です。判断の経緯は [docs/adr/](docs/adr/) に、再構築時のパリティと判断記録は [DESIGN.md](DESIGN.md) にあります。

## プロセス構成

```
┌────────────────────────────────────────────────────────┐
│ Renderer (React 19 + Monaco Editor)                    │
│  App / 9ペイン / タブ状態 / LSPプロバイダー登録        │
└───────────────▲───────────────────────┬────────────────┘
                │ window.touwa (型付き)  │ IPC (invoke / event)
┌───────────────┴───────────────────────▼────────────────┐
│ Preload (contextBridge で単一グローバルを公開)          │
└───────────────▲───────────────────────┬────────────────┘
                │                       │
┌───────────────┴───────────────────────▼────────────────┐
│ Main (Electron)                                        │
│  IPC登録 / ワークスペース / Git / 診断 / タスク        │
│  ターミナル (PTY・パイプ) / LSP / デバッガー (CDP・DAP)│
│  設定 / 拡張機能（検出 + Extension Host）              │
└────────────────────────────────────────────────────────┘
```

- **Renderer** は UI 状態だけを持ち、ファイル・プロセス・Git には一切直接触れません。
- **Preload** は `window.touwa` という単一の型付き API だけを公開します。生の `ipcRenderer` は渡しません。
- **Main** がすべての実作業を行い、IPC の入口で引数を実行時検証し、操作を「そのウィンドウが開いたワークスペース」に限定します。

## ディレクトリ

| パス                    | 内容                                                            |
| ----------------------- | --------------------------------------------------------------- |
| `src/main/`             | Electron Main プロセス                                          |
| `src/main/workspace/`   | パス境界チェック、ファイルサービス、ウォッチャー                |
| `src/main/process/`     | プロセスランナー、セッション管理、PTY 管理                      |
| `src/main/git/`         | Git サービス（porcelain v2 パース）                             |
| `src/main/diagnostics/` | `tsc` 診断サービス                                              |
| `src/main/tasks/`       | タスク定義のパースと実行・停止（ラベル単位の AbortController）                                        |
| `src/main/terminal/`    | ターミナルサービス（PTY／パイプの選択）                         |
| `src/main/lsp/`         | LSP クライアントと TypeScript 言語サーバー管理                  |
| `src/main/debug/`       | 内蔵 CDP デバッガー、DAP クライアント／サービス、アダプター設定、既知アダプターの検出 |
| `src/main/extensions/`  | 拡張マニフェストの検出と検証、Extension Host（子プロセス＋vm隔離）の管理 |
| `src/main/settings/`    | 設定スキーマと3層マージ                                         |
| `src/main/ipc/`         | IPC ハンドラ登録                                                |
| `src/preload/`          | ブリッジと共有型（IPC 契約）                                    |
| `src/renderer/`         | React アプリ（`App.tsx`、各ペイン、`state/` の純粋な状態遷移）  |
| `src/shared/`              | Main / Renderer 共通の純粋な定義（カラーテーマ、拡張APIカタログ） |
| `scripts/`              | テスト（`test-*.mjs`）と検証（`verify-*.mjs`）                  |

## 主要なデータフロー

### ファイル保存と競合検出

読み込み時にスナップショット（内容・mtime・SHA-256 ハッシュ）を保持し、保存時に期待 mtime を Main へ渡します。不一致なら「File changed on disk…」で拒否し、Renderer は競合バナーを出します。書き込みは一時ファイル + rename のアトミック方式です。外部変更はウォッチャーと5秒ポーリングの二重で検出します。ウォッチャーは Windows / macOS では `fs.watch` の再帰監視、Linux ではディレクトリ単位の監視を再帰的に張り（深さ12・最大2048ディレクトリ、隠し／`node_modules` 等の重いディレクトリとシンボリックリンクは辿らない）、ディレクトリの作成・削除・置換に追随します。上限を超えた分はポーリングが拾います。

### LSP

ドキュメントを開く／変更するたびに全文同期します。補完・ホバー・シグネチャヘルプの要求前に保留中の変更をフラッシュします。診断は、そのドキュメントを同期したウィンドウにだけ配信します。サーバーはワークスペース側の `typescript-language-server` を優先し、なければアプリ同梱分を使います。ワークスペースを切り替えると旧サーバーは破棄します。

### デバッガー

対象ファイルの拡張子で後端を選びます。優先順位は `.touwa/debug.json` の定義、内蔵（`.js/.mjs/.cjs/.ts/.mts`、Node.js を `--inspect-brk` で起動し CDP で制御。TypeScript は `--experimental-strip-types`）、検出できた既知アダプター（Python/debugpy、Go/dlv）です。既知アダプターの検出は PATH の存在確認のみで何も実行しません。Rust/C/C++（lldb-dap/gdb）と Ruby（rdbg）はビルド済みバイナリや TCP 接続が前提のため検出と案内のみで、実行は `debug.json` 定義経由です。アダプター定義の `launch` で言語固有の起動引数を渡せます（`program`/`cwd`/`stopOnEntry` は上書き不可）。セッションは同時に1つだけ、開始したウィンドウだけが操作できます。

### プロセス実行

すべての子プロセスは共通ランナー経由で、`shell: false`、裸のコマンド名のみ、引数は配列、タイムアウトと出力上限つきで実行します。ターミナルの対話セッションだけはセッション管理（パイプ）／PTY 管理が担います。

### 拡張APIのバージョニング

拡張APIの現在の版（`1.11.0`）、権限カタログ（各権限の導入版つき）、バージョン範囲の評価、互換判定は `src/shared/extension-api.ts` が正本です。Main の拡張検出はマニフェストの `apiVersion` を拡張API版へ、`engines.touwa` を本体版へそれぞれ照合し、状態（互換／従来形式／互換なし）と理由を IPC 結果へ含めます。`apiVersion` 未指定の既存マニフェストは従来形式として互換扱いを維持します。拡張コードは既定では実行せず、利用者が明示的に有効化した拡張だけを Extension Host で実行します。

### Extension Host

有効化された拡張は拡張ごとに子プロセス（`src/main/extensions/extension-host.ts`、ビルドでは `out/main/extension-host.js`）を fork し、その中で `node:vm` コンテキスト（文字列・Wasm のコード生成は無効）へ入口コードを閉じ込めて実行します。拡張へ渡すのはコンテキスト内で作った `touwa` API と `console`・タイマーだけで、`process` や `'touwa'` 以外の `require` へは触れません。API 呼び出しは JSON で Main へ渡り、権限（`commands` / `notifications` / `workspace.read` / `workspace.write` / `terminal.create` / `debug.start` / `workspace.events` / `statusbar` / `quickpick` / `inputbox` / `progress` / `output` / `treeview` / `webview` / `configuration` / `secrets` / `diagnostics` / `workspace.watch` / `workspace.search` / `languages` / `tasks` / `debug.configurations`）とワークスペース境界を Main 側で検証してから実行します。イベント購読（保存・外部変更・作成・削除・名前変更・ワークスペース切替）は相対パスなど最小限のペイロードだけを、宣言して購読した拡張へ届けます。ステータスバー項目は拡張ごとに最大4個で、所有ウィンドウへ `extensions:statusBar` で配信され、無効化・ホスト終了で消えます。項目のクリックで実行できるのはマニフェスト宣言済みコマンドだけで、実行直前にも Main 側で再検証します。クイックピックは候補の `value` を Main 側だけに保持し、所有ウィンドウへは表示文字列だけを `extensions:quickPick` で渡して選択結果を添字で受け取ります。同じウィンドウでは同時に1件だけで、無効化・ホスト終了・120秒経過でキャンセルとして閉じます。入力ボックスも同じモーダル枠を共有し、入力値は要求した拡張だけへ返してログへ残さず、`password` 指定時は表示を伏せます。進捗表示は拡張ごとに最大4件を `extensions:progress` で配信し、割合は increment の累計（100で頭打ち）、キャンセルは所有ウィンドウから cancellable なものだけへ通知して拡張のトークンへ届けます。出力チャンネルは拡張ごとに最大4個・保持5万文字までで拡張ごとに分離され、所有ウィンドウへ `extensions:output` で配信されます。通知は重要度（information / warning / error）とボタンを持ち、ボタンで実行できるのはマニフェスト宣言済みコマンドだけで、実行直前にも Main 側で再検証します。ツリービューは拡張ごとに最大4個・項目合計500件・深さ8段までで、所有ウィンドウへ `extensions:treeView` で配信されます。項目の `commandArgs` は Main 側だけに保持し、クリックで実行できるのはマニフェスト宣言済みコマンドだけで、実行直前にも Main 側で再検証します。Webview パネルは拡張ごとに最大4個で、拡張が渡した本文断片（26万文字まで）を Main が CSP（外部リソース・接続・フォーム送信・フレーム埋め込みを遮断）とメッセージ用ブリッジつき文書へ組み立て、所有ウィンドウへ `extensions:webview` で配信します。表示は `sandbox="allow-scripts"` の iframe（不透明オリジン）で、親 DOM・localStorage・Node へは触れません。双方向メッセージは単純な JSON 値だけを形・大きさ・頻度で検証して通し、所有ウィンドウ以外・非表示パネルからの送信は拒否します。設定と秘密情報は `src/main/extensions/extension-storage.ts` がスコープ＋拡張IDごとに別ファイル（ファイル名は同一性キーのハッシュ、0600）へ分離してユーザーデータへ保管し、他拡張・レンダラー・ログへ値を渡しません。秘密情報は Electron `safeStorage` で暗号化できる場合だけ保存し、平文バックエンド等で暗号化できない環境では拒否します。同時更新は直列化し、原子的に置き換えます。診断コレクションは拡張ごとに最大4個・コレクションごとに最大500件で拡張ごとに分離され、所有ウィンドウへ `extensions:diagnostics` で配信されて Problems パネルへ tsc・LSP 診断と統合表示されます。診断対象はワークスペース内の相対パスだけを受け付け、絶対パス・`..`・実在するシンボリックリンク経由の外向きは Main 側で拒否します。ファイル監視は拡張ごとに最大4個で、glob（`*` / `**` / `?` のみ、128文字まで）に合うワークスペース内の相対パスだけを create / change / delete（改名は delete＋create、外部変更は change）として届け、監視ごとに10秒100件で頭打ちにします。ワークスペース検索（`findFiles` / `searchText`）は本体の検索・一覧と同じ除外規則と境界検証を通り、結果は最大500件、検索は10秒に10回までです。言語機能プロバイダー（補完・ホバー・定義）は拡張ごとに最大12個で、対象言語IDで絞り、所有ウィンドウへ `extensions:languageProviders` で配信されて Renderer が Monaco へ登録します。要求は相対パス・言語ID・現在行・単語・位置だけに絞り（本文全体や絶対パスは渡さない）、頻度は拡張ごとに10秒200回・応答は5秒で頭打ちにします。結果は Main 側で件数・文字数を検証し、定義位置はワークスペース内の相対パスだけを受け付けます。定義へ移動で別ファイルを開くときはタブとして開きます。タスク／デバッグ構成プロバイダーは拡張ごとに各最大8個で、提供できるのはアプリが決めた実行形（タスクは tasks.json 参照・npm スクリプト・node / python ファイル、デバッグ構成は node / python / go / debug.json アダプター参照）だけです。定義は Main 側で検証して保持し、所有ウィンドウへは表示情報と id だけを `extensions:taskProviders` / `extensions:debugConfigurationProviders` の変更通知と一覧で渡します。実行・開始は id 指定で、直前に定義とワークスペース境界を再検証し、`adapter` 型は debug.json のアダプター実在と拡張子も検証します。取得は拡張ごとに10秒20回・応答は5秒で頭打ちにし、無効化・ホスト終了でプロバイダーと実行中の提供タスクは消えます。ターミナル・デバッグの実体は所有ウィンドウ側（IPC）が持ち、マネージャーへサービスとして注入されます。拡張は自分が作成したターミナル（最大4個）と自分が開始したデバッグセッションだけを操作でき、無効化・ホスト終了でどちらも片付けられます。シェルとデバッグ後端は本体と同じ選択・検証を通り、拡張はコマンド名を指定できません。互換でない拡張・未知の権限を宣言する拡張・入口が拡張フォルダーの外を指す拡張は起動しません。有効化状態はユーザーデータの `extensions-enabled.json` に保存され、所有ウィンドウが閉じるとホストも止まります。

### カラーテーマ

組み込みテーマ（Touwa Dark / Light / High Contrast）は `src/shared/color-themes.ts` のカタログが正本です。Main の設定スキーマが ID を検証し（ユーザー設定専用、未知の旧名は既定へ移行）、Renderer は有効な ID を `data-color-theme` として文書へ写して CSS 変数を切り替え、Monaco へも同 ID の登録済みテーマを渡します。

## 状態管理（Renderer）

タブ／グループの状態遷移は `src/renderer/state/tabs.ts` の純粋関数に寄せ、単体テストで担保しています。エディタグループは最大2つ、同じファイルのタブは全グループで1つだけです。
