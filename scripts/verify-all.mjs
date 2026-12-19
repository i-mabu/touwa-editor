// ------------------------------------------------------------
// ✅ Runs every verification script in phase order and stops at
// the first failure.
// ------------------------------------------------------------

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));

const scripts = [
  "verify-security.mjs",
  "verify-workspace.mjs",
  "verify-electron.mjs",
  "verify-phase2.mjs",
  "verify-phase3.mjs",
  "verify-phase4.mjs",
];

for (const script of scripts) {
  console.log(`\n=== ${script} ===`);
  const result = spawnSync(process.execPath, [path.join(dir, script)], {
    stdio: "inherit",
  });
  if (result.status !== 0) {
    console.error(`\n${script} failed`);
    process.exit(1);
  }
}

console.log("\nAll verifications passed.");
