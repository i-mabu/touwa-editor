// 🧩 拡張の進捗表示（右下の非モーダル表示）。
//
// 💡 表示文字列と割合だけを受け取り、キャンセルは進捗IDで Main へ返す。

import type { ExtensionProgressItem } from "../../preload/preload.ts";

export function ExtensionProgress({
  items,
  onCancel,
}: {
  items: ExtensionProgressItem[];
  onCancel: (progressId: number) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="extension-progress-stack">
      {items.map((item) => (
        <div key={item.id} className="extension-progress">
          <div className="extension-progress-title">
            {item.title || item.extensionId}
            {item.percent !== null && (
              <span> {Math.round(item.percent)}%</span>
            )}
          </div>
          {item.message && (
            <div className="extension-progress-message">{item.message}</div>
          )}
          <div
            className={
              item.percent === null
                ? "extension-progress-bar indeterminate"
                : "extension-progress-bar"
            }
          >
            <div
              className="extension-progress-fill"
              style={
                item.percent === null
                  ? undefined
                  : { width: `${Math.min(100, item.percent)}%` }
              }
            />
          </div>
          {item.cancellable && (
            <button
              disabled={item.cancelled}
              onClick={() => onCancel(item.id)}
            >
              {item.cancelled ? "キャンセル中…" : "キャンセル"}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
