# KEYBOARD_SHORTCUTS

## 全般

| キー | 動作 |
| --- | --- |
| F1 | コマンドパレット |
| Ctrl+P | クイックオープン（ファイルへ移動） |
| Ctrl+G | 行へ移動 |
| Ctrl+S | 保存 |
| Ctrl+Shift+S | すべて保存 |
| Ctrl+W | エディタを閉じる |
| Ctrl+Tab / Ctrl+Shift+Tab | 次／前のタブ |
| Ctrl+B | サイドバーの表示切替 |

## パネル表示

| キー | 動作 |
| --- | --- |
| Ctrl+Shift+E | エクスプローラー |
| Ctrl+Shift+F | 検索 |
| Ctrl+Shift+G | ソース管理（Git） |
| Ctrl+Shift+M | 問題（Problems） |
| Ctrl+` | ターミナル |
| Ctrl+Shift+D | デバッグ |
| Ctrl+Shift+X | 拡張機能 |
| Ctrl+, | 設定 |

タスクパネルはコマンドパレット（View: Show Tasks）またはアクティビティバーから開きます。

## エディタ内（Monaco 標準）

| キー | 動作 |
| --- | --- |
| Ctrl+F | エディタ内検索 |
| Ctrl+H | エディタ内置換 |
| Ctrl+クリック | マルチカーソル追加（`multiCursorModifier: ctrlCmd`） |
| ガタークリック | ブレークポイントの切替（ショートカットではなくマウス操作） |

## VS Code との違い

- タブ巡回は Ctrl+Tab / Ctrl+Shift+Tab で、エディタグループをまたぎません
- 設定は JSON ファイル + 設定パネルの併用で、VS Code のような設定エディタ全画面はありません
- 拡張機能は実行されないため、拡張が追加するショートカットはありません
