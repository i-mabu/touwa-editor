# CONTRIBUTING

[English](CONTRIBUTING.md) | [日本語](CONTRIBUTING.ja.md)

コントリビューションありがとうございます。

## 流れ

1. **Issue を立てる** — バグ報告・機能要望・タスクのテンプレートがあります。空白の Issue は無効です
2. **ブランチを切る** — `feat/...` / `fix/...` / `chore/...` など、変更の性質が分かる名前で
3. **実装する** — 既存の構成（Main のサービス / IPC / Preload / Renderer のペイン）に沿ってください。新規の IPC チャンネルは `docs/IPC_API.md` の更新も必須です
4. **検証する** — 以下がすべて通ることを確認してください
   - `npm run typecheck`
   - `npm test`
   - `npm run verify:all`
   - `npm run build`
5. **PR を出す** — テンプレートに沿って概要・理由・変更内容・検証結果を記入してください。CI（windows-latest）が緑になってから rebase してマージします

## コミット

- 英語の Conventional Commits（`feat:` / `fix:` / `docs:` / `test:` / `chore:` など）
- 1コミット1関心事を心がけてください

## コーディング方針

- レンダラーに Node.js API を持ち込まない（検証スクリプトでもチェックしています）
- Main の新しいファイル操作は必ずワークスペース境界チェックを通す
- 子プロセスは共通ランナー経由で起動する（`shell: false` を崩さない）
- READMEは日本語正本（`README.md`）＋英語版（`README.en.md`）、CONTRIBUTING・SECURITY は英日二本立て（英語 `*.md`／日本語 `*.ja.md`）、冒頭に言語切替リンク。片方を変えたらもう片方も追随させる。その他のドキュメントは日本語で統一する

## 依存関係

- ロックの正本は `package-lock.json`。CI は `npm ci` で
  ロックどおりに入れ、`npm audit --audit-level=high` で
  ロック済み依存を監査します。
- Dependabot は週次で更新を提案します。minor/patch は生態系ごとに
  1 PR へまとめ、major は個別 PR で1件ずつ確認します。
- 手動更新は `npm update`（major は `npm install <pkg>@<version>`）で
  行い、`package.json` と `package-lock.json` を同じコミットに入れて
  `npm test`・`npm run verify:all`・`npm run build` を通します。
- 戻す場合は更新コミット（`package.json` と `package-lock.json` の
  両方）を revert し、`npm ci` で入れ直します。

## セキュリティに関わる変更

ワークスペース境界、IPC の引数検証、プロセス実行まわりに触れる変更は、PR の「セキュリティ」欄に配慮内容を明記し、対応するテストを追加してください。
