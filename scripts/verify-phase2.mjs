// ----------------------------------------------------------
// 🗂️ Phase 2 verification: tabs, multi-cursor editor groups,
// search/replace, the watcher and the palette/quick-open UI.
// ----------------------------------------------------------

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;

function check(condition, message) {
  if (condition) {
    console.log(`ok - ${message}`);
  } else {
    failures += 1;
    console.error(`FAIL - ${message}`);
  }
}

function requireTokens(rel, tokens) {
  const content = readFileSync(path.join(root, rel), "utf8");
  for (const token of tokens) {
    check(content.includes(token), `${rel} contains ${JSON.stringify(token)}`);
  }
}

requireTokens("src/main/workspace/workspace-service.ts", [
  "listDirectory",
  "statWorkspaceFile",
  "searchWorkspace",
  "replaceInWorkspace",
  "writeAtomic",
  "File changed on disk",
  "listWorkspaceFiles",
  "createWorkspaceEntry",
  "renameWorkspaceEntry",
  "deleteWorkspaceEntry",
]);

requireTokens("src/main/workspace/watcher.ts", [
  "createWorkspaceWatcher",
  "fs.watch",
  "DEBOUNCE_MS",
]);

requireTokens("src/main/ipc/register-ipc.ts", [
  "workspace:listDir",
  "workspace:search",
  "workspace:replace",
  "file:stat",
  "workspace:changed",
]);

requireTokens("src/preload/preload.ts", [
  "listDir",
  "onChanged",
  "file:stat",
  "search",
  "replace",
]);

requireTokens("src/renderer/state/tabs.ts", [
  "splitActiveTabRight",
  "closeGroup",
  "externalChanged",
  "isDirty",
]);

requireTokens("src/renderer/components/Explorer.tsx", [
  "onListDir",
  "expanded",
]);

requireTokens("src/renderer/components/SearchPanel.tsx", [
  "onSearch",
  "onReplaceAll",
  "regex",
]);

requireTokens("src/renderer/App.tsx", [
  "multiCursorModifier",
  "Split Right",
  "conflict-banner",
  "Save All",
  "CommandPalette",
  "QuickOpen",
  "activateNextTab",
  "editor.action.gotoLine",
]);

requireTokens("src/renderer/components/CommandPalette.tsx", [
  "fuzzyFilter",
  "PaletteCommand",
]);

requireTokens("src/renderer/components/QuickOpen.tsx", [
  "fuzzyFilter",
  "Type a file name",
]);

requireTokens("src/renderer/state/fuzzy.ts", ["fuzzyScore", "fuzzyFilter"]);

const app = readFileSync(path.join(root, "src/renderer/App.tsx"), "utf8");
for (const forbidden of ["node:fs", "node:path", "child_process"]) {
  check(
    !app.includes(forbidden),
    `App.tsx does not reference ${forbidden} (renderer stays sandboxed)`,
  );
}

if (failures > 0) {
  console.error(`${failures} phase2 check(s) failed`);
  process.exit(1);
}
console.log("verify-phase2: all checks passed");
