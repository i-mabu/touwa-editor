# Changelog

このプロジェクトの変更履歴です。書式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) に沿い、バージョンは [Semantic Versioning](https://semver.org/lang/ja/) に従います。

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
