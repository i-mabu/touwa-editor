# EXTENSIONS

## 現在の範囲

拡張機能は既定では**検出と情報表示のみ**です。拡張パネルで利用者が明示的に「有効化」した拡張だけが、Extension Host（拡張ごとの子プロセス＋ `node:vm` 隔離）で実行されます。有効化状態はユーザーデータに保存され、次回起動時も自動で起動します。「無効化」で即座に停止します。

拡張APIの現在のバージョンは **1.106.0** で、アプリ本体のバージョンとは独立に管理されます。マニフェストの `apiVersion`（拡張APIへの要求）と `engines.touwa`（本体版への要求）を両方判定し、拡張パネルへ現在の版、各拡張の要件、互換状態と理由を表示します。

## 置き場所

以下のフォルダーの直下にあるサブフォルダーが、それぞれ1つの拡張として走査されます（各最大100件）。

- ユーザー: アプリのユーザーデータフォルダー直下の `extensions/`
- ワークスペース: `<ワークスペース>/.touwa/extensions/`

フォルダーが存在しない場合は静かにスキップされます。

## マニフェスト

各拡張フォルダーの `package.json` がマニフェストです（256KB まで）。

```json
{
  "name": "my-ext",
  "publisher": "acme",
  "displayName": "My Extension",
  "version": "1.0.0",
  "description": "説明",
  "apiVersion": "^1.0.0",
  "engines": { "touwa": "^1.2.0" },
  "activationEvents": ["onCommand:acme.myExt.run"],
  "contributes": {
    "commands": [{ "command": "acme.myExt.run", "title": "Run" }]
  },
  "capabilities": ["commands", "workspace.read"]
}
```

| フィールド             | 規則                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `name`                 | 必須。英数字で始まる128文字まで                                                                      |
| `version`              | 必須。`x.y.z` 形式                                                                                   |
| `publisher`            | 任意（64文字まで）。ID は `publisher.name`、なければ `name`                                          |
| `displayName`          | 任意（128文字まで）。なければ `name`                                                                 |
| `description`          | 任意（1024文字で切り捨て）                                                                           |
| `apiVersion`           | 要求する拡張APIの範囲。未指定は「従来形式」として互換扱い（新しい拡張では明示を推奨）                         |
| `engines.touwa`        | 要求する本体版の範囲。未指定は本体版を問わない                                                               |
| `activationEvents`     | 任意（最大32件）                                                                                     |
| `contributes.commands` | 任意（最大64件、`command` と `title` の両方が必要）                                                  |
| `capabilities`         | 宣言する権限。下記の既知一覧と照合される                                                             |

## バージョン範囲と互換状態

`apiVersion` と `engines.touwa` には、以下の範囲形式を使えます。

- `*` / `x`（任意の版）
- `1.0.0` / `=1.0.0`（完全一致）
- `^1.0.0`（互換性のある範囲。`^0.2.3` は `0.3.0` 未満、`^0.0.3` は `0.0.3` のみ）
- `~1.2.3`（`1.2.3` 以上 `1.3.0` 未満）
- `>1.0.0`、`>=1.0.0`、`<2.0.0`、`<=2.0.0`
- 空白区切りのAND（例: `>=1.0.0 <2.0.0`）
- `||` 区切りのOR（例: `<1.0.0 || >=2.0.0`）
- `1.x` / `1.2.x`（ワイルドカード）

解釈できない範囲は互換なしとして扱います（fail-closed）。`apiVersion` / `engines.touwa` が文字列でない、または128文字を超えるマニフェストは読み込みエラーです。

互換状態は次の3つです。

| 状態       | 意味                                                                 |
| ---------- | -------------------------------------------------------------------- |
| 互換       | `apiVersion` を明示し、拡張API・本体版の両方の要求を満たす           |
| 従来形式   | `apiVersion` 未指定だが、本体版の要求は満たす（互換扱いを維持）      |
| 互換なし   | どちらかの要求を満たさない、または範囲を解釈できない。理由を表示する |

## 権限（capabilities）

既知の権限は以下の117個です。最初の6つは拡張API 1.0.0、`workspace.events` と `statusbar` は拡張API 1.1.0、`quickpick` は拡張API 1.2.0、`inputbox` と `progress` は拡張API 1.3.0、`output` は拡張API 1.4.0、`treeview` は拡張API 1.5.0、`webview` は拡張API 1.6.0、`configuration` と `secrets` は拡張API 1.7.0、`diagnostics` は拡張API 1.8.0、`workspace.watch` と `workspace.search` は拡張API 1.9.0、`languages` は拡張API 1.10.0、`tasks` と `debug.configurations` は拡張API 1.11.0、`snippets` と `keybindings` は拡張API 1.12.0、`themes` と `icons` は拡張API 1.13.0、`editor` は拡張API 1.14.0、`tabs` は拡張API 1.15.0、`workbench.commands` と `workbench.settings` は拡張API 1.16.0、`workbench.terminals` と `workbench.tasks` は拡張API 1.17.0、`workbench.debug` と `workbench.git` は拡張API 1.18.0、`workbench.search` と `workbench.problems` は拡張API 1.19.0、`workbench.workspace` は拡張API 1.20.0、`workbench.extensions` は拡張API 1.21.0、`workbench.languages` は拡張API 1.22.0、`workbench.taskDefinitions` と `workbench.debugConfigurations` は拡張API 1.23.0、`workbench.keybindings` と `workbench.snippets` は拡張API 1.24.0、`workbench.colorThemes` と `workbench.iconThemes` は拡張API 1.25.0、`workbench.settingDefinitions` は拡張API 1.26.0、`workbench.displayInfo` は拡張API 1.27.0、`workbench.editorInfo` は拡張API 1.28.0、`workbench.operationInfo` は拡張API 1.29.0、`workbench.permissionInfo` は拡張API 1.30.0、`workbench.manifestInfo` は拡張API 1.31.0、`workbench.compatibilityInfo` は拡張API 1.32.0、`workbench.activationInfo` は拡張API 1.33.0、`workbench.isolationInfo` は拡張API 1.34.0、`workbench.startupInfo` は拡張API 1.35.0、`workbench.responseInfo` は拡張API 1.36.0、`workbench.storageInfo` は拡張API 1.37.0、`workbench.fileOperationInfo` は拡張API 1.38.0、`workbench.searchInfo` は拡張API 1.39.0、`workbench.languageFeatureInfo` は拡張API 1.40.0、`workbench.diagnosticInfo` は拡張API 1.41.0、`workbench.taskExecutionInfo` は拡張API 1.42.0、`workbench.debugExecutionInfo` は拡張API 1.43.0、`workbench.terminalInfo` は拡張API 1.44.0、`workbench.outputInfo` は拡張API 1.45.0、`workbench.notificationInfo` は拡張API 1.46.0、`workbench.progressInfo` は拡張API 1.47.0、`workbench.quickPickInfo` は拡張API 1.48.0、`workbench.inputBoxInfo` は拡張API 1.49.0、`workbench.statusBarInfo` は拡張API 1.50.0、`workbench.treeViewInfo` は拡張API 1.51.0、`workbench.webviewInfo` は拡張API 1.52.0、`workbench.configurationSecretsInfo` は拡張API 1.53.0、`workbench.commandInfo` は拡張API 1.54.0、`workbench.keybindingSnippetInfo` は拡張API 1.55.0、`workbench.themeIconInfo` は拡張API 1.56.0、`workbench.editorOperationInfo` は拡張API 1.57.0、`workbench.tabWorkspaceInfo` は拡張API 1.58.0、`workbench.workbenchOperationInfo` は拡張API 1.59.0、`workbench.permissionLimitInfo` は拡張API 1.60.0、`workbench.manifestLimitInfo` は拡張API 1.61.0、`workbench.compatibilityLimitInfo` は拡張API 1.62.0、`workbench.activationLimitInfo` は拡張API 1.63.0、`workbench.isolationLimitInfo` は拡張API 1.64.0、`workbench.startupLimitInfo` は拡張API 1.65.0、`workbench.responseLimitInfo` は拡張API 1.66.0、`workbench.storageLimitInfo` は拡張API 1.67.0、`workbench.fileOperationLimitInfo` は拡張API 1.68.0、`workbench.searchLimitInfo` は拡張API 1.69.0、`workbench.languageFeatureLimitInfo` は拡張API 1.70.0、`workbench.diagnosticLimitInfo` は拡張API 1.71.0、`workbench.taskExecutionLimitInfo` は拡張API 1.72.0、`workbench.debugExecutionLimitInfo` は拡張API 1.73.0、`workbench.terminalLimitInfo` は拡張API 1.74.0、`workbench.outputLimitInfo` は拡張API 1.75.0、`workbench.notificationLimitInfo` は拡張API 1.76.0、`workbench.progressLimitInfo` は拡張API 1.77.0、`workbench.quickPickLimitInfo` は拡張API 1.78.0、`workbench.inputBoxLimitInfo` は拡張API 1.79.0、`workbench.statusBarLimitInfo` は拡張API 1.80.0、`workbench.treeViewLimitInfo` は拡張API 1.81.0、`workbench.webviewLimitInfo` は拡張API 1.82.0、`workbench.configurationSecretsLimitInfo` は拡張API 1.83.0、`workbench.tabWorkspaceLimitInfo` は拡張API 1.84.0、`workbench.searchReplaceLimitInfo` は拡張API 1.85.0、`workbench.commandLimitInfo` は拡張API 1.86.0、`workbench.keybindingSnippetLimitInfo` は拡張API 1.87.0、`workbench.themeIconLimitInfo` は拡張API 1.88.0、`workbench.displayLimitInfo` は拡張API 1.89.0、`workbench.editorOperationLimitInfo` は拡張API 1.90.0、`workbench.workbenchOperationLimitInfo` は拡張API 1.91.0、`workbench.languageLimitInfo` は拡張API 1.92.0、`workbench.settingLimitInfo` は拡張API 1.93.0、`workbench.extensionLimitInfo` は拡張API 1.94.0、`workbench.gitLimitInfo` は拡張API 1.95.0、`workbench.workspaceLimitInfo` は拡張API 1.96.0 で導入されました。

- `commands`
- `workspace.read`
- `workspace.write`
- `notifications`
- `terminal.create`
- `debug.start`
- `workspace.events`
- `statusbar`
- `quickpick`
- `inputbox`
- `progress`
- `output`
- `treeview`
- `webview`
- `configuration`
- `secrets`
- `diagnostics`
- `workspace.watch`
- `workspace.search`
- `languages`
- `tasks`
- `debug.configurations`
- `snippets`
- `keybindings`
- `themes`
- `icons`
- `editor`
- `tabs`
- `workbench.commands`
- `workbench.settings`
- `workbench.terminals`
- `workbench.tasks`
- `workbench.debug`
- `workbench.git`
- `workbench.search`
- `workbench.problems`
- `workbench.workspace`
- `workbench.extensions`
- `workbench.languages`
- `workbench.taskDefinitions`
- `workbench.debugConfigurations`
- `workbench.keybindings`
- `workbench.snippets`
- `workbench.colorThemes`
- `workbench.iconThemes`
- `workbench.settingDefinitions`
- `workbench.displayInfo`
- `workbench.editorInfo`
- `workbench.operationInfo`
- `workbench.permissionInfo`
- `workbench.manifestInfo`
- `workbench.compatibilityInfo`
- `workbench.activationInfo`
- `workbench.isolationInfo`
- `workbench.startupInfo`
- `workbench.responseInfo`
- `workbench.storageInfo`
- `workbench.fileOperationInfo`
- `workbench.searchInfo`
- `workbench.languageFeatureInfo`
- `workbench.diagnosticInfo`
- `workbench.taskExecutionInfo`
- `workbench.debugExecutionInfo`
- `workbench.terminalInfo`
- `workbench.outputInfo`
- `workbench.notificationInfo`
- `workbench.progressInfo`
- `workbench.quickPickInfo`
- `workbench.inputBoxInfo`
- `workbench.statusBarInfo`
- `workbench.treeViewInfo`
- `workbench.webviewInfo`
- `workbench.configurationSecretsInfo`
- `workbench.commandInfo`
- `workbench.keybindingSnippetInfo`
- `workbench.themeIconInfo`
- `workbench.editorOperationInfo`
- `workbench.tabWorkspaceInfo`
- `workbench.workbenchOperationInfo`
- `workbench.permissionLimitInfo`
- `workbench.manifestLimitInfo`
- `workbench.compatibilityLimitInfo`
- `workbench.activationLimitInfo`
- `workbench.isolationLimitInfo`
- `workbench.startupLimitInfo`
- `workbench.responseLimitInfo`
- `workbench.storageLimitInfo`
- `workbench.fileOperationLimitInfo`
- `workbench.searchLimitInfo`
- `workbench.languageFeatureLimitInfo`
- `workbench.diagnosticLimitInfo`
- `workbench.taskExecutionLimitInfo`
- `workbench.debugExecutionLimitInfo`
- `workbench.terminalLimitInfo`
- `workbench.outputLimitInfo`
- `workbench.notificationLimitInfo`
- `workbench.progressLimitInfo`
- `workbench.quickPickLimitInfo`
- `workbench.inputBoxLimitInfo`
- `workbench.statusBarLimitInfo`
- `workbench.treeViewLimitInfo`
- `workbench.webviewLimitInfo`
- `workbench.configurationSecretsLimitInfo`
- `workbench.tabWorkspaceLimitInfo`
- `workbench.searchReplaceLimitInfo`
- `workbench.commandLimitInfo`
- `workbench.keybindingSnippetLimitInfo`
- `workbench.themeIconLimitInfo`
- `workbench.displayLimitInfo`
- `workbench.editorOperationLimitInfo`
- `workbench.workbenchOperationLimitInfo`
- `workbench.languageLimitInfo`
- `workbench.settingLimitInfo`
- `workbench.extensionLimitInfo`
- `workbench.gitLimitInfo`
- `workbench.workspaceLimitInfo`
- `workbench.editorTabLimitInfo`
- `workbench.runConfigurationLimitInfo`
- `workbench.languageServerLimitInfo`
- `workbench.fileWatcherLimitInfo`
- `workbench.processExecutionLimitInfo`
- `workbench.eventSubscriptionLimitInfo`

