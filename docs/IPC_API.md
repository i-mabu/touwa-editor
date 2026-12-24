# IPC API

Renderer と Main の間の IPC 契約です。Renderer は Preload が公開する `window.touwa` API 経由でのみ Main と通信します。

## 共通ルール

- すべてのハンドラは引数を Main 側で実行時検証します。不正な引数は例外（エラーメッセージ）として Renderer に返ります
- ワークスペースを必要とするチャンネルは、そのウィンドウが `workspace:open` で開いたワークスペースに対してのみ動作します。開いていない場合は `No workspace is open.` エラーです
- パスはすべてワークスペース相対（POSIX 区切り）で、Main で境界検証を通します
- イベント（Main → Renderer）は購読したウィンドウにだけ送られます。購読解除は各 `onXxx` が返す関数で行います

## チャンネル一覧

### workspace

| チャンネル                      | 引数                                               | 戻り値                      | 備考                                                                                      |
| ------------------------------- | -------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------- |
| `workspace:open`                | なし                                               | `{ root, entries } \| null` | フォルダー選択ダイアログ。キャンセル時は null。読み込めた場合のみウォッチャーを差し替える |
| `workspace:list`                | なし                                               | `FileEntry[]`               | ルート直下の一覧                                                                          |
| `workspace:listDir`             | `relativeDir: string`                              | `FileEntry[]`               | 指定ディレクトリ直下の一覧                                                                |
| `workspace:search`              | `query: string, options: { caseSensitive, regex }` | `SearchResult`              | 上限: 走査2000ファイル / 一致500件 / 1MB・ファイル、深さ12                                |
| `workspace:replace`             | `query, replacement, options`                      | `ReplaceResult`             | 検索上限に縛られない。走査後に変わったファイルはスキップして報告                          |
| `workspace:files`               | なし                                               | `string[]`                  | 全ファイルの相対パス（クイックオープン用）                                                |
| `workspace:create`              | `relativePath, kind: "file" \| "directory"`        | `FileEntry`                 | 排他作成（既存はエラー）                                                                  |
| `workspace:rename`              | `relativePath, newRelativePath`                    | `FileEntry`                 | ルート自体と保護パスは不可                                                                |
| `workspace:delete`              | `relativePath`                                     | なし                        | ルート自体と保護パスは不可                                                                |
| `workspace:changed`（イベント） | —                                                  | `{ relativePath }`          | ファイル変更の通知（250ms デバウンス）                                                    |

### file

| チャンネル   | 引数                                                     | 戻り値         | 備考                                                                                                    |
| ------------ | -------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------- |
| `file:read`  | `relativePath`                                           | `FileSnapshot` | `{ content, mtimeMs, size, hash }`。20MB 超は拒否                                                       |
| `file:stat`  | `relativePath`                                           | `FileSnapshot` | 読み取りと同じスナップショット（外部変更チェック用）                                                    |
| `file:write` | `relativePath, content, expectedMtimeMs: number \| null` | `FileSnapshot` | null は無条件書き込み。mtime 不一致は `File changed on disk since it was opened. Reload before saving.` |

### git

| チャンネル                                  | 引数                                    | 戻り値        | 備考                                                                                   |
| ------------------------------------------- | --------------------------------------- | ------------- | -------------------------------------------------------------------------------------- |
| `git:status`                                | なし                                    | `GitStatus`   | リポジトリでない場合は `isRepository: false`（例外にしない）。上限2000件 + `truncated` |
| `git:log`                                   | `limit: number`（1〜100）               | `GitCommit[]` | 不正な上限は `Invalid log limit.`                                                      |
| `git:stage` / `git:unstage` / `git:discard` | `paths: string[]`（最大200件）          | `GitStatus`   | 不正なリストは `Invalid path list.`。空リストは `No paths were given.`                 |
| `git:commit`                                | `message: string`（必須、最大4000文字） | `GitStatus`   |                                                                                        |
| `git:fetch` / `git:pull` / `git:push`       | なし                                    | `GitStatus`   | pull は `--ff-only`。push は上流がなければ `-u origin <branch>`。タイムアウト60秒      |

### diagnostics / tasks

