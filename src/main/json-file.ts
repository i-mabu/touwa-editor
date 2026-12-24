// 📄 JSONファイル読み込みの互換処理。
// 💡 Windowsのメモ帳などで保存されたUTF-8 BOM付きJSONでも、
// 💡 設定・マニフェスト・定義ファイルが丸ごと無効にならないようにする。

/** 💡 先頭のUTF-8 BOMを取り除いてJSONとして解釈する。 */
export function parseJsonFileText(text: string): unknown {
  return JSON.parse(text.startsWith("\uFEFF") ? text.slice(1) : text);
}
