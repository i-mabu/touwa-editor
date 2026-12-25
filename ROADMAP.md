# ROADMAP

## Phase 1 — 編集の基盤（完了）

- Electron + React + Monaco のアプリ骨格、ハードニング済みウィンドウ
- フォルダーを開く、ファイルの読み込み・保存（競合検出つき）
- タブとエディタ、ステータスバー

## Phase 2 — エディタ体験（完了）

- エディタグループ（最大2分割）、外部変更検出（ウォッチャー + ポーリング）と競合バナー
- ワークスペース全文検索・置換
- エクスプローラーでの作成／名前変更／削除
- コマンドパレット、クイックオープン、行へ移動、タブ巡回
- あいまい一致（fuzzy）の共通実装

## Phase 3 — 開発支援（完了）

- Git パネル（ステータス／ステージ／コミット／フェッチ／プル／プッシュ／履歴）
- Problems パネル（`tsc` チェック + LSP 常駐診断）
- TypeScript / JavaScript の LSP（補完・ホバー・シグネチャヘルプ）
- ターミナル（PTY／パイプ）
- デバッガー（内蔵 CDP + 外部 DAP アダプター）
- タスク実行（`.touwa/tasks.json`）

## Phase 4 — 拡張と設定（完了）

- ✅ 拡張機能の検出と情報表示（マニフェスト検証、権限の可視化、互換チェック）
- ✅ 設定システム（3層マージ、ユーザー層への書き込み、エディタへの反映）
- ✅ カラーテーマの実効化（組み込み3テーマ、エディタとUIへ即時反映）
- ✅ Extension Host（明示的に有効化した拡張だけを子プロセス＋vm隔離で実行、権限範囲内のAPIのみ）
- ✅ 拡張APIの拡大（`terminal.create` / `debug.start` 権限に対応するターミナル作成・デバッグ開始API、所有権つき）
- ✅ 拡張APIのさらなる拡大（`workspace.events` 権限のイベント購読と `statusbar` 権限のステータスバー表示、拡張API `1.1.0`）
- ✅ 拡張APIのさらなる拡大（ステータスバー項目のクリック操作と `quickpick` 権限のクイックピック、拡張API `1.2.0`）
- ✅ 拡張APIのさらなる拡大（`inputbox` 権限の入力ボックスと `progress` 権限の進捗表示、拡張API `1.3.0`）
- ✅ 拡張APIのさらなる拡大（`output` 権限の出力チャンネルとボタン付き通知、拡張API `1.4.0`）
- ✅ 拡張APIのさらなる拡大（`treeview` 権限のツリービュー、拡張API `1.5.0`）
- ✅ 拡張APIのさらなる拡大（`webview` 権限の Webview パネル、拡張API `1.6.0`）
- ✅ 拡張APIのさらなる拡大（`configuration` / `secrets` 権限の設定読み書き・秘密情報保管、拡張API `1.7.0`）
- ✅ 拡張APIのさらなる拡大（`diagnostics` 権限の診断情報、拡張API `1.8.0`）
- ✅ 拡張APIのさらなる拡大（`workspace.watch` / `workspace.search` 権限のファイルシステム監視とワークスペース検索、拡張API `1.9.0`）
- ✅ 拡張APIのさらなる拡大（`languages` 権限の言語機能、拡張API `1.10.0`）
- ✅ 拡張APIのさらなる拡大（`tasks` / `debug.configurations` 権限のタスクとデバッグ構成の提供、拡張API `1.11.0`）
- ✅ 拡張APIのさらなる拡大（`snippets` / `keybindings` 権限のスニペットとキーバインドの提供、拡張API `1.12.0`）
- ✅ 拡張APIのさらなる拡大（`themes` / `icons` 権限のカラーテーマとファイルアイコンテーマの提供、拡張API `1.13.0`）
- ✅ 拡張APIのさらなる拡大（`editor` 権限のエディタ操作、拡張API `1.14.0`）
- ✅ 拡張APIのさらなる拡大（`tabs` 権限のタブとワークスペース操作、拡張API `1.15.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.commands` / `workbench.settings` 権限のコマンドと設定の参照、拡張API `1.16.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.terminals` / `workbench.tasks` 権限のターミナルとタスクの参照・実行、拡張API `1.17.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.debug` / `workbench.git` 権限のデバッグとGitの参照、拡張API `1.18.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.search` / `workbench.problems` 権限の検索と問題の参照、拡張API `1.19.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.workspace` 権限のワークスペースの参照、拡張API `1.20.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.extensions` 権限の拡張と本体の情報の参照、拡張API `1.21.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.languages` 権限の言語とファイル種別の情報の参照、拡張API `1.22.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.taskDefinitions` / `workbench.debugConfigurations` 権限のデバッグとタスクの情報の参照、拡張API `1.23.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.keybindings` / `workbench.snippets` 権限のキー割り当てとスニペットの情報の参照、拡張API `1.24.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.colorThemes` / `workbench.iconThemes` 権限のテーマとアイコンの情報の参照、拡張API `1.25.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.settingDefinitions` 権限の設定項目の定義の参照、拡張API `1.26.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.displayInfo` 権限の通知と出力など表示系の上限と形式の参照、拡張API `1.27.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.editorInfo` 権限のエディターとタブの上限と形式の参照、拡張API `1.28.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.operationInfo` 権限のワークベンチ操作の上限と形式の参照、拡張API `1.29.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.permissionInfo` 権限の権限カタログ自体の情報の参照、拡張API `1.30.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.manifestInfo` 権限のマニフェスト宣言の上限と形式の参照、拡張API `1.31.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.compatibilityInfo` 権限の互換判定の規則と自身の判定結果の参照、拡張API `1.32.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.activationInfo` 権限の有効化まわりの規則と自身の状態の参照、拡張API `1.33.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.isolationInfo` 権限の拡張ホストの隔離まわりの規則と自身の隔離状態の参照、拡張API `1.34.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.startupInfo` 権限の拡張ホストの起動制限まわりの規則と自身の起動状態の参照、拡張API `1.35.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.responseInfo` 権限の拡張ホストの応答制限まわりの規則と自身の応答待ち状態の参照、拡張API `1.36.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.storageInfo` 権限の拡張の保存制限まわりの規則と自身の保存件数の参照、拡張API `1.37.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.fileOperationInfo` 権限の拡張のファイル操作制限まわりの規則と自身の読み書き可否の参照、拡張API `1.38.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.searchInfo` 権限の拡張の検索制限まわりの規則と自身の検索可否の参照、拡張API `1.39.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.languageFeatureInfo` 権限の拡張の言語機能制限まわりの規則と自身の提供状況の参照、拡張API `1.40.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.diagnosticInfo` 権限の拡張の診断制限まわりの規則と自身の診断状況の参照、拡張API `1.41.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.taskExecutionInfo` 権限の拡張のタスク実行制限まわりの規則と自身のタスク実行状況の参照、拡張API `1.42.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.terminalInfo` 権限の拡張のターミナル制限まわりの規則と自身のターミナル状況の参照、拡張API `1.44.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.debugExecutionInfo` 権限の拡張のデバッグ実行制限まわりの規則と自身のデバッグ実行状況の参照、拡張API `1.43.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.outputInfo` 権限の拡張の出力制限まわりの規則と自身の出力状況の参照、拡張API `1.45.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.notificationInfo` 権限の拡張の通知制限まわりの規則と自身の通知状況の参照、拡張API `1.46.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.progressInfo` 権限の拡張の進捗制限まわりの規則と自身の進捗状況の参照、拡張API `1.47.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.quickPickInfo` 権限の拡張のクイックピック制限まわりの規則と自身のクイックピック状況の参照、拡張API `1.48.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.inputBoxInfo` 権限の拡張の入力ボックス制限まわりの規則と自身の入力ボックス状況の参照、拡張API `1.49.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.statusBarInfo` 権限の拡張のステータスバー制限まわりの規則と自身のステータスバー状況の参照、拡張API `1.50.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.treeViewInfo` 権限の拡張のツリービュー制限まわりの規則と自身のツリービュー状況の参照、拡張API `1.51.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.webviewInfo` 権限の拡張の Webview 制限まわりの規則と自身の Webview 状況の参照、拡張API `1.52.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.configurationSecretsInfo` 権限の拡張の設定・シークレット制限まわりの規則と自身の設定・シークレット状況の参照、拡張API `1.53.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.commandInfo` 権限の拡張のコマンド制限まわりの規則と自身のコマンド状況の参照、拡張API `1.54.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.keybindingSnippetInfo` 権限の拡張のキーバインド・スニペット制限まわりの規則と自身の登録状況の参照、拡張API `1.55.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.themeIconInfo` 権限の拡張のテーマ・アイコン制限まわりの規則と自身の登録状況の参照、拡張API `1.56.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.editorOperationInfo` 権限の拡張のエディタ操作制限まわりの規則と自身の要求状況の参照、拡張API `1.57.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.tabWorkspaceInfo` 権限の拡張のタブ・ワークスペース制限まわりの規則と自身の要求状況の参照、拡張API `1.58.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.workbenchOperationInfo` 権限の拡張のワークベンチ操作制限まわりの規則と自身の利用可否の参照、拡張API `1.59.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.permissionLimitInfo` 権限の拡張の権限制限まわりの規則と自身の宣言件数の参照、拡張API `1.60.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.manifestLimitInfo` 権限の拡張の宣言制限まわりの規則と自身の宣言件数の参照、拡張API `1.61.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.compatibilityLimitInfo` 権限の拡張の互換制限まわりの規則と自身の宣言・理由の件数の参照、拡張API `1.62.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.activationLimitInfo` 権限の拡張の起動制限まわりの規則と自身の宣言・登録の件数の参照、拡張API `1.63.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.isolationLimitInfo` 権限の拡張の隔離制限まわりの規則と自身の隔離の形・宣言・登録の件数の参照、拡張API `1.64.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.startupLimitInfo` 権限の拡張の起動（startup）制限まわりの規則と自身の起動状態・宣言・登録・ログの件数の参照、拡張API `1.65.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.responseLimitInfo` 権限の拡張の応答制限まわりの規則と自身の応答待ち状態・宣言・登録の件数の参照、拡張API `1.66.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.storageLimitInfo` 権限の拡張の保存制限まわりの規則と自身の保存状態・宣言・登録の件数の参照、拡張API `1.67.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.fileOperationLimitInfo` 権限の拡張のファイル操作制限まわりの規則と自身の読み書き可否・上限・宣言・登録の件数の参照、拡張API `1.68.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.searchLimitInfo` 権限の拡張の検索制限まわりの規則と自身の検索可否・上限・直近の検索回数・宣言・登録の件数の参照、拡張API `1.69.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.languageFeatureLimitInfo` 権限の拡張の言語機能制限まわりの規則と自身の提供可否・件数・上限・直近の要求回数・宣言・登録の件数の参照、拡張API `1.70.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.diagnosticLimitInfo` 権限の拡張の診断制限まわりの規則と自身の表示可否・件数・上限・宣言・登録の件数の参照、拡張API `1.71.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.taskExecutionLimitInfo` 権限の拡張のタスク実行制限まわりの規則と自身の提供・実行可否・件数・上限・宣言・登録の件数の参照、拡張API `1.72.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.debugExecutionLimitInfo` 権限の拡張のデバッグ実行制限まわりの規則と自身の開始・提供・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.73.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.terminalLimitInfo` 権限の拡張のターミナル制限まわりの規則と自身の作成・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.74.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.outputLimitInfo` 権限の拡張の出力制限まわりの規則と自身の書き込み・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.75.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.notificationLimitInfo` 権限の拡張の通知制限まわりの規則と自身の表示・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.76.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.progressLimitInfo` 権限の拡張の進捗制限まわりの規則と自身の表示・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.77.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.quickPickLimitInfo` 権限の拡張のクイックピック制限まわりの規則と自身の表示・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.78.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.inputBoxLimitInfo` 権限の拡張の入力ボックス制限まわりの規則と自身の表示・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.79.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.statusBarLimitInfo` 権限の拡張のステータスバー制限まわりの規則と自身の表示・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.80.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.treeViewLimitInfo` 権限の拡張のツリービュー制限まわりの規則と自身の表示・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.81.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.webviewLimitInfo` 権限の拡張のWebview制限まわりの規則と自身の表示・参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.82.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.configurationSecretsLimitInfo` 権限の拡張の設定・シークレット制限まわりの規則と自身の参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.83.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.tabWorkspaceLimitInfo` 権限の拡張のワークスペース・ファイル制限まわりの規則と自身の参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.84.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.searchReplaceLimitInfo` 権限の拡張の検索・置換制限まわりの規則と自身の参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.85.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.commandLimitInfo` 権限の拡張のコマンド制限まわりの規則と自身の参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.86.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.keybindingSnippetLimitInfo` 権限の拡張のキーバインド・スニペット制限まわりの規則と自身の参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.87.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.themeIconLimitInfo` 権限の拡張のテーマ・アイコン制限まわりの規則と自身の参照可否・件数・上限・宣言・登録の件数の参照、拡張API `1.88.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.displayLimitInfo` 権限の拡張の表示制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.89.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.editorOperationLimitInfo` 権限の拡張のエディタ操作制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.90.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.workbenchOperationLimitInfo` 権限の拡張のワークベンチ操作制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.91.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.languageLimitInfo` 権限の拡張の言語制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.92.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.settingLimitInfo` 権限の拡張の設定制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.93.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.extensionLimitInfo` 権限の拡張の拡張制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.94.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.gitLimitInfo` 権限の拡張のGit制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.95.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.workspaceLimitInfo` 権限の拡張のワークスペース制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.96.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.editorTabLimitInfo` 権限の拡張のエディター・タブ制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.97.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.runConfigurationLimitInfo` 権限の拡張の実行構成制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.98.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.languageServerLimitInfo` 権限の拡張の言語サーバー制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.99.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.fileWatcherLimitInfo` 権限の拡張のファイル監視制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.100.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.processExecutionLimitInfo` 権限の拡張のプロセス実行制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.101.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.eventSubscriptionLimitInfo` 権限の拡張のイベント購読制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.102.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.ipcRequestLimitInfo` 権限の拡張のIPCリクエスト制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.103.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.typecheckExecutionLimitInfo` 権限の拡張の型チェック実行制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.104.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.gitOperationLimitInfo` 権限の拡張のGit操作実行制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.105.0`）
- ✅ 拡張APIのさらなる拡大（`workbench.debugAdapterDetectionLimitInfo` 権限の拡張のデバッグアダプタ検出制限まわりの規則と自身の参照可否・件数・上限の参照、拡張API `1.106.0`）
- ✅ 拡張 API のバージョニング（拡張API `1.106.0`、`apiVersion` と `engines.touwa` の互換判定・理由表示）

## 将来の検討事項

- ✅ デバッガーの対応言語拡大（TypeScript 内蔵対応、Python/debugpy・Go/dlv の検出と自動実行、Rust/C/C++/Ruby の検出と案内。同梱はせず検出方式）
- ✅ タスクの停止ボタン（実行中タスクを「■ 停止」で終了、結果に停止表示）
- ✅ Linux でのウォッチャー再帰監視の改善（ディレクトリ単位で再帰監視、新規作成・削除に追随、上限つき）
