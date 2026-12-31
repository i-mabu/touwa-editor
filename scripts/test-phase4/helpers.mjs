// 🧩 Phase 4 テストの共通部（import の再輸出と補助関数）。
// 💡 test-phase4.mjs から登録順のまま分割した各 part がここから読み込む。

import {
  parseExtensionManifest,
} from "../../src/main/extensions/extensions-service.ts";
import assert from "node:assert/strict";
export { assert };
export {
  execSync,
} from "node:child_process";
import fs from "node:fs";
export { fs };
import os from "node:os";
export { os };
import path from "node:path";
export { path };
export {
  test,
} from "node:test";
export {
  EXTENSION_API_VERSION,
  engineSatisfied,
  parseExtensionManifest,
  scanExtensions,
} from "../../src/main/extensions/extensions-service.ts";
export {
  EXTENSION_CAPABILITIES,
  evaluateExtensionCompatibility,
  evaluateVersionRange,
} from "../../src/shared/extension-api.ts";
export {
  SETTING_DEFS,
  settingDef,
  validateSettingValue,
} from "../../src/main/settings/settings-schema.ts";
export {
  COLOR_THEME_IDS,
  COLOR_THEMES,
  DEFAULT_COLOR_THEME_ID,
  isColorThemeId,
  resolveColorTheme,
} from "../../src/shared/color-themes.ts";
export {
  getEffectiveSettings,
  mergeSettings,
  parseSettingsFile,
  setUserSetting,
} from "../../src/main/settings/settings-service.ts";
export {
  cancelProgress,
  deliverWebviewMessage,
  emitExtensionEvent,
  extensionStartBlocker,
  invokeExtensionCommand,
  invokeLanguageProviders,
  listExtensionDebugConfigurations,
  listExtensionTasks,
  runExtensionTask,
  startExtensionDebugConfiguration,
  stopExtensionTask,
  invokeStatusBarItem,
  invokeTreeItem,
  invokeKeybinding,
  loadEnabledExtensions,
  resolveEditorRequest,
  resolveInputBox,
  resolveNotification,
  resolveQuickPick,
  resolveExtensionEntry,
  saveEnabledExtensions,
  startExtension,
  stateOf,
  stopExtension,
} from "../../src/main/extensions/extension-host-manager.ts";
export {
  createExtensionStorage,
} from "../../src/main/extensions/extension-storage.ts";

export function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "touwa-phase4-"));
}

export function writeExtension(base, manifest, code) {
  const dir = path.join(base, manifest.name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify(manifest));
  if (code !== undefined) {
    fs.writeFileSync(path.join(dir, "main.js"), code);
  }
  return dir;
}

// 🔐 設定・秘密情報は拡張ごとに分離し、秘密情報は暗号化して保管する。
export function fakeCipher(available = true) {
  return {
    isAvailable: () => available,
    encrypt: (text) => Buffer.from([...Buffer.from(text, "utf8")].reverse()),
    decrypt: (buffer) => Buffer.from([...buffer].reverse()).toString("utf8"),
  };
}

export function storageExtension(base, name, capabilities) {
  const manifest = {
    name,
    version: "1.0.0",
    apiVersion: "^1.7.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: `${name}.write`, title: "Write" },
        { command: `${name}.read`, title: "Read" },
        { command: `${name}.clear`, title: "Clear" },
        { command: `${name}.badKey`, title: "BadKey" },
      ],
    },
    capabilities,
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = (context) => {
       touwa.commands.registerCommand("${name}.write", async () => {
         const config = touwa.workspace.getConfiguration("demo");
         await config.update("count", 3);
         await config.update("label", "hello");
         await context.secrets.store("token", "s3cr3t-value");
         return "written";
       });
       touwa.commands.registerCommand("${name}.read", async () => {
         const config = touwa.workspace.getConfiguration("demo");
         return [
           await config.get("count", 0),
           await config.get("missing", "fallback"),
           await config.has("label"),
           (await config.keys()).join(","),
           await touwa.secrets.get("token"),
         ].join(":");
       });
       touwa.commands.registerCommand("${name}.clear", async () => {
         const config = touwa.workspace.getConfiguration("demo");
         await config.update("count", undefined);
         const deleted = await touwa.secrets.delete("token");
         return [
           await config.get("count", -1),
           deleted,
           await touwa.secrets.get("token"),
         ].join(":");
       });
       touwa.commands.registerCommand("${name}.badKey", async () => {
         await touwa.secrets.store("../escape", "x");
         return "stored";
       });
     };`,
  );
  return {
    dir,
    info: parseExtensionManifest(
      JSON.stringify(manifest),
      "user",
      name,
      "1.14.0",
    ),
  };
}
