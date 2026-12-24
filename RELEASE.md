# RELEASE

## バージョニング

Semantic Versioning に従います。タグは `vX.Y.Z` 形式です。

## リリース手順

1. `package.json` の `version` を更新する
2. `CHANGELOG.md` に該当バージョンのエントリを書く
3. `npm run typecheck` / `npm test` / `npm run verify:all` / `npm run build` がすべて通ることを確認する
4. 変更をコミットし、`vX.Y.Z` タグを付けて push する
5. タグ push で Release ワークフローが起動し、Windows でパッケージング（NSIS）→ SHA256SUMS 生成、Linux でパッケージング（AppImage）→ SHA256SUMS-linux 生成、GitHub Release への公開までを自動で行う
6. Release の内容（インストーラー・AppImage と各 SHA256SUMS）が揃っていることを確認する

## 手元でパッケージングする場合

Windows 環境で:

```sh
npm ci
npm run build     # out/ を生成する（パッケージング前に必須）
npm run package   # release/ に NSIS インストーラーが生成される
```

`build.bat` はビルドまで（パッケージングなし）です。

## 注意

- リリースビルドは必ずクリーンなツリーから行ってください
- インストーラーは署名されていません。配布時はその旨を明記してください
- ワークフローは `workflow_dispatch` でも起動できます。既存タグを指定すると、そのタグのコードをビルドして既存リリースへインストーラー・AppImage と各 SHA256SUMS を添付します（添付漏れの補完用）
- 手動実行時のみ `skip_tests`（既定 `false`）を `true` にすると Test ステップをスキップできます。タグ時点のコードに既知のテスト不具合があり、既存リリースへの添付補完だけを行いたい場合に使ってください。タグ push 時はこの入力にかかわらず必ずテストします