既知のものは「権限:」として、未知のものは「未知の権限」として警告表示されます。宣言順は保持されます。未知の権限を宣言する拡張は有効化できません。宣言した権限の範囲内でのみAPIが使え、判定はホスト側と Main 側の両方で行います。

## エラー表示

壊れたマニフェストがあるフォルダーは `<スコープ>/<フォルダー名>: <理由>` の形で読み込みエラーに表示され、他の拡張の走査は止まりません。結果は ID 順に並びます。

## Extension Host と拡張API

有効化の前提条件（すべて満たさないと起動しません）:

- 互換状態が「互換」または「従来形式」であること
- 未知の権限を宣言していないこと
- `main` に拡張フォルダー内の `.js` / `.cjs` 入口ファイルが宣言されていること（フォルダーの外を指す入口は拒否）

入口コードは CommonJS 形式で、`exports.activate(context)` を公開してください。`require` は `'touwa'` だけが使え、`process` や Node.js API へは触れません。`console` とタイマー（`setTimeout` 等）は使えます。

```js
const touwa = require("touwa");

exports.activate = () => {
  touwa.commands.registerCommand("helloExt.say", async () => {
    const text = await touwa.workspace.readFile("README.md");
    await touwa.window.showInformationMessage(`README は ${text.length} 文字です`);
    return text.length;
  });
};

exports.deactivate = () => {};
```

