# Changelog

このプロジェクトの変更履歴です。書式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) に沿い、バージョンは [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [Unreleased]

- 巨大ファイルを分割: `src/main/extensions/extension-host-manager.ts`（約1.0MB）を宣言順のまま `extension-host-manager/part-01.ts`〜`part-09.ts` へ切り出し、従来ファイルは公開API（474件）をそのまま再輸出するファサードにした。`scripts/test-phase4.mjs`（約0.92MB）も登録順のまま `scripts/test-phase4/part-01.mjs`〜`part-08.mjs` と共通部 `helpers.mjs` へ切り出し、入口は順に読み込むだけにした。動作・公開API・テスト内容は不変（要求ID採番カウンタ5件は共有ホルダー経由に変更し、子プロセス入口 `extension-host` の解決は分割後の階層にも追随させた）。`scripts/verify-phase4.mjs` のトークン検査はファサード＋分割ファイル全体を見る形へ更新した。

- CONTRIBUTING・SECURITYを日本語正本化し（日本語 `*.md`／英語 `*.en.md`）、言語切替リンク・参照・文書言語規約の記述を更新した。

- ドキュメント構成を最適化: 日本語READMEを正本（`README.md`）とし、英語版を `README.en.md` へ移した（言語切替リンクと参照を更新）。

- monaco-editor 0.52.2 → 0.58.0（#117 の minor-and-patch グループ更新、electron 45.8.2・@types/react 19.3.4 を含む）へ追随。0.58 の exports 仕様変更で worker の import パス（`esm/vs/` 省略）と `@monaco-editor/react` 経由の型推論が切れたため、worker パスと `MonacoApi` 型定義（本体型を正とする）を修正した。あわせて monaco-editor 経由の dompurify 3.4.17 に HIGH の脆弱性（GHSA-hrxw-jjj6-2g2j、修正版 3.5.0）があり `npm audit --audit-level=high` が失敗するため、overrides で dompurify を ^3.5.0 へ上げた
- Issue・Pull Requestテンプレートの重複（旧Markdown形式と汎用PRテンプレート）を整理し、タスク用をIssueフォーム形式へそろえた（全リポジトリCI・設定再確認、2026-12-28）

### 追加

- 依存関係の安定化（#115）。CI にロック済み依存の監査（`npm audit --audit-level=high`）を追加し、Dependabot を週次化して minor/patch を生態系ごとにグループ化した（major は個別 PR のまま）。更新・戻し手順を CONTRIBUTING（英日）に明記。ロック内容とバージョン表記は不変

## [1.114.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.106.0`）: `workbench.debugAdapterDetectionLimitInfo` 権限に対応するデバッグアダプタ検出制限の情報の追随APIを追加（#128）。既存の情報APIと制限情報APIを棚卸しし、未整備だった既知アダプタの検出まわりを新権限・名前空間で補う判断とし、デバッグ実行制限の情報の参照（`workbench.debugExecutionLimitInfo`）・実行構成制限の情報の参照（`workbench.runConfigurationLimitInfo`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.debugAdapterDetectionLimitInfo.getAll(options?)` は拡張のデバッグアダプタ検出制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.debugAdapterDetectionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.debugAdapterDetectionLimitInfo.getSelf()` はこの拡張自身のデバッグアダプタ検出参照可否・件数・上限を返す。規則はカタログ件数・方式・対応拡張子の件数、PATH確認の形式・候補の選び方・キャッシュ時間、拡張子による対応付けと自動・手動の振り分け、候補コマンド・引数・起動設定の件数と形式、この情報の参照頻度・一覧とIDの入力検証・自身の件数の参照、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは126件

### 変更

- デバッグアダプタ検出制限まわりの上限を `src/shared/debug-adapter-detection-limit-info.ts` へ集約し、検出キャッシュ時間・Windowsの既定の実行ファイル拡張子もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.114.0`・拡張API `~1.106.0` へ追随

## [1.113.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.105.0`）: `workbench.gitOperationLimitInfo` 権限に対応するGit操作実行制限の情報の追随APIを追加（#127）。既存の情報APIと制限情報APIを棚卸しし、未整備だったGit操作実行まわりを新権限・名前空間で補う判断とし、Git制限の情報の参照（`workbench.gitLimitInfo`）・型チェック実行制限の情報の参照（`workbench.typecheckExecutionLimitInfo`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.gitOperationLimitInfo.getAll(options?)` は拡張のGit操作実行制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.gitOperationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.gitOperationLimitInfo.getSelf()` はこの拡張自身のGit操作実行参照可否・件数・上限を返す。規則は状態と履歴の取得件数・項目・種類、変更対象パスの件数・境界検証・操作の種類、コミット文の必須条件・文字数・固定形式、取得・取り込み・送信の形式と実行時間の上限、この情報の参照頻度・一覧とIDの入力検証・自身の件数の参照、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは125件

### 変更

- Git操作実行制限まわりの上限を `src/shared/git-operation-limit-info.ts` へ集約し、状態項目・履歴件数・変更対象パス・コミット文文字数・同期実行時間の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.113.0`・拡張API `~1.105.0` へ追随

## [1.112.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.104.0`）: `workbench.typecheckExecutionLimitInfo` 権限に対応する型チェック実行制限の情報の追随APIを追加（#126）。既存の情報APIと制限情報APIを棚卸しし、未整備だった型チェック実行まわりを新権限・名前空間で補う判断とし、IPCリクエスト制限の情報の参照（`workbench.ipcRequestLimitInfo`）・イベント購読制限の情報の参照（`workbench.eventSubscriptionLimitInfo`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.typecheckExecutionLimitInfo.getAll(options?)` は拡張の型チェック実行制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.typecheckExecutionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.typecheckExecutionLimitInfo.getSelf()` はこの拡張自身の型チェック実行参照可否・件数・上限を返す。規則は設定ファイルとコンパイラの有無による利用可否、固定コマンド・作業場所・実行時間の上限、出力バイト・出力先・診断件数の上限、診断行の解析形式と重要度、この情報の参照頻度・一覧とIDの入力検証・自身の件数の参照、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは124件

### 変更

- 型チェック実行制限まわりの上限を `src/shared/typecheck-execution-limit-info.ts` へ集約し、診断件数・実行時間・出力バイトの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.112.0`・拡張API `~1.104.0` へ追随

## [1.111.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.103.0`）: `workbench.ipcRequestLimitInfo` 権限に対応するIPCリクエスト制限の情報の追随APIを追加（#125）。既存の情報APIと制限情報APIを棚卸しし、未整備だったIPCリクエストまわりを新権限・名前空間で補う判断とし、イベント購読制限の情報の参照（`workbench.eventSubscriptionLimitInfo`）・プロセス実行制限の情報の参照（`workbench.processExecutionLimitInfo`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.ipcRequestLimitInfo.getAll(options?)` は拡張のIPCリクエスト制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.ipcRequestLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.ipcRequestLimitInfo.getSelf()` はこの拡張自身のIPCリクエスト参照可否・件数・上限を返す。規則は変更対象パスの件数と要素の検証、ログ件数とコミットメッセージの上限、ブレークポイント件数と行番号の上限、文書文字数と位置・送信元の検証、この情報の参照頻度・一覧とIDの入力検証・自身の件数の参照、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは123件

### 変更

- IPCリクエスト制限まわりの上限を `src/shared/ipc-request-limit-info.ts` へ集約し、変更対象パス・ログ件数・ブレークポイント・行・列・文書文字数・コミットメッセージの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.111.0`・拡張API `~1.103.0` へ追随

## [1.110.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.102.0`）: `workbench.eventSubscriptionLimitInfo` 権限に対応するイベント購読制限の情報の追随APIを追加（#124）。既存の情報APIと制限情報APIを棚卸しし、未整備だったイベント購読まわりを新権限・名前空間で補う判断とし、ファイル監視制限の情報の参照（`workbench.fileWatcherLimitInfo`）・プロセス実行制限の情報の参照（`workbench.processExecutionLimitInfo`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.eventSubscriptionLimitInfo.getAll(options?)` は拡張のイベント購読制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.eventSubscriptionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.eventSubscriptionLimitInfo.getSelf()` はこの拡張自身のイベント購読参照可否・件数・上限を返す。規則はイベント種別と種別ごとの購読上限、ハンドラーの検証・登録・解除、所有ウィンドウ・準備状態・権限による配信、ペイロード項目と相対パスの検証、この情報の参照頻度・一覧とIDの入力検証・自身の件数の参照、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは122件

### 変更

- イベント購読制限まわりの上限を `src/shared/event-subscription-limit-info.ts` へ集約し、種別ごとの購読上限とイベントへ載せる相対パスの長さ上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.110.0`・拡張API `~1.102.0` へ追随

## [1.109.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.101.0`）: `workbench.processExecutionLimitInfo` 権限に対応するプロセス実行制限の情報の追随APIを追加（#123）。既存の情報APIと制限情報APIを棚卸しし、未整備だったプロセス実行まわりを新権限・名前空間で補う判断とし、タスク実行制限の情報の参照（`workbench.taskExecutionLimitInfo`）・デバッグ実行制限の情報の参照（`workbench.debugExecutionLimitInfo`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.processExecutionLimitInfo.getAll(options?)` は拡張のプロセス実行制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.processExecutionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.processExecutionLimitInfo.getSelf()` はこの拡張自身のプロセス実行参照可否・件数・上限を返す。規則は実行ファイル名・シェル不使用・作業フォルダー、引数と環境変数の検証、実行時間・停止・強制終了、出力の系統ごとの上限と切り詰め、この情報の参照頻度・一覧とIDの入力検証・自身の件数の参照、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは121件

### 変更

- プロセス実行制限まわりの上限を `src/shared/process-execution-limit-info.ts` へ集約し、実行時間と出力の既定値・上限、強制終了の猶予、引数の件数と長さの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.109.0`・拡張API `~1.101.0` へ追随

## [1.108.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.100.0`）: `workbench.fileWatcherLimitInfo` 権限に対応するファイル監視制限の情報の追随APIを追加（#122）。既存の情報APIと制限情報APIを棚卸しし、未整備だったファイル監視まわりを新権限・名前空間で補う判断とし、ファイル操作制限の情報の参照（`workbench.fileOperationLimitInfo`）・検索制限の情報の参照（`workbench.searchLimitInfo`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.fileWatcherLimitInfo.getAll(options?)` は拡張のファイル監視制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.fileWatcherLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.fileWatcherLimitInfo.getSelf()` はこの拡張自身のファイル監視参照可否・件数・上限を返す。規則は拡張ごとの監視件数・作成条件・破棄、対象パターンの既定値・検証・照合、変化の種類・除外指定・配信頻度、ワークスペース監視の深度と件数・まとめ方・監視しない場所、この情報の参照頻度・一覧とIDの入力検証・自身の件数の参照、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは120件

### 変更

- ファイル監視制限まわりの上限を `src/shared/file-watcher-limit-info.ts` へ集約し、拡張ごとの監視件数・ワークスペース監視の深度と件数・変化をまとめる待ち時間の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.108.0`・拡張API `~1.100.0` へ追随

## [1.107.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.99.0`）: `workbench.languageServerLimitInfo` 権限に対応する言語サーバー制限の情報の追随APIを追加（#121）。既存の情報APIと制限情報APIを棚卸しし、未整備だった言語サーバー（LSP）まわりを新権限・名前空間で補う判断とし、言語機能制限の情報の参照（`workbench.languageFeatureLimitInfo`）・言語制限の情報の参照（`workbench.languageLimitInfo`）とは分離した。`touwa.languageServerLimitInfo.getAll(options?)` は拡張の言語サーバー制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.languageServerLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.languageServerLimitInfo.getSelf()` はこの拡張自身の言語サーバー参照可否・件数・上限を返す。規則はワークスペースごとのサーバー件数・入口の探索・起動と停止、文書の同期とワークスペース境界、補完候補の件数と写像・ホバーとシグネチャヘルプ、診断の写像と深刻度、要求の種類・応答待ち・受信バッファ・一覧とIDの入力検証、権限ごとの分離と参照のみで、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは119件

### 変更

- 言語サーバー制限まわりの上限を `src/shared/language-server-limit-info.ts` へ集約し、受信バッファ・要求と停止の応答待ち・補完候補・入口探索の階層の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.107.0`・拡張API `~1.99.0` へ追随

## [1.106.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.98.0`）: `workbench.runConfigurationLimitInfo` 権限に対応する実行構成制限の情報の追随APIを追加（#120）。既存の情報APIと制限情報APIを棚卸しし、未整備だった run-configuration / workbench のうち、説明文へ埋め込まれていた上限を定数化できた実行構成側を新権限・名前空間で補う判断とし、タスク定義の参照（`workbench.taskDefinitions`）・デバッグ構成の参照（`workbench.debugConfigurations`）とは分離した。workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.runConfigurationLimitInfo.getAll(options?)` は拡張の実行構成制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.runConfigurationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.runConfigurationLimitInfo.getSelf()` はこの拡張自身の実行構成参照可否・件数・上限を返す。規則はタスク定義とデバッグ構成の形式・プロバイダーと提供件数・文字列と引数、tasks.json / debug.json の上限、launch 追加項目、一覧の返却件数と絞り込み、ワークスペース境界と実行形、無効化と終了時の片付け、権限ごとの分離と参照のみ、所有の分離と Main 側の検証で、パス・コマンド・引数の値・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは118件

### 変更

- 実行構成まわりの上限を `src/shared/run-configuration-info.ts` の `RUN_CONFIGURATION_LIMITS` へ定数化し、形式の説明文も同じ値を参照するよう統一（提供タスクの表示名の説明は実際の上限128文字へ是正）。実行構成制限まわりの上限を `src/shared/run-configuration-limit-info.ts` へ集約し、実行構成・タスク実行・デバッグ実行・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。一覧の返却件数とアダプター id の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.106.0`・拡張API `~1.98.0` へ追随

## [1.105.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.97.0`）: `workbench.editorTabLimitInfo` 権限に対応するエディター・タブ制限の情報の追随APIを追加（#114）。既存の情報APIと制限情報APIを棚卸しし、未整備だった editor-tab / run-configuration / workbench のうち、実在上限が定数化されているエディター・タブ操作側を新権限・名前空間で補う判断とし、エディター操作（`editor`）・タブ操作（`tabs`）とは分離した。run-configuration は上限が説明文へ埋め込まれており定数化されていないため、workbench は各領域の制限情報で既に覆われているため選ばなかった。`touwa.editorTabLimitInfo.getAll(options?)` は拡張のエディター・タブ制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.editorTabLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.editorTabLimitInfo.getSelf()` はこの拡張自身のエディター・タブ操作可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseEditor, canUseTabs, canUseEditorTabLimitInfo, ruleCount, categoryCount, capabilityCatalogCount, textChars, maxPosition, pendingRequestsPerExtension, requestsPerWindow, requestWindowMs, requestTimeoutMs, tabsReturned, pathChars, languageIdChars, maxGroupIndex, pendingRequestCount, pendingRequestRemaining, requestCountInWindow, requestRemainingInWindow, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は選択範囲の文字列・書き込む文字列・選択範囲と表示行・タブ一覧・タブの切り替え・ファイルを開く操作・行と列・エディタグループ番号・要求の頻度と同時応答待ち・応答時間と検証・相対パス・ワークスペースと所有ウィンドウの境界・無効化と終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは117件

### 変更

- エディター・タブ制限まわりの上限（エディタ・タブ・位置・頻度・境界・終了・片付け・分離の規則と分類の件数・文字列と相対パスと言語IDの上限・位置とグループ番号とタブ件数の上限・同時応答待ちと頻度と応答時間の上限・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/editor-tab-limit-info.ts` へ集約し、エディター・タブ操作・権限カタログの正本と同じ値を参照するよう統一。エディター・タブ操作で使う文字列・位置・応答待ち・頻度・応答時間・タブ件数・グループ番号の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.105.0`・拡張API `~1.97.0` へ追随

## [1.104.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.96.0`）: `workbench.workspaceLimitInfo` 権限に対応するワークスペース制限の情報の追随APIを追加（#113）。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だったワークスペース参照側を新権限・名前空間で補う判断とし、ワークスペース参照（`workbench.workspace`）とは分離した。`touwa.workspaceLimitInfo.getAll(options?)` は拡張のワークスペース制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.workspaceLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.workspaceLimitInfo.getSelf()` はこの拡張自身のワークスペース参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseWorkspace, canUseWorkspaceLimitInfo, ruleCount, categoryCount, capabilityCatalogCount, rootEntriesDefault, rootEntriesMax, nameChars, extensionsReturned, topDirectoriesReturned, listEntries, filesScanned, walkDepth, skippedDirCount, extensionChars, pathChars, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は概要・ルート項目・件数と深さ・項目の公開項目・相対パス・大きさと更新時刻・ファイル走査・一覧・集計・除外・ワークスペースと所有ウィンドウの境界・操作の頻度と応答の検証・無効化と終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは116件

### 変更

- ワークスペース制限まわりの上限（概要・項目・走査・集計・境界・頻度・終了・片付け・分離の規則と分類の件数・ルート項目と一覧と走査と集計と除外の件数・フォルダー名と項目名と拡張子と相対パスの上限・走査の深さ・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/workspace-limit-info.ts` へ集約し、ワークベンチ操作・ファイル操作・権限カタログの正本と同じ値を参照するよう統一。ワークスペース参照で使うルート項目・名前・集計・拡張子の上限と、一覧の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.104.0`・拡張API `~1.96.0` / `1.96.x` へ追随

## [1.103.0] - 2026-12-25

### 追加

- 拡張APIのさらなる拡大（拡張API `1.95.0`）: `workbench.gitLimitInfo` 権限に対応するGit制限の情報の追随APIを追加（#112）。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だったGit参照側を新権限・名前空間で補う判断とし、Git参照（`workbench.git`）とは分離した。`touwa.gitLimitInfo.getAll(options?)` は拡張のGit制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.gitLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.gitLimitInfo.getSelf()` はこの拡張自身のGit参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseGit, canUseGitLimitInfo, ruleCount, categoryCount, capabilityCatalogCount, statusEntriesReturned, logDefault, logMax, labelChars, subjectChars, authorNameChars, pathChars, statusCodeChars, hashMinChars, hashMaxChars, shortHashMinChars, shortHashMaxChars, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は状態・変更項目・ブランチ情報・履歴・件数指定・コミット情報・公開項目・状態コード・ハッシュ・時刻・ワークスペースと所有ウィンドウの境界・操作の頻度と応答の検証・無効化と終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは115件

### 変更

- Git制限まわりの上限（状態・履歴・公開項目・境界・頻度・終了・片付け・分離の規則と分類の件数・変更項目と履歴の件数・ブランチ名と件名と作者名と相対パスと状態コードとハッシュの上限・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/git-limit-info.ts` へ集約し、ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。Git参照で使う変更項目・履歴件数・ブランチ名・件名・作者名の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.103.0`・拡張API `~1.95.0` / `1.95.x` へ追随

## [1.102.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.94.0`）: `workbench.extensionLimitInfo` 権限に対応する拡張制限の情報の追随APIを追加（#111）。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だった拡張自身・本体・有効な拡張の情報側を新権限・名前空間で補う判断とし、拡張情報の参照（`workbench.extensions`）とは分離した。`touwa.extensionLimitInfo.getAll(options?)` は拡張の拡張制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.extensionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.extensionLimitInfo.getSelf()` はこの拡張自身の拡張情報の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseExtensions, canUseExtensionLimitInfo, ruleCount, categoryCount, capabilityCatalogCount, scopeCount, enabledReturned, extensionIdChars, textChars, nameChars, versionChars, publisherChars, capabilitiesReturned, commandsReturned, commandTitleChars, activationEventsReturned, activationEventChars, requirementChars, compatibilityStatusChars, appVersionChars, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は有効な拡張の一覧・取得と本体情報・公開項目・スコープ・互換要件と互換状態・公開文字列・入れ子・本体版・取得指定の制約・所有ウィンドウと同IDの扱い・操作の頻度と応答の検証・無効化と終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、パス・本文・設定値・秘密情報や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは114件

### Changed

- 拡張制限まわりの上限（一覧・定義・制約・範囲・頻度・終了・片付け・分離の規則と分類の件数・スコープの件数・一覧・ID・公開文字列・入れ子・本体版の上限・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/extension-limit-info.ts` へ集約し、拡張情報・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。拡張情報の参照で使う一覧・ID・公開文字列・入れ子・本体版の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.102.0`・拡張API `~1.94.0` / `1.94.x` へ追随

## [1.101.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.93.0`）: `workbench.settingLimitInfo` 権限に対応する設定制限の情報の追随APIを追加（#110）。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だった設定定義側を新権限・名前空間で補う判断とし、設定項目の定義の参照（`workbench.settingDefinitions`）と本体設定の現在値の参照（`workbench.settings`）とは分離した。`touwa.settingLimitInfo.getAll(options?)` は拡張の設定制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.settingLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.settingLimitInfo.getSelf()` はこの拡張自身の設定の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseSettings, canUseSettingDefinitions, canUseSettingLimitInfo, ruleCount, categoryCount, definitionCount, typeCount, scopeCount, settingCategoryCount, editorDefinitionCount, workbenchDefinitionCount, bothScopeCount, userScopeCount, definitionsReturned, keyChars, definitionTextChars, valuesReturned, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は設定項目の定義の一覧・取得・形式と件数・定義の項目・型・分類・数値・文字列・選択肢・真偽値の制約・指定できる範囲とワークスペース境界・操作の頻度と応答の検証・無効化と終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、現在値・パス・本文や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは113件

### Changed

- 設定制限まわりの上限（一覧・定義・制約・範囲・頻度・終了・片付け・分離の規則と分類の件数・型・範囲・分類の件数・一覧・キー・定義文・選択肢の上限・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/setting-limit-info.ts` へ集約し、設定定義・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。設定項目の定義の参照で使う一覧・定義文・選択肢の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.101.0`・拡張API `~1.93.0` / `1.93.x` へ追随

## [1.100.0] - 2026-12-25

### Changed

- UIをVS Code寄りに改善（#109）。タイトルバーを薄くして中央検索（Ctrl+P）とアイコンボタンにし、アクティビティバーを文字略称からアイコン表示へ変えて設定を下部へ固定、ソース管理へ変更件数バッジを追加。問題・タスク・ターミナルをサイドバーから下部パネル（Ctrl+Jで開閉、Ctrl+`でターミナル、Ctrl+Shift+Mで問題）へ移し、パネル高さとサイドバー幅をドラッグでリサイズ可能にした。タブへファイルアイコンを追加し、未保存ドットと閉じるボタンをVS Codeと同じく重ねて表示、タブ下にパンくずを追加。ステータスバーへブランチ・変更件数とエラー／警告件数・インデント幅を表示し、「Close Tab」ボタンを廃止。コマンドパレットとクイックオープンを画面を暗くするオーバーレイから上部クイック入力へ変更。拡張通知を拡張パネル内表示から右下トーストへ移し、パネルを開いていなくても表示されるようにした。ウェルカム画面をStart／Keyboard Shortcutsの2カラムにし、配色を青みのある独自テーマからVS Code Dark Modernのグレー基調（ライトもLight Modern寄り）へ変更、Monaco側の色も追随。互換判定の情報の例を本体 `1.100.0` へ追随（拡張APIは `1.92.0` のまま）

## [1.99.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.92.0`）: `workbench.languageLimitInfo` 権限に対応する言語制限の情報の追随APIを追加。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だった対応言語・ファイル種別・判定側を新権限・名前空間で補う判断とし、対応言語の参照（`workbench.languages`）とは分離した。`touwa.languageLimitInfo.getAll(options?)` は拡張の言語制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.languageLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.languageLimitInfo.getSelf()` はこの拡張自身の言語の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseLanguages, canUseLanguageLimitInfo, ruleCount, categoryCount, languageCount, fileTypeCount, syntaxHighlightingCount, languageServerCount, debuggableCount, languagesReturned, languageIdChars, pathChars, detections, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は対応言語の一覧と取得・ファイル種別の一覧と取得・ファイル名からの判定・強調と言語サーバーとデバッグ対応・操作の頻度と応答の検証・無効化と終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、パス・本文や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは112件

### Changed

- 言語制限まわりの上限（対応言語・ファイル種別・判定・対応・頻度・終了・片付け・分離の規則と分類の件数・対応言語とファイル種別と対応の件数・一覧とIDとパスと判定の上限・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/language-limit-info.ts` へ集約し、対応言語・ファイル種別・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。対応言語の参照で使う一覧・ID・パス・判定の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.99.0`・拡張API `~1.92.0` / `1.92.x` へ追随

## [1.98.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.91.0`）: `workbench.workbenchOperationLimitInfo` 権限に対応するワークベンチ操作制限の情報の追随APIを追加。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だったワークベンチ操作側を新権限・名前空間で補う判断とし、ワークベンチ操作の情報（`workbench.workbenchOperationInfo`）とは分離した。`touwa.workbenchOperationLimitInfo.getAll(options?)` は拡張のワークベンチ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.workbenchOperationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.workbenchOperationLimitInfo.getSelf()` はこの拡張自身のワークベンチ操作の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseWorkbenchOperationInfo, canUseWorkbenchOperationLimitInfo, ruleCount, categoryCount, workbenchOperationInfoRuleCount, canUseCommands, canUseSettings, canUseTerminals, canUseTasks, canUseDebug, canUseGit, canUseSearch, canUseProblems, canUseWorkspace, operationCount, builtinCommandCount, commandIdChars, settingKeyChars, terminalsReturned, runningTasksPerExtension, gitLogMax, searchResultsMax, problemsReturned, workspaceRootEntriesMax, pathChars, maxPosition, operationCountInWindow, operationRemainingInWindow, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は本体コマンドと本体設定・ターミナルとタスク・デバッグとGitと問題・検索とワークスペース・操作の頻度と応答の検証・無効化と終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、コマンド名・パス・本文や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは111件

### Changed

- ワークベンチ操作制限まわりの上限（コマンド・設定・ターミナル・タスク・デバッグ・Git・問題・検索・ワークスペース・頻度・終了・片付け・分離の規則と分類とワークベンチ操作の情報の規則の件数・操作と本体コマンドの種類・各操作の件数と文字数と位置・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/workbench-operation-limit-info.ts` へ集約し、ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。ワークベンチ操作の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.98.0`・拡張API `~1.91.0` / `1.91.x` へ追随

## [1.97.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.90.0`）: `workbench.editorOperationLimitInfo` 権限に対応するエディタ操作制限の情報の追随APIを追加。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だったエディタ操作側を新権限・名前空間で補う判断とし、エディタ操作の情報（`workbench.editorOperationInfo`）とは分離した。`touwa.editorOperationLimitInfo.getAll(options?)` は拡張のエディタ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.editorOperationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.editorOperationLimitInfo.getSelf()` はこの拡張自身のエディタ操作の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseEditorOperationInfo, canUseEditorOperationLimitInfo, ruleCount, categoryCount, editorOperationInfoRuleCount, canUseEditor, canUseTabs, pendingRequestCount, pendingRequestRemaining, editorOperationCount, textChars, maxPosition, pathChars, languageIdChars, pendingRequestsPerExtension, requestsPerWindow, requestWindowMs, requestTimeoutMs, operationsPerWindow, operationWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は操作対象・ワークスペース・現在のエディタの取得と結果検証・書き込む文字列と範囲・保存を行わないこと・選択範囲と指定行の表示・同時応答待ちと頻度と応答待ち上限・無効化・終了時の片付け・権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、相対パス・本文・選択内容や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは110件

### Changed

- エディタ操作制限まわりの上限（対象・取得・編集・選択・表示・要求・終了・片付け・分離の規則と分類とエディタ操作の情報の規則の件数・操作の種類・文字列と位置とパスと言語IDの上限・同時応答待ちと頻度と応答待ち時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/editor-operation-limit-info.ts` へ集約し、エディタ操作・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。エディタ操作の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.97.0`・拡張API `~1.90.0` / `1.90.x` へ追随

## [1.96.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.89.0`）: `workbench.displayLimitInfo` 権限に対応する表示制限の情報の追随APIを追加。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だった表示系を新権限・名前空間で補う判断とし、表示の情報（`workbench.displayInfo`）とは分離した。`touwa.displayLimitInfo.getAll(options?)` は拡張の表示制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.displayLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.displayLimitInfo.getSelf()` はこの拡張自身の表示の参照可否・件数・上限 `{ scope, ready, running, hasWorkspace, canUseDisplayInfo, canUseDisplayLimitInfo, ruleCount, categoryCount, surfaceCount, canUseNotifications, canUseOutput, canUseStatusBar, canUseQuickPick, canUseInputBox, canUseProgress, canUseTreeView, canUseWebview, pendingNotificationCount, pendingNotificationRemaining, outputChannelCount, outputChannelRemaining, statusBarItemCount, statusBarItemRemaining, pendingQuickPickCount, pendingInputBoxCount, progressItemCount, progressItemRemaining, treeViewCount, treeViewRemaining, webviewPanelCount, webviewPanelRemaining, notificationMessageChars, notificationActions, notificationActionTitleChars, pendingNotificationsPerExtension, notificationTimeoutMs, outputChannelsPerExtension, outputNameChars, outputAppendChars, outputRetainedChars, statusBarItemsPerExtension, statusBarTextChars, statusBarTooltipChars, quickPickItems, quickPickLabelChars, quickPickDescriptionChars, quickPickDetailChars, quickPickPlaceHolderChars, quickPickValueChars, quickPickTimeoutMs, inputBoxPromptChars, inputBoxPlaceHolderChars, inputBoxInitialValueChars, inputBoxResultChars, inputBoxTimeoutMs, progressItemsPerExtension, progressTitleChars, progressMessageChars, treeViewsPerExtension, treeTitleChars, treeItems, treeDepth, treeLabelChars, treeDescriptionChars, treeTooltipChars, treeCommandArgs, treeCommandArgChars, webviewPanelsPerExtension, webviewTitleChars, webviewHtmlChars, webviewMessageChars, webviewMessageDepth, webviewMessageKeys, webviewMessagesPerWindow, webviewMessageWindowMs, registeredCommandCount, capabilityCount }` を返す。規則は通知の本文とボタン・同時表示と期限、出力チャンネルと本文、ツリービューと項目、Webview パネルとメッセージ、ステータスバー項目、クイックピック候補と応答待ち、入力ボックスの文字と応答待ち、進捗表示の上限、無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、表示本文・候補・入力値や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは109件

### Changed

- 表示制限まわりの上限（通知・出力・ツリービュー・Webview・ステータスバー・クイックピック・入力ボックス・進捗・終了・片付け・分離の規則と分類と表示系の件数・各表示系の件数と文字数と時間と深さ・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/display-limit-info.ts` へ集約し、表示系・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。表示の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.96.0`・拡張API `~1.89.0` / `1.89.x` へ追随

## [1.95.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.88.0`）: `workbench.themeIconLimitInfo` 権限に対応するテーマ・アイコン制限の情報の追随APIを追加。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だったテーマ・アイコン側を新権限・名前空間で補う判断とし、テーマ・アイコンの情報（`workbench.themeIconInfo`）とは分離した。`touwa.themeIconLimitInfo.getAll(options?)` は拡張のテーマ・アイコン制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.themeIconLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.themeIconLimitInfo.getSelf()` はこの拡張自身のテーマ・アイコンの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseThemeIconInfo, canUseThemeIconLimitInfo, ruleCount, categoryCount, canRegisterColorThemes, canRegisterIconThemes, colorThemeRegistrationCount, colorThemeCount, colorThemeRegistrationRemaining, colorThemeRemaining, iconThemeRegistrationCount, iconThemeCount, iconThemeRegistrationRemaining, iconThemeRemaining, iconCount, builtinColorThemeCount, builtinIconThemeCount, builtinColorThemes, builtinIconThemes, colorSchemeValues, monacoBaseValues, themeRegistrationsPerExtension, themesPerRegistration, themesPerExtension, themeIdChars, themeLabelChars, themeColorKeys, requiredThemeColorKeys, editorColorKeys, tokenColorsPerTheme, tokenChars, fontStyleValues, iconThemeRegistrationsPerExtension, iconThemesPerRegistration, iconThemesPerExtension, iconsPerTheme, iconIdChars, iconLabelChars, iconGlyphCodePoints, iconAssociations, iconExtensionChars, iconFileNameChars, defaultIconsPerKind, resourceFields, registeredCommandCount, capabilityCount }` を返す。規則はテーマの id と label・配色の向きと土台・画面色・エディタ色・トークン色の上限、アイコンテーマとアイコンの id と label・グリフと色・対応付け・既定アイコンとフォルダーの上限、登録件数の上限・登録の破棄と所有、名前空間化・同じ拡張内での重なり、無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、テーマ・アイコンの id・表示名・色・グリフ・対応付けや他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは108件

### Changed

- テーマ・アイコン制限まわりの上限（テーマ・アイコン・登録・競合・終了・片付け・分離の規則と分類の件数・組み込みテーマの件数・登録回数と登録件数と合計件数・id と label と token と拡張子とファイル名の文字数・許可キーと必須キーとトークン色とアイコンと対応付けの件数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/theme-icon-limit-info.ts` へ集約し、テーマ・アイコン・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。テーマ・アイコンの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.95.0`・拡張API `~1.88.0` / `1.88.x` へ追随

## [1.94.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.87.0`）: `workbench.keybindingSnippetLimitInfo` 権限に対応するキーバインド・スニペット制限の情報の追随APIを追加。既存の情報APIと制限情報APIを棚卸しし、制限情報APIが未整備だったキーバインド・スニペット側を新権限・名前空間で補う判断とし、キーバインド・スニペットの情報（`workbench.keybindingSnippetInfo`）とは分離した。`touwa.keybindingSnippetLimitInfo.getAll(options?)` は拡張のキーバインド・スニペット制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.keybindingSnippetLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.keybindingSnippetLimitInfo.getSelf()` はこの拡張自身のキーバインド・スニペットの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseKeybindingSnippetInfo, canUseKeybindingSnippetLimitInfo, ruleCount, categoryCount, canRegisterKeybindings, canRegisterSnippets, canRegisterCommands, declaredCommandCount, keybindingRegistrationCount, keybindingCount, keybindingRegistrationRemaining, keybindingRemaining, snippetRegistrationCount, snippetCount, snippetRegistrationRemaining, snippetRemaining, builtinKeybindingCount, builtinKeybindings, keybindingRegistrationsPerExtension, keybindingsPerRegistration, keybindingsPerExtension, keybindingKeyChars, keybindingKeyParts, keybindingWhenValues, keybindingArgs, keybindingArgChars, snippetRegistrationsPerExtension, snippetsPerRegistration, snippetsPerExtension, snippetLanguagesPerRegistration, snippetLabelChars, snippetPrefixChars, snippetBodyChars, snippetDescriptionChars, snippetDetailChars, registeredCommandCount, capabilityCount }` を返す。規則はキーの形式と長さの上限・修飾キーと有効な場面の上限・宣言済みコマンドだけ結び付けられること・引数の上限、対象言語・prefix と label・本文・説明と補足の上限、登録件数の上限・登録の破棄と所有・Main 側での再検証、本体キーとの競合・同じ拡張内での重なり、無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、キー・コマンドID・引数の値・prefix・本文や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは107件

### Changed

- キーバインド・スニペット制限まわりの上限（キーバインド・スニペット・登録・競合・終了・片付け・分離の規則と分類の件数・本体キーの件数・登録回数と登録件数と合計件数・キーと引数と prefix と label と本文と説明と補足の文字数・キーの要素数と when の値と対象言語の件数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/keybinding-snippet-limit-info.ts` へ集約し、キーバインド・スニペット・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。キーバインド・スニペットの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.94.0`・拡張API `~1.87.0` / `1.87.x` へ追随

## [1.93.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.86.0`）: `workbench.commandLimitInfo` 権限に対応するコマンド制限の情報の追随APIを追加。ターミナル制限の情報は拡張API `1.74.0` で実装済みのため重複させず、未整備だったコマンド側を新権限・名前空間で補う判断とし、コマンドの情報（`workbench.commandInfo`）とは分離した。`touwa.commandLimitInfo.getAll(options?)` は拡張のコマンド制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.commandLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.commandLimitInfo.getSelf()` はこの拡張自身のコマンドの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseCommandInfo, canUseCommandLimitInfo, ruleCount, categoryCount, canRegisterCommands, canExecuteWorkbenchCommands, unregisteredCommandCount, workbenchCommandCount, declaredCommands, statusBarCommandChars, workbenchCommands, workbenchCommandIdChars, invokeTimeoutMs, keybindingArgs, keybindingArgChars, treeCommandArgs, treeCommandArgChars, notificationActions, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則はマニフェストでの宣言の上限・宣言済みコマンドだけ登録できること・ステータスバー項目のコマンド指定の上限、ハンドラーの登録・二重登録の拒否と破棄・Main 側での再検証、登録済みコマンドの実行・実行のタイムアウト上限・本体コマンドの許可リストの上限・実行契機での再検証、キーバインドとツリービュー項目の引数の上限・通知ボタンのコマンドの上限、無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、コマンド名・表示名・引数や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは106件

### Changed

- コマンド制限まわりの上限（コマンドまわりの規則・分類・宣言と登録と実行と引数と終了・片付けと分離の件数・宣言できるコマンドと本体コマンドと引数と通知ボタンの件数・コマンドIDと引数の文字数・実行結果の待ち時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/command-limit-info.ts` へ集約し、コマンド・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。コマンドの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.93.0`・拡張API `~1.86.0` / `1.86.x` へ追随

## [1.92.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.85.0`）: `workbench.searchReplaceLimitInfo` 権限に対応する検索・置換制限の情報の追随APIを追加。検索の情報（`workbench.searchInfo`）や検索制限の情報（`workbench.searchLimitInfo`）とは分離した新権限・名前空間とし、置換側の制限を補う判断とした。`touwa.searchReplaceLimitInfo.getAll(options?)` は拡張の検索・置換制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.searchReplaceLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.searchReplaceLimitInfo.getSelf()` はこの拡張自身の検索・置換の参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseSearchInfo, canUseSearchLimitInfo, canUseSearchReplaceLimitInfo, ruleCount, categoryCount, canSearch, canWorkbenchSearch, canUseEditor, recentSearchCount, pendingRequestCount, queryChars, globPatternChars, resultsDefault, resultsMax, lineChars, searchesPerWindow, searchWindowMs, filesScanned, matchesCollected, fileBytes, walkDepth, skippedDirCount, replacementTextChars, maxPosition, pathChars, pendingRequestsPerExtension, requestsPerWindow, requestWindowMs, requestTimeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は検索文字列・オプションと正規表現・glob と相対パターンの上限、置換文字列・置き換える範囲・現在のエディタだけが対象で一括置換の経路が無いこと・保存を行わないこと、ワークスペース必須・除外規則・大きなファイルと走査の上限、結果の件数と形・一致行の切り捨て、検索・置換と参照の頻度・一覧とIDの入力検証、権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、検索語・置換文字列・ファイルパスや他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは105件

### Changed

- 検索・置換制限まわりの上限（検索・置換・対象範囲・結果・要求・分離の規則と分類の件数・検索文字列と glob パターンと一致行と置換文字列の文字数・結果の件数・走査と一致収集の件数・ファイルの大きさと走査の深さ・除外フォルダーの件数・位置と相対パスの上限・同時応答待ちと要求頻度と応答待ち時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/search-replace-limit-info.ts` へ集約し、検索・エディタ操作・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。検索の情報と検索制限の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.92.0`・拡張API `~1.85.0` / `1.85.x` へ追随

## [1.91.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.84.0`）: `workbench.tabWorkspaceLimitInfo` 権限に対応するワークスペース・ファイル制限の情報の追随APIを追加。タブ・ワークスペースの情報（`workbench.tabWorkspaceInfo`）とは分離した新権限・名前空間とし、重複ではなく制限側を補う判断とした。`touwa.tabWorkspaceLimitInfo.getAll(options?)` は拡張のワークスペース・ファイル制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.tabWorkspaceLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.tabWorkspaceLimitInfo.getSelf()` はこの拡張自身のワークスペース・ファイルの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTabWorkspaceInfo, canUseTabWorkspaceLimitInfo, ruleCount, categoryCount, canUseTabs, canUseWorkspace, pendingRequestCount, tabOperationCount, tabsReturned, pathChars, languageIdChars, maxGroupIndex, maxPosition, workspaceNameChars, workspaceRootEntriesDefault, workspaceRootEntriesMax, workspaceExtensionsReturned, workspaceTopDirectoriesReturned, pendingRequestsPerExtension, requestsPerWindow, requestWindowMs, requestTimeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は開いているタブの一覧・切り替え・状態の表し方・タブを閉じる経路が無いこと、ワークスペースファイルを開くこと・開いた後の移動位置・開いているファイルの扱い、ワークスペース必須・概要の上限・切り替わり時の扱い、同時応答待ち・要求頻度・応答待ち上限と応答の検証、無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、ファイルパス・内容・ワークスペース名や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは104件

### Changed

- ワークスペース・ファイル制限まわりの上限（タブ・ワークスペースまわりの規則・分類・タブとファイルを開くこととワークスペースと要求と無効化と分離の件数・返すタブの件数・相対パスと言語IDとワークスペース名の文字数・グループ番号と位置の最大値・ワークスペース概要の件数・同時応答待ちと要求頻度と応答待ち時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/tab-workspace-limit-info.ts` へ集約し、タブ・ワークスペース・エディタ・タブ操作・ワークベンチ操作・権限カタログの正本と同じ値を参照するよう統一。タブ・ワークスペースの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.91.0`・拡張API `~1.84.0` / `1.84.x` へ追随

## [1.90.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.83.0`）: `workbench.configurationSecretsLimitInfo` 権限に対応する設定・シークレット制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力・通知・進捗・クイックピック・入力ボックス・ステータスバー・ツリービュー・Webviewの制限情報）で次に来る設定・シークレット側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、設定・シークレットの情報（`workbench.configurationSecretsInfo`）とは分離した。`touwa.configurationSecretsLimitInfo.getAll(options?)` は拡張の設定・シークレット制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.configurationSecretsLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.configurationSecretsLimitInfo.getSelf()` はこの拡張自身の設定・シークレットの参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseConfigurationSecretsInfo, canUseConfigurationSecretsLimitInfo, ruleCount, categoryCount, canUseConfiguration, canUseSecrets, storageAvailable, cipherAvailable, configurationCount, secretCount, keyChars, configurationEntries, configurationValueChars, configurationDepth, configurationKeysPerLevel, secretEntries, secretValueChars, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は設定の件数上限・節とキーの結合の上限・設定の取得と既定値・設定の更新・削除と頻度上限、シークレットの件数上限・暗号化できない環境では拒否・シークレットの保存と取得・シークレットの削除、設定値の大きさの上限・設定値の形の上限・シークレット値の大きさの上限、キーの形式の上限・予約キーと空の節の拒否、永続化と無効化・終了時の扱い、権限ごとの分離と参照のみ・所有の分離と Main 側の検証で、設定値・シークレット値・キーや他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは103件

### Changed

- 設定・シークレット制限まわりの上限（設定・シークレットまわりの規則・分類・設定とシークレットと値とキーと永続化と分離の件数・キーの文字数・設定とシークレットの件数・設定値とシークレット値の文字数・深さ・階層ごとの要素数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/configuration-secrets-limit-info.ts` へ集約し、設定・シークレット・保存系・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。設定・シークレットの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.90.0`・拡張API `~1.83.0` / `1.83.x` へ追随

## [1.89.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.82.0`）: `workbench.webviewLimitInfo` 権限に対応するWebview制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力・通知・進捗・クイックピック・入力ボックス・ステータスバー・ツリービューの制限情報）で次に来るWebview側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、Webviewの情報（`workbench.webviewInfo`）とは分離した。`touwa.webviewLimitInfo.getAll(options?)` は拡張のWebview制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.webviewLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.webviewLimitInfo.getSelf()` はこの拡張自身のWebviewの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseWebviewInfo, canUseWebviewLimitInfo, ruleCount, categoryCount, canCreateWebviewPanel, panelCount, visibleCount, totalDocumentChars, panelsPerExtension, titleChars, htmlChars, messageChars, messageDepth, messageKeys, messageKeyChars, messagesPerWindow, messageWindowMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則はパネルの上限・パネルの作成・パネルの更新、タイトルの上限・HTML の上限と組み立て・文書の隔離、メッセージの形・メッセージの大きさの上限・受信メッセージの頻度上限、所有ウィンドウへの配信・表示・非表示の切り替え、パネルの破棄・無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離・Main 側の検証で、タイトル・HTML本文・メッセージ本文や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは102件

### Changed

- Webview制限まわりの上限（Webviewまわりの規則・分類・パネルと文書とメッセージと配信と終了・片付けと分離の件数・パネルの件数・タイトルとHTMLとメッセージの文字数・深さ・キー数・頻度・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/webview-limit-info.ts` へ集約し、Webview・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。Webviewの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.89.0`・拡張API `~1.82.0` / `1.82.x` へ追随

## [1.88.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.81.0`）: `workbench.treeViewLimitInfo` 権限に対応するツリービュー制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力・通知・進捗・クイックピック・入力ボックス・ステータスバーの制限情報）で次に来るツリービュー側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、ツリービューの情報（`workbench.treeViewInfo`）とは分離した。`touwa.treeViewLimitInfo.getAll(options?)` は拡張のツリービュー制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.treeViewLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.treeViewLimitInfo.getSelf()` はこの拡張自身のツリービューの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTreeViewInfo, canUseTreeViewLimitInfo, ruleCount, categoryCount, canCreateTreeView, viewCount, visibleCount, totalItemCount, commandItemCount, maxDepth, viewsPerExtension, titleChars, items, depth, labelChars, descriptionChars, tooltipChars, commandArgs, commandArgChars, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則はビューの上限・ビューの作成・ビューの更新、項目の上限・入れ子の深さと展開・項目の表示文字列の上限、宣言済みコマンドだけ指定可・コマンド引数の上限と保持・クリックでの実行、所有ウィンドウへの配信・表示・非表示の切り替え、ビューの破棄・無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離・Main 側の検証で、タイトル・項目名・説明・ツールチップ・コマンド名・引数や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは101件

### Changed

- ツリービュー制限まわりの上限（ツリービューまわりの規則・分類・ビューと項目とコマンドと配信と終了・片付けと分離の件数・ビューと項目の件数・深さ・タイトルとラベルと説明とツールチップと引数の文字数・引数の個数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/treeview-limit-info.ts` へ集約し、ツリービュー・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。ツリービューの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.88.0`・拡張API `~1.81.0` / `1.81.x` へ追随

### Fixed

- ワークスペース未オープン時の表示の粗を修正: Source Control／Problems／Tasks／Terminal が英語の生IPCエラー（`Error invoking remote method ... No workspace is open.`）を赤文字表示していたのを、IPCを呼ばず「フォルダーを開く」案内表示に変更（Explorer／Search も同じ案内に統一）。画面表示用エラーメッセージはIPCの生接頭辞を取り除き、ワークスペース未オープンは日本語の案内へ寄せる
- Source Controlのボタン（更新／フェッチ／プル／プッシュ）の文字が縦に折り返して崩れる問題を修正: ボタンは折り返さず、ペインヘッダーは折り返して次行へ回す。アクティビティバーの Extensions アイコンが Explorer と同じ `EX` だったのを `XT` へ変更

## [1.87.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.80.0`）: `workbench.statusBarLimitInfo` 権限に対応するステータスバー制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力・通知・進捗・クイックピック・入力ボックスの制限情報）で次に来るステータスバー側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、ステータスバーの情報（`workbench.statusBarInfo`）とは分離した。`touwa.statusBarLimitInfo.getAll(options?)` は拡張のステータスバー制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.statusBarLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.statusBarLimitInfo.getSelf()` はこの拡張自身のステータスバーの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseStatusBarInfo, canUseStatusBarLimitInfo, ruleCount, categoryCount, canCreateStatusBarItem, itemCount, visibleCount, commandItemCount, itemsPerExtension, textChars, tooltipChars, commandChars, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は項目の上限・項目の作成・項目の更新、表示文字列の上限・ツールチップの上限・空表示の扱い、宣言済みコマンドだけ指定可・コマンド名の上限・クリックでの実行、所有ウィンドウへの配信・表示・非表示の切り替え、項目の破棄・無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離・Main 側の検証で、表示文字列・ツールチップ・コマンド名や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは100件

### Changed

- ステータスバー制限まわりの上限（ステータスバーまわりの規則・分類・項目と表示とコマンドと配信と終了・片付けと分離の件数・項目件数・表示文字列とツールチップとコマンド名の文字数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/statusbar-limit-info.ts` へ集約し、ステータスバー・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。ステータスバーの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.87.0`・拡張API `~1.80.0` / `1.80.x` へ追随

## [1.86.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.79.0`）: `workbench.inputBoxLimitInfo` 権限に対応する入力ボックス制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力・通知・進捗・クイックピックの制限情報）で次に来る入力ボックス側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、入力ボックスの情報（`workbench.inputBoxInfo`）とは分離した。`touwa.inputBoxLimitInfo.getAll(options?)` は拡張の入力ボックス制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.inputBoxLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.inputBoxLimitInfo.getSelf()` はこの拡張自身の入力ボックスの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseInputBoxInfo, canUseInputBoxLimitInfo, ruleCount, categoryCount, canShowInputBox, pendingCount, pendingPassword, promptChars, placeHolderChars, initialValueChars, resultChars, pendingPerWindow, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は案内文の上限・プレースホルダーの上限・初期値の上限、パスワード指定・入力結果の秘匿、入力結果の上限・空入力の扱い・結果の返し方、所有ウィンドウへの配信・モーダルの同時表示の上限、入力待ちの上限・キャンセルの扱い・無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離・利用できない環境で、案内文・初期値・入力結果や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは99件

### Changed

- 入力ボックス制限まわりの上限（入力ボックスまわりの規則・分類・案内文とパスワードと結果と配信と終了・片付けと分離の件数・案内文とプレースホルダーと初期値と入力結果の文字数・同時表示の件数・入力待ちの時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/inputbox-limit-info.ts` へ集約し、入力ボックス・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。入力ボックスの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.86.0`・拡張API `~1.79.0` / `1.79.x` へ追随
- README・CONTRIBUTING・SECURITY を英日二本立てにした（英語 `README.md` 等／日本語 `*.ja.md`、冒頭に言語切替リンク）。`docs/` 入口（`docs/README.md` / `docs/README.ja.md`）も追加。陳腐化しやすい版数・テスト件数表記を README から外し、拡張API版の照合（verify-dist）は英語表記へ追随

### Fixed

- 実機で本文が真っ黒になる不具合の修正: sandbox有効時のpreloadはESM importを使えないのに、preloadがESM（`preload.mjs`）で出力されていたため実機で読み込めず、`window.touwa` が無いままAppの初期化で例外になり画面が消えていた。preloadの出力をCommonJS（`preload.cjs`）へ変更し、main側の参照も追随。あわせて起動失敗を無言の真っ黒画面にしないため、preload・読み込み失敗のログ記録と、ブリッジ欠落・初期化例外時のエラー表示（エラーバウンダリ）を追加。verify-electron／verify-distにpreloadがCommonJSであることの検査を追加し再発を防ぐ
- 開発依存（electron-builder配下）の脆弱性対応: `tar` 7.5.24→8.2.0、`minimatch` 9.0.9 / 10.2.6→11.0.22、`semver` 7.7.4→7.8.6 を `package.json` のスコープ付き `overrides`（app-builder-lib / @electron/universal / node-gyp 配下のみ）で固定。本番依存に脆弱性はなく、対象はいずれもビルド時のみの間接依存。OSV照会で脆弱性0件を確認
- Releaseワークフローの失敗修正: 上記の `tar` 8系固定が、ストリーム展開APIの変更により `node-gyp` 12系のNodeヘッダ展開（`extract needs input or file`）と非互換で、`npm ci` 中の `node-pty` ビルドが失敗していた。`overrides` を `node-gyp` 自体の13系固定（`tar` 8系へ正式対応）へ差し替え、ワークフローのNodeを22.24.0へ更新。旧タグへの手動実行（workflow_dispatch）時は、チェックアウト後に同じ固定を当てるステップを追加し、既存リリースへのインストーラー・AppImage添付を補完できるようにした。脆弱性はOSV照会で0件を維持
- CI・互換性まわりの抜け穴修正: CIをWindows＋Ubuntuマトリクス化し失敗時の診断注釈・ログartifact・ビルド成果物検証（verify-dist）を追加、定期CIにNode 24を追加、lockfile更新PRは作成前に検証を実行、リリースはタグ形式・版一致の事前検証と添付物欠落検知（fail_on_unmatched_files＋最終確認ジョブ）・チェックサムのLF統一を実施。設定ファイルは未知キー・不正値をキー単位で読み飛ばして警告し書き込み時に保持（前方互換）、BOM付きJSONを設定・マニフェスト・タスク・デバッグ・拡張保存・有効化保存で受理。拡張のバージョン範囲は部分版（`^1`、`>=1.2` 等）・演算子の空白・`v`接頭辞・`!=`・プレリリース版を受理し、`apiVersion`未指定の従来形式は拡張API 2.0以降で互換なし、権限の追加版より古い版を許す宣言には警告を表示。マニフェストの重複宣言を排除しpublisher形式とcapabilities型を検証、不正な互換宣言は一覧から消さず互換なしで表示。非UTF-8ファイルは置換文字で開かず明示エラー（UTF-16 BOMは読み取り）、検索のCRLF行末・`.GIT`保護・除外フォルダーの大小文字を是正。タスク／デバッグ構成の取得失敗時に前回一覧を保持し、拡張の並行起動・設定と有効化保存の並行書き込みを直列化、有効化保存は原子化＋バックアップ復旧。パッケージ版LSPはasarUnpack＋同梱実行ファイルで起動。tsconfigに`erasableSyntaxOnly`を追加し、ドキュメントの拡張API版表記を現行版へ是正

## [1.85.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.78.0`）: `workbench.quickPickLimitInfo` 権限に対応するクイックピック制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力・通知・進捗の制限情報）で次に来るクイックピック側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、クイックピックの情報（`workbench.quickPickInfo`）とは分離した。`touwa.quickPickLimitInfo.getAll(options?)` は拡張のクイックピック制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.quickPickLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.quickPickLimitInfo.getSelf()` はこの拡張自身のクイックピックの表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseQuickPickInfo, canUseQuickPickLimitInfo, ruleCount, categoryCount, canShowQuickPick, pendingCount, pendingItemCount, canPickMany, items, labelChars, descriptionChars, detailChars, placeHolderChars, valueChars, pendingPerWindow, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は候補件数の上限・表示名の上限・value の上限と保持、説明の上限・詳細の上限・プレースホルダーの上限、複数選択の指定・選択結果の添字・結果の返し方、所有ウィンドウへの配信・モーダルの同時表示の上限、選択待ちの上限・キャンセルの扱い・無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離で、タイトル・項目や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは98件

### Changed

- クイックピック制限まわりの上限（クイックピックまわりの規則・分類・候補と文字列と選択と配信と終了・片付けと分離の件数・候補の件数・表示名と説明と詳細とプレースホルダーと value の文字数・同時表示の件数・選択待ちの時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/quickpick-limit-info.ts` へ集約し、クイックピック・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。クイックピックの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.85.0`・拡張API `~1.78.0` / `1.78.x` へ追随

## [1.84.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.77.0`）: `workbench.progressLimitInfo` 権限に対応する進捗制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力・通知の制限情報）で次に来る進捗側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、進捗の情報（`workbench.progressInfo`）とは分離した。`touwa.progressLimitInfo.getAll(options?)` は拡張の進捗制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.progressLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.progressLimitInfo.getSelf()` はこの拡張自身の進捗の表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseProgressInfo, canUseProgressLimitInfo, ruleCount, categoryCount, canReportProgress, activeCount, cancellableCount, cancelledCount, determinateCount, itemsPerExtension, titleChars, messageChars, percentMax, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は同時表示の上限・タイトルの上限・キャンセル可否の指定、メッセージの上限・増加量の範囲・割合の上限と不定、キャンセルの受け付け範囲・キャンセルトークン・キャンセルは1回だけ、所有ウィンドウへの配信・配信失敗時の扱い、タスク終了時の扱い・無効化・終了時の片付け・操作できる範囲、権限ごとの分離と参照のみ・所有の分離で、タイトル・メッセージや他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは97件

### Changed

- 進捗制限まわりの上限（進捗まわりの規則・分類・開始と報告とキャンセルと配信と終了・片付けと分離の件数・同時表示の件数・タイトルとメッセージの文字数・割合の上限・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/progress-limit-info.ts` へ集約し、進捗・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。進捗の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.84.0`・拡張API `~1.77.0` / `1.77.x` へ追随

## [1.83.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.76.0`）: `workbench.notificationLimitInfo` 権限に対応する通知制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナル・出力の制限情報）で次に来る通知側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、通知の情報（`workbench.notificationInfo`）とは分離した。`touwa.notificationLimitInfo.getAll(options?)` は拡張の通知制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.notificationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.notificationLimitInfo.getSelf()` はこの拡張自身の通知の表示・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseNotificationInfo, canUseNotificationLimitInfo, ruleCount, categoryCount, canNotify, pendingCount, pendingActionCount, messageChars, actions, actionTitleChars, pendingPerExtension, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は本文の上限・重要度の種類・ボタンなし通知の扱い、ボタンの個数上限・ボタン表示名の上限・ボタンで実行できるコマンド、同時表示の上限・時間切れの扱い・結果の返し方、所有ウィンドウへの配信・配信失敗時の扱い、確定は1回だけ・無効化・終了時の片付け・選択の受け付け範囲、権限ごとの分離と参照のみ・所有の分離で、本文・ボタン表示名や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは96件

### Changed

- 通知制限まわりの上限（通知まわりの規則・分類・本文とボタンと待機と配信と確定・片付けと分離の件数・本文とボタン表示名の文字数・ボタンの個数・同時表示の件数・時間切れの時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/notification-limit-info.ts` へ集約し、通知・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。通知の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.83.0`・拡張API `~1.76.0` / `1.76.x` へ追随

## [1.82.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.75.0`）: `workbench.outputLimitInfo` 権限に対応する出力制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行・ターミナルの制限情報）で次に来る出力側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、出力の情報（`workbench.outputInfo`）とは分離した。`touwa.outputLimitInfo.getAll(options?)` は拡張の出力制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.outputLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.outputLimitInfo.getSelf()` はこの拡張自身の出力の書き込み・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseOutputInfo, canUseOutputLimitInfo, ruleCount, categoryCount, canWriteOutput, channelCount, visibleCount, retainedChars, channelsPerExtension, nameChars, appendChars, retainedCharsPerChannel, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は出力チャンネルの作成件数上限・チャンネル名の上限・拡張ごとの分離、1回の書き込み量の上限・改行の付与・制御文字の除去、保持量の上限・切り詰めの形・消去の扱い、表示と非表示・所有ウィンドウへの配信・読み戻しの不可、破棄できる範囲・無効化・終了時の片付け、権限ごとの分離と参照のみ・所有の分離で、本文・チャンネル名や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは95件

### Changed

- 出力制限まわりの上限（出力まわりの規則・分類・作成と書き込みと保持と表示と破棄・片付けと分離の件数・チャンネルの件数・名前と書き込みと保持の文字数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/output-limit-info.ts` へ集約し、出力・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。出力の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.82.0`・拡張API `~1.75.0` / `1.75.x` へ追随

## [1.81.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.74.0`）: `workbench.terminalLimitInfo` 権限に対応するターミナル制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行・デバッグ実行の制限情報）で次に来るターミナル側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、ターミナルの情報（`workbench.terminalInfo`）とは分離した。`touwa.terminalLimitInfo.getAll(options?)` は拡張のターミナル制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.terminalLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.terminalLimitInfo.getSelf()` はこの拡張自身のターミナルの作成・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTerminalInfo, canUseTerminalLimitInfo, ruleCount, categoryCount, canCreateTerminal, canReadTerminals, terminalCount, ptyCount, pipeCount, terminalsPerExtension, sendTextChars, killGraceMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則はターミナルの作成件数上限・名前の上限・ワークスペースと作業場所、アプリが選ぶシェル・pty と pipe の実行形・指定できない項目、送信文字列の上限・改行の付与・書き込み量の上限、出力の記録上限・状態参照の上限、破棄できる範囲・終了の扱いと猶予・ターミナルの大きさ、所有の分離・権限ごとの分離と参照のみで、出力・入力や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは94件

### Changed

- ターミナル制限まわりの上限（ターミナルまわりの規則・分類・作成とシェルと入力と出力と終了・破棄と分離の件数・ターミナルと状態参照とログの件数・名前と送信文字列と書き込みとIDとシェル名とログの文字数・列数と行数の既定と上限・終了猶予の時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/terminal-limit-info.ts` へ集約し、ターミナル・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。ターミナルの情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.81.0`・拡張API `~1.74.0` / `1.74.x` へ追随

## [1.80.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.73.0`）: `workbench.debugExecutionLimitInfo` 権限に対応するデバッグ実行制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断・タスク実行の制限情報）で次に来るデバッグ実行側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、デバッグ実行の情報（`workbench.debugExecutionInfo`）とは分離した。`touwa.debugExecutionLimitInfo.getAll(options?)` は拡張のデバッグ実行制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.debugExecutionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.debugExecutionLimitInfo.getSelf()` はこの拡張自身のデバッグの開始・提供・参照可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseDebugExecutionInfo, canUseDebugExecutionLimitInfo, ruleCount, categoryCount, canStartDebugging, canProvideConfigurations, canReadSession, providerCount, providedConfigurationCount, debugging, providersPerExtension, providedConfigurationsTotal, breakpoints, dapRequestTimeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則はデバッグ構成プロバイダーの件数上限・種類・提供構成の取得頻度と応答待ち、提供構成の件数上限・表示名と指定文字列の上限・対象ファイルの形と境界・指定できない項目、ワークスペースアダプターの定義上限・アダプターの launch 上限、アプリが決める後端と実行形・開始直前の再検証・接続と要求の待ち時間上限・停止できる範囲と同時実行、ブレークポイントの上限・フレームと変数の参照上限、権限ごとの分離と参照のみで、コマンド文字列・引数の値・変数の値・出力や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは93件

### Changed

- デバッグ実行制限まわりの上限（デバッグ実行まわりの規則・分類・プロバイダーと定義とアダプターと実行と状態参照と分離の件数・プロバイダーと提供構成とアダプターと引数と拡張子と launch キーとブレークポイントとフレームと変数とスタックの件数・表示名と説明と対象パスとアダプター id と引数と launch と理由とフレーム名の文字数・行番号の上限・接続と要求と猶予と切断の時間・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/debug-execution-limit-info.ts` へ集約し、デバッグ実行・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。デバッグ実行の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.80.0`・拡張API `~1.73.0` / `1.73.x` へ追随

## [1.79.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.72.0`）: `workbench.taskExecutionLimitInfo` 権限に対応するタスク実行制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能・診断の制限情報）で次に来るタスク実行側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、タスク実行の情報（`workbench.taskExecutionInfo`）とは分離した。`touwa.taskExecutionLimitInfo.getAll(options?)` は拡張のタスク実行制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.taskExecutionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.taskExecutionLimitInfo.getSelf()` はこの拡張自身のタスクの提供・実行可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseTaskExecutionInfo, canUseTaskExecutionLimitInfo, ruleCount, categoryCount, canProvideTasks, canRunWorkbenchTasks, providerCount, providedTaskCount, runningProvidedTaskCount, runningWorkbenchTaskCount, lastResultCount, providersPerExtension, providedTasksTotal, runningWorkbenchTasksPerExtension, timeoutMs, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則はタスクプロバイダーの件数上限・種類・提供タスクの取得頻度と応答待ち、タスク定義の件数上限・表示名と指定文字列の上限・対象ファイルの形と境界・引数の上限と指定できない項目、アプリが決める実行形・実行直前の再検証・実行の待ち時間上限・停止できる範囲、出力の保持上限・拡張へ返す直近結果の上限、ワークスペースタスクの同時実行上限・同じタスクの重複実行、権限ごとの分離と参照のみで、コマンド文字列・引数の値・出力や他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは92件

### Changed

- タスク実行制限まわりの上限（タスク実行まわりの規則・分類・プロバイダーと定義と実行と出力と同時実行と分離の件数・プロバイダーと提供タスクとワークスペースタスクと引数の件数・表示名と説明とラベルとスクリプト名と対象パスと引数の文字数・同時実行件数・実行と応答待ちと猶予の時間・出力の保持量と返却文字数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/task-execution-limit-info.ts` へ集約し、タスク実行・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。タスク実行の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.79.0`・拡張API `~1.72.0` / `1.72.x` へ追随

## [1.78.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.71.0`）: `workbench.diagnosticLimitInfo` 権限に対応する診断制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索・言語機能の制限情報）で次に来る診断側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、診断の情報（`workbench.diagnosticInfo`）とは分離した。`touwa.diagnosticLimitInfo.getAll(options?)` は拡張の診断制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.diagnosticLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.diagnosticLimitInfo.getSelf()` はこの拡張自身の診断の表示可否・件数・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseDiagnosticInfo, canUseDiagnosticLimitInfo, ruleCount, categoryCount, canPublishDiagnostics, collectionCount, diagnosticCount, maxDiagnosticsInCollection, errorCount, warningCount, informationCount, hintCount, collectionsPerExtension, diagnosticsPerCollection, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は診断コレクションの件数上限・名前・作成と寿命、診断の件数上限・1件の形・操作、重要度の種類・既定値、位置の既定値と上限・範囲の順序、message・source・code の上限、対象パスの形・ワークスペース境界、権限ごとの分離と参照のみで、診断の本文・コレクション名・対象パスや他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは91件

### Changed

- 診断制限まわりの上限（診断まわりの規則・分類・コレクションと診断1件と重要度と位置と文字列と対象パスと分離の件数・コレクションと診断の件数・重要度の種類の件数・コレクション名と message と source と code と相対パスの文字数・行と列の最大値・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/diagnostic-limit-info.ts` へ集約し、診断・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。診断の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.78.0`・拡張API `~1.71.0` / `1.71.x` へ追随

## [1.77.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.70.0`）: `workbench.languageFeatureLimitInfo` 権限に対応する言語機能制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作・検索の制限情報）で次に来る言語機能側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、言語機能の情報（`workbench.languageFeatureInfo`）とは分離した。`touwa.languageFeatureLimitInfo.getAll(options?)` は拡張の言語機能制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.languageFeatureLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.languageFeatureLimitInfo.getSelf()` はこの拡張自身の言語機能の提供可否・件数・上限・直近の要求回数・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseLanguageFeatureInfo, canUseLanguageFeatureLimitInfo, ruleCount, categoryCount, canProvideLanguageFeatures, providerCount, completionProviderCount, hoverProviderCount, definitionProviderCount, recentRequestCount, providersPerExtension, completionItemsTotal, requestsPerWindow, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は提供できる種類・プロバイダーの件数上限・登録と解除、対象言語の指定・補完のトリガー文字、補完候補の件数上限・文字列上限・種類、ホバーの本文上限・範囲、定義位置の件数とパス・範囲、要求で渡す内容・要求と参照の頻度と応答待ち・入力検証、権限ごとの分離と参照のみで、文書本文・絶対パスや他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは90件

### Changed

- 言語機能制限まわりの上限（言語機能まわりの規則・分類・プロバイダーと対象指定と補完とホバーと定義と要求と分離の件数・プロバイダーと対象言語とトリガー文字と補完候補と定義位置の件数・言語IDとトリガー文字と補完候補とホバー本文と単語と現在行と相対パスの文字数・補完候補の種類の件数・行と列の最大値・要求の頻度と時間枠と応答待ち・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/language-feature-limit-info.ts` へ集約し、言語機能・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。言語機能の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.77.0`・拡張API `~1.70.0` / `1.70.x` へ追随

## [1.76.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.69.0`）: `workbench.searchLimitInfo` 権限に対応する検索制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存・ファイル操作の制限情報）で次に来る検索側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、検索の情報（`workbench.searchInfo`）とは分離した。`touwa.searchLimitInfo.getAll(options?)` は拡張の検索制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.searchLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.searchLimitInfo.getSelf()` はこの拡張自身の検索可否・上限・直近の検索回数・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseSearchInfo, canUseSearchLimitInfo, ruleCount, categoryCount, canSearch, canWorkbenchSearch, recentSearchCount, queryChars, resultsMax, searchesPerWindow, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は検索文字列の長さ上限・検索オプション・正規表現の検証、globの書き方と相対パターン・対象の絞り込み、ワークスペース必須・除外規則・大きなファイルとバイナリと走査の上限、結果の件数上限・一致行の切り捨て上限・結果の形と打ち切り表示、検索と参照の頻度と入力検証、本文と場所の分離・権限ごとの分離・参照のみで、検索結果の本文・絶対パスや他の拡張の状態は返さない。参照のみで上限は変更できない。権限カタログは89件

### Changed

- 検索制限まわりの上限（検索まわりの規則・分類・検索文字列とパターンと対象範囲と結果と頻度と分離の件数・検索文字列とパターンの文字数・結果の既定と最大と集める一致の件数・一致行の文字数・本文検索の頻度と時間枠・走査の件数と深さ・対象ファイルのバイト数・除外フォルダーの件数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/search-limit-info.ts` へ集約し、検索・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。検索の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.76.0`・拡張API `~1.69.0` / `1.69.x` へ追随

## [1.75.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.68.0`）: `workbench.fileOperationLimitInfo` 権限に対応するファイル操作制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答・保存の制限情報）で次に来るファイル操作側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、ファイル操作の情報（`workbench.fileOperationInfo`）とは分離した。`touwa.fileOperationLimitInfo.getAll(options?)` は拡張のファイル操作制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.fileOperationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.fileOperationLimitInfo.getSelf()` はこの拡張自身の読み書き可否・上限・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseFileOperationInfo, canUseFileOperationLimitInfo, ruleCount, categoryCount, canRead, canWrite, readFileBytes, writeChars, writeBytes, listFiles, walkDepth, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は相対パス・実体と新規の親確認・ワークスペース必須、既存ファイルのみの読み取り・大きさ上限・UTF-8、書き込みの大きさ上限・原子的な置き換え・UTF-8と保存イベント、一覧の件数と深さの上限・除外規則、参照の頻度と入力検証、本文と場所の分離・権限ごとの分離・参照のみで、絶対パス・本文や他の拡張の状態は返さない。参照のみで境界や上限は変更できない。権限カタログは88件

### Changed

- ファイル操作制限まわりの上限（ファイル操作まわりの規則・分類・境界と読み取りと書き込みと一覧と分離の件数・読み取りのバイト数・書き込みの文字数とバイト数・一覧の件数と深さ・除外フォルダーの件数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/file-operation-limit-info.ts` へ集約し、ファイル操作・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。ファイル操作の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.75.0`・拡張API `~1.68.0` / `1.68.x` へ追随

## [1.74.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.67.0`）: `workbench.storageLimitInfo` 権限に対応する保存制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動・応答の制限情報）で次に来る保存側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、保存の情報（`workbench.storageInfo`）とは分離した。`touwa.storageLimitInfo.getAll(options?)` は拡張の保存制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.storageLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.storageLimitInfo.getSelf()` はこの拡張自身の保存状態・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseStorageInfo, canUseStorageLimitInfo, ruleCount, categoryCount, storageAvailable, cipherAvailable, configurationCount, secretCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は設定の件数・値の大きさと形・キーの形式、秘密情報の件数・大きさとキー・暗号化と削除、保管ファイルの分離と権限・直列化と原子的な置き換え・大きさ、壊れた保管と利用できない環境の扱い、参照の頻度と入力検証、値の分離・権限ごとの分離・参照のみで、キー・値・保管場所や他の拡張の状態は返さない。参照のみで保存条件は変更できない。権限カタログは87件

### Changed

- 保存制限まわりの上限（保存まわりの規則・分類・設定と秘密情報と保管ファイルと分離の件数・キーの文字数・設定の件数と値の文字数と入れ子の深さと階層ごとの要素・秘密情報の件数と値の文字数・保管ファイルの文字数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/storage-limit-info.ts` へ集約し、保存・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。保存の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.74.0`・拡張API `~1.67.0` / `1.67.x` へ追随

## [1.73.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.66.0`）: `workbench.responseLimitInfo` 権限に対応する応答制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離・起動の制限情報）で次に来る応答側は未整備だったため、重複ではなく新権限・名前空間で補う判断とし、応答の情報（`workbench.responseInfo`）とは分離した。`touwa.responseLimitInfo.getAll(options?)` は拡張の応答制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.responseLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.responseLimitInfo.getSelf()` はこの拡張自身の応答待ち状態・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseResponseInfo, canUseResponseLimitInfo, ruleCount, categoryCount, invokeTimeoutMs, pendingInvokeCount, pendingEditorRequestCount, pendingNotificationCount, pendingModalCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則はコマンド実行・プロバイダー・エディター要求とモーダルの待ち時間、同時応答待ち・通知とモーダル・同時実行タスクの上限、ワークベンチ操作・エディター要求・検索と言語要求・提供取得とイベントの頻度、無効化とホスト終了での打ち切り・ワークスペース切替と不正な応答、参照の頻度と入力検証、自身の状態と件数のみ・参照のみで、応答の本文や他の拡張の状態は返さない。参照のみで応答条件は変更できない。権限カタログは86件

### Changed

- 応答制限まわりの上限（応答まわりの規則・分類・待ち時間と同時件数と頻度と打ち切りの件数・実行とプロバイダーとエディター要求とモーダルの待ち時間・同時応答待ちと通知とモーダルと同時実行タスクの上限・操作と要求と検索と言語と提供と監視と Webview の頻度・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/response-limit-info.ts` へ集約し、応答・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。応答の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.73.0`・拡張API `~1.66.0` / `1.66.x` へ追随

## [1.72.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.65.0`）: `workbench.startupLimitInfo` 権限に対応する起動制限の情報の追随APIを追加。既存の制限情報API群の順序（権限・マニフェスト・互換・有効化・隔離の制限情報）で未整備だった起動（startup）側を新権限・名前空間で補う判断とし、有効化（activation）制限の情報とは分離した。`touwa.startupLimitInfo.getAll(options?)` は拡張の起動制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.startupLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.startupLimitInfo.getSelf()` はこの拡張自身の起動状態・宣言・登録・ログの件数 `{ scope, ready, running, hasWorkspace, canUseStartupInfo, canUseStartupLimitInfo, ruleCount, categoryCount, startBlocker, activationTimeoutMs, entryBytes, logCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は検出場所と件数・マニフェストと宣言の上限・有効化済みの保存上限、明示的有効化・互換・未知の権限と入口の起動を止める条件、拡張ごとに1ホスト・最小限の起動環境・入口の上限・activate の待ち時間、ready 前の失敗と異常終了・停止時の猶予とログ上限、参照の頻度と入力検証、自身の状態と件数のみ・参照のみで、入口の場所・本文・環境変数の値・ログ本文や他の拡張の状態は返さない。参照のみで起動条件は変更できない。権限カタログは85件

### Changed

- 起動制限まわりの上限（起動まわりの規則・分類・検出と起動を止める条件と起動と失敗の件数・検出件数・マニフェストと宣言と有効化済み保存と入口の大きさ・activate と失敗と停止の待ち時間・ログの件数と文字数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/startup-limit-info.ts` へ集約し、起動・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。起動の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.72.0`・拡張API `~1.65.0` / `1.65.x` へ追随

## [1.71.0] - 2026-12-25

### Added

- 拡張APIのさらなる拡大（拡張API `1.64.0`）: `workbench.isolationLimitInfo` 権限に対応する隔離制限の情報APIを追加。`touwa.isolationLimitInfo.getAll(options?)` は拡張の隔離制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.isolationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.isolationLimitInfo.getSelf()` はこの拡張自身の隔離の形・宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseIsolationInfo, canUseIsolationLimitInfo, ruleCount, categoryCount, isolationMode, codeGeneration, requireScope, processAccess, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は拡張ごとの子プロセスと最小限の起動環境と入口の上限、vm コンテキストへの閉じ込めとコード生成の無効化、渡すグローバルと require の範囲とタイマーの上限、JSON での受け渡しと権限の二重検証と境界検証と凍結されたAPI面、参照の頻度と入力検証、自身の状態と件数のみ・参照のみで、入口の場所・本文・環境変数の値・ログ本文や他の拡張の状態は返さない。参照のみで隔離の形は変更できない。権限カタログは84件

### Changed

- 隔離制限まわりの上限（隔離まわりの規則・分類・子プロセスとコンテキストとグローバルと受け渡しの件数・入口の大きさ・タイマーの待ち時間・異常時と停止時の終了の猶予・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/isolation-limit-info.ts` へ集約し、隔離・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。隔離の情報で返す一覧と規則IDの上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.71.0`・拡張API `~1.64.0` / `1.64.x` へ追随

## [1.70.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.63.0`）: `workbench.activationLimitInfo` 権限に対応する起動制限の情報APIを追加。`touwa.activationLimitInfo.getAll(options?)` は拡張の起動制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.activationLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.activationLimitInfo.getSelf()` はこの拡張自身の宣言・登録の件数 `{ scope, ready, running, hasWorkspace, canUseActivationInfo, canUseActivationLimitInfo, ruleCount, categoryCount, compatible, activationEventCount, declaredCommandCount, registeredCommandCount, capabilityCount }` を返す。規則は明示的有効化と保存済み有効化と activationEvents の宣言、互換・未知の権限・入口の起動を止める条件、activate と実行の待ち時間、失敗とログ、無効化・停止と片付け、無効・未実行・実行中の状態、参照の頻度と入力検証、自身の件数のみ・参照のみで、宣言した activationEvents・入口の場所・ログ本文・理由文や他の拡張の状態は返さない。参照のみで起動条件は変更できない。権限カタログは83件

### Changed

- 起動制限まわりの上限（有効化まわりの規則・分類・起動契機と起動を止める条件と流れと状態の件数・保存済み有効化と activationEvents と提供コマンドの件数・権限カタログの件数・activate と実行と停止の待ち時間・ログの件数と文字数・参照頻度・一覧と規則IDの上限）を `src/shared/activation-limit-info.ts` へ集約し、有効化・マニフェスト宣言・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。有効化の情報で返す activationEvents の上限もこの正本を参照するよう統一。互換判定の情報の例を本体 `1.70.0`・拡張API `~1.63.0` / `1.63.x` へ追随

## [1.69.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.62.0`）: `workbench.compatibilityLimitInfo` 権限に対応する互換制限の情報APIを追加。`touwa.compatibilityLimitInfo.getAll(options?)` は拡張の互換制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.compatibilityLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.compatibilityLimitInfo.getSelf()` はこの拡張自身の互換要件・理由の件数 `{ scope, ready, running, hasWorkspace, canUseCompatibilityInfo, canUseCompatibilityLimitInfo, ruleCount, categoryCount, targetCount, declaredRequirementCount, issueCount, capabilityCount }` を返す。規則は本体版と拡張API版の照合対象、範囲の長さと節・比較子・受け付ける形、未指定・演算子・解釈できない範囲の判定、互換・従来形式・互換なしの状態と理由の上限、参照の頻度と入力検証、無効化・終了時の片付け、自身の件数のみ・参照のみで、宣言した要件・理由文や他の拡張の状態は返さない。参照のみで判定は変更できない。権限カタログは82件

### Changed

- 互換制限まわりの上限（互換判定の規則・分類・照合対象・範囲の書き方・状態の件数・範囲の文字数・節と比較子の件数・互換要件の文字数・権限カタログの件数・返す理由の件数・参照頻度・一覧と規則IDの上限）を `src/shared/compatibility-limit-info.ts` へ集約し、互換判定・バージョン範囲評価・マニフェスト宣言・権限カタログ・ワークベンチ操作の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.69.0`・拡張API `~1.62.0` / `1.62.x` へ追随

## [1.68.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.61.0`）: `workbench.manifestLimitInfo` 権限に対応する宣言制限の情報APIを追加。`touwa.manifestLimitInfo.getAll(options?)` は拡張の宣言制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.manifestLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.manifestLimitInfo.getSelf()` はこの拡張自身の宣言件数 `{ scope, ready, running, hasWorkspace, canUseManifestInfo, canUseManifestLimitInfo, declarationCount, requiredCount, declaredCount, activationEventCount, commandCount, capabilityCount }` を返す。規則は場所ごとに読むフォルダー・マニフェストの大きさ・JSONと形、名前と版・発行者と表示名・説明文の切り取り、入口コード・起動契機、提供コマンド・権限・互換要件の宣言、参照の頻度と入力検証、無効化・終了時の片付け、自身の件数のみ・参照のみで、宣言した値や他の拡張の状態は返さない。参照のみで宣言は変更できない。権限カタログは81件

### Changed

- 宣言制限まわりの上限（宣言項目・分類・必須の件数・場所ごとのフォルダー・マニフェストと入口の大きさ・名前・発行者・表示名・説明文・互換要件の文字数・起動契機と提供コマンドの件数・権限カタログの件数・参照頻度・一覧と規則IDの上限）を `src/shared/manifest-limit-info.ts` へ集約し、マニフェスト宣言・権限カタログ・隔離・ワークベンチ操作の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.68.0`・拡張API `~1.61.0` / `1.61.x` へ追随

## [1.67.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.60.0`）: `workbench.permissionLimitInfo` 権限に対応する権限制限の情報APIを追加。`touwa.permissionLimitInfo.getAll(options?)` は拡張の権限制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.permissionLimitInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.permissionLimitInfo.getSelf()` はこの拡張自身の宣言件数 `{ scope, ready, running, hasWorkspace, canUsePermissionInfo, canUsePermissionLimitInfo, catalogCount, categoryCount, namespaceCount, workbenchDeclaredCount, otherDeclaredCount, capabilityCount }` を返す。規則は権限カタログの件数・分類・名前空間、マニフェストでの宣言・宣言の形・未知の権限・実行時の付与剥奪不可、権限の二重検証・分離・境界検証・fail-closed、参照の頻度と入力検証、無効化・終了時の片付け、自身の件数のみ・参照のみで、他の拡張の状態は返さない。参照のみで権限の付与・剥奪はできない。権限カタログは80件

### Changed

- 権限制限まわりの上限（カタログ・分類・名前空間・workbench分類の件数・権限IDと説明の文字数・マニフェストの大きさ・参照頻度・一覧と規則IDの上限）を `src/shared/permission-limit-info.ts` へ集約し、権限カタログ・分類・マニフェスト・ワークベンチ操作の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.67.0`・拡張API `~1.60.0` / `1.60.x` へ追随

## [1.66.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.59.0`）: `workbench.workbenchOperationInfo` 権限に対応するワークベンチ操作制限の情報APIを追加。`touwa.workbenchOperationInfo.getAll(options?)` は拡張のワークベンチ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.workbenchOperationInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.workbenchOperationInfo.getSelf()` はこの拡張自身の利用可否 `{ scope, ready, running, hasWorkspace, canUseCommands, canUseSettings, canUseTerminals, canUseTasks, canUseDebug, canUseGit, canUseSearch, canUseProblems, canUseWorkspace, operationCount, builtinCommandCount, capabilityCount }` を返す。規則は本体コマンドの許可リストと引数、本体設定の参照、ターミナル状態、タスクの実行と直近結果・停止、デバッグセッション、Git、本文検索とファイル名検索、問題、ワークスペースの概要と項目、操作の頻度と応答の検証、無効化・終了時の片付け、権限ごとの分離と所有で、本文・絶対パス・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは79件

### Changed

- ワークベンチ操作制限まわりの上限（操作と本体コマンドの件数・コマンドIDと設定キーの文字数・ターミナル・タスク・デバッグ・Git・検索・問題・ワークスペースの件数と文字数・相対パスと位置・操作頻度）を `src/shared/workbench-operation-info.ts` へ集約し、ワークベンチ操作の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.66.0`・拡張API `~1.59.0` / `1.59.x` へ追随

## [1.65.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.58.0`）: `workbench.tabWorkspaceInfo` 権限に対応するタブ・ワークスペース制限の情報APIを追加。`touwa.tabWorkspaceInfo.getAll(options?)` は拡張のタブ・ワークスペース制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.tabWorkspaceInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.tabWorkspaceInfo.getSelf()` はこの拡張自身の要求状況 `{ scope, ready, running, hasWorkspace, canUseTabs, canUseWorkspace, pendingRequestCount, tabOperationCount, capabilityCount }` を返す。規則は開いているタブの一覧・タブの切り替え・タブの状態の表し方・タブを閉じる経路が無いこと、ワークスペースファイルを開くこと・開いた後の移動位置・開いているファイルの扱い、ワークスペース必須・ワークスペース概要の上限・ワークスペース切り替わり時の扱い、同時応答待ち・要求頻度・応答待ち上限と応答の検証、無効化・終了時の片付け、権限ごとの分離と所有で、本文・絶対パス・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは78件

### Changed

- タブ・ワークスペース制限まわりの上限（返すタブ件数・相対パスと言語IDの文字数・グループ番号と位置の最大値・ワークスペース名と概要の件数・同時応答待ち・要求頻度・応答待ち時間）を `src/shared/tab-workspace-info.ts` へ集約し、エディター・タブ操作とワークベンチ操作の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.65.0`・拡張API `~1.58.0` / `1.58.x` へ追随

## [1.64.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.57.0`）: `workbench.editorOperationInfo` 権限に対応するエディタ操作制限の情報APIを追加。`touwa.editorOperationInfo.getAll(options?)` は拡張のエディタ操作制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.editorOperationInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.editorOperationInfo.getSelf()` はこの拡張自身の要求状況 `{ scope, ready, running, hasWorkspace, canUseEditor, canUseTabs, pendingRequestCount, editorOperationCount, capabilityCount }` を返す。規則は現在のエディタだけが対象・ワークスペース必須・ワークスペース切り替わり時の扱い、現在のエディタの取得、書き込む文字列・置き換える範囲・保存は行わないこと、選択範囲の設定・指定行の表示、同時応答待ち・要求頻度・応答待ち上限・応答の検証、無効化・終了時の片付け、権限ごとの分離と所有で、相対パス・本文・選択内容・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは77件

### Changed

- エディタ操作制限まわりの上限（書き込み・選択文字列の文字数・位置の最大値・相対パスと言語IDの文字数・同時応答待ち・要求頻度・応答待ち時間）を `src/shared/editor-operation-info.ts` へ集約し、エディター・タブ操作の正本と同じ値を参照するよう統一。レンダラー側の選択文字列の切り取りも同じ正本を参照するよう統一。互換判定の情報の例を本体 `1.64.0`・拡張API `~1.57.0` / `1.57.x` へ追随

## [1.63.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.56.0`）: `workbench.themeIconInfo` 権限に対応するテーマ・アイコン制限の情報APIを追加。`touwa.themeIconInfo.getAll(options?)` は拡張のテーマ・アイコン制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.themeIconInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.themeIconInfo.getSelf()` はこの拡張自身の登録状況 `{ scope, ready, running, hasWorkspace, canRegisterColorThemes, canRegisterIconThemes, colorThemeRegistrationCount, colorThemeCount, iconThemeRegistrationCount, iconThemeCount, iconCount, builtinColorThemeCount, builtinIconThemeCount, capabilityCount }` を返す。規則はテーマの id と label・配色の向きと土台・画面色・エディタ色・トークン色、アイコンの id と label・グリフと色・対応付け・既定アイコン、登録件数の上限・登録の破棄と所有、名前空間化・同じ拡張内での重なり、無効化・終了時の片付け、権限ごとの分離と所有で、id・表示名・色・グリフ・対応付け・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは76件

### Changed

- テーマ・アイコン制限まわりの上限（登録回数・登録件数・合計件数・id と label の文字数・許可キー数・トークン色とアイコンの件数・グリフと対応付けの上限）と画面色・エディタ色の許可キー・外部リソース指定の一覧を `src/shared/theme-icon-info.ts` へ集約し、Main 側の登録検証も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.63.0`・拡張API `~1.56.0` / `1.56.x` へ追随

## [1.62.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.55.0`）: `workbench.keybindingSnippetInfo` 権限に対応するキーバインド・スニペット制限の情報APIを追加。`touwa.keybindingSnippetInfo.getAll(options?)` は拡張のキーバインド・スニペット制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.keybindingSnippetInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.keybindingSnippetInfo.getSelf()` はこの拡張自身の登録状況 `{ scope, ready, running, hasWorkspace, canRegisterKeybindings, canRegisterSnippets, declaredCommandCount, keybindingRegistrationCount, keybindingCount, snippetRegistrationCount, snippetCount, builtinKeybindingCount, capabilityCount }` を返す。規則はキーの形式・修飾キーの要否・有効な場面・宣言済みコマンドへの結び付け・引数、対象言語・prefix と label・本文・説明と補足、登録件数の上限・登録の破棄と所有、本体キーとの競合・同じ拡張内での重なり、無効化・終了時の片付け、権限ごとの分離と所有で、キー・コマンドID・引数の値・prefix・本文・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは75件

### Changed

- キーバインド・スニペット制限まわりの上限（登録回数・登録件数・合計件数・キーと各項目の文字数・引数の個数と文字数・対象言語数）を `src/shared/keybinding-snippet-info.ts` へ集約し、Main 側の登録検証とコマンド制限の情報も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.62.0`・拡張API `~1.55.0` / `1.55.x` へ追随

## [1.61.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.54.0`）: `workbench.commandInfo` 権限に対応するコマンド制限の情報APIを追加。`touwa.commandInfo.getAll(options?)` は拡張のコマンド制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.commandInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.commandInfo.getSelf()` はこの拡張自身のコマンド状況 `{ scope, ready, running, hasWorkspace, canRegisterCommands, canExecuteWorkbenchCommands, declaredCommandCount, registeredCommandCount, unregisteredCommandCount, workbenchCommandCount, capabilityCount }` を返す。規則はマニフェストでの宣言・宣言済みのみ登録・ステータスバー項目の指定、ハンドラーの登録・二重登録の拒否と破棄・Main 側での再検証、登録済みコマンドの実行・タイムアウト・本体コマンドの許可リスト・実行契機での再検証、キーバインド・ツリービュー項目・通知ボタンの引数、無効化・終了時の片付け、権限ごとの分離と所有で、コマンドID・表示名・引数の値・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは74件

### Changed

- コマンド制限まわりの上限（宣言件数・本体コマンド件数とID長・実行タイムアウト・引数の個数と文字数・通知ボタン数）を `src/shared/command-info.ts` へ集約し、マニフェスト・ワークベンチ・有効化・表示系の正本と同じ値を参照するよう統一。キーバインド引数の上限も同じ正本を参照。互換判定の情報の例を本体 `1.61.0`・拡張API `~1.54.0` / `1.54.x` へ追随

## [1.60.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.53.0`）: `workbench.configurationSecretsInfo` 権限に対応する設定・シークレット制限の情報APIを追加。`touwa.configurationSecretsInfo.getAll(options?)` は拡張の設定・シークレット制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.configurationSecretsInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.configurationSecretsInfo.getSelf()` はこの拡張自身の設定・シークレット状況 `{ scope, ready, running, hasWorkspace, canUseConfiguration, canUseSecrets, storageAvailable, cipherAvailable, configurationCount, secretCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は設定の節・取得・有無とキー一覧・更新と削除、シークレットの取得・保存・削除・暗号化、値の形と大きさ、キーの形式と件数、永続化、権限ごとの分離と所有で、設定値・シークレット値・キー・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは73件

### Changed

- 設定・シークレット制限まわりの上限（キー・件数・値の文字数・深さ・要素数）を `src/shared/configuration-secrets-info.ts` へ集約し、保存系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.60.0`・拡張API `~1.53.0` / `1.53.x` へ追随

## [1.59.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.52.0`）: `workbench.webviewInfo` 権限に対応する Webview 制限の情報APIを追加。`touwa.webviewInfo.getAll(options?)` は拡張の Webview 制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.webviewInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.webviewInfo.getSelf()` はこの拡張自身の Webview 状況 `{ scope, ready, running, hasWorkspace, canCreateWebviewPanel, panelCount, visibleCount, totalDocumentChars, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則はパネルの件数・作成・更新、タイトル・HTML・隔離、メッセージの形・大きさ・頻度、所有ウィンドウへの配信と表示切り替え、破棄と片付け、権限ごとの分離と所有で、タイトル・HTML・メッセージ本文・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは72件

### Changed

- Webview 制限まわりの上限（パネル数・タイトル・HTML・メッセージの文字数・深さ・キー数・キー長・頻度）を `src/shared/webview-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.59.0`・拡張API `~1.52.0` / `1.52.x` へ追随

## [1.58.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.51.0`）: `workbench.treeViewInfo` 権限に対応するツリービュー制限の情報APIを追加。`touwa.treeViewInfo.getAll(options?)` は拡張のツリービュー制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.treeViewInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.treeViewInfo.getSelf()` はこの拡張自身のツリービュー状況 `{ scope, ready, running, hasWorkspace, canCreateTreeView, viewCount, visibleCount, totalItemCount, commandItemCount, maxDepth, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則はビューの件数・作成・更新、項目の件数・深さ・表示文字列、宣言済みコマンドと引数とクリック実行、所有ウィンドウへの配信と表示切り替え、破棄と片付け、権限ごとの分離と所有で、タイトル・ラベル・説明・ツールチップ・コマンド名・引数・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは71件

### Changed

- ツリービュー制限まわりの上限（ビュー数・タイトル・項目数・深さ・ラベル・説明・ツールチップ・コマンド引数）を `src/shared/treeview-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.58.0`・拡張API `~1.51.0` / `1.51.x` へ追随

## [1.57.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.50.0`）: `workbench.statusBarInfo` 権限に対応するステータスバー制限の情報APIを追加。`touwa.statusBarInfo.getAll(options?)` は拡張のステータスバー制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.statusBarInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.statusBarInfo.getSelf()` はこの拡張自身のステータスバー状況 `{ scope, ready, running, hasWorkspace, canCreateStatusBarItem, itemCount, visibleCount, commandItemCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は項目の件数・作成・更新、表示文字列・ツールチップ・空表示、宣言済みコマンドとクリック実行、所有ウィンドウへの配信と表示切り替え、破棄と片付け、権限ごとの分離と所有で、表示文字列・ツールチップ・コマンド名・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは70件

### Changed

- ステータスバー制限まわりの上限（項目数・表示文字列・ツールチップ・コマンド名）を `src/shared/statusbar-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.57.0`・拡張API `~1.50.0` / `1.50.x` へ追随

## [1.56.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.49.0`）: `workbench.inputBoxInfo` 権限に対応する入力ボックス制限の情報APIを追加。`touwa.inputBoxInfo.getAll(options?)` は拡張の入力ボックス制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.inputBoxInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.inputBoxInfo.getSelf()` はこの拡張自身の入力ボックス状況 `{ scope, ready, running, hasWorkspace, canShowInputBox, pendingCount, pendingPassword, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は案内文・プレースホルダー・初期値、パスワード表示と秘匿、入力結果の上限・空・返し方、所有ウィンドウへの配信とモーダル、時間切れ・キャンセル・片付け、権限ごとの分離と所有で、初期値・入力結果・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは69件

### Changed

- 入力ボックス制限まわりの上限（案内文・初期値・入力結果・入力待ち）を `src/shared/inputbox-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.56.0`・拡張API `~1.49.0` / `1.49.x` へ追随

## [1.55.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.48.0`）: `workbench.quickPickInfo` 権限に対応するクイックピック制限の情報APIを追加。`touwa.quickPickInfo.getAll(options?)` は拡張のクイックピック制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.quickPickInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.quickPickInfo.getSelf()` はこの拡張自身のクイックピック状況 `{ scope, ready, running, hasWorkspace, canShowQuickPick, pendingCount, pendingItemCount, canPickMany, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は候補の件数・表示名・value、説明・詳細・プレースホルダー、複数選択・添字・結果、所有ウィンドウへの配信とモーダル、時間切れ・キャンセル・片付け、権限ごとの分離と所有で、候補の表示文字列・value・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは68件

### Changed

- クイックピック制限まわりの上限（候補件数・表示文字列・value・選択待ち）を `src/shared/quickpick-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.55.0`・拡張API `~1.48.0` / `1.48.x` へ追随

## [1.54.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.47.0`）: `workbench.progressInfo` 権限に対応する進捗制限の情報APIを追加。`touwa.progressInfo.getAll(options?)` は拡張の進捗制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.progressInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.progressInfo.getSelf()` はこの拡張自身の進捗状況 `{ scope, ready, running, hasWorkspace, canReportProgress, activeCount, cancellableCount, cancelledCount, determinateCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は開始件数・タイトル・キャンセル可否、メッセージ・増加量・割合、キャンセル要求とトークン、所有ウィンドウへの配信と失敗、終了・片付け・所有、権限ごとの分離と所有で、タイトル・メッセージ・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは67件

### Changed

- 進捗制限まわりの上限（同時表示・タイトル・メッセージ）を `src/shared/progress-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.54.0`・拡張API `~1.47.0` / `1.47.x` へ追随

## [1.53.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.46.0`）: `workbench.notificationInfo` 権限に対応する通知制限の情報APIを追加。`touwa.notificationInfo.getAll(options?)` は拡張の通知制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.notificationInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.notificationInfo.getSelf()` はこの拡張自身の通知状況 `{ scope, ready, running, hasWorkspace, canNotify, pendingCount, pendingActionCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は本文・重要度・ボタンなし通知、ボタンの個数・表示名・コマンド、同時表示・時間切れ・結果、所有ウィンドウへの配信と失敗、確定・片付け・選択受け付け、権限ごとの分離と所有で、本文・ボタン表示名・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは66件

### Changed

- 通知制限まわりの上限（本文・ボタンの個数と表示名・同時表示・時間切れ）を `src/shared/notification-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.53.0`・拡張API `~1.46.0` / `1.46.x` へ追随

## [1.52.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.45.0`）: `workbench.outputInfo` 権限に対応する出力制限の情報APIを追加。`touwa.outputInfo.getAll(options?)` は拡張の出力制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.outputInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.outputInfo.getSelf()` はこの拡張自身の出力状況 `{ scope, ready, running, hasWorkspace, canWriteOutput, channelCount, visibleCount, retainedChars, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は作成の件数・名前・分離、書き込み量・改行・制御文字、保持量・切り詰め・消去、表示・配信・読み戻し不可、破棄と片付け、権限ごとの分離と所有で、本文・チャンネル名・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは65件

### Changed

- 出力制限まわりの上限（作成件数・名前・書き込み量・保持量）を `src/shared/output-info.ts` へ集約し、表示系の正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.52.0`・拡張API `~1.45.0` / `1.45.x` へ追随

## [1.51.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.44.0`）: `workbench.terminalInfo` 権限に対応するターミナル制限の情報APIを追加。`touwa.terminalInfo.getAll(options?)` は拡張のターミナル制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.terminalInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.terminalInfo.getSelf()` はこの拡張自身のターミナル状況 `{ scope, ready, running, hasWorkspace, canCreateTerminal, canReadTerminals, terminalCount, ptyCount, pipeCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は作成の件数・名前・作業場所、シェルの選択・実行形・指定できない項目、送信文字列と書き込み量、出力の記録と状態参照、終了・破棄・大きさ、権限ごとの分離と所有で、出力・入力・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは64件

### Changed

- ターミナル制限まわりの上限（作成件数・名前・送信文字列・書き込み量・大きさ・終了猶予）を `src/shared/terminal-info.ts` へ集約し、Main 側のターミナルも同じ値を参照するよう統一。互換判定の情報の例を本体 `1.51.0`・拡張API `~1.44.0` / `1.44.x` へ追随

## [1.50.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.43.0`）: `workbench.debugExecutionInfo` 権限に対応するデバッグ実行制限の情報APIを追加。`touwa.debugExecutionInfo.getAll(options?)` は拡張のデバッグ実行制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.debugExecutionInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.debugExecutionInfo.getSelf()` はこの拡張自身のデバッグ実行状況 `{ scope, ready, running, hasWorkspace, canStartDebugging, canProvideConfigurations, canReadSession, providerCount, providedConfigurationCount, debugging, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則はプロバイダーの件数・種類・取得、定義の件数・文字列・対象ファイル・指定できない項目、アダプター定義・launch、後端・再検証・待ち時間・停止、ブレークポイント・フレーム・変数、権限ごとの分離と検証で、コマンド文字列・引数の値・変数の値・出力・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは63件

### Changed

- デバッグ実行制限まわりの上限（プロバイダー・提供構成・アダプター・launch・ブレークポイント・フレーム・変数・待ち時間）を `src/shared/debug-execution-info.ts` へ集約し、Main 側のデバッグ実行も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.50.0`・拡張API `~1.43.0` / `1.43.x` へ追随

## [1.49.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.42.0`）: `workbench.taskExecutionInfo` 権限に対応するタスク実行制限の情報APIを追加。`touwa.taskExecutionInfo.getAll(options?)` は拡張のタスク実行制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.taskExecutionInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.taskExecutionInfo.getSelf()` はこの拡張自身のタスク実行状況 `{ scope, ready, running, hasWorkspace, canProvideTasks, canRunWorkbenchTasks, providerCount, providedTaskCount, runningProvidedTaskCount, runningWorkbenchTaskCount, lastResultCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則はプロバイダーの件数・種類・取得、定義の件数・文字列・対象ファイル・引数、実行形・再検証・待ち時間・停止、出力の保持・返却、同時実行・重複実行、権限ごとの分離と検証で、コマンド文字列・引数の値・出力・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは62件

### Changed

- タスク実行制限まわりの上限（プロバイダー・提供タスク・表示名・説明・引数・ワークスペースタスク・待ち時間）を `src/shared/task-execution-info.ts` へ集約し、Main 側のタスク実行も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.49.0`・拡張API `~1.42.0` / `1.42.x` へ追随

## [1.48.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.41.0`）: `workbench.diagnosticInfo` 権限に対応する診断制限の情報APIを追加。`touwa.diagnosticInfo.getAll(options?)` は拡張の診断制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.diagnosticInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.diagnosticInfo.getSelf()` はこの拡張自身の診断状況 `{ scope, ready, running, hasWorkspace, canPublishDiagnostics, collectionCount, diagnosticCount, maxDiagnosticsInCollection, errorCount, warningCount, informationCount, hintCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則はコレクションの件数・名前・寿命、診断の件数・形・操作、重要度の種類・既定値、位置・範囲、message・source・code の文字列、対象パスの形・境界、権限ごとの分離と検証で、コレクション名・診断の本文・対象パス・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは61件

### Changed

- 診断制限まわりの上限（コレクション・診断件数・名前・message・source・code・位置）を `src/shared/diagnostic-info.ts` へ集約し、Main 側の診断も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.48.0`・拡張API `~1.41.0` / `1.41.x` へ追随

## [1.47.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.40.0`）: `workbench.languageFeatureInfo` 権限に対応する言語機能制限の情報APIを追加。`touwa.languageFeatureInfo.getAll(options?)` は拡張の言語機能制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.languageFeatureInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.languageFeatureInfo.getSelf()` はこの拡張自身の提供状況 `{ scope, ready, running, hasWorkspace, canProvideLanguageFeatures, providerCount, completionProviderCount, hoverProviderCount, definitionProviderCount, recentRequestCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則はプロバイダーの種類・件数・登録、対象言語・トリガー文字、補完候補の件数・文字列・種類、ホバーの本文・範囲、定義位置の件数とパス・範囲、要求で渡す内容・頻度・応答待ち、権限ごとの分離と検証で、ワークスペースの場所・文書本文・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは60件

### Changed

- 言語機能制限まわりの上限（プロバイダー・対象言語・トリガー文字・補完・ホバー・定義・要求の内容・頻度・応答待ち）を `src/shared/language-feature-info.ts` へ集約し、Main 側の言語機能も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.47.0`・拡張API `~1.40.0` / `1.40.x` へ追随

## [1.46.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.39.0`）: `workbench.searchInfo` 権限に対応する検索制限の情報APIを追加。`touwa.searchInfo.getAll(options?)` は拡張の検索制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.searchInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.searchInfo.getSelf()` はこの拡張自身の検索可否 `{ scope, ready, running, hasWorkspace, canSearch, canWorkbenchSearch, recentSearchCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は検索文字列の長さ・オプション・正規表現の検証、glob の書き方・相対パターン・対象の絞り込み、ワークスペースの要否・除外規則・大きなファイルとバイナリの除外・走査の件数と深さ、結果の件数上限・一致行の切り捨て・結果の形、本文検索の頻度、権限ごとの分離・Main側での境界検証で、ワークスペースの場所・検索結果の本文・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは59件

### Changed

- 検索制限まわりの上限（検索文字列・結果件数・一致行・頻度・glob・走査件数と深さ・対象ファイルの大きさ）を `src/shared/search-info.ts` へ集約し、Main 側の検索も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.46.0`・拡張API `~1.39.0` / `1.39.x` へ追随

## [1.45.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.38.0`）: `workbench.fileOperationInfo` 権限に対応するファイル操作制限の情報APIを追加。`touwa.fileOperationInfo.getAll(options?)` は拡張のファイル操作制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.fileOperationInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.fileOperationInfo.getSelf()` はこの拡張自身のファイル操作可否 `{ scope, ready, running, hasWorkspace, canRead, canWrite, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は相対パス・シンボリックリンク・新規ファイルの親フォルダー・ワークスペースの要否、読み取りの対象・大きさ・文字コード、書き込みの大きさ・原子的な置き換え・文字コード・保存イベント、一覧の件数と深さ・除外規則、権限ごとの分離・提供していない操作・Main側での境界検証で、ワークスペースの場所・本文・他の拡張の状態は返さない。参照のみで制限は変更できない。権限カタログは58件

### Changed

- ファイル操作制限まわりの上限（読み取り・書き込みの大きさ、一覧の件数と深さ、除外フォルダー）を `src/shared/file-operation-info.ts` へ集約し、Main 側の読み書き・一覧も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.45.0`・拡張API `~1.38.0` / `1.38.x` へ追随

## [1.44.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.37.0`）: `workbench.storageInfo` 権限に対応する保存制限の情報APIを追加。`touwa.storageInfo.getAll(options?)` は拡張の保存制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.storageInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.storageInfo.getSelf()` はこの拡張自身の保存状態 `{ scope, ready, running, storageAvailable, cipherAvailable, configurationCount, secretCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は設定の件数・値の大きさと形・キーの形式、秘密情報の件数・大きさ・暗号化と削除、保管ファイルの分離・権限・直列化と原子的な置き換え・大きさ、値の分離・権限ごとの分離・壊れた保管と利用できない環境の扱いで、キー・値・保管場所・他の拡張の状態は返さない。参照のみで保存条件や上限は変更できない。権限カタログは57件

### Changed

- 保存制限まわりの上限（キー・設定と秘密情報の件数と値・入れ子・保管ファイル）を `src/shared/storage-info.ts` へ集約し、Main 側の保管も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.44.0`・拡張API `~1.37.0` / `1.37.x` へ追随

## [1.43.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.36.0`）: `workbench.responseInfo` 権限に対応する応答制限の情報APIを追加。`touwa.responseInfo.getAll(options?)` は拡張ホストの応答制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.responseInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.responseInfo.getSelf()` はこの拡張自身の応答待ち状態 `{ scope, ready, running, invokeTimeoutMs, pendingInvokeCount, pendingEditorRequestCount, pendingNotificationCount, pendingModalCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則はコマンド実行・プロバイダー・エディター要求・モーダルと通知ボタンの待ち時間、同時応答待ちとモーダルと同時実行タスクの上限、ワークベンチ操作・エディター要求・検索と言語要求・提供取得とイベントの頻度、無効化とホスト終了とワークスペース切替と不正な応答の扱いで、応答の本文・他の拡張の状態は返さない。参照のみで応答条件や上限は変更できない。権限カタログは56件

### Changed

- 応答制限まわりの上限（待ち時間・同時応答待ち・頻度）を `src/shared/response-info.ts` へ集約し、有効化・表示・エディター・ワークベンチの各正本と同じ値を参照し、言語・提供・監視の頻度と待ち時間は Main 側も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.43.0`・拡張API `~1.36.0` / `1.36.x` へ追随

## [1.42.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.35.0`）: `workbench.startupInfo` 権限に対応する起動制限の情報APIを追加。`touwa.startupInfo.getAll(options?)` は拡張ホストの起動制限まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.startupInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.startupInfo.getSelf()` はこの拡張自身の起動状態 `{ scope, ready, running, startBlocker, activationTimeoutMs, entryBytes, logCount, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は検出場所と件数・マニフェストの大きさ・宣言の件数上限・有効化済みの保存上限・明示的有効化・互換判定と未知の権限と入口宣言による起動阻止（fail-closed）・拡張ごとに1ホスト・最小限の起動環境・入口の上限・activate の待ち時間・ready 前の失敗・タイムアウトと異常終了・停止時の猶予・ログ上限で、入口の場所・ログ本文・他の拡張の状態は返さない。参照のみで起動条件や上限は変更できない。権限カタログは55件

### Changed

- 起動制限まわりの上限（検出件数・マニフェストと入口の大きさ・宣言と有効化済みの件数・activate の待ち時間・終了の猶予・ログ上限）を `src/shared/startup-info.ts` へ集約し、有効化・隔離・マニフェスト宣言の各正本と同じ値を参照するよう統一。互換判定の情報の例を本体 `1.42.0`・拡張API `~1.35.0` / `1.35.x` へ追随

## [1.41.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.34.0`）: `workbench.isolationInfo` 権限に対応する隔離の情報APIを追加。`touwa.isolationInfo.getAll(options?)` は拡張ホストの隔離まわりの規則16件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.isolationInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.isolationInfo.getSelf()` はこの拡張自身の隔離状態 `{ scope, ready, running, isolationMode, codeGeneration, requireScope, processAccess, registeredCommandCount, declaredCommandCount, capabilityCount }` を返す。規則は拡張ごとの子プロセス・最小限の起動環境・入口の上限・異常時と停止時の終了・vm コンテキストへの閉じ込め・コード生成の無効化・コンテキスト内で作るAPI・`require` は `'touwa'` だけ・渡すグローバル・`process` と Node API なし・console とタイマーの上限・JSON での受け渡し・権限の二重検証・Main 側の境界検証・凍結されたAPI面で、入口の場所・ログ本文・他の拡張の状態は返さない。参照のみで隔離の形は変更できない。権限カタログは54件

### Changed

- 隔離まわりの上限（入口100万バイト・タイマー最大60秒・起動失敗の終了猶予・deactivate の完了待ち上限）を `src/shared/isolation-info.ts` へ正本化し、ホスト側と Main 側の判定も同じ値を参照するよう統一。互換判定の情報の例を本体 `1.41.0`・拡張API `~1.34.0` / `1.34.x` へ追随

## [1.40.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.33.0`）: `workbench.activationInfo` 権限に対応する有効化の情報APIを追加。`touwa.activationInfo.getAll(options?)` は有効化まわりの規則15件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.activationInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.activationInfo.getSelf()` はこの拡張自身の有効化状態 `{ scope, ready, running, activationEvents, registeredCommandCount, declaredCommandCount, capabilityCount, compatible, compatibilityStatus, startBlocker }` を返す

### Changed

- 有効化まわりの規則と形式を `src/shared/activation-info.ts` へ集約し、起動・実行・停止の待ち時間と保存・ログの上限は Main 側も同じ値を参照するようになった。参照のみで、有効化・無効化はできず、入口の場所・ログ本文・他の拡張の状態は返さず、他の権限とは分離した権限ゲートにした。`activationEvents` の宣言自体では起動しない現行挙動も規則として明記した
- 上限: 一覧は最大100件、IDは64文字、activationEvents は最大32件、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計53個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.39.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.32.0`）: `workbench.compatibilityInfo` 権限に対応する互換判定の情報APIを追加。`touwa.compatibilityInfo.getAll(options?)` は互換判定の規則13件の一覧 `{ rules, truncated, total }`（各項目は `{ id, title, description, category, pattern, examples, limits, fields }`、分類で絞り込み可）を返し、`touwa.compatibilityInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を、`touwa.compatibilityInfo.getSelf()` はこの拡張自身の判定結果 `{ appVersion, extensionApiVersion, engineRequirement, apiVersionRequirement, compatible, status, issues }` を返す

### Changed

- 互換判定の規則と形式を `src/shared/compatibility-info.ts` へ集約し、バージョン範囲の上限は `src/shared/extension-api.ts` の評価側と同じ値を参照するようになった。参照のみで、判定結果や宣言は変更できず、他の拡張の判定結果は返さず、他の権限とは分離した権限ゲートにした。本体版が注入されていない環境では `getSelf()` を参照できない（fail-closed）
- 上限: 一覧は最大100件、IDは64文字、理由は最大8件、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計52個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.38.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.31.0`）: `workbench.manifestInfo` 権限に対応する拡張の宣言の情報APIを追加。`touwa.manifestInfo.getAll(options?)` はマニフェスト宣言11項目の一覧 `{ declarations, truncated, total }`（各項目は `{ id, title, description, category, type, required, pattern, limits, fields, declared, currentCount }`、分類・必須・宣言有無で絞り込み可、`declared` / `currentCount` はこの拡張の宣言状況）を返し、`touwa.manifestInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別／必須別の件数集計を返す

### Changed

- マニフェスト宣言の上限と形式を `src/shared/manifest-info.ts` へ集約し、Main 側のマニフェスト検証も同じ値を参照するようになった。参照のみで、宣言は変更できず、他の権限とは分離した権限ゲートにした
- 上限: 一覧は最大100件、IDは64文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計51個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.37.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.30.0`）: `workbench.permissionInfo` 権限に対応する権限の情報APIを追加。`touwa.permissionInfo.getAll(options?)` は権限カタログ50件の一覧 `{ permissions, truncated, total }`（各項目は `{ id, since, description, category, namespace, declared }`、分類・導入版・宣言有無で絞り込み可、`declared` はこの拡張が宣言しているか）を返し、`touwa.permissionInfo.get(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別／導入版別の件数集計を返す

### Changed

- 権限の分類と形式を `src/shared/permission-info.ts` へ集約し、権限そのものは `src/shared/extension-api.ts` のカタログから生成するようになった。参照のみで、権限の付与・剥奪はできず、他の権限とは分離した権限ゲートにした
- 上限: 一覧は最大100件、IDは64文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計50個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.36.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.29.0`）: `workbench.operationInfo` 権限に対応するワークベンチ操作の情報APIを追加。`touwa.workbenchInfo.getOperations(options?)` は本体コマンドの一覧・実行、本体設定の一覧・1件参照、ターミナル状態、ワークスペースタスクの一覧・実行・停止、デバッグセッション状態、Git 状態・履歴、ワークスペース検索・ファイル名検索、問題の一覧・件数集計、ワークスペース概要・項目参照の17件の一覧 `{ operations, truncated, total }`（各項目は `{ id, title, description, category, capability, methods, limits, fields, currentCount }`、分類で絞り込み可、`currentCount` はこの拡張の現在の関連件数）を返し、`touwa.workbenchInfo.getOperation(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を返す

### Changed

- ワークベンチ操作の上限と形式を `src/shared/workbench-info.ts` へ集約し、Main 側の上限判定も同じ値を参照するようになった。参照のみで、操作はできず、ワークベンチ操作そのものの権限とは分離した権限ゲートにした
- 上限: 一覧は最大100件、IDは64文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計49個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.35.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.28.0`）: `workbench.editorInfo` 権限に対応するエディターとタブの情報APIを追加。`touwa.editorInfo.getOperations(options?)` は現在のエディタの取得・編集・選択範囲の設定・指定行の表示・開いているタブの一覧・タブの切り替え・ワークスペースファイルを開く操作7件の一覧 `{ operations, truncated, total }`（各項目は `{ id, title, description, category, capability, methods, limits, fields, currentCount }`、分類で絞り込み可、`currentCount` はこの拡張の現在の応答待ち件数）を返し、`touwa.editorInfo.getOperation(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を返す

### Changed

- エディター・タブ操作の上限と形式を `src/shared/editor-tab-info.ts` へ集約し、Main 側の上限判定も同じ値を参照するようになった。参照のみで、操作はできず、`editor` / `tabs` の権限とは分離した権限ゲートにした
- 上限: 一覧は最大100件、IDは64文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計48個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.34.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.27.0`）: `workbench.displayInfo` 権限に対応する通知と出力の情報APIを追加。`touwa.display.getSurfaces(options?)` は通知・出力チャンネル・ステータスバー項目・クイックピック・入力ボックス・進捗表示・ツリービュー・Webviewパネルの8件の一覧 `{ surfaces, truncated, total }`（各項目は `{ id, title, description, category, capability, methods, limits, fields, currentCount }`、分類で絞り込み可、`currentCount` はこの拡張の現在の使用件数）を返し、`touwa.display.getSurface(id)` / `getFormat()` / `getCounts()` はIDで1件（未知のIDは `null`）・形式（項目説明・分類の説明と上限）・分類別の件数集計を返す

### Changed

- 表示系の上限と形式を `src/shared/display-info.ts` へ集約し、Main 側の上限判定も同じ値を参照するようになった。参照のみで、表示・変更はできず、通知や出力の権限とは分離した権限ゲートにした
- 上限: 一覧は最大100件、IDは64文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計47個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.33.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.26.0`）: `workbench.settingDefinitions` 権限に対応する設定項目の定義情報APIを追加。`touwa.settings.getDefinitions(options?)` は設定項目7件の定義一覧 `{ definitions, truncated, total }`（各項目は `{ key, title, description, category, type, default, min, max, maxLength, values, pattern, scope, workspaceAllowed }`、分類・範囲・型で絞り込み可）を返し、`touwa.settings.getDefinition(key)` / `getDefinitionFormat()` / `getDefinitionCounts()` はキーで1件（未知のキーは `null`）・定義形式（項目説明・型・範囲・分類の説明と上限）・型／範囲／分類別の件数集計を返す

### Changed

- 設定項目の表示名と説明を設定スキーマ（`src/main/settings/settings-schema.ts`）へ集約し、定義形式の情報は `src/shared/setting-info.ts` が正本になった。参照のみで、現在値の変更はできず、定義情報に現在値は含めない。`workbench.settings` 権限（現在値の参照）とは分離した権限ゲートにした
- 上限: 一覧は最大100件、キーは128文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計46個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.32.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.25.0`）: `workbench.colorThemes` / `workbench.iconThemes` 権限に対応するテーマとアイコンの情報APIを追加。`touwa.themes.getColorThemes(options?)` は組み込み3件と所有ウィンドウで登録済みの拡張分のカラーテーマ一覧 `{ themes, truncated, total }` を返し、`touwa.themes.getColorTheme(id, options?)` / `getColorThemeFormat()` / `getColorThemeCounts()` / `getCurrentColorTheme()` は id（設定保存形・拡張内の名前）で1件の詳細（検証済みの16進色つき）・登録形式（項目説明・配色の向き・Monaco の土台・許可色キーと必須キー・上限）・件数集計・現在選択中のテーマを返す。`touwa.icons.getIconThemes(options?)` は組み込み1件と登録済みの拡張分のファイルアイコンテーマ一覧を返し、`touwa.icons.getIconTheme(id, options?)` / `getIconThemeFormat()` / `getIconThemeCounts()` / `getCurrentIconTheme()` は1件の詳細（アイコンは最大100件）・登録形式と上限・件数集計・現在選択中のテーマを返す

### Changed

- テーマとアイコンの登録形式を `src/shared/theme-icon-info.ts` へ集約した。参照のみで、テーマの選択変更はできず、拡張分は所有ウィンドウで登録済みの分だけを返し、他のウィンドウの分は見せない。現在選択中のテーマは本体設定の実効値から読み、設定経路が無い環境では参照できない（fail-closed）。選択中のテーマが利用できない場合は `available: false` で返す
- 上限: 一覧は最大100件、id は256文字、詳細のアイコンは最大100件、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計45個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.31.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.24.0`）: `workbench.keybindings` / `workbench.snippets` 権限に対応するキー割り当てとスニペットの情報APIを追加。`touwa.keybindings.getAll(options?)` は組み込み17件と所有ウィンドウで登録済みの拡張分のキー割り当て一覧 `{ bindings, truncated, total }` を返し、`touwa.keybindings.get(key, options?)` / `getFormat()` / `getCounts()` はキーで1件・登録形式（修飾キー・`when` の値・項目説明・組み込み一覧）・件数集計を返す。`touwa.snippets.getAll(options?)` は登録済みスニペットの一覧 `{ snippets, truncated, total }`（対象言語で絞り込み可）を返し、`touwa.snippets.getFormat()` / `getCounts()` は登録形式と上限・対象言語別の件数集計を返す

### Changed

- 組み込みキー割り当てを `src/shared/keybinding-snippet-info.ts` へ集約し、本体が使うキーの予約判定も同じ表から作るようにした。参照のみで、拡張分の `args` の値とスニペット本文は返さず（件数・文字数・タブストップの有無だけ）、実行もできない。拡張分は所有ウィンドウで登録済みの分だけを返し、他のウィンドウの分は見せない
- 上限: 一覧は最大100件、キーは64文字、対象言語は64文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計43個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.30.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.23.0`）: `workbench.taskDefinitions` / `workbench.debugConfigurations` 権限に対応するデバッグとタスクの情報APIを追加。`touwa.tasks.getDefinitionTypes(options?)` はタスク定義の対応形式（workspace / npm / node / python）の一覧 `{ types, truncated, total, definitionFile, fileFields }` を返し、`touwa.tasks.getDefinitions(options?)` / `getDefinition(label, options?)` / `getDefinitionCounts()` はタスク定義の一覧・1件・件数集計を返す。`touwa.debug.getConfigurationTypes(options?)` はデバッグ構成の対応形式（node / python / go / adapter）の一覧を返し、`touwa.debug.getAdapters(options?)` / `getAdapter(id, options?)` は内蔵カタログ（検出有無つき）とワークスペース定義のアダプター一覧・1件を、`touwa.debug.getConfigurations(options?)` / `getConfigurationCounts()` はデバッグ構成の一覧・件数集計を返す

### Changed

- タスク定義・デバッグ構成の対応形式を `src/shared/run-configuration-info.ts` へ集約した。参照のみで、コマンド文字列・引数の値・環境変数・作業フォルダー・対象ファイル・スクリプト名・アダプター id は返さず、実行・開始もできない。拡張提供分は所有ウィンドウで取得済みの分だけを返し、他のウィンドウの分は見せない。ワークスペースが切り替わっていたら一覧・件数を参照しない
- 上限: 一覧は最大100件、ラベルは100文字、アダプター id は64文字、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）。権限は計41個
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.29.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.22.0`）: `workbench.languages` 権限に対応する言語とファイル種別の情報APIを追加。`touwa.languages.getAll(options?)` は対応言語の一覧 `{ languages, truncated, total }`（各項目は `{ id, displayName, aliases, fileType, extensions, fileNames, syntaxHighlighting, languageServer, languageServerLanguageIds, debuggableExtensions, fallback }`、`maxResults` 最大100件）を返し、`touwa.languages.get(id)` / `isSupported(id)` は言語ID・別名から1件または対応有無を返す。`touwa.languages.getFileTypes(options?)` / `getFileType(id)` はファイル種別の一覧または1件を返し、`touwa.languages.detect(path)` / `detectMany(paths)` はファイル名またはパスから `{ fileName, extension, languageId, displayName, fileType, matchedBy, known, syntaxHighlighting, languageServerLanguageId, debuggable }` を判定する

### Changed

- 対応言語とファイル種別の対応表を `src/shared/language-info.ts` へ集約し、エディタ表示・言語サーバー判定・拡張APIが同じ表を使うようにした。判定はファイル名の拡張子だけに基づく参照のみで、本文・実ファイルは読まず、絶対パスはファイル名だけを返す。未知の拡張子は `plaintext` / `unknown`、`.tsx` / `.jsx` の言語サーバー用IDは `typescriptreact` / `javascriptreact` として分ける
- 上限: 一覧は最大100件、言語ID・ファイル種別IDは64文字、判定するパスは1024文字、まとめて判定は1〜100件、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.28.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.21.0`）: `workbench.extensions` 権限に対応する拡張と本体の情報APIを追加。`touwa.extensions.getSelf()` は拡張自身の公開情報 `{ id, name, displayName, version, description, publisher, scope, capabilities, commands, activationEvents, engineRequirement, apiVersionRequirement, compatibilityStatus, isSelf, running, ready, registeredCommandCount }` を返し、`touwa.extensions.getAppInfo()` は本体の `{ name, version, extensionApiVersion, capabilities }`（権限カタログつき）を返す。`touwa.extensions.getEnabled(options?)` は所有ウィンドウで有効な拡張の一覧 `{ extensions, truncated, total }`（`maxResults` 最大100件）を返し、`touwa.extensions.get(id, options?)` は1件を返す（無い・同IDが複数ある場合は `null`）

### Changed

- 参照のみで、有効化・無効化・他拡張のコマンド実行は拡張からできない。他拡張の設定値・秘密情報・フォルダー・入口・ログは返さず、他のウィンドウの拡張も見せない。本体版は IPC から注入し、未注入環境では本体情報を参照できない（fail-closed）
- 上限: 有効な拡張は最大100件、IDは256文字、説明などは1024文字まで、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.27.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.20.0`）: `workbench.workspace` 権限に対応するワークスペース参照APIを追加。`touwa.workspace.getInfo(options?)` は `{ name, rootEntries, rootEntriesTruncated, rootFileCount, rootDirectoryCount, fileCount, filesTruncated, maxDepth, extensions, topLevelDirectories }`（`rootEntries` の各項目は `{ name, relativePath, kind, size, mtimeMs }`、`extensions` は拡張子なしを空文字として件数順、`maxDepth` はルート直下を0）を返し、`maxEntries` でルート項目の上限を指定できる。`touwa.workspace.getEntry(relativePath)` は項目1件を返し、存在しない・ワークスペース外を指す場合は区別せず `null` を返す

### Changed

- ワークスペースの参照は既存の一覧経路（ワークスペース境界検証・除外規則・件数上限）を通し、絶対パスと本文は返さない。隠しファイルは含めず、ファイル集計は `node_modules` 等の除外フォルダーを除く。参照のみで、作成・変更・削除は拡張からできない。ワークスペースが切り替わっていたら参照しない
- 上限: フォルダー名・項目名は256文字、ルート項目は既定100件・最大200件、拡張子と最上位フォルダーの集計は各最大50件、ファイル集計は走査上限2000件で `filesTruncated` が立つ。操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.26.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.19.0`）: `workbench.search` 権限に対応するワークスペース検索APIを追加。`touwa.search.search(query, options?)` は `{ matches, truncated, filesSearched, filesMatched }`（各項目は `{ relativePath, line, column, lineText }`）を返し、`caseSensitive` / `regex` / `wholeWord` / `includePattern` / `excludePattern` / `maxResults` を指定できる。`touwa.search.findFiles(pattern, maxResults?)` は `{ files, truncated }` を返す
- `workbench.problems` 権限に対応する問題参照APIを追加。`touwa.problems.getAll(options?)` は所有ウィンドウの問題（tsc・言語サーバー・同じ所有ウィンドウの拡張の診断）`{ problems, truncated, total }`（各項目は `{ relativePath, line, column, endLine, endColumn, severity, message, source, code }`）を重要度順に返し、`severity` / `source` / `relativePath` / `maxResults` で絞り込める。`touwa.problems.getCounts()` は `{ total, bySeverity, bySource }` を返す

### Changed

- 検索は既存の検索・一覧経路（ワークスペース境界検証・除外規則・件数上限）を通し、置換は拡張からできない。問題は参照のみで、絶対パス・不正な位置・未知の重要度は落とし、メッセージ・発生元・コードは上限で切る。他のウィンドウの問題は見せず、ワークスペースが切り替わっていたら検索・参照しない。tsc・言語サーバーの問題は所有ウィンドウごとに控え、ワークスペース切替で捨てる
- 上限: 検索文字列は200文字、結果は最大500件、一致行は512文字、検索は10秒に10回まで。問題は最大500件、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.25.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.18.0`）: `workbench.debug` 権限に対応するデバッグセッション状態APIを追加。`touwa.debug.getSession()` は所有ウィンドウのセッション状態 `{ active, backend, status, reason, relativePath, ownedByExtension, frames, framesTruncated }`（`frames` は一時停止中のみ、各項目は `{ name, relativePath, line, column }`、最大50件）を返す。変数の値や出力は含めない
- `workbench.git` 権限に対応するGit参照APIを追加。`touwa.git.getStatus()` は `{ isRepository, branch, upstream, ahead, behind, entries, truncated }`（各項目は `{ relativePath, originalPath, indexStatus, worktreeStatus, kind }`、最大200件）を返し、`touwa.git.getLog(limit?)` は履歴 `{ commits }`（各項目は `{ hash, shortHash, subject, authorName, authorTime }`、既定20件・最大50件）を返す。メールアドレスは含めない

### Changed

- Gitは参照のみで、ステージ・アンステージ・破棄・コミット・フェッチ・プル・プッシュなどの書き込みは拡張からできない。パスはワークスペース内の相対パスだけを返し、ワークスペース外を指す項目は落として `truncated` を立てる。他のウィンドウが所有するデバッグセッションは見せず、ワークスペースが切り替わっていたら参照しない
- 上限: フレームは最大50件、Gitの変更は最大200件、履歴は最大50件、操作は拡張ごとに10秒100回まで（ワークベンチ操作と共通）
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.24.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.17.0`）: `workbench.terminals` 権限に対応するターミナル状態APIを追加。`touwa.window.getTerminals()` は所有ウィンドウのターミナル一覧 `{ terminals, truncated }`（各項目は `{ id, name, shell, mode, source, ownedByExtension, running }`、最大50件）を返す。出力や入力は含めない
- `workbench.tasks` 権限に対応するワークスペースタスクAPIを追加。`touwa.tasks.getTasks()` は `.touwa/tasks.json` のタスク一覧 `{ tasks, error }`（各項目は `{ label, running, lastResult }`）を返し、`touwa.tasks.runTask(label)` はラベル指定で実行を開始して `{ label, started, running }` を返し、`touwa.tasks.stopTask(label)` は自分が開始したタスクだけを止めて `{ label, stopped, running }` を返す。完了結果は一覧の `lastResult` で参照できる

### Changed

- タスクの `command` / `args` / `cwd` は拡張へ渡さず、拡張はコマンド文字列も指定できない。定義は実行直前に読み直し、既存のタスク実行経路（`shell: false`、引数配列、ワークスペース境界検証）を通す。利用者や他の拡張が開始したタスクは止められない。ワークスペースが切り替わっていたら参照・実行・停止しない
- 上限: ターミナル一覧は最大50件、タスクラベルは100文字まで、結果の標準出力・標準エラーは各1万文字まで、同時に実行できるワークスペースタスクは拡張ごとに最大4件、操作は拡張ごとに10秒100回まで。無効化・ホスト終了で自分が開始したタスクは止まる
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.23.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.16.0`）: `workbench.commands` 権限に対応する本体コマンドAPIを追加。`touwa.commands.getCommands()` は実行できる本体コマンドの一覧 `{ id, title, shortcut }` を返し、`touwa.commands.executeCommand(commandId)` は所有ウィンドウで実行して `{ applied, command }` を返す（対象が無ければ `applied: false`）
- `workbench.settings` 権限に対応する本体設定の参照APIを追加。`touwa.settings.getAll()` は本体設定の実効値を返し、`touwa.settings.get(key)` は1件を `{ key, value }` で返す。参照のみで変更はできない

### Changed

- 実行できる本体コマンドは表示切り替えなど安全なものだけ（クイックオープン・行へ移動・分割・サイドバー切替・各パネル表示）に絞り、保存・タブを閉じる・フォルダーを開く・テーマ変更などファイルや設定を変えるものは含まない。一覧外のコマンドは Main 側と所有ウィンドウ側の両方で拒否し、引数は渡せない。ワークスペースが切り替わっていたら実行・参照しない
- 本体設定は既知のキーだけを通してスキーマで検証し、未知のキーは拒否する。上限: コマンドIDは64文字、設定キーは128文字まで、操作は拡張ごとに10秒100回・同時応答待ち4件・応答5秒まで（エディタ操作と共通）。無効化・ホスト終了で応答待ちは打ち切る
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.22.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.15.0`）: `tabs` 権限に対応するタブとワークスペース操作APIを追加。`touwa.window.getOpenTabs()` は開いているタブの一覧 `{ tabs, truncated }`（各タブは `{ relativePath, languageId, isDirty, isActive, groupIndex, tabIndex }`、最大200件）を返し、`touwa.window.activateTab(relativePath)` は指定したタブへ切り替え、`touwa.window.openWorkspaceFile(relativePath, { line?, column? })` はワークスペース内のファイルを開く（既に開いていればそのタブへ切り替え、`line` / `column` 指定時はその位置へ移動）。どちらも `{ applied, tab }` を返し、対象が無い場合は `applied: false`

### Changed

- タブ操作の対象は所有ウィンドウのタブだけで、ワークスペースが切り替わっていたら操作しない。一覧は相対パス・言語ID・未保存／アクティブ状態・位置だけで、本文や絶対パスは拡張へ渡さない。開くファイルはワークスペース内の実在ファイルだけで、Main 側で相対パスの形と境界（シンボリックリンク経由の外向きを含む）を確かめてから所有ウィンドウへ要求し、読み込みは既存の境界検証を通る経路で行う。絶対パス・`..`・制御文字を含むパスは拒否する
- 上限: 一覧は最大200件、パスは1024文字まで、操作は拡張ごとに10秒100回・同時応答待ち4件・応答5秒まで（エディタ操作と共通）。無効化・ホスト終了で応答待ちは打ち切る。タブを閉じる・並び替える・分割する操作は含まない
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.21.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.14.0`）: `editor` 権限に対応するエディタ操作APIを追加。`touwa.window.getActiveTextEditor()` は現在開いているエディタの `{ relativePath, languageId, lineCount, isDirty, selection }`（`selection` は `{ startLine, startColumn, endLine, endColumn, text, textTruncated }`、対象が無ければ `null`）を返し、`touwa.window.editActiveTextEditor({ text, range? })` は選択範囲（`range` 指定時はその範囲）を置換する（空文字で削除）。`touwa.window.setEditorSelection(range)` で選択範囲を設定し、`touwa.window.revealEditorLine(line)` で指定行を表示する。いずれも `{ applied, selection }` を返し、対象エディタが無い場合は `applied: false`

### Changed

- エディタ操作の対象は所有ウィンドウで現在開いているエディタだけで、ワークスペースが切り替わっていたら操作しない。編集はタブの内容への反映までで、ファイルへの保存は利用者の保存操作（既存のワークスペース境界検証を通る経路）に委ねる。本文全体や絶対パスは拡張へ渡さず、選択範囲の文字列は10万文字で切って `textTruncated` を立てる
- 上限: 書き込む文字列は10万文字まで（NUL 不可）、範囲の行・列は1始まりで開始が終了以下、操作は拡張ごとに10秒100回・同時応答待ち4件・応答5秒まで。無効化・ホスト終了で応答待ちは打ち切る
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.20.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.13.0`）: `themes` 権限に対応する `touwa.window.registerColorThemes(themes)` を追加。テーマは `{ id, label, colorScheme?, monacoBase?, colors, editorColors?, tokenColors? }` で、`colors` は画面全体とエディタの色（`background` / `text` / `accent` / `editorBackground` / `editorForeground` は必須）、`editorColors` は許可した Monaco の色キー、`tokenColors` は `{ token, foreground?, background?, fontStyle? }` を指定する。登録は Promise で返り、解決値の `dispose()` で解除できる。設定パネルとコマンドパレットから選択でき、エディタと画面全体へ即時反映される。拡張パネルには登録状況を表示
- `icons` 権限に対応する `touwa.window.registerFileIconThemes(themes)` を追加。テーマは `{ id, label, icons }` で、各アイコンは `{ id, label?, glyph, color?, extensions?, fileNames?, languages?, folder?, defaultFile?, defaultFolder? }`。アイコンは短い文字列グリフとしてエクスプローラーへ表示され、ファイル名・複合拡張子・言語ID・フォルダー名で照合する（既定ファイル／フォルダーも指定可）。設定パネルとコマンドパレットから選択できる
- 設定 `workbench.iconTheme` を追加し、`workbench.colorTheme` と合わせて拡張テーマの名前空間つき id（`extension:<scope>:<拡張ID>:<テーマID>`）を保存できるようにした。どちらもユーザー設定専用で、選択中の拡張が無効な間は組み込み表示へ戻り、再び有効化すると選択が反映される（保存値は消えない）

### Changed

- 色は16進表記（`#RGB` / `#RGBA` / `#RRGGBB` / `#RRGGBBAA`）だけを受け付け、許可していない色キー・未知のフィールド・CSS／URL／パス／SVG／画像などの外部リソース指定は拒否する。アイコンも画像ファイルではなく検証済みの短いグリフ（8文字まで、HTML等に使える記号は不可）と16進の色だけを受け付ける
- 上限: カラーテーマ／アイコンテーマ登録は拡張ごとに各最大4個・1登録20件・合計各50件、トークン色はテーマごとに最大100件、アイコンはテーマごとに最大200件、関連付けは各50件まで。テーマIDとアイコン関連付けの重なりは拒否する。無効化・ホスト終了でどちらも消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.19.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.12.0`）: `snippets` 権限に対応する `touwa.languages.registerSnippets(selector, snippets)` を追加。`selector` は言語IDの文字列・`{ language }`・その配列（`"*"` は全言語）で、`snippets` は `{ label?, prefix?, body, description?, detail? }` の配列（`body` は文字列か文字列配列、`insertText` も可、`$1`・`$0` などのタブストップつき）。登録は Promise で返り、解決値の `dispose()` で解除できる。スニペットは対象言語の補完候補として表示され、選ぶとタブストップつきで挿入される。拡張パネルには登録状況を表示
- `keybindings` 権限に対応する `touwa.commands.registerKeybindings(bindings)` を追加。`bindings` は `{ key, command, args?, when? }` の配列で、`key` は修飾キー＋1キーの形（例: `ctrl+shift+k`、`alt+f9`）、`when` は `editorFocus`（既定、エディタにフォーカスがあるときだけ）か `always`。登録は Promise で返り、解決値の `dispose()` で解除できる。拡張パネルにはキーとコマンドを表示

### Changed

- キーバインドで実行できるのはマニフェスト宣言済みコマンドだけで、`commands` 権限も必要。`args`（文字列・数値・真偽値・null の最大8件）は Main 側だけに保持し、所有ウィンドウへは渡さず、実行直前にも宣言を再検証する。本体が使うキー（F1、Ctrl/Cmd+P・S・W・B・G・,・`、Ctrl/Cmd+Shift+S・E・F・G・M・D・X、Ctrl/Cmd+Tab など）と、同じ拡張内でのキーの重なり、修飾なしの通常キーは拒否する。コマンドパレット／クイックオープン表示中とフォーム入力中（エディタ外）は実行しない
- 上限: スニペット登録は拡張ごとに最大4個・1登録100件・合計200件、表示名と prefix は64文字、本文4096文字、説明256文字まで。キーバインド登録は拡張ごとに最大4個・1登録50件・合計100件、対象言語は最大8件。無効化・ホスト終了でどちらも消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.18.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.11.0`）: `tasks` 権限に対応する `touwa.tasks.registerTaskProvider(type, provider)` を追加。`type` はアプリが決めた実行形（`workspace` / `npm` / `node` / `python`）で、`provider` は関数か `provideTasks` を持つオブジェクト。タスクは `workspace` なら `{ label?, detail?, taskLabel }`（`.touwa/tasks.json` のラベル参照）、`npm` なら `{ label?, detail?, script }`、`node` / `python` なら `{ label?, detail?, program, args? }`（ワークスペース内のファイル）を返す。登録は Promise で返り、解決値の `dispose()` で解除できる。提供されたタスクはタスクパネルの「拡張のタスク」に表示され、実行・停止できる。拡張パネルには登録状況を表示
- `debug.configurations` 権限に対応する `touwa.debug.registerDebugConfigurationProvider(type, provider)` を追加。`type` は `node` / `python` / `go` / `adapter` で、`provider` は関数か `provideDebugConfigurations` を持つオブジェクト。構成は `{ name?, detail?, program }`（`adapter` 型は `.touwa/debug.json` のアダプター id である `adapter` も必須）を返す。提供された構成はデバッグパネルの「拡張のデバッグ構成」に表示され、本体と同じ後端選択・所有権で開始できる

### Changed

- 実行形はアプリが決める: 拡張はコマンド文字列・作業フォルダー・環境変数・シェルを指定できず、指定した定義は拒否する。`workspace` タスクは実行時に tasks.json を読み直し、`npm` はスクリプト名、`node` / `python` はワークスペース内の対象ファイルからアプリがコマンドを組み立てる。`adapter` 型のデバッグ構成は debug.json に実在し拡張子も合うアダプターだけを受け付ける
- プロバイダーは拡張ごとに各最大8個、定義はプロバイダーごとに最大50件（集約200件）、表示名128文字・説明256文字・引数16件まで。定義は Main 側で検証して保持し、所有ウィンドウは id だけを指定する（実行直前にも再検証）。プログラムとブレークポイントのパスはワークスペース内の相対パスだけを受け付け、取得は拡張ごとに10秒20回・応答は5秒で頭打ちになる。実行中の提供タスクは停止でき、無効化・ホスト終了でプロバイダーと実行中タスクは消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.17.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.10.0`）: `languages` 権限に対応する `touwa.languages.registerCompletionItemProvider(selector, provider, options)` / `registerHoverProvider(selector, provider)` / `registerDefinitionProvider(selector, provider)` を追加。`selector` は言語IDの文字列・`{ language }`・その配列（`"*"` は全言語）で、`provider` は関数か `provideCompletionItems` / `provideHover` / `provideDefinition` を持つオブジェクト。引数は `(document, position)` で、`document` は `{ relativePath, languageId, lineText, word }`、`position` は `{ line, column }`。登録は Promise で返り、解決値の `dispose()` で解除できる。拡張パネルには登録状況を表示
- 補完候補は `{ label, kind, detail, documentation, insertText, filterText, sortText }`（`kind` は名前か LSP の数値、`touwa.languages.CompletionItemKind` でも指定可）、ホバーは文字列・文字列配列・`{ contents, range }`、定義は `{ relativePath, line, column, endLine, endColumn }` の単体か配列を返す。補完のトリガー文字は `options.triggerCharacters` で指定できる
- 定義へ移動で別ファイルを開くときは、タブとして開いて該当箇所へ移動するようにした（拡張・LSP・組み込み TypeScript のいずれの定義でも同じ）

### Changed

- 言語機能プロバイダーは拡張ごとに合計最大12個、対象言語は最大8件、トリガー文字は最大16件。要求として拡張へ渡すのは相対パス・言語ID・現在行・単語・位置だけで、本文全体や絶対パスは渡さない
- 結果は Main 側で検証する: 補完はプロバイダーごとに最大200件（集約500件）、ホバーは4096文字まで、定義は最大50件でワークスペース内の相対パスだけを受け付ける。要求は所有ウィンドウの対象言語に合うプロバイダーだけへ届き、頻度は拡張ごとに10秒200回、応答は5秒で頭打ちになる。無効化・ホスト終了でプロバイダーは消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.16.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.9.0`）: `workspace.watch` 権限に対応する `touwa.workspace.createFileSystemWatcher(patternOrOptions)` を追加。`pattern`（既定 `**/*`、`ignoreCreate` / `ignoreChange` / `ignoreDelete` で種類を除外）で対象を絞り、戻り値の `onDidCreate(handler)` / `onDidChange(handler)` / `onDidDelete(handler)`（引数は `{ kind, relativePath }`）と `dispose()` は自分が作成した監視にだけ使える（拡張ごとに最大4個）。改名は delete＋create として届く。拡張パネルには監視パターンを表示
- `workspace.search` 権限に対応する `touwa.workspace.findFiles(pattern, maxResults)` と `touwa.workspace.searchText(query, options)` を追加。`findFiles` は glob に合うワークスペース内の相対パスを返し、`searchText` は `{ matches, truncated, filesSearched }`（各一致は `{ relativePath, line, column, lineText }`）を返す。`options` は `caseSensitive` / `regex` / `maxResults` / `includePattern`

### Changed

- glob は `*`（区切りを跨がない）・`**`（跨ぐ）・`?` だけを受け付け、絶対パス・`..`・波括弧展開などは拒否する（128文字まで）。監視・検索の対象はワークスペース内だけで、隠しフォルダーや `node_modules` 等の除外規則は本体の検索・一覧と同じ。外部変更は種類を特定できないため change として届く
- 上限: 検索結果は既定200件・最大500件、検索文字列200文字、一致行は512文字で切る。検索は10秒に10回まで、監視イベントは監視ごとに10秒に100件までで超過分は落とす。無効化・ホスト終了で監視は消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.15.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.8.0`）: `diagnostics` 権限に対応する `touwa.languages.createDiagnosticCollection(name)` を追加。戻り値の `set(relativePath, diagnostics)` / `get(relativePath)` / `has(relativePath)` / `delete(relativePath)` / `clear()` / `dispose()` は自分が作成したコレクションにだけ使える（拡張ごとに最大4個）。診断は `{ line, column, endLine, endColumn, severity, message, source, code }` で、`severity` は `error` / `warning` / `information` / `hint`（`touwa.languages.DiagnosticSeverity` でも指定可、既定は `error`）
- Problems パネルへ拡張の診断情報を統合表示（tsc・LSP 診断と合算し、情報・ヒントも件数表示）。拡張パネルにはコレクション名と件数を表示

### Changed

- 診断は拡張・コレクションごとに分離し、コレクションごとに最大500件、名前64文字・message 512文字・source / code 64文字まで。表示文字列は制御文字を除く
- 診断対象はワークスペース内の相対パスだけを受け付け、絶対パス・`..`・実在するシンボリックリンク経由でワークスペース外を指すパスは拒否する。無効化・ホスト終了で診断は消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.14.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.7.0`）: `configuration` 権限に対応する `touwa.workspace.getConfiguration(section)` を追加。戻り値の `get(key, defaultValue)` / `has(key)` / `keys()` / `update(key, value)`（`value` が `undefined` で削除）/ `delete(key)` で、拡張ごとの設定を読み書きできる
- `secrets` 権限に対応する `touwa.secrets`（`context.secrets` でも同じ）を追加。`get(key)` / `store(key, value)` / `delete(key)` で、拡張ごとの秘密情報を保管できる

### Changed

- 設定と秘密情報はスコープ＋拡張IDごとに別ファイルへ分離してユーザーデータへ保管し、他拡張・レンダラー・ログ・画面へ値を出さない。ファイル名は同一性キーのハッシュで、キー形式・件数・値の大きさ・入れ子を検証する（設定256件・値16384文字、秘密情報64件・値8192文字まで）
- 秘密情報は Electron `safeStorage`（OS の安全な保管）で暗号化できた場合だけ保存し、暗号化できない環境（Linux の平文バックエンド含む）では平文で残さず拒否する。保管ファイルは所有者のみ読み書き可（0600）で、同時更新は直列化して原子的に置き換える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.13.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.6.0`）: `webview` 権限に対応する `touwa.window.createWebviewPanel({ title, html })` を追加。戻り値の `title` / `html` 代入、`setHtml(html)`、`show()` / `hide()` / `dispose()`、`onDidDispose(handler)` は自分が作成したパネルにだけ使える（拡張ごとに最大4個）
- 双方向メッセージを追加: 拡張側の `panel.postMessage(message)` / `panel.onDidReceiveMessage(handler)` と、Webview 内の `touwaWebview.postMessage(message)` / `touwaWebview.onMessage(handler)`
- 拡張パネルへ Webview パネルの表示（拡張ごとに分離）を追加

### Changed

- `html` は本文断片として受け取り、Main が CSP（外部リソース・接続・フォーム送信・フレーム埋め込みを遮断）とブリッジつき文書へ組み立てる。表示は `sandbox="allow-scripts"` の iframe（不透明オリジン）で、親 DOM・localStorage・Node へは触れず、リンク遷移とフォーム送信も止める。タイトル64文字・html 262144文字まで
- メッセージは検証済みの単純な JSON 値だけを通す（深さ8段・キー256件・65536文字まで、`__proto__` 等のキーは拒否、Webview からは10秒に100件まで）。所有ウィンドウ以外・非表示パネルからの送信は拒否し、無効化・ホスト終了でパネルは消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.12.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.5.0`）: `treeview` 権限に対応する `touwa.window.createTreeView({ title, items })` を追加。項目は `{ label, description, tooltip, expanded, command, commandArgs, children }` の入れ子で、戻り値の `update(items)` / `refresh(items)` / `title` 代入 / `show()` / `hide()` / `dispose()` は自分が作成したツリーにだけ使える（拡張ごとに最大4個）
- 拡張パネルへツリービューの表示（開閉つき、拡張ごとに分離）を追加。コマンドが結び付いた項目はクリックで実行できる

### Changed

- ツリー項目は合計500件・深さ8段まで、表示文字列は制御文字を除いて上限（タイトル64文字・ラベル128文字・説明／ツールチップ256文字）で切る。`commandArgs` は文字列・数値・真偽値・null の最大8件で Main 側だけに保持し、所有ウィンドウへは渡さない
- クリックで実行できるのは、マニフェストに宣言済みで `commands` 権限も宣言したコマンドだけ。実行直前にも Main 側で再検証し、所有ウィンドウ以外からの操作と非表示ツリーの項目実行は拒否する。無効化・ホスト終了でツリーは消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.11.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.4.0`）: `output` 権限に対応する `touwa.window.createOutputChannel(name)`（戻り値の `append(text)` / `appendLine(text)` / `clear()` / `show()` / `hide()` / `dispose()`、拡張ごとに最大4個）と、通知の操作（`touwa.window.showInformationMessage(message, ...actions)` / `showWarningMessage` / `showErrorMessage`、ボタンは `{ title, command }` で最大4個、選ぶと `{ title, command }`、閉じると `null` を返す）を追加
- 拡張パネルへ出力チャンネルの表示（拡張ごとに分離）と、重要度つき通知・ボタン・閉じる操作を追加

### Changed

- 出力は拡張ごとに分離し、1回の書き込みは1万文字まで、保持は5万文字まで（超過分は古い行から落とす）。制御文字（改行・タブ以外）は除去し、自分が作成したチャンネルだけ操作でき、無効化・ホスト終了で消える
- 通知ボタンで実行できるのは、マニフェストに宣言済みで `commands` 権限も宣言したコマンドだけ。実行直前にも Main 側で再検証し、所有ウィンドウ以外からの操作は拒否する。ボタン付き通知は拡張ごとに最大4件で、無効化・ホスト終了・120秒経過で閉じたものとして扱う
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.10.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.3.0`）: `inputbox` 権限に対応する `touwa.window.showInputBox({ prompt, placeHolder, value, password })`（確定で入力文字列、キャンセルは `null`、`password: true` で表示を伏せる）と、`progress` 権限に対応する `touwa.window.withProgress({ title, cancellable }, task)`（`progress.report({ message, increment })`、`token.isCancellationRequested` / `token.onCancellationRequested` つき、拡張ごとに最大4件）を追加
- 入力ボックスのUI（Enter確定・Escキャンセル）と、右下の非モーダル進捗表示（割合バー／不定表示、キャンセルボタン）を追加し、拡張パネルへ進捗表示の状態を表示

### Changed

- 入力値は要求した拡張だけへ返し、ログや他拡張へ渡さない。表示文字列は制御文字を除いて上限で切り、入力は4096文字まで。クイックピックと入力ボックスは同じウィンドウで同時に1件だけ表示し、無効化・ホスト終了・120秒経過でキャンセルとして閉じる
- 進捗の割合は `increment` の累計を100で頭打ちにし、キャンセルは所有ウィンドウから `cancellable` なものだけに通知する。進捗表示は自分が開始したものだけ操作でき、無効化・ホスト終了で消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.9.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.2.0`）: ステータスバー項目のクリック操作（`touwa.window.createStatusBarItem({ text, tooltip, command })`、戻り値の `command` 代入で付け外し可能）と、`quickpick` 権限に対応する `touwa.window.showQuickPick(items, { placeHolder, canPickMany })`（候補は文字列または `{ label, description, detail, value }`、最大200件、単一・複数選択、キャンセルは `null`）を追加
- クイックピックの選択UI（絞り込み入力、矢印キー・Enter・Esc、複数選択のチェックと確定ボタン）を追加し、拡張パネルへステータスバー項目のクリック先コマンドを表示

### Changed

- クリックで実行できるのは、マニフェストに宣言済みで `commands` 権限も宣言したコマンドだけ。実行直前にも Main 側で再検証し、所有ウィンドウ以外からの操作は拒否する
- クイックピックの候補 `value` は Main 側だけに保持し、所有ウィンドウへは表示文字列と添字だけを渡す。表示文字列は制御文字を除いて上限で切り、同じウィンドウでは同時に1件だけ表示し、無効化・ホスト終了・120秒経過でキャンセルとして閉じる
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.8.0] - 2026-12-24

### Added

- 拡張APIのさらなる拡大（拡張API `1.1.0`）: `workspace.events` 権限に対応するイベント購読（`touwa.workspace.onDidSaveTextDocument` / `onDidChangeFiles` / `onDidCreateFiles` / `onDidDeleteFiles` / `onDidRenameFiles` / `onDidChangeWorkspace`、戻り値の `dispose()` で解除）と、`statusbar` 権限に対応する `touwa.window.createStatusBarItem({ text, tooltip })`（`text` / `tooltip` 代入、`show()` / `hide()` / `dispose()` つき、拡張ごとに最大4個）を追加
- 拡張が表示するステータスバー項目を画面下部のステータスバーへ表示し（`extensions:statusBar` IPC）、拡張パネルへステータスバー項目と購読中イベントの状態表示を追加

### Changed

- イベントのペイロードはワークスペース内の相対パスや `hasWorkspace` など最小限の情報のみで、本文・絶対パス・秘密情報は含めない。配信は所有ウィンドウの拡張のうち、権限を宣言してその種類を購読したものだけに限る
- ステータスバー表示文字列は制御文字を除いて上限（テキスト128文字・ツールチップ256文字）で切り、項目は自分が作成したものだけ操作でき、無効化・ホスト終了で消える
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.7.0] - 2026-12-24

### Added

- 拡張APIの拡大: `terminal.create` 権限に対応する `touwa.window.createTerminal({ name })`（戻り値の `sendText` / `dispose` つき、拡張ごとに最大4個、出力は拡張パネルのログへ）と、`debug.start` 権限に対応する `touwa.debug.startDebugging(relativePath, breakpoints)` / `stopDebugging()` を追加
- 拡張パネルへ、拡張が作成したターミナルとデバッグセッションの状態表示を追加

### Changed

- ターミナル・デバッグの実体は所有ウィンドウ側（IPC）が持ち、Extension Host マネージャーへサービスとして注入。シェル選択とデバッグ後端選択・境界検証は本体と同じ経路を通り、拡張はコマンド名を指定できない。拡張は自分が作成したターミナルと自分が開始したデバッグセッションだけを操作でき、無効化・ホスト終了でどちらも片付けられる
- 既定無効・明示的有効化、子プロセス＋vm隔離、fail-closed、権限の二重検証、contextIsolation / sandbox、`shell: false` のセキュリティ方針は変更なし

## [1.6.0] - 2026-12-24

### Added

- Extension Host（拡張コードの実行基盤）: 拡張パネルで明示的に有効化した拡張だけを、拡張ごとの子プロセス＋ `node:vm` 隔離で実行。既定では拡張コードを実行せず、有効化状態はユーザーデータへ保存して再起動後も自動起動
- 拡張API `touwa`（`require("touwa")` / グローバル `touwa`）: `commands.registerCommand`（マニフェスト宣言済みコマンドのみ）、`window.showInformationMessage`、`workspace.readFile` / `writeFile` / `listFiles`。いずれも宣言した権限（`commands` / `notifications` / `workspace.read` / `workspace.write`）の範囲内でのみ使え、判定は Main 側でも行う
- 拡張パネルへ有効化／無効化ボタン、実行状態、登録済みコマンドの実行ボタン、拡張からの通知とログ表示を追加（`extensions:setEnabled` / `extensions:runCommand` / `extensions:notification` IPC）

### Changed

- ROADMAP Phase 4 が完了。互換でない拡張・未知の権限を宣言する拡張・入口（`main`）が拡張フォルダーの外を指す拡張は起動しない（fail-closed）。拡張からは `process` や `'touwa'` 以外の `require` へ触れず、ワークスペース操作は本体と同じ境界検証を通る
- `terminal.create` / `debug.start` 権限に対応するAPIは未提供（宣言しても使えるAPIは増えない）

## [1.5.0] - 2026-12-24

### Added

- デバッガーの対応言語拡大: TypeScript（`.ts` / `.mts`）を内蔵 Node.js デバッガーで型ストリッピング実行、Python（debugpy）と Go（dlv）は PATH 検出できれば定義なしで DAP 実行、Rust / C / C++（lldb-dap / gdb）と Ruby（rdbg）は検出状況と導入案内をデバッグパネルの ADAPTERS 欄に表示（`debug:adapters` IPC）
- アダプター定義（`.touwa/debug.json`）に言語固有の起動引数 `launch` を追加（`program` / `cwd` / `stopOnEntry` は上書き不可、検証つき）
- デバッガー不在時のエラーを、言語ごとの導入案内つき日本語メッセージにした

### Changed

- 後端の優先順位は `debug.json` 定義 → 内蔵 CDP → 検出できた既知アダプター。アダプターは同梱せず検出方式とし、検出は PATH の存在確認のみで何も実行しない。`shell: false`・裸のコマンド名のみ・引数配列渡しのセキュリティ方針は変更なし

## [1.4.0] - 2026-12-24

### Added

- Linuxでのウォッチャー再帰監視: `fs.watch` の再帰監視が使えない環境でも、ディレクトリ単位の監視を再帰的に張って深い階層の外部変更を検出。ディレクトリの作成（中身ごと）・削除・再作成・ファイルへの置換に追随し、再帰監視が失敗した環境でも同じ経路へフォールバック

### Changed

- 監視は深さ12・最大2048ディレクトリが上限で、隠しディレクトリと `node_modules` / `out` / `dist` / `release` / `.touwa` は辿らず、シンボリックリンク先も監視しない（ワークスペース境界を維持）。上限を超えた分と除外配下は従来どおり5秒ポーリングが検出
- 外部変更検出と競合バナーの既存挙動は変更なし

## [1.3.0] - 2026-12-24

### Added

- タスクの停止ボタン: 実行中のタスクをタスクパネルの「■ 停止」で止められるようにし、結果へ「停止しました」と表示。停止はタイムアウトと同じ SIGTERM → SIGKILL の段階移行で、`tasks:stop` IPC と `TaskRunResult.stopped` を追加
- 同じラベルのタスクの同時実行を Main 側で拒否し、停止対象を一意にした

### Changed

- プロセスランナーが `AbortSignal` による早期停止を受け付けるようになった（既存の呼び出しは変更なし）
- タスクは手動実行のみという方針と、`shell: false`・裸のコマンド名のみ・引数配列渡しのセキュリティ方針は変更なし

## [1.2.0] - 2026-12-24

### Added

- 拡張APIのバージョニング: 現在の拡張APIを本体版と独立した `1.0.0` として定義し、マニフェストの `apiVersion`（拡張APIへの要求）と `engines.touwa`（本体版への要求）を両方判定。拡張パネルへ現在の拡張API版・本体版、各拡張の要件、互換状態（互換／従来形式／互換なし）と互換なしの理由を表示
- バージョン範囲の解釈を拡張: 完全一致、`^x.y.z`、`~x.y.z`、比較演算子、空白区切りのAND、`||` 区切りのOR、`1.x` / `1.2.x`、`*` に対応。解釈できない範囲は従来どおり互換なし（fail-closed）
- 権限カタログを `src/shared/extension-api.ts` へ一元化し、各権限がAPIへ入った版（`since`）を記録

### Changed

- `apiVersion` 未指定の既存マニフェストは互換扱いを維持したまま「従来形式」と表示し、明示宣言を促す
- `engines` / `engines.touwa` / `apiVersion` の型が不正なマニフェストは、黙って互換扱いせず読み込みエラーにする
- 拡張コードの実行は行わない現行方針と、contextIsolation / sandbox、ワークスペース境界、`shell: false` のセキュリティ方針は変更なし

## [1.1.0] - 2026-12-24

### Added

- カラーテーマの実効化: 組み込み3テーマ（Touwa Dark / Touwa Light / Touwa High Contrast）を `workbench.colorTheme` で選択でき、設定パネルとコマンドパレット（Preferences: Color Theme）から即時切替。Monaco エディタと画面全体（CSS 変数）の両方へ反映され、フォルダーを開く前からユーザー設定のテーマが適用される
- テーマカタログを `src/shared/color-themes.ts` に一元化し、設定スキーマの検証・設定パネルの選択肢・Monaco テーマ登録が同じ定義を参照

### Changed

- `workbench.colorTheme` は自由文字列から組み込みテーマ ID の列挙型に変更。テーマ実装前に保存された未知の名前は、ユーザー設定全体を無効化せず既定の Touwa Dark へ移行する
- テーマは従来どおりユーザー設定専用で、ワークスペース設定では指定できない（未信頼コンテンツによる配色変更を防ぐ）

## [1.0.0] - 2026-11-29

再構築版の初回リリース。従来実装（0.1.0 系）の全機能をゼロから再実装し、パリティを確保したうえでバージョンを 1.0.0 にリセットした。

### Added

- ファイル編集: タブ、最大2つのエディタグループ、外部変更検出と競合バナー、コマンドパレット（F1）、クイックオープン（Ctrl+P）、行へ移動（Ctrl+G）
- ワークスペース全文検索・置換（正規表現／大文字小文字区別、上限つき）
- エクスプローラーからのファイル・フォルダーの作成／名前変更／削除（保護パスつき）
- Git パネル: ステータス、ステージ／アンステージ／破棄、コミット、フェッチ／プル（fast-forward のみ）／プッシュ、履歴
- Problems パネル: `tsc` チェックと LSP 常駐診断の統合表示
- TypeScript / JavaScript の LSP 補完・ホバー・シグネチャヘルプ（typescript-language-server 同梱）
- ターミナルパネル: PTY 優先、パイプモードへの自動フォールバック
- デバッガー: 内蔵 Node.js デバッガー（CDP）と `.touwa/debug.json` による外部 DAP アダプター、ガタークリックのブレークポイント
- タスクパネル: `.touwa/tasks.json` の手動実行
- 設定パネル: 3層マージ（既定値 ← ユーザー ← ワークスペース）、ユーザー層への書き込み
- 拡張機能パネル: マニフェスト検出・検証・権限表示（実行はしない）
- テスト69件と検証スクリプト6種（セキュリティ／ワークスペース／Electron／Phase 2〜4）
- CI（workflow_dispatch つき）、タグ駆動のリリース、平日の定期 CI、lockfile 更新ワークフロー
- `LICENSE` ファイル（MIT）

### Changed

- ワークスペース切替時に言語サーバープロセスを破棄するよう変更（従来はアプリ終了まで残存）
- `assertBareCommand` が空白を含むコマンド名を拒否するよう変更
- Git ステータスは2000件で打ち切り、truncated フラグで通知するよう変更

### Security

- レンダラーのサンドボックス化（contextIsolation / nodeIntegration 無効 / sandbox 有効）を検証スクリプトで常時チェック
- ワークスペース境界の実パス検証（シンボリックリンク脱出の拒否）
- プロセス実行は `shell: false` 固定・裸のコマンド名のみ・引数配列渡し
