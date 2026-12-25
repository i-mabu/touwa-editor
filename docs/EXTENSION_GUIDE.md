# EXTENSION_GUIDE

拡張機能を作る人向けの案内です。

> **注意**: 拡張コードは既定では実行されません。利用者が拡張パネルで明示的に有効化した拡張だけが Extension Host で実行されます。

## 最小の拡張

フォルダーを作って `package.json` を置くだけで、拡張パネルに表示されます。

```
extensions/
  hello-ext/
    package.json
    main.js
```

```json
{
  "name": "hello-ext",
  "version": "0.1.0",
  "displayName": "Hello Extension",
  "description": "検出テスト用の最小拡張",
  "apiVersion": "^1.0.0",
  "main": "main.js",
  "capabilities": ["commands", "notifications"],
  "contributes": {
    "commands": [{ "command": "helloExt.say", "title": "Hello を表示" }]
  }
}
```

置き場所は [EXTENSIONS.md](EXTENSIONS.md) を参照してください。フィールドの規則も同ドキュメントにあります。

## バージョン宣言

- 現在の拡張APIは `1.74.0` です。新しい拡張では `apiVersion` に要求範囲（通常は `"^1.0.0"`）を明示してください
- 本体版にも下限・上限がある場合だけ、`engines.touwa` へ本体版の範囲を書いてください。拡張APIの互換性は `apiVersion` で表します
- `apiVersion` 未指定のマニフェストは「従来形式」として互換扱いになり、有効化もできますが、明示宣言を推奨します
- 範囲記法と互換状態の詳細は [EXTENSIONS.md](EXTENSIONS.md) を参照してください

## Extension Host の実行モデル

