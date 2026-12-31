// 📦 ビルド成果物の検証。
// 💡 verify:all はソースの存在確認のみのため、Build後にこちらで
// 💡 out/ の必須ファイルとパッケージ同梱前提を確認する。同梱漏れや
// 💡 出力名の変更を、リリース成功のまま出荷しないための検査。

import { existsSync, readFileSync, statSync } from "node:fs";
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

// 💡 起動に必須の成果物。preloadはmain.tsが参照する実ファイル名と合わせる。
for (const rel of [
  "out/main/main.js",
  "out/main/extension-host.js",
  "out/preload/preload.cjs",
  "out/renderer/index.html",
]) {
  const target = path.join(root, rel);
  check(
    existsSync(target) && statSync(target).size > 0,
    `${rel} exists and is not empty`,
  );
}

// 🛡️ sandbox有効時のpreloadはESM importを使えない。成果物が
// 💡 CommonJS（require）であることを中身でも確認する。
const preloadOut = path.join(root, "out/preload/preload.cjs");
if (existsSync(preloadOut)) {
  const preloadText = readFileSync(preloadOut, "utf8");
  check(
    !/^\s*import\s/m.test(preloadText),
    "preload.cjs contains no ESM import (sandbox cannot load it)",
  );
  check(
    preloadText.includes('require("electron")') ||
      preloadText.includes("require('electron')"),
    "preload.cjs loads electron via require",
  );
}
const mainOut = path.join(root, "out/main/main.js");
if (existsSync(mainOut)) {
  check(
    readFileSync(mainOut, "utf8").includes("preload.cjs"),
    "built main.js references preload.cjs",
  );
}

const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
check(
  pkg.main === "out/main/main.js",
  "package.json main entry matches the build output",
);
check(
  Array.isArray(pkg.build?.files) && pkg.build.files.includes("out/**/*"),
  "electron-builder files include out/**/*",
);
// 💡 外部プロセスとして起動するもの・ネイティブモジュールはasar内から
// 💡 実行できないため、asarUnpackで実ファイルとして同梱する。
const asarUnpack = Array.isArray(pkg.build?.asarUnpack)
  ? pkg.build.asarUnpack
  : [];
for (const entry of [
  "node_modules/typescript-language-server/**",
  "node_modules/typescript/**",
  "node_modules/node-pty/**",
]) {
  check(asarUnpack.includes(entry), `asarUnpack includes ${entry}`);
}
// 💡 実行時に必要な依存がdependencies側にあること（devDependenciesだと
// 💡 パッケージへ同梱されない）。
for (const dependency of ["node-pty", "typescript-language-server", "typescript"]) {
  check(
    typeof pkg.dependencies?.[dependency] === "string",
    `${dependency} is a runtime dependency`,
  );
}
// 💡 package.jsonとlockfileのバージョンずれを検知する。
const lock = JSON.parse(
  readFileSync(path.join(root, "package-lock.json"), "utf8"),
);
check(
  lock.version === pkg.version &&
    lock.packages?.[""]?.version === pkg.version,
  "package-lock.json version matches package.json",
);

// 💡 拡張API版の表記がREADME・ドキュメントと正本でずれていないか。
const apiSource = readFileSync(
  path.join(root, "src/shared/extension-api.ts"),
  "utf8",
);
const apiVersion = /EXTENSION_API_VERSION = "([^"]+)"/.exec(apiSource)?.[1];
for (const [doc, pattern] of [
  ["README.en.md", /extension API is versioned independently as `([^`]+)`/],
  ["docs/EXTENSIONS.md", /拡張APIの現在のバージョンは \*\*([^*]+)\*\*/],
  ["docs/EXTENSION_GUIDE.md", /現在の拡張APIは `([^`]+)`/],
]) {
  const text = readFileSync(path.join(root, doc), "utf8");
  check(
    pattern.exec(text)?.[1] === apiVersion,
    `${doc} current extension API version matches ${apiVersion}`,
  );
}

if (failures > 0) {
  console.error(`${failures} dist check(s) failed`);
  process.exit(1);
}
console.log("verify-dist: all checks passed");
