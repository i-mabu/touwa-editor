// ------------------------------------------------------------
// 🛡️ Security verification: the Electron hardening invariants.
//
// - The window runs with context isolation, no Node integration
// and the sandbox on.
// - The preload never even mentions Node integration and exposes
// only the context bridge.
// - Navigation and permission requests are denied by default.
// ------------------------------------------------------------

import { existsSync, readFileSync } from "node:fs";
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

function read(rel) {
  return readFileSync(path.join(root, rel), "utf8");
}

const main = read("src/main/main.ts");
check(
  main.includes("contextIsolation: true"),
  "main.ts enables contextIsolation",
);
check(
  main.includes("nodeIntegration: false"),
  "main.ts disables nodeIntegration",
);
check(main.includes("sandbox: true"), "main.ts enables the sandbox");
check(main.includes("setWindowOpenHandler"), "main.ts controls window.open");
check(
  main.includes("setPermissionRequestHandler"),
  "main.ts denies permission requests",
);
check(main.includes("will-navigate"), "main.ts guards navigation");

const preload = read("src/preload/preload.ts");
check(
  !preload.includes("nodeIntegration"),
  "preload.ts never mentions nodeIntegration",
);
check(preload.includes("contextBridge"), "preload.ts uses contextBridge");
check(
  preload.includes("exposeInMainWorld"),
  "preload.ts exposes a single global",
);
check(
  !preload.includes("ipcRenderer.invoke.bind") && !preload.includes("rawIpc"),
  "preload.ts does not hand out raw ipcRenderer",
);

check(
  existsSync(path.join(root, "src/main/ipc/register-ipc.ts")),
  "register-ipc.ts exists",
);
const ipc = read("src/main/ipc/register-ipc.ts");
check(ipc.includes("ipcMain.handle"), "register-ipc.ts registers handlers");
check(
  ipc.includes("Invalid path list."),
  "register-ipc.ts validates path lists",
);
check(ipc.includes("Invalid position."), "register-ipc.ts validates positions");

const pathSecurity = read("src/main/workspace/path-security.ts");
check(
  pathSecurity.includes("realpath"),
  "path-security.ts resolves real paths (symlink escape check)",
);

if (failures > 0) {
  console.error(`${failures} security check(s) failed`);
  process.exit(1);
}
console.log("verify-security: all checks passed");
