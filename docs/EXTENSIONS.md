# EXTENSIONS

## 現在の範囲

拡張機能は**検出と情報表示のみ**です。拡張コードの実行（Extension Host）は未実装で、将来の Phase として計画されています（ROADMAP.md）。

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
  "engines": { "touwa": "^1.0.0" },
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
| `engines.touwa`        | 互換範囲。未指定・`"*"` は互換、`^x.y.z` と完全一致のみ解釈し、それ以外は**互換なし**（fail-closed） |
| `activationEvents`     | 任意（最大32件）                                                                                     |
| `contributes.commands` | 任意（最大64件、`command` と `title` の両方が必要）                                                  |
| `capabilities`         | 宣言する権限。下記の既知一覧と照合される                                                             |

## 権限（capabilities）

既知の権限は以下の6つです。

- `commands`
- `workspace.read`
- `workspace.write`
- `notifications`
- `terminal.create`
- `debug.start`

既知のものは「権限:」として、未知のものは「未知の権限」として警告表示されます。宣言順は保持されます。

## エラー表示

壊れたマニフェストがあるフォルダーは `<スコープ>/<フォルダー名>: <理由>` の形で読み込みエラーに表示され、他の拡張の走査は止まりません。結果は ID 順に並びます。
