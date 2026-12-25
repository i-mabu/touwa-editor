// 🎨 Workbench icons.
//
// 💡 Small stroke icons drawn in the VS Code codicon spirit:
// 💡 24px grid, 1.5px stroke, currentColor. No icon font and no
// 💡 external assets, so the sandboxed renderer stays self-contained.

import type { ReactNode } from "react";

export type IconName =
  | "files"
  | "search"
  | "source-control"
  | "debug"
  | "extensions"
  | "gear"
  | "folder-open"
  | "split"
  | "layout-sidebar"
  | "layout-panel"
  | "close"
  | "chevron-right"
  | "error"
  | "warning"
  | "branch"
  | "terminal"
  | "problems"
  | "tasks"
  | "logo"
  | "new-file"
  | "new-folder";

const PATHS: Record<IconName, ReactNode> = {
  files: (
    <>
      <path d="M8 3h7l4 4v14H8z" />
      <path d="M15 3v4h4" />
      <path d="M5 6v15h11" opacity="0.55" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 21 21" />
    </>
  ),
  "source-control": (
    <>
      <circle cx="6" cy="5" r="2.4" />
      <circle cx="6" cy="19" r="2.4" />
      <circle cx="18" cy="7" r="2.4" />
      <path d="M6 7.4v9.2" />
      <path d="M18 9.4c0 5-6 3.6-9.4 5.4" />
    </>
  ),
  debug: (
    <>
      <path d="M7 4.5v15l13-7.5z" />
      <path d="M4 4.5v15" opacity="0.55" />
    </>
  ),
  extensions: (
    <>
      <rect x="3.5" y="3.5" width="8" height="8" rx="1" />
      <rect x="12.5" y="12.5" width="8" height="8" rx="1" />
      <path d="M15 3.5h5.5V9" />
      <path d="M3.5 15v5.5H9" />
    </>
  ),
  gear: (
    <>
      <g fill="currentColor" stroke="none">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <rect
            key={angle}
            x="10.7"
            y="2.4"
            width="2.6"
            height="4.4"
            rx="0.7"
            transform={`rotate(${angle} 12 12)`}
          />
        ))}
      </g>
      <circle cx="12" cy="12" r="6" strokeWidth="2.8" />
      <circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none" />
    </>
  ),
  "folder-open": (
    <>
      <path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v2H6L3.6 19a1 1 0 0 0 1 1.3h14.6a1 1 0 0 0 1-.8L22 12H6" />
    </>
  ),
  split: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <path d="M12 4.5v15" />
    </>
  ),
  "layout-sidebar": (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <path d="M9.5 4.5v15" />
      <rect x="5" y="6" width="3" height="12" fill="currentColor" stroke="none" opacity="0.5" />
    </>
  ),
  "layout-panel": (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <path d="M3.5 14h17" />
      <rect x="5" y="15.5" width="14" height="2.5" fill="currentColor" stroke="none" opacity="0.5" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  "chevron-right": <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  error: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4 21.5 20h-19z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17.2" r="0.4" fill="currentColor" />
    </>
  ),
  branch: (
    <>
      <circle cx="7" cy="5" r="2.2" />
      <circle cx="7" cy="19" r="2.2" />
      <circle cx="17" cy="7" r="2.2" />
      <path d="M7 7.2v9.6M17 9.2c0 4.4-5.4 3.2-8.2 4.8" />
    </>
  ),
  terminal: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="1.5" />
      <path d="m7 9 3.5 3L7 15M13 15.5h4.5" />
    </>
  ),
  problems: (
    <>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M7.2 7.2l3.6 3.6M10.8 7.2l-3.6 3.6" />
      <path d="m16.5 13.5 4.5 7h-9z" opacity="0.8" />
    </>
  ),
  tasks: (
    <>
      <path d="m4 6 1.8 1.8L9.5 4" />
      <path d="M12 6h8M4 12.5l1.8 1.8 3.7-3.8M12 12.5h8M4 19l1.8 1.8 3.7-3.8M12 19h8" />
    </>
  ),
  "new-file": (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4M12 11v6M9 14h6" />
    </>
  ),
  "new-folder": (
    <>
      <path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M12 11v6M9 14h6" />
    </>
  ),
  logo: (
    <>
      <path d="M14.5 3.5 20 8l-8.5 12.5L6 16z" fill="currentColor" stroke="none" opacity="0.9" />
      <path d="M6 16 3.5 20.5 11.5 20.5" fill="currentColor" stroke="none" opacity="0.55" />
    </>
  ),
};

/** 💡 One workbench icon at the requested pixel size. */
export function Icon({
  name,
  size = 24,
}: {
  name: IconName;
  size?: number;
}) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}

// 💡 拡張子ごとの色と短い字形。Seti 風に色で見分けられるようにする。
const FILE_GLYPHS: Record<string, { glyph: string; color: string }> = {
  ts: { glyph: "TS", color: "#519aba" },
  tsx: { glyph: "TS", color: "#519aba" },
  mts: { glyph: "TS", color: "#519aba" },
  js: { glyph: "JS", color: "#cbcb41" },
  jsx: { glyph: "JS", color: "#cbcb41" },
  mjs: { glyph: "JS", color: "#cbcb41" },
  cjs: { glyph: "JS", color: "#cbcb41" },
  json: { glyph: "{}", color: "#cbcb41" },
  md: { glyph: "M↓", color: "#519aba" },
  css: { glyph: "#", color: "#519aba" },
  scss: { glyph: "#", color: "#f55385" },
  html: { glyph: "<>", color: "#e37933" },
  py: { glyph: "Py", color: "#3572a5" },
  rs: { glyph: "Rs", color: "#dea584" },
  go: { glyph: "Go", color: "#00add8" },
  java: { glyph: "Ja", color: "#cc3e44" },
  c: { glyph: "C", color: "#519aba" },
  cpp: { glyph: "C+", color: "#519aba" },
  h: { glyph: "H", color: "#a074c4" },
  cs: { glyph: "C#", color: "#68217a" },
  rb: { glyph: "Rb", color: "#cc342d" },
  php: { glyph: "Php", color: "#a074c4" },
  sh: { glyph: "$_", color: "#89e051" },
  yml: { glyph: "Y", color: "#cb3837" },
  yaml: { glyph: "Y", color: "#cb3837" },
  toml: { glyph: "T", color: "#9c4221" },
  png: { glyph: "▦", color: "#a074c4" },
  jpg: { glyph: "▦", color: "#a074c4" },
  svg: { glyph: "▦", color: "#ffb13b" },
  lock: { glyph: "Lk", color: "#8a8a8a" },
  gitignore: { glyph: "G", color: "#f14e32" },
};

/** 💡 ファイル名から色付きの短い字形アイコンを作る。 */
export function FileIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  const ext = lower.includes(".")
    ? lower.slice(lower.lastIndexOf(".") + 1)
    : lower;
  const entry = FILE_GLYPHS[ext] ?? FILE_GLYPHS[lower];
  return (
    <span
      className="file-icon"
      aria-hidden="true"
      style={entry ? { color: entry.color } : undefined}
    >
      {entry ? entry.glyph : "≡"}
    </span>
  );
}
