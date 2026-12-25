# Touwa Editor

[English](README.md) | [日本語](README.ja.md)

デスクトップ向けコードエディタ「Touwa Editor」。
Electron + React + Monaco Editor で構築した、ローカル完結型のエディタです。
ファイル編集、全文検索・置換、Git、TypeScript 言語サーバー連携、ターミナル、デバッガー、タスク実行、設定、拡張機能（明示的に有効化したものだけ Extension Host で実行）までを1つのアプリで扱います。

| 項目       | 内容                                                         |
| ---------- | ------------------------------------------------------------ |
| 状態       | 開発中（Phase 1〜4 完了）                  |
| 稼働先     | ローカル（Windows デスクトップアプリ）                       |
| 実装       | Electron 45 / React 19 / TypeScript 5.9 / Monaco Editor 0.52 |

## 特徴

- **編集**: タブ、最大2つのエディタグループ（左右分割）、外部変更の検出（Linuxでも深い階層まで再帰監視）と競合バナー、コマンドパレット（F1）、クイックオープン（Ctrl+P）、行へ移動（Ctrl+G）
- **検索**: ワークスペース全体の全文検索・置換（大文字小文字区別／正規表現対応、上限つき）
- **Git**: ステータス表示、ステージ／アンステージ／破棄、コミット、フェッチ／プル（fast-forward のみ）／プッシュ、履歴表示
- **診断**: ワークスペースの TypeScript による `tsc` チェック、言語サーバーの常駐診断、有効化した拡張の診断情報を Problems パネルに統合
- **LSP**: TypeScript / JavaScript 向け補完・ホバー・シグネチャヘルプ（typescript-language-server を同梱し、ワークスペース側があればそちらを優先）
- **ターミナル**: PTY（node-pty）が使える環境では対話シェル、なければパイプモードに自動フォールバック
- **デバッガー**: .js / .mjs / .cjs / .ts / .mts は内蔵 Node.js デバッガー（CDP、TypeScript は型ストリッピング）、Python（debugpy）と Go（dlv）は検出できれば自動で DAP 実行、Rust / C / C++ / Ruby は検出と案内表示、それ以外は `.touwa/debug.json` で外部 DAP アダプターを定義可能。ブレークポイントはガタークリックで切替
- **タスク**: `.touwa/tasks.json` に定義したコマンドを手動実行（自動実行はしません）。実行中は「■ 停止」で止められます
- **設定**: 既定値 ← ユーザー設定 ← ワークスペース設定（`.touwa/settings.json`）の3層マージ
- **カラーテーマ**: Touwa Dark / Touwa Light / Touwa High Contrast と、有効化した拡張が提供するカラーテーマ・ファイルアイコンテーマを設定パネルとコマンドパレットから即時切替（エディタと画面全体／エクスプローラーへ反映、ユーザー設定に保存。拡張が無効な間は組み込み表示へ戻る）
- **拡張機能**: ユーザーフォルダーと `.touwa/extensions` のマニフェストを検出し、拡張パネルで明示的に有効化したものだけを Extension Host（拡張ごとの子プロセス＋vm隔離）で実行。使えるAPIは宣言した権限の範囲内のみ（コマンド・通知・ワークスペース読み書き・ターミナル作成・デバッグ開始・イベント購読・ステータスバー表示とクリック・クイックピック・入力ボックス・進捗表示・出力チャンネル・ボタン付き通知・ツリービュー・Webviewパネル・設定の読み書き・秘密情報保管・診断情報・ファイル監視・ワークスペース検索・言語機能（補完・ホバー・定義へ移動）・タスクとデバッグ構成の提供・スニペットとキーバインドの提供・カラーテーマとファイルアイコンテーマの提供・現在開いているエディタの選択範囲の取得と編集・開いているタブの一覧取得と切り替え・ワークスペースファイルを開く・安全な本体コマンドの一覧取得と実行・本体設定の参照・所有ウィンドウのターミナル状態の参照・ワークスペースタスクの参照・実行・停止・デバッグセッション状態の参照・Gitの状態と履歴の参照・ワークスペース検索の実行・問題の一覧と件数の参照・ワークスペースの概要と項目情報の参照・拡張自身と本体と有効な拡張の情報の参照・対応言語とファイル種別の一覧と判定・タスク定義とデバッグ構成の形式と一覧の参照・組み込みと登録済みのキー割り当ての参照・登録済みスニペットの情報の参照・利用できるカラーテーマとファイルアイコンテーマの情報の参照・設定項目の定義の参照・通知と出力など表示系の上限と形式の参照・エディターとタブの上限と形式の参照・ワークベンチ操作の上限と形式の参照・権限カタログ自体の情報の参照・マニフェスト宣言の上限と形式の参照・互換判定の規則と自身の判定結果の参照・有効化まわりの規則と自身の状態の参照・拡張ホストの隔離まわりの規則と自身の隔離状態の参照・拡張ホストの起動制限まわりの規則と自身の起動状態の参照・拡張ホストの応答制限まわりの規則と自身の応答待ち状態の参照・拡張の保存制限まわりの規則と自身の保存件数の参照・拡張のファイル操作制限まわりの規則と自身の読み書き可否の参照・拡張の検索制限まわりの規則と自身の検索可否・上限の参照・拡張の検索制限まわりの規則と自身の検索可否の参照・拡張の言語機能制限まわりの規則と自身の提供状況の参照・拡張の言語機能制限まわりの規則と自身の提供可否・上限の参照・拡張の診断制限まわりの規則と自身の表示可否・上限の参照・拡張のタスク実行制限まわりの規則と自身の提供・実行可否・上限の参照・拡張のデバッグ実行制限まわりの規則と自身の開始・提供・参照可否・上限の参照・拡張のターミナル制限まわりの規則と自身の作成・参照可否・上限の参照・拡張の出力制限まわりの規則と自身の書き込み・参照可否・上限の参照・拡張の通知制限まわりの規則と自身の表示・参照可否・上限の参照・拡張の進捗制限まわりの規則と自身の表示・参照可否・上限の参照・拡張のクイックピック制限まわりの規則と自身の表示・参照可否・上限の参照・拡張の入力ボックス制限まわりの規則と自身の表示・参照可否・上限の参照）で、既定ではコード実行しません。拡張APIは本体版と独立に `1.79.0` としてバージョニングし、`apiVersion` と `engines.touwa` の両方で互換判定