| チャンネル        | 引数            | 戻り値              | 備考                                                              |
| ----------------- | --------------- | ------------------- | ----------------------------------------------------------------- |
| `diagnostics:run` | なし            | `DiagnosticsResult` | tsconfig や同梱 TypeScript がない場合は `available: false` と理由 |
| `tasks:list`      | なし            | `TasksListResult`   | `{ tasks, error }`。ファイルがなければ空 + error なし             |
| `tasks:run`       | `label: string` | `TaskRunResult`     | ラベルのみ受け取り、定義は Main が再読込する。`stopped` で停止終了を区別 |
| `tasks:stop`      | `label: string` | `TaskStopResult`    | 実行中の同ラベルタスクを停止。実行中でなければ `stopped: false`   |

### extensions / settings

| チャンネル        | 引数                                              | 戻り値                 | 備考                                            |
| ----------------- | ------------------------------------------------- | ---------------------- | ----------------------------------------------- |
| `extensions:list` | なし                                              | `ExtensionsListResult` | ユーザーフォルダー + `.touwa/extensions` を走査。現在の本体版・拡張API版、各拡張の互換状態・理由、Extension Host の実行状態（`host`）を含む。有効化済み拡張は自動起動 |
| `extensions:setEnabled` | `scope, id, enabled` | `ExtensionsListResult` | 明示的な有効化／無効化。有効化時は互換・権限・入口を検証して Extension Host を起動し、状態を保存 |
| `extensions:runCommand` | `scope, id, command` | コマンドの戻り値 | 起動済み拡張の登録済みコマンドを実行 |
| `extensions:notification`（イベント） | `ExtensionNotification` | — | 拡張の通知（重要度・ボタンつき）を所有ウィンドウへ配信 |
| `extensions:notificationResult` | `notificationId, actionIndex \| null` | `boolean` | 通知ボタンの選択を返す。`null` は閉じる。実行できるのは通知に結び付いたマニフェスト宣言済みコマンドだけで、所有ウィンドウ以外は拒否 |
| `extensions:output`（イベント） | `ExtensionOutputChange` | — | 出力チャンネルの現在形を所有ウィンドウへ配信。無効化・ホスト終了時は空 |
| `extensions:treeView`（イベント） | `ExtensionTreeViewChange` | — | ツリービューの現在形を所有ウィンドウへ配信（`commandArgs` は含まない）。無効化・ホスト終了時は空 |
| `extensions:runTreeItem` | `scope, id, viewId, itemId` | コマンドの戻り値 | ツリー項目のクリック。項目に結び付いたマニフェスト宣言済みコマンドだけを Main 側保持の `commandArgs` で実行し、所有ウィンドウ以外・非表示ツリーは拒否 |
| `extensions:webview`（イベント） | `ExtensionWebviewChange` | — | Webview パネルの現在形（Main が CSP とブリッジを組み込んだ文書）を所有ウィンドウへ配信。無効化・ホスト終了時は空 |
| `extensions:webviewMessageOut`（イベント） | `ExtensionWebviewMessage` | — | 拡張から Webview への検証済みメッセージを所有ウィンドウへ配信し、対象 iframe へ転送させる |
| `extensions:webviewMessage` | `scope, id, panelId, message` | `boolean` | Webview からのメッセージを拡張へ届ける。所有ウィンドウ以外・非表示パネル・不正な形・頻度超過は受け付けない |
| `extensions:diagnostics`（イベント） | `ExtensionDiagnosticsChange` | — | 拡張の診断コレクションの現在形を所有ウィンドウへ配信し、Problems パネルへ統合表示する。無効化・ホスト終了時は空 |
| `extensions:languageProviders`（イベント） | `ExtensionLanguageProvidersChange` | — | 拡張の言語機能プロバイダーの現在形を所有ウィンドウへ配信し、Monaco へ登録し直す。無効化・ホスト終了時は空 |
| `extensions:languageRequest` | `kind, request` | `ExtensionLanguageResult` | 補完・ホバー・定義の要求。所有ウィンドウの `languages` 権限を宣言し対象言語に合うプロバイダーだけを呼び、結果を Main 側で検証して集約する。要求は相対パス・言語ID・現在行・単語・位置だけ |
| `extensions:taskProviders`（イベント） | `ExtensionTaskProvidersChange` | — | 拡張のタスクプロバイダーの現在形を所有ウィンドウへ配信し、タスクパネルが一覧を取り直す。無効化・ホスト終了時は空 |
| `extensions:listTasks` | — | `ExtensionProvidedTask[]` | 所有ウィンドウの `tasks` 権限を宣言した拡張の提供タスクを表示情報だけ集約する。定義の実体は Main 側だけに保持し、不正な定義を含むプロバイダーは除く |
| `extensions:runTask` | `scope, id, taskId` | `TaskRunResult` | 一覧に載った提供タスクを実行する。実行形はアプリが決め、実行直前に定義とワークスペース境界を再検証する。所有ウィンドウ以外は拒否 |
| `extensions:stopTask` | `scope, id, taskId` | `boolean` | その拡張が開始した実行中の提供タスクだけを停止する。所有ウィンドウ以外は拒否 |
| `extensions:debugConfigurationProviders`（イベント） | `ExtensionDebugConfigurationProvidersChange` | — | 拡張のデバッグ構成プロバイダーの現在形を所有ウィンドウへ配信し、デバッグパネルが一覧を取り直す。無効化・ホスト終了時は空 |
| `extensions:listDebugConfigurations` | — | `ExtensionProvidedDebugConfiguration[]` | 所有ウィンドウの `debug.configurations` 権限を宣言した拡張の提供構成を表示情報だけ集約する。定義の実体は Main 側だけに保持し、不正な定義を含むプロバイダーは除く |
| `extensions:startDebugConfiguration` | `scope, id, configurationId, breakpoints` | `{ backend, name, program }` | 一覧に載った提供構成を現在のブレークポイントで開始する。定義とブレークポイントのパスを再検証し、本体と同じ後端選択・所有権で開始する。`adapter` 型は debug.json のアダプター実在と拡張子を検証する |
| `extensions:snippets`（イベント） | `ExtensionSnippetsChange` | — | 拡張のスニペット登録の現在形を所有ウィンドウへ配信し、Monaco の補完候補として登録し直す。無効化・ホスト終了時は空 |
| `extensions:keybindings`（イベント） | `ExtensionKeybindingsChange` | — | 拡張のキーバインド登録の現在形を所有ウィンドウへ配信（`args` は含まない）。無効化・ホスト終了時は空 |
| `extensions:runKeybinding` | `scope, id, registrationId, bindingId` | コマンドの戻り値 | キーバインドの実行。結び付いたマニフェスト宣言済みコマンドだけを Main 側保持の `args` で実行し、実行直前に宣言を再検証する。所有ウィンドウ以外は拒否 |
| `extensions:colorThemes`（イベント） | `ExtensionColorThemesChange` | — | 拡張のカラーテーマ登録の現在形（検証済みの16進色のみ、テーマIDは名前空間化済み）を所有ウィンドウへ配信。無効化・ホスト終了時は空 |
| `extensions:iconThemes`（イベント） | `ExtensionIconThemesChange` | — | 拡張のファイルアイコンテーマ登録の現在形（検証済みのグリフと16進色のみ、テーマIDは名前空間化済み）を所有ウィンドウへ配信。無効化・ホスト終了時は空 |
| `extensions:editorRequest`（イベント） | `ExtensionEditorRequest` | — | エディタ・タブ・本体コマンド操作の要求を所有ウィンドウへ配信（対象は所有ウィンドウの現在のエディタとタブだけで、本体コマンドは許可リストで再確認する。ワークスペースが切り替わっていたら配信せず対象なしとして返す） |
| `extensions:editorResult` | `requestId, result` | `boolean` | エディタ・タブ・本体コマンド操作の結果を返す。結果の形は Main 側で検証し、所有ウィンドウ以外は受け付けない |
| `extensions:statusBar`（イベント） | `ExtensionStatusBarChange` | — | 拡張のステータスバー項目の現在形を所有ウィンドウへ配信。無効化・ホスト終了時は空 |
| `extensions:runStatusBarItem` | `scope, id, itemId` | コマンドの戻り値 | ステータスバー項目のクリック。項目に結び付いたマニフェスト宣言済みコマンドだけを実行し、所有ウィンドウ以外は拒否 |
| `extensions:quickPick`（イベント） | `ExtensionQuickPickRequest \| null` | — | クイックピックの表示要求を所有ウィンドウへ配信（候補の表示文字列のみ、`value` は含まない）。`null` で閉じる |
| `extensions:quickPickResult` | `requestId, indices \| null` | `boolean` | クイックピックの選択結果を添字で返す。`null` はキャンセル。所有ウィンドウ以外・範囲外の添字は受け付けない |
| `extensions:inputBox`（イベント） | `ExtensionInputBoxRequest \| null` | — | 入力ボックスの表示要求を所有ウィンドウへ配信。`null` で閉じる |
| `extensions:inputBoxResult` | `requestId, value \| null` | `boolean` | 入力結果を返す。`null` はキャンセル。値は要求した拡張だけへ渡し、所有ウィンドウ以外は受け付けない |
| `extensions:progress`（イベント） | `ExtensionProgressItem[]` | — | 進捗表示の現在形を所有ウィンドウへ配信。無効化・ホスト終了時は空 |
| `extensions:progressCancel` | `progressId` | `boolean` | 進捗表示のキャンセル要求。所有ウィンドウから cancellable なものだけに通知 |
| `settings:get`    | なし                                              | `SettingsLoadResult`   | `{ effective, errors: { user, workspace } }`    |
| `settings:set`    | `key: string, value: boolean \| number \| string` | `SettingsLoadResult`   | ユーザー層にのみ書き込む                        |

