// ⚡ Electron verification: the app skeleton is wired up — main,
// preload, renderer entry, build config and packaging metadata.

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

for (const rel of [
  "src/main/main.ts",
  "src/preload/preload.ts",
  "src/renderer/App.tsx",
  "src/renderer/main.tsx",
  "src/renderer/index.html",
  "electron.vite.config.ts",
]) {
  check(existsSync(path.join(root, rel)), `${rel} exists`);
}

const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
check(
  pkg.main === "out/main/main.js",
  "package.json main entry is out/main/main.js",
);
check(
  pkg.build?.appId === "com.touwa.editor",
  "electron-builder appId is com.touwa.editor",
);
check(
  pkg.build?.productName === "Touwa Editor",
  "electron-builder productName is Touwa Editor",
);
check(
  typeof pkg.devDependencies?.electron === "string",
  "electron is a devDependency",
);

const config = readFileSync(path.join(root, "electron.vite.config.ts"), "utf8");
check(config.includes("node-pty"), "electron-vite keeps node-pty external");
// 🛡️ sandbox有効時のpreloadはESM importを使えないため、出力は
// 💡 CommonJS（.cjs）でなければならない（真っ黒画面の再発防止）。
check(
  config.includes('format: "cjs"') && config.includes("[name].cjs"),
  "electron-vite builds the preload as CommonJS (.cjs) for the sandbox",
);
const mainSource = readFileSync(path.join(root, "src/main/main.ts"), "utf8");
check(
  mainSource.includes("preload.cjs") && !mainSource.includes("preload.mjs"),
  "main.ts loads the CommonJS preload",
);

if (failures > 0) {
  console.error(`${failures} electron check(s) failed`);
  process.exit(1);
}
console.log("verify-electron: all checks passed");
