// ⚡ Quick open input (Ctrl+P), VS Code style at the top.
//
// 💡 Fuzzy-matches the workspace file list and opens the chosen file.
// At most 50 candidates are shown at once.

import { useEffect, useMemo, useRef, useState } from "react";
import { fuzzyFilter } from "../state/fuzzy.ts";

const MAX_RESULTS = 50;

export function QuickOpen({
  files,
  onOpen,
  onClose,
}: {
  files: string[];
  onOpen: (relativePath: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(
    () => fuzzyFilter(query, files, (file) => file).slice(0, MAX_RESULTS),
    [query, files],
  );

  useEffect(() => {
    setIndex(0);
  }, [query]);

  const openAt = (position: number): void => {
    const file = filtered[position];
    if (!file) return;
    onClose();
    onOpen(file);
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="palette" onClick={(event) => event.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette-input"
          value={query}
          placeholder="Type a file name"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIndex((current) =>
                Math.min(current + 1, Math.max(filtered.length - 1, 0)),
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setIndex((current) => Math.max(current - 1, 0));
            } else if (event.key === "Enter") {
              event.preventDefault();
              openAt(index);
            } else if (event.key === "Escape") {
              onClose();
            }
          }}
        />
        <ul className="palette-list">
          {filtered.map((file, position) => (
            <li
              key={file}
              className={
                position === index ? "palette-item selected" : "palette-item"
              }
              onMouseEnter={() => setIndex(position)}
              onClick={() => openAt(position)}
            >
              <span>{file}</span>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="palette-empty">No matching files</li>
          )}
        </ul>
      </div>
    </div>
  );
}