- 拡張コードは拡張ごとの専用ホストプロセス（子プロセス＋ `node:vm` 隔離、コード生成無効）で実行され、エディタ本体（Main / Renderer）とは分離されます
- 拡張が使える API は `capabilities` で宣言した権限の範囲に限定され、宣言外の操作はホスト側と Main 側の両方で拒否されます
- ワークスペース境界は本体と同じ検証が Main 側で適用されます
- 拡張 API は本体版と独立にバージョニングされ、起動前に `apiVersion` と `engines.touwa` の両方で互換が判定されます。互換でない拡張・未知の権限を宣言する拡張は起動しません
- 入口は `main` で宣言した拡張フォルダー内の `.js` / `.cjs` 単一ファイルで、`exports.activate(context)` を公開してください。`require` は `'touwa'` だけが使えます
- `terminal.create` 権限では `touwa.window.createTerminal({ name })` でターミナルを作成でき、`sendText` / `dispose` は自分が作成したものにだけ使えます。シェルは本体が選び、コマンド名は指定できません
- `debug.start` 権限では `touwa.debug.startDebugging(relativePath, breakpoints)` で本体と同じ経路のデバッグを開始でき、`stopDebugging()` は自分が開始したセッションだけを止めます
- `workspace.events` 権限（拡張API 1.1.0）では `touwa.workspace.onDidSaveTextDocument(handler)` などで保存・外部変更・作成・削除・名前変更・ワークスペース切替を購読できます。ペイロードは相対パスなど最小限の情報のみです
- `statusbar` 権限（拡張API 1.1.0）では `touwa.window.createStatusBarItem({ text, tooltip, command })` でステータスバーへ項目を表示でき、`text` / `command` 代入や `show()` / `hide()` / `dispose()` で更新します。クリックで実行できるのはマニフェスト宣言済みコマンドだけです（`commands` 権限も必要）
- `quickpick` 権限（拡張API 1.2.0）では `touwa.window.showQuickPick(items, { placeHolder, canPickMany })` で選択UIを表示できます。候補の `value` は Main 側だけに保持され、キャンセル時は `null` が返ります
- `inputbox` 権限（拡張API 1.3.0）では `touwa.window.showInputBox({ prompt, placeHolder, value, password })` で入力を受け取れます。入力値は自分の拡張だけへ返り、`password: true` で表示を伏せられます。キャンセル時は `null` が返ります
- `progress` 権限（拡張API 1.3.0）では `touwa.window.withProgress({ title, cancellable }, async (progress, token) => { ... })` で進捗を表示できます。`progress.report({ message, increment })` で更新し、キャンセルは `token.isCancellationRequested` で確認できます
- `output` 権限（拡張API 1.4.0）では `touwa.window.createOutputChannel(name)` で出力チャンネルを作成し、`appendLine(text)` / `show()` / `clear()` などで使えます。出力は拡張ごとに分離され、保持上限を超えると古い行から落ちます
- `treeview` 権限（拡張API 1.5.0）では `touwa.window.createTreeView({ title, items })` でツリービューを表示できます。項目は `children` で入れ子にでき（合計500件・深さ8段まで）、`update(items)` で差し替えます。項目の `command` にはマニフェスト宣言済みコマンドだけを指定でき（`commands` 権限も必要）、`commandArgs` はクリック時にそのコマンドへ渡ります
- `webview` 権限（拡張API 1.6.0）では `touwa.window.createWebviewPanel({ title, html })` で Webview パネルを表示できます。`html` は本文断片で、外部リソース読み込みと Node アクセスは禁止されます（CSP とサンドボックス iframe）。パネル内では `touwaWebview.postMessage(message)` / `touwaWebview.onMessage(handler)`、拡張側では `panel.postMessage(message)` / `panel.onDidReceiveMessage(handler)` で、単純な JSON 値だけを交換できます
- `configuration` 権限（拡張API 1.7.0）では `touwa.workspace.getConfiguration(section)` の `get(key, defaultValue)` / `update(key, value)` などで、自分の拡張だけの設定を読み書きできます。値は単純な JSON 値で、他拡張や画面・ログへは出ません
- `secrets` 権限（拡張API 1.7.0）では `touwa.secrets.store(key, value)` / `get(key)` / `delete(key)`（`context.secrets` でも同じ）で秘密情報を保管できます。OS の安全な保管で暗号化できる環境でのみ保存され、平文では残りません
- `workspace.watch` 権限（拡張API 1.9.0）では `touwa.workspace.createFileSystemWatcher("src/**/*.ts")` の `onDidCreate` / `onDidChange` / `onDidDelete` で、ワークスペース内のファイル変化（相対パスのみ）を受け取れます。glob は `*` / `**` / `?` のみで、監視は拡張ごとに最大4個です
- `workspace.search` 権限（拡張API 1.9.0）では `touwa.workspace.findFiles(pattern)` でファイル一覧、`touwa.workspace.searchText(query, options)` で本文検索（結果は最大500件）ができます
- `diagnostics` 権限（拡張API 1.8.0）では `touwa.languages.createDiagnosticCollection(name)` の `set(relativePath, diagnostics)` で、ワークスペース内のファイルへ診断情報（Problems）を表示できます。診断は `{ line, column, severity, message, source, code }` の形で、`severity` は `error` / `warning` / `information` / `hint` です。コレクションごとに最大500件で、ワークスペース外のパスは拒否されます
- `languages` 権限（拡張API 1.10.0）では `touwa.languages.registerCompletionItemProvider("typescript", { provideCompletionItems(document, position) { ... } }, { triggerCharacters: ["."] })` のように、補完・ホバー（`registerHoverProvider`）・定義へ移動（`registerDefinitionProvider`）を提供できます。対象は言語IDの文字列・`{ language }`・その配列（`"*"` は全言語）で、引数の `document` は `{ relativePath, languageId, lineText, word }`、`position` は `{ line, column }` です（本文全体は渡りません）。登録は Promise で返り、解決値の `dispose()` で解除します。定義位置はワークスペース内の相対パスだけを指定してください
- `tasks` 権限（拡張API 1.11.0）では `touwa.tasks.registerTaskProvider("node", { provideTasks: () => [{ label: "Build", program: "scripts/build.js" }] })` のように、タスクパネルへタスクを提供できます。種類は `workspace`（tasks.json の `taskLabel` 参照）/ `npm`（`script`）/ `node` / `python`（ワークスペース内の `program` と任意の `args`）だけで、コマンド文字列は指定できません。登録は Promise で返り、解決値の `dispose()` で解除します
- `debug.configurations` 権限（拡張API 1.11.0）では `touwa.debug.registerDebugConfigurationProvider("node", { provideDebugConfigurations: () => [{ name: "Debug main", program: "src/main.js" }] })` のように、デバッグパネルへ構成を提供できます。種類は `node` / `python` / `go` / `adapter`（debug.json のアダプター id を `adapter` に指定）で、プログラムはワークスペース内の相対パスだけを指定してください
- `snippets` 権限（拡張API 1.12.0）では `touwa.languages.registerSnippets("typescript", [{ prefix: "clg", body: "console.log($1);$0", description: "Console log" }])` のように、対象言語の補完候補へスニペットを提供できます。`body` は文字列か文字列配列で、`$1`・`$0` などのタブストップが使えます。登録は Promise で返り、解決値の `dispose()` で解除します
- `keybindings` 権限（拡張API 1.12.0、`commands` 権限も必要）では `touwa.commands.registerKeybindings([{ key: "ctrl+shift+k", command: "myExt.run", args: ["from-key"] }])` のように、マニフェスト宣言済みコマンドへキーを結び付けられます。`when` は `editorFocus`（既定）か `always` で、本体が使うキーと修飾なしの通常キーは登録できません
- `themes` 権限（拡張API 1.13.0）では `touwa.window.registerColorThemes([{ id: "midnight", label: "Midnight", colorScheme: "dark", colors: { background: "#101820", text: "#e8f0f8", accent: "#44cccc", editorBackground: "#0d141c", editorForeground: "#e8f0f8" }, tokenColors: [{ token: "keyword", foreground: "#c792ea", fontStyle: "italic" }] }])` のようにカラーテーマを提供できます。色は16進表記だけで、CSSや外部リソースは使えません。登録は Promise で返り、解決値の `dispose()` で解除します
- `icons` 権限（拡張API 1.13.0）では `touwa.window.registerFileIconThemes([{ id: "flat", label: "Flat", icons: [{ id: "typescript", glyph: "TS", color: "#3178c6", extensions: ["ts", "tsx"] }, { id: "file", glyph: "·", defaultFile: true }] }])` のようにファイルアイコンテーマを提供できます。アイコンは画像ではなく短い文字列グリフで、ファイル名・拡張子・言語ID・フォルダー名に関連付けられます
- `editor` 権限（拡張API 1.14.0）では `const editor = await touwa.window.getActiveTextEditor()` で現在開いているエディタと選択範囲を取得し、`await touwa.window.editActiveTextEditor({ text: editor.selection.text.toUpperCase() })` のように選択範囲を置換できます。`setEditorSelection(range)` で選択範囲の設定、`revealEditorLine(line)` で指定行の表示もできます。対象は現在のエディタだけで、編集はタブの内容への反映までです（ファイルへの保存は利用者の保存操作に委ねられます）
- `tabs` 権限（拡張API 1.15.0）では `const { tabs } = await touwa.window.getOpenTabs()` で開いているタブの一覧（相対パス・言語ID・未保存／アクティブ状態・グループとタブの位置、最大200件）を取得し、`await touwa.window.activateTab("src/main.ts")` でタブを切り替え、`await touwa.window.openWorkspaceFile("README.md", { line: 1 })` でワークスペース内のファイルを開けます（既に開いていればそのタブへ切り替えます）。どちらも `{ applied, tab }` を返し、対象が無ければ `applied: false` です。開くファイルはワークスペース内の実在ファイルだけです
- `workbench.commands` 権限（拡張API 1.16.0）では `const commands = await touwa.commands.getCommands()` で実行できる本体コマンドの一覧（表示切り替えなど安全なものだけ）を取得し、`await touwa.commands.executeCommand("show-search")` で実行できます。保存・タブを閉じる・テーマ変更などは実行できず、引数も渡せません。結果は `{ applied, command }` です
- `workbench.settings` 権限（拡張API 1.16.0）では `const settings = await touwa.settings.getAll()` で本体設定の実効値を参照し、`await touwa.settings.get("editor.fontSize")` で1件だけ取得できます（`{ key, value }`）。参照のみで、変更はできません。自分の拡張の設定は従来どおり `configuration` 権限の `touwa.workspace.getConfiguration()` を使ってください
- `workbench.terminals` 権限（拡張API 1.17.0）では `const { terminals } = await touwa.window.getTerminals()` で所有ウィンドウのターミナル状態（名前・シェル・モード・由来・自分の拡張が作成したか、最大50件）を取得できます。出力や入力は取得できません
- `workbench.tasks` 権限（拡張API 1.17.0）では `const { tasks } = await touwa.tasks.getTasks()` でワークスペースタスクのラベル・実行状態・直近結果を取得し、`await touwa.tasks.runTask("build")` でラベル指定の実行を開始し、`await touwa.tasks.stopTask("build")` で自分が開始したタスクだけを止められます。コマンド文字列は指定できず、タスク定義の中身も取得できません
- `workbench.debug` 権限（拡張API 1.18.0）では `const session = await touwa.debug.getSession()` で所有ウィンドウのデバッグセッション状態（後端・状態・対象ファイル・自分が開始したか、一時停止中のフレーム最大50件）を取得できます。変数の値や出力は取得できません
- `workbench.git` 権限（拡張API 1.18.0）では `const status = await touwa.git.getStatus()` でブランチと変更一覧（最大200件）を、`const { commits } = await touwa.git.getLog(20)` で履歴（最大50件）を取得できます。参照のみで、ステージ・コミット・プッシュなどはできません
- `workbench.search` 権限（拡張API 1.19.0）では `const { matches } = await touwa.search.search("needle", { wholeWord: true, excludePattern: "**/*.log" })` でワークスペース検索を実行し、`await touwa.search.findFiles("src/**/*.ts")` でファイル名検索ができます。置換はできません
- `workbench.problems` 権限（拡張API 1.19.0）では `const { problems } = await touwa.problems.getAll({ severity: "error" })` で所有ウィンドウの問題一覧を、`await touwa.problems.getCounts()` で重要度別・発生元別の件数を取得できます。参照のみで、変更はできません
- `workbench.workspace` 権限（拡張API 1.20.0）では `const info = await touwa.workspace.getInfo()` でワークスペースの概要（フォルダー名、ルート項目、ファイル数、最大の深さ、拡張子別・最上位フォルダー別の件数）を、`await touwa.workspace.getEntry("src/main.ts")` で項目1件の情報（種類・大きさ・更新時刻）を取得できます。絶対パスと本文は返らず、参照のみです
- `workbench.extensions` 権限（拡張API 1.21.0）では `const self = await touwa.extensions.getSelf()` で拡張自身の公開情報（ID・表示名・版・宣言した権限とコマンド・実行状態）を、`await touwa.extensions.getAppInfo()` で本体の版・拡張API版・権限カタログを、`await touwa.extensions.getEnabled()` で所有ウィンドウで有効な拡張の一覧（最大100件）を取得できます。`await touwa.extensions.get("publisher.name", { scope: "user" })` で1件だけ取得もできます。他拡張の設定値・秘密情報・フォルダーは返らず、参照のみです
- `workbench.languages` 権限（拡張API 1.22.0）では `const { languages } = await touwa.languages.getAll()` で対応言語の一覧を、`await touwa.languages.get("ts")` で言語ID・別名から1件を、`await touwa.languages.getFileTypes()` でファイル種別の一覧を取得できます。`await touwa.languages.detect("src/App.tsx")` はファイル名だけから言語・ファイル種別・言語サーバー用ID・デバッグ可否を判定し、`detectMany` では最大100件までまとめて判定できます。本文や実ファイルは読まず、参照のみです
- `workbench.taskDefinitions` 権限（拡張API 1.23.0）では `await touwa.tasks.getDefinitionTypes()` でタスク定義の対応形式と tasks.json の項目説明を、`await touwa.tasks.getDefinitions()` でワークスペースと取得済みの拡張提供分のタスク定義一覧（ラベル・形式・由来・引数の件数・実行状態、最大100件）を、`await touwa.tasks.getDefinitionCounts()` で件数集計を取得できます。コマンド文字列・引数の値・作業フォルダー・対象ファイルは返らず、実行もできません
- `workbench.debugConfigurations` 権限（拡張API 1.23.0）では `await touwa.debug.getConfigurationTypes()` でデバッグ構成の対応形式と debug.json の項目説明を、`await touwa.debug.getAdapters()` で内蔵カタログ（検出有無つき）とワークスペース定義のアダプター一覧を、`await touwa.debug.getConfigurations()` で取得済みの拡張提供分のデバッグ構成一覧を取得できます。コマンド文字列・引数の値・起動引数の値・対象ファイルは返らず、開始もできません
- `workbench.keybindings` 権限（拡張API 1.24.0）では `await touwa.keybindings.getAll()` で組み込みと登録済みのキー割り当て一覧（最大100件）を、`await touwa.keybindings.get("ctrl+p")` で1件を、`await touwa.keybindings.getFormat()` で登録形式と組み込み一覧を、`await touwa.keybindings.getCounts()` で件数集計を取得できます。拡張分の `args` の値は返らず、実行もできません
- `workbench.snippets` 権限（拡張API 1.24.0）では `await touwa.snippets.getAll()` で登録済みスニペットの一覧（対象言語で絞り込み可、最大100件）を、`await touwa.snippets.getFormat()` で登録形式と上限を、`await touwa.snippets.getCounts()` で対象言語別の件数集計を取得できます。本文は返らず、文字数とタブストップの有無だけが分かります
- `workbench.colorThemes` 権限（拡張API 1.25.0）では `await touwa.themes.getColorThemes()` で組み込みと登録済みのカラーテーマ一覧（最大100件）を、`await touwa.themes.getColorTheme("touwa-dark")` で1件の詳細を、`await touwa.themes.getColorThemeFormat()` で登録形式と許可色キーを、`await touwa.themes.getCurrentColorTheme()` で現在選択中のテーマを取得できます。選択変更はできません
- `workbench.iconThemes` 権限（拡張API 1.25.0）では `await touwa.icons.getIconThemes()` で組み込みと登録済みのファイルアイコンテーマ一覧（最大100件）を、`await touwa.icons.getIconTheme("touwa-default")` で1件の詳細を、`await touwa.icons.getIconThemeFormat()` で登録形式と上限を、`await touwa.icons.getCurrentIconTheme()` で現在選択中のテーマを取得できます。選択変更はできません
- `workbench.settingDefinitions` 権限（拡張API 1.26.0）では `await touwa.settings.getDefinitions()` で設定項目の定義一覧（型・既定値・説明・制約、最大100件）を、`await touwa.settings.getDefinition("editor.fontSize")` で1件の定義を、`await touwa.settings.getDefinitionFormat()` で定義形式を取得できます。現在値は含まれず、変更もできません（現在値の参照は `workbench.settings` 権限）
- `workbench.displayInfo` 権限（拡張API 1.27.0）では `await touwa.display.getSurfaces()` で通知・出力チャンネルなど表示系8件の上限と形式の一覧（分類で絞り込み可、最大100件）を、`await touwa.display.getSurface("output")` で1件を、`await touwa.display.getFormat()` で形式を取得できます。各項目にはこの拡張の現在の使用件数も含まれます。参照のみで、表示・変更はできません（表示そのものは `notifications` / `output` などの権限）
- `workbench.editorInfo` 権限（拡張API 1.28.0）では `await touwa.editorInfo.getOperations()` でエディター・タブ操作7件の上限と形式の一覧（分類で絞り込み可、最大100件）を、`await touwa.editorInfo.getOperation("getOpenTabs")` で1件を、`await touwa.editorInfo.getFormat()` で形式を取得できます。各項目にはこの拡張の現在の応答待ち件数も含まれます。参照のみで、操作はできません（操作そのものは `editor` / `tabs` 権限）
- `workbench.operationInfo` 権限（拡張API 1.29.0）では `await touwa.workbenchInfo.getOperations()` でワークベンチ操作17件の上限と形式の一覧（分類で絞り込み可、最大100件）を、`await touwa.workbenchInfo.getOperation("runTask")` で1件を、`await touwa.workbenchInfo.getFormat()` で形式を取得できます。各項目にはこの拡張の現在の関連件数も含まれます。参照のみで、操作はできません（操作そのものは `workbench.commands` / `workbench.tasks` などの権限）
- `workbench.permissionInfo` 権限（拡張API 1.30.0）では `await touwa.permissionInfo.getAll()` で権限カタログ59件の一覧（分類・導入版・宣言有無で絞り込み可、最大100件）を、`await touwa.permissionInfo.get("commands")` で1件を、`await touwa.permissionInfo.getFormat()` で形式を取得できます。各項目にはこの拡張が宣言しているかも含まれます。参照のみで、権限の付与・剥奪はできません
- `workbench.manifestInfo` 権限（拡張API 1.31.0）では `await touwa.manifestInfo.getAll()` でマニフェスト宣言11項目の一覧（分類・必須・宣言有無で絞り込み可、最大100件）を、`await touwa.manifestInfo.get("capabilities")` で1件を、`await touwa.manifestInfo.getFormat()` で形式を取得できます。各項目には上限・形式とこの拡張の宣言状況も含まれます。参照のみで、宣言は変更できません
- `workbench.compatibilityInfo` 権限（拡張API 1.32.0）では `await touwa.compatibilityInfo.getAll()` で互換判定の規則13件の一覧（分類で絞り込み可、最大100件）を、`await touwa.compatibilityInfo.get("range.caret")` で1件を、`await touwa.compatibilityInfo.getFormat()` で形式を、`await touwa.compatibilityInfo.getSelf()` でこの拡張自身の判定結果（本体版・拡張API版・要件・状態・理由）を取得できます。参照のみで、判定結果や宣言は変更できません
- `workbench.activationInfo` 権限（拡張API 1.33.0）では `await touwa.activationInfo.getAll()` で有効化まわりの規則15件の一覧（分類で絞り込み可、最大100件）を、`await touwa.activationInfo.get("lifecycle.activate")` で1件を、`await touwa.activationInfo.getFormat()` で形式を、`await touwa.activationInfo.getSelf()` でこの拡張自身の有効化状態（ready・activationEvents・登録／宣言コマンド件数・起動を止める理由）を取得できます。参照のみで、有効化・無効化はできません。`activationEvents` の宣言自体では起動せず、明示的有効化が前提です
- `workbench.isolationInfo` 権限（拡張API 1.34.0）では `await touwa.isolationInfo.getAll()` で拡張ホストの隔離まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.isolationInfo.get("globals.timers")` で1件を、`await touwa.isolationInfo.getFormat()` で形式を、`await touwa.isolationInfo.getSelf()` でこの拡張自身の隔離状態（隔離の形・コード生成の可否・require の範囲・process へのアクセス可否）を取得できます。参照のみで、隔離の形は変更できません
- `workbench.startupInfo` 権限（拡張API 1.35.0）では `await touwa.startupInfo.getAll()` で拡張ホストの起動制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.startupInfo.get("launch.activationTimeout")` で1件を、`await touwa.startupInfo.getFormat()` で形式を、`await touwa.startupInfo.getSelf()` でこの拡張自身の起動状態（起動を止める理由・activate の待ち時間と入口の上限・ログ件数）を取得できます。参照のみで、起動条件や上限は変更できません
- `workbench.responseInfo` 権限（拡張API 1.36.0）では `await touwa.responseInfo.getAll()` で拡張ホストの応答制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.responseInfo.get("timeout.invoke")` で1件を、`await touwa.responseInfo.getFormat()` で形式を、`await touwa.responseInfo.getSelf()` でこの拡張自身の応答待ち状態（実行の待ち時間・応答待ち件数）を取得できます。参照のみで、応答条件や上限は変更できません
- `workbench.storageInfo` 権限（拡張API 1.37.0）では `await touwa.storageInfo.getAll()` で拡張の保存制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.storageInfo.get("configuration.entries")` で1件を、`await touwa.storageInfo.getFormat()` で形式を、`await touwa.storageInfo.getSelf()` でこの拡張自身の保存状態（保管と暗号化の利用可否・設定と秘密情報の件数）を取得できます。参照のみで、保存条件や上限は変更できません
- `workbench.fileOperationInfo` 権限（拡張API 1.38.0）では `await touwa.fileOperationInfo.getAll()` で拡張のファイル操作制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.fileOperationInfo.get("write.size")` で1件を、`await touwa.fileOperationInfo.getFormat()` で形式を、`await touwa.fileOperationInfo.getSelf()` でこの拡張自身のファイル操作可否（ワークスペースの有無・読み書き権限の宣言有無）を取得できます。参照のみで、制限は変更できません
- `workbench.searchInfo` 権限（拡張API 1.39.0）では `await touwa.searchInfo.getAll()` で拡張の検索制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.searchInfo.get("results.maxResults")` で1件を、`await touwa.searchInfo.getFormat()` で形式を、`await touwa.searchInfo.getSelf()` でこの拡張自身の検索可否（ワークスペースの有無・検索権限の宣言有無・直近の本文検索回数）を取得できます。参照のみで、制限は変更できません
- `workbench.languageFeatureInfo` 権限（拡張API 1.40.0）では `await touwa.languageFeatureInfo.getAll()` で拡張の言語機能制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.languageFeatureInfo.get("completion.items")` で1件を、`await touwa.languageFeatureInfo.getFormat()` で形式を、`await touwa.languageFeatureInfo.getSelf()` でこの拡張自身の提供状況（ワークスペースの有無・種類別プロバイダー件数・直近の要求回数など）を参照できます。参照のみで制限は変更できず、ワークスペースの場所・文書本文・他の拡張の状態は返りません。
- `workbench.diagnosticInfo` 権限（拡張API 1.41.0）では `await touwa.diagnosticInfo.getAll()` で拡張の診断制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.diagnosticInfo.get("item.count")` で1件を、`await touwa.diagnosticInfo.getFormat()` で形式を、`await touwa.diagnosticInfo.getSelf()` でこの拡張自身の診断状況（ワークスペースの有無・コレクションと診断と重要度別の件数など）を参照できます。参照のみで制限は変更できず、コレクション名・診断の本文・対象パス・他の拡張の状態は返りません。
- `workbench.taskExecutionInfo` 権限（拡張API 1.42.0）では `await touwa.taskExecutionInfo.getAll()` で拡張のタスク実行制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.taskExecutionInfo.get("definition.args")` で1件を、`await touwa.taskExecutionInfo.getFormat()` で形式を、`await touwa.taskExecutionInfo.getSelf()` でこの拡張自身のタスク実行状況（ワークスペースの有無・プロバイダーと提供タスクと実行中タスクと直近結果の件数など）を参照できます。参照のみで制限は変更できず、コマンド文字列・引数の値・出力・他の拡張の状態は返りません。
- `workbench.terminalInfo` 権限（拡張API 1.44.0）では `await touwa.terminalInfo.getAll()` で拡張のターミナル制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.terminalInfo.get("input.writeCaps")` で1件を、`await touwa.terminalInfo.getFormat()` で形式を、`await touwa.terminalInfo.getSelf()` でこの拡張自身のターミナル状況（ワークスペースの有無・方式別ターミナル件数など）を参照できます。参照のみで制限は変更できず、出力・入力・他の拡張の状態は返りません。
- `workbench.debugExecutionInfo` 権限（拡張API 1.43.0）では `await touwa.debugExecutionInfo.getAll()` で拡張のデバッグ実行制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.debugExecutionInfo.get("adapter.launch")` で1件を、`await touwa.debugExecutionInfo.getFormat()` で形式を、`await touwa.debugExecutionInfo.getSelf()` でこの拡張自身のデバッグ実行状況（ワークスペースの有無・プロバイダーと提供構成の件数・自分が開始したセッションの有無など）を参照できます。参照のみで制限は変更できず、コマンド文字列・引数の値・変数の値・出力・他の拡張の状態は返りません。
- `workbench.outputInfo` 権限（拡張API 1.45.0）では `await touwa.outputInfo.getAll()` で拡張の出力制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.outputInfo.get("retention.retained")` で1件を、`await touwa.outputInfo.getFormat()` で形式を、`await touwa.outputInfo.getSelf()` でこの拡張自身の出力状況（ワークスペースの有無・チャンネルと表示中と保持文字数の件数など）を参照できます。参照のみで制限は変更できず、本文・チャンネル名・他の拡張の状態は返りません。
- `workbench.notificationInfo` 権限（拡張API 1.46.0）では `await touwa.notificationInfo.getAll()` で拡張の通知制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.notificationInfo.get("pending.timeout")` で1件を、`await touwa.notificationInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.notificationInfo.getSelf()` でこの拡張自身の通知状況（待機件数・ボタン合計など）を参照できます。本文・ボタン表示名・他の拡張の状態は返らず、制限も変更できません
- `workbench.progressInfo` 権限（拡張API 1.47.0）では `await touwa.progressInfo.getAll()` で拡張の進捗制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.progressInfo.get("creation.count")` で1件を、`await touwa.progressInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.progressInfo.getSelf()` でこの拡張自身の進捗状況（件数・キャンセル可能件数など）を参照できます。タイトル・メッセージ・他の拡張の状態は返らず、制限も変更できません
- `workbench.quickPickInfo` 権限（拡張API 1.48.0）では `await touwa.quickPickInfo.getAll()` で拡張のクイックピック制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.quickPickInfo.get("items.count")` で1件を、`await touwa.quickPickInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.quickPickInfo.getSelf()` でこの拡張自身のクイックピック状況（待機件数・候補件数・複数選択可否など）を参照できます。候補の表示文字列・value・他の拡張の状態は返らず、制限も変更できません
- `workbench.inputBoxInfo` 権限（拡張API 1.49.0）では `await touwa.inputBoxInfo.getAll()` で拡張の入力ボックス制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.inputBoxInfo.get("result.chars")` で1件を、`await touwa.inputBoxInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.inputBoxInfo.getSelf()` でこの拡張自身の入力ボックス状況（待機件数・パスワード表示かなど）を参照できます。初期値・入力結果・他の拡張の状態は返らず、制限も変更できません
- `workbench.statusBarInfo` 権限（拡張API 1.50.0）では `await touwa.statusBarInfo.getAll()` で拡張のステータスバー制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.statusBarInfo.get("item.count")` で1件を、`await touwa.statusBarInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.statusBarInfo.getSelf()` でこの拡張自身のステータスバー状況（項目・表示中・コマンド付きの件数など）を参照できます。表示文字列・ツールチップ・コマンド名・他の拡張の状態は返らず、制限も変更できません
- `workbench.treeViewInfo` 権限（拡張API 1.51.0）では `await touwa.treeViewInfo.getAll()` で拡張のツリービュー制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.treeViewInfo.get("item.count")` で1件を、`await touwa.treeViewInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.treeViewInfo.getSelf()` でこの拡張自身のツリービュー状況（ビュー・表示中・項目合計・コマンド付き項目の件数と最大の深さなど）を参照できます。タイトル・ラベル・説明・ツールチップ・コマンド名・引数・他の拡張の状態は返らず、制限も変更できません
- `workbench.webviewInfo` 権限（拡張API 1.52.0）では `await touwa.webviewInfo.getAll()` で拡張の Webview 制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.webviewInfo.get("message.size")` で1件を、`await touwa.webviewInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.webviewInfo.getSelf()` でこの拡張自身の Webview 状況（パネル・表示中の件数と文書の合計文字数など）を参照できます。タイトル・HTML・メッセージ本文・他の拡張の状態は返らず、制限も変更できません
- `workbench.configurationSecretsInfo` 権限（拡張API 1.53.0）では `await touwa.configurationSecretsInfo.getAll()` で拡張の設定・シークレット制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.configurationSecretsInfo.get("key.entries")` で1件を、`await touwa.configurationSecretsInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.configurationSecretsInfo.getSelf()` でこの拡張自身の設定・シークレット状況（利用可否・暗号化可否・件数など）を参照できます。設定値・シークレット値・キー・他の拡張の状態は返らず、制限も変更できません
- `workbench.commandInfo` 権限（拡張API 1.54.0）では `await touwa.commandInfo.getAll()` で拡張のコマンド制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.commandInfo.get("execution.workbench")` で1件を、`await touwa.commandInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.commandInfo.getSelf()` でこの拡張自身のコマンド状況（利用可否・宣言／登録件数など）を参照できます。コマンドID・表示名・引数の値・他の拡張の状態は返らず、制限も変更できません
- `workbench.keybindingSnippetInfo` 権限（拡張API 1.55.0）では `await touwa.keybindingSnippetInfo.getAll()` で拡張のキーバインド・スニペット制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.keybindingSnippetInfo.get("registration.counts")` で1件を、`await touwa.keybindingSnippetInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.keybindingSnippetInfo.getSelf()` でこの拡張自身の登録状況（利用可否・登録件数など）を参照できます。キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返らず、制限も変更できません
- `workbench.themeIconInfo` 権限（拡張API 1.56.0）では `await touwa.themeIconInfo.getAll()` で拡張のテーマ・アイコン制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.themeIconInfo.get("registration.counts")` で1件を、`await touwa.themeIconInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.themeIconInfo.getSelf()` でこの拡張自身の登録状況（利用可否・登録件数など）を参照できます。id・表示名・色・グリフ・対応付け・他の拡張の状態は返らず、制限も変更できません
- `workbench.editorOperationInfo` 権限（拡張API 1.57.0）では `await touwa.editorOperationInfo.getAll()` で拡張のエディタ操作制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.editorOperationInfo.get("request.pending")` で1件を、`await touwa.editorOperationInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.editorOperationInfo.getSelf()` でこの拡張自身の要求状況（利用可否・応答待ち件数など）を参照できます。相対パス・本文・選択内容・他の拡張の状態は返らず、制限も変更できません
- `workbench.tabWorkspaceInfo` 権限（拡張API 1.58.0）では `await touwa.tabWorkspaceInfo.getAll()` で拡張のタブ・ワークスペース制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.tabWorkspaceInfo.get("request.pending")` で1件を、`await touwa.tabWorkspaceInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.tabWorkspaceInfo.getSelf()` でこの拡張自身の要求状況（利用可否・応答待ち件数など）を参照できます。本文・絶対パス・他の拡張の状態は返らず、制限も変更できません
- `workbench.workbenchOperationInfo` 権限（拡張API 1.59.0）では `await touwa.workbenchOperationInfo.getAll()` で拡張のワークベンチ操作制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.workbenchOperationInfo.get("request.frequency")` で1件を、`await touwa.workbenchOperationInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.workbenchOperationInfo.getSelf()` でこの拡張自身の利用可否（操作ごとの宣言有無・件数など）を参照できます。本文・絶対パス・他の拡張の状態は返らず、制限も変更できません
- `workbench.permissionLimitInfo` 権限（拡張API 1.60.0）では `await touwa.permissionLimitInfo.getAll()` で拡張の権限制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.permissionLimitInfo.get("request.frequency")` で1件を、`await touwa.permissionLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.permissionLimitInfo.getSelf()` でこの拡張自身の宣言件数（カタログ・分類・名前空間の件数など）を参照できます。他の拡張の状態は返らず、権限の付与・剥奪もできません
- `workbench.manifestLimitInfo` 権限（拡張API 1.61.0）では `await touwa.manifestLimitInfo.getAll()` で拡張の宣言制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.manifestLimitInfo.get("scan.manifestBytes")` で1件を、`await touwa.manifestLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.manifestLimitInfo.getSelf()` でこの拡張自身の宣言件数（宣言項目・必須・宣言済みの件数など）を参照できます。宣言した値や他の拡張の状態は返らず、宣言の変更もできません
- `workbench.compatibilityLimitInfo` 権限（拡張API 1.62.0）では `await touwa.compatibilityLimitInfo.getAll()` で拡張の互換制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.compatibilityLimitInfo.get("range.lengthClauses")` で1件を、`await touwa.compatibilityLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.compatibilityLimitInfo.getSelf()` でこの拡張自身の互換要件・理由の件数（規則・分類・照合対象・宣言した要件・理由の件数など）を参照できます。宣言した要件や理由文、他の拡張の状態は返らず、判定の変更もできません
- `workbench.activationLimitInfo` 権限（拡張API 1.63.0）では `await touwa.activationLimitInfo.getAll()` で拡張の起動制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.activationLimitInfo.get("lifecycle.activate")` で1件を、`await touwa.activationLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.activationLimitInfo.getSelf()` でこの拡張自身の宣言・登録の件数（規則・分類・activationEvents・宣言／登録コマンドの件数など）を参照できます。宣言した activationEvents や入口の場所、ログ本文、理由文、他の拡張の状態は返らず、起動条件の変更もできません
- `workbench.isolationLimitInfo` 権限（拡張API 1.64.0）では `await touwa.isolationLimitInfo.getAll()` で拡張の隔離制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.isolationLimitInfo.get("process.entryLimit")` で1件を、`await touwa.isolationLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.isolationLimitInfo.getSelf()` でこの拡張自身の隔離の形・宣言・登録の件数（規則・分類・隔離の形・コード生成の可否・require の範囲・宣言／登録コマンドの件数など）を参照できます。入口の場所や本文、環境変数の値、ログ本文、他の拡張の状態は返らず、隔離の形の変更もできません
- `workbench.startupLimitInfo` 権限（拡張API 1.65.0）では `await touwa.startupLimitInfo.getAll()` で拡張の起動（startup）制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.startupLimitInfo.get("launch.entrySize")` で1件を、`await touwa.startupLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.startupLimitInfo.getSelf()` でこの拡張自身の起動状態・宣言・登録・ログの件数（規則・分類・起動を止める理由・activate の待ち時間と入口の上限・ログと宣言／登録コマンドの件数など）を参照できます。入口の場所や本文、環境変数の値、ログ本文、他の拡張の状態は返らず、起動条件の変更もできません
- `workbench.responseLimitInfo` 権限（拡張API 1.66.0）では `await touwa.responseLimitInfo.getAll()` で拡張の応答制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.responseLimitInfo.get("timeout.invoke")` で1件を、`await touwa.responseLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.responseLimitInfo.getSelf()` でこの拡張自身の応答待ち状態・宣言・登録の件数（規則・分類・コマンド実行の待ち時間・応答待ちと宣言／登録コマンドの件数など）を参照できます。応答の本文・他の拡張の状態は返らず、応答条件の変更もできません
- `workbench.storageLimitInfo` 権限（拡張API 1.67.0）では `await touwa.storageLimitInfo.getAll()` で拡張の保存制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.storageLimitInfo.get("configuration.entries")` で1件を、`await touwa.storageLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.storageLimitInfo.getSelf()` でこの拡張自身の保存状態・宣言・登録の件数（規則・分類・保管と暗号化の利用可否・設定と秘密情報と宣言／登録コマンドの件数など）を参照できます。キー・値・保管場所・他の拡張の状態は返らず、保存条件の変更もできません
- `workbench.fileOperationLimitInfo` 権限（拡張API 1.68.0）では `await touwa.fileOperationLimitInfo.getAll()` で拡張のファイル操作制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.fileOperationLimitInfo.get("write.size")` で1件を、`await touwa.fileOperationLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.fileOperationLimitInfo.getSelf()` でこの拡張自身の読み書き可否・上限・宣言・登録の件数（規則・分類・読み書き可否・読み取りと書き込みと一覧の上限・宣言／登録コマンドの件数など）を参照できます。絶対パス・本文・他の拡張の状態は返らず、境界や上限の変更もできません
- `workbench.searchLimitInfo` 権限（拡張API 1.69.0）では `await touwa.searchLimitInfo.getAll()` で拡張の検索制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.searchLimitInfo.get("results.maxResults")` で1件を、`await touwa.searchLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.searchLimitInfo.getSelf()` でこの拡張自身の検索可否・上限・直近の検索回数・宣言・登録の件数（規則・分類・検索可否・検索文字列と結果と頻度の上限・宣言／登録コマンドの件数など）を参照できます。検索結果の本文・絶対パス・他の拡張の状態は返らず、上限の変更もできません
- `workbench.languageFeatureLimitInfo` 権限（拡張API 1.70.0）では `await touwa.languageFeatureLimitInfo.getAll()` で拡張の言語機能制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.languageFeatureLimitInfo.get("completion.items")` で1件を、`await touwa.languageFeatureLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.languageFeatureLimitInfo.getSelf()` でこの拡張自身の言語機能の提供可否・件数・上限・直近の要求回数・宣言・登録の件数（規則・分類・提供可否・プロバイダー件数・上限・宣言／登録コマンドの件数など）を参照できます。文書本文・絶対パス・他の拡張の状態は返らず、上限の変更もできません
- `workbench.diagnosticLimitInfo` 権限（拡張API 1.71.0）では `await touwa.diagnosticLimitInfo.getAll()` で拡張の診断制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.diagnosticLimitInfo.get("item.count")` で1件を、`await touwa.diagnosticLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.diagnosticLimitInfo.getSelf()` でこの拡張自身の診断の表示可否・件数・上限・宣言・登録の件数（規則・分類・表示可否・コレクションと診断の件数・上限・宣言／登録コマンドの件数など）を参照できます。診断の本文・対象パス・他の拡張の状態は返らず、上限の変更もできません
- `workbench.taskExecutionLimitInfo` 権限（拡張API 1.72.0）では `await touwa.taskExecutionLimitInfo.getAll()` で拡張のタスク実行制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.taskExecutionLimitInfo.get("definition.counts")` で1件を、`await touwa.taskExecutionLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.taskExecutionLimitInfo.getSelf()` でこの拡張自身のタスクの提供・実行可否・件数・上限・宣言・登録の件数（規則・分類・提供・実行可否・プロバイダーと提供タスクと実行中タスクの件数・上限・宣言／登録コマンドの件数など）を参照できます。コマンド文字列・引数の値・出力・他の拡張の状態は返らず、上限の変更もできません
- `workbench.debugExecutionLimitInfo` 権限（拡張API 1.73.0）では `await touwa.debugExecutionLimitInfo.getAll()` で拡張のデバッグ実行制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.debugExecutionLimitInfo.get("definition.counts")` で1件を、`await touwa.debugExecutionLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.debugExecutionLimitInfo.getSelf()` でこの拡張自身のデバッグの開始・提供・参照可否・件数・上限・宣言・登録の件数（規則・分類・開始・提供・参照可否・プロバイダーと提供構成の件数・デバッグ中かどうか・上限・宣言／登録コマンドの件数など）を参照できます。コマンド文字列・引数の値・変数の値・出力・他の拡張の状態は返らず、上限の変更もできません
- `workbench.terminalLimitInfo` 権限（拡張API 1.74.0）では `await touwa.terminalLimitInfo.getAll()` で拡張のターミナル制限まわりの規則16件の一覧（分類で絞り込み可、最大100件）を、`await touwa.terminalLimitInfo.get("input.writeCaps")` で1件を、`await touwa.terminalLimitInfo.getFormat()` / `getCounts()` で形式と件数集計を、`await touwa.terminalLimitInfo.getSelf()` でこの拡張自身のターミナルの作成・参照可否・件数・上限・宣言・登録の件数（規則・分類・作成・参照可否・ターミナル件数・上限・宣言／登録コマンドの件数など）を参照できます。出力・入力・他の拡張の状態は返らず、上限の変更もできません
- `notifications` 権限では `showWarningMessage` / `showErrorMessage` も使え、ボタン `{ title, command }` を付けられます（`commands` 権限も必要）。実行できるのはマニフェスト宣言済みコマンドだけで、選ばれたボタンが戻り値で返ります

使えるAPIの一覧と例は [EXTENSIONS.md](EXTENSIONS.md) を参照してください。

`main.js` の例:

```js
const touwa = require("touwa");

exports.activate = () => {
  touwa.commands.registerCommand("helloExt.say", async () => {
    await touwa.window.showInformationMessage("Hello!");
  });
};
```

拡張パネルで「有効化」を押すと起動し、コマンドの「実行」ボタンから試せます。