### terminal

| チャンネル                  | 引数       | 戻り値                                 | 備考                             |
| --------------------------- | ---------- | -------------------------------------- | -------------------------------- |
| `terminal:start`            | なし       | `{ id, shell, mode: "pty" \| "pipe" }` | 開始したウィンドウが所有者になる |
| `terminal:write`            | `id, data` | `boolean`                              | 所有者以外は false               |
| `terminal:kill`             | `id`       | `boolean`                              | 所有者以外は false               |
| `terminal:data`（イベント） | —          | `{ id, stream, text }`                 |                                  |
| `terminal:exit`（イベント） | —          | `{ id, exitCode, signal }`             |                                  |

### lsp

| チャンネル                    | 引数                                  | 戻り値                             | 備考                                             |
| ----------------------------- | ------------------------------------- | ---------------------------------- | ------------------------------------------------ |
| `lsp:open`                    | `relativePath, text`（最大200万文字） | なし                               | 対象拡張子のみ。以後の診断はこのウィンドウに配信 |
| `lsp:change`                  | `relativePath, text`                  | なし                               | 全文同期                                         |
| `lsp:close`                   | `relativePath`                        | なし                               |                                                  |
| `lsp:completion`              | `relativePath, line, column`          | `LspCompletionItem[]`（最大200件） | 位置は1始まり。範囲外は `Invalid position.`      |
| `lsp:hover`                   | `relativePath, line, column`          | `LspHoverResult \| null`           |                                                  |
| `lsp:signatureHelp`           | `relativePath, line, column`          | `LspSignatureHelpResult \| null`   |                                                  |
| `lsp:diagnostics`（イベント） | —                                     | `{ relativePath, diagnostics }`    | そのドキュメントを同期したウィンドウにのみ配信   |

