// 🧩 拡張のクイックピック（選択UI）。
//
// 💡 候補の表示文字列だけを受け取り、選択結果は添字で Main へ返す。
// 💡 候補の value は Main 側だけに保持されるため、ここには来ない。

import { useEffect, useMemo, useRef, useState } from "react";
import type { ExtensionQuickPickRequest } from "../../preload/preload.ts";
import { fuzzyFilter } from "../state/fuzzy.ts";

export function ExtensionQuickPick({
  request,
  onResult,
}: {
  request: ExtensionQuickPickRequest;
  onResult: (indices: number[] | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    const indexed = request.items.map((item, index) => ({ item, index }));
    return fuzzyFilter(
      query,
      indexed,
      (entry) =>
        `${entry.item.label} ${entry.item.description} ${entry.item.detail}`,
    );
  }, [query, request.items]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  const toggle = (index: number): void => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const choose = (position: number): void => {
    const entry = filtered[position];
    if (!entry) return;
    if (request.canPickMany) toggle(entry.index);
    else onResult([entry.index]);
  };

  const confirmMany = (): void => {
    onResult([...checked].sort((a, b) => a - b));
  };

  return (
    <div className="overlay" onClick={() => onResult(null)}>
      <div className="palette" onClick={(event) => event.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette-input"
          value={query}
          placeholder={request.placeHolder || "選択してください"}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setCursor((current) =>
                Math.min(current + 1, Math.max(filtered.length - 1, 0)),
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setCursor((current) => Math.max(current - 1, 0));
            } else if (event.key === "Enter") {
              event.preventDefault();
              if (request.canPickMany) confirmMany();
              else choose(cursor);
            } else if (event.key === "Escape") {
              onResult(null);
            }
          }}
        />
        <ul className="palette-list">
          {filtered.map((entry, position) => (
            <li
              key={entry.index}
              className={
                position === cursor ? "palette-item selected" : "palette-item"
              }
              onMouseEnter={() => setCursor(position)}
              onClick={() => choose(position)}
            >
              <span className="quickpick-label">
                {request.canPickMany &&
                  (checked.has(entry.index) ? "☑ " : "☐ ")}
                {entry.item.label}
                {entry.item.description && (
                  <span className="palette-shortcut">
                    {" "}
                    {entry.item.description}
                  </span>
                )}
                {entry.item.detail && (
                  <span className="quickpick-detail">
                    {entry.item.detail}
                  </span>
                )}
              </span>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="palette-empty">一致する候補がありません</li>
          )}
        </ul>
        <div className="quickpick-footer">
          <span>
            {request.extensionId}
            {request.canPickMany ? "（複数選択）" : ""}
          </span>
          {request.canPickMany && (
            <button onClick={confirmMany}>確定（{checked.size}件）</button>
          )}
          <button onClick={() => onResult(null)}>キャンセル</button>
        </div>
      </div>
    </div>
  );
}
