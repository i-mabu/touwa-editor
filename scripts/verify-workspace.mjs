// -----------------------------------------------------------
// 📂 Workspace verification: the file-service surface and its
// path-safety primitives are present in the sources.
// -----------------------------------------------------------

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

requireTokens("src/main/workspace/path-security.ts", [
  "path.resolve",
  "startsWith",
  "realpath",
]);

requireTokens("src/main/workspace/workspace-service.ts", [
  "listDirectory",
  "statWorkspaceFile",
  "searchWorkspace",
  "replaceInWorkspace",
  "writeAtomic",
  "rename",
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

if (failures > 0) {
  console.error(`${failures} workspace check(s) failed`);
  process.exit(1);
}
console.log("verify-workspace: all checks passed");