### debug

| チャンネル                                                                                            | 引数                                                        | 戻り値                         | 備考                                                                          |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------- |
| `debug:start`                                                                                         | `relativePath, breakpoints: DebugBreakpoint[]`（最大500件） | なし                           | 拡張子で後端を選択（`debug.json` 定義 → 内蔵 CDP → 検出できた既知アダプター）。セッションは同時に1つ |
| `debug:adapters` | なし | `DebugAdapterStatus[]` | 既知アダプター（Python/Go/Rust・C・C++/Ruby）の PATH 検出状況と案内。実行はしない |
| `debug:stop` / `debug:resume` / `debug:stepOver` / `debug:stepInto` / `debug:stepOut` / `debug:pause` | なし                                                        | なし                           | 所有者以外・セッションなしは `Invalid debug session.`                         |
| `debug:setBreakpoints`                                                                                | `relativePath, lines: number[]`                             | なし                           | 行は 1〜1,000,000                                                             |
| `debug:frameVariables`                                                                                | `frameIndex: number`                                        | `DebugVariable[]`（最大100件） |                                                                               |
| `debug:variables`                                                                                     | `variablesReference: number`                                | `DebugVariable[]`              |                                                                               |
| `debug:state`（イベント）                                                                             | —                                                           | `{ status, reason?, frames? }` | `status` は `running` / `paused` / `terminated`                               |
| `debug:output`（イベント）                                                                            | —                                                           | `{ stream, text }`             | デバッグ対象の標準出力・標準エラー                                            |

## エラーの扱い

- ハンドラの例外は Electron の invoke 拒否として Renderer に届きます。Renderer はメッセージを表示するだけで、内部状態を推測しません
- 競合（保存時の mtime 不一致）はメッセージに `changed on disk` を含むことで Renderer が判別します
- 「リポジトリでない」「設定ファイルがない」「タスク定義がない」など、通常起こりうる状態は例外ではなく戻り値で表します
