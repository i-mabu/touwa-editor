// ✅ Runs every verification script and reports every failure.
//
// 💡 scripts/verify-*.mjs を自動発見するため、新しい検証スクリプトの
// 💡 登録漏れで無言で実行されない事態を防ぐ。verify-dist は Build 後の
// 💡 成果物検査のため対象外（CI/Release の Build 直後に実行する）。
// 💡 あわせて scripts/test-*.mjs が package.json の test へ登録済みかも
// 💡 確認し、新規テストの登録漏れを検知する。

import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, "..");

// 💡 実行順はフェーズ順を保ち、未知のものは名前順で後ろに付ける。
const preferredOrder = [
  "verify-security.mjs",
  "verify-workspace.mjs",
  "verify-electron.mjs",
  "verify-phase2.mjs",
  "verify-phase3.mjs",
  "verify-phase4.mjs",
];
const discovered = readdirSync(dir)
  .filter(
    (name) =>
      name.startsWith("verify-") &&
      name.endsWith(".mjs") &&
      name !== "verify-all.mjs" &&
      name !== "verify-dist.mjs",
  )
  .sort();
const scripts = [
  ...preferredOrder.filter((name) => discovered.includes(name)),
  ...discovered.filter((name) => !preferredOrder.includes(name)),
];

let failures = 0;
for (const script of scripts) {
  console.log(`\n=== ${script} ===`);
  const result = spawnSync(process.execPath, [path.join(dir, script)], {
    stdio: "inherit",
    cwd: root,
    timeout: 120_000,
  });
  if (result.error) {
    failures += 1;
    console.error(`\n${script} failed to run: ${result.error.message}`);
  } else if (result.status !== 0) {
    failures += 1;
    console.error(
      `\n${script} failed (status ${result.status}, signal ${result.signal})`,
    );
  }
}

// 💡 テストファイルの登録漏れ確認。
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const testCommand = pkg.scripts?.test ?? "";
for (const name of readdirSync(dir).filter(
  (entry) => entry.startsWith("test-") && entry.endsWith(".mjs"),
)) {
  if (!testCommand.includes(`scripts/${name}`)) {
    failures += 1;
    console.error(
      `\nFAIL - scripts/${name} is not registered in package.json test script`,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} verification(s) failed.`);
  process.exit(1);
}
console.log("\nAll verifications passed.");
