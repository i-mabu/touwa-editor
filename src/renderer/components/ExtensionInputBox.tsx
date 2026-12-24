// 🧩 拡張の入力ボックス。
//
// 💡 入力値は確定時に Main へだけ返し、要求した拡張以外へは渡らない。
// 💡 password 指定時は表示を伏せる。Esc・背景クリックはキャンセル。

import { useEffect, useRef, useState } from "react";
import type { ExtensionInputBoxRequest } from "../../preload/preload.ts";

export function ExtensionInputBox({
  request,
  onResult,
}: {
  request: ExtensionInputBoxRequest;
  onResult: (value: string | null) => void;
}) {
  const [value, setValue] = useState(request.value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <div className="overlay" onClick={() => onResult(null)}>
      <div className="palette" onClick={(event) => event.stopPropagation()}>
        {request.prompt && (
          <div className="inputbox-prompt">{request.prompt}</div>
        )}
        <input
          ref={inputRef}
          className="palette-input"
          type={request.password ? "password" : "text"}
          autoComplete="off"
          value={value}
          placeholder={request.placeHolder || "入力してください"}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onResult(value);
            } else if (event.key === "Escape") {
              onResult(null);
            }
          }}
        />
        <div className="quickpick-footer">
          <span>{request.extensionId}</span>
          <button onClick={() => onResult(value)}>確定</button>
          <button onClick={() => onResult(null)}>キャンセル</button>
        </div>
      </div>
    </div>
  );
}
