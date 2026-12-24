# EXTENSION_GUIDE

拡張機能を作る人向けの案内です。

> **注意**: 現在の Touwa Editor は拡張機能の**検出のみ**を行い、コードは実行されません。このガイドはマニフェストの書き方と、将来の Extension Host に向けた設計方針をまとめたものです。

## 最小の拡張

フォルダーを作って `package.json` を置くだけで、拡張パネルに表示されます。

```
extensions/
  hello-ext/
    package.json
```

```json
{
  "name": "hello-ext",
  "version": "0.1.0",
  "displayName": "Hello Extension",
  "description": "検出テスト用の最小拡張",
  "apiVersion": "^1.0.0",
  "capabilities": ["commands"],
  "contributes": {
    "commands": [{ "command": "helloExt.say", "title": "Hello を表示" }]
  }
}
```

置き場所は [EXTENSIONS.md](EXTENSIONS.md) を参照してください。フィールドの規則も同ドキュメントにあります。

## バージョン宣言

- 現在の拡張APIは `1.0.0` です。新しい拡張では `apiVersion` に要求範囲（通常は `"^1.0.0"`）を明示してください
- 本体版にも下限・上限がある場合だけ、`engines.touwa` へ本体版の範囲を書いてください。拡張APIの互換性は `apiVersion` で表します
- `apiVersion` 未指定のマニフェストは「従来形式」として互換扱いになりますが、将来の Extension Host では明示宣言が前提になる可能性があります
- 範囲記法と互換状態の詳細は [EXTENSIONS.md](EXTENSIONS.md) を参照してください

## 設計方針（将来の Extension Host）

- 拡張コードは専用のホストプロセスで実行し、エディタ本体（Main / Renderer）とは分離する
- 拡張が使える API は `capabilities` で宣言した権限の範囲に限定し、宣言外の操作は拒否する
- ワークスペース境界は本体と同じ検証をホスト側でも適用する
- 拡張 API は本体版と独立にバージョニングし、起動前に `apiVersion` と `engines.touwa` の両方で互換を判定する（判定自体は実装済み）

Extension Host 自体は未実装の設計であり、実装時に本ガイドを更新します。