| API | 必要な権限 | 説明 |
| --- | --- | --- |
| `touwa.commands.registerCommand(id, handler)` | `commands` | `contributes.commands` に宣言済みのコマンドだけ登録可能。戻り値の `dispose()` で解除 |
| `touwa.window.showInformationMessage(message, ...actions)` / `showWarningMessage` / `showErrorMessage` | `notifications`（ボタン指定時は `commands` も） | 拡張パネルへ重要度つき通知を表示。ボタンは `{ title, command }` で最大4個、選ぶと `{ title, command }`、閉じると `null` を返す。実行できるのはマニフェスト宣言済みコマンドだけで、実行直前にも Main 側で再検証する。ボタン付き通知は拡張ごとに最大4件で、無効化・ホスト終了・120秒経過で閉じたものとして扱う |
| `touwa.window.createOutputChannel(name)` | `output` | 出力チャンネルを作成（拡張ごとに最大4個、名前64文字まで）。戻り値の `append(text)` / `appendLine(text)`（1回1万文字まで）/ `clear()` / `show()` / `hide()` / `dispose()` は自分が作成したチャンネルにだけ使える。保持は5万文字までで超過分は古い行から落ち、拡張ごとに分離して拡張パネルへ表示され、無効化で消える |
| `touwa.window.createTreeView({ title, items })` | `treeview`（項目の `command` 指定時は `commands` も） | ツリービューを作成（拡張ごとに最大4個、タイトル64文字まで）。項目は `{ label, description, tooltip, expanded, command, commandArgs, children }` の入れ子で、合計500件・深さ8段まで、表示文字列は制御文字を除去して上限で切る。戻り値の `update(items)` / `refresh(items)` / `title` 代入 / `show()` / `hide()` / `dispose()` は自分が作成したツリーにだけ使える。クリックで実行できるのはマニフェスト宣言済みコマンドだけで、実行直前にも Main 側で再検証する。`commandArgs`（文字列・数値・真偽値・null の最大8件）は Main 側だけに保持され、所有ウィンドウへは渡らない。拡張パネルへ開閉つきで表示され、無効化で消える |
| `touwa.window.createWebviewPanel({ title, html })` | `webview` | Webview パネルを作成（拡張ごとに最大4個、タイトル64文字・html 262144文字まで）。`html` は本文断片で、Main が CSP（外部リソース・接続・フォーム送信・フレーム埋め込みを遮断）とブリッジつき文書へ組み立て、`sandbox="allow-scripts"` の iframe（不透明オリジン、親 DOM・localStorage・Node アクセスなし）で拡張パネルへ表示する。戻り値の `title` / `html` 代入、`setHtml(html)`、`show()` / `hide()` / `dispose()`、`onDidDispose(handler)` は自分が作成したパネルにだけ使える。`postMessage(message)` と `onDidReceiveMessage(handler)`、Webview 内の `touwaWebview.postMessage(message)` / `touwaWebview.onMessage(handler)` で双方向にメッセージを交換でき、通るのは検証済みの単純な JSON 値（深さ8段・65536文字まで、Webview からは10秒に100件まで）だけ。非表示パネルへの送信は拒否され、無効化で消える |
| `touwa.workspace.getConfiguration(section)` | `configuration` | 拡張ごとの設定を読み書きする。戻り値の `get(key, defaultValue)` / `has(key)` / `keys()` / `update(key, value)`（`value` が `undefined` で削除）/ `delete(key)` が使え、`section` を付けるとキーは `section.key` になる。値は単純な JSON 値（16384文字・入れ子8段まで）で最大256件。スコープ＋拡張IDごとに分離して保管され、他拡張・画面・ログへ値は出ない |
| `touwa.secrets.get(key)` / `store(key, value)` / `delete(key)`（`context.secrets` でも同じ） | `secrets` | 拡張ごとの秘密情報を保管する（最大64件、値8192文字まで）。OS の安全な保管（Electron `safeStorage`）で暗号化できた場合だけ保存し、暗号化できない環境では平文で残さず拒否する。値は要求した拡張だけへ返し、他拡張・画面・ログへ出ない |
| `touwa.languages.createDiagnosticCollection(name)` | `diagnostics` | 診断コレクションを作成（拡張ごとに最大4個、名前64文字まで）。戻り値の `set(relativePath, diagnostics)` / `get(relativePath)` / `has(relativePath)` / `delete(relativePath)` / `clear()` / `dispose()` は自分が作成したコレクションにだけ使える。診断は `{ line, column, endLine, endColumn, severity, message, source, code }` で、`severity` は `error` / `warning` / `information` / `hint`（`touwa.languages.DiagnosticSeverity` でも指定可、既定 `error`、位置の既定は1行1列）。コレクションごとに最大500件、message 512文字・source / code 64文字まで。対象はワークスペース内の相対パスだけで、絶対パス・`..`・シンボリックリンク経由の外向きは拒否する。Problems パネルへ tsc・LSP 診断と統合表示され、無効化で消える |
| `touwa.workspace.createFileSystemWatcher(patternOrOptions)` | `workspace.watch` | ファイル監視を作成（拡張ごとに最大4個）。`patternOrOptions` は glob 文字列（既定 `**/*`）または `{ pattern, ignoreCreate, ignoreChange, ignoreDelete }`。glob は `*` / `**` / `?` のみ128文字までで、絶対パス・`..`・波括弧展開は拒否する。戻り値の `onDidCreate(handler)` / `onDidChange(handler)` / `onDidDelete(handler)`（引数は `{ kind, relativePath }`、相対パスのみ）と `dispose()` は自分が作成した監視にだけ使える。改名は delete＋create、外部変更は change として届く。イベントは監視ごとに10秒100件までで、無効化で消える |
| `touwa.workspace.findFiles(pattern, maxResults)` | `workspace.search` | glob に合うワークスペース内の相対パス一覧を返す（既定200件・最大500件）。隠しフォルダーや `node_modules` 等は本体と同じく除外する |
| `touwa.workspace.searchText(query, options)` | `workspace.search` | ワークスペース内を本文検索し `{ matches, truncated, filesSearched }` を返す。各一致は `{ relativePath, line, column, lineText }`（行は512文字で切る）。`options` は `{ caseSensitive, regex, maxResults, includePattern }` で、検索文字列200文字まで、結果は既定200件・最大500件、検索は10秒に10回まで |
| `touwa.languages.registerCompletionItemProvider(selector, provider, options)` / `registerHoverProvider(selector, provider)` / `registerDefinitionProvider(selector, provider)` | `languages` | 補完・ホバー・定義へ移動の言語機能を提供する（拡張ごとに合計最大12個）。`selector` は言語IDの文字列・`{ language }`・その配列で、`"*"` は全言語。`provider` は関数か、`provideCompletionItems` / `provideHover` / `provideDefinition` を持つオブジェクトで、引数は `(document, position)`（`document` は `{ relativePath, languageId, lineText, word }`、`position` は `{ line, column }`、いずれも1始まり。本文全体や絶対パスは渡らない）。補完は候補配列（最大200件、`{ label, kind, detail, documentation, insertText, filterText, sortText }`、`kind` は名前か LSP の数値、`touwa.languages.CompletionItemKind` でも指定可）か `{ items }`、ホバーは文字列・文字列配列・`{ contents, range }`、定義は `{ relativePath, line, column, endLine, endColumn }` の単体か配列（最大50件）を返す。`options.triggerCharacters`（最大16件）で補完のトリガー文字を指定できる。登録は Promise で返り、解決値の `dispose()` で解除する。結果は Main 側で件数・文字数を検証し、定義位置はワークスペース内の相対パスだけを受け付ける。要求は所有ウィンドウの対象言語に合うプロバイダーだけへ届き、頻度は拡張ごとに10秒200回、応答は5秒で頭打ちになる。無効化で消える |
| `touwa.tasks.registerTaskProvider(type, provider)` | `tasks` | アプリが決めた実行形のタスクを提供する（拡張ごとに最大8個）。`type` は `workspace`（`{ label?, detail?, taskLabel }`、`.touwa/tasks.json` のラベル参照で実行時に読み直す）/ `npm`（`{ label?, detail?, script }`）/ `node` / `python`（`{ label?, detail?, program, args? }`、ワークスペース内の対象ファイル）。`provider` は関数か `provideTasks` を持つオブジェクト。コマンド文字列・作業フォルダー・環境変数・シェルは指定できず、指定した定義は拒否する。定義はプロバイダーごとに最大50件（集約200件）、表示名128文字・説明256文字・引数16件までで、Main 側で検証して保持し、所有ウィンドウは id だけを指定する。提供タスクはタスクパネルに表示され、実行・停止できる。取得は拡張ごとに10秒20回、応答は5秒で頭打ちになる。登録は Promise で返り、解決値の `dispose()` で解除する。無効化で消え、実行中タスクは止まる |
| `touwa.debug.registerDebugConfigurationProvider(type, provider)` | `debug.configurations` | アプリが決めた形のデバッグ構成を提供する（拡張ごとに最大8個）。`type` は `node` / `python` / `go` / `adapter` で、構成は `{ name?, detail?, program }`（`adapter` 型は `.touwa/debug.json` のアダプター id である `adapter` も必須で、実在して拡張子が合うものだけを受け付ける）。`provider` は関数か `provideDebugConfigurations` を持つオブジェクト。コマンド文字列・作業フォルダー・環境変数・引数は指定できず、指定した定義は拒否する。定義はプロバイダーごとに最大50件（集約200件）、表示名128文字・説明256文字までで、Main 側で検証して保持し、所有ウィンドウは id と現在のブレークポイントだけを指定する。提供構成はデバッグパネルに表示され、本体と同じ後端選択・所有権で開始できる。取得は拡張ごとに10秒20回、応答は5秒で頭打ちになる。登録は Promise で返り、解決値の `dispose()` で解除する。無効化で消える |
| `touwa.languages.registerSnippets(selector, snippets)` | `snippets` | スニペットを提供する（登録は拡張ごとに最大4個、1登録100件・合計200件）。`selector` は言語IDの文字列・`{ language }`・その配列で、`"*"` は全言語（対象言語は最大8件）。`snippets` は `{ label?, prefix?, body, description?, detail? }` の配列で、`body` は文字列か文字列配列（`insertText` も可、`$1`・`$0` などのタブストップつき、4096文字まで）、表示名と prefix は64文字まで（prefix は空白・制御文字なし、同じ登録内で重複不可）、説明は256文字まで。対象言語の補完候補として表示され、選ぶとタブストップつきで挿入される。登録は Promise で返り、解決値の `dispose()` で解除する。無効化で消える |
| `touwa.commands.registerKeybindings(bindings)` | `keybindings`（`commands` も） | キーバインドを提供する（登録は拡張ごとに最大4個、1登録50件・合計100件）。`bindings` は `{ key, command, args?, when? }` の配列で、`key` は修飾キー＋1キーの形（例: `ctrl+shift+k`、`alt+f9`。修飾は `ctrl` / `meta` / `alt` / `shift` で別名も可、通常キーは ctrl / meta / alt のいずれか必須、ファンクションキーは単独可）。`when` は `editorFocus`（既定）か `always`。実行できるのはマニフェスト宣言済みコマンドだけで、`args`（文字列・数値・真偽値・null の最大8件）は Main 側だけに保持して所有ウィンドウへ渡さず、実行直前にも宣言を再検証する。本体が使うキー（F1、Ctrl/Cmd+P・S・W・B・G・,・`、Ctrl/Cmd+Shift+S・E・F・G・M・D・X、Ctrl/Cmd+Tab など）と、同じ拡張内でのキーの重なりは拒否する。コマンドパレット／クイックオープン表示中とフォーム入力中（エディタ外）は実行しない。登録は Promise で返り、解決値の `dispose()` で解除する。無効化で消える |
| `touwa.window.registerColorThemes(themes)` | `themes` | カラーテーマを提供する（登録は拡張ごとに最大4個、1登録20件・合計50件）。テーマは `{ id, label, colorScheme?, monacoBase?, colors, editorColors?, tokenColors? }` で、`id` は小文字英数字で始まる64文字まで、`label` は64文字まで、`colorScheme` は `dark`（既定）/ `light`、`monacoBase` は明色なら `vs`、暗色なら `vs-dark`（既定）/ `hc-black`。`colors` は画面全体とエディタの許可キーだけ（`background` / `text` / `accent` / `editorBackground` / `editorForeground` は必須）、`editorColors` は許可した Monaco の色キーだけ、`tokenColors` は `{ token, foreground?, background?, fontStyle? }`（テーマごとに最大100件、`fontStyle` は `italic` / `bold` / `underline` / `strikethrough` の組み合わせ）を指定する。色は16進表記（`#RGB` / `#RGBA` / `#RRGGBB` / `#RRGGBBAA`）だけを受け付け、許可していない色キー・未知のフィールド・CSS／URL／パス／SVG／画像などの外部リソース指定は拒否する。テーマIDは Main が `extension:<scope>:<拡張ID>:<id>` へ名前空間化し、同じ拡張内での重なりは拒否する。設定パネルとコマンドパレットから選択でき、エディタと画面全体へ即時反映される。登録は Promise で返り、解決値の `dispose()` で解除する。無効化で消える |
| `touwa.window.registerFileIconThemes(themes)` | `icons` | ファイルアイコンテーマを提供する（登録は拡張ごとに最大4個、1登録20件・合計50件）。テーマは `{ id, label, icons }` で、各アイコンは `{ id, label?, glyph, color?, extensions?, fileNames?, languages?, folder?, defaultFile?, defaultFolder? }`（テーマごとに最大200件）。`glyph` は表示する短い文字列（8文字まで、HTML等に使える記号と制御文字は不可）、`color` は16進表記だけを受け付ける。画像ファイル・SVG・URL・パスなどの外部リソース指定と未知のフィールドは拒否する。照合はファイル名（大文字小文字を区別しない）→複合拡張子を含む拡張子（長いもの優先）→言語ID→既定ファイルの順で、フォルダーはフォルダー名→既定フォルダーの順。関連付けは各50件までで、同じ種類の重なりは拒否する。フォルダーアイコンには拡張子・言語を指定できず、既定は各1件まで。テーマIDはカラーテーマと同じく名前空間化する。設定パネルとコマンドパレットから選択できる。登録は Promise で返り、解決値の `dispose()` で解除する。無効化で消える |
| `touwa.window.getActiveTextEditor()` | `editor` | 現在開いているエディタの `{ relativePath, languageId, lineCount, isDirty, selection }` を返す（対象が無ければ `null`）。`selection` は `{ startLine, startColumn, endLine, endColumn, text, textTruncated }`（1始まり、`text` は10万文字で切って `textTruncated` を立てる）。パスはワークスペース内の相対パスだけで、本文全体や絶対パスは渡らない |
| `touwa.window.editActiveTextEditor({ text, range })` | `editor` | 現在の選択範囲（`range` 指定時は `{ startLine, startColumn, endLine, endColumn }` の範囲）を `text` で置換する（空文字で削除、`text` は10万文字まで・NUL 不可、範囲は1始まりで開始が終了以下、文書の範囲外は丸める）。編集はタブの内容への反映までで、ファイルへの保存は利用者の保存操作に委ねる。`{ applied, selection }` を返し、対象エディタが無ければ `applied: false` |
| `touwa.window.setEditorSelection(range)` / `revealEditorLine(line)` | `editor` | 選択範囲を設定して表示範囲へ入れる／指定行（1始まり、文書の範囲外は丸める）を表示する。どちらも `{ applied, selection }` を返す。エディタ操作は所有ウィンドウの現在のエディタだけが対象で、ワークスペースが切り替わっていたら操作しない。操作は拡張ごとに10秒100回・同時応答待ち4件・応答5秒までで、無効化・ホスト終了で応答待ちは打ち切る |
| `touwa.window.getOpenTabs()` | `tabs` | 開いているタブの一覧 `{ tabs, truncated }` を返す。各タブは `{ relativePath, languageId, isDirty, isActive, groupIndex, tabIndex }`（グループとタブの位置は0始まり）で、最大200件まで（超えた場合は `truncated: true`）。パスはワークスペース内の相対パスだけで、本文や絶対パスは渡らない |
| `touwa.window.activateTab(relativePath)` | `tabs` | 指定した相対パスのタブへ切り替える。`{ applied, tab }` を返し、開いていないファイルなら `applied: false` |
| `touwa.window.openWorkspaceFile(relativePath, { line, column })` | `tabs` | ワークスペース内のファイルを開く（既に開いていればそのタブへ切り替える）。`line` / `column`（1始まり、任意）を指定するとその位置へ移動する。`{ applied, tab }` を返す。開くファイルはワークスペース内の実在ファイルだけで、Main 側で相対パスの形と境界（シンボリックリンク経由の外向きを含む）を確かめてから所有ウィンドウへ要求し、読み込みは既存の境界検証を通る経路で行う。タブ操作は所有ウィンドウだけが対象で、ワークスペースが切り替わっていたら操作しない。操作は拡張ごとに10秒100回・同時応答待ち4件・応答5秒までで、無効化・ホスト終了で応答待ちは打ち切る |
| `touwa.commands.getCommands()` | `workbench.commands` | 拡張から実行できる本体コマンドの一覧 `{ id, title, shortcut }`（`shortcut` は無い場合 `null`）を返す。表示切り替えなど安全なものだけ（クイックオープン・行へ移動・分割・サイドバー切替・各パネル表示）で、保存・タブを閉じる・フォルダーを開く・テーマ変更などは含まない |
| `touwa.commands.executeCommand(commandId)` | `workbench.commands` | 一覧にある本体コマンドを所有ウィンドウで実行する。`{ applied, command }` を返し、対象が無ければ `applied: false`。一覧外のコマンドは Main 側と所有ウィンドウ側の両方で拒否する。引数は渡せない。ワークスペースが切り替わっていたら実行しない。操作は拡張ごとに10秒100回・同時応答待ち4件・応答5秒までで、無効化・ホスト終了で応答待ちは打ち切る |
| `touwa.settings.getAll()` | `workbench.settings` | 本体設定の実効値（既定値 ← ユーザー設定 ← ワークスペース設定）をキーと値の組で返す。既知のキーだけを通し、値はスキーマで検証する。参照のみで変更はできない |
| `touwa.settings.get(key)` | `workbench.settings` | 本体設定1件の実効値を `{ key, value }` で返す。未知のキーは拒否する。ワークスペースが切り替わっていたら参照しない |
| `touwa.window.getTerminals()` | `workbench.terminals` | 所有ウィンドウのターミナル一覧 `{ terminals, truncated }` を返す。各項目は `{ id, name, shell, mode, source, ownedByExtension, running }` で最大50件まで。出力や入力は含めず、ワークスペースが切り替わっていたら参照しない |
| `touwa.tasks.getTasks()` | `workbench.tasks` | `.touwa/tasks.json` のタスク一覧 `{ tasks, error }` を返す。各項目は `{ label, running, lastResult }` で、`command` / `args` / `cwd` は含めない。`lastResult` は自分が開始したタスクの直近結果（出力は各1万文字まで） |
| `touwa.tasks.runTask(label)` | `workbench.tasks` | ラベル指定でワークスペースタスクの実行を開始し、`{ label, started, running }` を返す。コマンド文字列は指定できず、定義は実行直前に読み直して既存のタスク実行経路（`shell: false`、引数配列、境界検証）を通す。同時実行は拡張ごとに最大4件 |
| `touwa.tasks.stopTask(label)` | `workbench.tasks` | 自分が開始したワークスペースタスクだけを止め、`{ label, stopped, running }` を返す。利用者や他の拡張が開始したタスクは止められない。ワークスペースが切り替わっていたら操作しない。操作は拡張ごとに10秒100回までで、無効化・ホスト終了で自分が開始したタスクは止まる |
| `touwa.debug.getSession()` | `workbench.debug` | 所有ウィンドウのデバッグセッション状態 `{ active, backend, status, reason, relativePath, ownedByExtension, frames, framesTruncated }` を返す。`backend` は `builtin` / `dap` / `null`、`status` は `idle` / `running` / `paused` / `terminated`。`frames` は一時停止中のみで各項目は `{ name, relativePath, line, column }`、最大50件まで。変数の値や出力は含めず、他のウィンドウのセッションは見せない。ワークスペースが切り替わっていたら参照しない |
| `touwa.git.getStatus()` | `workbench.git` | Git の状態 `{ isRepository, branch, upstream, ahead, behind, entries, truncated }` を返す。各項目は `{ relativePath, originalPath, indexStatus, worktreeStatus, kind }` で最大200件まで。パスはワークスペース内の相対パスだけで、参照のみ（ステージ・コミット・プッシュなどはできない） |
| `touwa.git.getLog(limit?)` | `workbench.git` | Git の履歴 `{ commits }` を新しい順に返す。各項目は `{ hash, shortHash, subject, authorName, authorTime }` で、メールアドレスは含めない。`limit` は既定20件・1から50までの整数。操作は拡張ごとに10秒100回まで |
| `touwa.search.search(query, options?)` | `workbench.search` | ワークスペース検索を実行し `{ matches, truncated, filesSearched, filesMatched }` を返す。各項目は `{ relativePath, line, column, lineText }`。options は `caseSensitive` / `regex` / `wholeWord` / `includePattern` / `excludePattern` / `maxResults`（最大500件）。既存の境界検証・除外規則を通り、置換はできない。検索は10秒に10回まで |
| `touwa.search.findFiles(pattern, maxResults?)` | `workbench.search` | ファイル名を glob（`*` / `**` / `?` のみ）で検索し `{ files, truncated }` を返す。最大500件 |
| `touwa.problems.getAll(options?)` | `workbench.problems` | 所有ウィンドウの問題（tsc・言語サーバー・同じ所有ウィンドウの拡張の診断）`{ problems, truncated, total }` を重要度順に返す。各項目は `{ relativePath, line, column, endLine, endColumn, severity, message, source, code }`。options は `severity` / `source` / `relativePath` / `maxResults`（最大500件）。参照のみで、絶対パス・不正な位置は落とす |
| `touwa.problems.getCounts()` | `workbench.problems` | 問題の件数 `{ total, bySeverity, bySource }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.workspace.getInfo(options?)` | `workbench.workspace` | ワークスペースの概要 `{ name, rootEntries, rootEntriesTruncated, rootFileCount, rootDirectoryCount, fileCount, filesTruncated, maxDepth, extensions, topLevelDirectories }` を返す。`rootEntries` の各項目は `{ name, relativePath, kind, size, mtimeMs }` で既定100件・最大200件（`maxEntries`）。`extensions` は拡張子なしを空文字として件数順に最大50件、`topLevelDirectories` は最大50件、`maxDepth` はルート直下を0とする。絶対パス・本文・隠しファイルは含めず、ファイル集計は除外フォルダーを除き走査上限2000件で `filesTruncated` が立つ。参照のみ |
| `touwa.workspace.getEntry(relativePath)` | `workbench.workspace` | ワークスペース内の項目1件 `{ name, relativePath, kind, size, mtimeMs }` を返す。存在しない・ワークスペース外（シンボリックリンク経由を含む）を指す場合は区別せず `null`。操作は拡張ごとに10秒100回まで |
| `touwa.extensions.getSelf()` | `workbench.extensions` | 拡張自身の公開情報 `{ id, name, displayName, version, description, publisher, scope, capabilities, commands, activationEvents, engineRequirement, apiVersionRequirement, compatibilityStatus, isSelf, running, ready, registeredCommandCount }` を返す。フォルダー・入口・設定値・秘密情報は含めない。参照のみ |
| `touwa.extensions.getAppInfo()` | `workbench.extensions` | 本体の公開情報 `{ name, version, extensionApiVersion, capabilities }`（権限カタログは `{ id, since, description }`）を返す |
| `touwa.extensions.getEnabled(options?)` | `workbench.extensions` | 所有ウィンドウで有効（実行中）な拡張の公開情報 `{ extensions, truncated, total }` を返す。`maxResults` は既定・最大100件。他のウィンドウの拡張や他拡張の設定値・秘密情報・ログは含めない |
| `touwa.extensions.get(id, options?)` | `workbench.extensions` | 所有ウィンドウで有効な拡張1件の公開情報を返す。`options.scope`（`user` / `workspace`）で絞り込め、対象が無い・同IDが複数ある場合は `null`。操作は拡張ごとに10秒100回まで |
| `touwa.languages.getAll(options?)` | `workbench.languages` | 対応言語の一覧 `{ languages, truncated, total }` を返す。各項目は `{ id, displayName, aliases, fileType, extensions, fileNames, syntaxHighlighting, languageServer, languageServerLanguageIds, debuggableExtensions, fallback }`。`maxResults` は既定・最大100件。参照のみ |
| `touwa.languages.get(id)` / `isSupported(id)` | `workbench.languages` | 言語IDまたは別名（大文字小文字を区別しない）から対応言語1件を返す。無い場合は `null`。`isSupported` は真偽値を返す |
| `touwa.languages.getFileTypes(options?)` / `getFileType(id)` | `workbench.languages` | ファイル種別の一覧 `{ fileTypes, truncated, total }` または1件を返す。各項目は `{ id, displayName, description, languageIds, extensions }`。`maxResults` は既定・最大100件 |
| `touwa.languages.detect(path)` / `detectMany(paths)` | `workbench.languages` | ファイル名またはパスから `{ fileName, extension, languageId, displayName, fileType, matchedBy, known, syntaxHighlighting, languageServerLanguageId, debuggable }` を判定する。本文・実ファイルは読まず、絶対パスはファイル名だけを返す。未知の拡張子は `plaintext` / `unknown`。パスは1024文字まで、`detectMany` は1〜100件。操作は拡張ごとに10秒100回まで |
| `touwa.tasks.getDefinitionTypes(options?)` | `workbench.taskDefinitions` | タスク定義の対応形式（workspace / npm / node / python）の一覧 `{ types, truncated, total, definitionFile, fileFields }` を返す。各形式は `{ id, displayName, description, fields }`、`fileFields` は `.touwa/tasks.json` の項目説明。`maxResults` は既定・最大100件。参照のみ |
| `touwa.tasks.getDefinitions(options?)` / `getDefinition(label, options?)` / `getDefinitionCounts()` | `workbench.taskDefinitions` | タスク定義の一覧 `{ definitions, truncated, total, error }` またはラベルで1件、件数集計 `{ total, bySource, byType, running, error }` を返す。各項目は `{ source, type, label, detail, extensionId, scope, argCount, hasCustomCwd, running }` で、コマンド文字列・引数の値・作業フォルダー・対象ファイル・スクリプト名は含めない。拡張分は所有ウィンドウで取得済みの提供分だけ。options は `maxResults`（最大100件）/ `source`（`workspace` / `extension`）。同ラベルが複数ある場合は `null`。実行はできない |
| `touwa.debug.getConfigurationTypes(options?)` | `workbench.debugConfigurations` | デバッグ構成の対応形式（node / python / go / adapter）の一覧 `{ types, truncated, total, definitionFile, fileFields }` を返す。`fileFields` は `.touwa/debug.json` の項目説明。`maxResults` は既定・最大100件。参照のみ |
| `touwa.debug.getAdapters(options?)` / `getAdapter(id, options?)` | `workbench.debugConfigurations` | デバッグアダプターの一覧 `{ adapters, truncated, total, error }` または id で1件を返す。各項目は `{ source, id, label, extensions, mode, available, hint, argCount, hasLaunch, launchKeyCount }` で、内蔵カタログは PATH の検出有無だけ、コマンド文字列・引数の値・起動引数の値は含めない。options は `maxResults`（最大100件）/ `source`（`builtin` / `workspace`）。同 id が複数ある場合は `null`。開始はできない |
| `touwa.debug.getConfigurations(options?)` / `getConfigurationCounts()` | `workbench.debugConfigurations` | デバッグ構成の一覧 `{ configurations, truncated, total }` または件数集計 `{ total, byType, adapters, error }` を返す。各項目は `{ source, extensionId, scope, type, name, detail, hasAdapter }` で、対象ファイルとアダプター id は含めない。所有ウィンドウで取得済みの拡張提供分だけ。options は `maxResults`（最大100件）/ `type`。操作は拡張ごとに10秒100回まで |
| `touwa.keybindings.getAll(options?)` / `get(key, options?)` / `getFormat()` / `getCounts()` | `workbench.keybindings` | キー割り当ての一覧 `{ bindings, truncated, total }` またはキーで1件、登録形式（修飾キー・`when` の値・項目説明・組み込み一覧）、件数集計 `{ total, bySource, byWhen, registrations }` を返す。各項目は `{ source, key, displayKey, command, title, when, extensionId, scope, argCount, reserved }` で、組み込み17件と所有ウィンドウで登録済みの拡張分だけ。拡張分の `args` の値は含めない。options は `maxResults`（最大100件）/ `source`（`builtin` / `extension`）。同じキーが複数ある場合は `null`。実行はできない |
| `touwa.snippets.getAll(options?)` / `getFormat()` / `getCounts()` | `workbench.snippets` | 登録済みスニペットの一覧 `{ snippets, truncated, total }` または登録形式（項目説明と上限）、件数集計 `{ total, registrations, byLanguage }` を返す。各項目は `{ source, extensionId, scope, languages, label, prefix, description, detail, bodyLength, hasTabstops }` で、本文は含めない。所有ウィンドウで登録済みの分だけ。options は `maxResults`（最大100件）/ `language`。操作は拡張ごとに10秒100回まで |
| `touwa.themes.getColorThemes(options?)` | `workbench.colorThemes` | 利用できるカラーテーマ（組み込み3件と所有ウィンドウで登録済みの拡張分）の一覧 `{ themes, truncated, total }` を返す。各項目は `{ source, id, localId, label, colorScheme, monacoBase, extensionId, scope, isDefault, colorCount, editorColorCount, tokenColorCount }` で、色の値は含めない。options は `maxResults`（最大100件）/ `source`（`builtin` / `extension`）。参照のみで選択変更はできない |
| `touwa.themes.getColorTheme(id, options?)` | `workbench.colorThemes` | id（設定保存形・拡張内の名前のどちらでも可）でカラーテーマ1件の詳細（一覧の項目に検証済みの16進色 `colors` / `editorColors` / `tokenColors` を追加）を返す。無い・複数ある場合は `null`（`options.source` で絞り込み可） |
| `touwa.themes.getColorThemeFormat()` / `getColorThemeCounts()` | `workbench.colorThemes` | 登録形式 `{ fields, colorSchemes, monacoBases, colorKeys, requiredColorKeys, editorColorKeys, maxRegistrationsPerExtension, maxThemesPerRegistration, maxThemesPerExtension, maxTokenColorsPerTheme }` または件数集計 `{ total, bySource, byColorScheme, registrations }` を返す |
| `touwa.themes.getCurrentColorTheme()` | `workbench.colorThemes` | 現在選択中のカラーテーマ `{ id, available, theme }` を返す。本体設定の実効値から読み、選択中のテーマが利用できない場合は `available: false` で `theme: null`。設定経路が無い環境では参照できない。操作は拡張ごとに10秒100回まで |
| `touwa.icons.getIconThemes(options?)` | `workbench.iconThemes` | 利用できるファイルアイコンテーマ（組み込み1件と所有ウィンドウで登録済みの拡張分）の一覧 `{ themes, truncated, total }` を返す。各項目は `{ source, id, localId, label, extensionId, scope, isDefault, iconCount, extensionAssociationCount, fileNameAssociationCount, languageAssociationCount, folderIconCount, hasDefaultFile, hasDefaultFolder }`。options は `maxResults`（最大100件）/ `source`。参照のみで選択変更はできない |
| `touwa.icons.getIconTheme(id, options?)` | `workbench.iconThemes` | id（設定保存形・拡張内の名前のどちらでも可）でアイコンテーマ1件の詳細（一覧の項目に `icons`（最大100件、超過時は `iconsTruncated: true`）を追加）を返す。無い・複数ある場合は `null` |
| `touwa.icons.getIconThemeFormat()` / `getIconThemeCounts()` | `workbench.iconThemes` | 登録形式 `{ fields, maxRegistrationsPerExtension, maxThemesPerRegistration, maxThemesPerExtension, maxIconsPerTheme, maxAssociationsPerIcon, maxGlyphCodePoints }` または件数集計 `{ total, bySource, registrations }` を返す |
| `touwa.icons.getCurrentIconTheme()` | `workbench.iconThemes` | 現在選択中のアイコンテーマ `{ id, available, theme }` を返す。選択中のテーマが利用できない場合は `available: false` で `theme: null`。設定経路が無い環境では参照できない。操作は拡張ごとに10秒100回まで |
| `touwa.settings.getDefinitions(options?)` | `workbench.settingDefinitions` | 設定項目7件の定義一覧 `{ definitions, truncated, total }` を返す。各項目は `{ key, title, description, category, type, default, min, max, maxLength, values, pattern, scope, workspaceAllowed }` で、現在値は含めない。options は `maxResults`（最大100件）/ `category`（`editor` / `workbench`）/ `scope`（`both` / `user`）/ `type`（`number` / `string` / `boolean` / `enum`）。参照のみで変更はできない |
| `touwa.settings.getDefinition(key)` | `workbench.settingDefinitions` | キーで設定項目の定義1件を返す。未知のキーは `null`、形式が不正なキー（空・128文字超・制御文字）は拒否 |
| `touwa.settings.getDefinitionFormat()` / `getDefinitionCounts()` | `workbench.settingDefinitions` | 定義形式 `{ fields, types, scopes, categories, maxDefinitionsReturned, maxKeyChars }` または件数集計 `{ total, byType, byScope, byCategory }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.display.getSurfaces(options?)` | `workbench.displayInfo` | 通知・出力チャンネル・ステータスバー項目・クイックピック・入力ボックス・進捗表示・ツリービュー・Webviewパネルの8件の一覧 `{ surfaces, truncated, total }` を返す。各項目は `{ id, title, description, category, capability, methods, limits, fields, currentCount }` で、`limits` は上限（`name` / `value` / `unit` / `description`）、`currentCount` はこの拡張の現在の使用件数。options は `maxResults`（最大100件）/ `category`（`message` / `panel` / `bar` / `modal` / `indicator`）。参照のみで表示・変更はできない |
| `touwa.display.getSurface(id)` | `workbench.displayInfo` | IDで表示系1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.display.getFormat()` / `getCounts()` | `workbench.displayInfo` | 形式 `{ fields, categories, maxSurfacesReturned, maxSurfaceIdChars }` または件数集計 `{ total, byCategory, totalLimits }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.editorInfo.getOperations(options?)` | `workbench.editorInfo` | 現在のエディタの取得・編集・選択範囲の設定・指定行の表示・開いているタブの一覧・タブの切り替え・ワークスペースファイルを開く操作7件の一覧 `{ operations, truncated, total }` を返す。各項目は `{ id, title, description, category, capability, methods, limits, fields, currentCount }` で、`limits` は上限（`name` / `value` / `unit` / `description`）、`currentCount` はこの拡張の現在の応答待ち件数。options は `maxResults`（最大100件）/ `category`（`editor` / `tabs`）。参照のみで操作はできない |
| `touwa.editorInfo.getOperation(id)` | `workbench.editorInfo` | IDでエディター・タブ操作1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.editorInfo.getFormat()` / `getCounts()` | `workbench.editorInfo` | 形式 `{ fields, categories, maxOperationsReturned, maxOperationIdChars }` または件数集計 `{ total, byCategory, totalLimits }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.workbenchInfo.getOperations(options?)` | `workbench.operationInfo` | 本体コマンドの一覧・実行、本体設定の一覧・1件参照、ターミナル状態、ワークスペースタスクの一覧・実行・停止、デバッグセッション状態、Git 状態・履歴、ワークスペース検索・ファイル名検索、問題の一覧・件数集計、ワークスペース概要・項目参照の17件の一覧 `{ operations, truncated, total }` を返す。各項目は `{ id, title, description, category, capability, methods, limits, fields, currentCount }` で、`limits` は上限（`name` / `value` / `unit` / `description`）、`currentCount` はこの拡張の現在の関連件数。options は `maxResults`（最大100件）/ `category`（`commands` / `settings` / `terminals` / `tasks` / `debug` / `git` / `search` / `problems` / `workspace`）。参照のみで操作はできない |
| `touwa.workbenchInfo.getOperation(id)` | `workbench.operationInfo` | IDでワークベンチ操作1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.workbenchInfo.getFormat()` / `getCounts()` | `workbench.operationInfo` | 形式 `{ fields, categories, maxOperationsReturned, maxOperationIdChars }` または件数集計 `{ total, byCategory, totalLimits }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.permissionInfo.getAll(options?)` | `workbench.permissionInfo` | 権限カタログ60件の一覧 `{ permissions, truncated, total }` を返す。各項目は `{ id, since, description, category, namespace, declared }` で、`declared` はこの拡張が宣言しているか。options は `maxResults`（最大100件）/ `category`（`contribution` / `workspace` / `window` / `execution` / `storage` / `editor` / `workbench`）/ `since`（導入版）/ `declared`（宣言有無）。参照のみで付与・剥奪はできない |
| `touwa.permissionInfo.get(id)` | `workbench.permissionInfo` | IDで権限1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.permissionInfo.getFormat()` / `getCounts()` | `workbench.permissionInfo` | 形式 `{ fields, categories, maxPermissionsReturned, maxPermissionIdChars }` または件数集計 `{ total, byCategory, bySince, declaredCount }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.manifestInfo.getAll(options?)` | `workbench.manifestInfo` | マニフェスト宣言11項目の一覧 `{ declarations, truncated, total }` を返す。各項目は `{ id, title, description, category, type, required, pattern, limits, fields, declared, currentCount }` で、`declared` / `currentCount` はこの拡張の宣言状況。options は `maxResults`（最大100件）/ `category`（`identity` / `entry` / `contribution` / `capability` / `compatibility`）/ `required`（必須）/ `declared`（宣言有無）。参照のみで変更はできない |
| `touwa.manifestInfo.get(id)` | `workbench.manifestInfo` | IDでマニフェスト宣言項目1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.manifestInfo.getFormat()` / `getCounts()` | `workbench.manifestInfo` | 形式 `{ fields, categories, maxDeclarationsReturned, maxDeclarationIdChars }` または件数集計 `{ total, byCategory, requiredCount, declaredCount, totalLimits }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.compatibilityInfo.getAll(options?)` | `workbench.compatibilityInfo` | 互換判定の規則13件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`target` / `range` / `status`）。参照のみで判定結果や宣言は変更できない |
| `touwa.compatibilityInfo.get(id)` | `workbench.compatibilityInfo` | IDで互換判定の規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.compatibilityInfo.getFormat()` / `getCounts()` | `workbench.compatibilityInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.compatibilityInfo.getSelf()` | `workbench.compatibilityInfo` | この拡張自身の互換判定結果 `{ appVersion, extensionApiVersion, engineRequirement, apiVersionRequirement, compatible, status, issues }` を返す（理由は最大8件）。他の拡張の判定結果は返さず、本体版が注入されていない環境では参照できない |
| `touwa.activationInfo.getAll(options?)` | `workbench.activationInfo` | 有効化まわりの規則15件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`trigger` / `gate` / `lifecycle` / `state`）。参照のみで有効化・無効化はできない |
| `touwa.activationInfo.get(id)` | `workbench.activationInfo` | IDで有効化まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.activationInfo.getFormat()` / `getCounts()` | `workbench.activationInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.activationInfo.getSelf()` | `workbench.activationInfo` | この拡張自身の有効化状態 `{ scope, ready, running, activationEvents, registeredCommandCount, declaredCommandCount, capabilityCount, compatible, compatibilityStatus, startBlocker }` を返す（activationEvents は最大32件）。入口の場所・ログ本文・他の拡張の状態は返さない |
| `touwa.isolationInfo.getAll(options?)` | `workbench.isolationInfo` | 拡張ホストの隔離まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`process` / `context` / `globals` / `bridge`）。参照のみで隔離の形は変更できない |
| `touwa.isolationInfo.get(id)` | `workbench.isolationInfo` | IDで隔離まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.isolationInfo.getFormat()` / `getCounts()` | `workbench.isolationInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.isolationInfo.getSelf()` | `workbench.isolationInfo` | この拡張自身の隔離状態 `{ scope, ready, running, isolationMode, codeGeneration, requireScope, processAccess, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。入口の場所・ログ本文・他の拡張の状態は返さない |
| `touwa.startupInfo.getAll(options?)` | `workbench.startupInfo` | 拡張ホストの起動制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`discovery` / `gate` / `launch` / `failure`）。参照のみで起動条件や上限は変更できない |
| `touwa.startupInfo.get(id)` | `workbench.startupInfo` | IDで起動制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.startupInfo.getFormat()` / `getCounts()` | `workbench.startupInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.startupInfo.getSelf()` | `workbench.startupInfo` | この拡張自身の起動状態 `{ scope, ready, running, startBlocker, activationTimeoutMs, entryBytes, logCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。入口の場所・ログ本文・他の拡張の状態は返さない |
| `touwa.responseInfo.getAll(options?)` | `workbench.responseInfo` | 拡張ホストの応答制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`timeout` / `pending` / `rate` / `cancellation`）。参照のみで応答条件や上限は変更できない |
| `touwa.responseInfo.get(id)` | `workbench.responseInfo` | IDで応答制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.responseInfo.getFormat()` / `getCounts()` | `workbench.responseInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.responseInfo.getSelf()` | `workbench.responseInfo` | この拡張自身の応答待ち状態 `{ scope, ready, running, invokeTimeoutMs, pendingInvokeCount, pendingEditorRequestCount, pendingNotificationCount, pendingModalCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。応答の本文・他の拡張の状態は返さない |
| `touwa.storageInfo.getAll(options?)` | `workbench.storageInfo` | 拡張の保存制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`configuration` / `secrets` / `file` / `access`）。参照のみで保存条件や上限は変更できない |
| `touwa.storageInfo.get(id)` | `workbench.storageInfo` | IDで保存制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.storageInfo.getFormat()` / `getCounts()` | `workbench.storageInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.storageInfo.getSelf()` | `workbench.storageInfo` | この拡張自身の保存状態 `{ scope, ready, running, storageAvailable, cipherAvailable, configurationCount, secretCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。キー・値・保管場所・他の拡張の状態は返さない |
| `touwa.fileOperationInfo.getAll(options?)` | `workbench.fileOperationInfo` | 拡張のファイル操作制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`boundary` / `read` / `write` / `list` / `access`）。参照のみで制限は変更できない |
| `touwa.fileOperationInfo.get(id)` | `workbench.fileOperationInfo` | IDでファイル操作制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.fileOperationInfo.getFormat()` / `getCounts()` | `workbench.fileOperationInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.fileOperationInfo.getSelf()` | `workbench.fileOperationInfo` | この拡張自身のファイル操作可否 `{ scope, ready, running, hasWorkspace, canRead, canWrite, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。ワークスペースの場所・本文・他の拡張の状態は返さない |
| `touwa.searchInfo.getAll(options?)` | `workbench.searchInfo` | 拡張の検索制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`query` / `pattern` / `scope` / `results` / `rate` / `access`）。参照のみで制限は変更できない |
| `touwa.searchInfo.get(id)` | `workbench.searchInfo` | IDで検索制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.searchInfo.getFormat()` / `getCounts()` | `workbench.searchInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.searchInfo.getSelf()` | `workbench.searchInfo` | この拡張自身の検索可否 `{ scope, ready, running, hasWorkspace, canSearch, canWorkbenchSearch, recentSearchCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。ワークスペースの場所・検索結果の本文・他の拡張の状態は返さない |
| `touwa.languageFeatureInfo.getAll(options?)` | `workbench.languageFeatureInfo` | 拡張の言語機能制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`provider` / `selector` / `completion` / `hover` / `definition` / `request` / `access`）。参照のみで制限は変更できない |
| `touwa.languageFeatureInfo.get(id)` | `workbench.languageFeatureInfo` | IDで言語機能制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.languageFeatureInfo.getFormat()` / `getCounts()` | `workbench.languageFeatureInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.languageFeatureInfo.getSelf()` | `workbench.languageFeatureInfo` | この拡張自身の提供状況 `{ scope, ready, running, hasWorkspace, canProvideLanguageFeatures, providerCount, completionProviderCount, hoverProviderCount, definitionProviderCount, recentRequestCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。ワークスペースの場所・文書本文・他の拡張の状態は返さない |
| `touwa.diagnosticInfo.getAll(options?)` | `workbench.diagnosticInfo` | 拡張の診断制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`collection` / `item` / `severity` / `range` / `text` / `path` / `access`）。参照のみで制限は変更できない |
| `touwa.diagnosticInfo.get(id)` | `workbench.diagnosticInfo` | IDで診断制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.diagnosticInfo.getFormat()` / `getCounts()` | `workbench.diagnosticInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.diagnosticInfo.getSelf()` | `workbench.diagnosticInfo` | この拡張自身の診断状況 `{ scope, ready, running, hasWorkspace, canPublishDiagnostics, collectionCount, diagnosticCount, maxDiagnosticsInCollection, errorCount, warningCount, informationCount, hintCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。コレクション名・診断の本文・対象パス・他の拡張の状態は返さない |
| `touwa.taskExecutionInfo.getAll(options?)` | `workbench.taskExecutionInfo` | 拡張のタスク実行制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`provider` / `definition` / `execution` / `output` / `concurrency` / `access`）。参照のみで制限は変更できない |
| `touwa.taskExecutionInfo.get(id)` | `workbench.taskExecutionInfo` | IDでタスク実行制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.taskExecutionInfo.getFormat()` / `getCounts()` | `workbench.taskExecutionInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.taskExecutionInfo.getSelf()` | `workbench.taskExecutionInfo` | この拡張自身のタスク実行状況 `{ scope, ready, running, hasWorkspace, canProvideTasks, canRunWorkbenchTasks, providerCount, providedTaskCount, runningProvidedTaskCount, runningWorkbenchTaskCount, lastResultCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。コマンド文字列・引数の値・出力・他の拡張の状態は返さない |
| `touwa.debugExecutionInfo.getAll(options?)` | `workbench.debugExecutionInfo` | 拡張のデバッグ実行制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`provider` / `definition` / `adapter` / `execution` / `state` / `access`）。参照のみで制限は変更できない |
| `touwa.debugExecutionInfo.get(id)` | `workbench.debugExecutionInfo` | IDでデバッグ実行制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.debugExecutionInfo.getFormat()` / `getCounts()` | `workbench.debugExecutionInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.debugExecutionInfo.getSelf()` | `workbench.debugExecutionInfo` | この拡張自身のデバッグ実行状況 `{ scope, ready, running, hasWorkspace, canStartDebugging, canProvideConfigurations, canReadSession, providerCount, providedConfigurationCount, debugging, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。コマンド文字列・引数の値・変数の値・出力・他の拡張の状態は返さない |
| `touwa.terminalInfo.getAll(options?)` | `workbench.terminalInfo` | 拡張のターミナル制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`creation` / `shell` / `input` / `output` / `lifecycle` / `access`）。参照のみで制限は変更できない |
| `touwa.terminalInfo.get(id)` | `workbench.terminalInfo` | IDでターミナル制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.terminalInfo.getFormat()` / `getCounts()` | `workbench.terminalInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.terminalInfo.getSelf()` | `workbench.terminalInfo` | この拡張自身のターミナル状況 `{ scope, ready, running, hasWorkspace, canCreateTerminal, canReadTerminals, terminalCount, ptyCount, pipeCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。出力・入力・他の拡張の状態は返さない |
| `touwa.outputInfo.getAll(options?)` | `workbench.outputInfo` | 拡張の出力制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（`creation` / `writing` / `retention` / `display` / `lifecycle` / `access`）。参照のみで制限は変更できない |
| `touwa.outputInfo.get(id)` | `workbench.outputInfo` | IDで出力制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.outputInfo.getFormat()` / `getCounts()` | `workbench.outputInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.outputInfo.getSelf()` | `workbench.outputInfo` | この拡張自身の出力状況 `{ scope, ready, running, hasWorkspace, canWriteOutput, channelCount, visibleCount, retainedChars, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。本文・チャンネル名・他の拡張の状態は返さない |
| `touwa.notificationInfo.getAll(options?)` | `workbench.notificationInfo` | 拡張の通知制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（message / actions / pending / delivery / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.notificationInfo.get(id)` | `workbench.notificationInfo` | IDで通知制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.notificationInfo.getFormat()` / `getCounts()` | `workbench.notificationInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.notificationInfo.getSelf()` | `workbench.notificationInfo` | この拡張自身の通知状況 `{ scope, ready, running, hasWorkspace, canNotify, pendingCount, pendingActionCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。本文・ボタン表示名・他の拡張の状態は返さない |
| `touwa.progressInfo.getAll(options?)` | `workbench.progressInfo` | 拡張の進捗制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（creation / reporting / cancellation / delivery / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.progressInfo.get(id)` | `workbench.progressInfo` | IDで進捗制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.progressInfo.getFormat()` / `getCounts()` | `workbench.progressInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.progressInfo.getSelf()` | `workbench.progressInfo` | この拡張自身の進捗状況 `{ scope, ready, running, hasWorkspace, canReportProgress, activeCount, cancellableCount, cancelledCount, determinateCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。タイトル・メッセージ・他の拡張の状態は返さない |
| `touwa.quickPickInfo.getAll(options?)` | `workbench.quickPickInfo` | 拡張のクイックピック制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（items / text / selection / delivery / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.quickPickInfo.get(id)` | `workbench.quickPickInfo` | IDでクイックピック制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.quickPickInfo.getFormat()` / `getCounts()` | `workbench.quickPickInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.quickPickInfo.getSelf()` | `workbench.quickPickInfo` | この拡張自身のクイックピック状況 `{ scope, ready, running, hasWorkspace, canShowQuickPick, pendingCount, pendingItemCount, canPickMany, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。候補の表示文字列・value・他の拡張の状態は返さない |
| `touwa.inputBoxInfo.getAll(options?)` | `workbench.inputBoxInfo` | 拡張の入力ボックス制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` |
| `touwa.inputBoxInfo.get(id)` | `workbench.inputBoxInfo` | IDで入力ボックス制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.inputBoxInfo.getFormat()` / `getCounts()` | `workbench.inputBoxInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.inputBoxInfo.getSelf()` | `workbench.inputBoxInfo` | この拡張自身の入力ボックス状況 `{ scope, ready, running, hasWorkspace, canShowInputBox, pendingCount, pendingPassword, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。初期値・入力結果・他の拡張の状態は返らない |
| `touwa.statusBarInfo.getAll(options?)` | `workbench.statusBarInfo` | 拡張のステータスバー制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（item / text / command / delivery / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.statusBarInfo.get(id)` | `workbench.statusBarInfo` | IDでステータスバー制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.statusBarInfo.getFormat()` / `getCounts()` | `workbench.statusBarInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.statusBarInfo.getSelf()` | `workbench.statusBarInfo` | この拡張自身のステータスバー状況 `{ scope, ready, running, hasWorkspace, canCreateStatusBarItem, itemCount, visibleCount, commandItemCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。表示文字列・ツールチップ・コマンド名・他の拡張の状態は返らない |
| `touwa.treeViewInfo.getAll(options?)` | `workbench.treeViewInfo` | 拡張のツリービュー制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（view / item / command / delivery / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.treeViewInfo.get(id)` | `workbench.treeViewInfo` | IDでツリービュー制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.treeViewInfo.getFormat()` / `getCounts()` | `workbench.treeViewInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.treeViewInfo.getSelf()` | `workbench.treeViewInfo` | この拡張自身のツリービュー状況 `{ scope, ready, running, hasWorkspace, canCreateTreeView, viewCount, visibleCount, totalItemCount, commandItemCount, maxDepth, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。タイトル・ラベル・説明・ツールチップ・コマンド名・引数・他の拡張の状態は返らない |
| `touwa.webviewInfo.getAll(options?)` | `workbench.webviewInfo` | 拡張の Webview 制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（panel / document / message / delivery / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.webviewInfo.get(id)` | `workbench.webviewInfo` | IDで Webview 制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.webviewInfo.getFormat()` / `getCounts()` | `workbench.webviewInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.webviewInfo.getSelf()` | `workbench.webviewInfo` | この拡張自身の Webview 状況 `{ scope, ready, running, hasWorkspace, canCreateWebviewPanel, panelCount, visibleCount, totalDocumentChars, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。タイトル・HTML・メッセージ本文・他の拡張の状態は返らない |
| `touwa.configurationSecretsInfo.getAll(options?)` | `workbench.configurationSecretsInfo` | 拡張の設定・シークレット制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（configuration / secrets / value / key / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.configurationSecretsInfo.get(id)` | `workbench.configurationSecretsInfo` | IDで設定・シークレット制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.configurationSecretsInfo.getFormat()` / `getCounts()` | `workbench.configurationSecretsInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.configurationSecretsInfo.getSelf()` | `workbench.configurationSecretsInfo` | この拡張自身の設定・シークレット状況 `{ scope, ready, running, hasWorkspace, canUseConfiguration, canUseSecrets, storageAvailable, cipherAvailable, configurationCount, secretCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。設定値・シークレット値・キー・他の拡張の状態は返らない |
| `touwa.commandInfo.getAll(options?)` | `workbench.commandInfo` | 拡張のコマンド制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（declaration / registration / execution / arguments / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.commandInfo.get(id)` | `workbench.commandInfo` | IDでコマンド制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.commandInfo.getFormat()` / `getCounts()` | `workbench.commandInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.commandInfo.getSelf()` | `workbench.commandInfo` | この拡張自身のコマンド状況 `{ scope, ready, running, hasWorkspace, canRegisterCommands, canExecuteWorkbenchCommands, declaredCommandCount, registeredCommandCount, unregisteredCommandCount, workbenchCommandCount, capabilityCount }` を返す。コマンドID・表示名・引数の値・他の拡張の状態は返らない |
| `touwa.keybindingSnippetInfo.getAll(options?)` | `workbench.keybindingSnippetInfo` | 拡張のキーバインド・スニペット制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }`。options は `maxResults`（最大100件）/ `category`（keybinding / snippet / registration / conflict / lifecycle / access）で絞り込み可。操作は拡張ごとに10秒100回まで |
| `touwa.keybindingSnippetInfo.get(id)` | `workbench.keybindingSnippetInfo` | IDでキーバインド・スニペット制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なID（空・64文字超・制御文字）は拒否 |
| `touwa.keybindingSnippetInfo.getFormat()` / `getCounts()` | `workbench.keybindingSnippetInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` または件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す。操作は拡張ごとに10秒100回まで |
| `touwa.keybindingSnippetInfo.getSelf()` | `workbench.keybindingSnippetInfo` | この拡張自身のキーバインド・スニペット登録状況 `{ scope, ready, running, hasWorkspace, canRegisterKeybindings, canRegisterSnippets, declaredCommandCount, keybindingRegistrationCount, keybindingCount, snippetRegistrationCount, snippetCount, builtinKeybindingCount, capabilityCount }` を返す。キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返らない |
| `touwa.themeIconInfo.getAll(options?)` | `workbench.themeIconInfo` | 拡張のテーマ・アイコン制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（theme / icon / registration / conflict / lifecycle / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで制限は変更できない |
| `touwa.themeIconInfo.get(id)` | `workbench.themeIconInfo` | IDでテーマ・アイコン制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.themeIconInfo.getFormat()` / `getCounts()` | `workbench.themeIconInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.themeIconInfo.getSelf()` | `workbench.themeIconInfo` | この拡張自身のテーマ・アイコン登録状況 `{ scope, ready, running, hasWorkspace, canRegisterColorThemes, canRegisterIconThemes, colorThemeRegistrationCount, colorThemeCount, iconThemeRegistrationCount, iconThemeCount, iconCount, builtinColorThemeCount, builtinIconThemeCount, capabilityCount }` を返す。id・表示名・色・グリフ・対応付け・他の拡張の状態は返さない |
| `touwa.editorOperationInfo.getAll(options?)` | `workbench.editorOperationInfo` | 拡張のエディタ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（target / read / edit / selection / request / lifecycle / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで制限は変更できない |
| `touwa.editorOperationInfo.get(id)` | `workbench.editorOperationInfo` | IDでエディタ操作制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.editorOperationInfo.getFormat()` / `getCounts()` | `workbench.editorOperationInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.editorOperationInfo.getSelf()` | `workbench.editorOperationInfo` | この拡張自身のエディタ操作の要求状況 `{ scope, ready, running, hasWorkspace, canUseEditor, canUseTabs, pendingRequestCount, editorOperationCount, capabilityCount }` を返す。相対パス・本文・選択内容・他の拡張の状態は返さない |
| `touwa.tabWorkspaceInfo.getAll(options?)` | `workbench.tabWorkspaceInfo` | 拡張のタブ・ワークスペース制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（tab / open / workspace / request / lifecycle / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで制限は変更できない |
| `touwa.tabWorkspaceInfo.get(id)` | `workbench.tabWorkspaceInfo` | IDでタブ・ワークスペース制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.tabWorkspaceInfo.getFormat()` / `getCounts()` | `workbench.tabWorkspaceInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.tabWorkspaceInfo.getSelf()` | `workbench.tabWorkspaceInfo` | この拡張自身のタブ・ワークスペースの要求状況 `{ scope, ready, running, hasWorkspace, canUseTabs, canUseWorkspace, pendingRequestCount, tabOperationCount, capabilityCount }` を返す。本文・絶対パス・他の拡張の状態は返さない |
| `touwa.workbenchOperationInfo.getAll(options?)` | `workbench.workbenchOperationInfo` | 拡張のワークベンチ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（command / settings / terminal / task / debug / git / search / problems / workspace / request / lifecycle / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで制限は変更できない |
| `touwa.workbenchOperationInfo.get(id)` | `workbench.workbenchOperationInfo` | IDでワークベンチ操作制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.workbenchOperationInfo.getFormat()` / `getCounts()` | `workbench.workbenchOperationInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.workbenchOperationInfo.getSelf()` | `workbench.workbenchOperationInfo` | この拡張自身のワークベンチ操作の利用可否 `{ scope, ready, running, hasWorkspace, canUseCommands, canUseSettings, canUseTerminals, canUseTasks, canUseDebug, canUseGit, canUseSearch, canUseProblems, canUseWorkspace, operationCount, builtinCommandCount, capabilityCount }` を返す。本文・絶対パス・他の拡張の状態は返さない |
| `touwa.permissionLimitInfo.getAll(options?)` | `workbench.permissionLimitInfo` | 拡張の権限制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.permissionLimitInfo.get(id)` | `workbench.permissionLimitInfo` | IDで権限制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.permissionLimitInfo.getFormat()` / `getCounts()` | `workbench.permissionLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.permissionLimitInfo.getSelf()` | `workbench.permissionLimitInfo` | この拡張自身の権限の宣言件数 `{ scope, ready, running, hasWorkspace, canUsePermissionInfo, canUsePermissionLimitInfo, catalogCount, categoryCount, namespaceCount, workbenchDeclaredCount, otherDeclaredCount, capabilityCount }` を返す。他の拡張の状態は返さず、権限の付与・剥奪はできない |
| `touwa.manifestLimitInfo.getAll(options?)` | `workbench.manifestLimitInfo` | 拡張の宣言制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.manifestLimitInfo.get(id)` | `workbench.manifestLimitInfo` | IDで宣言制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.manifestLimitInfo.getFormat()` / `getCounts()` | `workbench.manifestLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.manifestLimitInfo.getSelf()` | `workbench.manifestLimitInfo` | この拡張自身の宣言件数 `{ scope, ready, running, hasWorkspace, canUseManifestInfo, canUseManifestLimitInfo, declarationCount, requiredCount, declaredCount, activationEventCount, commandCount, capabilityCount }` を返す。宣言した値・他の拡張の状態は返さない |
| `touwa.compatibilityLimitInfo.getAll(options?)` | `workbench.compatibilityLimitInfo` | 拡張の互換制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.compatibilityLimitInfo.get(id)` | `workbench.compatibilityLimitInfo` | IDで互換制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.compatibilityLimitInfo.getFormat()` / `getCounts()` | `workbench.compatibilityLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.compatibilityLimitInfo.getSelf()` | `workbench.compatibilityLimitInfo` | この拡張自身の互換要件・理由の件数 `{ scope, ready, running, hasWorkspace, canUseCompatibilityInfo, canUseCompatibilityLimitInfo, ruleCount, categoryCount, targetCount, declaredRequirementCount, issueCount, capabilityCount }` を返す。宣言した要件・理由文・他の拡張の状態は返さない |
| `touwa.activationLimitInfo.getAll(options?)` | `workbench.activationLimitInfo` | 拡張の起動制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.activationLimitInfo.get(id)` | `workbench.activationLimitInfo` | IDで起動制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.activationLimitInfo.getFormat()` / `getCounts()` | `workbench.activationLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.activationLimitInfo.getSelf()` | `workbench.activationLimitInfo` | この拡張自身の宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseActivationInfo, canUseActivationLimitInfo, ruleCount, categoryCount, compatible, activationEventCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。宣言した activationEvents・入口の場所・ログ本文・理由文・他の拡張の状態は返さない |
| `touwa.isolationLimitInfo.getAll(options?)` | `workbench.isolationLimitInfo` | 拡張の隔離制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.isolationLimitInfo.get(id)` | `workbench.isolationLimitInfo` | IDで隔離制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.isolationLimitInfo.getFormat()` / `getCounts()` | `workbench.isolationLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.isolationLimitInfo.getSelf()` | `workbench.isolationLimitInfo` | この拡張自身の隔離の形・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseIsolationInfo, canUseIsolationLimitInfo, ruleCount, categoryCount, isolationMode, codeGeneration, requireScope, processAccess, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。入口の場所・本文・環境変数の値・ログ本文・他の拡張の状態は返さない |
| `touwa.startupLimitInfo.getAll(options?)` | `workbench.startupLimitInfo` | 拡張の起動（startup）制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.startupLimitInfo.get(id)` | `workbench.startupLimitInfo` | IDで起動制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.startupLimitInfo.getFormat()` / `getCounts()` | `workbench.startupLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.startupLimitInfo.getSelf()` | `workbench.startupLimitInfo` | この拡張自身の起動状態・宣言・登録・ログの件数 `{ scope, ready, running, hasWorkspace, canUseStartupInfo, canUseStartupLimitInfo, ruleCount, categoryCount, startBlocker, activationTimeoutMs, entryBytes, logCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。入口の場所・本文・環境変数の値・ログ本文・他の拡張の状態は返さない |
| `touwa.responseLimitInfo.getAll(options?)` | `workbench.responseLimitInfo` | 拡張の応答制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.responseLimitInfo.get(id)` | `workbench.responseLimitInfo` | IDで応答制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.responseLimitInfo.getFormat()` / `getCounts()` | `workbench.responseLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.responseLimitInfo.getSelf()` | `workbench.responseLimitInfo` | この拡張自身の応答待ち状態・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseResponseInfo, canUseResponseLimitInfo, ruleCount, categoryCount, invokeTimeoutMs, pendingInvokeCount, pendingEditorRequestCount, pendingNotificationCount, pendingModalCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。応答の本文・他の拡張の状態は返さない |
| `touwa.storageLimitInfo.getAll(options?)` | `workbench.storageLimitInfo` | 拡張の保存制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.storageLimitInfo.get(id)` | `workbench.storageLimitInfo` | IDで保存制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.storageLimitInfo.getFormat()` / `getCounts()` | `workbench.storageLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.storageLimitInfo.getSelf()` | `workbench.storageLimitInfo` | この拡張自身の保存状態・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseStorageInfo, canUseStorageLimitInfo, ruleCount, categoryCount, storageAvailable, cipherAvailable, configurationCount, secretCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。キー・値・保管場所・他の拡張の状態は返さない |
| `touwa.fileOperationLimitInfo.getAll(options?)` | `workbench.fileOperationLimitInfo` | 拡張のファイル操作制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.fileOperationLimitInfo.get(id)` | `workbench.fileOperationLimitInfo` | IDでファイル操作制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.fileOperationLimitInfo.getFormat()` / `getCounts()` | `workbench.fileOperationLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.fileOperationLimitInfo.getSelf()` | `workbench.fileOperationLimitInfo` | この拡張自身の読み書き可否・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseFileOperationInfo, canUseFileOperationLimitInfo, ruleCount, categoryCount, canRead, canWrite, readFileBytes, writeChars, writeBytes, listFiles, walkDepth, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。絶対パス・本文・他の拡張の状態は返さない |
| `touwa.searchLimitInfo.getAll(options?)` | `workbench.searchLimitInfo` | 拡張の検索制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.searchLimitInfo.get(id)` | `workbench.searchLimitInfo` | IDで検索制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.searchLimitInfo.getFormat()` / `getCounts()` | `workbench.searchLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.searchLimitInfo.getSelf()` | `workbench.searchLimitInfo` | この拡張自身の検索可否・上限・直近の検索回数・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseSearchInfo, canUseSearchLimitInfo, ruleCount, categoryCount, canSearch, canWorkbenchSearch, recentSearchCount, queryChars, resultsMax, searchesPerWindow, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。検索結果の本文・絶対パス・他の拡張の状態は返さない |
| `touwa.languageFeatureLimitInfo.getAll(options?)` | `workbench.languageFeatureLimitInfo` | 拡張の言語機能制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.languageFeatureLimitInfo.get(id)` | `workbench.languageFeatureLimitInfo` | IDで言語機能制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.languageFeatureLimitInfo.getFormat()` / `getCounts()` | `workbench.languageFeatureLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.languageFeatureLimitInfo.getSelf()` | `workbench.languageFeatureLimitInfo` | この拡張自身の言語機能の提供可否・件数・上限・直近の要求回数・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseLanguageFeatureInfo, canUseLanguageFeatureLimitInfo, ruleCount, categoryCount, canProvideLanguageFeatures, providerCount, completionProviderCount, hoverProviderCount, definitionProviderCount, recentRequestCount, providersPerExtension, completionItemsTotal, requestsPerWindow, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。文書本文・絶対パス・他の拡張の状態は返さない |
| `touwa.diagnosticLimitInfo.getAll(options?)` | `workbench.diagnosticLimitInfo` | 拡張の診断制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.diagnosticLimitInfo.get(id)` | `workbench.diagnosticLimitInfo` | IDで診断制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.diagnosticLimitInfo.getFormat()` / `getCounts()` | `workbench.diagnosticLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.diagnosticLimitInfo.getSelf()` | `workbench.diagnosticLimitInfo` | この拡張自身の診断の表示可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseDiagnosticInfo, canUseDiagnosticLimitInfo, ruleCount, categoryCount, canPublishDiagnostics, collectionCount, diagnosticCount, maxDiagnosticsInCollection, errorCount, warningCount, informationCount, hintCount, collectionsPerExtension, diagnosticsPerCollection, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。診断の本文・対象パス・他の拡張の状態は返さない |
| `touwa.taskExecutionLimitInfo.getAll(options?)` | `workbench.taskExecutionLimitInfo` | 拡張のタスク実行制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.taskExecutionLimitInfo.get(id)` | `workbench.taskExecutionLimitInfo` | IDでタスク実行制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.taskExecutionLimitInfo.getFormat()` / `getCounts()` | `workbench.taskExecutionLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.taskExecutionLimitInfo.getSelf()` | `workbench.taskExecutionLimitInfo` | この拡張自身のタスクの提供・実行可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTaskExecutionInfo, canUseTaskExecutionLimitInfo, ruleCount, categoryCount, canProvideTasks, canRunWorkbenchTasks, providerCount, providedTaskCount, runningProvidedTaskCount, runningWorkbenchTaskCount, lastResultCount, providersPerExtension, providedTasksTotal, runningWorkbenchTasksPerExtension, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。コマンド文字列・引数の値・出力・他の拡張の状態は返さない |
| `touwa.debugExecutionLimitInfo.getAll(options?)` | `workbench.debugExecutionLimitInfo` | 拡張のデバッグ実行制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.debugExecutionLimitInfo.get(id)` | `workbench.debugExecutionLimitInfo` | IDでデバッグ実行制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.debugExecutionLimitInfo.getFormat()` / `getCounts()` | `workbench.debugExecutionLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.debugExecutionLimitInfo.getSelf()` | `workbench.debugExecutionLimitInfo` | この拡張自身のデバッグの開始・提供・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseDebugExecutionInfo, canUseDebugExecutionLimitInfo, ruleCount, categoryCount, canStartDebugging, canProvideConfigurations, canReadSession, providerCount, providedConfigurationCount, debugging, providersPerExtension, providedConfigurationsTotal, breakpoints, dapRequestTimeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。コマンド文字列・引数の値・変数の値・出力・他の拡張の状態は返さない |
| `touwa.terminalLimitInfo.getAll(options?)` | `workbench.terminalLimitInfo` | 拡張のターミナル制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.terminalLimitInfo.get(id)` | `workbench.terminalLimitInfo` | IDでターミナル制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.terminalLimitInfo.getFormat()` / `getCounts()` | `workbench.terminalLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.terminalLimitInfo.getSelf()` | `workbench.terminalLimitInfo` | この拡張自身のターミナルの作成・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTerminalInfo, canUseTerminalLimitInfo, ruleCount, categoryCount, canCreateTerminal, canReadTerminals, terminalCount, ptyCount, pipeCount, terminalsPerExtension, sendTextChars, killGraceMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。出力・入力・他の拡張の状態は返さない |
| `touwa.outputLimitInfo.getAll(options?)` | `workbench.outputLimitInfo` | 拡張の出力制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.outputLimitInfo.get(id)` | `workbench.outputLimitInfo` | IDで出力制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.outputLimitInfo.getFormat()` / `getCounts()` | `workbench.outputLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.outputLimitInfo.getSelf()` | `workbench.outputLimitInfo` | この拡張自身の出力の書き込み・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseOutputInfo, canUseOutputLimitInfo, ruleCount, categoryCount, canWriteOutput, channelCount, visibleCount, retainedChars, channelsPerExtension, nameChars, appendChars, retainedCharsPerChannel, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。本文・チャンネル名・他の拡張の状態は返さない |
| `touwa.notificationLimitInfo.getAll(options?)` | `workbench.notificationLimitInfo` | 拡張の通知制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.notificationLimitInfo.get(id)` | `workbench.notificationLimitInfo` | IDで通知制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.notificationLimitInfo.getFormat()` / `getCounts()` | `workbench.notificationLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.notificationLimitInfo.getSelf()` | `workbench.notificationLimitInfo` | この拡張自身の通知の表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseNotificationInfo, canUseNotificationLimitInfo, ruleCount, categoryCount, canNotify, pendingCount, pendingActionCount, messageChars, actions, actionTitleChars, pendingPerExtension, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。本文・ボタン表示名・他の拡張の状態は返さない |
| `touwa.progressLimitInfo.getAll(options?)` | `workbench.progressLimitInfo` | 拡張の進捗制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.progressLimitInfo.get(id)` | `workbench.progressLimitInfo` | IDで進捗制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.progressLimitInfo.getFormat()` / `getCounts()` | `workbench.progressLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.progressLimitInfo.getSelf()` | `workbench.progressLimitInfo` | この拡張自身の進捗の表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseProgressInfo, canUseProgressLimitInfo, ruleCount, categoryCount, canReportProgress, activeCount, cancellableCount, cancelledCount, determinateCount, itemsPerExtension, titleChars, messageChars, percentMax, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。タイトル・メッセージ・他の拡張の状態は返さない |
| `touwa.quickPickLimitInfo.getAll(options?)` | `workbench.quickPickLimitInfo` | 拡張のクイックピック制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.quickPickLimitInfo.get(id)` | `workbench.quickPickLimitInfo` | IDでクイックピック制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.quickPickLimitInfo.getFormat()` / `getCounts()` | `workbench.quickPickLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.quickPickLimitInfo.getSelf()` | `workbench.quickPickLimitInfo` | この拡張自身のクイックピックの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseQuickPickInfo, canUseQuickPickLimitInfo, ruleCount, categoryCount, canShowQuickPick, pendingCount, pendingItemCount, canPickMany, items, labelChars, descriptionChars, detailChars, placeHolderChars, valueChars, pendingPerWindow, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。タイトル・項目・他の拡張の状態は返さない |
| `touwa.inputBoxLimitInfo.getAll(options?)` | `workbench.inputBoxLimitInfo` | 拡張の入力ボックス制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.inputBoxLimitInfo.get(id)` | `workbench.inputBoxLimitInfo` | IDで入力ボックス制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.inputBoxLimitInfo.getFormat()` / `getCounts()` | `workbench.inputBoxLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.inputBoxLimitInfo.getSelf()` | `workbench.inputBoxLimitInfo` | この拡張自身の入力ボックスの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseInputBoxInfo, canUseInputBoxLimitInfo, ruleCount, categoryCount, canShowInputBox, pendingCount, pendingPassword, promptChars, placeHolderChars, initialValueChars, resultChars, pendingPerWindow, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。案内文・初期値・入力結果・他の拡張の状態は返さない |
| `touwa.statusBarLimitInfo.getAll(options?)` | `workbench.statusBarLimitInfo` | 拡張のステータスバー制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.statusBarLimitInfo.get(id)` | `workbench.statusBarLimitInfo` | IDでステータスバー制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.statusBarLimitInfo.getFormat()` / `getCounts()` | `workbench.statusBarLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.statusBarLimitInfo.getSelf()` | `workbench.statusBarLimitInfo` | この拡張自身のステータスバーの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseStatusBarInfo, canUseStatusBarLimitInfo, ruleCount, categoryCount, canCreateStatusBarItem, itemCount, visibleCount, commandItemCount, itemsPerExtension, textChars, tooltipChars, commandChars, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。表示文字列・ツールチップ・コマンド名・他の拡張の状態は返さない |
| `touwa.treeViewLimitInfo.getAll(options?)` | `workbench.treeViewLimitInfo` | 拡張のツリービュー制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.treeViewLimitInfo.get(id)` | `workbench.treeViewLimitInfo` | IDでツリービュー制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.treeViewLimitInfo.getFormat()` / `getCounts()` | `workbench.treeViewLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.treeViewLimitInfo.getSelf()` | `workbench.treeViewLimitInfo` | この拡張自身のツリービューの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTreeViewInfo, canUseTreeViewLimitInfo, ruleCount, categoryCount, canCreateTreeView, viewCount, visibleCount, totalItemCount, commandItemCount, maxDepth, viewsPerExtension, titleChars, items, depth, labelChars, descriptionChars, tooltipChars, commandArgs, commandArgChars, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。タイトル・項目名・説明・ツールチップ・コマンド名・引数・他の拡張の状態は返さない |
| `touwa.webviewLimitInfo.getAll(options?)` | `workbench.webviewLimitInfo` | 拡張のWebview制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.webviewLimitInfo.get(id)` | `workbench.webviewLimitInfo` | IDでWebview制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.webviewLimitInfo.getFormat()` / `getCounts()` | `workbench.webviewLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.webviewLimitInfo.getSelf()` | `workbench.webviewLimitInfo` | この拡張自身のWebviewの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseWebviewInfo, canUseWebviewLimitInfo, ruleCount, categoryCount, canCreateWebviewPanel, panelCount, visibleCount, totalDocumentChars, panelsPerExtension, titleChars, htmlChars, messageChars, messageDepth, messageKeys, messageKeyChars, messagesPerWindow, messageWindowMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。タイトル・HTML本文・メッセージ本文・他の拡張の状態は返さない |
| `touwa.configurationSecretsLimitInfo.getAll(options?)` | `workbench.configurationSecretsLimitInfo` | 拡張の設定・シークレット制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.configurationSecretsLimitInfo.get(id)` | `workbench.configurationSecretsLimitInfo` | IDで設定・シークレット制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.configurationSecretsLimitInfo.getFormat()` / `getCounts()` | `workbench.configurationSecretsLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.configurationSecretsLimitInfo.getSelf()` | `workbench.configurationSecretsLimitInfo` | この拡張自身の設定・シークレットの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseConfigurationSecretsInfo, canUseConfigurationSecretsLimitInfo, ruleCount, categoryCount, canUseConfiguration, canUseSecrets, storageAvailable, cipherAvailable, configurationCount, secretCount, keyChars, configurationEntries, configurationValueChars, configurationDepth, configurationKeysPerLevel, secretEntries, secretValueChars, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。設定値・シークレット値・キー・他の拡張の状態は返さない |
| `touwa.tabWorkspaceLimitInfo.getAll(options?)` | `workbench.tabWorkspaceLimitInfo` | 拡張のワークスペース・ファイル制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.tabWorkspaceLimitInfo.get(id)` | `workbench.tabWorkspaceLimitInfo` | IDでワークスペース・ファイル制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.tabWorkspaceLimitInfo.getFormat()` / `getCounts()` | `workbench.tabWorkspaceLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.tabWorkspaceLimitInfo.getSelf()` | `workbench.tabWorkspaceLimitInfo` | この拡張自身のワークスペース・ファイルの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTabWorkspaceInfo, canUseTabWorkspaceLimitInfo, ruleCount, categoryCount, canUseTabs, canUseWorkspace, pendingRequestCount, tabOperationCount, tabsReturned, pathChars, languageIdChars, maxGroupIndex, maxPosition, workspaceNameChars, workspaceRootEntriesDefault, workspaceRootEntriesMax, workspaceExtensionsReturned, workspaceTopDirectoriesReturned, pendingRequestsPerExtension, requestsPerWindow, requestWindowMs, requestTimeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。ファイルパス・内容・ワークスペース名・他の拡張の状態は返さない |
| `touwa.searchReplaceLimitInfo.getAll(options?)` | `workbench.searchReplaceLimitInfo` | 拡張の検索・置換制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類（search / replace / scope / results / request / access）で絞り込み可。検索語・置換文字列・ファイルパス・他の拡張の状態は返さない |
| `touwa.searchReplaceLimitInfo.get(id)` | `workbench.searchReplaceLimitInfo` | IDで検索・置換制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.searchReplaceLimitInfo.getFormat()` / `getCounts()` | `workbench.searchReplaceLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.searchReplaceLimitInfo.getSelf()` | `workbench.searchReplaceLimitInfo` | この拡張自身の検索・置換の参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseSearchInfo, canUseSearchLimitInfo, canUseSearchReplaceLimitInfo, ruleCount, categoryCount, canSearch, canWorkbenchSearch, canUseEditor, recentSearchCount, pendingRequestCount, queryChars, globPatternChars, resultsDefault, resultsMax, lineChars, searchesPerWindow, searchWindowMs, filesScanned, matchesCollected, fileBytes, walkDepth, skippedDirCount, replacementTextChars, maxPosition, pathChars, pendingRequestsPerExtension, requestsPerWindow, requestWindowMs, requestTimeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。検索語・置換文字列・ファイルパス・他の拡張の状態は返さない |
| `touwa.commandLimitInfo.getAll(options?)` | `workbench.commandLimitInfo` | 拡張のコマンド制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.commandLimitInfo.get(id)` | `workbench.commandLimitInfo` | IDでコマンド制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.commandLimitInfo.getFormat()` / `getCounts()` | `workbench.commandLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.commandLimitInfo.getSelf()` | `workbench.commandLimitInfo` | この拡張自身のコマンドの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseCommandInfo, canUseCommandLimitInfo, ruleCount, categoryCount, canRegisterCommands, canExecuteWorkbenchCommands, unregisteredCommandCount, workbenchCommandCount, declaredCommands, statusBarCommandChars, workbenchCommands, workbenchCommandIdChars, invokeTimeoutMs, keybindingArgs, keybindingArgChars, treeCommandArgs, treeCommandArgChars, notificationActions, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。コマンド名・表示名・引数・他の拡張の状態は返さない |
| `touwa.keybindingSnippetLimitInfo.getAll(options?)` | `workbench.keybindingSnippetLimitInfo` | 拡張のキーバインド・スニペット制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.keybindingSnippetLimitInfo.get(id)` | `workbench.keybindingSnippetLimitInfo` | IDでキーバインド・スニペット制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.keybindingSnippetLimitInfo.getFormat()` / `getCounts()` | `workbench.keybindingSnippetLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.keybindingSnippetLimitInfo.getSelf()` | `workbench.keybindingSnippetLimitInfo` | この拡張自身のキーバインド・スニペットの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseKeybindingSnippetInfo, canUseKeybindingSnippetLimitInfo, ruleCount, categoryCount, canRegisterKeybindings, canRegisterSnippets, canRegisterCommands, declaredCommandCount, keybindingRegistrationCount, keybindingCount, keybindingRegistrationRemaining, keybindingRemaining, snippetRegistrationCount, snippetCount, snippetRegistrationRemaining, snippetRemaining, builtinKeybindingCount, builtinKeybindings, keybindingRegistrationsPerExtension, keybindingsPerRegistration, keybindingsPerExtension, keybindingKeyChars, keybindingKeyParts, keybindingWhenValues, keybindingArgs, keybindingArgChars, snippetRegistrationsPerExtension, snippetsPerRegistration, snippetsPerExtension, snippetLanguagesPerRegistration, snippetLabelChars, snippetPrefixChars, snippetBodyChars, snippetDescriptionChars, snippetDetailChars, registeredCommandCount, capabilityCount }` を返す。キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返さない |
| `touwa.themeIconLimitInfo.getAll(options?)` | `workbench.themeIconLimitInfo` | 拡張のテーマ・アイコン制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類で絞り込める |
| `touwa.themeIconLimitInfo.get(id)` | `workbench.themeIconLimitInfo` | IDでテーマ・アイコン制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.themeIconLimitInfo.getFormat()` / `getCounts()` | `workbench.themeIconLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.themeIconLimitInfo.getSelf()` | `workbench.themeIconLimitInfo` | この拡張自身のテーマ・アイコンの参照可否・件数・上限・宣言・登録の件数を返す。id・表示名・色・グリフ・対応付け・他の拡張の状態は返さない |
| `touwa.displayLimitInfo.getAll(options?)` | `workbench.displayLimitInfo` | 拡張の表示制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、分類（message / panel / bar / modal / indicator / access）で絞り込み可 |
| `touwa.displayLimitInfo.get(id)` | `workbench.displayLimitInfo` | IDで表示制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.displayLimitInfo.getFormat()` / `getCounts()` | `workbench.displayLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.displayLimitInfo.getSelf()` | `workbench.displayLimitInfo` | この拡張自身の表示の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseDisplayInfo, canUseDisplayLimitInfo, ruleCount, categoryCount, surfaceCount, canUseNotifications, canUseOutput, canUseStatusBar, canUseQuickPick, canUseInputBox, canUseProgress, canUseTreeView, canUseWebview, pendingNotificationCount, pendingNotificationRemaining, outputChannelCount, outputChannelRemaining, statusBarItemCount, statusBarItemRemaining, pendingQuickPickCount, pendingInputBoxCount, progressItemCount, progressItemRemaining, treeViewCount, treeViewRemaining, webviewPanelCount, webviewPanelRemaining, notificationMessageChars, notificationActions, notificationActionTitleChars, pendingNotificationsPerExtension, notificationTimeoutMs, outputChannelsPerExtension, outputNameChars, outputAppendChars, outputRetainedChars, statusBarItemsPerExtension, statusBarTextChars, statusBarTooltipChars, quickPickItems, quickPickLabelChars, quickPickDescriptionChars, quickPickDetailChars, quickPickPlaceHolderChars, quickPickValueChars, quickPickTimeoutMs, inputBoxPromptChars, inputBoxPlaceHolderChars, inputBoxInitialValueChars, inputBoxResultChars, inputBoxTimeoutMs, progressItemsPerExtension, progressTitleChars, progressMessageChars, treeViewsPerExtension, treeTitleChars, treeItems, treeDepth, treeLabelChars, treeDescriptionChars, treeTooltipChars, treeCommandArgs, treeCommandArgChars, webviewPanelsPerExtension, webviewTitleChars, webviewHtmlChars, webviewMessageChars, webviewMessageDepth, webviewMessageKeys, webviewMessagesPerWindow, webviewMessageWindowMs, registeredCommandCount, capabilityCount }` を返す。表示本文・候補・入力値・他の拡張の状態は返さない |
| `touwa.editorOperationLimitInfo.getAll(options?)` | `workbench.editorOperationLimitInfo` | 拡張のエディタ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（target / read / edit / selection / request / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで上限は変更できない |
| `touwa.editorOperationLimitInfo.get(id)` | `workbench.editorOperationLimitInfo` | IDでエディタ操作制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.editorOperationLimitInfo.getFormat()` / `getCounts()` | `workbench.editorOperationLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.editorOperationLimitInfo.getSelf()` | `workbench.editorOperationLimitInfo` | この拡張自身のエディタ操作の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseEditorOperationInfo, canUseEditorOperationLimitInfo, ruleCount, categoryCount, editorOperationInfoRuleCount, canUseEditor, canUseTabs, pendingRequestCount, pendingRequestRemaining, editorOperationCount, textChars, maxPosition, pathChars, languageIdChars, pendingRequestsPerExtension, requestsPerWindow, requestWindowMs, requestTimeoutMs, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。相対パス・本文・選択内容・他の拡張の状態は返さない |
| `touwa.workbenchOperationLimitInfo.getAll(options?)` | `workbench.workbenchOperationLimitInfo` | 拡張のワークベンチ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す（分類で絞り込み可、最大100件）。コマンド名・パス・本文・他の拡張の状態は返さず、参照のみで上限は変更できない |
| `touwa.workbenchOperationLimitInfo.get(id)` | `workbench.workbenchOperationLimitInfo` | IDでワークベンチ操作制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.workbenchOperationLimitInfo.getFormat()` / `getCounts()` | `workbench.workbenchOperationLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計を返す |
| `touwa.workbenchOperationLimitInfo.getSelf()` | `workbench.workbenchOperationLimitInfo` | この拡張自身のワークベンチ操作の参照可否・件数・上限を返す。コマンド名・パス・本文・他の拡張の状態は返さない |
| `touwa.languageLimitInfo.getAll(options?)` | `workbench.languageLimitInfo` | 拡張の言語制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（catalog / fileType / detect / support / request / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで上限は変更できない |
| `touwa.languageLimitInfo.get(id)` | `workbench.languageLimitInfo` | IDで言語制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.languageLimitInfo.getFormat()` / `getCounts()` | `workbench.languageLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.languageLimitInfo.getSelf()` | `workbench.languageLimitInfo` | この拡張自身の言語の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseLanguages, canUseLanguageLimitInfo, ruleCount, categoryCount, languageCount, fileTypeCount, syntaxHighlightingCount, languageServerCount, debuggableCount, languagesReturned, languageIdChars, pathChars, detections, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。パス・本文・他の拡張の状態は返さない |
| `touwa.settingLimitInfo.getAll(options?)` | `workbench.settingLimitInfo` | 拡張の設定制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（catalog / definition / constraint / scope / request / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで上限は変更できない |
| `touwa.settingLimitInfo.get(id)` | `workbench.settingLimitInfo` | IDで設定制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.settingLimitInfo.getFormat()` / `getCounts()` | `workbench.settingLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.settingLimitInfo.getSelf()` | `workbench.settingLimitInfo` | この拡張自身の設定の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseSettings, canUseSettingDefinitions, canUseSettingLimitInfo, ruleCount, categoryCount, definitionCount, typeCount, scopeCount, settingCategoryCount, editorDefinitionCount, workbenchDefinitionCount, bothScopeCount, userScopeCount, definitionsReturned, keyChars, definitionTextChars, valuesReturned, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。現在値・パス・本文・他の拡張の状態は返らない |
| `touwa.extensionLimitInfo.getAll(options?)` | `workbench.extensionLimitInfo` | 拡張の拡張制限まわりの規則16件の一覧 `{ rules, truncated, total }` を返す。各項目は `{ id, title, description, category, pattern, examples, limits, fields }` で、`options.category`（catalog / definition / constraint / scope / request / access）で絞り込み、`options.maxResults`（1〜100、既定100）で件数を制限できる。参照のみで上限は変更できない |
| `touwa.gitLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.gitLimitInfo` | Git制限まわりの規則16件・形式・分類別件数・この拡張自身のGit参照可否・件数・上限を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.workspaceLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.workspaceLimitInfo` | ワークスペース制限まわりの規則16件・形式・分類別件数・この拡張自身のワークスペース参照可否・件数・上限を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.editorTabLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.editorTabLimitInfo` | エディター・タブ制限まわりの規則16件・形式・分類別件数・この拡張自身のエディター・タブ操作可否・件数・上限を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.runConfigurationLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.runConfigurationLimitInfo` | 実行構成制限まわりの規則16件・形式・分類別件数・この拡張自身の実行構成参照可否・件数・上限を返す。パス・コマンド・引数の値・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.languageServerLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.languageServerLimitInfo` | 言語サーバー制限まわりの規則16件・形式・分類別件数・この拡張自身の言語サーバー参照可否・件数・上限を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.fileWatcherLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.fileWatcherLimitInfo` | ファイル監視制限まわりの規則16件・形式・分類別件数・この拡張自身のファイル監視参照可否・件数・上限を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.processExecutionLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.processExecutionLimitInfo` | プロセス実行制限まわりの規則16件・形式・分類別件数・この拡張自身のプロセス実行参照可否・件数・上限を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.eventSubscriptionLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.eventSubscriptionLimitInfo` | イベント購読制限まわりの規則16件・形式・分類別件数・この拡張自身のイベント購読参照可否・件数・上限を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返さず、参照のみ |
| `touwa.ipcRequestLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.ipcRequestLimitInfo` | IPCリクエスト制限まわりの規則16件・形式・分類別の件数集計・この拡張自身の参照可否・件数・上限（参照のみ） |
| `touwa.typecheckExecutionLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.typecheckExecutionLimitInfo` | 型チェック実行制限まわりの規則16件・形式・分類別の件数集計・この拡張自身の参照可否・件数・上限（参照のみ） |
| `touwa.gitOperationLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.gitOperationLimitInfo` | Git操作実行制限まわりの規則16件・形式・分類別の件数集計・この拡張自身の参照可否・件数・上限（参照のみ） |
| `touwa.debugAdapterDetectionLimitInfo.getAll(options?)` / `get(id)` / `getFormat()` / `getCounts()` / `getSelf()` | `workbench.debugAdapterDetectionLimitInfo` | デバッグアダプタ検出制限まわりの規則16件・形式・分類別の件数集計・この拡張自身の参照可否・件数・上限（参照のみ） |
| `touwa.extensionLimitInfo.get(id)` | `workbench.extensionLimitInfo` | IDで拡張制限まわりの規則1件を返す。未知のIDは `null`、形式が不正なIDは拒否する |
| `touwa.extensionLimitInfo.getFormat()` / `getCounts()` | `workbench.extensionLimitInfo` | 形式 `{ fields, categories, maxRulesReturned, maxRuleIdChars }` と、分類別の件数集計 `{ total, byCategory, totalLimits, totalExamples }` を返す |
| `touwa.extensionLimitInfo.getSelf()` | `workbench.extensionLimitInfo` | この拡張自身の拡張情報の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseExtensions, canUseExtensionLimitInfo, ruleCount, categoryCount, capabilityCatalogCount, scopeCount, enabledReturned, extensionIdChars, textChars, nameChars, versionChars, publisherChars, capabilitiesReturned, commandsReturned, commandTitleChars, activationEventsReturned, activationEventChars, requirementChars, compatibilityStatusChars, appVersionChars, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。パス・本文・設定値・秘密情報・他の拡張の状態は返らない |
| `touwa.workspace.readFile(relativePath)` | `workspace.read` | ワークスペース内のファイルを読む（境界検証つき） |
| `touwa.workspace.listFiles()` | `workspace.read` | ワークスペース内のファイル一覧 |
| `touwa.workspace.writeFile(relativePath, content)` | `workspace.write` | ワークスペース内のファイルへ書く（境界検証つき、200万文字まで） |
| `touwa.window.createTerminal({ name })` | `terminal.create` | ワークスペースを作業フォルダーとしてターミナルを作成（拡張ごとに最大4個）。シェルは本体と同じ候補から Main が選び、拡張はコマンド名を指定できない。戻り値の `sendText(text, addNewLine)` / `dispose()` は自分が作成したターミナルにだけ使え、出力は拡張パネルのログへ出る。無効化で自動的に閉じる |
| `touwa.debug.startDebugging(relativePath, breakpoints)` | `debug.start` | 本体のデバッグ開始と同じ経路（`debug.json` 定義 → 内蔵 CDP → 検出できた既知アダプター、境界検証つき）でセッションを開始。ブレークポイントは最大500件。セッションは同時に1つ |
| `touwa.debug.stopDebugging()` | `debug.start` | 自分が開始したデバッグセッションだけを停止。開始していない場合は `false` |
| `touwa.workspace.onDidSaveTextDocument(handler)` ほか `onDidChangeFiles` / `onDidCreateFiles` / `onDidDeleteFiles` / `onDidRenameFiles` / `onDidChangeWorkspace` | `workspace.events` | 保存・外部変更・作成・削除・名前変更・ワークスペース切替を購読。ペイロードは相対パス（名前変更は `newRelativePath` も）や `hasWorkspace` など最小限の情報のみで、本文・絶対パスは含まない。戻り値の `dispose()` で解除 |
| `touwa.window.createStatusBarItem({ text, tooltip, command })` | `statusbar`（`command` 指定時は `commands` も） | ステータスバーへ項目を表示（拡張ごとに最大4個、テキスト128文字・ツールチップ256文字まで、制御文字は除去）。戻り値の `text` / `tooltip` / `command` 代入、`show()` / `hide()` / `dispose()` は自分が作成した項目にだけ使え、無効化で自動的に消える。クリックで実行できるのはマニフェスト宣言済みコマンドだけで、実行直前にも Main 側で再検証する |
| `touwa.window.showQuickPick(items, { placeHolder, canPickMany })` | `quickpick` | クイックピック（選択UI）を表示。候補は文字列または `{ label, description, detail, value }` で最大200件（表示文字列は制御文字を除去して上限で切る）。単一選択は選んだ候補（`index` / `label` / `description` / `detail` / `value`）、複数選択（`canPickMany: true`）はその配列、キャンセルは `null` を返す。`value` は文字列・数値・真偽値・null のみで Main 側だけに保持され、所有ウィンドウへは表示文字列だけが渡る。同じウィンドウでは同時に1件だけで、無効化・ホスト終了・120秒経過でキャンセルになる |
| `touwa.window.showInputBox({ prompt, placeHolder, value, password })` | `inputbox` | 入力ボックスを表示。確定で入力文字列（4096文字まで）、キャンセルは `null` を返す。`password: true` で表示を伏せる。入力値は要求した拡張だけへ返し、ログや他拡張へ渡さない。クイックピックと合わせて同じウィンドウでは同時に1件だけで、無効化・ホスト終了・120秒経過でキャンセルになる |
| `touwa.window.withProgress({ title, cancellable }, task)` | `progress` | 進捗表示を表示しながら `task(progress, token)` を実行し、その戻り値を返す（拡張ごとに最大4件）。`progress.report({ message, increment })` で文言と割合（increment の累計、100で頭打ち）を更新し、increment 未指定の間は不定表示。`cancellable: true` のとき利用者のキャンセルが `token.isCancellationRequested` と `token.onCancellationRequested(listener)` へ届く。無効化・ホスト終了で表示は消える |
| `touwa.extension.id` / `touwa.apiVersion` | なし | 自分のIDと拡張API版 |

起動は10秒、コマンド実行は30秒でタイムアウトします。ホストが異常終了してもエディタ本体には影響せず、エラーは拡張パネルに表示されます。
