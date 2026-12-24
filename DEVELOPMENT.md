# DEVELOPMENT

## 前提

- Node.js 22.18 以上（テストは TypeScript ソースを直接実行するため、型ストリッピング対応の Node が必要です）
- npm
- Git（Git パネルの動作確認用）
- Windows でのパッケージングには Windows 環境が必要です（NSIS）

## セットアップ

```sh
npm install
```

## よく使うコマンド

| コマンド                       | 内容                                                                     |
| ------------------------------ | ------------------------------------------------------------------------ |
| `npm run dev`                  | electron-vite で開発モード起動（`ELECTRON_RENDERER_URL` は自動設定）     |
| `npm run typecheck`            | `tsc --noEmit`                                                           |
| `npm test`                     | 全テスト（`node --test`、122件）                                          |
| `npm run verify:all`           | 検証スクリプト一式（セキュリティ／ワークスペース／Electron／Phase 2〜4） |
| `npm run verify:security` など | 個別の検証                                                               |
| `npm run build`                | `out/` へ本番ビルド                                                      |
| `npm run preview`              | ビルド済みアプリのプレビュー起動                                         |
| `npm run package`              | electron-builder で `release/` にパッケージ                              |
| `./build.sh` / `build.bat`     | 依存インストールからビルドまでのワンコマンド実行                         |

## 開発の流れ

1. Issue を立て、ブランチを切る
2. 実装し、`npm run typecheck` / `npm test` / `npm run verify:all` を通す
3. PR を作成し、CI（windows-latest）が緑になってから rebase してマージする
4. コミットメッセージは英語の Conventional Commits（`feat:` / `fix:` / `chore:` など）

## 環境変数

アプリ固有の環境変数はありません。`.env.example` はコメントのみで、`ELECTRON_RENDERER_URL` は electron-vite が開発時に自動設定します。

## トラブルシューティング

- **LSP が効かない**: ワークスペースに `node_modules/typescript-language-server` があればそちら、なければ同梱分が使われます。同梱分の解決に失敗する場合は `npm install` のやり直しを試してください。
- **ターミナルがパイプモードになる**: node-pty のネイティブモジュールが読み込めない環境では自動的にパイプモードへフォールバックします（仕様です）。
- **テストで実サーバー／実デバッガーの統合テストが遅い**: 初回の言語サーバー起動には数秒かかります。各統合テストには十分なタイムアウトを設定済みです。
