// 🎛️ Command palette quick input (F1), VS Code style at the top.
//
// 💡 Lists every command through the fuzzy filter; arrow keys move,
// Enter runs, Escape closes.

import { useEffect, useMemo, useRef, useState } from "react";
import { fuzzyFilter } from "../state/fuzzy.ts";

export type PaletteCommand = {
  id: string;
  title: string;
  shortcut?: string;
  run: () => void;
};

export function CommandPalette({
  commands,
  onClose,
}: {
  commands: PaletteCommand[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(
    () => fuzzyFilter(query, commands, (command) => command.title),
    [query, commands],
  );

  useEffect(() => {
    setIndex(0);
  }, [query]);

  const runAt = (position: number): void => {
    const command = filtered[position];
    if (!command) return;
    onClose();
    command.run();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="palette" onClick={(event) => event.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette-input"
          value={query}
          placeholder="> Type the name of a command..."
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
              runAt(index);
            } else if (event.key === "Escape") {
              onClose();
            }
          }}
        />
        <ul className="palette-list">
          {filtered.map((command, position) => (
            <li
              key={command.id}
              className={
                position === index ? "palette-item selected" : "palette-item"
              }
              onMouseEnter={() => setIndex(position)}
              onClick={() => runAt(position)}
            >
              <span>{command.title}</span>
              {command.shortcut && (
                <span className="palette-shortcut">{command.shortcut}</span>
              )}
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="palette-empty">No matching commands</li>
          )}
        </ul>
      </div>
    </div>
  );
}
