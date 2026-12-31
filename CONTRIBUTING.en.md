# CONTRIBUTING

[日本語](CONTRIBUTING.md) | [English](CONTRIBUTING.en.md)

Thank you for contributing.

## Flow

1. **Open an issue** — there are templates for bug reports, feature
   requests and tasks. Blank issues are disabled
2. **Create a branch** — name it after the change, e.g. `feat/...`,
   `fix/...`, `chore/...`
3. **Implement** — follow the existing structure (Main services / IPC
   / Preload / Renderer panes). A new IPC channel also requires
   updating `docs/IPC_API.md`
4. **Verify** — make sure all of these pass
   - `npm run typecheck`
   - `npm test`
   - `npm run verify:all`
   - `npm run build`
5. **Open a PR** — fill in the template (summary, reason, changes,
   verification results). Merge by rebasing once CI is green

## Commits

- English Conventional Commits (`feat:` / `fix:` / `docs:` /
  `test:` / `chore:` etc.)
- One concern per commit

## Coding policy

- Never bring Node.js APIs into the renderer (verification scripts
  check this too)
- New file operations in Main must go through the workspace-boundary
  check
- Child processes go through the shared runner (keep
  `shell: false`)
- README is Japanese-first (`README.md`) with an English version
  (`README.en.md`); CONTRIBUTING and SECURITY are likewise Japanese-first
  (`*.md`) with English versions (`*.en.md`), with a language switcher
  at the top). Keep both sides in step when you change one. Other
  documents are unified in Japanese

## Dependencies

- `package-lock.json` is the lockfile of record. CI installs with
  `npm ci` and audits the locked tree with
  `npm audit --audit-level=high`.
- Dependabot proposes weekly updates: minor/patch updates are grouped
  into one PR per ecosystem, major updates arrive as separate PRs and
  are reviewed one by one.
- To update manually, run `npm update` (or `npm install <pkg>@<version>`
  for a major bump), commit `package.json` and `package-lock.json`
  together, and run `npm test`, `npm run verify:all` and `npm run build`.
- To roll back a dependency update, revert the update commit (both
  `package.json` and `package-lock.json`) and reinstall with `npm ci`.

## Security-related changes

For changes touching the workspace boundary, IPC argument validation,
or process execution, describe the considerations in the PR's
security section and add corresponding tests.
