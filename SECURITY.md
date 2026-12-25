# SECURITY

[English](SECURITY.md) | [日本語](SECURITY.ja.md)

This page is the English summary. The full, detailed policy is in
[SECURITY.ja.md](SECURITY.ja.md) (Japanese); where the two differ in
detail, the Japanese text is the reference.

## Reporting a vulnerability

Please report through GitHub Security Advisories (private), not a
public issue. The issue template's contact link points there too.

## Security model

Touwa Editor's principle is: touch only inside the opened folder,
and only through validated operations.

### Renderer isolation

- `contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`
- Preload exposes only the typed `window.touwa` API — no raw
  `ipcRenderer`, no Node.js APIs, no generic channel sending
- New windows are denied across the board (https links open in the
  OS browser), as is navigation outside the app
- Permission requests (camera etc.) are all denied

### Workspace boundary

- Every file operation is validated in the Main process against the
  workspace boundary, including real-path (symlink) resolution,
  before it runs
- Protected paths such as `.git` are guarded against writes

### IPC

- IPC arguments are validated in Main; the renderer is never
  trusted. See [docs/IPC_API.md](docs/IPC_API.md) (Japanese) for the
  contract

### Process execution

- Processes run with `shell: false`, bare executable names only,
  arguments as an array, through a shared runner
- Tasks and debug configurations run only when the user starts them
  manually; nothing executes automatically

### Extensions

- Extensions run only when explicitly enabled in the Extensions
  panel, each in its own child process with `vm` isolation in the
  Extension Host
- APIs are limited to the permissions declared in the manifest;
  compatibility is judged by `apiVersion` and `engines.touwa`

### Language server / debugger

- The bundled TypeScript language server and debug adapters are
  started by Main with the same process-execution rules; a
  workspace-provided server is preferred only where the docs say so

## Verification

Structure and security invariants are checked by
`npm run verify:security` and the test suite, and CI runs them on every
push and pull request.