## セキュリティ方針

- レンダラーは `contextIsolation: true` / `nodeIntegration: false` / `sandbox: true` で動作し、Node.js API には一切触れません
- ファイル操作はすべて Main プロセスでワークスペース境界（実パス解決を含む）を検証してから実行します
- プロセス実行は `shell: false` 固定、コマンドは裸の実行ファイル名のみ、引数は配列で渡します
- 詳細は [SECURITY.ja.md](SECURITY.ja.md) と [docs/IPC_API.md](docs/IPC_API.md) を参照してください

## 開発

前提: Node.js 22.18 以上。

```sh
npm install
npm run dev        # 開発モードで起動
npm run typecheck  # 型チェック
npm test           # テスト
npm run verify:all # 構造・セキュリティ検証
npm run build      # out/ へビルド
npm run package    # Windows 向け NSIS インストーラー（release/）
```

ワンコマンドビルド（依存インストールからビルドまで）:

```sh
./build.sh     # macOS / Linux
build.bat      # Windows
```

## ドキュメント

- [ARCHITECTURE.md](ARCHITECTURE.md) — 構成と設計判断
- [DESIGN.md](DESIGN.md) — パリティ一覧と判断記録
- [DEVELOPMENT.md](DEVELOPMENT.md) — 開発手順
- [TESTING.md](TESTING.md) — テストと検証の内容
- [ROADMAP.md](ROADMAP.md) — フェーズ計画
- [SECURITY.ja.md](SECURITY.ja.md) — セキュリティモデル
- [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md) — コントリビューション手順
- [RELEASE.md](RELEASE.md) — リリース手順
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — 使い方
- [docs/IPC_API.md](docs/IPC_API.md) — IPC 契約
- [docs/SETTINGS.md](docs/SETTINGS.md) — 設定リファレンス
- [docs/TASKS.md](docs/TASKS.md) — タスク定義
- [docs/EXTENSIONS.md](docs/EXTENSIONS.md) / [docs/EXTENSION_GUIDE.md](docs/EXTENSION_GUIDE.md) — 拡張機能
- [docs/DEBUGGING.md](docs/DEBUGGING.md) — デバッグ機能
- [docs/KEYBOARD_SHORTCUTS.md](docs/KEYBOARD_SHORTCUTS.md) — ショートカット一覧
- [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) — 既知の制約
- [docs/adr/](docs/adr/) — Architecture Decision Records

## ライセンス

MIT
