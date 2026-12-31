# Touwa Editor

[日本語](README.md) | [English](README.en.md)

Touwa Editor is a desktop code editor built with Electron + React +
Monaco Editor. It is a fully local editor that handles file editing,
workspace-wide search and replace, Git, TypeScript language-server
integration, a terminal, a debugger, task running, settings, and
extensions (only explicitly enabled ones run in the Extension Host)
in a single app.

| Item | Detail |
| --- | --- |
| Status | In development (Phases 1–4 complete) |
| Runs on | Local (Windows desktop app; Linux AppImage builds also exist) |
| Implementation | Electron 45 / React 19 / TypeScript 5.9 / Monaco Editor 0.58 |

The Japanese README ([README.md](README.md)) carries the full
feature list, including every extension API area. This page is the
English overview.

## Features

- **Workbench**: a VS Code-style layout — slim title bar with a
  centered search box, icon activity bar (settings pinned to the
  bottom), resizable sidebar, breadcrumbs, a bottom panel for
  Problems / Tasks / Terminal (Ctrl+J, Ctrl+`), branch and
  error/warning counts in the status bar, top quick input for the
  command palette and quick open, and bottom-right toast
  notifications, in the VS Code Dark Modern gray palette
- **Editing**: tabs, up to two editor groups (side-by-side split),
  external-change detection (recursive watching deep into the tree,
  including on Linux) with conflict banners, command palette (F1),
  quick open (Ctrl+P), go to line (Ctrl+G)
- **Search**: workspace-wide full-text search and replace
  (case-sensitive and regular-expression modes, with limits)
- **Git**: status, stage/unstage/discard, commit, fetch/pull
  (fast-forward only)/push, history
- **Diagnostics**: `tsc` checks using the workspace TypeScript,
  resident language-server diagnostics, and diagnostics from enabled
  extensions, unified in the Problems panel
- **LSP**: completion, hover and signature help for TypeScript /
  JavaScript (a bundled typescript-language-server, preferring a
  workspace-provided one when present)
- **Terminal**: an interactive shell over a PTY (node-pty) where
  available, with automatic fallback to pipe mode
- **Debugger**: a built-in Node.js debugger (CDP; TypeScript via type
  stripping) for .js / .mjs / .cjs / .ts / .mts, Python (debugpy) and
  Go (dlv) over DAP when detected, detection and guidance for Rust /
  C / C++ / Ruby, and external DAP adapters definable in
  `.touwa/debug.json`. Breakpoints toggle from the gutter
- **Tasks**: commands defined in `.touwa/tasks.json`, run manually
  only (never automatically), stoppable while running
- **Settings**: three-layer merge — defaults ← user settings ←
  workspace settings (`.touwa/settings.json`)
- **Color themes**: Touwa Dark / Touwa Light / Touwa High Contrast,
  plus color and file-icon themes from enabled extensions, switchable
  instantly from the settings panel and command palette (applied to
  the editor and the whole UI / explorer, saved to user settings;
  falls back to the built-in look while an extension is disabled)
- **Extensions**: manifests are detected in the user folder and
  `.touwa/extensions`; only extensions explicitly enabled in the
  Extensions panel run in the Extension Host (one child process per
  extension, `vm` isolation). APIs are limited to declared
  permissions — commands, notifications, workspace read/write,
  terminal creation, debug start, event subscriptions, status bar,
  quick pick, input boxes, progress, output channels, tree views,
  webview panels, settings, secret storage, diagnostics, file
  watching, workspace search, language features (completion, hover,
  go to definition), task/debug configuration providers, snippets and
  keybindings, color/file-icon themes, editor and tab access, safe
  built-in command execution, and read-only information about limits
  and formats across the extension surface. Nothing executes by
  default. The extension API is versioned independently as `1.106.0`,
  with compatibility judged by both `apiVersion` and
  `engines.touwa`. See [docs/EXTENSIONS.md](docs/EXTENSIONS.md)
  (Japanese) for the full catalog

## Security policy

- The renderer runs with `contextIsolation: true`,
  `nodeIntegration: false` and `sandbox: true`, and never touches
  Node.js APIs
- Every file operation is validated in the Main process against the
  workspace boundary (including real-path resolution) before it runs
- Processes always run with `shell: false`, bare executable names
  only, and arguments passed as an array
- See [SECURITY.en.md](SECURITY.en.md) and
  [docs/IPC_API.md](docs/IPC_API.md) (Japanese) for details

## Development

Prerequisite: Node.js 22.18 or later.

```sh
npm install
npm run dev        # start in development mode
npm run typecheck  # type check
npm test           # tests
npm run verify:all # structure and security verification
npm run build      # build into out/
npm run package    # Windows NSIS installer (release/)
```

One-command build (dependency install through build):

```sh
./build.sh     # macOS / Linux
build.bat      # Windows
```

## Documentation

Most project documents are currently written in Japanese. Start from
the [docs index](docs/README.en.md).

- [ARCHITECTURE.md](ARCHITECTURE.md) — structure and design decisions
- [DESIGN.md](DESIGN.md) — parity list and decision log
- [DEVELOPMENT.md](DEVELOPMENT.md) — development procedure
- [TESTING.md](TESTING.md) — tests and verification
- [ROADMAP.md](ROADMAP.md) — phase plan
- [SECURITY.en.md](SECURITY.en.md) ([日本語](SECURITY.md)) — security
  model
- [CONTRIBUTING.en.md](CONTRIBUTING.en.md) ([日本語](CONTRIBUTING.md)) —
  contribution procedure
- [RELEASE.md](RELEASE.md) — release procedure
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — user guide
- [docs/IPC_API.md](docs/IPC_API.md) — IPC contract
- [docs/SETTINGS.md](docs/SETTINGS.md) — settings reference
- [docs/TASKS.md](docs/TASKS.md) — task definitions
- [docs/EXTENSIONS.md](docs/EXTENSIONS.md) /
  [docs/EXTENSION_GUIDE.md](docs/EXTENSION_GUIDE.md) — extensions
- [docs/DEBUGGING.md](docs/DEBUGGING.md) — debugging
- [docs/KEYBOARD_SHORTCUTS.md](docs/KEYBOARD_SHORTCUTS.md) — shortcuts
- [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) — known limitations
- [docs/adr/](docs/adr/) — Architecture Decision Records

## License

MIT
