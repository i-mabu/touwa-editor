// 🧩 Phase 4 tests: extension manifest parsing/scanning and the
// three-layer settings system.

import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  EXTENSION_API_VERSION,
  engineSatisfied,
  parseExtensionManifest,
  scanExtensions,
} from "../src/main/extensions/extensions-service.ts";
import {
  EXTENSION_CAPABILITIES,
  evaluateExtensionCompatibility,
  evaluateVersionRange,
} from "../src/shared/extension-api.ts";
import {
  SETTING_DEFS,
  settingDef,
  validateSettingValue,
} from "../src/main/settings/settings-schema.ts";
import {
  COLOR_THEME_IDS,
  COLOR_THEMES,
  DEFAULT_COLOR_THEME_ID,
  isColorThemeId,
  resolveColorTheme,
} from "../src/shared/color-themes.ts";
import {
  getEffectiveSettings,
  mergeSettings,
  parseSettingsFile,
  setUserSetting,
} from "../src/main/settings/settings-service.ts";

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "touwa-phase4-"));
}

test("engineSatisfied handles wildcard, caret and exact ranges fail-closed", () => {
  assert.equal(engineSatisfied(undefined, "1.0.0"), true);
  assert.equal(engineSatisfied("*", "1.0.0"), true);
  assert.equal(engineSatisfied("^1.0.0", "1.2.3"), true);
  assert.equal(engineSatisfied("^1.0.0", "2.0.0"), false);
  assert.equal(engineSatisfied("^1.2.0", "1.1.0"), false);
  assert.equal(engineSatisfied("1.0.0", "1.0.0"), true);
  assert.equal(engineSatisfied("1.0.0", "1.0.1"), false);
  assert.equal(engineSatisfied(">=1.0.0", "9.9.9"), true);
  assert.equal(engineSatisfied("latest", "9.9.9"), false);
  assert.equal(engineSatisfied("^1.0.0", "not-a-version"), false);
});

test("version ranges accept partial versions and prerelease targets", () => {
  assert.equal(engineSatisfied("^1", "1.9.0"), true);
  assert.equal(engineSatisfied("^1", "2.0.0"), false);
  assert.equal(engineSatisfied("^1.2", "1.9.0"), true);
  assert.equal(engineSatisfied("^0.2", "0.3.0"), false);
  assert.equal(engineSatisfied("~1", "1.9.0"), true);
  assert.equal(engineSatisfied("~1.2", "1.3.0"), false);
  assert.equal(engineSatisfied(">=1.2", "1.2.0"), true);
  assert.equal(engineSatisfied(">= 1.2.0", "1.2.0"), true);
  assert.equal(engineSatisfied("v1.2.3", "1.2.3"), true);
  assert.equal(engineSatisfied("!=1.2.3", "1.2.4"), true);
  assert.equal(engineSatisfied("1.2", "1.2.9"), true);
  assert.equal(engineSatisfied("1.2", "1.3.0"), false);
  assert.equal(engineSatisfied("^1.0.0", "1.74.0-beta.1"), true);
  assert.equal(
    evaluateVersionRange("99999999999999999999.x", "1.0.0").valid,
    false,
  );
});

test("legacy manifests expire at extension API 2.0", () => {
  const legacy = evaluateExtensionCompatibility({
    engineRequirement: null,
    apiVersionRequirement: null,
    appVersion: "2.0.0",
    extensionApiVersion: "2.0.0",
  });
  assert.equal(legacy.compatible, false);
  assert.equal(legacy.status, "incompatible");
});

test("capability since newer than declared range warns but stays compatible", () => {
  const warned = evaluateExtensionCompatibility({
    engineRequirement: null,
    apiVersionRequirement: "^1.0.0",
    appVersion: "1.74.0",
    extensionApiVersion: "1.67.0",
    capabilities: ["workbench.responseLimitInfo"],
  });
  assert.equal(warned.compatible, true);
  assert.equal(warned.issues.length, 1);
  assert.match(warned.issues[0], /responseLimitInfo/);
  const aligned = evaluateExtensionCompatibility({
    engineRequirement: null,
    apiVersionRequirement: "^1.66.0",
    appVersion: "1.74.0",
    extensionApiVersion: "1.67.0",
    capabilities: ["workbench.responseLimitInfo"],
  });
  assert.deepEqual(aligned.issues, []);
});

test("parseExtensionManifest applies defaults and splits capabilities", () => {
  const info = parseExtensionManifest(
    JSON.stringify({
      name: "hello-ext",
      version: "0.2.1",
      publisher: "acme",
      displayName: "Hello",
      contributes: {
        commands: [{ command: "hello.run", title: "Run Hello" }],
      },
      capabilities: ["commands", "teleport", "workspace.read"],
    }),
    "user",
    "hello-ext",
    "1.0.0",
  );
  assert.equal(info.id, "acme.hello-ext");
  assert.equal(info.displayName, "Hello");
  assert.deepEqual(info.capabilities, ["commands", "workspace.read"]);
  assert.deepEqual(info.unknownCapabilities, ["teleport"]);
  assert.equal(info.commands.length, 1);
  assert.equal(info.compatible, true);
  assert.equal(info.compatibilityStatus, "legacy");
  assert.equal(info.apiVersionRequirement, null);
  assert.deepEqual(info.compatibilityIssues, []);
});

test("parseExtensionManifest rejects bad names and versions", () => {
  assert.throws(
    () =>
      parseExtensionManifest(
        JSON.stringify({ name: "Bad Name!", version: "1.0.0" }),
        "user",
        "x",
        "1.0.0",
      ),
    /name/,
  );
  assert.throws(
    () =>
      parseExtensionManifest(
        JSON.stringify({ name: "ok", version: "1.0" }),
        "user",
        "x",
        "1.0.0",
      ),
    /version/,
  );
});

test("parseExtensionManifest dedupes declarations and validates publisher", () => {
  const info = parseExtensionManifest(
    "\uFEFF" +
      JSON.stringify({
        name: "dup-ext",
        version: "1.0.0-beta.1",
        publisher: "acme",
        capabilities: ["commands", "commands", "teleport", "teleport"],
        activationEvents: ["onStartup", "onStartup"],
        contributes: {
          commands: [
            { command: "dup.run", title: "Run" },
            { command: "dup.run", title: "Run again" },
          ],
        },
      }),
    "user",
    "dup-ext",
    "1.0.0",
  );
  assert.deepEqual(info.capabilities, ["commands"]);
  assert.deepEqual(info.unknownCapabilities, ["teleport"]);
  assert.deepEqual(info.activationEvents, ["onStartup"]);
  assert.equal(info.commands.length, 1);
  assert.throws(
    () =>
      parseExtensionManifest(
        JSON.stringify({
          name: "ok",
          version: "1.0.0",
          publisher: "a.b",
        }),
        "user",
        "x",
        "1.0.0",
      ),
    /publisher/,
  );
  assert.throws(
    () =>
      parseExtensionManifest(
        JSON.stringify({
          name: "ok",
          version: "1.0.0",
          capabilities: "commands",
        }),
        "user",
        "x",
        "1.0.0",
      ),
    /capabilities/,
  );
});

test("scanExtensions collects valid extensions and per-folder errors", async () => {
  const base = tempDir();
  const userDir = path.join(base, "user-ext");
  fs.mkdirSync(path.join(userDir, "good-one"), { recursive: true });
  fs.writeFileSync(
    path.join(userDir, "good-one", "package.json"),
    JSON.stringify({ name: "good-one", version: "1.0.0" }),
  );
  fs.mkdirSync(path.join(userDir, "broken"), { recursive: true });
  fs.writeFileSync(path.join(userDir, "broken", "package.json"), "{not json");
  const result = await scanExtensions(
    [{ scope: "user", dir: userDir }],
    "1.0.0",
  );
  assert.equal(result.extensions.length, 1);
  assert.equal(result.extensions[0].id, "good-one");
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /^user\/broken: /);
  const missing = await scanExtensions(
    [{ scope: "workspace", dir: path.join(base, "does-not-exist") }],
    "1.0.0",
  );
  assert.deepEqual(missing, {
    extensions: [],
    errors: [],
    appVersion: "1.0.0",
    extensionApiVersion: EXTENSION_API_VERSION,
  });
});


test("version ranges support caret, tilde, comparators, OR and wildcards", () => {
  assert.equal(evaluateVersionRange("^1.2.3", "1.9.0").satisfied, true);
  assert.equal(evaluateVersionRange("^1.2.3", "2.0.0").satisfied, false);
  assert.equal(evaluateVersionRange("^0.2.3", "0.2.9").satisfied, true);
  assert.equal(evaluateVersionRange("^0.2.3", "0.3.0").satisfied, false);
  assert.equal(evaluateVersionRange("^0.0.3", "0.0.4").satisfied, false);
  assert.equal(evaluateVersionRange("~1.2.3", "1.2.9").satisfied, true);
  assert.equal(evaluateVersionRange("~1.2.3", "1.3.0").satisfied, false);
  assert.equal(
    evaluateVersionRange(">=1.2.0 <2.0.0", "1.5.0").satisfied,
    true,
  );
  assert.equal(
    evaluateVersionRange("<1.0.0 || >=2.0.0", "2.1.0").satisfied,
    true,
  );
  assert.equal(evaluateVersionRange("1.x", "1.99.0").satisfied, true);
  assert.equal(evaluateVersionRange("1.2.x", "1.3.0").satisfied, false);
  assert.deepEqual(evaluateVersionRange("^1.0", "1.0.0"), {
    valid: true,
    satisfied: true,
  });
  assert.deepEqual(evaluateVersionRange(">=1.0.0 ||", "1.0.0"), {
    valid: false,
    satisfied: false,
  });
});

test("extension API version is independent and capabilities are catalogued", () => {
  assert.equal(EXTENSION_API_VERSION, "1.106.0");
  assert.deepEqual(
    EXTENSION_CAPABILITIES.map((capability) => capability.id),
    [
      "commands",
      "workspace.read",
      "workspace.write",
      "notifications",
      "terminal.create",
      "debug.start",
      "workspace.events",
      "statusbar",
      "quickpick",
      "inputbox",
      "progress",
      "output",
      "treeview",
      "webview",
      "configuration",
      "secrets",
      "diagnostics",
      "workspace.watch",
      "workspace.search",
      "languages",
      "tasks",
      "debug.configurations",
      "snippets",
      "keybindings",
      "themes",
      "icons",
      "editor",
      "tabs",
      "workbench.commands",
      "workbench.settings",
      "workbench.terminals",
      "workbench.tasks",
      "workbench.debug",
      "workbench.git",
      "workbench.search",
      "workbench.problems",
      "workbench.workspace",
      "workbench.extensions",
      "workbench.languages",
      "workbench.taskDefinitions",
      "workbench.debugConfigurations",
      "workbench.keybindings",
      "workbench.snippets",
      "workbench.colorThemes",
      "workbench.iconThemes",
      "workbench.settingDefinitions",
      "workbench.displayInfo",
      "workbench.editorInfo",
      "workbench.operationInfo",
      "workbench.permissionInfo",
      "workbench.manifestInfo",
      "workbench.compatibilityInfo",
      "workbench.activationInfo",
      "workbench.isolationInfo",
      "workbench.startupInfo",
      "workbench.responseInfo",
      "workbench.storageInfo",
      "workbench.fileOperationInfo",
      "workbench.searchInfo",
      "workbench.languageFeatureInfo",
      "workbench.diagnosticInfo",
      "workbench.taskExecutionInfo",
      "workbench.debugExecutionInfo",
      "workbench.terminalInfo",
      "workbench.outputInfo",
      "workbench.notificationInfo",
      "workbench.progressInfo",
      "workbench.quickPickInfo",
      "workbench.inputBoxInfo",
      "workbench.statusBarInfo",
      "workbench.treeViewInfo",
      "workbench.webviewInfo",
      "workbench.configurationSecretsInfo",
      "workbench.commandInfo",
      "workbench.keybindingSnippetInfo",
      "workbench.themeIconInfo",
      "workbench.editorOperationInfo",
      "workbench.tabWorkspaceInfo",
      "workbench.workbenchOperationInfo",
      "workbench.permissionLimitInfo",
      "workbench.manifestLimitInfo",
      "workbench.compatibilityLimitInfo",
      "workbench.activationLimitInfo",
      "workbench.isolationLimitInfo",
      "workbench.startupLimitInfo",
      "workbench.responseLimitInfo",
      "workbench.storageLimitInfo",
      "workbench.fileOperationLimitInfo",
      "workbench.searchLimitInfo",
      "workbench.languageFeatureLimitInfo",
      "workbench.diagnosticLimitInfo",
      "workbench.taskExecutionLimitInfo",
      "workbench.debugExecutionLimitInfo",
      "workbench.terminalLimitInfo",
      "workbench.outputLimitInfo",
      "workbench.notificationLimitInfo",
      "workbench.progressLimitInfo",
      "workbench.quickPickLimitInfo",
      "workbench.inputBoxLimitInfo",
      "workbench.statusBarLimitInfo",
      "workbench.treeViewLimitInfo",
      "workbench.webviewLimitInfo",
      "workbench.configurationSecretsLimitInfo",
      "workbench.tabWorkspaceLimitInfo",
      "workbench.searchReplaceLimitInfo",
      "workbench.commandLimitInfo",
      "workbench.keybindingSnippetLimitInfo",
      "workbench.themeIconLimitInfo",
      "workbench.displayLimitInfo",
      "workbench.editorOperationLimitInfo",
      "workbench.workbenchOperationLimitInfo",
      "workbench.languageLimitInfo",
      "workbench.settingLimitInfo",
      "workbench.extensionLimitInfo",
      "workbench.gitLimitInfo",
      "workbench.workspaceLimitInfo",
      "workbench.editorTabLimitInfo",
      "workbench.runConfigurationLimitInfo",
      "workbench.languageServerLimitInfo",
      "workbench.fileWatcherLimitInfo",
      "workbench.processExecutionLimitInfo",
      "workbench.eventSubscriptionLimitInfo",
      "workbench.ipcRequestLimitInfo",
      "workbench.typecheckExecutionLimitInfo",
      "workbench.gitOperationLimitInfo",
      "workbench.debugAdapterDetectionLimitInfo",
    ],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.1.0",
    ).map((capability) => capability.id),
    ["workspace.events", "statusbar"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.2.0",
    ).map((capability) => capability.id),
    ["quickpick"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.3.0",
    ).map((capability) => capability.id),
    ["inputbox", "progress"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.4.0",
    ).map((capability) => capability.id),
    ["output"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.5.0",
    ).map((capability) => capability.id),
    ["treeview"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.6.0",
    ).map((capability) => capability.id),
    ["webview"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.7.0",
    ).map((capability) => capability.id),
    ["configuration", "secrets"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.8.0",
    ).map((capability) => capability.id),
    ["diagnostics"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.9.0",
    ).map((capability) => capability.id),
    ["workspace.watch", "workspace.search"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.10.0",
    ).map((capability) => capability.id),
    ["languages"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.11.0",
    ).map((capability) => capability.id),
    ["tasks", "debug.configurations"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.12.0",
    ).map((capability) => capability.id),
    ["snippets", "keybindings"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.13.0",
    ).map((capability) => capability.id),
    ["themes", "icons"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.14.0",
    ).map((capability) => capability.id),
    ["editor"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.15.0",
    ).map((capability) => capability.id),
    ["tabs"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.16.0",
    ).map((capability) => capability.id),
    ["workbench.commands", "workbench.settings"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.17.0",
    ).map((capability) => capability.id),
    ["workbench.terminals", "workbench.tasks"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.18.0",
    ).map((capability) => capability.id),
    ["workbench.debug", "workbench.git"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.19.0",
    ).map((capability) => capability.id),
    ["workbench.search", "workbench.problems"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.20.0",
    ).map((capability) => capability.id),
    ["workbench.workspace"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.21.0",
    ).map((capability) => capability.id),
    ["workbench.extensions"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.22.0",
    ).map((capability) => capability.id),
    ["workbench.languages"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.23.0",
    ).map((capability) => capability.id),
    ["workbench.taskDefinitions", "workbench.debugConfigurations"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.24.0",
    ).map((capability) => capability.id),
    ["workbench.keybindings", "workbench.snippets"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.25.0",
    ).map((capability) => capability.id),
    ["workbench.colorThemes", "workbench.iconThemes"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.26.0",
    ).map((capability) => capability.id),
    ["workbench.settingDefinitions"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.27.0",
    ).map((capability) => capability.id),
    ["workbench.displayInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.28.0",
    ).map((capability) => capability.id),
    ["workbench.editorInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.29.0",
    ).map((capability) => capability.id),
    ["workbench.operationInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.30.0",
    ).map((capability) => capability.id),
    ["workbench.permissionInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.31.0",
    ).map((capability) => capability.id),
    ["workbench.manifestInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.32.0",
    ).map((capability) => capability.id),
    ["workbench.compatibilityInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.33.0",
    ).map((capability) => capability.id),
    ["workbench.activationInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.34.0",
    ).map((capability) => capability.id),
    ["workbench.isolationInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.35.0",
    ).map((capability) => capability.id),
    ["workbench.startupInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.36.0",
    ).map((capability) => capability.id),
    ["workbench.responseInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.37.0",
    ).map((capability) => capability.id),
    ["workbench.storageInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.38.0",
    ).map((capability) => capability.id),
    ["workbench.fileOperationInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.39.0",
    ).map((capability) => capability.id),
    ["workbench.searchInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.40.0",
    ).map((capability) => capability.id),
    ["workbench.languageFeatureInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.41.0",
    ).map((capability) => capability.id),
    ["workbench.diagnosticInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.42.0",
    ).map((capability) => capability.id),
    ["workbench.taskExecutionInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.43.0",
    ).map((capability) => capability.id),
    ["workbench.debugExecutionInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.44.0",
    ).map((capability) => capability.id),
    ["workbench.terminalInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.45.0",
    ).map((capability) => capability.id),
    ["workbench.outputInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.46.0",
    ).map((capability) => capability.id),
    ["workbench.notificationInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.47.0",
    ).map((capability) => capability.id),
    ["workbench.progressInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.48.0",
    ).map((capability) => capability.id),
    ["workbench.quickPickInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.49.0",
    ).map((capability) => capability.id),
    ["workbench.inputBoxInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.50.0",
    ).map((capability) => capability.id),
    ["workbench.statusBarInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.51.0",
    ).map((capability) => capability.id),
    ["workbench.treeViewInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.52.0",
    ).map((capability) => capability.id),
    ["workbench.webviewInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.53.0",
    ).map((capability) => capability.id),
    ["workbench.configurationSecretsInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.54.0",
    ).map((capability) => capability.id),
    ["workbench.commandInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.56.0",
    ).map((capability) => capability.id),
    ["workbench.themeIconInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.57.0",
    ).map((capability) => capability.id),
    ["workbench.editorOperationInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.58.0",
    ).map((capability) => capability.id),
    ["workbench.tabWorkspaceInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.59.0",
    ).map((capability) => capability.id),
    ["workbench.workbenchOperationInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.60.0",
    ).map((capability) => capability.id),
    ["workbench.permissionLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.61.0",
    ).map((capability) => capability.id),
    ["workbench.manifestLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.62.0",
    ).map((capability) => capability.id),
    ["workbench.compatibilityLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.63.0",
    ).map((capability) => capability.id),
    ["workbench.activationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.64.0",
    ).map((capability) => capability.id),
    ["workbench.isolationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.65.0",
    ).map((capability) => capability.id),
    ["workbench.startupLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.66.0",
    ).map((capability) => capability.id),
    ["workbench.responseLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.67.0",
    ).map((capability) => capability.id),
    ["workbench.storageLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.68.0",
    ).map((capability) => capability.id),
    ["workbench.fileOperationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.69.0",
    ).map((capability) => capability.id),
    ["workbench.searchLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.70.0",
    ).map((capability) => capability.id),
    ["workbench.languageFeatureLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.71.0",
    ).map((capability) => capability.id),
    ["workbench.diagnosticLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.72.0",
    ).map((capability) => capability.id),
    ["workbench.taskExecutionLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.73.0",
    ).map((capability) => capability.id),
    ["workbench.debugExecutionLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.74.0",
    ).map((capability) => capability.id),
    ["workbench.terminalLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.75.0",
    ).map((capability) => capability.id),
    ["workbench.outputLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.76.0",
    ).map((capability) => capability.id),
    ["workbench.notificationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.77.0",
    ).map((capability) => capability.id),
    ["workbench.progressLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.78.0",
    ).map((capability) => capability.id),
    ["workbench.quickPickLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.79.0",
    ).map((capability) => capability.id),
    ["workbench.inputBoxLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.80.0",
    ).map((capability) => capability.id),
    ["workbench.statusBarLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.81.0",
    ).map((capability) => capability.id),
    ["workbench.treeViewLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.82.0",
    ).map((capability) => capability.id),
    ["workbench.webviewLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.83.0",
    ).map((capability) => capability.id),
    ["workbench.configurationSecretsLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.84.0",
    ).map((capability) => capability.id),
    ["workbench.tabWorkspaceLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.85.0",
    ).map((capability) => capability.id),
    ["workbench.searchReplaceLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.86.0",
    ).map((capability) => capability.id),
    ["workbench.commandLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.87.0",
    ).map((capability) => capability.id),
    ["workbench.keybindingSnippetLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.88.0",
    ).map((capability) => capability.id),
    ["workbench.themeIconLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.89.0",
    ).map((capability) => capability.id),
    ["workbench.displayLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.90.0",
    ).map((capability) => capability.id),
    ["workbench.editorOperationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.91.0",
    ).map((capability) => capability.id),
    ["workbench.workbenchOperationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.92.0",
    ).map((capability) => capability.id),
    ["workbench.languageLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.93.0",
    ).map((capability) => capability.id),
    ["workbench.settingLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.94.0",
    ).map((capability) => capability.id),
    ["workbench.extensionLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.95.0",
    ).map((capability) => capability.id),
    ["workbench.gitLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.96.0",
    ).map((capability) => capability.id),
    ["workbench.workspaceLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.97.0",
    ).map((capability) => capability.id),
    ["workbench.editorTabLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.98.0",
    ).map((capability) => capability.id),
    ["workbench.runConfigurationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.99.0",
    ).map((capability) => capability.id),
    ["workbench.languageServerLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.100.0",
    ).map((capability) => capability.id),
    ["workbench.fileWatcherLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.101.0",
    ).map((capability) => capability.id),
    ["workbench.processExecutionLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.102.0",
    ).map((capability) => capability.id),
    ["workbench.eventSubscriptionLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.103.0",
    ).map((capability) => capability.id),
    ["workbench.ipcRequestLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.104.0",
    ).map((capability) => capability.id),
    ["workbench.typecheckExecutionLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.105.0",
    ).map((capability) => capability.id),
    ["workbench.gitOperationLimitInfo"],
  );
  assert.deepEqual(
    EXTENSION_CAPABILITIES.filter(
      (capability) => capability.since === "1.106.0",
    ).map((capability) => capability.id),
    ["workbench.debugAdapterDetectionLimitInfo"],
  );
});

test("manifest compatibility combines app and extension API requirements", () => {
  const compatible = parseExtensionManifest(
    JSON.stringify({
      name: "versioned",
      version: "1.0.0",
      apiVersion: "^1.0.0",
      engines: { touwa: ">=1.2.0 <2.0.0" },
    }),
    "workspace",
    "versioned",
    "1.2.0",
  );
  assert.equal(compatible.compatible, true);
  assert.equal(compatible.compatibilityStatus, "compatible");
  assert.equal(compatible.apiVersionRequirement, "^1.0.0");
  assert.equal(compatible.engineRequirement, ">=1.2.0 <2.0.0");

  const incompatible = parseExtensionManifest(
    JSON.stringify({
      name: "future",
      version: "1.0.0",
      apiVersion: "^2.0.0",
      engines: { touwa: "not-a-range" },
    }),
    "user",
    "future",
    "1.2.0",
  );
  assert.equal(incompatible.compatible, false);
  assert.equal(incompatible.compatibilityStatus, "incompatible");
  assert.equal(incompatible.compatibilityIssues.length, 2);
  assert.match(incompatible.compatibilityIssues[0], /engines\.touwa/);
  assert.match(incompatible.compatibilityIssues[1], /拡張API 1\.106.0/);

  assert.deepEqual(
    evaluateExtensionCompatibility({
      engineRequirement: null,
      apiVersionRequirement: null,
      appVersion: "1.2.0",
    }),
    { compatible: true, status: "legacy", issues: [] },
  );
});

test("manifest keeps non-string version requirements as incompatible", () => {
  // 💡 互換宣言が不正でも一覧から消えず、互換なし＋理由で残る。
  const badApi = parseExtensionManifest(
    JSON.stringify({ name: "ok", version: "1.0.0", apiVersion: 1 }),
    "user",
    "x",
    "1.2.0",
  );
  assert.equal(badApi.compatible, false);
  assert.match(badApi.compatibilityIssues[0], /apiVersion/);
  const badEngine = parseExtensionManifest(
    JSON.stringify({
      name: "ok",
      version: "1.0.0",
      engines: { touwa: ["^1.0.0"] },
    }),
    "user",
    "x",
    "1.2.0",
  );
  assert.equal(badEngine.compatible, false);
  assert.match(badEngine.compatibilityIssues[0], /engines\.touwa/);
  assert.throws(
    () =>
      parseExtensionManifest(
        JSON.stringify({ name: "ok", version: "1.0.0", engines: "^1.0.0" }),
        "user",
        "x",
        "1.2.0",
      ),
    /engines/,
  );
});

test("validateSettingValue enforces types and ranges with Japanese errors", () => {
  const fontSize = settingDef("editor.fontSize");
  assert.equal(validateSettingValue(fontSize, 20), 20);
  assert.throws(() => validateSettingValue(fontSize, "20"), /数値/);
  assert.throws(() => validateSettingValue(fontSize, 100), /範囲/);
  const minimap = settingDef("editor.minimap.enabled");
  assert.throws(() => validateSettingValue(minimap, "yes"), /真偽値/);
  const wordWrap = settingDef("editor.wordWrap");
  assert.throws(() => validateSettingValue(wordWrap, "sometimes"), /いずれか/);
  const fontFamily = settingDef("editor.fontFamily");
  assert.throws(() => validateSettingValue(fontFamily, 12), /文字列/);
});

test("parseSettingsFile skips unknown keys and filters by scope", () => {
  // 💡 未知キーや不正値があっても他のキーは適用される。
  assert.deepEqual(
    parseSettingsFile(
      JSON.stringify({ "nope.key": 1, "editor.fontSize": 18 }),
      "user",
    ),
    { "editor.fontSize": 18 },
  );
  assert.deepEqual(
    parseSettingsFile(
      JSON.stringify({ "editor.fontSize": "big", "editor.tabSize": 4 }),
      "user",
    ),
    { "editor.tabSize": 4 },
  );
  // 💡 BOM付きJSONも読める。
  assert.deepEqual(
    parseSettingsFile("\uFEFF" + JSON.stringify({ "editor.tabSize": 4 }), "user"),
    { "editor.tabSize": 4 },
  );
  const workspace = parseSettingsFile(
    JSON.stringify({
      "editor.fontSize": 18,
      "workbench.colorTheme": "other",
    }),
    "workspace",
  );
  assert.deepEqual(workspace, { "editor.fontSize": 18 });
});

test("mergeSettings layers workspace over user over defaults", () => {
  const merged = mergeSettings(
    { "editor.fontSize": 16 },
    { "editor.fontSize": 20, "editor.wordWrap": "on" },
  );
  assert.equal(merged["editor.fontSize"], 20);
  assert.equal(merged["editor.wordWrap"], "on");
  assert.equal(merged["editor.tabSize"], 2);
  assert.equal(merged["workbench.colorTheme"], "touwa-dark");
  assert.equal(Object.keys(merged).length, SETTING_DEFS.length);
});

test("getEffectiveSettings reports per-layer errors without failing", async () => {
  const base = tempDir();
  const userPath = path.join(base, "settings.json");
  fs.writeFileSync(userPath, "{broken");
  const result = await getEffectiveSettings(userPath, null);
  assert.ok(result.errors.user !== null);
  assert.equal(result.errors.workspace, null);
  assert.equal(result.effective["editor.fontSize"], 14);
});

test("setUserSetting writes atomically, merges and refuses broken files", async () => {
  const base = tempDir();
  const userPath = path.join(base, "settings.json");
  const first = await setUserSetting(userPath, null, "editor.fontSize", 22);
  assert.equal(first.effective["editor.fontSize"], 22);
  const second = await setUserSetting(userPath, null, "editor.wordWrap", "on");
  assert.equal(second.effective["editor.fontSize"], 22);
  assert.equal(second.effective["editor.wordWrap"], "on");
  assert.deepEqual(JSON.parse(fs.readFileSync(userPath, "utf8")), {
    "editor.fontSize": 22,
    "editor.wordWrap": "on",
  });
  await assert.rejects(
    setUserSetting(userPath, null, "unknown.key", 1),
    /未知の設定キー/,
  );
  fs.writeFileSync(userPath, "{broken");
  await assert.rejects(
    setUserSetting(userPath, null, "editor.fontSize", 10),
    /現在のユーザー設定に問題があります/,
  );
});

test("setUserSetting preserves unknown keys and serializes writes", async () => {
  const base = tempDir();
  const userPath = path.join(base, "settings.json");
  fs.writeFileSync(
    userPath,
    JSON.stringify({ "future.key": { nested: true }, "editor.tabSize": 8 }),
  );
  const result = await setUserSetting(userPath, null, "editor.fontSize", 20);
  assert.equal(result.effective["editor.fontSize"], 20);
  assert.equal(result.effective["editor.tabSize"], 8);
  assert.match(result.errors.user, /future\.key/);
  assert.deepEqual(JSON.parse(fs.readFileSync(userPath, "utf8")), {
    "future.key": { nested: true },
    "editor.tabSize": 8,
    "editor.fontSize": 20,
  });
  // 💡 並行書き込みでも互いを消さない。
  await Promise.all([
    setUserSetting(userPath, null, "editor.fontSize", 21),
    setUserSetting(userPath, null, "editor.wordWrap", "on"),
    setUserSetting(userPath, null, "editor.tabSize", 4),
  ]);
  const saved = JSON.parse(fs.readFileSync(userPath, "utf8"));
  assert.equal(saved["editor.fontSize"], 21);
  assert.equal(saved["editor.wordWrap"], "on");
  assert.equal(saved["editor.tabSize"], 4);
  assert.deepEqual(saved["future.key"], { nested: true });
});

test("workspace layer wins over the user layer end to end", async () => {
  const base = tempDir();
  const userPath = path.join(base, "user", "settings.json");
  fs.mkdirSync(path.dirname(userPath), { recursive: true });
  fs.writeFileSync(userPath, JSON.stringify({ "editor.tabSize": 8 }));
  const workspace = path.join(base, "ws");
  fs.mkdirSync(path.join(workspace, ".touwa"), { recursive: true });
  fs.writeFileSync(
    path.join(workspace, ".touwa", "settings.json"),
    JSON.stringify({ "editor.tabSize": 3 }),
  );
  const result = await getEffectiveSettings(userPath, workspace);
  assert.equal(result.effective["editor.tabSize"], 3);
  assert.equal(result.errors.user, null);
  assert.equal(result.errors.workspace, null);
});

test("color themes resolve known ids and fall back to the default", () => {
  assert.deepEqual(COLOR_THEME_IDS, [
    "touwa-dark",
    "touwa-light",
    "touwa-high-contrast",
  ]);
  assert.equal(DEFAULT_COLOR_THEME_ID, "touwa-dark");
  for (const theme of COLOR_THEMES) {
    assert.equal(isColorThemeId(theme.id), true);
    assert.equal(resolveColorTheme(theme.id), theme);
    assert.ok(theme.label.length > 0);
    assert.ok(Object.keys(theme.monacoColors).length > 0);
  }
  assert.equal(isColorThemeId("vs-dark"), false);
  assert.equal(resolveColorTheme("saved-before-themes").id, "touwa-dark");
  assert.equal(resolveColorTheme(undefined).id, "touwa-dark");
  assert.equal(resolveColorTheme(42).id, "touwa-dark");
});

test("colorTheme setting validates ids and migrates legacy names", async () => {
  const def = settingDef("workbench.colorTheme");
  assert.equal(def.type, "string");
  assert.equal(def.scope, "user");
  assert.equal(validateSettingValue(def, "touwa-light"), "touwa-light");
  assert.equal(
    validateSettingValue(def, "extension:user:acme.theme:midnight"),
    "extension:user:acme.theme:midnight",
  );
  assert.throws(() => validateSettingValue(def, "other"), /形式が不正/);
  const iconDef = settingDef("workbench.iconTheme");
  assert.equal(iconDef.scope, "user");
  assert.equal(validateSettingValue(iconDef, "touwa-default"), "touwa-default");
  assert.equal(
    validateSettingValue(iconDef, "extension:workspace:acme.icons:flat"),
    "extension:workspace:acme.icons:flat",
  );
  assert.throws(() => validateSettingValue(iconDef, "flat"), /形式が不正/);
  // 💡 A name saved before themes existed must not invalidate the
  // whole user layer; it migrates to the default.
  const legacy = parseSettingsFile(
    JSON.stringify({
      "editor.fontSize": 18,
      "workbench.colorTheme": "my-old-theme",
    }),
    "user",
  );
  assert.deepEqual(legacy, {
    "editor.fontSize": 18,
    "workbench.colorTheme": "touwa-dark",
  });
  const base = tempDir();
  const userPath = path.join(base, "settings.json");
  const applied = await setUserSetting(
    userPath,
    null,
    "workbench.colorTheme",
    "touwa-high-contrast",
  );
  assert.equal(
    applied.effective["workbench.colorTheme"],
    "touwa-high-contrast",
  );
  await assert.rejects(
    setUserSetting(userPath, null, "workbench.colorTheme", "nope"),
    /形式が不正/,
  );
  const iconApplied = await setUserSetting(
    userPath,
    null,
    "workbench.iconTheme",
    "extension:user:acme.icons:flat",
  );
  assert.equal(
    iconApplied.effective["workbench.iconTheme"],
    "extension:user:acme.icons:flat",
  );
});

// 🧩 Extension Host: 明示的に有効化された拡張だけを子プロセスで実行する。
import {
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
} from "../src/main/extensions/extension-host-manager.ts";
import { createExtensionStorage } from "../src/main/extensions/extension-storage.ts";

function writeExtension(base, manifest, code) {
  const dir = path.join(base, manifest.name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify(manifest));
  if (code !== undefined) {
    fs.writeFileSync(path.join(dir, "main.js"), code);
  }
  return dir;
}

test("extension host runs enabled extension with capability-gated API", async () => {
  const base = tempDir();
  const workspace = path.join(base, "workspace");
  fs.mkdirSync(workspace, { recursive: true });
  fs.writeFileSync(path.join(workspace, "note.txt"), "hello");
  const manifest = {
    name: "hello-ext",
    publisher: "acme",
    version: "1.0.0",
    apiVersion: "^1.0.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "hello.run", title: "Run" }],
    },
    capabilities: ["commands", "notifications", "workspace.read"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("hello.run", async () => {
         const text = await touwa.workspace.readFile("note.txt");
         await touwa.window.showInformationMessage("read:" + text);
         return text.toUpperCase();
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "hello-ext",
    "1.6.0",
  );
  const notifications = [];
  const state = await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: workspace,
    ownerId: 1,
    onNotification: (notification) => notifications.push(notification),
  });
  try {
    assert.equal(state.running, true);
    assert.deepEqual(state.registeredCommands, ["hello.run"]);
    const result = await invokeExtensionCommand(
      "user",
      "acme.hello-ext",
      "hello.run",
    );
    assert.equal(result, "HELLO");
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].message, "read:hello");
  } finally {
    stopExtension("user", "acme.hello-ext");
  }
});

test("extension host denies undeclared capabilities and Node access", async () => {
  const base = tempDir();
  const manifest = {
    name: "greedy-ext",
    version: "1.0.0",
    apiVersion: "^1.0.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "greedy.write", title: "Write" },
        { command: "greedy.escape", title: "Escape" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("greedy.write", async () => {
         await touwa.workspace.writeFile("x.txt", "no");
         return "wrote";
       });
       touwa.commands.registerCommand("greedy.escape", async () => {
         const kinds = [typeof process, typeof Buffer];
         try { require("node:fs"); kinds.push("fs-ok"); }
         catch { kinds.push("fs-denied"); }
         try {
           touwa.commands.registerCommand.constructor("return process")();
           kinds.push("ctor-ok");
         } catch { kinds.push("ctor-denied"); }
         return kinds.join(",");
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "greedy-ext",
    "1.6.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 2,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "greedy-ext", "greedy.write"),
      /workspace\.write/,
    );
    const escape = await invokeExtensionCommand(
      "user",
      "greedy-ext",
      "greedy.escape",
    );
    assert.equal(escape, "undefined,undefined,fs-denied,ctor-denied");
  } finally {
    stopExtension("user", "greedy-ext");
  }
});

test("extension start blockers and entry boundary are fail-closed", async () => {
  const base = tempDir();
  const unknown = parseExtensionManifest(
    JSON.stringify({
      name: "unknown-ext",
      version: "1.0.0",
      apiVersion: "^1.0.0",
      main: "main.js",
      capabilities: ["teleport"],
    }),
    "user",
    "unknown-ext",
    "1.6.0",
  );
  assert.match(extensionStartBlocker(unknown), /未知の権限/);
  const noMain = parseExtensionManifest(
    JSON.stringify({ name: "no-main", version: "1.0.0" }),
    "user",
    "no-main",
    "1.6.0",
  );
  assert.match(extensionStartBlocker(noMain), /main/);
  const dir = writeExtension(
    base,
    { name: "inside", version: "1.0.0", main: "../outside.js" },
    undefined,
  );
  fs.writeFileSync(path.join(base, "outside.js"), "exports.activate=()=>{};");
  await assert.rejects(
    resolveExtensionEntry(dir, "../outside.js"),
    /外を指しています/,
  );
  const enabledPath = path.join(base, "enabled.json");
  assert.deepEqual([...(await loadEnabledExtensions(enabledPath))], []);
  await saveEnabledExtensions(enabledPath, new Set(["user:acme.hello-ext"]));
  assert.deepEqual(
    [...(await loadEnabledExtensions(enabledPath))],
    ["user:acme.hello-ext"],
  );
  // 💡 未知フィールドは保持され、本体が壊れたら .bak から復旧する。
  fs.writeFileSync(
    enabledPath,
    "\uFEFF" +
      JSON.stringify({ enabled: ["user:acme.hello-ext"], future: 1 }),
  );
  await saveEnabledExtensions(
    enabledPath,
    new Set(["user:acme.hello-ext", "user:acme.other"]),
  );
  assert.equal(
    JSON.parse(fs.readFileSync(enabledPath, "utf8")).future,
    1,
  );
  fs.writeFileSync(enabledPath, "{broken");
  assert.deepEqual(
    [...(await loadEnabledExtensions(enabledPath))].sort(),
    ["user:acme.hello-ext"],
  );
});

test("extension host terminal and debug APIs are capability and ownership gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "term-ext",
    version: "1.0.0",
    apiVersion: "^1.0.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "term.run", title: "Terminal" },
        { command: "term.foreign", title: "Foreign" },
        { command: "debug.run", title: "Debug" },
      ],
    },
    capabilities: ["commands", "terminal.create", "debug.start"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let terminal = null;
     exports.activate = () => {
       touwa.commands.registerCommand("term.run", async () => {
         terminal = await touwa.window.createTerminal({ name: "build" });
         const sent = await terminal.sendText("echo hi");
         return [terminal.name, terminal.shell, terminal.mode, sent].join(",");
       });
       touwa.commands.registerCommand("term.foreign", async () => {
         const other = await touwa.window.createTerminal({ name: "other" });
         await other.dispose();
         try {
           await other.sendText("echo nope");
           return "sent";
         } catch (error) {
           return "denied:" + error.message;
         }
       });
       touwa.commands.registerCommand("debug.run", async () => {
         const started = await touwa.debug.startDebugging("main.js", [
           { relativePath: "main.js", line: 3 },
         ]);
         const stopped = await touwa.debug.stopDebugging();
         const stoppedAgain = await touwa.debug.stopDebugging();
         return [started.backend, stopped, stoppedAgain].join(",");
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "term-ext",
    "1.7.0",
  );
  const calls = { created: [], written: [], disposed: [], debug: [], debugStops: 0 };
  let nextId = 1;
  const services = {
    createTerminal: async ({ name, workspaceRoot }) => {
      calls.created.push({ name, workspaceRoot });
      const id = `term-${nextId++}`;
      return { id, shell: "sh", mode: "pipe" };
    },
    writeTerminal: (id, data) => {
      calls.written.push({ id, data });
      return true;
    },
    disposeTerminal: (id) => {
      calls.disposed.push(id);
      return true;
    },
    startDebugging: async (options) => {
      calls.debug.push(options);
      return { backend: "builtin" };
    },
    stopDebugging: async () => {
      calls.debugStops += 1;
      return true;
    },
  };
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 3,
    onNotification: () => {},
    services,
  });
  try {
    assert.equal(
      await invokeExtensionCommand("user", "term-ext", "term.run"),
      "build,sh,pipe,true",
    );
    assert.deepEqual(calls.written, [{ id: "term-1", data: "echo hi\n" }]);
    const foreign = await invokeExtensionCommand(
      "user",
      "term-ext",
      "term.foreign",
    );
    assert.match(foreign, /^denied:.*ターミナルではありません/);
    assert.equal(
      await invokeExtensionCommand("user", "term-ext", "debug.run"),
      "builtin,true,false",
    );
    assert.deepEqual(calls.debug, [
      {
        workspaceRoot: base,
        relativePath: "main.js",
        breakpoints: [{ relativePath: "main.js", line: 3 }],
      },
    ]);
    assert.equal(calls.debugStops, 1);
  } finally {
    stopExtension("user", "term-ext");
  }
  // 💡 無効化で残っていたターミナル（term-1）も片付けられる。
  assert.ok(calls.disposed.includes("term-1"));
});

test("extension host denies terminal and debug without capabilities", async () => {
  const base = tempDir();
  const manifest = {
    name: "plain-ext",
    version: "1.0.0",
    apiVersion: "^1.0.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "plain.term", title: "Terminal" },
        { command: "plain.debug", title: "Debug" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("plain.term", async () => {
         await touwa.window.createTerminal();
         return "created";
       });
       touwa.commands.registerCommand("plain.debug", async () => {
         await touwa.debug.startDebugging("main.js");
         return "started";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "plain-ext",
    "1.7.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 4,
    onNotification: () => {},
    services: {
      createTerminal: async () => ({ id: "x", shell: "sh", mode: "pipe" }),
      writeTerminal: () => true,
      disposeTerminal: () => true,
      startDebugging: async () => ({ backend: "builtin" }),
      stopDebugging: async () => true,
    },
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "plain-ext", "plain.term"),
      /terminal\.create/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "plain-ext", "plain.debug"),
      /debug\.start/,
    );
  } finally {
    stopExtension("user", "plain-ext");
  }
});

// 🧩 イベント購読とステータスバー表示（拡張API 1.1.0）。
test("extension events and status bar are capability gated and cleaned up", async () => {
  const base = tempDir();
  const manifest = {
    name: "event-ext",
    version: "1.0.0",
    apiVersion: "^1.1.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "event.seen", title: "Seen" }],
    },
    capabilities: ["commands", "workspace.events", "statusbar"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     const seen = [];
     let item = null;
     exports.activate = async () => {
       item = await touwa.window.createStatusBarItem({
         text: "ready",
         tooltip: "event-ext",
       });
       touwa.workspace.onDidSaveTextDocument(async (event) => {
         seen.push("save:" + event.relativePath);
         item.text = "saved " + event.relativePath;
       });
       const sub = touwa.workspace.onDidDeleteFiles((event) => {
         seen.push("delete:" + event.relativePath);
       });
       sub.dispose();
       touwa.commands.registerCommand("event.seen", async () =>
         seen.join(","),
       );
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "event-ext",
    "1.8.0",
  );
  const statusChanges = [];
  const state = await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 5,
    onNotification: () => {},
    onStatusBarChange: (change) => statusChanges.push(change),
  });
  try {
    assert.deepEqual(state.eventSubscriptions, ["didSaveTextDocument"]);
    assert.equal(state.statusBarItems.length, 1);
    assert.equal(state.statusBarItems[0].text, "ready");
    // 💡 購読していない種類・別ウィンドウ宛ては届かない。
    assert.equal(
      emitExtensionEvent(5, {
        type: "didDeleteFiles",
        relativePath: "gone.txt",
      }),
      0,
    );
    assert.equal(
      emitExtensionEvent(99, {
        type: "didSaveTextDocument",
        relativePath: "note.txt",
      }),
      0,
    );
    assert.equal(
      emitExtensionEvent(5, {
        type: "didSaveTextDocument",
        relativePath: "note.txt",
      }),
      1,
    );
    let seen = "";
    for (let attempt = 0; attempt < 50 && seen === ""; attempt += 1) {
      seen = await invokeExtensionCommand("user", "event-ext", "event.seen");
      if (seen === "") {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    }
    assert.equal(seen, "save:note.txt");
    // 💡 ハンドラーからのステータスバー更新が所有ウィンドウへ届く。
    for (
      let attempt = 0;
      attempt < 50 &&
      !statusChanges.some((change) =>
        change.items.some((item) => item.text === "saved note.txt"),
      );
      attempt += 1
    ) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.ok(
      statusChanges.some((change) =>
        change.items.some((item) => item.text === "saved note.txt"),
      ),
    );
  } finally {
    stopExtension("user", "event-ext");
  }
  // 💡 無効化でステータスバー項目が消える。
  assert.deepEqual(statusChanges.at(-1).items, []);
});

test("extension host denies events and status bar without capabilities", async () => {
  const base = tempDir();
  const manifest = {
    name: "quiet-ext",
    version: "1.0.0",
    apiVersion: "^1.0.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "quiet.event", title: "Event" },
        { command: "quiet.status", title: "Status" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("quiet.event", async () => {
         touwa.workspace.onDidSaveTextDocument(() => {});
         return "subscribed";
       });
       touwa.commands.registerCommand("quiet.status", async () => {
         await touwa.window.createStatusBarItem({ text: "hi" });
         return "created";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "quiet-ext",
    "1.8.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 6,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "quiet-ext", "quiet.event"),
      /workspace\.events/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "quiet-ext", "quiet.status"),
      /statusbar/,
    );
    assert.equal(
      emitExtensionEvent(6, {
        type: "didSaveTextDocument",
        relativePath: "note.txt",
      }),
      0,
    );
  } finally {
    stopExtension("user", "quiet-ext");
  }
});


// 🧩 ステータスバーのクリックとクイックピック（拡張API 1.2.0）。
test("status bar click runs declared command and quick pick resolves", async () => {
  const base = tempDir();
  const manifest = {
    name: "pick-ext",
    version: "1.0.0",
    apiVersion: "^1.2.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "pick.one", title: "Pick One" },
        { command: "pick.many", title: "Pick Many" },
        { command: "pick.bad", title: "Pick Bad" },
        { command: "pick.empty", title: "Pick Empty" },
      ],
    },
    capabilities: ["commands", "statusbar", "quickpick"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = async () => {
       await touwa.window.createStatusBarItem({
         text: "pick",
         tooltip: "choose",
         command: "pick.one",
       });
       touwa.commands.registerCommand("pick.one", async () => {
         const picked = await touwa.window.showQuickPick(
           [
             { label: "Alpha", description: "first", value: "a" },
             { label: "Beta", detail: "second", value: 2 },
           ],
           { placeHolder: "選んでください" },
         );
         return picked === null ? "cancelled" : picked.label + ":" + picked.value;
       });
       touwa.commands.registerCommand("pick.many", async () => {
         const picked = await touwa.window.showQuickPick(
           ["x", "y", "z"],
           { canPickMany: true },
         );
         return picked === null
           ? "cancelled"
           : picked.map((item) => item.label).join(",");
       });
       touwa.commands.registerCommand("pick.bad", async () => {
         await touwa.window.createStatusBarItem({
           text: "bad",
           command: "pick.undeclared",
         });
         return "created";
       });
       touwa.commands.registerCommand("pick.empty", async () => {
         await touwa.window.showQuickPick([]);
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "pick-ext",
    "1.9.0",
  );
  const requests = [];
  const state = await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 7,
    onNotification: () => {},
    onQuickPick: (request) => requests.push(request),
  });
  const waitRequest = async () => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const request = requests.find((entry) => entry !== null);
      if (request) return request;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error("quick pick request did not arrive");
  };
  try {
    assert.equal(state.statusBarItems[0].command, "pick.one");
    // 💡 別ウィンドウからのクリックは拒否される。
    await assert.rejects(
      invokeStatusBarItem(99, "user", "pick-ext", state.statusBarItems[0].id),
      /起動していません/,
    );
    // 💡 クリックで宣言済みコマンドが実行され、クイックピックが開く。
    const clicked = invokeStatusBarItem(
      7,
      "user",
      "pick-ext",
      state.statusBarItems[0].id,
    );
    const request = await waitRequest();
    assert.equal(request.placeHolder, "選んでください");
    assert.equal(request.canPickMany, false);
    // 💡 value は所有ウィンドウへ渡らない。
    assert.deepEqual(request.items, [
      { label: "Alpha", description: "first", detail: "" },
      { label: "Beta", description: "", detail: "second" },
    ]);
    // 💡 別ウィンドウ・範囲外の添字は受け付けない。
    assert.equal(resolveQuickPick(99, request.requestId, [1]), false);
    assert.equal(resolveQuickPick(7, request.requestId, [9]), false);
    assert.equal(resolveQuickPick(7, request.requestId, [1]), true);
    assert.equal(await clicked, "Beta:2");
    requests.length = 0;

    // 💡 複数選択。
    const many = invokeExtensionCommand("user", "pick-ext", "pick.many");
    const manyRequest = await waitRequest();
    assert.equal(manyRequest.canPickMany, true);
    assert.equal(resolveQuickPick(7, manyRequest.requestId, [0, 2]), true);
    assert.equal(await many, "x,z");
    requests.length = 0;

    // 💡 キャンセルは null。
    const cancelled = invokeExtensionCommand("user", "pick-ext", "pick.one");
    const cancelRequest = await waitRequest();
    assert.equal(resolveQuickPick(7, cancelRequest.requestId, null), true);
    assert.equal(await cancelled, "cancelled");

    // 💡 未宣言コマンドの結び付けと空の候補は拒否される。
    await assert.rejects(
      invokeExtensionCommand("user", "pick-ext", "pick.bad"),
      /宣言済み/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "pick-ext", "pick.empty"),
      /候補は1〜200件/,
    );
  } finally {
    stopExtension("user", "pick-ext");
  }
});

test("quick pick and status bar command are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nopick-ext",
    version: "1.0.0",
    apiVersion: "^1.2.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nopick.pick", title: "Pick" },
        { command: "nopick.item", title: "Item" },
      ],
    },
    capabilities: ["commands", "statusbar"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nopick.pick", async () => {
         await touwa.window.showQuickPick(["a"]);
         return "shown";
       });
       touwa.commands.registerCommand("nopick.item", async () => {
         const item = await touwa.window.createStatusBarItem({ text: "hi" });
         return item.command;
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nopick-ext",
    "1.9.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 8,
    onNotification: () => {},
    onQuickPick: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nopick-ext", "nopick.pick"),
      /quickpick/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "nopick-ext", "nopick.item"),
      null,
    );
  } finally {
    stopExtension("user", "nopick-ext");
  }
});

// 🧩 入力ボックスと進捗表示（拡張API 1.3.0）。
test("input box and progress resolve with cancellation", async () => {
  const base = tempDir();
  const manifest = {
    name: "input-ext",
    version: "1.0.0",
    apiVersion: "^1.3.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "input.ask", title: "Ask" },
        { command: "input.secret", title: "Secret" },
        { command: "input.work", title: "Work" },
        { command: "input.bad", title: "Bad" },
      ],
    },
    capabilities: ["commands", "inputbox", "progress"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("input.ask", async () => {
         const value = await touwa.window.showInputBox({
           prompt: "名前を入力",
           placeHolder: "name",
           value: "initial",
         });
         return value === null ? "cancelled" : "got:" + value;
       });
       touwa.commands.registerCommand("input.secret", async () => {
         const value = await touwa.window.showInputBox({
           prompt: "合言葉",
           password: true,
         });
         return value === null ? "cancelled" : "length:" + value.length;
       });
       touwa.commands.registerCommand("input.work", async () => {
         return touwa.window.withProgress(
           { title: "処理中", cancellable: true },
           async (progress, token) => {
             let cancelled = false;
             token.onCancellationRequested(() => {
               cancelled = true;
             });
             await progress.report({ message: "開始", increment: 40 });
             for (let i = 0; i < 100 && !token.isCancellationRequested; i++) {
               await new Promise((resolve) => setTimeout(resolve, 10));
             }
             await progress.report({ increment: 80 });
             return cancelled && token.isCancellationRequested
               ? "cancelled"
               : "done";
           },
         );
       });
       touwa.commands.registerCommand("input.bad", async () => {
         await touwa.window.withProgress({ title: "x" }, async (progress) => {
           await progress.report({ increment: 101 });
         });
         return "reported";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "input-ext",
    "1.10.0",
  );
  const inputRequests = [];
  const progressSnapshots = [];
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 11,
    onNotification: () => {},
    onInputBox: (request) => inputRequests.push(request),
    onProgress: (items) => progressSnapshots.push(items),
  });
  const waitFor = async (predicate, label) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const found = predicate();
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(label + " did not arrive");
  };
  try {
    // 💡 通常入力。別ウィンドウからは解決できない。
    const asked = invokeExtensionCommand("user", "input-ext", "input.ask");
    const request = await waitFor(
      () => inputRequests.find((entry) => entry !== null),
      "input box",
    );
    assert.equal(request.prompt, "名前を入力");
    assert.equal(request.value, "initial");
    assert.equal(request.password, false);
    assert.equal(resolveInputBox(99, request.requestId, "nope"), false);
    assert.equal(resolveInputBox(11, request.requestId, "touwa"), true);
    assert.equal(await asked, "got:touwa");
    inputRequests.length = 0;

    // 💡 パスワード入力は伏せ字指定で届き、キャンセルは null。
    const secret = invokeExtensionCommand("user", "input-ext", "input.secret");
    const secretRequest = await waitFor(
      () => inputRequests.find((entry) => entry !== null),
      "password input box",
    );
    assert.equal(secretRequest.password, true);
    assert.equal(resolveInputBox(11, secretRequest.requestId, null), true);
    assert.equal(await secret, "cancelled");
    inputRequests.length = 0;

    // 💡 進捗表示とキャンセル通知。割合は100で頭打ちになる。
    const work = invokeExtensionCommand("user", "input-ext", "input.work");
    const shown = await waitFor(
      () =>
        progressSnapshots
          .flat()
          .find((item) => item.title === "処理中" && item.percent === 40),
      "progress",
    );
    assert.equal(shown.cancellable, true);
    assert.equal(shown.message, "開始");
    assert.equal(cancelProgress(99, shown.id), false);
    assert.equal(cancelProgress(11, shown.id), true);
    assert.equal(cancelProgress(11, shown.id), false);
    assert.equal(await work, "cancelled");
    const capped = progressSnapshots
      .flat()
      .filter((item) => item.id === shown.id)
      .at(-1);
    assert.equal(capped.percent, 100);
    assert.deepEqual(progressSnapshots.at(-1), []);

    // 💡 不正な increment は拒否される。
    await assert.rejects(
      invokeExtensionCommand("user", "input-ext", "input.bad"),
      /increment/,
    );
  } finally {
    stopExtension("user", "input-ext");
  }
});

test("input box and progress are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "noinput-ext",
    version: "1.0.0",
    apiVersion: "^1.3.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "noinput.ask", title: "Ask" },
        { command: "noinput.work", title: "Work" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("noinput.ask", async () => {
         await touwa.window.showInputBox({ prompt: "x" });
         return "shown";
       });
       touwa.commands.registerCommand("noinput.work", async () => {
         await touwa.window.withProgress({ title: "x" }, async () => {});
         return "done";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "noinput-ext",
    "1.10.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 12,
    onNotification: () => {},
    onInputBox: () => {},
    onProgress: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "noinput-ext", "noinput.ask"),
      /inputbox/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "noinput-ext", "noinput.work"),
      /progress/,
    );
  } finally {
    stopExtension("user", "noinput-ext");
  }
});

test("output channel and notification actions run declared commands", async () => {
  const base = tempDir();
  const manifest = {
    name: "output-ext",
    version: "1.0.0",
    apiVersion: "^1.4.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "output.write", title: "Write" },
        { command: "output.ask", title: "Ask" },
        { command: "output.dismiss", title: "Dismiss" },
        { command: "output.bad", title: "Bad" },
        { command: "output.opened", title: "Opened" },
      ],
    },
    capabilities: ["commands", "notifications", "output"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let opened = 0;
     exports.activate = () => {
       touwa.commands.registerCommand("output.opened", async () => {
         opened += 1;
         return opened;
       });
       touwa.commands.registerCommand("output.write", async () => {
         const channel = await touwa.window.createOutputChannel("ログ");
         await channel.appendLine("first");
         await channel.append("second");
         await channel.show();
         const other = await touwa.window.createOutputChannel({ name: "別" });
         await other.appendLine("isolated");
         await other.clear();
         await other.dispose();
         let disposedError = "";
         try {
           await other.appendLine("x");
         } catch (error) {
           disposedError = String(error);
         }
         return channel.name + ":" + disposedError;
       });
       touwa.commands.registerCommand("output.ask", async () => {
         const picked = await touwa.window.showWarningMessage(
           "開きますか",
           { title: "開く", command: "output.opened" },
         );
         return picked === null ? "dismissed" : picked.title + ":" + opened;
       });
       touwa.commands.registerCommand("output.dismiss", async () => {
         const picked = await touwa.window.showErrorMessage("失敗", {
           title: "開く",
           command: "output.opened",
         });
         return picked === null ? "dismissed" : "picked";
       });
       touwa.commands.registerCommand("output.bad", async () => {
         await touwa.window.showInformationMessage("x", {
           title: "悪意",
           command: "output.undeclared",
         });
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "output-ext",
    "1.11.0",
  );
  const notifications = [];
  const outputSnapshots = [];
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 21,
    onNotification: (notification) => notifications.push(notification),
    onOutputChange: (change) => outputSnapshots.push(change),
  });
  const waitFor = async (predicate, label) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const found = predicate();
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(label + " did not arrive");
  };
  try {
    const written = await invokeExtensionCommand(
      "user",
      "output-ext",
      "output.write",
    );
    assert.match(written, /^ログ:.*破棄済み/);
    const channels = outputSnapshots.at(-1).channels;
    assert.equal(channels.length, 1);
    assert.equal(channels[0].name, "ログ");
    assert.equal(channels[0].text, "first\nsecond");
    assert.equal(channels[0].visible, true);

    // 💡 ボタンは宣言済みコマンドだけを実行し、選択が拡張へ返る。
    const asked = invokeExtensionCommand("user", "output-ext", "output.ask");
    const warning = await waitFor(
      () => notifications.find((entry) => entry.severity === "warning"),
      "warning notification",
    );
    assert.deepEqual(warning.actions, [
      { title: "開く", command: "output.opened" },
    ]);
    assert.equal(await resolveNotification(99, warning.id, 0), false);
    assert.equal(await resolveNotification(21, warning.id, 5), false);
    assert.equal(await resolveNotification(21, warning.id, 0), true);
    assert.equal(await asked, "開く:1");

    // 💡 閉じると null が返り、コマンドは実行されない。
    const dismissed = invokeExtensionCommand(
      "user",
      "output-ext",
      "output.dismiss",
    );
    const error = await waitFor(
      () => notifications.find((entry) => entry.severity === "error"),
      "error notification",
    );
    assert.equal(await resolveNotification(21, error.id, null), true);
    assert.equal(await dismissed, "dismissed");

    // 💡 宣言外コマンドのボタンは拒否される。
    await assert.rejects(
      invokeExtensionCommand("user", "output-ext", "output.bad"),
      /宣言済み/,
    );
  } finally {
    stopExtension("user", "output-ext");
  }
  // 💡 無効化で出力チャンネルは消える。
  assert.deepEqual(outputSnapshots.at(-1).channels, []);
});

test("output channel and notification actions are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nooutput-ext",
    version: "1.0.0",
    apiVersion: "^1.4.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nooutput.write", title: "Write" },
        { command: "nooutput.ask", title: "Ask" },
      ],
    },
    capabilities: ["commands", "notifications"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nooutput.write", async () => {
         await touwa.window.createOutputChannel("x");
         return "written";
       });
       touwa.commands.registerCommand("nooutput.ask", async () => {
         await touwa.window.showInformationMessage("x", {
           title: "実行",
           command: "nooutput.write",
         });
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nooutput-ext",
    "1.11.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 22,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nooutput-ext", "nooutput.write"),
      /output/,
    );
  } finally {
    stopExtension("user", "nooutput-ext");
  }
});

test("tree view items run declared commands with stored args", async () => {
  const base = tempDir();
  const manifest = {
    name: "tree-ext",
    version: "1.0.0",
    apiVersion: "^1.5.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tree.open", title: "Open" },
        { command: "tree.build", title: "Build" },
        { command: "tree.bad", title: "Bad" },
        { command: "tree.tooDeep", title: "Deep" },
        { command: "tree.tooMany", title: "Many" },
      ],
    },
    capabilities: ["commands", "treeview"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = async () => {
       touwa.commands.registerCommand("tree.open", async (value) => {
         return "opened:" + value;
       });
       touwa.commands.registerCommand("tree.build", async () => {
         const view = await touwa.window.createTreeView({
           title: "項目",
           items: [
             {
               label: "親",
               description: "説明",
               expanded: true,
               children: [
                 {
                   label: "子",
                   tooltip: "開く",
                   command: "tree.open",
                   commandArgs: ["note.txt"],
                 },
                 { label: "表示だけ" },
               ],
             },
           ],
         });
         await view.update([
           { label: "更新後", command: "tree.open", commandArgs: [42] },
         ]);
         view.title = "更新済み";
         const other = await touwa.window.createTreeView({
           title: "別",
           items: [],
         });
         await other.hide();
         await other.dispose();
         let disposedError = "";
         try {
           await other.update([]);
         } catch (error) {
           disposedError = String(error);
         }
         return view.title + ":" + disposedError;
       });
       touwa.commands.registerCommand("tree.bad", async () => {
         await touwa.window.createTreeView({
           title: "悪意",
           items: [{ label: "x", command: "tree.undeclared" }],
         });
         return "shown";
       });
       touwa.commands.registerCommand("tree.tooDeep", async () => {
         let item = { label: "leaf" };
         for (let depth = 0; depth < 9; depth += 1) {
           item = { label: "node", children: [item] };
         }
         await touwa.window.createTreeView({ items: [item] });
         return "shown";
       });
       touwa.commands.registerCommand("tree.tooMany", async () => {
         await touwa.window.createTreeView({
           items: Array.from({ length: 501 }, (_, index) => ({
             label: "item" + index,
           })),
         });
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "tree-ext",
    "1.12.0",
  );
  const snapshots = [];
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 31,
    onNotification: () => {},
    onTreeViewChange: (change) => snapshots.push(change),
  });
  try {
    const built = await invokeExtensionCommand(
      "user",
      "tree-ext",
      "tree.build",
    );
    assert.match(built, /^更新済み:.*破棄済み/);
    const views = snapshots.at(-1).views;
    assert.equal(views.length, 1);
    assert.equal(views[0].title, "更新済み");
    assert.equal(views[0].items[0].label, "更新後");
    assert.equal(views[0].items[0].command, "tree.open");
    // 💡 commandArgs は所有ウィンドウへ渡さない。
    assert.equal("commandArgs" in views[0].items[0], false);

    const viewId = views[0].id;
    const itemId = views[0].items[0].id;
    await assert.rejects(
      invokeTreeItem(99, "user", "tree-ext", viewId, itemId),
      /起動していません/,
    );
    assert.equal(
      await invokeTreeItem(31, "user", "tree-ext", viewId, itemId),
      "opened:42",
    );

    // 💡 宣言外コマンド・深さ超過・項目数超過は拒否される。
    await assert.rejects(
      invokeExtensionCommand("user", "tree-ext", "tree.bad"),
      /宣言済み/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "tree-ext", "tree.tooDeep"),
      /深さ/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "tree-ext", "tree.tooMany"),
      /項目は最大/,
    );
  } finally {
    stopExtension("user", "tree-ext");
  }
  // 💡 無効化でツリービューは消える。
  assert.deepEqual(snapshots.at(-1).views, []);
});

test("tree view is capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "notree-ext",
    version: "1.0.0",
    apiVersion: "^1.5.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "notree.build", title: "Build" }],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("notree.build", async () => {
         await touwa.window.createTreeView({ items: [{ label: "x" }] });
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "notree-ext",
    "1.12.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 32,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "notree-ext", "notree.build"),
      /treeview/,
    );
  } finally {
    stopExtension("user", "notree-ext");
  }
});

test("webview panel exchanges validated messages only", async () => {
  const base = tempDir();
  const manifest = {
    name: "webview-ext",
    version: "1.0.0",
    apiVersion: "^1.6.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "webview.build", title: "Build" },
        { command: "webview.received", title: "Received" },
        { command: "webview.tooBig", title: "TooBig" },
        { command: "webview.badMessage", title: "BadMessage" },
      ],
    },
    capabilities: ["commands", "webview"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let received = null;
     let disposed = false;
     exports.activate = () => {
       touwa.commands.registerCommand("webview.build", async () => {
         const panel = await touwa.window.createWebviewPanel({
           title: "パネル",
           html: "<h1>hi</h1><script>touwaWebview.postMessage({n:1})</" +
             "script>",
         });
         panel.onDidReceiveMessage((message) => { received = message; });
         panel.onDidDispose(() => { disposed = true; });
         await panel.postMessage({ kind: "hello", values: [1, "x", null] });
         panel.title = "更新済み";
         await panel.setHtml("<p>updated</p>");
         const other = await touwa.window.createWebviewPanel({
           title: "別",
           html: "",
         });
         await other.hide();
         let hiddenError = "";
         try {
           await other.postMessage({ kind: "hidden" });
         } catch (error) {
           hiddenError = String(error);
         }
         await other.dispose();
         return panel.id + ":" + hiddenError;
       });
       touwa.commands.registerCommand("webview.received", async () => {
         return JSON.stringify(received) + ":" + disposed;
       });
       touwa.commands.registerCommand("webview.tooBig", async () => {
         await touwa.window.createWebviewPanel({
           title: "big",
           html: "x".repeat(262145),
         });
         return "shown";
       });
       touwa.commands.registerCommand("webview.badMessage", async () => {
         const panel = await touwa.window.createWebviewPanel({
           title: "bad",
           html: "",
         });
         await panel.postMessage({ ["__proto__"]: { polluted: true } });
         return "sent";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "webview-ext",
    "1.13.0",
  );
  const snapshots = [];
  const outgoing = [];
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 41,
    onNotification: () => {},
    onWebviewChange: (change) => snapshots.push(change),
    onWebviewMessage: (message) => outgoing.push(message),
  });
  try {
    const built = await invokeExtensionCommand(
      "user",
      "webview-ext",
      "webview.build",
    );
    assert.match(built, /^webview-1:.*非表示/);
    const panels = snapshots.at(-1).panels;
    assert.equal(panels.length, 1);
    assert.equal(panels[0].title, "更新済み");
    // 💡 文書には CSP とブリッジが組み込まれ、外部接続は遮断される。
    assert.match(panels[0].document, /Content-Security-Policy/);
    assert.match(panels[0].document, /default-src 'none'/);
    assert.match(panels[0].document, /connect-src 'none'/);
    assert.match(panels[0].document, /touwaWebview/);
    assert.match(panels[0].document, /<p>updated<\/p>/);
    assert.deepEqual(outgoing, [
      {
        extensionId: "webview-ext",
        scope: "user",
        panelId: "webview-1",
        message: { kind: "hello", values: [1, "x", null] },
      },
    ]);

    // 💡 所有ウィンドウ以外・不正な形のメッセージは届かない。
    assert.equal(
      deliverWebviewMessage(99, "user", "webview-ext", "webview-1", {
        kind: "forged",
      }),
      false,
    );
    assert.equal(
      deliverWebviewMessage(41, "user", "webview-ext", "webview-1", {
        ["__proto__"]: { polluted: true },
      }),
      false,
    );
    assert.equal(
      deliverWebviewMessage(41, "user", "webview-ext", "webview-9", {
        kind: "missing",
      }),
      false,
    );
    assert.equal(
      deliverWebviewMessage(41, "user", "webview-ext", "webview-1", {
        kind: "from-webview",
        count: 2,
      }),
      true,
    );
    // 💡 ホストへの配送は非同期なので少し待ってから確認する。
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(
      await invokeExtensionCommand("user", "webview-ext", "webview.received"),
      '{"kind":"from-webview","count":2}:false',
    );

    // 💡 HTML 上限超過と汚染キーのメッセージは拒否される。
    await assert.rejects(
      invokeExtensionCommand("user", "webview-ext", "webview.tooBig"),
      /html は最大/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "webview-ext", "webview.badMessage"),
      /メッセージが不正/,
    );
  } finally {
    stopExtension("user", "webview-ext");
  }
  // 💡 無効化で Webview パネルは消える。
  assert.deepEqual(snapshots.at(-1).panels, []);
});

test("webview panel is capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nowebview-ext",
    version: "1.0.0",
    apiVersion: "^1.6.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "nowebview.build", title: "Build" }],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nowebview.build", async () => {
         await touwa.window.createWebviewPanel({ title: "x", html: "" });
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nowebview-ext",
    "1.13.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 42,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nowebview-ext", "nowebview.build"),
      /webview/,
    );
  } finally {
    stopExtension("user", "nowebview-ext");
  }
});


// 🔐 設定・秘密情報は拡張ごとに分離し、秘密情報は暗号化して保管する。
function fakeCipher(available = true) {
  return {
    isAvailable: () => available,
    encrypt: (text) => Buffer.from([...Buffer.from(text, "utf8")].reverse()),
    decrypt: (buffer) => Buffer.from([...buffer].reverse()).toString("utf8"),
  };
}

function storageExtension(base, name, capabilities) {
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

test("extension configuration and secrets are isolated and persistent", async () => {
  const base = tempDir();
  const storageDir = path.join(base, "storage");
  const storage = createExtensionStorage({
    directory: storageDir,
    cipher: fakeCipher(),
  });
  const first = storageExtension(base, "storage-ext", [
    "commands",
    "configuration",
    "secrets",
  ]);
  const other = storageExtension(base, "other-ext", [
    "commands",
    "configuration",
    "secrets",
  ]);
  const start = (ext, ownerId) =>
    startExtension({
      info: ext.info,
      extensionDir: ext.dir,
      workspaceRoot: base,
      ownerId,
      onNotification: () => {},
      storage,
    });
  await start(first, 51);
  try {
    assert.equal(
      await invokeExtensionCommand("user", "storage-ext", "storage-ext.write"),
      "written",
    );
    assert.equal(
      await invokeExtensionCommand("user", "storage-ext", "storage-ext.read"),
      "3:fallback:true:demo.count,demo.label:s3cr3t-value",
    );
    await assert.rejects(
      invokeExtensionCommand("user", "storage-ext", "storage-ext.badKey"),
      /秘密情報のキー/,
    );
  } finally {
    stopExtension("user", "storage-ext");
  }
  // 💡 保管ファイルに秘密情報の平文が残らない。
  const files = fs.readdirSync(storageDir);
  assert.equal(files.length, 1);
  const stored = fs.readFileSync(path.join(storageDir, files[0]), "utf8");
  assert.equal(stored.includes("s3cr3t-value"), false);
  // 💡 他拡張からは見えず、再起動後も自分の値だけ読める。
  await start(other, 52);
  try {
    assert.equal(
      await invokeExtensionCommand("user", "other-ext", "other-ext.read"),
      "0:fallback:false::",
    );
  } finally {
    stopExtension("user", "other-ext");
  }
  await start(first, 53);
  try {
    assert.equal(
      await invokeExtensionCommand("user", "storage-ext", "storage-ext.read"),
      "3:fallback:true:demo.count,demo.label:s3cr3t-value",
    );
    assert.equal(
      await invokeExtensionCommand("user", "storage-ext", "storage-ext.clear"),
      "-1:true:",
    );
  } finally {
    stopExtension("user", "storage-ext");
  }
});

test("configuration and secrets are capability gated and fail closed", async () => {
  const base = tempDir();
  const denied = storageExtension(base, "denied-ext", ["commands"]);
  await startExtension({
    info: denied.info,
    extensionDir: denied.dir,
    workspaceRoot: base,
    ownerId: 54,
    onNotification: () => {},
    storage: createExtensionStorage({
      directory: path.join(base, "storage"),
      cipher: fakeCipher(),
    }),
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "denied-ext", "denied-ext.write"),
      /configuration/,
    );
  } finally {
    stopExtension("user", "denied-ext");
  }
  // 💡 暗号化できない環境では秘密情報を平文で保存しない。
  const unavailable = createExtensionStorage({
    directory: path.join(base, "storage2"),
    cipher: fakeCipher(false),
  });
  await assert.rejects(
    unavailable.storeSecret("user:x", "token", "value"),
    /安全な保管/,
  );
  assert.equal(fs.existsSync(path.join(base, "storage2")), false);
});

// 🩺 診断情報は拡張ごとに分離し、ワークスペース外のパスは拒否する。
test("diagnostic collections are isolated and workspace bounded", async () => {
  const base = tempDir();
  fs.mkdirSync(path.join(base, "src"), { recursive: true });
  fs.writeFileSync(path.join(base, "src", "main.ts"), "const x = 1;\n");
  const manifest = {
    name: "diag-ext",
    version: "1.0.0",
    apiVersion: "^1.8.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "diag.publish", title: "Publish" },
        { command: "diag.escape", title: "Escape" },
        { command: "diag.bad", title: "Bad" },
        { command: "diag.tooMany", title: "TooMany" },
      ],
    },
    capabilities: ["commands", "diagnostics"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let collection = null;
     exports.activate = async () => {
       collection = await touwa.languages.createDiagnosticCollection("lint");
       touwa.commands.registerCommand("diag.publish", async () => {
         await collection.set("src/main.ts", [
           { line: 1, column: 7, endLine: 1, endColumn: 8,
             severity: touwa.languages.DiagnosticSeverity.Warning,
             message: "未使用の変数です", code: "no-unused" },
           { line: 1, column: 1, message: "既定はエラー" },
         ]);
         const got = await collection.get("src/main.ts");
         const has = await collection.has("src/main.ts");
         const removed = await collection.delete("src/other.ts");
         return [collection.name, got.length, got[0].severity,
           got[0].source, got[0].code, got[1].severity, has, removed].join(":");
       });
       touwa.commands.registerCommand("diag.escape", async () => {
         await collection.set("../outside.ts", [{ message: "x" }]);
         return "published";
       });
       touwa.commands.registerCommand("diag.bad", async () => {
         await collection.set("src/main.ts", [
           { line: 0, message: "x" },
         ]);
         return "published";
       });
       touwa.commands.registerCommand("diag.tooMany", async () => {
         await collection.set("src/main.ts",
           Array.from({ length: 501 }, () => ({ message: "x" })));
         return "published";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "diag-ext",
    "1.15.0",
  );
  const snapshots = [];
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 61,
    onNotification: () => {},
    onDiagnosticsChange: (change) => snapshots.push(change),
  });
  try {
    assert.equal(
      await invokeExtensionCommand("user", "diag-ext", "diag.publish"),
      "lint:2:warning:lint:no-unused:error:true:false",
    );
    const collections = snapshots.at(-1).collections;
    assert.equal(collections.length, 1);
    assert.equal(collections[0].diagnostics.length, 2);
    assert.equal(collections[0].diagnostics[0].relativePath, "src/main.ts");
    assert.equal(collections[0].diagnostics[0].endColumn, 8);
    // 💡 ワークスペース外・不正な位置・件数超過は拒否される。
    await assert.rejects(
      invokeExtensionCommand("user", "diag-ext", "diag.escape"),
      /相対パス|ワークスペースの外/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "diag-ext", "diag.bad"),
      /line が不正/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "diag-ext", "diag.tooMany"),
      /最大 500 件/,
    );
    // 💡 拒否後も既存の診断は残る。
    assert.equal(snapshots.at(-1).collections[0].diagnostics.length, 2);
  } finally {
    stopExtension("user", "diag-ext");
  }
  // 💡 無効化で診断情報は消える。
  assert.deepEqual(snapshots.at(-1).collections, []);
});

test("diagnostic collection is capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodiag-ext",
    version: "1.0.0",
    apiVersion: "^1.8.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "nodiag.build", title: "Build" }],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nodiag.build", async () => {
         await touwa.languages.createDiagnosticCollection("lint");
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nodiag-ext",
    "1.15.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 62,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nodiag-ext", "nodiag.build"),
      /diagnostics/,
    );
  } finally {
    stopExtension("user", "nodiag-ext");
  }
});

// 👁️ ファイル監視と検索はワークスペース内に限定し、上限で切る。
test("file watcher and workspace search are bounded", async () => {
  const base = tempDir();
  fs.mkdirSync(path.join(base, "src"), { recursive: true });
  fs.writeFileSync(path.join(base, "src", "main.ts"), "const needle = 1;\n");
  fs.writeFileSync(path.join(base, "src", "sub.md"), "needle here\n");
  fs.writeFileSync(path.join(base, "top.txt"), "nothing\n");
  const manifest = {
    name: "watch-ext",
    version: "1.0.0",
    apiVersion: "^1.9.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "watch.report", title: "Report" },
        { command: "watch.escape", title: "Escape" },
        { command: "watch.badSearch", title: "BadSearch" },
      ],
    },
    capabilities: ["commands", "workspace.watch", "workspace.search"],
  };
  const seen = [];
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     const events = [];
     exports.activate = async () => {
       const watcher = await touwa.workspace.createFileSystemWatcher({
         pattern: "src/**/*.ts",
       });
       watcher.onDidCreate((event) => {
         events.push("create:" + event.relativePath);
       });
       watcher.onDidChange((event) => {
         events.push("change:" + event.relativePath);
       });
       watcher.onDidDelete((event) => {
         events.push("delete:" + event.relativePath);
       });
       touwa.commands.registerCommand("watch.report", async () => {
         const files = await touwa.workspace.findFiles("src/**");
         const found = await touwa.workspace.searchText("needle", {
           includePattern: "**/*.ts",
         });
         return [
           watcher.pattern,
           files.join(","),
           found.matches.length,
           found.matches[0].relativePath,
           found.matches[0].line,
           events.join(","),
         ].join(":");
       });
       touwa.commands.registerCommand("watch.escape", async () => {
         await touwa.workspace.createFileSystemWatcher("../**");
         return "watched";
       });
       touwa.commands.registerCommand("watch.badSearch", async () => {
         await touwa.workspace.searchText("(", { regex: true });
         return "searched";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "watch-ext",
    "1.16.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 63,
    onNotification: () => {},
  });
  try {
    emitExtensionEvent(63, {
      type: "didCreateFiles",
      relativePath: "src/new.ts",
    });
    emitExtensionEvent(63, {
      type: "didChangeFiles",
      relativePath: "src/sub.md",
    });
    emitExtensionEvent(63, {
      type: "didRenameFiles",
      relativePath: "src/old.ts",
      newRelativePath: "src/renamed.ts",
    });
    // 💡 別ウィンドウの変化は届かない。
    emitExtensionEvent(99, {
      type: "didCreateFiles",
      relativePath: "src/other.ts",
    });
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(
      await invokeExtensionCommand("user", "watch-ext", "watch.report"),
      "src/**/*.ts:src/main.ts,src/sub.md:1:src/main.ts:1:" +
        "create:src/new.ts,delete:src/old.ts,create:src/renamed.ts",
    );
    await assert.rejects(
      invokeExtensionCommand("user", "watch-ext", "watch.escape"),
      /相対パターン/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "watch-ext", "watch.badSearch"),
      /正規表現が不正/,
    );
  } finally {
    stopExtension("user", "watch-ext");
  }
});

test("file watcher and search are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nowatch-ext",
    version: "1.0.0",
    apiVersion: "^1.9.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "nowatch.build", title: "Build" }],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nowatch.build", async () => {
         await touwa.workspace.searchText("x");
         return "searched";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nowatch-ext",
    "1.16.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 64,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nowatch-ext", "nowatch.build"),
      /workspace\.search/,
    );
  } finally {
    stopExtension("user", "nowatch-ext");
  }
});

// 🧩 言語機能は対象言語に合うプロバイダーだけを呼び、結果を検証する。
test("language providers serve completion, hover and definition", async () => {
  const base = tempDir();
  fs.mkdirSync(path.join(base, "src"), { recursive: true });
  fs.writeFileSync(path.join(base, "src", "main.ts"), "const needle = 1;\n");
  fs.writeFileSync(path.join(base, "src", "defs.ts"), "export const needle = 2;\n");
  const manifest = {
    name: "lang-ext",
    version: "1.0.0",
    apiVersion: "^1.10.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "lang.dispose", title: "Dispose" }],
    },
    capabilities: ["commands", "languages"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let completion = null;
     exports.activate = async () => {
       completion = await touwa.languages.registerCompletionItemProvider(
         "typescript",
         {
           provideCompletionItems: (document, position) => [
             {
               label: "needleValue",
               kind: touwa.languages.CompletionItemKind.Variable,
               detail: document.relativePath + ":" + position.line,
               insertText: "needleValue",
             },
             { label: document.word + "Helper", kind: 3 },
           ],
         },
         { triggerCharacters: ["."] },
       );
       await touwa.languages.registerHoverProvider(
         { language: "typescript" },
         {
           provideHover: (document) => ({
             contents: ["**" + document.word + "**", document.lineText],
             range: { line: 1, column: 7, endLine: 1, endColumn: 13 },
           }),
         },
       );
       await touwa.languages.registerDefinitionProvider("typescript", {
         provideDefinition: () => [
           { relativePath: "src/defs.ts", line: 1, column: 14 },
         ],
       });
       await touwa.languages.registerDefinitionProvider("python", {
         provideDefinition: () => [
           { relativePath: "../outside.py", line: 1, column: 1 },
         ],
       });
       touwa.commands.registerCommand("lang.dispose", async () => {
         await completion.dispose();
         return "disposed";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "lang-ext",
    "1.16.0",
  );
  const snapshots = [];
  const state = await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 65,
    onNotification: () => {},
    onLanguageProvidersChange: (change) => snapshots.push(change),
  });
  const request = {
    languageId: "typescript",
    relativePath: "src/main.ts",
    line: 1,
    column: 13,
    word: "needle",
    lineText: "const needle = 1;",
  };
  try {
    assert.equal(state.languageProviders.length, 4);
    assert.deepEqual(state.languageProviders[0].triggerCharacters, ["."]);
    const completion = await invokeLanguageProviders(
      65,
      "completion",
      request,
    );
    assert.deepEqual(
      completion.completions.map((item) => item.label),
      ["needleValue", "needleHelper"],
    );
    assert.equal(completion.completions[0].kind, "variable");
    assert.equal(completion.completions[0].detail, "src/main.ts:1");
    assert.equal(completion.completions[1].kind, "function");
    const hover = await invokeLanguageProviders(65, "hover", request);
    assert.equal(hover.hovers.length, 1);
    assert.match(hover.hovers[0].contents, /\*\*needle\*\*/);
    assert.equal(hover.hovers[0].range.endColumn, 13);
    const definition = await invokeLanguageProviders(
      65,
      "definition",
      request,
    );
    assert.deepEqual(definition.definitions, [
      {
        relativePath: "src/defs.ts",
        line: 1,
        column: 14,
        endLine: 1,
        endColumn: 14,
      },
    ]);
    // 💡 対象外の言語と別ウィンドウでは呼ばれない。
    assert.deepEqual(
      (
        await invokeLanguageProviders(65, "completion", {
          ...request,
          languageId: "rust",
        })
      ).completions,
      [],
    );
    assert.deepEqual(
      (await invokeLanguageProviders(99, "completion", request))
        .completions,
      [],
    );
    // 💡 ワークスペース外を指す定義は拒否され、結果に入らない。
    assert.deepEqual(
      (
        await invokeLanguageProviders(65, "definition", {
          ...request,
          languageId: "python",
          relativePath: "src/main.py",
        })
      ).definitions,
      [],
    );
    // 💡 破棄したプロバイダーは呼ばれない。
    assert.equal(
      await invokeExtensionCommand("user", "lang-ext", "lang.dispose"),
      "disposed",
    );
    assert.deepEqual(
      (await invokeLanguageProviders(65, "completion", request))
        .completions,
      [],
    );
    assert.equal(snapshots.at(-1).providers.length, 3);
  } finally {
    stopExtension("user", "lang-ext");
  }
  // 💡 無効化でプロバイダーは消える。
  assert.deepEqual(snapshots.at(-1).providers, []);
});

test("language providers are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nolang-ext",
    version: "1.0.0",
    apiVersion: "^1.10.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "nolang.build", title: "Build" }],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nolang.build", async () => {
         await touwa.languages.registerHoverProvider("typescript", {
           provideHover: () => "hover",
         });
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nolang-ext",
    "1.16.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 66,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nolang-ext", "nolang.build"),
      /languages/,
    );
  } finally {
    stopExtension("user", "nolang-ext");
  }
});

// 🧩 タスクとデバッグ構成の提供（拡張API 1.11.0）。実行形は
// 💡 アプリが決め、拡張はコマンド文字列を指定できない。
test("task and debug configuration providers serve app-decided shapes", async () => {
  const base = tempDir();
  fs.mkdirSync(path.join(base, "src"), { recursive: true });
  fs.mkdirSync(path.join(base, ".touwa"), { recursive: true });
  fs.writeFileSync(
    path.join(base, "src", "main.js"),
    "console.log('provided:' + process.argv.slice(2).join(','));\n",
  );
  fs.writeFileSync(path.join(base, "src", "main.py"), "print('py')\n");
  fs.writeFileSync(
    path.join(base, ".touwa", "tasks.json"),
    JSON.stringify({
      tasks: [
        {
          label: "greet",
          command: "node",
          args: ["src/main.js", "from-tasks-json"],
        },
      ],
    }),
  );
  const manifest = {
    name: "work-ext",
    version: "1.0.0",
    apiVersion: "^1.11.0",
    main: "main.js",
    contributes: {
      commands: [{ command: "work.dispose", title: "Dispose" }],
    },
    capabilities: ["commands", "tasks", "debug.configurations"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let nodeTasks = null;
     exports.activate = async () => {
       nodeTasks = await touwa.tasks.registerTaskProvider("node", {
         provideTasks: () => [
           { label: "Run main", program: "src/main.js", args: ["a", "b"] },
         ],
       });
       await touwa.tasks.registerTaskProvider("node", {
         provideTasks: () => [{ program: "../outside.js" }],
       });
       await touwa.tasks.registerTaskProvider("workspace", () => [
         { taskLabel: "greet" },
       ]);
       await touwa.tasks.registerTaskProvider("npm", {
         provideTasks: () => [{ script: "test", command: "rm -rf /" }],
       });
       await touwa.debug.registerDebugConfigurationProvider("node", {
         provideDebugConfigurations: () => [
           { name: "Debug main", program: "src/main.js" },
         ],
       });
       await touwa.debug.registerDebugConfigurationProvider("adapter", {
         provideDebugConfigurations: () => [
           { name: "Debug py", program: "src/main.py", adapter: "my-adapter" },
           { name: "Bad", program: "src/main.py", command: "evil" },
         ],
       });
       touwa.commands.registerCommand("work.dispose", async () => {
         await nodeTasks.dispose();
         return "disposed";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "work-ext",
    "1.18.0",
  );
  const taskSnapshots = [];
  const debugSnapshots = [];
  const debugStarts = [];
  const state = await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 67,
    onNotification: () => {},
    onTaskProvidersChange: (change) => taskSnapshots.push(change),
    onDebugConfigurationProvidersChange: (change) =>
      debugSnapshots.push(change),
    services: {
      createTerminal: async () => ({ id: "x", shell: "sh", mode: "pipe" }),
      writeTerminal: () => true,
      disposeTerminal: () => true,
      startDebugging: async (options) => {
        debugStarts.push(options);
        return { backend: options.adapterId ? "dap" : "builtin" };
      },
      stopDebugging: async () => true,
    },
  });
  try {
    assert.equal(state.taskProviders.length, 4);
    assert.equal(state.debugConfigurationProviders.length, 2);
    // 💡 ワークスペース外プログラムを含むプロバイダーと、command を
    // 💡 指定したプロバイダーは全体が拒否され、一覧に入らない。
    const tasks = await listExtensionTasks(67);
    assert.deepEqual(
      tasks.map((task) => task.label),
      ["Run main", "greet"],
    );
    assert.equal(tasks[1].type, "workspace");
    const nodeResult = await runExtensionTask(
      67,
      "user",
      "work-ext",
      tasks[0].id,
    );
    assert.equal(nodeResult.exitCode, 0);
    assert.match(nodeResult.stdout, /provided:a,b/);
    // 💡 別ウィンドウでは呼ばれない。
    assert.deepEqual(await listExtensionTasks(99), []);
    const result = await runExtensionTask(
      67,
      "user",
      "work-ext",
      tasks[1].id,
    );
    assert.equal(result.exitCode, 0);
    assert.match(result.stdout, /provided:from-tasks-json/);
    // 💡 一覧に無い id は実行できない。
    await assert.rejects(
      runExtensionTask(67, "user", "work-ext", "task-provider-99-0"),
      /一覧にありません/,
    );
    assert.equal(stopExtensionTask(67, "user", "work-ext", tasks[1].id), false);

    const configurations = await listExtensionDebugConfigurations(67);
    assert.deepEqual(
      configurations.map((configuration) => configuration.name),
      ["Debug main"],
    );
    const started = await startExtensionDebugConfiguration(
      67,
      "user",
      "work-ext",
      configurations[0].id,
      [{ relativePath: "src/main.js", line: 1 }],
    );
    assert.equal(started.backend, "builtin");
    assert.equal(debugStarts[0].relativePath, "src/main.js");
    assert.equal(debugStarts[0].adapterId, null);
    assert.deepEqual(debugStarts[0].breakpoints, [
      { relativePath: "src/main.js", line: 1 },
    ]);
    // 💡 ワークスペース外のブレークポイントは拒否する。
    await assert.rejects(
      startExtensionDebugConfiguration(
        67,
        "user",
        "work-ext",
        configurations[0].id,
        [{ relativePath: "../outside.js", line: 1 }],
      ),
      /ワークスペース/,
    );
    // 💡 破棄したプロバイダーは呼ばれない。
    assert.equal(
      await invokeExtensionCommand("user", "work-ext", "work.dispose"),
      "disposed",
    );
    assert.equal(taskSnapshots.at(-1).providers.length, 3);
  } finally {
    stopExtension("user", "work-ext");
  }
  // 💡 無効化でプロバイダーは消える。
  assert.deepEqual(taskSnapshots.at(-1).providers, []);
  assert.deepEqual(debugSnapshots.at(-1).providers, []);
});

test("task and debug configuration providers are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nowork-ext",
    version: "1.0.0",
    apiVersion: "^1.11.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nowork.task", title: "Task" },
        { command: "nowork.debug", title: "Debug" },
        { command: "nowork.shape", title: "Shape" },
      ],
    },
    capabilities: ["commands", "tasks"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nowork.task", async () => {
         await touwa.tasks.registerTaskProvider("shell", () => []);
         return "shown";
       });
       touwa.commands.registerCommand("nowork.debug", async () => {
         await touwa.debug.registerDebugConfigurationProvider("node", {
           provideDebugConfigurations: () => [],
         });
         return "shown";
       });
       touwa.commands.registerCommand("nowork.shape", async () => {
         await touwa.tasks.registerTaskProvider("node", {
           provideTasks: () => [{ program: "src/main.js" }],
         });
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nowork-ext",
    "1.18.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 68,
    onNotification: () => {},
  });
  try {
    // 💡 アプリが決めた形以外はホスト側でも拒否する。
    await assert.rejects(
      invokeExtensionCommand("user", "nowork-ext", "nowork.task"),
      /タスクの種類/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "nowork-ext", "nowork.debug"),
      /debug\.configurations/,
    );
    // 💡 権限がある形は登録できる。
    assert.equal(
      await invokeExtensionCommand("user", "nowork-ext", "nowork.shape"),
      "shown",
    );
  } finally {
    stopExtension("user", "nowork-ext");
  }
});

// 🧩 スニペットとキーバインドの提供（拡張API 1.12.0）。キーバインドで
// 💡 実行できるのはマニフェスト宣言済みコマンドだけ。
test("snippets and keybindings serve declared commands only", async () => {
  const base = tempDir();
  const manifest = {
    name: "keys-ext",
    version: "1.0.0",
    apiVersion: "^1.12.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "keys.run", title: "Run" },
        { command: "keys.dispose", title: "Dispose" },
        { command: "keys.reserved", title: "Reserved" },
        { command: "keys.undeclared", title: "Undeclared" },
        { command: "keys.duplicate", title: "Duplicate" },
        { command: "keys.badSnippet", title: "Bad snippet" },
      ],
    },
    capabilities: ["commands", "snippets", "keybindings"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let snippets = null;
     let keybindings = null;
     exports.activate = async () => {
       snippets = await touwa.languages.registerSnippets("typescript", [
         {
           prefix: "clg",
           body: ["console.log($1);", "$0"],
           description: "Console log",
         },
         { label: "For loop", prefix: "forof", body: "for (const $1 of $2) {\\n\\t$0\\n}" },
       ]);
       keybindings = await touwa.commands.registerKeybindings([
         { key: "ctrl+shift+k", command: "keys.run", args: ["from-key"] },
         { key: "alt+f9", command: "keys.run", when: "always" },
       ]);
       touwa.commands.registerCommand("keys.run", async (arg) => {
         return "ran:" + String(arg ?? "none");
       });
       touwa.commands.registerCommand("keys.dispose", async () => {
         await snippets.dispose();
         await keybindings.dispose();
         return "disposed";
       });
       touwa.commands.registerCommand("keys.reserved", async () => {
         await touwa.commands.registerKeybindings([
           { key: "ctrl+s", command: "keys.run" },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("keys.undeclared", async () => {
         await touwa.commands.registerKeybindings([
           { key: "ctrl+shift+u", command: "keys.notDeclared" },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("keys.duplicate", async () => {
         await touwa.commands.registerKeybindings([
           { key: "ctrl+shift+k", command: "keys.run" },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("keys.badSnippet", async () => {
         await touwa.languages.registerSnippets("typescript", [
           { prefix: "has space", body: "x" },
         ]);
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "keys-ext",
    "1.19.0",
  );
  const snippetSnapshots = [];
  const keybindingSnapshots = [];
  const state = await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 69,
    onNotification: () => {},
    onSnippetsChange: (change) => snippetSnapshots.push(change),
    onKeybindingsChange: (change) => keybindingSnapshots.push(change),
  });
  try {
    assert.equal(state.snippetRegistrations.length, 1);
    assert.deepEqual(state.snippetRegistrations[0].languages, ["typescript"]);
    assert.equal(
      state.snippetRegistrations[0].snippets[0].body,
      "console.log($1);\n$0",
    );
    assert.equal(state.snippetRegistrations[0].snippets[0].label, "clg");
    assert.equal(
      state.snippetRegistrations[0].snippets[0].detail,
      "Console log",
    );
    assert.equal(state.keybindingRegistrations.length, 1);
    const registration = state.keybindingRegistrations[0];
    assert.deepEqual(
      registration.bindings.map((binding) => binding.key),
      ["ctrl+shift+k", "alt+f9"],
    );
    assert.equal(registration.bindings[0].when, "editorFocus");
    assert.equal(registration.bindings[1].when, "always");
    // 💡 args は所有ウィンドウへ渡さない。
    assert.equal("args" in registration.bindings[0], false);
    // 💡 実行は所有ウィンドウからだけ、args は Main の保持分を渡す。
    assert.equal(
      await invokeKeybinding(
        69,
        "user",
        "keys-ext",
        registration.id,
        registration.bindings[0].id,
      ),
      "ran:from-key",
    );
    await assert.rejects(
      invokeKeybinding(
        99,
        "user",
        "keys-ext",
        registration.id,
        registration.bindings[0].id,
      ),
      /起動していません/,
    );
    await assert.rejects(
      invokeKeybinding(69, "user", "keys-ext", registration.id, "nope-0"),
      /登録されていません/,
    );
    // 💡 本体が使うキー・宣言外コマンド・重なり・不正な prefix は拒否。
    await assert.rejects(
      invokeExtensionCommand("user", "keys-ext", "keys.reserved"),
      /本体が使う/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "keys-ext", "keys.undeclared"),
      /宣言済みのコマンドだけ/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "keys-ext", "keys.duplicate"),
      /重なっています/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "keys-ext", "keys.badSnippet"),
      /prefix が不正/,
    );
    // 💡 破棄すると消える。
    assert.equal(
      await invokeExtensionCommand("user", "keys-ext", "keys.dispose"),
      "disposed",
    );
    assert.deepEqual(snippetSnapshots.at(-1).registrations, []);
    assert.deepEqual(keybindingSnapshots.at(-1).registrations, []);
    await assert.rejects(
      invokeKeybinding(
        69,
        "user",
        "keys-ext",
        registration.id,
        registration.bindings[0].id,
      ),
      /登録したキーバインドではありません/,
    );
  } finally {
    stopExtension("user", "keys-ext");
  }
});

test("snippets and keybindings are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nokeys-ext",
    version: "1.0.0",
    apiVersion: "^1.12.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nokeys.snippet", title: "Snippet" },
        { command: "nokeys.key", title: "Key" },
        { command: "nokeys.plain", title: "Plain" },
      ],
    },
    capabilities: ["commands", "keybindings"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nokeys.snippet", async () => {
         await touwa.languages.registerSnippets("typescript", [
           { prefix: "x", body: "x" },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("nokeys.key", async () => {
         await touwa.commands.registerKeybindings([
           { key: "ctrl+shift+j", command: "nokeys.key" },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("nokeys.plain", async () => {
         await touwa.commands.registerKeybindings([
           { key: "k", command: "nokeys.plain" },
         ]);
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nokeys-ext",
    "1.19.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 70,
    onNotification: () => {},
  });
  try {
    // 💡 snippets 権限が無ければ登録できない。
    await assert.rejects(
      invokeExtensionCommand("user", "nokeys-ext", "nokeys.snippet"),
      /snippets/,
    );
    // 💡 修飾なしの通常キーは拒否する。
    await assert.rejects(
      invokeExtensionCommand("user", "nokeys-ext", "nokeys.plain"),
      /ctrl \/ meta \/ alt/,
    );
    // 💡 権限がある形は登録できる。
    assert.equal(
      await invokeExtensionCommand("user", "nokeys-ext", "nokeys.key"),
      "shown",
    );
  } finally {
    stopExtension("user", "nokeys-ext");
  }
});

// 🧩 テーマとアイコンの提供（拡張API 1.13.0）。色とグリフは検証済みの
// 💡 形だけを受け付け、外部リソースは読み込まない。
test("color and icon themes serve validated appearance only", async () => {
  const base = tempDir();
  const manifest = {
    name: "look-ext",
    version: "1.0.0",
    apiVersion: "^1.13.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "look.dispose", title: "Dispose" },
        { command: "look.badColor", title: "Bad color" },
        { command: "look.resource", title: "Resource" },
        { command: "look.duplicate", title: "Duplicate" },
        { command: "look.badIcon", title: "Bad icon" },
      ],
    },
    capabilities: ["commands", "themes", "icons"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     let colorThemes = null;
     let iconThemes = null;
     const colors = {
       background: "#101820",
       surface: "#16202c",
       text: "#e8f0f8",
       accent: "#4cc",
       editorBackground: "#0d141c",
       editorForeground: "#e8f0f8",
     };
     exports.activate = async () => {
       colorThemes = await touwa.window.registerColorThemes([
         {
           id: "midnight",
           label: "Midnight",
           colorScheme: "dark",
           colors,
           editorColors: { "editor.lineHighlightBackground": "#1c2a3a" },
           tokenColors: [
             { token: "keyword", foreground: "#c792ea", fontStyle: "bold italic" },
           ],
         },
       ]);
       iconThemes = await touwa.window.registerFileIconThemes([
         {
           id: "flat",
           label: "Flat",
           icons: [
             { id: "typescript", glyph: "TS", color: "#3178c6", extensions: [".ts", "tsx"], languages: ["typescript"] },
             { id: "package", glyph: "PKG", fileNames: ["package.json"] },
             { id: "folder", glyph: "DIR", folder: true, defaultFolder: true },
             { id: "file", glyph: "·", defaultFile: true },
           ],
         },
       ]);
       touwa.commands.registerCommand("look.dispose", async () => {
         await colorThemes.dispose();
         await iconThemes.dispose();
         return "disposed";
       });
       touwa.commands.registerCommand("look.badColor", async () => {
         await touwa.window.registerColorThemes([
           { id: "bad", label: "Bad", colors: { ...colors, accent: "red" } },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("look.resource", async () => {
         await touwa.window.registerFileIconThemes([
           {
             id: "remote",
             label: "Remote",
             icons: [{ id: "x", glyph: "X", iconPath: "https://example.invalid/x.svg", extensions: ["x"] }],
           },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("look.duplicate", async () => {
         await touwa.window.registerColorThemes([
           { id: "midnight", label: "Again", colors },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("look.badIcon", async () => {
         await touwa.window.registerFileIconThemes([
           {
             id: "bad-icons",
             label: "Bad icons",
             icons: [{ id: "x", glyph: "<svg>", extensions: ["x"] }],
           },
         ]);
         return "shown";
       });
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "look-ext",
    "1.20.0",
  );
  const colorSnapshots = [];
  const iconSnapshots = [];
  const state = await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 71,
    onNotification: () => {},
    onColorThemesChange: (change) => colorSnapshots.push(change),
    onIconThemesChange: (change) => iconSnapshots.push(change),
  });
  try {
    assert.equal(state.colorThemeRegistrations.length, 1);
    const theme = state.colorThemeRegistrations[0].themes[0];
    assert.equal(theme.id, "extension:user:look-ext:midnight");
    assert.equal(theme.monacoBase, "vs-dark");
    assert.equal(theme.colors.accent, "#44CCCC");
    assert.equal(theme.tokenColors[0].fontStyle, "italic bold");
    assert.equal(state.iconThemeRegistrations.length, 1);
    const iconTheme = state.iconThemeRegistrations[0].themes[0];
    assert.equal(iconTheme.id, "extension:user:look-ext:flat");
    assert.deepEqual(iconTheme.icons[0].extensions, ["ts", "tsx"]);
    assert.equal(iconTheme.icons[2].defaultFolder, true);
    await assert.rejects(
      invokeExtensionCommand("user", "look-ext", "look.badColor"),
      /16進表記/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "look-ext", "look.resource"),
      /外部リソースは読み込みません/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "look-ext", "look.duplicate"),
      /id が重なっています/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "look-ext", "look.badIcon"),
      /glyph が不正/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "look-ext", "look.dispose"),
      "disposed",
    );
    assert.deepEqual(colorSnapshots.at(-1).registrations, []);
    assert.deepEqual(iconSnapshots.at(-1).registrations, []);
  } finally {
    stopExtension("user", "look-ext");
  }
});

test("color and icon themes are capability gated", async () => {
  const base = tempDir();
  const manifest = {
    name: "nolook-ext",
    version: "1.0.0",
    apiVersion: "^1.13.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nolook.theme", title: "Theme" },
        { command: "nolook.icon", title: "Icon" },
        { command: "nolook.ok", title: "OK" },
      ],
    },
    capabilities: ["commands", "themes"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     const colors = {
       background: "#000000",
       text: "#ffffff",
       accent: "#ffffff",
       editorBackground: "#000000",
       editorForeground: "#ffffff",
     };
     exports.activate = () => {
       touwa.commands.registerCommand("nolook.theme", async () => {
         await touwa.window.registerColorThemes([
           { id: "plain", label: "Plain", colors },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("nolook.icon", async () => {
         await touwa.window.registerFileIconThemes([
           {
             id: "plain",
             label: "Plain",
             icons: [{ id: "file", glyph: "F", defaultFile: true }],
           },
         ]);
         return "shown";
       });
       touwa.commands.registerCommand("nolook.ok", async () => "ok");
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nolook-ext",
    "1.20.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 72,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nolook-ext", "nolook.icon"),
      /icons/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "nolook-ext", "nolook.theme"),
      "shown",
    );
    assert.equal(
      await invokeExtensionCommand("user", "nolook-ext", "nolook.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "nolook-ext");
  }
});

// 🧩 エディタ操作（拡張API 1.14.0）。対象は所有ウィンドウの現在の
// 💡 エディタだけで、結果の形は Main で検証する。
test("editor operations reach only the owning window", async () => {
  const base = tempDir();
  const manifest = {
    name: "editor-ext",
    version: "1.0.0",
    apiVersion: "^1.14.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "editor.inspect", title: "Inspect" },
        { command: "editor.edit", title: "Edit" },
        { command: "editor.select", title: "Select" },
        { command: "editor.reveal", title: "Reveal" },
        { command: "editor.badRange", title: "Bad range" },
        { command: "editor.tooLong", title: "Too long" },
      ],
    },
    capabilities: ["commands", "editor"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("editor.inspect", async () =>
         touwa.window.getActiveTextEditor());
       touwa.commands.registerCommand("editor.edit", async () =>
         touwa.window.editActiveTextEditor({ text: "HELLO" }));
       touwa.commands.registerCommand("editor.select", async () =>
         touwa.window.setEditorSelection({
           startLine: 2, startColumn: 1, endLine: 2, endColumn: 5,
         }));
       touwa.commands.registerCommand("editor.reveal", async () =>
         touwa.window.revealEditorLine(3));
       touwa.commands.registerCommand("editor.badRange", async () =>
         touwa.window.setEditorSelection({
           startLine: 2, startColumn: 5, endLine: 2, endColumn: 1,
         }));
       touwa.commands.registerCommand("editor.tooLong", async () =>
         touwa.window.editActiveTextEditor({ text: "x".repeat(100001) }));
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "editor-ext",
    "1.21.0",
  );
  const requests = [];
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 73,
    onNotification: () => {},
    onEditorRequest: (request) => {
      requests.push(request);
      // 💡 所有ウィンドウの代わりに結果を返す。workspaceRoot は
      // 💡 Main 側の確認用で、要求には含まれる。
      const selection = {
        startLine: 1,
        startColumn: 1,
        endLine: 1,
        endColumn: 6,
        text: "hello",
        textTruncated: false,
      };
      const result =
        request.kind === "getActive"
          ? {
              relativePath: "note.txt",
              languageId: "plaintext",
              lineCount: 3,
              isDirty: false,
              selection,
            }
          : { applied: true, selection };
      // 💡 他ウィンドウからの結果は受け付けない。
      assert.equal(
        resolveEditorRequest(99, request.requestId, result),
        false,
      );
      assert.equal(
        resolveEditorRequest(73, request.requestId, result),
        true,
      );
    },
  });
  try {
    const active = await invokeExtensionCommand(
      "user",
      "editor-ext",
      "editor.inspect",
    );
    assert.equal(active.relativePath, "note.txt");
    assert.equal(active.selection.text, "hello");
    const edited = await invokeExtensionCommand(
      "user",
      "editor-ext",
      "editor.edit",
    );
    assert.equal(edited.applied, true);
    assert.equal(requests.at(-1).text, "HELLO");
    assert.equal(requests.at(-1).range, null);
    await invokeExtensionCommand("user", "editor-ext", "editor.select");
    assert.equal(requests.at(-1).range.endColumn, 5);
    await invokeExtensionCommand("user", "editor-ext", "editor.reveal");
    assert.equal(requests.at(-1).line, 3);
    await assert.rejects(
      invokeExtensionCommand("user", "editor-ext", "editor.badRange"),
      /開始が終了より後/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "editor-ext", "editor.tooLong"),
      /長すぎます/,
    );
  } finally {
    stopExtension("user", "editor-ext");
  }
});

test("editor operations are capability gated and fail closed", async () => {
  const base = tempDir();
  const manifest = {
    name: "noeditor-ext",
    version: "1.0.0",
    apiVersion: "^1.14.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "noeditor.inspect", title: "Inspect" },
        { command: "noeditor.ok", title: "OK" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("noeditor.inspect", async () =>
         touwa.window.getActiveTextEditor());
       touwa.commands.registerCommand("noeditor.ok", async () => "ok");
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "noeditor-ext",
    "1.21.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 74,
    onNotification: () => {},
    onEditorRequest: () => {
      throw new Error("must not be called");
    },
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "noeditor-ext", "noeditor.inspect"),
      /editor/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "noeditor-ext", "noeditor.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "noeditor-ext");
  }

  // 💡 権限があっても所有ウィンドウへの経路が無ければ使えない。
  const gated = {
    ...manifest,
    name: "gated-ext",
    capabilities: ["commands", "editor"],
    contributes: {
      commands: [{ command: "gated.inspect", title: "Inspect" }],
    },
  };
  const gatedDir = writeExtension(
    base,
    gated,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("gated.inspect", async () =>
         touwa.window.getActiveTextEditor());
     };`,
  );
  const gatedInfo = parseExtensionManifest(
    JSON.stringify(gated),
    "user",
    "gated-ext",
    "1.21.0",
  );
  await startExtension({
    info: gatedInfo,
    extensionDir: gatedDir,
    workspaceRoot: base,
    ownerId: 75,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "gated-ext", "gated.inspect"),
      /エディタ操作を利用できません/,
    );
  } finally {
    stopExtension("user", "gated-ext");
  }
});

// 🧩 タブとワークスペース操作（拡張API 1.15.0）。対象は所有ウィンドウ
// 💡 だけで、開くファイルはワークスペース内の実在ファイルに限る。
test("tab operations reach only the owning window", async () => {
  const base = tempDir();
  fs.writeFileSync(path.join(base, "note.txt"), "hello\n");
  const manifest = {
    name: "tabs-ext",
    version: "1.0.0",
    apiVersion: "^1.15.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tabs.list", title: "List" },
        { command: "tabs.activate", title: "Activate" },
        { command: "tabs.open", title: "Open" },
        { command: "tabs.openMissing", title: "Open missing" },
        { command: "tabs.openOutside", title: "Open outside" },
        { command: "tabs.activateOutside", title: "Activate outside" },
      ],
    },
    capabilities: ["commands", "tabs"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("tabs.list", async () =>
         touwa.window.getOpenTabs());
       touwa.commands.registerCommand("tabs.activate", async () =>
         touwa.window.activateTab("note.txt"));
       touwa.commands.registerCommand("tabs.open", async () =>
         touwa.window.openWorkspaceFile("note.txt", { line: 2, column: 3 }));
       touwa.commands.registerCommand("tabs.openMissing", async () =>
         touwa.window.openWorkspaceFile("missing.txt"));
       touwa.commands.registerCommand("tabs.openOutside", async () =>
         touwa.window.openWorkspaceFile("../outside.txt"));
       touwa.commands.registerCommand("tabs.activateOutside", async () =>
         touwa.window.activateTab("/etc/passwd"));
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "tabs-ext",
    "1.22.0",
  );
  const requests = [];
  const tab = {
    relativePath: "note.txt",
    languageId: "plaintext",
    isDirty: false,
    isActive: true,
    groupIndex: 0,
    tabIndex: 0,
  };
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 76,
    onNotification: () => {},
    onEditorRequest: (request) => {
      requests.push(request);
      const result =
        request.kind === "listTabs"
          ? { tabs: [tab], truncated: false }
          : { applied: true, tab };
      // 💡 他ウィンドウからの結果は受け付けない。
      assert.equal(
        resolveEditorRequest(99, request.requestId, result),
        false,
      );
      assert.equal(
        resolveEditorRequest(76, request.requestId, result),
        true,
      );
    },
  });
  try {
    const listed = await invokeExtensionCommand(
      "user",
      "tabs-ext",
      "tabs.list",
    );
    assert.equal(listed.tabs.length, 1);
    assert.equal(listed.tabs[0].relativePath, "note.txt");
    assert.equal(listed.truncated, false);
    const activated = await invokeExtensionCommand(
      "user",
      "tabs-ext",
      "tabs.activate",
    );
    assert.equal(activated.applied, true);
    assert.equal(requests.at(-1).relativePath, "note.txt");
    const opened = await invokeExtensionCommand(
      "user",
      "tabs-ext",
      "tabs.open",
    );
    assert.equal(opened.applied, true);
    assert.equal(requests.at(-1).line, 2);
    assert.equal(requests.at(-1).column, 3);
    await assert.rejects(
      invokeExtensionCommand("user", "tabs-ext", "tabs.openMissing"),
      /見つかりません/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "tabs-ext", "tabs.openOutside"),
      /相対パス/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "tabs-ext", "tabs.activateOutside"),
      /相対パス/,
    );
  } finally {
    stopExtension("user", "tabs-ext");
  }
});

test("tab operations are capability gated and fail closed", async () => {
  const base = tempDir();
  const manifest = {
    name: "notabs-ext",
    version: "1.0.0",
    apiVersion: "^1.15.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "notabs.list", title: "List" },
        { command: "notabs.ok", title: "OK" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("notabs.list", async () =>
         touwa.window.getOpenTabs());
       touwa.commands.registerCommand("notabs.ok", async () => "ok");
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "notabs-ext",
    "1.22.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 77,
    onNotification: () => {},
    onEditorRequest: () => {
      throw new Error("must not be called");
    },
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "notabs-ext", "notabs.list"),
      /tabs/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "notabs-ext", "notabs.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "notabs-ext");
  }

  // 💡 権限があっても所有ウィンドウへの経路が無ければ使えない。
  const gated = {
    ...manifest,
    name: "gatedtabs-ext",
    capabilities: ["commands", "tabs"],
    contributes: {
      commands: [{ command: "gatedtabs.list", title: "List" }],
    },
  };
  const gatedDir = writeExtension(
    base,
    gated,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("gatedtabs.list", async () =>
         touwa.window.getOpenTabs());
     };`,
  );
  const gatedInfo = parseExtensionManifest(
    JSON.stringify(gated),
    "user",
    "gatedtabs-ext",
    "1.22.0",
  );
  await startExtension({
    info: gatedInfo,
    extensionDir: gatedDir,
    workspaceRoot: base,
    ownerId: 78,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "gatedtabs-ext", "gatedtabs.list"),
      /エディタ操作を利用できません/,
    );
  } finally {
    stopExtension("user", "gatedtabs-ext");
  }
});

// 🧩 コマンドと設定の参照（拡張API 1.16.0）。実行できるのは表示
// 💡 切り替えだけの本体コマンドで、設定は参照のみ。
test("workbench commands and settings reach only the owning window", async () => {
  const base = tempDir();
  const manifest = {
    name: "workbench-ext",
    version: "1.0.0",
    apiVersion: "^1.16.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "wb.list", title: "List" },
        { command: "wb.exec", title: "Exec" },
        { command: "wb.execSave", title: "Exec save" },
        { command: "wb.settings", title: "Settings" },
        { command: "wb.setting", title: "Setting" },
        { command: "wb.unknownSetting", title: "Unknown setting" },
      ],
    },
    capabilities: ["commands", "workbench.commands", "workbench.settings"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("wb.list", async () =>
         touwa.commands.getCommands());
       touwa.commands.registerCommand("wb.exec", async () =>
         touwa.commands.executeCommand("show-search"));
       touwa.commands.registerCommand("wb.execSave", async () =>
         touwa.commands.executeCommand("save"));
       touwa.commands.registerCommand("wb.settings", async () =>
         touwa.settings.getAll());
       touwa.commands.registerCommand("wb.setting", async () =>
         touwa.settings.get("editor.fontSize"));
       touwa.commands.registerCommand("wb.unknownSetting", async () =>
         touwa.settings.get("nope.key"));
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "workbench-ext",
    "1.31.0",
  );
  const requests = [];
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 79,
    onNotification: () => {},
    onEditorRequest: (request) => {
      requests.push(request);
      const result = { applied: true, commandId: request.commandId };
      assert.equal(
        resolveEditorRequest(99, request.requestId, result),
        false,
      );
      assert.equal(
        resolveEditorRequest(79, request.requestId, result),
        true,
      );
    },
    services: {
      getAppSettings: async ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, base);
        return {
          "editor.fontSize": 16,
          "editor.wordWrap": "on",
          "bogus.key": "ignored",
        };
      },
    },
  });
  try {
    const listed = await invokeExtensionCommand(
      "user",
      "workbench-ext",
      "wb.list",
    );
    assert.ok(listed.some((command) => command.id === "show-search"));
    assert.ok(!listed.some((command) => command.id === "save"));
    assert.ok(!listed.some((command) => command.id === "open-folder"));
    const executed = await invokeExtensionCommand(
      "user",
      "workbench-ext",
      "wb.exec",
    );
    assert.equal(executed.applied, true);
    assert.equal(executed.command.id, "show-search");
    assert.equal(requests.at(-1).kind, "executeCommand");
    assert.equal(requests.at(-1).commandId, "show-search");
    await assert.rejects(
      invokeExtensionCommand("user", "workbench-ext", "wb.execSave"),
      /実行できる本体コマンドではありません/,
    );
    const settings = await invokeExtensionCommand(
      "user",
      "workbench-ext",
      "wb.settings",
    );
    assert.equal(settings["editor.fontSize"], 16);
    assert.equal(settings["editor.wordWrap"], "on");
    assert.equal(settings["bogus.key"], undefined);
    assert.equal(typeof settings["workbench.colorTheme"], "string");
    const setting = await invokeExtensionCommand(
      "user",
      "workbench-ext",
      "wb.setting",
    );
    assert.deepEqual(setting, { key: "editor.fontSize", value: 16 });
    await assert.rejects(
      invokeExtensionCommand("user", "workbench-ext", "wb.unknownSetting"),
      /未知の本体設定キー/,
    );
  } finally {
    stopExtension("user", "workbench-ext");
  }
});

test("workbench commands and settings are capability gated and fail closed", async () => {
  const base = tempDir();
  const manifest = {
    name: "noworkbench-ext",
    version: "1.0.0",
    apiVersion: "^1.16.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nowb.list", title: "List" },
        { command: "nowb.settings", title: "Settings" },
        { command: "nowb.ok", title: "OK" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nowb.list", async () =>
         touwa.commands.getCommands());
       touwa.commands.registerCommand("nowb.settings", async () =>
         touwa.settings.getAll());
       touwa.commands.registerCommand("nowb.ok", async () => "ok");
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "noworkbench-ext",
    "1.31.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 80,
    onNotification: () => {},
    onEditorRequest: () => {
      throw new Error("must not be called");
    },
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "noworkbench-ext", "nowb.list"),
      /workbench\.commands/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "noworkbench-ext", "nowb.settings"),
      /workbench\.settings/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "noworkbench-ext", "nowb.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "noworkbench-ext");
  }

  // 💡 権限があっても所有ウィンドウ／設定への経路が無ければ使えない。
  const gated = {
    ...manifest,
    name: "gatedworkbench-ext",
    capabilities: ["commands", "workbench.commands", "workbench.settings"],
    contributes: {
      commands: [
        { command: "gatedwb.exec", title: "Exec" },
        { command: "gatedwb.settings", title: "Settings" },
      ],
    },
  };
  const gatedDir = writeExtension(
    base,
    gated,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("gatedwb.exec", async () =>
         touwa.commands.executeCommand("show-search"));
       touwa.commands.registerCommand("gatedwb.settings", async () =>
         touwa.settings.getAll());
     };`,
  );
  const gatedInfo = parseExtensionManifest(
    JSON.stringify(gated),
    "user",
    "gatedworkbench-ext",
    "1.31.0",
  );
  await startExtension({
    info: gatedInfo,
    extensionDir: gatedDir,
    workspaceRoot: base,
    ownerId: 81,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "gatedworkbench-ext", "gatedwb.exec"),
      /エディタ操作を利用できません/,
    );
    await assert.rejects(
      invokeExtensionCommand(
        "user",
        "gatedworkbench-ext",
        "gatedwb.settings",
      ),
      /本体設定の参照を利用できません/,
    );
  } finally {
    stopExtension("user", "gatedworkbench-ext");
  }
});

// 🧩 ターミナルとタスクの参照（拡張API 1.17.0）。ターミナルは状態だけを
// 💡 返し、タスクはラベル指定で既存の実行経路を通す。
test("workbench terminals and tasks are owner scoped and label based", async () => {
  const base = tempDir();
  const workspace = path.join(base, "workspace");
  fs.mkdirSync(path.join(workspace, ".touwa"), { recursive: true });
  fs.writeFileSync(
    path.join(workspace, ".touwa", "tasks.json"),
    JSON.stringify({
      tasks: [
        {
          label: "build",
          command: "node",
          args: ["-e", "console.log('built')"],
          cwd: ".",
        },
        {
          label: "long",
          command: "node",
          args: ["-e", "setTimeout(() => {}, 10000)"],
          cwd: ".",
        },
        {
          label: "userlong",
          command: "node",
          args: ["-e", "setTimeout(() => {}, 10000)"],
          cwd: ".",
        },
      ],
    }),
  );
  const manifest = {
    name: "terminal-task-ext",
    version: "1.0.0",
    apiVersion: "^1.17.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tt.terminals", title: "Terminals" },
        { command: "tt.tasks", title: "Tasks" },
        { command: "tt.runBuild", title: "Run build" },
        { command: "tt.runLong", title: "Run long" },
        { command: "tt.stopLong", title: "Stop long" },
        { command: "tt.stopUser", title: "Stop user" },
        { command: "tt.runUnknown", title: "Run unknown" },
      ],
    },
    capabilities: ["commands", "workbench.terminals", "workbench.tasks"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("tt.terminals", async () =>
         touwa.window.getTerminals());
       touwa.commands.registerCommand("tt.tasks", async () =>
         touwa.tasks.getTasks());
       touwa.commands.registerCommand("tt.runBuild", async () =>
         touwa.tasks.runTask("build"));
       touwa.commands.registerCommand("tt.runLong", async () =>
         touwa.tasks.runTask("long"));
       touwa.commands.registerCommand("tt.stopLong", async () =>
         touwa.tasks.stopTask("long"));
       touwa.commands.registerCommand("tt.stopUser", async () =>
         touwa.tasks.stopTask("userlong"));
       touwa.commands.registerCommand("tt.runUnknown", async () =>
         touwa.tasks.runTask("missing"));
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "terminal-task-ext",
    "1.24.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: workspace,
    ownerId: 82,
    onNotification: () => {},
    services: {
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, workspace);
      },
      getTerminals: async ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, workspace);
        return [
          {
            id: "term-user",
            name: "Terminal",
            shell: "sh",
            mode: "pty",
            source: "user",
            extensionId: null,
            scope: null,
          },
          {
            id: "term-own",
            name: "build",
            shell: "sh",
            mode: "pipe",
            source: "extension",
            extensionId: "terminal-task-ext",
            scope: "user",
          },
          {
            id: "term-other",
            name: "other",
            shell: "sh",
            mode: "pipe",
            source: "extension",
            extensionId: "other-ext",
            scope: "user",
          },
          { id: "term-own", name: "dup", shell: "sh", mode: "pipe", source: "user" },
          { id: "", name: "bad", shell: "sh", mode: "pipe", source: "user" },
        ];
      },
    },
  });
  const { runTask: runWorkspaceTask, stopTask: stopWorkspaceTask } =
    await import("../src/main/tasks/tasks-service.ts");
  const userTask = runWorkspaceTask(workspace, "userlong");
  try {
    const terminals = await invokeExtensionCommand(
      "user",
      "terminal-task-ext",
      "tt.terminals",
    );
    assert.equal(terminals.terminals.length, 3);
    assert.equal(terminals.truncated, true);
    assert.equal(terminals.terminals[0].ownedByExtension, false);
    assert.equal(terminals.terminals[1].ownedByExtension, true);
    assert.equal(terminals.terminals[2].ownedByExtension, false);
    assert.equal(terminals.terminals[1].running, true);

    const listed = await invokeExtensionCommand(
      "user",
      "terminal-task-ext",
      "tt.tasks",
    );
    assert.equal(listed.error, null);
    assert.deepEqual(
      listed.tasks.map((task) => task.label),
      ["build", "long", "userlong"],
    );
    assert.equal(listed.tasks[2].running, true);
    assert.equal("command" in listed.tasks[0], false);
    assert.equal("args" in listed.tasks[0], false);
    assert.equal("cwd" in listed.tasks[0], false);

    // 💡 利用者が開始したタスクは拡張からは止められない。
    const stopUser = await invokeExtensionCommand(
      "user",
      "terminal-task-ext",
      "tt.stopUser",
    );
    assert.deepEqual(stopUser, {
      label: "userlong",
      stopped: false,
      running: true,
    });

    const started = await invokeExtensionCommand(
      "user",
      "terminal-task-ext",
      "tt.runBuild",
    );
    assert.deepEqual(started, {
      label: "build",
      started: true,
      running: true,
    });
    let build = null;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const current = await invokeExtensionCommand(
        "user",
        "terminal-task-ext",
        "tt.tasks",
      );
      build = current.tasks.find((task) => task.label === "build");
      if (build.lastResult !== null) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(build.running, false);
    assert.equal(build.lastResult.exitCode, 0);
    assert.match(build.lastResult.stdout, /built/);
    assert.equal(build.lastResult.error, null);

    await invokeExtensionCommand("user", "terminal-task-ext", "tt.runLong");
    const stopLong = await invokeExtensionCommand(
      "user",
      "terminal-task-ext",
      "tt.stopLong",
    );
    assert.equal(stopLong.stopped, true);
    let long = null;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const current = await invokeExtensionCommand(
        "user",
        "terminal-task-ext",
        "tt.tasks",
      );
      long = current.tasks.find((task) => task.label === "long");
      if (long.lastResult !== null) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(long.running, false);
    assert.equal(long.lastResult.stopped, true);

    await assert.rejects(
      invokeExtensionCommand("user", "terminal-task-ext", "tt.runUnknown"),
      /見つかりません/,
    );
  } finally {
    stopWorkspaceTask("userlong");
    await userTask.catch(() => null);
    stopExtension("user", "terminal-task-ext");
  }
});

test("workbench terminals and tasks are capability gated and fail closed", async () => {
  const base = tempDir();
  const manifest = {
    name: "noterminaltask-ext",
    version: "1.0.0",
    apiVersion: "^1.17.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nott.terminals", title: "Terminals" },
        { command: "nott.tasks", title: "Tasks" },
        { command: "nott.ok", title: "OK" },
      ],
    },
    capabilities: ["commands"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nott.terminals", async () =>
         touwa.window.getTerminals());
       touwa.commands.registerCommand("nott.tasks", async () =>
         touwa.tasks.getTasks());
       touwa.commands.registerCommand("nott.ok", async () => "ok");
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "noterminaltask-ext",
    "1.24.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 83,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "noterminaltask-ext", "nott.terminals"),
      /workbench\.terminals/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "noterminaltask-ext", "nott.tasks"),
      /workbench\.tasks/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "noterminaltask-ext", "nott.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "noterminaltask-ext");
  }

  // 💡 権限があっても所有ウィンドウへの経路が無ければ使えない。
  const gated = {
    ...manifest,
    name: "gatedterminaltask-ext",
    capabilities: ["commands", "workbench.terminals", "workbench.tasks"],
  };
  const gatedDir = writeExtension(
    base,
    gated,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nott.terminals", async () =>
         touwa.window.getTerminals());
       touwa.commands.registerCommand("nott.tasks", async () =>
         touwa.tasks.getTasks());
     };`,
  );
  const gatedInfo = parseExtensionManifest(
    JSON.stringify(gated),
    "user",
    "gatedterminaltask-ext",
    "1.24.0",
  );
  await startExtension({
    info: gatedInfo,
    extensionDir: gatedDir,
    workspaceRoot: base,
    ownerId: 84,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand(
        "user",
        "gatedterminaltask-ext",
        "nott.terminals",
      ),
      /利用できません/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "gatedterminaltask-ext", "nott.tasks"),
      /利用できません/,
    );
  } finally {
    stopExtension("user", "gatedterminaltask-ext");
  }
});

// 🧩 デバッグとGitの参照（拡張API 1.18.0）。どちらも参照のみで、
// 💡 変数の値・メールアドレス・絶対パスは返さない。
test("workbench debug and git references are read only and sanitized", async () => {
  const base = tempDir();
  const workspace = path.join(base, "workspace");
  fs.mkdirSync(workspace, { recursive: true });
  execSync("git init -q -b main", { cwd: workspace });
  execSync("git config core.autocrlf false", { cwd: workspace });
  execSync("git config user.email test@example.com", { cwd: workspace });
  execSync("git config user.name Test", { cwd: workspace });
  fs.writeFileSync(path.join(workspace, "a.txt"), "one\n");
  execSync("git add a.txt", { cwd: workspace });
  execSync("git commit -q -m initial", { cwd: workspace });
  fs.writeFileSync(path.join(workspace, "a.txt"), "two\n");
  fs.writeFileSync(path.join(workspace, "b.txt"), "new\n");
  const manifest = {
    name: "debug-git-ext",
    version: "1.0.0",
    apiVersion: "^1.18.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "dg.session", title: "Session" },
        { command: "dg.status", title: "Status" },
        { command: "dg.log", title: "Log" },
        { command: "dg.logBad", title: "Log bad" },
      ],
    },
    capabilities: ["commands", "workbench.debug", "workbench.git"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("dg.session", async () =>
         touwa.debug.getSession());
       touwa.commands.registerCommand("dg.status", async () =>
         touwa.git.getStatus());
       touwa.commands.registerCommand("dg.log", async () =>
         touwa.git.getLog(1));
       touwa.commands.registerCommand("dg.logBad", async () =>
         touwa.git.getLog(999));
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "debug-git-ext",
    "1.25.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: workspace,
    ownerId: 85,
    onNotification: () => {},
    services: {
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, workspace);
      },
      getDebugSession: async ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, workspace);
        return {
          active: true,
          backend: "builtin",
          status: "paused",
          reason: "breakpoint",
          relativePath: "src/main.js",
          frames: [
            { name: "main", relativePath: "src/main.js", line: 3, column: 1 },
            { name: "outside", relativePath: "/etc/passwd", line: 1, column: 1 },
            { name: "bad", relativePath: "src/main.js", line: -1, column: 1 },
          ],
        };
      },
    },
  });
  try {
    const session = await invokeExtensionCommand(
      "user",
      "debug-git-ext",
      "dg.session",
    );
    assert.equal(session.active, true);
    assert.equal(session.backend, "builtin");
    assert.equal(session.status, "paused");
    assert.equal(session.reason, "breakpoint");
    assert.equal(session.relativePath, "src/main.js");
    assert.equal(session.ownedByExtension, false);
    assert.equal(session.frames.length, 2);
    assert.equal(session.frames[0].name, "main");
    assert.equal(session.frames[1].relativePath, "");
    assert.equal(session.framesTruncated, true);

    const status = await invokeExtensionCommand(
      "user",
      "debug-git-ext",
      "dg.status",
    );
    assert.equal(status.isRepository, true);
    assert.equal(status.branch, "main");
    assert.equal(
      status.entries.some(
        (entry) =>
          entry.relativePath === "a.txt" && entry.worktreeStatus === "M",
      ),
      true,
    );
    assert.equal(
      status.entries.some(
        (entry) => entry.relativePath === "b.txt" && entry.kind === "untracked",
      ),
      true,
    );

    const log = await invokeExtensionCommand("user", "debug-git-ext", "dg.log");
    assert.equal(log.commits.length, 1);
    assert.equal(log.commits[0].subject, "initial");
    assert.equal(log.commits[0].authorName, "Test");
    assert.equal("authorEmail" in log.commits[0], false);
    assert.match(log.commits[0].hash, /^[0-9a-f]{40}$/);

    await assert.rejects(
      invokeExtensionCommand("user", "debug-git-ext", "dg.logBad"),
      /1から50まで/,
    );
  } finally {
    stopExtension("user", "debug-git-ext");
  }
});

test("workbench debug and git are capability gated and fail closed", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodebuggit-ext",
    version: "1.0.0",
    apiVersion: "^1.18.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nodg.session", title: "Session" },
        { command: "nodg.status", title: "Status" },
        { command: "nodg.ok", title: "OK" },
      ],
    },
    capabilities: ["commands"],
  };
  const code = `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nodg.session", async () =>
         touwa.debug.getSession());
       touwa.commands.registerCommand("nodg.status", async () =>
         touwa.git.getStatus());
       touwa.commands.registerCommand("nodg.ok", async () => "ok");
     };`;
  const dir = writeExtension(base, manifest, code);
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nodebuggit-ext",
    "1.25.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 86,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nodebuggit-ext", "nodg.session"),
      /workbench\.debug/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "nodebuggit-ext", "nodg.status"),
      /workbench\.git/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "nodebuggit-ext", "nodg.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "nodebuggit-ext");
  }

  // 💡 権限があっても所有ウィンドウへの経路が無ければ使えない。
  const gated = {
    ...manifest,
    name: "gateddebuggit-ext",
    capabilities: ["commands", "workbench.debug", "workbench.git"],
  };
  const gatedDir = writeExtension(base, gated, code);
  const gatedInfo = parseExtensionManifest(
    JSON.stringify(gated),
    "user",
    "gateddebuggit-ext",
    "1.25.0",
  );
  await startExtension({
    info: gatedInfo,
    extensionDir: gatedDir,
    workspaceRoot: base,
    ownerId: 87,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "gateddebuggit-ext", "nodg.session"),
      /利用できません/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "gateddebuggit-ext", "nodg.status"),
      /利用できません/,
    );
  } finally {
    stopExtension("user", "gateddebuggit-ext");
  }
});

// 🧩 検索と問題の参照（拡張API 1.19.0）。検索は置換できず、問題は
// 💡 参照のみで、絶対パスや不正な位置は返さない。
test("workbench search and problems are read only and sanitized", async () => {
  const base = tempDir();
  const workspace = path.join(base, "workspace");
  fs.mkdirSync(path.join(workspace, "src"), { recursive: true });
  fs.writeFileSync(
    path.join(workspace, "src", "a.ts"),
    "const needle = 1;\nconst needles = 2;\n// needle here\n",
  );
  fs.writeFileSync(path.join(workspace, "src", "b.md"), "needle doc\n");
  fs.writeFileSync(path.join(workspace, "skip.log"), "needle log\n");
  const manifest = {
    name: "search-problems-ext",
    version: "1.0.0",
    apiVersion: "^1.19.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "sp.search", title: "Search" },
        { command: "sp.whole", title: "Whole" },
        { command: "sp.find", title: "Find" },
        { command: "sp.problems", title: "Problems" },
        { command: "sp.counts", title: "Counts" },
        { command: "sp.badSeverity", title: "Bad severity" },
      ],
    },
    capabilities: [
      "commands",
      "diagnostics",
      "workbench.search",
      "workbench.problems",
    ],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = async () => {
       const collection =
         await touwa.languages.createDiagnosticCollection("mine");
       await collection.set("src/a.ts", [
         { line: 1, column: 7, severity: "warning", message: "own warning" },
       ]);
       touwa.commands.registerCommand("sp.search", async () =>
         touwa.search.search("needle", { excludePattern: "**/*.log" }));
       touwa.commands.registerCommand("sp.whole", async () =>
         touwa.search.search("needle", {
           wholeWord: true,
           includePattern: "src/**/*.ts",
         }));
       touwa.commands.registerCommand("sp.find", async () =>
         touwa.search.findFiles("src/**/*.ts"));
       touwa.commands.registerCommand("sp.problems", async () =>
         touwa.problems.getAll());
       touwa.commands.registerCommand("sp.counts", async () =>
         touwa.problems.getCounts());
       touwa.commands.registerCommand("sp.badSeverity", async () =>
         touwa.problems.getAll({ severity: "fatal" }));
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "search-problems-ext",
    "1.26.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: workspace,
    ownerId: 88,
    onNotification: () => {},
    services: {
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, workspace);
      },
      getProblems: async ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, workspace);
        return [
          {
            relativePath: "src/a.ts",
            line: 2,
            column: 7,
            severity: "error",
            code: "TS2304",
            message: "cannot find name",
            source: "tsc",
          },
          {
            relativePath: "/etc/passwd",
            line: 1,
            column: 1,
            severity: "error",
            code: "",
            message: "outside",
            source: "tsc",
          },
          {
            relativePath: "src/b.md",
            line: -1,
            column: 1,
            severity: "warning",
            code: "",
            message: "bad position",
            source: "lsp",
          },
        ];
      },
    },
  });
  try {
    const search = await invokeExtensionCommand(
      "user",
      "search-problems-ext",
      "sp.search",
    );
    assert.equal(search.matches.length, 4);
    assert.equal(search.filesMatched, 2);
    assert.equal(
      search.matches.some((match) => match.relativePath === "skip.log"),
      false,
    );
    const whole = await invokeExtensionCommand(
      "user",
      "search-problems-ext",
      "sp.whole",
    );
    assert.equal(whole.matches.length, 2);
    assert.equal(
      whole.matches.some((match) => match.line === 2),
      false,
    );
    const found = await invokeExtensionCommand(
      "user",
      "search-problems-ext",
      "sp.find",
    );
    assert.deepEqual(found.files, ["src/a.ts"]);
    assert.equal(found.truncated, false);

    const problems = await invokeExtensionCommand(
      "user",
      "search-problems-ext",
      "sp.problems",
    );
    assert.equal(problems.total, 2);
    assert.equal(problems.problems[0].severity, "error");
    assert.equal(problems.problems[0].source, "tsc");
    assert.equal(problems.problems[1].severity, "warning");
    assert.equal(problems.problems[1].message, "own warning");
    const counts = await invokeExtensionCommand(
      "user",
      "search-problems-ext",
      "sp.counts",
    );
    assert.equal(counts.total, 2);
    assert.equal(counts.bySeverity.error, 1);
    assert.equal(counts.bySeverity.warning, 1);
    await assert.rejects(
      invokeExtensionCommand("user", "search-problems-ext", "sp.badSeverity"),
      /重要度が不正/,
    );
  } finally {
    stopExtension("user", "search-problems-ext");
  }
});

test("workbench search and problems are capability gated and fail closed", async () => {
  const base = tempDir();
  const manifest = {
    name: "nosearchproblems-ext",
    version: "1.0.0",
    apiVersion: "^1.19.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nosp.search", title: "Search" },
        { command: "nosp.problems", title: "Problems" },
        { command: "nosp.ok", title: "OK" },
      ],
    },
    capabilities: ["commands"],
  };
  const code = `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nosp.search", async () =>
         touwa.search.search("x"));
       touwa.commands.registerCommand("nosp.problems", async () =>
         touwa.problems.getAll());
       touwa.commands.registerCommand("nosp.ok", async () => "ok");
     };`;
  const dir = writeExtension(base, manifest, code);
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "nosearchproblems-ext",
    "1.26.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 89,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "nosearchproblems-ext", "nosp.search"),
      /workbench\.search/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "nosearchproblems-ext", "nosp.problems"),
      /workbench\.problems/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "nosearchproblems-ext", "nosp.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "nosearchproblems-ext");
  }

  // 💡 権限があっても所有ウィンドウへの経路が無ければ使えない。
  const gated = {
    ...manifest,
    name: "gatedsearchproblems-ext",
    capabilities: ["commands", "workbench.search", "workbench.problems"],
  };
  const gatedDir = writeExtension(base, gated, code);
  const gatedInfo = parseExtensionManifest(
    JSON.stringify(gated),
    "user",
    "gatedsearchproblems-ext",
    "1.26.0",
  );
  await startExtension({
    info: gatedInfo,
    extensionDir: gatedDir,
    workspaceRoot: base,
    ownerId: 90,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "gatedsearchproblems-ext", "nosp.search"),
      /利用できません/,
    );
    await assert.rejects(
      invokeExtensionCommand(
        "user",
        "gatedsearchproblems-ext",
        "nosp.problems",
      ),
      /利用できません/,
    );
  } finally {
    stopExtension("user", "gatedsearchproblems-ext");
  }
});

// 🧩 ワークスペースの参照（拡張API 1.20.0）。概要と項目情報だけで、
// 💡 絶対パス・本文・ワークスペース外の有無は返さない。
test("workbench workspace info and entry are read only and sanitized", async () => {
  const base = tempDir();
  const workspace = path.join(base, "workspace");
  fs.mkdirSync(path.join(workspace, "src", "deep"), { recursive: true });
  fs.mkdirSync(path.join(workspace, "docs"), { recursive: true });
  fs.mkdirSync(path.join(workspace, "node_modules"), { recursive: true });
  fs.writeFileSync(path.join(workspace, "src", "a.ts"), "const a = 1;\n");
  fs.writeFileSync(path.join(workspace, "src", "deep", "b.ts"), "x\n");
  fs.writeFileSync(path.join(workspace, "docs", "readme.md"), "doc\n");
  fs.writeFileSync(path.join(workspace, "README"), "readme\n");
  fs.writeFileSync(path.join(workspace, ".hidden"), "hidden\n");
  fs.writeFileSync(
    path.join(workspace, "node_modules", "x.js"),
    "ignored\n",
  );
  fs.writeFileSync(path.join(base, "outside.txt"), "outside\n");
  fs.symlinkSync(
    path.join(base, "outside.txt"),
    path.join(workspace, "link.txt"),
  );
  const manifest = {
    name: "workspace-info-ext",
    version: "1.0.0",
    apiVersion: "^1.20.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "ws.info", title: "Info" },
        { command: "ws.limited", title: "Limited" },
        { command: "ws.entry", title: "Entry" },
        { command: "ws.dir", title: "Dir" },
        { command: "ws.missing", title: "Missing" },
        { command: "ws.link", title: "Link" },
        { command: "ws.outside", title: "Outside" },
        { command: "ws.badLimit", title: "Bad limit" },
      ],
    },
    capabilities: ["commands", "workbench.workspace"],
  };
  const dir = writeExtension(
    base,
    manifest,
    `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("ws.info", async () =>
         touwa.workspace.getInfo());
       touwa.commands.registerCommand("ws.limited", async () =>
         touwa.workspace.getInfo({ maxEntries: 1 }));
       touwa.commands.registerCommand("ws.entry", async () =>
         touwa.workspace.getEntry("src/a.ts"));
       touwa.commands.registerCommand("ws.dir", async () =>
         touwa.workspace.getEntry("src"));
       touwa.commands.registerCommand("ws.missing", async () =>
         touwa.workspace.getEntry("src/missing.ts"));
       touwa.commands.registerCommand("ws.link", async () =>
         touwa.workspace.getEntry("link.txt"));
       touwa.commands.registerCommand("ws.outside", async () =>
         touwa.workspace.getEntry("../outside.txt"));
       touwa.commands.registerCommand("ws.badLimit", async () =>
         touwa.workspace.getInfo({ maxEntries: 0 }));
     };`,
  );
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "workspace-info-ext",
    "1.27.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: workspace,
    ownerId: 91,
    onNotification: () => {},
    services: {
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, workspace);
      },
    },
  });
  try {
    const overview = await invokeExtensionCommand(
      "user",
      "workspace-info-ext",
      "ws.info",
    );
    assert.equal(overview.name, "workspace");
    assert.equal(overview.rootFileCount, 2);
    // 💡 node_modules はルート項目には出るが、ファイル集計からは除く。
    assert.equal(overview.rootDirectoryCount, 3);
    assert.equal(overview.fileCount, 5);
    assert.equal(overview.filesTruncated, false);
    assert.equal(overview.maxDepth, 2);
    assert.deepEqual(overview.extensions[0], {
      extension: "ts",
      count: 2,
    });
    assert.deepEqual(overview.topLevelDirectories[0], {
      name: "src",
      fileCount: 2,
    });
    assert.equal(
      overview.rootEntries.some((item) => item.name === ".hidden"),
      false,
    );
    assert.equal(JSON.stringify(overview).includes(workspace), false);
    const limited = await invokeExtensionCommand(
      "user",
      "workspace-info-ext",
      "ws.limited",
    );
    assert.equal(limited.rootEntries.length, 1);
    assert.equal(limited.rootEntriesTruncated, true);
    const entry = await invokeExtensionCommand(
      "user",
      "workspace-info-ext",
      "ws.entry",
    );
    assert.equal(entry.kind, "file");
    assert.equal(entry.relativePath, "src/a.ts");
    assert.equal(entry.size, 13);
    assert.equal(typeof entry.mtimeMs, "number");
    const directory = await invokeExtensionCommand(
      "user",
      "workspace-info-ext",
      "ws.dir",
    );
    assert.equal(directory.kind, "directory");
    assert.equal(directory.size, null);
    assert.equal(
      await invokeExtensionCommand("user", "workspace-info-ext", "ws.missing"),
      null,
    );
    assert.equal(
      await invokeExtensionCommand("user", "workspace-info-ext", "ws.link"),
      null,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "workspace-info-ext", "ws.outside"),
      /相対パス/,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "workspace-info-ext", "ws.badLimit"),
      /上限は1〜200件/,
    );
  } finally {
    stopExtension("user", "workspace-info-ext");
  }
});

test("workbench workspace is capability gated and fail closed", async () => {
  const base = tempDir();
  const manifest = {
    name: "noworkspace-ext",
    version: "1.0.0",
    apiVersion: "^1.20.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nows.info", title: "Info" },
        { command: "nows.ok", title: "OK" },
      ],
    },
    capabilities: ["commands"],
  };
  const code = `const touwa = require("touwa");
     exports.activate = () => {
       touwa.commands.registerCommand("nows.info", async () =>
         touwa.workspace.getInfo());
       touwa.commands.registerCommand("nows.ok", async () => "ok");
     };`;
  const dir = writeExtension(base, manifest, code);
  const info = parseExtensionManifest(
    JSON.stringify(manifest),
    "user",
    "noworkspace-ext",
    "1.27.0",
  );
  await startExtension({
    info,
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 92,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "noworkspace-ext", "nows.info"),
      /workbench\.workspace/,
    );
    assert.equal(
      await invokeExtensionCommand("user", "noworkspace-ext", "nows.ok"),
      "ok",
    );
  } finally {
    stopExtension("user", "noworkspace-ext");
  }

  // 💡 権限があっても所有ウィンドウへの経路が無ければ使えない。
  const gated = {
    ...manifest,
    name: "gatedworkspace-ext",
    capabilities: ["commands", "workbench.workspace"],
  };
  const gatedDir = writeExtension(base, gated, code);
  const gatedInfo = parseExtensionManifest(
    JSON.stringify(gated),
    "user",
    "gatedworkspace-ext",
    "1.27.0",
  );
  await startExtension({
    info: gatedInfo,
    extensionDir: gatedDir,
    workspaceRoot: base,
    ownerId: 93,
    onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "gatedworkspace-ext", "nows.info"),
      /利用できません/,
    );
  } finally {
    stopExtension("user", "gatedworkspace-ext");
  }
});


// 🧩 拡張と本体の情報（拡張API 1.21.0）。公開情報だけで、
// 💡 他拡張の設定値・秘密情報・フォルダーは返さない。
test("extension and app info are read only and owner scoped", async () => {
  const base = tempDir();
  const manifest = {
    name: "info-ext",
    publisher: "acme",
    displayName: "Info Ext",
    description: "Shows info",
    version: "2.3.4",
    apiVersion: "^1.21.0",
    engines: { touwa: "^1.0.0" },
    main: "main.js",
    activationEvents: ["onStartup"],
    contributes: {
      commands: [
        { command: "info.self", title: "Self" },
        { command: "info.app", title: "App" },
        { command: "info.enabled", title: "Enabled" },
        { command: "info.limited", title: "Limited" },
        { command: "info.get", title: "Get" },
        { command: "info.otherWindow", title: "Other" },
        { command: "info.badLimit", title: "Bad" },
      ],
    },
    capabilities: ["commands", "workbench.extensions", "configuration", "secrets"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("info.self", async () => touwa.extensions.getSelf());
      touwa.commands.registerCommand("info.app", async () => touwa.extensions.getAppInfo());
      touwa.commands.registerCommand("info.enabled", async () => touwa.extensions.getEnabled());
      touwa.commands.registerCommand("info.limited", async () => touwa.extensions.getEnabled({ maxResults: 1 }));
      touwa.commands.registerCommand("info.get", async () => touwa.extensions.get("other-ext", { scope: "user" }));
      touwa.commands.registerCommand("info.otherWindow", async () => touwa.extensions.get("far-ext"));
      touwa.commands.registerCommand("info.badLimit", async () => touwa.extensions.getEnabled({ maxResults: 0 }));
    };`);
  const other = { name: "other-ext", version: "0.1.0", main: "main.js", contributes: { commands: [{ command: "other.run", title: "Run" }] }, capabilities: ["commands"] };
  const otherDir = writeExtension(base, other, `const touwa = require("touwa"); exports.activate = () => { touwa.commands.registerCommand("other.run", async () => "ok"); };`);
  const far = { ...other, name: "far-ext" };
  const farDir = writeExtension(base, far, `exports.activate = () => {};`);
  const start = async (m, d, ownerId, services) => startExtension({
    info: parseExtensionManifest(JSON.stringify(m), "user", m.name, "1.28.0"),
    extensionDir: d, workspaceRoot: null, ownerId, onNotification: () => {}, services,
  });
  await start(other, otherDir, 94);
  await start(far, farDir, 95);
  await start(manifest, dir, 94, { getAppVersion: () => "1.32.0" });
  try {
    const self = await invokeExtensionCommand("user", "acme.info-ext", "info.self");
    assert.equal(self.id, "acme.info-ext");
    assert.equal(self.version, "2.3.4");
    assert.equal(self.isSelf, true);
    assert.equal(self.registeredCommandCount, 7);
    assert.equal("folder" in self, false);
    assert.equal("main" in self, false);
    const app = await invokeExtensionCommand("user", "acme.info-ext", "info.app");
    assert.deepEqual(
      { name: app.name, version: app.version, extensionApiVersion: app.extensionApiVersion },
      { name: "Touwa Editor", version: "1.32.0", extensionApiVersion: "1.106.0" },
    );
    assert.equal(app.capabilities.at(-1).id, "workbench.debugAdapterDetectionLimitInfo");
    const enabled = await invokeExtensionCommand("user", "acme.info-ext", "info.enabled");
    assert.equal(enabled.total, 2);
    assert.deepEqual(enabled.extensions.map((item) => item.id), ["acme.info-ext", "other-ext"]);
    assert.equal(JSON.stringify(enabled).includes(base), false);
    const limited = await invokeExtensionCommand("user", "acme.info-ext", "info.limited");
    assert.equal(limited.extensions.length, 1);
    assert.equal(limited.truncated, true);
    const got = await invokeExtensionCommand("user", "acme.info-ext", "info.get");
    assert.equal(got.id, "other-ext");
    assert.equal(got.isSelf, false);
    assert.equal(await invokeExtensionCommand("user", "acme.info-ext", "info.otherWindow"), null);
    await assert.rejects(invokeExtensionCommand("user", "acme.info-ext", "info.badLimit"), /上限は1〜100件/);
  } finally {
    stopExtension("user", "acme.info-ext");
    stopExtension("user", "other-ext");
    stopExtension("user", "far-ext");
  }
});

test("extension info is capability gated and app info fail closed", async () => {
  const base = tempDir();
  const code = `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noi.self", async () => touwa.extensions.getSelf());
      touwa.commands.registerCommand("noi.app", async () => touwa.extensions.getAppInfo());
      touwa.commands.registerCommand("noi.ok", async () => "ok");
    };`;
  const manifest = { name: "noinfo-ext", version: "1.0.0", apiVersion: "^1.21.0", main: "main.js", contributes: { commands: [{ command: "noi.self", title: "Self" }, { command: "noi.app", title: "App" }, { command: "noi.ok", title: "OK" }] }, capabilities: ["commands"] };
  const dir = writeExtension(base, manifest, code);
  await startExtension({ info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.28.0"), extensionDir: dir, workspaceRoot: null, ownerId: 96, onNotification: () => {} });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noinfo-ext", "noi.self"), /workbench\.extensions/);
    assert.equal(await invokeExtensionCommand("user", "noinfo-ext", "noi.ok"), "ok");
  } finally { stopExtension("user", "noinfo-ext"); }
  const gated = { ...manifest, name: "gatedinfo-ext", capabilities: ["commands", "workbench.extensions"] };
  const gatedDir = writeExtension(base, gated, code);
  await startExtension({ info: parseExtensionManifest(JSON.stringify(gated), "user", gated.name, "1.28.0"), extensionDir: gatedDir, workspaceRoot: null, ownerId: 97, onNotification: () => {} });
  try {
    assert.equal((await invokeExtensionCommand("user", "gatedinfo-ext", "noi.self")).id, "gatedinfo-ext");
    await assert.rejects(invokeExtensionCommand("user", "gatedinfo-ext", "noi.app"), /本体情報を参照できません/);
  } finally { stopExtension("user", "gatedinfo-ext"); }
});


// 🧩 言語とファイル種別の情報（拡張API 1.22.0）。ファイル名だけから判定し、
// 💡 本文・実ファイル・絶対パスは読まない／返さない。
test("language and file type info are read only and name based", async () => {
  const base = tempDir();
  const manifest = {
    name: "language-info-ext",
    version: "1.0.0",
    apiVersion: "^1.22.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "lang.all", title: "All" },
        { command: "lang.limited", title: "Limited" },
        { command: "lang.get", title: "Get" },
        { command: "lang.supported", title: "Supported" },
        { command: "lang.fileTypes", title: "File Types" },
        { command: "lang.fileType", title: "File Type" },
        { command: "lang.detect", title: "Detect" },
        { command: "lang.detectMany", title: "Detect Many" },
        { command: "lang.badLimit", title: "Bad Limit" },
        { command: "lang.badPath", title: "Bad Path" },
        { command: "lang.badMany", title: "Bad Many" },
      ],
    },
    capabilities: ["commands", "workbench.languages"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("lang.all", async () => touwa.languages.getAll());
      touwa.commands.registerCommand("lang.limited", async () => touwa.languages.getAll({ maxResults: 2 }));
      touwa.commands.registerCommand("lang.get", async () => touwa.languages.get("TS"));
      touwa.commands.registerCommand("lang.supported", async () => [
        await touwa.languages.isSupported("python"),
        await touwa.languages.isSupported("cobol"),
        await touwa.languages.get("cobol"),
      ]);
      touwa.commands.registerCommand("lang.fileTypes", async () => touwa.languages.getFileTypes());
      touwa.commands.registerCommand("lang.fileType", async () => touwa.languages.getFileType("SOURCE"));
      touwa.commands.registerCommand("lang.detect", async () => touwa.languages.detect("src/App.TSX"));
      touwa.commands.registerCommand("lang.detectMany", async () => touwa.languages.detectMany([
        "README.md", "notes.txt", "archive.tar.gz", ".gitignore", "dir.with/file", "C:\\\\work\\\\main.py",
      ]));
      touwa.commands.registerCommand("lang.badLimit", async () => touwa.languages.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("lang.badPath", async () => touwa.languages.detect(""));
      touwa.commands.registerCommand("lang.badMany", async () => touwa.languages.detectMany([]));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.29.0"),
    extensionDir: dir, workspaceRoot: null, ownerId: 98, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "language-info-ext", "lang.all");
    assert.equal(all.total, 14);
    assert.equal(all.truncated, false);
    assert.deepEqual(all.languages.map((language) => language.id), [
      "typescript", "javascript", "json", "css", "html", "markdown",
      "python", "rust", "go", "yaml", "xml", "shell", "sql", "plaintext",
    ]);
    const extensions = all.languages.flatMap((language) => language.extensions);
    assert.equal(new Set(extensions).size, extensions.length);
    const limited = await invokeExtensionCommand("user", "language-info-ext", "lang.limited");
    assert.equal(limited.languages.length, 2);
    assert.equal(limited.truncated, true);
    const typescript = await invokeExtensionCommand("user", "language-info-ext", "lang.get");
    assert.equal(typescript.id, "typescript");
    assert.deepEqual(typescript.extensions, [".ts", ".mts", ".cts", ".tsx"]);
    assert.deepEqual(typescript.languageServerLanguageIds, ["typescript", "typescriptreact"]);
    assert.deepEqual(
      await invokeExtensionCommand("user", "language-info-ext", "lang.supported"),
      [true, false, null],
    );
    const fileTypes = await invokeExtensionCommand("user", "language-info-ext", "lang.fileTypes");
    assert.equal(fileTypes.total, 9);
    assert.deepEqual(fileTypes.fileTypes.map((fileType) => fileType.id), [
      "source", "script", "markup", "style", "data", "documentation", "query", "text", "unknown",
    ]);
    const source = await invokeExtensionCommand("user", "language-info-ext", "lang.fileType");
    assert.deepEqual(source.languageIds, ["typescript", "javascript", "python", "rust", "go"]);
    assert.equal(source.extensions.includes(".tsx"), true);
    assert.deepEqual(
      await invokeExtensionCommand("user", "language-info-ext", "lang.detect"),
      {
        fileName: "App.TSX",
        extension: ".tsx",
        languageId: "typescript",
        displayName: "TypeScript",
        fileType: "source",
        matchedBy: "extension",
        known: true,
        syntaxHighlighting: true,
        languageServerLanguageId: "typescriptreact",
        debuggable: false,
      },
    );
    const detected = await invokeExtensionCommand("user", "language-info-ext", "lang.detectMany");
    assert.deepEqual(detected.map((item) => [item.fileName, item.languageId, item.fileType, item.known]), [
      ["README.md", "markdown", "documentation", true],
      ["notes.txt", "plaintext", "text", true],
      ["archive.tar.gz", "plaintext", "unknown", false],
      [".gitignore", "plaintext", "unknown", false],
      ["file", "plaintext", "unknown", false],
      ["main.py", "python", "source", true],
    ]);
    assert.equal(JSON.stringify(detected).includes("C:"), false);
    await assert.rejects(invokeExtensionCommand("user", "language-info-ext", "lang.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "language-info-ext", "lang.badPath"), /1024文字以内/);
    await assert.rejects(invokeExtensionCommand("user", "language-info-ext", "lang.badMany"), /1〜100件/);
  } finally {
    stopExtension("user", "language-info-ext");
  }
});

test("language info is capability gated separately from providers", async () => {
  const base = tempDir();
  const code = `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nolang.all", async () => touwa.languages.getAll());
      touwa.commands.registerCommand("nolang.detect", async () => touwa.languages.detect("main.ts"));
      touwa.commands.registerCommand("nolang.ok", async () => "ok");
    };`;
  const manifest = {
    name: "nolang-ext", version: "1.0.0", apiVersion: "^1.22.0", main: "main.js",
    contributes: { commands: [
      { command: "nolang.all", title: "All" },
      { command: "nolang.detect", title: "Detect" },
      { command: "nolang.ok", title: "OK" },
    ] },
    capabilities: ["commands", "languages"],
  };
  const dir = writeExtension(base, manifest, code);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.29.0"),
    extensionDir: dir, workspaceRoot: null, ownerId: 99, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nolang-ext", "nolang.all"), /workbench\.languages/);
    await assert.rejects(invokeExtensionCommand("user", "nolang-ext", "nolang.detect"), /workbench\.languages/);
    assert.equal(await invokeExtensionCommand("user", "nolang-ext", "nolang.ok"), "ok");
  } finally {
    stopExtension("user", "nolang-ext");
  }
});

// 🧩 デバッグとタスクの情報（拡張API 1.23.0）。形式と一覧だけを返し、
// 💡 コマンド文字列・引数の値・作業フォルダー・対象ファイルは返さない。
test("task and debug configuration info are read only and sanitized", async () => {
  const base = tempDir();
  fs.mkdirSync(path.join(base, ".touwa"), { recursive: true });
  fs.mkdirSync(path.join(base, "src"), { recursive: true });
  fs.writeFileSync(path.join(base, "src", "main.js"), "console.log(1);\n");
  fs.writeFileSync(path.join(base, "src", "main.py"), "print(1)\n");
  fs.writeFileSync(
    path.join(base, ".touwa", "tasks.json"),
    JSON.stringify({
      tasks: [
        {
          label: "build",
          command: "secret-cmd",
          args: ["--token=abc", "x"],
          cwd: "src",
        },
        { label: "check", command: "node", args: [] },
      ],
    }),
  );
  fs.writeFileSync(
    path.join(base, ".touwa", "debug.json"),
    JSON.stringify({
      adapters: [
        {
          id: "my-adapter",
          command: "secret-adapter",
          args: ["--token=abc"],
          extensions: [".py"],
          launch: { token: "abc", justMyCode: true },
        },
      ],
    }),
  );
  const manifest = {
    name: "runinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.23.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "run.taskTypes", title: "Task Types" },
        { command: "run.tasks", title: "Tasks" },
        { command: "run.task", title: "Task" },
        { command: "run.taskAmbiguous", title: "Task Ambiguous" },
        { command: "run.taskCounts", title: "Task Counts" },
        { command: "run.debugTypes", title: "Debug Types" },
        { command: "run.adapters", title: "Adapters" },
        { command: "run.adapter", title: "Adapter" },
        { command: "run.configurations", title: "Configurations" },
        { command: "run.debugCounts", title: "Debug Counts" },
        { command: "run.badLimit", title: "Bad Limit" },
        { command: "run.badSource", title: "Bad Source" },
        { command: "run.badAdapterId", title: "Bad Adapter Id" },
      ],
    },
    capabilities: [
      "commands",
      "tasks",
      "debug.configurations",
      "workbench.taskDefinitions",
      "workbench.debugConfigurations",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.tasks.registerTaskProvider("node", {
        provideTasks: () => [
          { label: "build", detail: "from extension", program: "src/main.js", args: ["--token=abc"] },
        ],
      });
      await touwa.debug.registerDebugConfigurationProvider("adapter", {
        provideDebugConfigurations: () => [
          { name: "Debug py", detail: "via adapter", program: "src/main.py", adapter: "my-adapter" },
        ],
      });
      touwa.commands.registerCommand("run.taskTypes", async () => touwa.tasks.getDefinitionTypes());
      touwa.commands.registerCommand("run.tasks", async () => touwa.tasks.getDefinitions());
      touwa.commands.registerCommand("run.task", async () => touwa.tasks.getDefinition("build", { source: "workspace" }));
      touwa.commands.registerCommand("run.taskAmbiguous", async () => touwa.tasks.getDefinition("build"));
      touwa.commands.registerCommand("run.taskCounts", async () => touwa.tasks.getDefinitionCounts());
      touwa.commands.registerCommand("run.debugTypes", async () => touwa.debug.getConfigurationTypes());
      touwa.commands.registerCommand("run.adapters", async () => touwa.debug.getAdapters());
      touwa.commands.registerCommand("run.adapter", async () => touwa.debug.getAdapter("my-adapter"));
      touwa.commands.registerCommand("run.configurations", async () => touwa.debug.getConfigurations());
      touwa.commands.registerCommand("run.debugCounts", async () => touwa.debug.getConfigurationCounts());
      touwa.commands.registerCommand("run.badLimit", async () => touwa.tasks.getDefinitions({ maxResults: 101 }));
      touwa.commands.registerCommand("run.badSource", async () => touwa.debug.getAdapters({ source: "extension" }));
      touwa.commands.registerCommand("run.badAdapterId", async () => touwa.debug.getAdapter(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.30.0"),
    extensionDir: dir,
    workspaceRoot: base,
    ownerId: 100,
    onNotification: () => {},
    services: {
      createTerminal: async () => ({ id: "x", shell: "sh", mode: "pipe" }),
      writeTerminal: () => true,
      disposeTerminal: () => true,
      startDebugging: async () => ({ backend: "dap" }),
      stopDebugging: async () => true,
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        if (workspaceRoot !== base) throw new Error("ワークスペースが切り替わっています。");
      },
    },
  });
  try {
    // 💡 拡張提供分は取得済みの分だけが一覧へ入る。取得は応答
    // 💡 タイムアウトで空になることがあるため、件数が揃うまで
    // 💡 有界リトライし、失敗時は拡張ログを添えて落とす。
    let primedTasks = [];
    let primedConfigurations = [];
    const primeDeadline = Date.now() + 30_000;
    while (Date.now() < primeDeadline) {
      primedTasks = await listExtensionTasks(100);
      primedConfigurations = await listExtensionDebugConfigurations(100);
      if (primedTasks.length >= 1 && primedConfigurations.length >= 1) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(
      primedTasks.length >= 1 && primedConfigurations.length >= 1,
      `事前取得が揃いませんでした: tasks=${primedTasks.length} configurations=${primedConfigurations.length} logs=${JSON.stringify(stateOf("user:runinfo-ext", true).logs)}`,
    );
    const taskTypes = await invokeExtensionCommand("user", "runinfo-ext", "run.taskTypes");
    assert.deepEqual(taskTypes.types.map((type) => type.id), ["workspace", "npm", "node", "python"]);
    assert.equal(taskTypes.definitionFile, ".touwa/tasks.json");
    assert.deepEqual(taskTypes.fileFields.map((field) => field.name), ["label", "command", "args", "cwd"]);
    const tasks = await invokeExtensionCommand("user", "runinfo-ext", "run.tasks");
    assert.equal(tasks.total, 3);
    assert.equal(tasks.error, null);
    assert.deepEqual(tasks.definitions.map((item) => [item.source, item.type, item.label]), [
      ["workspace", "workspace", "build"],
      ["workspace", "workspace", "check"],
      ["extension", "node", "build"],
    ]);
    const serializedTasks = JSON.stringify(tasks);
    assert.equal(serializedTasks.includes("secret-cmd"), false);
    assert.equal(serializedTasks.includes("--token=abc"), false);
    assert.equal(serializedTasks.includes("src/main.js"), false);
    const task = await invokeExtensionCommand("user", "runinfo-ext", "run.task");
    assert.deepEqual(task, {
      source: "workspace",
      type: "workspace",
      label: "build",
      detail: "",
      extensionId: null,
      scope: null,
      argCount: 2,
      hasCustomCwd: true,
      running: false,
    });
    assert.equal(
      await invokeExtensionCommand("user", "runinfo-ext", "run.taskAmbiguous"),
      null,
    );
    assert.deepEqual(
      await invokeExtensionCommand("user", "runinfo-ext", "run.taskCounts"),
      {
        total: 3,
        bySource: { workspace: 2, extension: 1 },
        byType: { workspace: 2, npm: 0, node: 1, python: 0 },
        running: 0,
        error: null,
      },
    );
    const debugTypes = await invokeExtensionCommand("user", "runinfo-ext", "run.debugTypes");
    assert.deepEqual(debugTypes.types.map((type) => type.id), ["node", "python", "go", "adapter"]);
    assert.equal(debugTypes.definitionFile, ".touwa/debug.json");
    assert.deepEqual(debugTypes.fileFields.map((field) => field.name), ["id", "command", "args", "extensions", "launch"]);
    const adapters = await invokeExtensionCommand("user", "runinfo-ext", "run.adapters");
    assert.equal(adapters.total, 5);
    assert.equal(adapters.error, null);
    assert.deepEqual(adapters.adapters.map((item) => [item.source, item.id]), [
      ["builtin", "python-debugpy"],
      ["builtin", "go-dlv"],
      ["builtin", "native-lldb"],
      ["builtin", "ruby-rdbg"],
      ["workspace", "my-adapter"],
    ]);
    const serializedAdapters = JSON.stringify(adapters);
    assert.equal(serializedAdapters.includes("secret-adapter"), false);
    assert.equal(serializedAdapters.includes("--token=abc"), false);
    assert.equal(serializedAdapters.includes("detectedCommand"), false);
    const adapter = await invokeExtensionCommand("user", "runinfo-ext", "run.adapter");
    assert.deepEqual(adapter, {
      source: "workspace",
      id: "my-adapter",
      label: "my-adapter",
      extensions: [".py"],
      mode: "workspace",
      available: true,
      hint: "",
      argCount: 1,
      hasLaunch: true,
      launchKeyCount: 2,
    });
    const configurations = await invokeExtensionCommand("user", "runinfo-ext", "run.configurations");
    assert.deepEqual(configurations, {
      configurations: [
        {
          source: "extension",
          extensionId: "runinfo-ext",
          scope: "user",
          type: "adapter",
          name: "Debug py",
          detail: "via adapter",
          hasAdapter: true,
        },
      ],
      truncated: false,
      total: 1,
    });
    const debugCounts = await invokeExtensionCommand("user", "runinfo-ext", "run.debugCounts");
    assert.equal(debugCounts.total, 1);
    assert.deepEqual(debugCounts.byType, { node: 0, python: 0, go: 0, adapter: 1 });
    assert.equal(debugCounts.adapters.total, 5);
    assert.equal(debugCounts.adapters.builtin, 4);
    assert.equal(debugCounts.adapters.workspace, 1);
    assert.equal(debugCounts.error, null);
    await assert.rejects(invokeExtensionCommand("user", "runinfo-ext", "run.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "runinfo-ext", "run.badSource"), /由来が不正/);
    await assert.rejects(invokeExtensionCommand("user", "runinfo-ext", "run.badAdapterId"), /アダプター id が不正/);
  } finally {
    stopExtension("user", "runinfo-ext");
  }
});

test("task and debug info are capability gated separately from providers", async () => {
  const base = tempDir();
  const code = `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("norun.tasks", async () => touwa.tasks.getDefinitions());
      touwa.commands.registerCommand("norun.adapters", async () => touwa.debug.getAdapters());
      touwa.commands.registerCommand("norun.ok", async () => "ok");
    };`;
  const manifest = {
    name: "norun-ext", version: "1.0.0", apiVersion: "^1.23.0", main: "main.js",
    contributes: { commands: [
      { command: "norun.tasks", title: "Tasks" },
      { command: "norun.adapters", title: "Adapters" },
      { command: "norun.ok", title: "OK" },
    ] },
    capabilities: ["commands", "tasks", "debug.configurations", "workbench.tasks", "workbench.debug"],
  };
  const dir = writeExtension(base, manifest, code);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.30.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 101, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "norun-ext", "norun.tasks"), /workbench\.taskDefinitions/);
    await assert.rejects(invokeExtensionCommand("user", "norun-ext", "norun.adapters"), /workbench\.debugConfigurations/);
    assert.equal(await invokeExtensionCommand("user", "norun-ext", "norun.ok"), "ok");
  } finally {
    stopExtension("user", "norun-ext");
  }
});

// 🧩 キー割り当てとスニペットの情報（拡張API 1.24.0）。組み込みと
// 💡 登録済みの公開情報だけを返し、args の値とスニペット本文は返さない。
test("keybinding and snippet info are read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "keyinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.24.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "keyinfo.run", title: "Run" },
        { command: "keyinfo.bindings", title: "Bindings" },
        { command: "keyinfo.binding", title: "Binding" },
        { command: "keyinfo.ambiguous", title: "Ambiguous" },
        { command: "keyinfo.format", title: "Format" },
        { command: "keyinfo.counts", title: "Counts" },
        { command: "keyinfo.snippets", title: "Snippets" },
        { command: "keyinfo.snippetsJa", title: "Snippets Ja" },
        { command: "keyinfo.snippetFormat", title: "Snippet Format" },
        { command: "keyinfo.snippetCounts", title: "Snippet Counts" },
        { command: "keyinfo.badLimit", title: "Bad Limit" },
        { command: "keyinfo.badSource", title: "Bad Source" },
        { command: "keyinfo.badKey", title: "Bad Key" },
        { command: "keyinfo.badLanguage", title: "Bad Language" },
      ],
    },
    capabilities: [
      "commands",
      "keybindings",
      "snippets",
      "workbench.keybindings",
      "workbench.snippets",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("keyinfo.run", async () => "ran");
      await touwa.commands.registerKeybindings([
        { key: "ctrl+alt+k", command: "keyinfo.run", args: ["secret-arg"], when: "always" },
      ]);
      await touwa.languages.registerSnippets(["typescript", "javascript"], [
        { label: "Log", prefix: "log", body: "console.log($1); // secret-body", description: "ログ出力" },
        { prefix: "todo", body: "// TODO $0" },
      ]);
      touwa.commands.registerCommand("keyinfo.bindings", async () => touwa.keybindings.getAll());
      touwa.commands.registerCommand("keyinfo.binding", async () => touwa.keybindings.get("Control+P"));
      touwa.commands.registerCommand("keyinfo.ambiguous", async () => touwa.keybindings.get("ctrl+alt+k"));
      touwa.commands.registerCommand("keyinfo.format", async () => touwa.keybindings.getFormat());
      touwa.commands.registerCommand("keyinfo.counts", async () => touwa.keybindings.getCounts());
      touwa.commands.registerCommand("keyinfo.snippets", async () => touwa.snippets.getAll());
      touwa.commands.registerCommand("keyinfo.snippetsJa", async () => touwa.snippets.getAll({ language: "typescript" }));
      touwa.commands.registerCommand("keyinfo.snippetFormat", async () => touwa.snippets.getFormat());
      touwa.commands.registerCommand("keyinfo.snippetCounts", async () => touwa.snippets.getCounts());
      touwa.commands.registerCommand("keyinfo.badLimit", async () => touwa.keybindings.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("keyinfo.badSource", async () => touwa.keybindings.getAll({ source: "workspace" }));
      touwa.commands.registerCommand("keyinfo.badKey", async () => touwa.keybindings.get("k"));
      touwa.commands.registerCommand("keyinfo.badLanguage", async () => touwa.snippets.getAll({ language: "" }));
    };`);
  const otherManifest = {
    name: "keyinfo-other",
    version: "1.0.0",
    apiVersion: "^1.24.0",
    main: "main.js",
    contributes: { commands: [{ command: "other.run", title: "Run" }] },
    capabilities: ["commands", "keybindings", "snippets"],
  };
  const otherDir = writeExtension(base, otherManifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("other.run", async () => "ran");
      await touwa.commands.registerKeybindings([
        { key: "ctrl+alt+k", command: "other.run" },
        { key: "ctrl+alt+o", command: "other.run" },
      ]);
      await touwa.languages.registerSnippets(["python"], [
        { prefix: "pylog", body: "print($1)" },
      ]);
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.31.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 102, onNotification: () => {},
  });
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(otherManifest), "user", otherManifest.name, "1.31.0"),
    extensionDir: otherDir, workspaceRoot: base, ownerId: 102, onNotification: () => {},
  });
  try {
    const bindings = await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.bindings");
    assert.equal(bindings.total, 20);
    assert.equal(bindings.bindings[0].key, "f1");
    const extensionBindings = bindings.bindings.filter((item) => item.source === "extension");
    assert.deepEqual(extensionBindings.map((item) => [item.extensionId, item.key, item.argCount]), [
      ["keyinfo-ext", "ctrl+alt+k", 1],
      ["keyinfo-other", "ctrl+alt+k", 0],
      ["keyinfo-other", "ctrl+alt+o", 0],
    ]);
    assert.equal(JSON.stringify(bindings).includes("secret-arg"), false);
    assert.deepEqual(
      await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.binding"),
      {
        source: "builtin",
        key: "ctrl+p",
        displayKey: "Ctrl+P",
        command: "quick-open",
        title: "Go to File...",
        when: "always",
        extensionId: null,
        scope: null,
        argCount: 0,
        reserved: true,
      },
    );
    assert.equal(
      await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.ambiguous"),
      null,
    );
    const format = await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.format");
    assert.deepEqual(format.modifiers.map((item) => item.id), ["ctrl", "alt", "shift", "meta"]);
    assert.deepEqual(format.whenValues.map((item) => item.id), ["editorFocus", "always"]);
    assert.deepEqual(format.fields.map((field) => field.name), ["key", "command", "args", "when"]);
    assert.equal(format.builtin.length, 17);
    assert.deepEqual(
      await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.counts"),
      {
        total: 20,
        bySource: { builtin: 17, extension: 3 },
        byWhen: { always: 18, editorFocus: 2 },
        registrations: 2,
      },
    );
    const snippets = await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.snippets");
    assert.equal(snippets.total, 3);
    assert.equal(JSON.stringify(snippets).includes("secret-body"), false);
    assert.equal(JSON.stringify(snippets).includes("console.log"), false);
    const log = snippets.snippets.find((item) => item.prefix === "log");
    assert.deepEqual(log.languages, ["typescript", "javascript"]);
    assert.equal(log.hasTabstops, true);
    assert.equal(log.bodyLength > 0, true);
    const tsSnippets = await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.snippetsJa");
    assert.equal(tsSnippets.total, 2);
    const snippetFormat = await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.snippetFormat");
    assert.deepEqual(snippetFormat.fields.map((field) => field.name), ["label", "prefix", "body", "description", "detail"]);
    assert.equal(snippetFormat.maxSnippetsPerExtension, 200);
    assert.deepEqual(
      await invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.snippetCounts"),
      {
        total: 3,
        registrations: 2,
        byLanguage: [
          { language: "javascript", count: 2 },
          { language: "typescript", count: 2 },
          { language: "python", count: 1 },
        ],
      },
    );
    await assert.rejects(invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.badSource"), /由来が不正/);
    await assert.rejects(invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.badKey"), /ctrl \/ meta \/ alt/);
    await assert.rejects(invokeExtensionCommand("user", "keyinfo-ext", "keyinfo.badLanguage"), /対象言語が不正/);
  } finally {
    stopExtension("user", "keyinfo-ext");
    stopExtension("user", "keyinfo-other");
  }
});

test("keybinding and snippet info are capability gated separately from registration", async () => {
  const base = tempDir();
  const manifest = {
    name: "nokeyinfo-ext", version: "1.0.0", apiVersion: "^1.24.0", main: "main.js",
    contributes: { commands: [
      { command: "nokeyinfo.bindings", title: "Bindings" },
      { command: "nokeyinfo.snippets", title: "Snippets" },
      { command: "nokeyinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "keybindings", "snippets"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nokeyinfo.bindings", async () => touwa.keybindings.getAll());
      touwa.commands.registerCommand("nokeyinfo.snippets", async () => touwa.snippets.getAll());
      touwa.commands.registerCommand("nokeyinfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.31.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 103, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nokeyinfo-ext", "nokeyinfo.bindings"), /workbench\.keybindings/);
    await assert.rejects(invokeExtensionCommand("user", "nokeyinfo-ext", "nokeyinfo.snippets"), /workbench\.snippets/);
    assert.equal(await invokeExtensionCommand("user", "nokeyinfo-ext", "nokeyinfo.ok"), "ok");
  } finally {
    stopExtension("user", "nokeyinfo-ext");
  }
});

// 🎨 テーマとアイコンの情報（拡張API 1.25.0）。組み込みと登録済みの
// 💡 公開情報だけを返し、選択中テーマは参照のみで変更できない。
test("color and icon theme info are read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "themeinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.25.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "themeinfo.colors", title: "Colors" },
        { command: "themeinfo.color", title: "Color" },
        { command: "themeinfo.builtin", title: "Builtin" },
        { command: "themeinfo.ambiguous", title: "Ambiguous" },
        { command: "themeinfo.colorFormat", title: "Color Format" },
        { command: "themeinfo.colorCounts", title: "Color Counts" },
        { command: "themeinfo.currentColor", title: "Current Color" },
        { command: "themeinfo.icons", title: "Icons" },
        { command: "themeinfo.icon", title: "Icon" },
        { command: "themeinfo.iconFormat", title: "Icon Format" },
        { command: "themeinfo.iconCounts", title: "Icon Counts" },
        { command: "themeinfo.currentIcon", title: "Current Icon" },
        { command: "themeinfo.badLimit", title: "Bad Limit" },
        { command: "themeinfo.badSource", title: "Bad Source" },
        { command: "themeinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "themes",
      "icons",
      "workbench.colorThemes",
      "workbench.iconThemes",
    ],
  };
  const colors = {
    background: "#101820",
    text: "#e8f0f8",
    accent: "#4cc",
    editorBackground: "#0d141c",
    editorForeground: "#e8f0f8",
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.window.registerColorThemes([
        {
          id: "midnight",
          label: "Midnight",
          colorScheme: "dark",
          colors: ${JSON.stringify(colors)},
          tokenColors: [{ token: "keyword", foreground: "#c792ea" }],
        },
      ]);
      await touwa.window.registerFileIconThemes([
        {
          id: "flat",
          label: "Flat",
          icons: [
            { id: "typescript", glyph: "TS", color: "#3178c6", extensions: ["ts"], languages: ["typescript"] },
            { id: "folder", glyph: "DIR", folder: true, defaultFolder: true },
            { id: "file", glyph: "F", defaultFile: true },
          ],
        },
      ]);
      touwa.commands.registerCommand("themeinfo.colors", async () => touwa.themes.getColorThemes());
      touwa.commands.registerCommand("themeinfo.color", async () => touwa.themes.getColorTheme("midnight"));
      touwa.commands.registerCommand("themeinfo.builtin", async () => touwa.themes.getColorTheme("touwa-dark"));
      touwa.commands.registerCommand("themeinfo.ambiguous", async () => touwa.themes.getColorTheme("midnight", { source: "extension" }));
      touwa.commands.registerCommand("themeinfo.colorFormat", async () => touwa.themes.getColorThemeFormat());
      touwa.commands.registerCommand("themeinfo.colorCounts", async () => touwa.themes.getColorThemeCounts());
      touwa.commands.registerCommand("themeinfo.currentColor", async () => touwa.themes.getCurrentColorTheme());
      touwa.commands.registerCommand("themeinfo.icons", async () => touwa.icons.getIconThemes());
      touwa.commands.registerCommand("themeinfo.icon", async () => touwa.icons.getIconTheme("extension:user:themeinfo-ext:flat"));
      touwa.commands.registerCommand("themeinfo.iconFormat", async () => touwa.icons.getIconThemeFormat());
      touwa.commands.registerCommand("themeinfo.iconCounts", async () => touwa.icons.getIconThemeCounts());
      touwa.commands.registerCommand("themeinfo.currentIcon", async () => touwa.icons.getCurrentIconTheme());
      touwa.commands.registerCommand("themeinfo.badLimit", async () => touwa.themes.getColorThemes({ maxResults: 101 }));
      touwa.commands.registerCommand("themeinfo.badSource", async () => touwa.icons.getIconThemes({ source: "workspace" }));
      touwa.commands.registerCommand("themeinfo.badId", async () => touwa.themes.getColorTheme(""));
    };`);
  const otherManifest = {
    name: "themeinfo-other",
    version: "1.0.0",
    apiVersion: "^1.25.0",
    main: "main.js",
    contributes: { commands: [{ command: "other.run", title: "Run" }] },
    capabilities: ["commands", "themes"],
  };
  const otherDir = writeExtension(base, otherManifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("other.run", async () => "ran");
      await touwa.window.registerColorThemes([
        { id: "midnight", label: "Other Midnight", colorScheme: "light", colors: ${JSON.stringify(colors)} },
      ]);
    };`);
  const farManifest = { ...otherManifest, name: "themeinfo-far" };
  const farDir = writeExtension(base, farManifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.window.registerColorThemes([
        { id: "faraway", label: "Faraway", colors: ${JSON.stringify(colors)} },
      ]);
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.32.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 104, onNotification: () => {},
    services: {
      getAppSettings: async () => ({
        "workbench.colorTheme": "extension:user:themeinfo-ext:midnight",
        "workbench.iconTheme": "touwa-default",
      }),
    },
  });
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(otherManifest), "user", otherManifest.name, "1.32.0"),
    extensionDir: otherDir, workspaceRoot: base, ownerId: 104, onNotification: () => {},
  });
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(farManifest), "user", farManifest.name, "1.32.0"),
    extensionDir: farDir, workspaceRoot: base, ownerId: 105, onNotification: () => {},
  });
  try {
    const colorThemes = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.colors");
    assert.equal(colorThemes.total, 5);
    assert.deepEqual(
      colorThemes.themes.map((item) => [item.source, item.localId]),
      [
        ["builtin", "touwa-dark"],
        ["builtin", "touwa-light"],
        ["builtin", "touwa-high-contrast"],
        ["extension", "midnight"],
        ["extension", "midnight"],
      ],
    );
    assert.equal(JSON.stringify(colorThemes).includes("faraway"), false);
    assert.equal(colorThemes.themes[0].isDefault, true);
    const detail = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.builtin");
    assert.equal(detail.id, "touwa-dark");
    assert.equal(detail.editorColors["editor.background"], "#1f1f1f");
    assert.equal(
      await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.color"),
      null,
    );
    assert.equal(
      await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.ambiguous"),
      null,
    );
    const colorFormat = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.colorFormat");
    assert.deepEqual(colorFormat.fields.map((field) => field.name), [
      "id", "label", "colorScheme", "monacoBase", "colors", "editorColors", "tokenColors",
    ]);
    assert.deepEqual(colorFormat.requiredColorKeys, [
      "background", "text", "accent", "editorBackground", "editorForeground",
    ]);
    assert.equal(colorFormat.colorKeys.includes("background"), true);
    assert.deepEqual(
      await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.colorCounts"),
      {
        total: 5,
        bySource: { builtin: 3, extension: 2 },
        byColorScheme: { dark: 3, light: 2 },
        registrations: 2,
      },
    );
    const currentColor = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.currentColor");
    assert.equal(currentColor.id, "extension:user:themeinfo-ext:midnight");
    assert.equal(currentColor.available, true);
    assert.equal(currentColor.theme.label, "Midnight");
    const iconThemes = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.icons");
    assert.equal(iconThemes.total, 2);
    assert.equal(iconThemes.themes[0].id, "touwa-default");
    assert.equal(iconThemes.themes[0].isDefault, true);
    assert.equal(iconThemes.themes[1].iconCount, 3);
    assert.equal(iconThemes.themes[1].extensionAssociationCount, 1);
    assert.equal(iconThemes.themes[1].hasDefaultFile, true);
    const iconDetail = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.icon");
    assert.equal(iconDetail.localId, "flat");
    assert.equal(iconDetail.icons.length, 3);
    assert.equal(iconDetail.iconsTruncated, false);
    const iconFormat = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.iconFormat");
    assert.deepEqual(iconFormat.fields.map((field) => field.name), ["id", "label", "icons"]);
    assert.equal(iconFormat.maxIconsPerTheme, 200);
    assert.deepEqual(
      await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.iconCounts"),
      { total: 2, bySource: { builtin: 1, extension: 1 }, registrations: 1 },
    );
    const currentIcon = await invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.currentIcon");
    assert.equal(currentIcon.id, "touwa-default");
    assert.equal(currentIcon.available, true);
    await assert.rejects(invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.badSource"), /由来が不正/);
    await assert.rejects(invokeExtensionCommand("user", "themeinfo-ext", "themeinfo.badId"), /id が不正/);
  } finally {
    stopExtension("user", "themeinfo-ext");
    stopExtension("user", "themeinfo-other");
    stopExtension("user", "themeinfo-far");
  }
});

test("theme and icon info are capability gated separately from registration", async () => {
  const base = tempDir();
  const manifest = {
    name: "nothemeinfo-ext", version: "1.0.0", apiVersion: "^1.25.0", main: "main.js",
    contributes: { commands: [
      { command: "nothemeinfo.colors", title: "Colors" },
      { command: "nothemeinfo.icons", title: "Icons" },
      { command: "nothemeinfo.current", title: "Current" },
      { command: "nothemeinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "themes", "icons"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nothemeinfo.colors", async () => touwa.themes.getColorThemes());
      touwa.commands.registerCommand("nothemeinfo.icons", async () => touwa.icons.getIconThemes());
      touwa.commands.registerCommand("nothemeinfo.current", async () => touwa.themes.getCurrentColorTheme());
      touwa.commands.registerCommand("nothemeinfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.32.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 106, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nothemeinfo-ext", "nothemeinfo.colors"), /workbench\.colorThemes/);
    await assert.rejects(invokeExtensionCommand("user", "nothemeinfo-ext", "nothemeinfo.icons"), /workbench\.iconThemes/);
    await assert.rejects(invokeExtensionCommand("user", "nothemeinfo-ext", "nothemeinfo.current"), /workbench\.colorThemes/);
    assert.equal(await invokeExtensionCommand("user", "nothemeinfo-ext", "nothemeinfo.ok"), "ok");
  } finally {
    stopExtension("user", "nothemeinfo-ext");
  }

  // 💡 権限があっても設定経路が無ければ選択中テーマは参照できない。
  const gated = {
    ...manifest,
    name: "gatedthemeinfo-ext",
    capabilities: ["commands", "workbench.colorThemes", "workbench.iconThemes"],
  };
  const gatedDir = writeExtension(base, gated, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nothemeinfo.current", async () => touwa.themes.getCurrentColorTheme());
      touwa.commands.registerCommand("nothemeinfo.colors", async () => touwa.themes.getColorThemes());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(gated), "user", gated.name, "1.32.0"),
    extensionDir: gatedDir, workspaceRoot: base, ownerId: 107, onNotification: () => {},
  });
  try {
    await assert.rejects(
      invokeExtensionCommand("user", "gatedthemeinfo-ext", "nothemeinfo.current"),
      /参照できません/,
    );
    const colorThemes = await invokeExtensionCommand("user", "gatedthemeinfo-ext", "nothemeinfo.colors");
    assert.equal(colorThemes.total, 3);
  } finally {
    stopExtension("user", "gatedthemeinfo-ext");
  }
});

// ⚙️ 設定項目の定義情報（拡張API 1.26.0）。型・既定値・説明だけを
// 💡 返し、現在値の変更はできない。
test("setting definition info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "settinginfo-ext",
    version: "1.0.0",
    apiVersion: "^1.26.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "settinginfo.all", title: "All" },
        { command: "settinginfo.editor", title: "Editor" },
        { command: "settinginfo.userScope", title: "User Scope" },
        { command: "settinginfo.one", title: "One" },
        { command: "settinginfo.unknown", title: "Unknown" },
        { command: "settinginfo.format", title: "Format" },
        { command: "settinginfo.counts", title: "Counts" },
        { command: "settinginfo.badLimit", title: "Bad Limit" },
        { command: "settinginfo.badCategory", title: "Bad Category" },
        { command: "settinginfo.badScope", title: "Bad Scope" },
        { command: "settinginfo.badType", title: "Bad Type" },
        { command: "settinginfo.badKey", title: "Bad Key" },
      ],
    },
    capabilities: ["commands", "workbench.settingDefinitions"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("settinginfo.all", async () => touwa.settings.getDefinitions());
      touwa.commands.registerCommand("settinginfo.editor", async () => touwa.settings.getDefinitions({ category: "editor", maxResults: 2 }));
      touwa.commands.registerCommand("settinginfo.userScope", async () => touwa.settings.getDefinitions({ scope: "user" }));
      touwa.commands.registerCommand("settinginfo.one", async () => touwa.settings.getDefinition("editor.wordWrap"));
      touwa.commands.registerCommand("settinginfo.unknown", async () => touwa.settings.getDefinition("editor.unknown"));
      touwa.commands.registerCommand("settinginfo.format", async () => touwa.settings.getDefinitionFormat());
      touwa.commands.registerCommand("settinginfo.counts", async () => touwa.settings.getDefinitionCounts());
      touwa.commands.registerCommand("settinginfo.badLimit", async () => touwa.settings.getDefinitions({ maxResults: 101 }));
      touwa.commands.registerCommand("settinginfo.badCategory", async () => touwa.settings.getDefinitions({ category: "terminal" }));
      touwa.commands.registerCommand("settinginfo.badScope", async () => touwa.settings.getDefinitions({ scope: "workspace" }));
      touwa.commands.registerCommand("settinginfo.badType", async () => touwa.settings.getDefinitions({ type: "array" }));
      touwa.commands.registerCommand("settinginfo.badKey", async () => touwa.settings.getDefinition(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.33.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 108, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.all");
    assert.equal(all.total, 7);
    assert.equal(all.truncated, false);
    assert.deepEqual(all.definitions.map((item) => item.key), [
      "editor.fontSize",
      "editor.fontFamily",
      "editor.tabSize",
      "editor.wordWrap",
      "editor.minimap.enabled",
      "workbench.colorTheme",
      "workbench.iconTheme",
    ]);
    const fontSize = all.definitions[0];
    assert.equal(fontSize.title, "フォントサイズ");
    assert.equal(fontSize.category, "editor");
    assert.equal(fontSize.type, "number");
    assert.equal(fontSize.default, 14);
    assert.equal(fontSize.min, 8);
    assert.equal(fontSize.max, 72);
    assert.equal(fontSize.workspaceAllowed, true);
    const colorTheme = all.definitions[5];
    assert.equal(colorTheme.scope, "user");
    assert.equal(colorTheme.workspaceAllowed, false);
    assert.equal(colorTheme.maxLength, 256);
    assert.equal(typeof colorTheme.pattern, "string");
    const editor = await invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.editor");
    assert.equal(editor.total, 5);
    assert.equal(editor.definitions.length, 2);
    assert.equal(editor.truncated, true);
    const userScope = await invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.userScope");
    assert.deepEqual(userScope.definitions.map((item) => item.key), [
      "workbench.colorTheme",
      "workbench.iconTheme",
    ]);
    const wordWrap = await invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.one");
    assert.equal(wordWrap.type, "enum");
    assert.deepEqual(wordWrap.values, ["off", "on"]);
    assert.equal(wordWrap.default, "off");
    assert.equal(
      await invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "key", "title", "description", "category", "type", "default",
      "min", "max", "maxLength", "values", "pattern", "scope",
      "workspaceAllowed",
    ]);
    assert.deepEqual(format.types.map((item) => item.id), [
      "number", "string", "boolean", "enum",
    ]);
    assert.deepEqual(format.scopes.map((item) => item.id), ["both", "user"]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "editor", "workbench",
    ]);
    assert.equal(format.maxDefinitionsReturned, 100);
    assert.deepEqual(
      await invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.counts"),
      {
        total: 7,
        byType: { number: 2, string: 3, boolean: 1, enum: 1 },
        byScope: { both: 5, user: 2 },
        byCategory: { editor: 5, workbench: 2 },
      },
    );
    await assert.rejects(invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.badScope"), /範囲が不正/);
    await assert.rejects(invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.badType"), /型が不正/);
    await assert.rejects(invokeExtensionCommand("user", "settinginfo-ext", "settinginfo.badKey"), /キーが不正/);
  } finally {
    stopExtension("user", "settinginfo-ext");
  }
});

test("setting definition info is capability gated separately from settings", async () => {
  const base = tempDir();
  const manifest = {
    name: "nosettinginfo-ext", version: "1.0.0", apiVersion: "^1.26.0", main: "main.js",
    contributes: { commands: [
      { command: "nosettinginfo.all", title: "All" },
      { command: "nosettinginfo.one", title: "One" },
      { command: "nosettinginfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.settings"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nosettinginfo.all", async () => touwa.settings.getDefinitions());
      touwa.commands.registerCommand("nosettinginfo.one", async () => touwa.settings.getDefinition("editor.fontSize"));
      touwa.commands.registerCommand("nosettinginfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.33.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 109, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nosettinginfo-ext", "nosettinginfo.all"), /workbench\.settingDefinitions/);
    await assert.rejects(invokeExtensionCommand("user", "nosettinginfo-ext", "nosettinginfo.one"), /workbench\.settingDefinitions/);
    assert.equal(await invokeExtensionCommand("user", "nosettinginfo-ext", "nosettinginfo.ok"), "ok");
  } finally {
    stopExtension("user", "nosettinginfo-ext");
  }
});

// 🖥️ 通知と出力の情報（拡張API 1.27.0）。表示系の上限と形式と
// 💡 現在の使用件数だけを返し、表示・変更はできない。
test("display info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "displayinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.27.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "displayinfo.all", title: "All" },
        { command: "displayinfo.panel", title: "Panel" },
        { command: "displayinfo.notification", title: "Notification" },
        { command: "displayinfo.output", title: "Output" },
        { command: "displayinfo.unknown", title: "Unknown" },
        { command: "displayinfo.format", title: "Format" },
        { command: "displayinfo.counts", title: "Counts" },
        { command: "displayinfo.badLimit", title: "Bad Limit" },
        { command: "displayinfo.badCategory", title: "Bad Category" },
        { command: "displayinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.displayInfo", "output"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.window.createOutputChannel("ログ");
      touwa.commands.registerCommand("displayinfo.all", async () => touwa.display.getSurfaces());
      touwa.commands.registerCommand("displayinfo.panel", async () => touwa.display.getSurfaces({ category: "panel", maxResults: 2 }));
      touwa.commands.registerCommand("displayinfo.notification", async () => touwa.display.getSurface("notification"));
      touwa.commands.registerCommand("displayinfo.output", async () => touwa.display.getSurface("output"));
      touwa.commands.registerCommand("displayinfo.unknown", async () => touwa.display.getSurface("terminal"));
      touwa.commands.registerCommand("displayinfo.format", async () => touwa.display.getFormat());
      touwa.commands.registerCommand("displayinfo.counts", async () => touwa.display.getCounts());
      touwa.commands.registerCommand("displayinfo.badLimit", async () => touwa.display.getSurfaces({ maxResults: 101 }));
      touwa.commands.registerCommand("displayinfo.badCategory", async () => touwa.display.getSurfaces({ category: "editor" }));
      touwa.commands.registerCommand("displayinfo.badId", async () => touwa.display.getSurface(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.34.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 110, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.all");
    assert.equal(all.total, 8);
    assert.equal(all.truncated, false);
    assert.deepEqual(all.surfaces.map((item) => item.id), [
      "notification", "output", "statusBar", "quickPick",
      "inputBox", "progress", "treeView", "webview",
    ]);
    const notification = all.surfaces[0];
    assert.equal(notification.capability, "notifications");
    assert.equal(notification.category, "message");
    assert.equal(notification.currentCount, 0);
    assert.deepEqual(
      notification.limits.map((item) => [item.name, item.value]),
      [
        ["messageChars", 1000], ["actions", 4], ["actionTitleChars", 64],
        ["pendingPerExtension", 4], ["timeoutMs", 120000],
      ],
    );
    const panel = await invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.panel");
    assert.equal(panel.total, 3);
    assert.equal(panel.surfaces.length, 2);
    assert.equal(panel.truncated, true);
    const output = await invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.output");
    assert.equal(output.capability, "output");
    assert.equal(output.currentCount, 1);
    assert.deepEqual(
      output.limits.map((item) => [item.name, item.value]),
      [
        ["channelsPerExtension", 4], ["nameChars", 64],
        ["appendChars", 10000], ["retainedChars", 50000],
      ],
    );
    assert.equal(
      (await invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.notification")).title,
      "通知",
    );
    assert.equal(
      await invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "capability",
      "methods", "limits", "fields", "currentCount",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "message", "panel", "bar", "modal", "indicator",
    ]);
    assert.equal(format.maxSurfacesReturned, 100);
    assert.equal(format.maxSurfaceIdChars, 64);
    assert.deepEqual(
      await invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.counts"),
      {
        total: 8,
        byCategory: { message: 1, panel: 3, bar: 1, modal: 2, indicator: 1 },
        totalLimits: 44,
      },
    );
    await assert.rejects(invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "displayinfo-ext", "displayinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "displayinfo-ext");
  }
});

test("display info is capability gated separately from notifications", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodisplayinfo-ext", version: "1.0.0", apiVersion: "^1.27.0", main: "main.js",
    contributes: { commands: [
      { command: "nodisplayinfo.all", title: "All" },
      { command: "nodisplayinfo.one", title: "One" },
      { command: "nodisplayinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "notifications", "output"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nodisplayinfo.all", async () => touwa.display.getSurfaces());
      touwa.commands.registerCommand("nodisplayinfo.one", async () => touwa.display.getSurface("output"));
      touwa.commands.registerCommand("nodisplayinfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.34.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 111, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nodisplayinfo-ext", "nodisplayinfo.all"), /workbench\.displayInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nodisplayinfo-ext", "nodisplayinfo.one"), /workbench\.displayInfo/);
    assert.equal(await invokeExtensionCommand("user", "nodisplayinfo-ext", "nodisplayinfo.ok"), "ok");
  } finally {
    stopExtension("user", "nodisplayinfo-ext");
  }
});

// 📝 エディターとタブの情報（拡張API 1.28.0）。操作の上限と形式と
// 💡 現在の応答待ち件数だけを返し、操作はできない。
test("editor tab info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "editorinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.28.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "editorinfo.all", title: "All" },
        { command: "editorinfo.tabs", title: "Tabs" },
        { command: "editorinfo.edit", title: "Edit" },
        { command: "editorinfo.open", title: "Open" },
        { command: "editorinfo.unknown", title: "Unknown" },
        { command: "editorinfo.format", title: "Format" },
        { command: "editorinfo.counts", title: "Counts" },
        { command: "editorinfo.badLimit", title: "Bad Limit" },
        { command: "editorinfo.badCategory", title: "Bad Category" },
        { command: "editorinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.editorInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("editorinfo.all", async () => touwa.editorInfo.getOperations());
      touwa.commands.registerCommand("editorinfo.tabs", async () => touwa.editorInfo.getOperations({ category: "tabs", maxResults: 2 }));
      touwa.commands.registerCommand("editorinfo.edit", async () => touwa.editorInfo.getOperation("editActiveEditor"));
      touwa.commands.registerCommand("editorinfo.open", async () => touwa.editorInfo.getOperation("openWorkspaceFile"));
      touwa.commands.registerCommand("editorinfo.unknown", async () => touwa.editorInfo.getOperation("closeTab"));
      touwa.commands.registerCommand("editorinfo.format", async () => touwa.editorInfo.getFormat());
      touwa.commands.registerCommand("editorinfo.counts", async () => touwa.editorInfo.getCounts());
      touwa.commands.registerCommand("editorinfo.badLimit", async () => touwa.editorInfo.getOperations({ maxResults: 101 }));
      touwa.commands.registerCommand("editorinfo.badCategory", async () => touwa.editorInfo.getOperations({ category: "panel" }));
      touwa.commands.registerCommand("editorinfo.badId", async () => touwa.editorInfo.getOperation(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.35.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 112, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.all");
    assert.equal(all.total, 7);
    assert.equal(all.truncated, false);
    assert.deepEqual(all.operations.map((item) => item.id), [
      "getActiveEditor", "editActiveEditor", "setEditorSelection",
      "revealEditorLine", "getOpenTabs", "activateTab", "openWorkspaceFile",
    ]);
    const getActive = all.operations[0];
    assert.equal(getActive.capability, "editor");
    assert.equal(getActive.category, "editor");
    assert.equal(getActive.currentCount, 0);
    assert.deepEqual(
      getActive.limits.map((item) => [item.name, item.value]),
      [
        ["selectionTextChars", 100000], ["maxPosition", 1000000],
        ["languageIdChars", 64], ["pendingRequestsPerExtension", 4],
        ["requestsPerWindow", 100], ["requestWindowMs", 10000],
        ["requestTimeoutMs", 5000],
      ],
    );
    const tabs = await invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.tabs");
    assert.equal(tabs.total, 3);
    assert.equal(tabs.operations.length, 2);
    assert.equal(tabs.truncated, true);
    assert.equal(tabs.operations[0].capability, "tabs");
    assert.deepEqual(
      tabs.operations[0].limits.map((item) => [item.name, item.value]),
      [
        ["tabsReturned", 200], ["pathChars", 1024],
        ["languageIdChars", 64], ["maxGroupIndex", 7],
        ["maxPosition", 1000000], ["pendingRequestsPerExtension", 4],
        ["requestsPerWindow", 100], ["requestWindowMs", 10000],
        ["requestTimeoutMs", 5000],
      ],
    );
    const edit = await invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.edit");
    assert.equal(edit.title, "現在のエディタの編集");
    assert.deepEqual(edit.methods, ["window.editActiveTextEditor"]);
    assert.deepEqual(edit.fields.map((field) => field.name), ["text", "range"]);
    const open = await invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.open");
    assert.equal(open.capability, "tabs");
    assert.deepEqual(open.fields.map((field) => field.name), [
      "relativePath", "line", "column",
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "capability",
      "methods", "limits", "fields", "currentCount",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "editor", "tabs",
    ]);
    assert.equal(format.maxOperationsReturned, 100);
    assert.equal(format.maxOperationIdChars, 64);
    assert.deepEqual(
      await invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.counts"),
      {
        total: 7,
        byCategory: { editor: 4, tabs: 3 },
        totalLimits: 43,
      },
    );
    await assert.rejects(invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "editorinfo-ext", "editorinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "editorinfo-ext");
  }
});

test("editor tab info is capability gated separately from editor and tabs", async () => {
  const base = tempDir();
  const manifest = {
    name: "noeditorinfo-ext", version: "1.0.0", apiVersion: "^1.28.0", main: "main.js",
    contributes: { commands: [
      { command: "noeditorinfo.all", title: "All" },
      { command: "noeditorinfo.one", title: "One" },
      { command: "noeditorinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "editor", "tabs"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noeditorinfo.all", async () => touwa.editorInfo.getOperations());
      touwa.commands.registerCommand("noeditorinfo.one", async () => touwa.editorInfo.getOperation("getOpenTabs"));
      touwa.commands.registerCommand("noeditorinfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.35.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 113, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noeditorinfo-ext", "noeditorinfo.all"), /workbench\.editorInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noeditorinfo-ext", "noeditorinfo.one"), /workbench\.editorInfo/);
    assert.equal(await invokeExtensionCommand("user", "noeditorinfo-ext", "noeditorinfo.ok"), "ok");
  } finally {
    stopExtension("user", "noeditorinfo-ext");
  }
});

// 📝 ワークベンチ操作の情報（拡張API 1.29.0）。操作の上限と形式と
// 💡 現在の関連件数だけを返し、操作はできない。
test("workbench operation info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "workbenchinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.29.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "workbenchinfo.all", title: "All" },
        { command: "workbenchinfo.tasks", title: "Tasks" },
        { command: "workbenchinfo.run", title: "Run" },
        { command: "workbenchinfo.search", title: "Search" },
        { command: "workbenchinfo.unknown", title: "Unknown" },
        { command: "workbenchinfo.format", title: "Format" },
        { command: "workbenchinfo.counts", title: "Counts" },
        { command: "workbenchinfo.badLimit", title: "Bad Limit" },
        { command: "workbenchinfo.badCategory", title: "Bad Category" },
        { command: "workbenchinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.operationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("workbenchinfo.all", async () => touwa.workbenchInfo.getOperations());
      touwa.commands.registerCommand("workbenchinfo.tasks", async () => touwa.workbenchInfo.getOperations({ category: "tasks", maxResults: 2 }));
      touwa.commands.registerCommand("workbenchinfo.run", async () => touwa.workbenchInfo.getOperation("runTask"));
      touwa.commands.registerCommand("workbenchinfo.search", async () => touwa.workbenchInfo.getOperation("search"));
      touwa.commands.registerCommand("workbenchinfo.unknown", async () => touwa.workbenchInfo.getOperation("closeTab"));
      touwa.commands.registerCommand("workbenchinfo.format", async () => touwa.workbenchInfo.getFormat());
      touwa.commands.registerCommand("workbenchinfo.counts", async () => touwa.workbenchInfo.getCounts());
      touwa.commands.registerCommand("workbenchinfo.badLimit", async () => touwa.workbenchInfo.getOperations({ maxResults: 101 }));
      touwa.commands.registerCommand("workbenchinfo.badCategory", async () => touwa.workbenchInfo.getOperations({ category: "panel" }));
      touwa.commands.registerCommand("workbenchinfo.badId", async () => touwa.workbenchInfo.getOperation(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.36.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 114, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.all");
    assert.equal(all.total, 17);
    assert.equal(all.truncated, false);
    assert.deepEqual(all.operations.map((item) => item.id), [
      "getCommands", "executeCommand", "getSettings", "getSetting",
      "getTerminals", "getTasks", "runTask", "stopTask", "getDebugSession",
      "getGitStatus", "getGitLog", "search", "findFiles", "getProblems",
      "getProblemCounts", "getWorkspaceInfo", "getWorkspaceEntry",
    ]);
    const getCommands = all.operations[0];
    assert.equal(getCommands.capability, "workbench.commands");
    assert.equal(getCommands.category, "commands");
    assert.equal(getCommands.currentCount, 0);
    assert.deepEqual(
      getCommands.limits.map((item) => [item.name, item.value]),
      [["commandIdChars", 64]],
    );
    const tasks = await invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.tasks");
    assert.equal(tasks.total, 3);
    assert.equal(tasks.operations.length, 2);
    assert.equal(tasks.truncated, true);
    assert.equal(tasks.operations[0].capability, "workbench.tasks");
    const run = await invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.run");
    assert.equal(run.title, "ワークスペースタスクの実行");
    assert.deepEqual(run.methods, ["tasks.runTask"]);
    assert.deepEqual(run.fields.map((field) => field.name), [
      "label", "started", "running",
    ]);
    assert.deepEqual(
      run.limits.map((item) => [item.name, item.value]),
      [
        ["taskLabelChars", 100], ["runningTasksPerExtension", 4],
        ["operationsPerWindow", 100], ["operationWindowMs", 10000],
      ],
    );
    const search = await invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.search");
    assert.equal(search.capability, "workbench.search");
    assert.deepEqual(search.fields.map((field) => field.name), [
      "query", "caseSensitive", "regex", "wholeWord", "includePattern",
      "excludePattern", "maxResults", "matches", "truncated",
      "filesSearched", "filesMatched",
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "capability",
      "methods", "limits", "fields", "currentCount",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "commands", "settings", "terminals", "tasks", "debug", "git",
      "search", "problems", "workspace",
    ]);
    assert.equal(format.maxOperationsReturned, 100);
    assert.equal(format.maxOperationIdChars, 64);
    assert.deepEqual(
      await invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.counts"),
      {
        total: 17,
        byCategory: {
          commands: 2, settings: 2, terminals: 1, tasks: 3, debug: 1,
          git: 2, search: 2, problems: 2, workspace: 2,
        },
        totalLimits: 81,
      },
    );
    await assert.rejects(invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "workbenchinfo-ext", "workbenchinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "workbenchinfo-ext");
  }
});

test("workbench operation info is capability gated separately from workbench operations", async () => {
  const base = tempDir();
  const manifest = {
    name: "noworkbenchinfo-ext", version: "1.0.0", apiVersion: "^1.29.0", main: "main.js",
    contributes: { commands: [
      { command: "noworkbenchinfo.all", title: "All" },
      { command: "noworkbenchinfo.one", title: "One" },
      { command: "noworkbenchinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.commands", "workbench.tasks"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noworkbenchinfo.all", async () => touwa.workbenchInfo.getOperations());
      touwa.commands.registerCommand("noworkbenchinfo.one", async () => touwa.workbenchInfo.getOperation("runTask"));
      touwa.commands.registerCommand("noworkbenchinfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.36.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 115, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noworkbenchinfo-ext", "noworkbenchinfo.all"), /workbench\.operationInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noworkbenchinfo-ext", "noworkbenchinfo.one"), /workbench\.operationInfo/);
    assert.equal(await invokeExtensionCommand("user", "noworkbenchinfo-ext", "noworkbenchinfo.ok"), "ok");
  } finally {
    stopExtension("user", "noworkbenchinfo-ext");
  }
});

// 📝 権限の情報（拡張API 1.30.0）。権限カタログ自体の内容と
// 💡 この拡張の宣言有無だけを返し、付与・剥奪はできない。
test("permission info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "permissioninfo-ext",
    version: "1.0.0",
    apiVersion: "^1.30.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "permissioninfo.all", title: "All" },
        { command: "permissioninfo.workbench", title: "Workbench" },
        { command: "permissioninfo.since", title: "Since" },
        { command: "permissioninfo.declared", title: "Declared" },
        { command: "permissioninfo.one", title: "One" },
        { command: "permissioninfo.unknown", title: "Unknown" },
        { command: "permissioninfo.format", title: "Format" },
        { command: "permissioninfo.counts", title: "Counts" },
        { command: "permissioninfo.badLimit", title: "Bad Limit" },
        { command: "permissioninfo.badCategory", title: "Bad Category" },
        { command: "permissioninfo.badSince", title: "Bad Since" },
        { command: "permissioninfo.badDeclared", title: "Bad Declared" },
        { command: "permissioninfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.permissionInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("permissioninfo.all", async () => touwa.permissionInfo.getAll());
      touwa.commands.registerCommand("permissioninfo.workbench", async () => touwa.permissionInfo.getAll({ category: "workbench", maxResults: 2 }));
      touwa.commands.registerCommand("permissioninfo.since", async () => touwa.permissionInfo.getAll({ since: "1.0.0" }));
      touwa.commands.registerCommand("permissioninfo.declared", async () => touwa.permissionInfo.getAll({ declared: true }));
      touwa.commands.registerCommand("permissioninfo.one", async () => touwa.permissionInfo.get("workbench.permissionInfo"));
      touwa.commands.registerCommand("permissioninfo.unknown", async () => touwa.permissionInfo.get("workbench.unknown"));
      touwa.commands.registerCommand("permissioninfo.format", async () => touwa.permissionInfo.getFormat());
      touwa.commands.registerCommand("permissioninfo.counts", async () => touwa.permissionInfo.getCounts());
      touwa.commands.registerCommand("permissioninfo.badLimit", async () => touwa.permissionInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("permissioninfo.badCategory", async () => touwa.permissionInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("permissioninfo.badSince", async () => touwa.permissionInfo.getAll({ since: "1.30" }));
      touwa.commands.registerCommand("permissioninfo.badDeclared", async () => touwa.permissionInfo.getAll({ declared: "yes" }));
      touwa.commands.registerCommand("permissioninfo.badId", async () => touwa.permissionInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.37.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 116, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.all");
    assert.equal(all.total, 126);
    assert.equal(all.truncated, true);
    assert.equal(all.permissions.length, 100);
    assert.equal(all.permissions[0].id, "commands");
    assert.equal(all.permissions[0].category, "contribution");
    assert.equal(all.permissions[0].namespace, "commands");
    assert.equal(all.permissions[0].declared, true);
    assert.equal(all.permissions.at(-1).id, "workbench.statusBarLimitInfo");
    assert.equal(all.permissions.at(-1).since, "1.80.0");
    assert.equal(all.permissions.at(-1).declared, false);
    const workbench = await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.workbench");
    assert.equal(workbench.total, 98);
    assert.equal(workbench.permissions.length, 2);
    assert.equal(workbench.truncated, true);
    const since = await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.since");
    assert.equal(since.total, 6);
    const declared = await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.declared");
    assert.deepEqual(declared.permissions.map((item) => item.id), [
      "commands", "workbench.permissionInfo",
    ]);
    const one = await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.one");
    assert.equal(one.category, "workbench");
    assert.equal(one.namespace, "workbench");
    assert.equal(one.declared, true);
    assert.equal(
      await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "since", "description", "category", "namespace", "declared",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "contribution", "workspace", "window", "execution", "storage",
      "editor", "workbench",
    ]);
    assert.equal(format.maxPermissionsReturned, 100);
    assert.equal(format.maxPermissionIdChars, 64);
    const counts = await invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.counts");
    assert.equal(counts.total, 126);
    assert.deepEqual(counts.byCategory, {
      contribution: 8, workspace: 5, window: 8, execution: 2,
      storage: 2, editor: 3, workbench: 98,
    });
    assert.equal(counts.bySince["1.0.0"], 6);
    assert.equal(counts.bySince["1.30.0"], 1);
    assert.equal(counts.bySince["1.31.0"], 1);
    assert.equal(counts.bySince["1.32.0"], 1);
    assert.equal(counts.bySince["1.33.0"], 1);
    assert.equal(counts.bySince["1.34.0"], 1);
    assert.equal(counts.bySince["1.35.0"], 1);
    assert.equal(counts.bySince["1.36.0"], 1);
    assert.equal(counts.bySince["1.37.0"], 1);
    assert.equal(counts.bySince["1.38.0"], 1);
    assert.equal(counts.bySince["1.39.0"], 1);
    assert.equal(counts.bySince["1.40.0"], 1);
    assert.equal(counts.bySince["1.41.0"], 1);
    assert.equal(counts.bySince["1.42.0"], 1);
    assert.equal(counts.bySince["1.43.0"], 1);
    assert.equal(counts.bySince["1.44.0"], 1);
    assert.equal(counts.bySince["1.45.0"], 1);
    assert.equal(counts.bySince["1.46.0"], 1);
    assert.equal(counts.bySince["1.47.0"], 1);
    assert.equal(counts.bySince["1.48.0"], 1);
    assert.equal(counts.bySince["1.49.0"], 1);
    assert.equal(counts.bySince["1.50.0"], 1);
    assert.equal(counts.bySince["1.51.0"], 1);
    assert.equal(counts.bySince["1.52.0"], 1);
    assert.equal(counts.bySince["1.53.0"], 1);
    assert.equal(counts.bySince["1.54.0"], 1);
    assert.equal(counts.bySince["1.55.0"], 1);
    assert.equal(counts.bySince["1.56.0"], 1);
    assert.equal(counts.bySince["1.57.0"], 1);
    assert.equal(counts.bySince["1.58.0"], 1);
    assert.equal(counts.bySince["1.59.0"], 1);
    assert.equal(counts.bySince["1.60.0"], 1);
    assert.equal(counts.bySince["1.61.0"], 1);
    assert.equal(counts.bySince["1.62.0"], 1);
    assert.equal(counts.bySince["1.63.0"], 1);
    assert.equal(counts.bySince["1.64.0"], 1);
    assert.equal(counts.bySince["1.65.0"], 1);
    assert.equal(counts.bySince["1.66.0"], 1);
    assert.equal(counts.bySince["1.67.0"], 1);
    assert.equal(counts.bySince["1.68.0"], 1);
    assert.equal(counts.bySince["1.69.0"], 1);
    assert.equal(counts.bySince["1.70.0"], 1);
    assert.equal(counts.bySince["1.71.0"], 1);
    assert.equal(counts.bySince["1.72.0"], 1);
    assert.equal(counts.bySince["1.73.0"], 1);
    assert.equal(counts.bySince["1.74.0"], 1);
    assert.equal(counts.bySince["1.75.0"], 1);
    assert.equal(counts.bySince["1.76.0"], 1);
    assert.equal(counts.bySince["1.77.0"], 1);
    assert.equal(counts.bySince["1.78.0"], 1);
    assert.equal(counts.bySince["1.79.0"], 1);
    assert.equal(counts.bySince["1.80.0"], 1);
    assert.equal(counts.bySince["1.81.0"], 1);
    assert.equal(counts.bySince["1.82.0"], 1);
    assert.equal(counts.bySince["1.83.0"], 1);
    assert.equal(counts.bySince["1.84.0"], 1);
    assert.equal(counts.bySince["1.85.0"], 1);
    assert.equal(counts.bySince["1.86.0"], 1);
    assert.equal(counts.bySince["1.87.0"], 1);
    assert.equal(counts.bySince["1.88.0"], 1);
    assert.equal(counts.bySince["1.89.0"], 1);
    assert.equal(counts.bySince["1.90.0"], 1);
    assert.equal(counts.bySince["1.91.0"], 1);
    assert.equal(counts.bySince["1.92.0"], 1);
    assert.equal(counts.bySince["1.93.0"], 1);
    assert.equal(counts.bySince["1.94.0"], 1);
    assert.equal(counts.bySince["1.95.0"], 1);
    assert.equal(counts.bySince["1.96.0"], 1);
    assert.equal(counts.bySince["1.97.0"], 1);
    assert.equal(counts.bySince["1.98.0"], 1);
    assert.equal(counts.bySince["1.99.0"], 1);
    assert.equal(counts.bySince["1.100.0"], 1);
    assert.equal(counts.bySince["1.101.0"], 1);
    assert.equal(counts.bySince["1.102.0"], 1);
    assert.equal(counts.bySince["1.103.0"], 1);
    assert.equal(counts.bySince["1.104.0"], 1);
    assert.equal(counts.bySince["1.105.0"], 1);
    assert.equal(counts.bySince["1.106.0"], 1);
    assert.equal(counts.declaredCount, 2);
    await assert.rejects(invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.badSince"), /導入版が不正/);
    await assert.rejects(invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.badDeclared"), /宣言有無の指定が不正/);
    await assert.rejects(invokeExtensionCommand("user", "permissioninfo-ext", "permissioninfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "permissioninfo-ext");
  }
});

test("permission info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nopermissioninfo-ext", version: "1.0.0", apiVersion: "^1.30.0", main: "main.js",
    contributes: { commands: [
      { command: "nopermissioninfo.all", title: "All" },
      { command: "nopermissioninfo.one", title: "One" },
      { command: "nopermissioninfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.extensions", "workbench.operationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nopermissioninfo.all", async () => touwa.permissionInfo.getAll());
      touwa.commands.registerCommand("nopermissioninfo.one", async () => touwa.permissionInfo.get("commands"));
      touwa.commands.registerCommand("nopermissioninfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.37.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 117, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nopermissioninfo-ext", "nopermissioninfo.all"), /workbench\.permissionInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nopermissioninfo-ext", "nopermissioninfo.one"), /workbench\.permissionInfo/);
    assert.equal(await invokeExtensionCommand("user", "nopermissioninfo-ext", "nopermissioninfo.ok"), "ok");
  } finally {
    stopExtension("user", "nopermissioninfo-ext");
  }
});


// 📝 拡張の宣言の情報（拡張API 1.31.0）。マニフェスト宣言の上限と
// 💡 形式とこの拡張の宣言状況だけを返し、宣言は変更できない。
test("manifest info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "manifestinfo-ext",
    version: "1.0.0",
    publisher: "acme",
    displayName: "Manifest Info",
    description: "宣言の情報を確かめる拡張",
    apiVersion: "^1.31.0",
    engines: { touwa: ">=1.38.0 <2.0.0" },
    main: "main.js",
    activationEvents: ["onStartup"],
    contributes: {
      commands: [
        { command: "manifestinfo.all", title: "All" },
        { command: "manifestinfo.identity", title: "Identity" },
        { command: "manifestinfo.required", title: "Required" },
        { command: "manifestinfo.declared", title: "Declared" },
        { command: "manifestinfo.one", title: "One" },
        { command: "manifestinfo.unknown", title: "Unknown" },
        { command: "manifestinfo.format", title: "Format" },
        { command: "manifestinfo.counts", title: "Counts" },
        { command: "manifestinfo.badLimit", title: "Bad Limit" },
        { command: "manifestinfo.badCategory", title: "Bad Category" },
        { command: "manifestinfo.badRequired", title: "Bad Required" },
        { command: "manifestinfo.badDeclared", title: "Bad Declared" },
        { command: "manifestinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.manifestInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("manifestinfo.all", async () => touwa.manifestInfo.getAll());
      touwa.commands.registerCommand("manifestinfo.identity", async () => touwa.manifestInfo.getAll({ category: "identity", maxResults: 2 }));
      touwa.commands.registerCommand("manifestinfo.required", async () => touwa.manifestInfo.getAll({ required: true }));
      touwa.commands.registerCommand("manifestinfo.declared", async () => touwa.manifestInfo.getAll({ declared: false }));
      touwa.commands.registerCommand("manifestinfo.one", async () => touwa.manifestInfo.get("contributes.commands"));
      touwa.commands.registerCommand("manifestinfo.unknown", async () => touwa.manifestInfo.get("unknownField"));
      touwa.commands.registerCommand("manifestinfo.format", async () => touwa.manifestInfo.getFormat());
      touwa.commands.registerCommand("manifestinfo.counts", async () => touwa.manifestInfo.getCounts());
      touwa.commands.registerCommand("manifestinfo.badLimit", async () => touwa.manifestInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("manifestinfo.badCategory", async () => touwa.manifestInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("manifestinfo.badRequired", async () => touwa.manifestInfo.getAll({ required: "yes" }));
      touwa.commands.registerCommand("manifestinfo.badDeclared", async () => touwa.manifestInfo.getAll({ declared: "yes" }));
      touwa.commands.registerCommand("manifestinfo.badId", async () => touwa.manifestInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.38.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 118, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.all");
    assert.equal(all.total, 11);
    assert.equal(all.truncated, false);
    assert.equal(all.declarations.length, 11);
    assert.equal(all.declarations[0].id, "name");
    assert.equal(all.declarations[0].required, true);
    assert.equal(all.declarations[0].limits[0].value, 128);
    assert.equal(all.declarations[0].declared, true);
    assert.equal(all.declarations[0].currentCount, 1);
    assert.equal(all.declarations.at(-1).id, "apiVersion");
    assert.equal(all.declarations.at(-1).declared, true);
    assert.equal(JSON.stringify(all).includes(base), false);
    const identity = await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.identity");
    assert.equal(identity.total, 5);
    assert.equal(identity.declarations.length, 2);
    assert.equal(identity.truncated, true);
    const required = await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.required");
    assert.deepEqual(required.declarations.map((item) => item.id), ["name", "version"]);
    const undeclared = await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.declared");
    assert.deepEqual(undeclared.declarations, []);
    const one = await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.one");
    assert.equal(one.category, "contribution");
    assert.equal(one.type, "object[]");
    assert.equal(one.limits[0].value, 64);
    assert.deepEqual(one.fields.map((field) => field.name), ["command", "title"]);
    assert.equal(one.currentCount, 13);
    assert.equal(
      await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "type", "required",
      "pattern", "limits", "fields", "declared", "currentCount",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "identity", "entry", "contribution", "capability", "compatibility",
    ]);
    assert.equal(format.maxDeclarationsReturned, 100);
    assert.equal(format.maxDeclarationIdChars, 64);
    const counts = await invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.counts");
    assert.equal(counts.total, 11);
    assert.deepEqual(counts.byCategory, {
      identity: 5, entry: 2, contribution: 1, capability: 1,
      compatibility: 2,
    });
    assert.equal(counts.requiredCount, 2);
    assert.equal(counts.declaredCount, 11);
    assert.equal(counts.totalLimits, 8);
    await assert.rejects(invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.badRequired"), /必須指定が不正/);
    await assert.rejects(invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.badDeclared"), /宣言有無の指定が不正/);
    await assert.rejects(invokeExtensionCommand("user", "acme.manifestinfo-ext", "manifestinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "acme.manifestinfo-ext");
  }
});

test("manifest info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nomanifestinfo-ext", version: "1.0.0", apiVersion: "^1.31.0", main: "main.js",
    contributes: { commands: [
      { command: "nomanifestinfo.all", title: "All" },
      { command: "nomanifestinfo.one", title: "One" },
      { command: "nomanifestinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.extensions", "workbench.permissionInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nomanifestinfo.all", async () => touwa.manifestInfo.getAll());
      touwa.commands.registerCommand("nomanifestinfo.one", async () => touwa.manifestInfo.get("name"));
      touwa.commands.registerCommand("nomanifestinfo.ok", async () => "ok");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.38.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 119, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nomanifestinfo-ext", "nomanifestinfo.all"), /workbench\.manifestInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nomanifestinfo-ext", "nomanifestinfo.one"), /workbench\.manifestInfo/);
    assert.equal(await invokeExtensionCommand("user", "nomanifestinfo-ext", "nomanifestinfo.ok"), "ok");
  } finally {
    stopExtension("user", "nomanifestinfo-ext");
  }
});


// 📝 互換判定の情報（拡張API 1.32.0）。判定の規則とこの拡張自身の
// 💡 判定結果だけを返し、判定結果や宣言は変更できない。
test("compatibility info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "compatinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.32.0",
    engines: { touwa: ">=1.39.0 <2.0.0" },
    main: "main.js",
    contributes: {
      commands: [
        { command: "compatinfo.all", title: "All" },
        { command: "compatinfo.range", title: "Range" },
        { command: "compatinfo.one", title: "One" },
        { command: "compatinfo.unknown", title: "Unknown" },
        { command: "compatinfo.format", title: "Format" },
        { command: "compatinfo.counts", title: "Counts" },
        { command: "compatinfo.self", title: "Self" },
        { command: "compatinfo.badLimit", title: "Bad Limit" },
        { command: "compatinfo.badCategory", title: "Bad Category" },
        { command: "compatinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.compatibilityInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("compatinfo.all", async () => touwa.compatibilityInfo.getAll());
      touwa.commands.registerCommand("compatinfo.range", async () => touwa.compatibilityInfo.getAll({ category: "range", maxResults: 2 }));
      touwa.commands.registerCommand("compatinfo.one", async () => touwa.compatibilityInfo.get("range.caret"));
      touwa.commands.registerCommand("compatinfo.unknown", async () => touwa.compatibilityInfo.get("range.unknown"));
      touwa.commands.registerCommand("compatinfo.format", async () => touwa.compatibilityInfo.getFormat());
      touwa.commands.registerCommand("compatinfo.counts", async () => touwa.compatibilityInfo.getCounts());
      touwa.commands.registerCommand("compatinfo.self", async () => touwa.compatibilityInfo.getSelf());
      touwa.commands.registerCommand("compatinfo.badLimit", async () => touwa.compatibilityInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("compatinfo.badCategory", async () => touwa.compatibilityInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("compatinfo.badId", async () => touwa.compatibilityInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.39.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 120, onNotification: () => {},
    services: { getAppVersion: () => "1.39.0" },
  });
  try {
    const all = await invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.all");
    assert.equal(all.total, 13);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 13);
    assert.equal(all.rules[0].id, "engines.touwa");
    assert.equal(all.rules[0].limits[0].value, 128);
    assert.equal(all.rules.at(-1).id, "status.incompatible");
    assert.equal(JSON.stringify(all).includes(base), false);
    const range = await invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.range");
    assert.equal(range.total, 8);
    assert.equal(range.rules.length, 2);
    assert.equal(range.truncated, true);
    const one = await invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.one");
    assert.equal(one.category, "range");
    assert.equal(one.pattern, "^x.y.z");
    assert.deepEqual(one.examples, ["^1.0.0"]);
    assert.deepEqual(one.limits.map((item) => item.value), [128, 8, 16]);
    assert.equal(
      await invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "target", "range", "status",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.counts");
    assert.equal(counts.total, 13);
    assert.deepEqual(counts.byCategory, { target: 2, range: 8, status: 3 });
    assert.equal(counts.totalLimits, 27);
    assert.equal(counts.totalExamples, 12);
    const self = await invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.self");
    assert.deepEqual(self, {
      appVersion: "1.39.0",
      extensionApiVersion: "1.106.0",
      engineRequirement: ">=1.39.0 <2.0.0",
      apiVersionRequirement: "^1.32.0",
      compatible: true,
      status: "compatible",
      issues: [],
    });
    await assert.rejects(invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "compatinfo-ext", "compatinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "compatinfo-ext");
  }
});

test("compatibility info is capability gated and self fail closed", async () => {
  const base = tempDir();
  const code = `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nocompatinfo.all", async () => touwa.compatibilityInfo.getAll());
      touwa.commands.registerCommand("nocompatinfo.self", async () => touwa.compatibilityInfo.getSelf());
      touwa.commands.registerCommand("nocompatinfo.ok", async () => "ok");
    };`;
  const manifest = {
    name: "nocompatinfo-ext", version: "1.0.0", apiVersion: "^1.32.0", main: "main.js",
    contributes: { commands: [
      { command: "nocompatinfo.all", title: "All" },
      { command: "nocompatinfo.self", title: "Self" },
      { command: "nocompatinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.extensions", "workbench.manifestInfo"],
  };
  const dir = writeExtension(base, manifest, code);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.39.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 121, onNotification: () => {},
    services: { getAppVersion: () => "1.39.0" },
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nocompatinfo-ext", "nocompatinfo.all"), /workbench\.compatibilityInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nocompatinfo-ext", "nocompatinfo.self"), /workbench\.compatibilityInfo/);
    assert.equal(await invokeExtensionCommand("user", "nocompatinfo-ext", "nocompatinfo.ok"), "ok");
  } finally {
    stopExtension("user", "nocompatinfo-ext");
  }
  const gated = {
    ...manifest, name: "gatedcompatinfo-ext",
    capabilities: ["commands", "workbench.compatibilityInfo"],
  };
  const gatedDir = writeExtension(base, gated, code);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(gated), "user", gated.name, "1.39.0"),
    extensionDir: gatedDir, workspaceRoot: base, ownerId: 122, onNotification: () => {},
  });
  try {
    assert.equal(
      (await invokeExtensionCommand("user", "gatedcompatinfo-ext", "nocompatinfo.all")).total,
      13,
    );
    await assert.rejects(
      invokeExtensionCommand("user", "gatedcompatinfo-ext", "nocompatinfo.self"),
      /互換判定の結果を参照できません/,
    );
  } finally {
    stopExtension("user", "gatedcompatinfo-ext");
  }
});


// 📝 有効化の情報（拡張API 1.33.0）。有効化まわりの規則とこの拡張
// 💡 自身の状態だけを返し、有効化・無効化はできない。
test("activation info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "activationinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.33.0",
    main: "main.js",
    activationEvents: ["onCommand:activationinfo.all"],
    contributes: {
      commands: [
        { command: "activationinfo.all", title: "All" },
        { command: "activationinfo.lifecycle", title: "Lifecycle" },
        { command: "activationinfo.one", title: "One" },
        { command: "activationinfo.unknown", title: "Unknown" },
        { command: "activationinfo.format", title: "Format" },
        { command: "activationinfo.counts", title: "Counts" },
        { command: "activationinfo.self", title: "Self" },
        { command: "activationinfo.badLimit", title: "Bad Limit" },
        { command: "activationinfo.badCategory", title: "Bad Category" },
        { command: "activationinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.activationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("activationinfo.all", async () => touwa.activationInfo.getAll());
      touwa.commands.registerCommand("activationinfo.lifecycle", async () => touwa.activationInfo.getAll({ category: "lifecycle", maxResults: 2 }));
      touwa.commands.registerCommand("activationinfo.one", async () => touwa.activationInfo.get("lifecycle.activate"));
      touwa.commands.registerCommand("activationinfo.unknown", async () => touwa.activationInfo.get("lifecycle.unknown"));
      touwa.commands.registerCommand("activationinfo.format", async () => touwa.activationInfo.getFormat());
      touwa.commands.registerCommand("activationinfo.counts", async () => touwa.activationInfo.getCounts());
      touwa.commands.registerCommand("activationinfo.self", async () => touwa.activationInfo.getSelf());
      touwa.commands.registerCommand("activationinfo.badLimit", async () => touwa.activationInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("activationinfo.badCategory", async () => touwa.activationInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("activationinfo.badId", async () => touwa.activationInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.40.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 123, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.all");
    assert.equal(all.total, 15);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 15);
    assert.equal(all.rules[0].id, "trigger.explicit");
    assert.equal(all.rules[1].limits[0].value, 200);
    assert.equal(all.rules.at(-1).id, "state.running");
    assert.equal(JSON.stringify(all).includes(base), false);
    const lifecycle = await invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.lifecycle");
    assert.equal(lifecycle.total, 6);
    assert.equal(lifecycle.rules.length, 2);
    assert.equal(lifecycle.truncated, true);
    const one = await invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.one");
    assert.equal(one.category, "lifecycle");
    assert.equal(one.pattern, "activate");
    assert.deepEqual(one.limits.map((item) => item.value), [10000, 30000]);
    assert.equal(
      await invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "trigger", "gate", "lifecycle", "state",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.counts");
    assert.equal(counts.total, 15);
    assert.deepEqual(counts.byCategory, {
      trigger: 3, gate: 3, lifecycle: 6, state: 3,
    });
    assert.equal(counts.totalLimits, 7);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      activationEvents: ["onCommand:activationinfo.all"],
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 2,
      compatible: true,
      compatibilityStatus: "compatible",
      startBlocker: null,
    });
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "activationinfo-ext", "activationinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "activationinfo-ext");
  }
});

test("activation info is capability gated separately", async () => {
  const base = tempDir();
  const code = `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noactivationinfo.all", async () => touwa.activationInfo.getAll());
      touwa.commands.registerCommand("noactivationinfo.self", async () => touwa.activationInfo.getSelf());
      touwa.commands.registerCommand("noactivationinfo.ok", async () => "ok");
    };`;
  const manifest = {
    name: "noactivationinfo-ext", version: "1.0.0", apiVersion: "^1.33.0", main: "main.js",
    contributes: { commands: [
      { command: "noactivationinfo.all", title: "All" },
      { command: "noactivationinfo.self", title: "Self" },
      { command: "noactivationinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.extensions", "workbench.compatibilityInfo"],
  };
  const dir = writeExtension(base, manifest, code);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.40.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 124, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noactivationinfo-ext", "noactivationinfo.all"), /workbench\.activationInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noactivationinfo-ext", "noactivationinfo.self"), /workbench\.activationInfo/);
    assert.equal(await invokeExtensionCommand("user", "noactivationinfo-ext", "noactivationinfo.ok"), "ok");
  } finally {
    stopExtension("user", "noactivationinfo-ext");
  }
});

// 📝 隔離の情報（拡張API 1.34.0）。拡張ホストの隔離まわりの規則と
// 📝 この拡張自身の隔離状態の参照のみで、入口の場所や他の拡張の
// 📝 状態は返さず、隔離の形も変更できないこと。
test("isolation info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "isolationinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.34.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "isolationinfo.all", title: "All" },
        { command: "isolationinfo.globals", title: "Globals" },
        { command: "isolationinfo.one", title: "One" },
        { command: "isolationinfo.unknown", title: "Unknown" },
        { command: "isolationinfo.format", title: "Format" },
        { command: "isolationinfo.counts", title: "Counts" },
        { command: "isolationinfo.self", title: "Self" },
        { command: "isolationinfo.badLimit", title: "Bad Limit" },
        { command: "isolationinfo.badCategory", title: "Bad Category" },
        { command: "isolationinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.isolationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("isolationinfo.all", async () => touwa.isolationInfo.getAll());
      touwa.commands.registerCommand("isolationinfo.globals", async () => touwa.isolationInfo.getAll({ category: "globals", maxResults: 2 }));
      touwa.commands.registerCommand("isolationinfo.one", async () => touwa.isolationInfo.get("globals.timers"));
      touwa.commands.registerCommand("isolationinfo.unknown", async () => touwa.isolationInfo.get("globals.unknown"));
      touwa.commands.registerCommand("isolationinfo.format", async () => touwa.isolationInfo.getFormat());
      touwa.commands.registerCommand("isolationinfo.counts", async () => touwa.isolationInfo.getCounts());
      touwa.commands.registerCommand("isolationinfo.self", async () => touwa.isolationInfo.getSelf());
      touwa.commands.registerCommand("isolationinfo.badLimit", async () => touwa.isolationInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("isolationinfo.badCategory", async () => touwa.isolationInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("isolationinfo.badId", async () => touwa.isolationInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.41.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 125, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "process.forkPerExtension");
    assert.equal(all.rules.at(-1).id, "bridge.frozenApi");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const entry = all.rules.find((rule) => rule.id === "process.entryLimit");
    assert.deepEqual(entry.limits, [
      { name: "entryBytes", value: 1000000, unit: "bytes", description: "入口ファイルの大きさ" },
    ]);
    const exit = all.rules.find((rule) => rule.id === "process.exit");
    assert.deepEqual(exit.limits.map((limit) => [limit.name, limit.value]), [
      ["fatalExitDelayMs", 50],
      ["deactivateExitGraceMs", 2000],
    ]);
    const globals = await invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.globals");
    assert.equal(globals.total, 5);
    assert.equal(globals.rules.length, 2);
    assert.equal(globals.truncated, true);
    const one = await invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.one");
    assert.equal(one.category, "globals");
    assert.deepEqual(one.limits, [
      { name: "timerMaxMs", value: 60000, unit: "ms", description: "タイマー1回分の待ち時間" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "process", "context", "globals", "bridge",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      process: 4, context: 3, globals: 5, bridge: 4,
    });
    assert.equal(counts.totalLimits, 4);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      isolationMode: "child-process+vm",
      codeGeneration: "disabled",
      requireScope: "touwa-only",
      processAccess: false,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 2,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "isolationinfo-ext", "isolationinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "isolationinfo-ext");
  }
});

test("isolation info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noisolationinfo-ext", version: "1.0.0", apiVersion: "^1.34.0", main: "main.js",
    contributes: { commands: [
      { command: "noisolationinfo.all", title: "All" },
      { command: "noisolationinfo.self", title: "Self" },
      { command: "noisolationinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.activationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noisolationinfo.all", async () => touwa.isolationInfo.getAll());
      touwa.commands.registerCommand("noisolationinfo.self", async () => touwa.isolationInfo.getSelf());
      touwa.commands.registerCommand("noisolationinfo.ok", async () => touwa.activationInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.41.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 126, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noisolationinfo-ext", "noisolationinfo.all"), /workbench\.isolationInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noisolationinfo-ext", "noisolationinfo.self"), /workbench\.isolationInfo/);
    const counts = await invokeExtensionCommand("user", "noisolationinfo-ext", "noisolationinfo.ok");
    assert.equal(counts.total, 15);
  } finally {
    stopExtension("user", "noisolationinfo-ext");
  }
});

// 📝 起動制限の情報（拡張API 1.35.0）。拡張ホストの起動制限まわりの
// 📝 規則とこの拡張自身の起動状態の参照のみで、入口の場所やログ本文や
// 📝 他の拡張の状態は返さず、起動条件や上限も変更できないこと。
test("startup info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "startupinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.35.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "startupinfo.all", title: "All" },
        { command: "startupinfo.launch", title: "Launch" },
        { command: "startupinfo.one", title: "One" },
        { command: "startupinfo.unknown", title: "Unknown" },
        { command: "startupinfo.format", title: "Format" },
        { command: "startupinfo.counts", title: "Counts" },
        { command: "startupinfo.self", title: "Self" },
        { command: "startupinfo.badLimit", title: "Bad Limit" },
        { command: "startupinfo.badCategory", title: "Bad Category" },
        { command: "startupinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.startupInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("startupinfo.all", async () => touwa.startupInfo.getAll());
      touwa.commands.registerCommand("startupinfo.launch", async () => touwa.startupInfo.getAll({ category: "launch", maxResults: 2 }));
      touwa.commands.registerCommand("startupinfo.one", async () => touwa.startupInfo.get("launch.activationTimeout"));
      touwa.commands.registerCommand("startupinfo.unknown", async () => touwa.startupInfo.get("launch.unknown"));
      touwa.commands.registerCommand("startupinfo.format", async () => touwa.startupInfo.getFormat());
      touwa.commands.registerCommand("startupinfo.counts", async () => touwa.startupInfo.getCounts());
      touwa.commands.registerCommand("startupinfo.self", async () => touwa.startupInfo.getSelf());
      touwa.commands.registerCommand("startupinfo.badLimit", async () => touwa.startupInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("startupinfo.badCategory", async () => touwa.startupInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("startupinfo.badId", async () => touwa.startupInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.42.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 127, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "discovery.scanLocations");
    assert.equal(all.rules.at(-1).id, "failure.logs");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const entry = all.rules.find((rule) => rule.id === "launch.entrySize");
    assert.deepEqual(entry.limits, [
      { name: "entryBytes", value: 1000000, unit: "bytes", description: "入口ファイルの大きさ" },
    ]);
    const logs = all.rules.find((rule) => rule.id === "failure.logs");
    assert.deepEqual(logs.limits.map((limit) => [limit.name, limit.value]), [
      ["maxLogs", 100],
      ["maxLogChars", 500],
    ]);
    const launch = await invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.launch");
    assert.equal(launch.total, 4);
    assert.equal(launch.rules.length, 2);
    assert.equal(launch.truncated, true);
    const one = await invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.one");
    assert.equal(one.category, "launch");
    assert.deepEqual(one.limits, [
      { name: "activationTimeoutMs", value: 10000, unit: "ms", description: "activate 完了を待つ上限" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "discovery", "gate", "launch", "failure",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      discovery: 4, gate: 4, launch: 4, failure: 4,
    });
    assert.equal(counts.totalLimits, 13);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      startBlocker: null,
      activationTimeoutMs: 10000,
      entryBytes: 1000000,
      logCount: 0,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 2,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "startupinfo-ext", "startupinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "startupinfo-ext");
  }
});

test("startup info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nostartupinfo-ext", version: "1.0.0", apiVersion: "^1.35.0", main: "main.js",
    contributes: { commands: [
      { command: "nostartupinfo.all", title: "All" },
      { command: "nostartupinfo.self", title: "Self" },
      { command: "nostartupinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.isolationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nostartupinfo.all", async () => touwa.startupInfo.getAll());
      touwa.commands.registerCommand("nostartupinfo.self", async () => touwa.startupInfo.getSelf());
      touwa.commands.registerCommand("nostartupinfo.ok", async () => touwa.isolationInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.42.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 128, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nostartupinfo-ext", "nostartupinfo.all"), /workbench\.startupInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nostartupinfo-ext", "nostartupinfo.self"), /workbench\.startupInfo/);
    const counts = await invokeExtensionCommand("user", "nostartupinfo-ext", "nostartupinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nostartupinfo-ext");
  }
});

// 📝 応答制限の情報（拡張API 1.36.0）。拡張ホストの応答制限まわりの
// 📝 規則とこの拡張自身の応答待ち状態の参照のみで、応答の本文や
// 📝 他の拡張の状態は返さず、応答条件や上限も変更できないこと。
test("response info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "responseinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.36.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "responseinfo.all", title: "All" },
        { command: "responseinfo.rate", title: "Rate" },
        { command: "responseinfo.one", title: "One" },
        { command: "responseinfo.unknown", title: "Unknown" },
        { command: "responseinfo.format", title: "Format" },
        { command: "responseinfo.counts", title: "Counts" },
        { command: "responseinfo.self", title: "Self" },
        { command: "responseinfo.badLimit", title: "Bad Limit" },
        { command: "responseinfo.badCategory", title: "Bad Category" },
        { command: "responseinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "workbench.responseInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("responseinfo.all", async () => touwa.responseInfo.getAll());
      touwa.commands.registerCommand("responseinfo.rate", async () => touwa.responseInfo.getAll({ category: "rate", maxResults: 2 }));
      touwa.commands.registerCommand("responseinfo.one", async () => touwa.responseInfo.get("timeout.invoke"));
      touwa.commands.registerCommand("responseinfo.unknown", async () => touwa.responseInfo.get("timeout.unknown"));
      touwa.commands.registerCommand("responseinfo.format", async () => touwa.responseInfo.getFormat());
      touwa.commands.registerCommand("responseinfo.counts", async () => touwa.responseInfo.getCounts());
      touwa.commands.registerCommand("responseinfo.self", async () => touwa.responseInfo.getSelf());
      touwa.commands.registerCommand("responseinfo.badLimit", async () => touwa.responseInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("responseinfo.badCategory", async () => touwa.responseInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("responseinfo.badId", async () => touwa.responseInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.43.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 129, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "timeout.invoke");
    assert.equal(all.rules.at(-1).id, "cancellation.invalidResult");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const provider = all.rules.find((rule) => rule.id === "timeout.provider");
    assert.deepEqual(provider.limits.map((limit) => [limit.name, limit.value]), [
      ["languageTimeoutMs", 5000],
      ["providedWorkTimeoutMs", 5000],
    ]);
    const events = all.rules.find((rule) => rule.id === "rate.providedAndEvents");
    assert.deepEqual(events.limits.map((limit) => [limit.name, limit.value]), [
      ["providedWorkRequestsPerWindow", 20],
      ["providedWorkWindowMs", 10000],
      ["watcherEventsPerWindow", 100],
      ["watcherWindowMs", 10000],
      ["webviewMessagesPerWindow", 100],
      ["webviewMessageWindowMs", 10000],
    ]);
    const rate = await invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.rate");
    assert.equal(rate.total, 4);
    assert.equal(rate.rules.length, 2);
    assert.equal(rate.truncated, true);
    const one = await invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.one");
    assert.equal(one.category, "timeout");
    assert.deepEqual(one.limits, [
      { name: "invokeTimeoutMs", value: 30000, unit: "ms", description: "コマンド実行結果を待つ上限" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "timeout", "pending", "rate", "cancellation",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      timeout: 4, pending: 4, rate: 4, cancellation: 4,
    });
    assert.equal(counts.totalLimits, 25);
    assert.equal(counts.totalExamples, 0);
    const self = await invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      invokeTimeoutMs: 30000,
      pendingInvokeCount: 1,
      pendingEditorRequestCount: 0,
      pendingNotificationCount: 0,
      pendingModalCount: 0,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 2,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "responseinfo-ext", "responseinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "responseinfo-ext");
  }
});

test("response info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noresponseinfo-ext", version: "1.0.0", apiVersion: "^1.36.0", main: "main.js",
    contributes: { commands: [
      { command: "noresponseinfo.all", title: "All" },
      { command: "noresponseinfo.self", title: "Self" },
      { command: "noresponseinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.startupInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noresponseinfo.all", async () => touwa.responseInfo.getAll());
      touwa.commands.registerCommand("noresponseinfo.self", async () => touwa.responseInfo.getSelf());
      touwa.commands.registerCommand("noresponseinfo.ok", async () => touwa.startupInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.43.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 130, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noresponseinfo-ext", "noresponseinfo.all"), /workbench\.responseInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noresponseinfo-ext", "noresponseinfo.self"), /workbench\.responseInfo/);
    const counts = await invokeExtensionCommand("user", "noresponseinfo-ext", "noresponseinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noresponseinfo-ext");
  }
});

// 📝 保存制限の情報（拡張API 1.37.0）。拡張の保存制限まわりの規則と
// 📝 この拡張自身の保存件数の参照のみで、キー・値・保管場所や他の
// 📝 拡張の状態は返さず、保存条件や上限も変更できないこと。
test("storage info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "storageinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.37.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "storageinfo.all", title: "All" },
        { command: "storageinfo.secrets", title: "Secrets" },
        { command: "storageinfo.one", title: "One" },
        { command: "storageinfo.unknown", title: "Unknown" },
        { command: "storageinfo.format", title: "Format" },
        { command: "storageinfo.counts", title: "Counts" },
        { command: "storageinfo.self", title: "Self" },
        { command: "storageinfo.write", title: "Write" },
        { command: "storageinfo.badLimit", title: "Bad Limit" },
        { command: "storageinfo.badCategory", title: "Bad Category" },
        { command: "storageinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "configuration", "secrets", "workbench.storageInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("storageinfo.all", async () => touwa.storageInfo.getAll());
      touwa.commands.registerCommand("storageinfo.secrets", async () => touwa.storageInfo.getAll({ category: "secrets", maxResults: 2 }));
      touwa.commands.registerCommand("storageinfo.one", async () => touwa.storageInfo.get("configuration.entries"));
      touwa.commands.registerCommand("storageinfo.unknown", async () => touwa.storageInfo.get("configuration.unknown"));
      touwa.commands.registerCommand("storageinfo.format", async () => touwa.storageInfo.getFormat());
      touwa.commands.registerCommand("storageinfo.counts", async () => touwa.storageInfo.getCounts());
      touwa.commands.registerCommand("storageinfo.self", async () => touwa.storageInfo.getSelf());
      touwa.commands.registerCommand("storageinfo.write", async () => {
        await touwa.workspace.getConfiguration("demo").update("count", 3);
        await touwa.secrets.store("demo.token", "s3cr3t-value");
        return "written";
      });
      touwa.commands.registerCommand("storageinfo.badLimit", async () => touwa.storageInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("storageinfo.badCategory", async () => touwa.storageInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("storageinfo.badId", async () => touwa.storageInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.44.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 131, onNotification: () => {},
    storage: createExtensionStorage({
      directory: path.join(base, "storage"),
      cipher: fakeCipher(),
    }),
  });
  try {
    const all = await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "configuration.entries");
    assert.equal(all.rules.at(-1).id, "access.unavailable");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const shape = all.rules.find((rule) => rule.id === "configuration.valueShape");
    assert.deepEqual(shape.limits.map((limit) => [limit.name, limit.value]), [
      ["configurationDepth", 8],
      ["configurationKeysPerLevel", 256],
    ]);
    const fileSize = all.rules.find((rule) => rule.id === "file.size");
    assert.deepEqual(fileSize.limits.map((limit) => [limit.name, limit.value]), [
      ["storageFileChars", 1048576],
    ]);
    const secrets = await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.secrets");
    assert.equal(secrets.total, 4);
    assert.equal(secrets.rules.length, 2);
    assert.equal(secrets.truncated, true);
    const one = await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.one");
    assert.equal(one.category, "configuration");
    assert.deepEqual(one.limits, [
      { name: "configurationEntries", value: 256, unit: "count", description: "拡張ごとに保存できる設定" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "configuration", "secrets", "file", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      configuration: 4, secrets: 4, file: 4, access: 4,
    });
    assert.equal(counts.totalLimits, 9);
    assert.equal(counts.totalExamples, 1);
    assert.equal(
      await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.write"),
      "written",
    );
    const self = await invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      storageAvailable: true,
      cipherAvailable: true,
      configurationCount: 1,
      secretCount: 1,
      registeredCommandCount: 11,
      declaredCommandCount: 11,
      capabilityCount: 4,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("s3cr3t-value"), false);
    assert.equal(JSON.stringify(self).includes("demo.token"), false);
    await assert.rejects(invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "storageinfo-ext", "storageinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "storageinfo-ext");
  }
});

test("storage info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nostorageinfo-ext", version: "1.0.0", apiVersion: "^1.37.0", main: "main.js",
    contributes: { commands: [
      { command: "nostorageinfo.all", title: "All" },
      { command: "nostorageinfo.self", title: "Self" },
      { command: "nostorageinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.responseInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nostorageinfo.all", async () => touwa.storageInfo.getAll());
      touwa.commands.registerCommand("nostorageinfo.self", async () => touwa.storageInfo.getSelf());
      touwa.commands.registerCommand("nostorageinfo.ok", async () => touwa.responseInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.44.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 132, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nostorageinfo-ext", "nostorageinfo.all"), /workbench\.storageInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nostorageinfo-ext", "nostorageinfo.self"), /workbench\.storageInfo/);
    const counts = await invokeExtensionCommand("user", "nostorageinfo-ext", "nostorageinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nostorageinfo-ext");
  }
});

// 📝 ファイル操作制限の情報（拡張API 1.38.0）。拡張のファイル操作制限
// 📝 まわりの規則とこの拡張自身の読み書き可否の参照のみで、絶対パスや
// 📝 本文や他の拡張の状態は返さず、制限も変更できないこと。
test("file operation info is read only and sanitized", async () => {
  const base = tempDir();
  fs.writeFileSync(path.join(base, "note.txt"), "hello\n");
  const manifest = {
    name: "fileopinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.38.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "fileopinfo.all", title: "All" },
        { command: "fileopinfo.write", title: "Write" },
        { command: "fileopinfo.one", title: "One" },
        { command: "fileopinfo.unknown", title: "Unknown" },
        { command: "fileopinfo.format", title: "Format" },
        { command: "fileopinfo.counts", title: "Counts" },
        { command: "fileopinfo.self", title: "Self" },
        { command: "fileopinfo.read", title: "Read" },
        { command: "fileopinfo.badLimit", title: "Bad Limit" },
        { command: "fileopinfo.badCategory", title: "Bad Category" },
        { command: "fileopinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workspace.read", "workspace.write",
      "workbench.fileOperationInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("fileopinfo.all", async () => touwa.fileOperationInfo.getAll());
      touwa.commands.registerCommand("fileopinfo.write", async () => touwa.fileOperationInfo.getAll({ category: "write", maxResults: 2 }));
      touwa.commands.registerCommand("fileopinfo.one", async () => touwa.fileOperationInfo.get("write.size"));
      touwa.commands.registerCommand("fileopinfo.unknown", async () => touwa.fileOperationInfo.get("write.unknown"));
      touwa.commands.registerCommand("fileopinfo.format", async () => touwa.fileOperationInfo.getFormat());
      touwa.commands.registerCommand("fileopinfo.counts", async () => touwa.fileOperationInfo.getCounts());
      touwa.commands.registerCommand("fileopinfo.self", async () => touwa.fileOperationInfo.getSelf());
      touwa.commands.registerCommand("fileopinfo.read", async () => touwa.workspace.readFile("note.txt"));
      touwa.commands.registerCommand("fileopinfo.badLimit", async () => touwa.fileOperationInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("fileopinfo.badCategory", async () => touwa.fileOperationInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("fileopinfo.badId", async () => touwa.fileOperationInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.45.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 133, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "boundary.relativePath");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const listLimit = all.rules.find((rule) => rule.id === "list.limit");
    assert.deepEqual(listLimit.limits.map((limit) => [limit.name, limit.value]), [
      ["listFiles", 2000],
      ["walkDepth", 12],
    ]);
    const exclusions = all.rules.find((rule) => rule.id === "list.exclusions");
    assert.deepEqual(exclusions.examples, [
      ".git", "node_modules", "out", "dist", "release", ".touwa",
    ]);
    const write = await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.write");
    assert.equal(write.total, 4);
    assert.equal(write.rules.length, 2);
    assert.equal(write.truncated, true);
    const one = await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.one");
    assert.equal(one.category, "write");
    assert.deepEqual(one.limits, [
      { name: "writeChars", value: 2000000, unit: "chars", description: "書き込める内容の文字数" },
      { name: "writeBytes", value: 20000000, unit: "bytes", description: "書き込める内容の UTF-8 バイト数" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "boundary", "read", "write", "list", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      boundary: 4, read: 3, write: 4, list: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 5);
    assert.equal(counts.totalExamples, 7);
    assert.equal(
      await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.read"),
      "hello\n",
    );
    const self = await invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canRead: true,
      canWrite: true,
      registeredCommandCount: 11,
      declaredCommandCount: 11,
      capabilityCount: 4,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "fileopinfo-ext", "fileopinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "fileopinfo-ext");
  }
});

test("file operation info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nofileopinfo-ext", version: "1.0.0", apiVersion: "^1.38.0", main: "main.js",
    contributes: { commands: [
      { command: "nofileopinfo.all", title: "All" },
      { command: "nofileopinfo.self", title: "Self" },
      { command: "nofileopinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workspace.read", "workbench.storageInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nofileopinfo.all", async () => touwa.fileOperationInfo.getAll());
      touwa.commands.registerCommand("nofileopinfo.self", async () => touwa.fileOperationInfo.getSelf());
      touwa.commands.registerCommand("nofileopinfo.ok", async () => touwa.storageInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.45.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 134, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nofileopinfo-ext", "nofileopinfo.all"), /workbench\.fileOperationInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nofileopinfo-ext", "nofileopinfo.self"), /workbench\.fileOperationInfo/);
    const counts = await invokeExtensionCommand("user", "nofileopinfo-ext", "nofileopinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nofileopinfo-ext");
  }
});

// 📝 検索制限の情報（拡張API 1.39.0）。拡張の検索制限まわりの規則と
// 📝 この拡張自身の検索可否の参照のみで、絶対パスや検索結果の本文や
// 📝 他の拡張の状態は返さず、制限も変更できないこと。
test("search info is read only and sanitized", async () => {
  const base = tempDir();
  fs.writeFileSync(path.join(base, "note.txt"), "zebra-token\n");
  const manifest = {
    name: "searchinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.39.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "searchinfo.all", title: "All" },
        { command: "searchinfo.results", title: "Results" },
        { command: "searchinfo.one", title: "One" },
        { command: "searchinfo.unknown", title: "Unknown" },
        { command: "searchinfo.format", title: "Format" },
        { command: "searchinfo.counts", title: "Counts" },
        { command: "searchinfo.self", title: "Self" },
        { command: "searchinfo.search", title: "Search" },
        { command: "searchinfo.badLimit", title: "Bad Limit" },
        { command: "searchinfo.badCategory", title: "Bad Category" },
        { command: "searchinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workspace.search", "workbench.search",
      "workbench.searchInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("searchinfo.all", async () => touwa.searchInfo.getAll());
      touwa.commands.registerCommand("searchinfo.results", async () => touwa.searchInfo.getAll({ category: "results", maxResults: 2 }));
      touwa.commands.registerCommand("searchinfo.one", async () => touwa.searchInfo.get("results.maxResults"));
      touwa.commands.registerCommand("searchinfo.unknown", async () => touwa.searchInfo.get("results.unknown"));
      touwa.commands.registerCommand("searchinfo.format", async () => touwa.searchInfo.getFormat());
      touwa.commands.registerCommand("searchinfo.counts", async () => touwa.searchInfo.getCounts());
      touwa.commands.registerCommand("searchinfo.self", async () => touwa.searchInfo.getSelf());
      touwa.commands.registerCommand("searchinfo.search", async () => touwa.workspace.searchText("zebra-" + "token"));
      touwa.commands.registerCommand("searchinfo.badLimit", async () => touwa.searchInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("searchinfo.badCategory", async () => touwa.searchInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("searchinfo.badId", async () => touwa.searchInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.46.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 135, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "query.length");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const walk = all.rules.find((rule) => rule.id === "scope.walk");
    assert.deepEqual(walk.limits.map((limit) => [limit.name, limit.value]), [
      ["filesScanned", 2000],
      ["walkDepth", 12],
    ]);
    const exclusions = all.rules.find((rule) => rule.id === "scope.exclusions");
    assert.deepEqual(exclusions.examples, [
      ".git", "node_modules", "out", "dist", "release", ".touwa",
    ]);
    const results = await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.results");
    assert.equal(results.total, 3);
    assert.equal(results.rules.length, 2);
    assert.equal(results.truncated, true);
    const one = await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.one");
    assert.equal(one.category, "results");
    assert.deepEqual(one.limits, [
      { name: "resultsDefault", value: 200, unit: "count", description: "結果の既定の上限" },
      { name: "resultsMax", value: 500, unit: "count", description: "結果の上限の最大値" },
      { name: "matchesCollected", value: 500, unit: "count", description: "本文検索で集める一致" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "query", "pattern", "scope", "results", "rate", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      query: 3, pattern: 3, scope: 4, results: 3, rate: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 11);
    assert.equal(counts.totalExamples, 11);
    const found = await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.search");
    assert.equal(found.matches.length, 1);
    assert.equal(found.matches[0].relativePath, "note.txt");
    const self = await invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canSearch: true,
      canWorkbenchSearch: true,
      recentSearchCount: 1,
      registeredCommandCount: 11,
      declaredCommandCount: 11,
      capabilityCount: 4,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("hello"), false);
    await assert.rejects(invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "searchinfo-ext", "searchinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "searchinfo-ext");
  }
});

test("search info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nosearchinfo-ext", version: "1.0.0", apiVersion: "^1.39.0", main: "main.js",
    contributes: { commands: [
      { command: "nosearchinfo.all", title: "All" },
      { command: "nosearchinfo.self", title: "Self" },
      { command: "nosearchinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workspace.search", "workbench.fileOperationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nosearchinfo.all", async () => touwa.searchInfo.getAll());
      touwa.commands.registerCommand("nosearchinfo.self", async () => touwa.searchInfo.getSelf());
      touwa.commands.registerCommand("nosearchinfo.ok", async () => touwa.fileOperationInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.46.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 136, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nosearchinfo-ext", "nosearchinfo.all"), /workbench\.searchInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nosearchinfo-ext", "nosearchinfo.self"), /workbench\.searchInfo/);
    const counts = await invokeExtensionCommand("user", "nosearchinfo-ext", "nosearchinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nosearchinfo-ext");
  }
});

// 📝 言語機能制限の情報（拡張API 1.40.0）。拡張の言語機能制限まわりの
// 📝 規則とこの拡張自身の提供状況の参照のみで、絶対パスや文書本文や
// 📝 他の拡張の状態は返さず、制限も変更できないこと。
test("language feature info is read only and sanitized", async () => {
  const base = tempDir();
  fs.writeFileSync(path.join(base, "note.ts"), "zebra-token\n");
  const manifest = {
    name: "langfeatureinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.40.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "langfeatureinfo.all", title: "All" },
        { command: "langfeatureinfo.completion", title: "Completion" },
        { command: "langfeatureinfo.one", title: "One" },
        { command: "langfeatureinfo.unknown", title: "Unknown" },
        { command: "langfeatureinfo.format", title: "Format" },
        { command: "langfeatureinfo.counts", title: "Counts" },
        { command: "langfeatureinfo.self", title: "Self" },
        { command: "langfeatureinfo.badLimit", title: "Bad Limit" },
        { command: "langfeatureinfo.badCategory", title: "Bad Category" },
        { command: "langfeatureinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "languages", "workbench.languageFeatureInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.languages.registerCompletionItemProvider("typescript", () => [{ label: "zebra" }]);
      touwa.languages.registerHoverProvider("typescript", () => "hover");
      touwa.commands.registerCommand("langfeatureinfo.all", async () => touwa.languageFeatureInfo.getAll());
      touwa.commands.registerCommand("langfeatureinfo.completion", async () => touwa.languageFeatureInfo.getAll({ category: "completion", maxResults: 2 }));
      touwa.commands.registerCommand("langfeatureinfo.one", async () => touwa.languageFeatureInfo.get("completion.items"));
      touwa.commands.registerCommand("langfeatureinfo.unknown", async () => touwa.languageFeatureInfo.get("completion.unknown"));
      touwa.commands.registerCommand("langfeatureinfo.format", async () => touwa.languageFeatureInfo.getFormat());
      touwa.commands.registerCommand("langfeatureinfo.counts", async () => touwa.languageFeatureInfo.getCounts());
      touwa.commands.registerCommand("langfeatureinfo.self", async () => touwa.languageFeatureInfo.getSelf());
      touwa.commands.registerCommand("langfeatureinfo.badLimit", async () => touwa.languageFeatureInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("langfeatureinfo.badCategory", async () => touwa.languageFeatureInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("langfeatureinfo.badId", async () => touwa.languageFeatureInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.47.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 137, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "provider.kinds");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const payload = all.rules.find((rule) => rule.id === "request.payload");
    assert.deepEqual(payload.limits.map((limit) => [limit.name, limit.value]), [
      ["wordChars", 256],
      ["lineChars", 1024],
      ["pathChars", 1024],
      ["positionMax", 1000000],
    ]);
    const completion = await invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.completion");
    assert.equal(completion.total, 3);
    assert.equal(completion.rules.length, 2);
    assert.equal(completion.truncated, true);
    const one = await invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.one");
    assert.equal(one.category, "completion");
    assert.deepEqual(one.limits, [
      { name: "completionItemsPerProvider", value: 200, unit: "count", description: "プロバイダーごとの補完候補" },
      { name: "completionItemsTotal", value: 500, unit: "count", description: "集約後の補完候補" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "provider", "selector", "completion", "hover", "definition",
      "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      provider: 3, selector: 2, completion: 3, hover: 2, definition: 2,
      request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 23);
    assert.equal(counts.totalExamples, 9);
    const invoked = await invokeLanguageProviders(137, "completion", {
      languageId: "typescript", relativePath: "note.ts", line: 1, column: 1,
      word: "zebra", lineText: "zebra-token",
    });
    assert.equal(invoked.completions.length, 1);
    const self = await invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canProvideLanguageFeatures: true,
      providerCount: 2,
      completionProviderCount: 1,
      hoverProviderCount: 1,
      definitionProviderCount: 0,
      recentRequestCount: 1,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "langfeatureinfo-ext", "langfeatureinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "langfeatureinfo-ext");
  }
});

test("language feature info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nolangfeatureinfo-ext", version: "1.0.0", apiVersion: "^1.40.0", main: "main.js",
    contributes: { commands: [
      { command: "nolangfeatureinfo.all", title: "All" },
      { command: "nolangfeatureinfo.self", title: "Self" },
      { command: "nolangfeatureinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "languages", "workbench.searchInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nolangfeatureinfo.all", async () => touwa.languageFeatureInfo.getAll());
      touwa.commands.registerCommand("nolangfeatureinfo.self", async () => touwa.languageFeatureInfo.getSelf());
      touwa.commands.registerCommand("nolangfeatureinfo.ok", async () => touwa.searchInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.47.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 138, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nolangfeatureinfo-ext", "nolangfeatureinfo.all"), /workbench\.languageFeatureInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nolangfeatureinfo-ext", "nolangfeatureinfo.self"), /workbench\.languageFeatureInfo/);
    const counts = await invokeExtensionCommand("user", "nolangfeatureinfo-ext", "nolangfeatureinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nolangfeatureinfo-ext");
  }
});


// 📝 診断制限の情報（拡張API 1.41.0）。拡張の診断制限まわりの
// 📝 規則とこの拡張自身の診断状況の参照のみで、コレクション名や
// 📝 診断の本文・対象パスや他の拡張の状態は返さず、制限も変更できないこと。
test("diagnostic info is read only and sanitized", async () => {
  const base = tempDir();
  fs.writeFileSync(path.join(base, "note.ts"), "zebra-token\n");
  const manifest = {
    name: "diagnosticinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.41.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "diagnosticinfo.all", title: "All" },
        { command: "diagnosticinfo.text", title: "Text" },
        { command: "diagnosticinfo.one", title: "One" },
        { command: "diagnosticinfo.unknown", title: "Unknown" },
        { command: "diagnosticinfo.format", title: "Format" },
        { command: "diagnosticinfo.counts", title: "Counts" },
        { command: "diagnosticinfo.self", title: "Self" },
        { command: "diagnosticinfo.badLimit", title: "Bad Limit" },
        { command: "diagnosticinfo.badCategory", title: "Bad Category" },
        { command: "diagnosticinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "diagnostics", "workbench.diagnosticInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      const collection = await touwa.languages.createDiagnosticCollection("zebra-lint");
      await collection.set("note.ts", [
        { line: 1, column: 1, severity: "error", message: "zebra error" },
        { line: 1, column: 2, severity: "warning", message: "zebra warning" },
        { line: 1, column: 3, severity: "hint", message: "zebra hint" },
      ]);
      touwa.commands.registerCommand("diagnosticinfo.all", async () => touwa.diagnosticInfo.getAll());
      touwa.commands.registerCommand("diagnosticinfo.text", async () => touwa.diagnosticInfo.getAll({ category: "text", maxResults: 2 }));
      touwa.commands.registerCommand("diagnosticinfo.one", async () => touwa.diagnosticInfo.get("item.count"));
      touwa.commands.registerCommand("diagnosticinfo.unknown", async () => touwa.diagnosticInfo.get("item.unknown"));
      touwa.commands.registerCommand("diagnosticinfo.format", async () => touwa.diagnosticInfo.getFormat());
      touwa.commands.registerCommand("diagnosticinfo.counts", async () => touwa.diagnosticInfo.getCounts());
      touwa.commands.registerCommand("diagnosticinfo.self", async () => touwa.diagnosticInfo.getSelf());
      touwa.commands.registerCommand("diagnosticinfo.badLimit", async () => touwa.diagnosticInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("diagnosticinfo.badCategory", async () => touwa.diagnosticInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("diagnosticinfo.badId", async () => touwa.diagnosticInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.48.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 139, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "collection.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const message = all.rules.find((rule) => rule.id === "text.message");
    assert.deepEqual(message.limits.map((limit) => [limit.name, limit.value]), [
      ["messageChars", 512],
    ]);
    const text = await invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.text");
    assert.equal(text.total, 3);
    assert.equal(text.rules.length, 2);
    assert.equal(text.truncated, true);
    const one = await invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.one");
    assert.equal(one.category, "item");
    assert.deepEqual(one.limits, [
      { name: "diagnosticsPerCollection", value: 500, unit: "count", description: "コレクションごとの診断" },
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "collection", "item", "severity", "range", "text", "path", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      collection: 3, item: 3, severity: 2, range: 2, text: 3, path: 2,
      access: 1,
    });
    assert.equal(counts.totalLimits, 9);
    assert.equal(counts.totalExamples, 7);
    const self = await invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canPublishDiagnostics: true,
      collectionCount: 1,
      diagnosticCount: 3,
      maxDiagnosticsInCollection: 3,
      errorCount: 1,
      warningCount: 1,
      informationCount: 0,
      hintCount: 1,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes("note.ts"), false);
    await assert.rejects(invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "diagnosticinfo-ext", "diagnosticinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "diagnosticinfo-ext");
  }
});

test("diagnostic info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodiagnosticinfo-ext", version: "1.0.0", apiVersion: "^1.41.0", main: "main.js",
    contributes: { commands: [
      { command: "nodiagnosticinfo.all", title: "All" },
      { command: "nodiagnosticinfo.self", title: "Self" },
      { command: "nodiagnosticinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "diagnostics", "workbench.languageFeatureInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nodiagnosticinfo.all", async () => touwa.diagnosticInfo.getAll());
      touwa.commands.registerCommand("nodiagnosticinfo.self", async () => touwa.diagnosticInfo.getSelf());
      touwa.commands.registerCommand("nodiagnosticinfo.ok", async () => touwa.languageFeatureInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.48.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 140, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nodiagnosticinfo-ext", "nodiagnosticinfo.all"), /workbench\.diagnosticInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nodiagnosticinfo-ext", "nodiagnosticinfo.self"), /workbench\.diagnosticInfo/);
    const counts = await invokeExtensionCommand("user", "nodiagnosticinfo-ext", "nodiagnosticinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nodiagnosticinfo-ext");
  }
});

// 📝 タスク実行制限の情報（拡張API 1.42.0）。拡張のタスク実行制限
// 📝 まわりの規則とこの拡張自身のタスク実行状況の参照のみで、
// 📝 コマンド文字列・引数の値・出力や他の拡張の状態は返さず、
// 📝 制限も変更できないこと。
test("task execution info is read only and sanitized", async () => {
  const base = tempDir();
  fs.mkdirSync(path.join(base, ".touwa"), { recursive: true });
  fs.writeFileSync(path.join(base, "main.js"), "console.log('zebra-provided');\n");
  fs.writeFileSync(
    path.join(base, ".touwa", "tasks.json"),
    JSON.stringify({
      tasks: [
        {
          label: "build",
          command: "node",
          args: ["-e", "console.log('zebra-output')"],
          cwd: ".",
        },
      ],
    }),
  );
  const manifest = {
    name: "taskexecutioninfo-ext",
    version: "1.0.0",
    apiVersion: "^1.42.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "taskexecutioninfo.all", title: "All" },
        { command: "taskexecutioninfo.execution", title: "Execution" },
        { command: "taskexecutioninfo.one", title: "One" },
        { command: "taskexecutioninfo.unknown", title: "Unknown" },
        { command: "taskexecutioninfo.format", title: "Format" },
        { command: "taskexecutioninfo.counts", title: "Counts" },
        { command: "taskexecutioninfo.self", title: "Self" },
        { command: "taskexecutioninfo.runBuild", title: "Run Build" },
        { command: "taskexecutioninfo.badLimit", title: "Bad Limit" },
        { command: "taskexecutioninfo.badCategory", title: "Bad Category" },
        { command: "taskexecutioninfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "tasks", "workbench.tasks", "workbench.taskExecutionInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.tasks.registerTaskProvider("node", {
        provideTasks: () => [
          { label: "zebra task", program: "main.js", args: ["zebra-arg"] },
        ],
      });
      touwa.commands.registerCommand("taskexecutioninfo.all", async () => touwa.taskExecutionInfo.getAll());
      touwa.commands.registerCommand("taskexecutioninfo.execution", async () => touwa.taskExecutionInfo.getAll({ category: "execution", maxResults: 2 }));
      touwa.commands.registerCommand("taskexecutioninfo.one", async () => touwa.taskExecutionInfo.get("definition.args"));
      touwa.commands.registerCommand("taskexecutioninfo.unknown", async () => touwa.taskExecutionInfo.get("definition.unknown"));
      touwa.commands.registerCommand("taskexecutioninfo.format", async () => touwa.taskExecutionInfo.getFormat());
      touwa.commands.registerCommand("taskexecutioninfo.counts", async () => touwa.taskExecutionInfo.getCounts());
      touwa.commands.registerCommand("taskexecutioninfo.self", async () => touwa.taskExecutionInfo.getSelf());
      touwa.commands.registerCommand("taskexecutioninfo.runBuild", async () => touwa.tasks.runTask("build"));
      touwa.commands.registerCommand("taskexecutioninfo.badLimit", async () => touwa.taskExecutionInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("taskexecutioninfo.badCategory", async () => touwa.taskExecutionInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("taskexecutioninfo.badId", async () => touwa.taskExecutionInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.49.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 141, onNotification: () => {},
    services: {
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, base);
      },
    },
  });
  try {
    const provided = await listExtensionTasks(141);
    assert.equal(provided.length, 1);
    const all = await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "provider.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const timeout = all.rules.find((rule) => rule.id === "execution.timeout");
    assert.deepEqual(timeout.limits.map((limit) => [limit.name, limit.value]), [
      ["timeoutMs", 120000],
      ["killGraceMs", 1500],
    ]);
    const execution = await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.execution");
    assert.equal(execution.total, 4);
    assert.equal(execution.rules.length, 2);
    assert.equal(execution.truncated, true);
    const one = await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.one");
    assert.equal(one.category, "definition");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["providedArgs", 16],
      ["providedArgChars", 256],
      ["workspaceArgs", 64],
      ["workspaceArgChars", 32768],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "provider", "definition", "execution", "output", "concurrency", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      provider: 3, definition: 4, execution: 4, output: 2,
      concurrency: 2, access: 1,
    });
    assert.equal(counts.totalLimits, 24);
    assert.equal(counts.totalExamples, 6);
    const started = await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.runBuild");
    assert.deepEqual(started, { label: "build", started: true, running: true });
    let self = null;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      self = await invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.self");
      if (self.lastResultCount === 1 && self.runningWorkbenchTaskCount === 0) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canProvideTasks: true,
      canRunWorkbenchTasks: true,
      providerCount: 1,
      providedTaskCount: 1,
      runningProvidedTaskCount: 0,
      runningWorkbenchTaskCount: 0,
      lastResultCount: 1,
      registeredCommandCount: 11,
      declaredCommandCount: 11,
      capabilityCount: 4,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes("build"), false);
    await assert.rejects(invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "taskexecutioninfo-ext", "taskexecutioninfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "taskexecutioninfo-ext");
  }
});

test("task execution info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notaskexecutioninfo-ext", version: "1.0.0", apiVersion: "^1.42.0", main: "main.js",
    contributes: { commands: [
      { command: "notaskexecutioninfo.all", title: "All" },
      { command: "notaskexecutioninfo.self", title: "Self" },
      { command: "notaskexecutioninfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "tasks", "workbench.tasks", "workbench.diagnosticInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notaskexecutioninfo.all", async () => touwa.taskExecutionInfo.getAll());
      touwa.commands.registerCommand("notaskexecutioninfo.self", async () => touwa.taskExecutionInfo.getSelf());
      touwa.commands.registerCommand("notaskexecutioninfo.ok", async () => touwa.diagnosticInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.49.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 142, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notaskexecutioninfo-ext", "notaskexecutioninfo.all"), /workbench\.taskExecutionInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notaskexecutioninfo-ext", "notaskexecutioninfo.self"), /workbench\.taskExecutionInfo/);
    const counts = await invokeExtensionCommand("user", "notaskexecutioninfo-ext", "notaskexecutioninfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "notaskexecutioninfo-ext");
  }
});


// 📝 デバッグ実行制限の情報（拡張API 1.43.0）。拡張のデバッグ実行制限
// 📝 まわりの規則とこの拡張自身のデバッグ実行状況の参照のみで、
// 📝 コマンド文字列・引数の値・変数の値・出力や他の拡張の状態は返さず、
// 📝 制限も変更できないこと。
test("debug execution info is read only and sanitized", async () => {
  const base = tempDir();
  fs.mkdirSync(path.join(base, ".touwa"), { recursive: true });
  fs.writeFileSync(path.join(base, "main.js"), "console.log('zebra-debug');\n");
  fs.writeFileSync(
    path.join(base, ".touwa", "debug.json"),
    JSON.stringify({
      adapters: [
        {
          id: "zebra-adapter",
          command: "zebra-command",
          args: ["zebra-arg"],
          extensions: [".js"],
          launch: { zebra: "zebra-launch" },
        },
      ],
    }),
  );
  const manifest = {
    name: "debugexecutioninfo-ext",
    version: "1.0.0",
    apiVersion: "^1.43.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "debugexecutioninfo.all", title: "All" },
        { command: "debugexecutioninfo.execution", title: "Execution" },
        { command: "debugexecutioninfo.one", title: "One" },
        { command: "debugexecutioninfo.unknown", title: "Unknown" },
        { command: "debugexecutioninfo.format", title: "Format" },
        { command: "debugexecutioninfo.counts", title: "Counts" },
        { command: "debugexecutioninfo.self", title: "Self" },
        { command: "debugexecutioninfo.badLimit", title: "Bad Limit" },
        { command: "debugexecutioninfo.badCategory", title: "Bad Category" },
        { command: "debugexecutioninfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "debug.start", "debug.configurations", "workbench.debug",
      "workbench.debugExecutionInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.debug.registerDebugConfigurationProvider("node", {
        provideDebugConfigurations: () => [
          { name: "zebra debug", program: "main.js" },
        ],
      });
      touwa.commands.registerCommand("debugexecutioninfo.all", async () => touwa.debugExecutionInfo.getAll());
      touwa.commands.registerCommand("debugexecutioninfo.execution", async () => touwa.debugExecutionInfo.getAll({ category: "execution", maxResults: 2 }));
      touwa.commands.registerCommand("debugexecutioninfo.one", async () => touwa.debugExecutionInfo.get("adapter.launch"));
      touwa.commands.registerCommand("debugexecutioninfo.unknown", async () => touwa.debugExecutionInfo.get("adapter.unknown"));
      touwa.commands.registerCommand("debugexecutioninfo.format", async () => touwa.debugExecutionInfo.getFormat());
      touwa.commands.registerCommand("debugexecutioninfo.counts", async () => touwa.debugExecutionInfo.getCounts());
      touwa.commands.registerCommand("debugexecutioninfo.self", async () => touwa.debugExecutionInfo.getSelf());
      touwa.commands.registerCommand("debugexecutioninfo.badLimit", async () => touwa.debugExecutionInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("debugexecutioninfo.badCategory", async () => touwa.debugExecutionInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("debugexecutioninfo.badId", async () => touwa.debugExecutionInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.50.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 143, onNotification: () => {},
    services: {
      assertWorkspaceCurrent: ({ workspaceRoot }) => {
        assert.equal(workspaceRoot, base);
      },
    },
  });
  try {
    const provided = await listExtensionDebugConfigurations(143);
    assert.equal(provided.length, 1);
    const all = await invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "provider.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const timeout = all.rules.find((rule) => rule.id === "execution.timeout");
    assert.deepEqual(timeout.limits.map((limit) => [limit.name, limit.value]), [
      ["inspectorTimeoutMs", 10000],
      ["dapRequestTimeoutMs", 30000],
      ["initializedGraceMs", 3000],
      ["dapDisconnectTimeoutMs", 3000],
    ]);
    const execution = await invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.execution");
    assert.equal(execution.total, 4);
    assert.equal(execution.rules.length, 2);
    assert.equal(execution.truncated, true);
    const one = await invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.one");
    assert.equal(one.category, "adapter");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["launchKeys", 32],
      ["launchJsonChars", 8192],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "provider", "definition", "adapter", "execution", "state", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      provider: 3, definition: 4, adapter: 2, execution: 4,
      state: 2, access: 1,
    });
    assert.equal(counts.totalLimits, 32);
    assert.equal(counts.totalExamples, 7);
    const self = await invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canStartDebugging: true,
      canProvideConfigurations: true,
      canReadSession: true,
      providerCount: 1,
      providedConfigurationCount: 1,
      debugging: false,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 5,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "debugexecutioninfo-ext", "debugexecutioninfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "debugexecutioninfo-ext");
  }
});

test("debug execution info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodebugexecutioninfo-ext", version: "1.0.0", apiVersion: "^1.43.0", main: "main.js",
    contributes: { commands: [
      { command: "nodebugexecutioninfo.all", title: "All" },
      { command: "nodebugexecutioninfo.self", title: "Self" },
      { command: "nodebugexecutioninfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "debug.start", "debug.configurations", "workbench.taskExecutionInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nodebugexecutioninfo.all", async () => touwa.debugExecutionInfo.getAll());
      touwa.commands.registerCommand("nodebugexecutioninfo.self", async () => touwa.debugExecutionInfo.getSelf());
      touwa.commands.registerCommand("nodebugexecutioninfo.ok", async () => touwa.taskExecutionInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.50.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 144, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nodebugexecutioninfo-ext", "nodebugexecutioninfo.all"), /workbench\.debugExecutionInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nodebugexecutioninfo-ext", "nodebugexecutioninfo.self"), /workbench\.debugExecutionInfo/);
    const counts = await invokeExtensionCommand("user", "nodebugexecutioninfo-ext", "nodebugexecutioninfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nodebugexecutioninfo-ext");
  }
});

// 📝 ターミナル制限の情報（拡張API 1.44.0）。拡張のターミナル制限
// 📝 まわりの規則とこの拡張自身のターミナル状況の参照のみで、
// 📝 出力・入力や他の拡張の状態は返さず、制限も変更できないこと。
test("terminal info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "terminalinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.44.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "terminalinfo.all", title: "All" },
        { command: "terminalinfo.input", title: "Input" },
        { command: "terminalinfo.one", title: "One" },
        { command: "terminalinfo.unknown", title: "Unknown" },
        { command: "terminalinfo.format", title: "Format" },
        { command: "terminalinfo.counts", title: "Counts" },
        { command: "terminalinfo.self", title: "Self" },
        { command: "terminalinfo.badLimit", title: "Bad Limit" },
        { command: "terminalinfo.badCategory", title: "Bad Category" },
        { command: "terminalinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "terminal.create", "workbench.terminals",
      "workbench.terminalInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.window.createTerminal({ name: "zebra-terminal" });
      touwa.commands.registerCommand("terminalinfo.all", async () => touwa.terminalInfo.getAll());
      touwa.commands.registerCommand("terminalinfo.input", async () => touwa.terminalInfo.getAll({ category: "input", maxResults: 2 }));
      touwa.commands.registerCommand("terminalinfo.one", async () => touwa.terminalInfo.get("input.writeCaps"));
      touwa.commands.registerCommand("terminalinfo.unknown", async () => touwa.terminalInfo.get("input.unknown"));
      touwa.commands.registerCommand("terminalinfo.format", async () => touwa.terminalInfo.getFormat());
      touwa.commands.registerCommand("terminalinfo.counts", async () => touwa.terminalInfo.getCounts());
      touwa.commands.registerCommand("terminalinfo.self", async () => touwa.terminalInfo.getSelf());
      touwa.commands.registerCommand("terminalinfo.badLimit", async () => touwa.terminalInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("terminalinfo.badCategory", async () => touwa.terminalInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("terminalinfo.badId", async () => touwa.terminalInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.51.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 145, onNotification: () => {},
    services: {
      createTerminal: async () => ({ id: "zebra-id", shell: "sh", mode: "pipe" }),
      writeTerminal: () => true,
      disposeTerminal: () => true,
    },
  });
  try {
    const all = await invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "creation.count");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const input = await invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.input");
    assert.equal(input.total, 3);
    assert.equal(input.rules.length, 2);
    assert.equal(input.truncated, true);
    const one = await invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.one");
    assert.equal(one.category, "input");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["ptyWriteChars", 1000000],
      ["pipeWriteCharsTotal", 8000000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "creation", "shell", "input", "output", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      creation: 3, shell: 3, input: 3, output: 2,
      lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 19);
    assert.equal(counts.totalExamples, 5);
    const self = await invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canCreateTerminal: true,
      canReadTerminals: true,
      terminalCount: 1,
      ptyCount: 0,
      pipeCount: 1,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 4,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "terminalinfo-ext", "terminalinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "terminalinfo-ext");
  }
});

test("terminal info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noterminalinfo-ext", version: "1.0.0", apiVersion: "^1.44.0", main: "main.js",
    contributes: { commands: [
      { command: "noterminalinfo.all", title: "All" },
      { command: "noterminalinfo.self", title: "Self" },
      { command: "noterminalinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "terminal.create", "workbench.terminals", "workbench.debugExecutionInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noterminalinfo.all", async () => touwa.terminalInfo.getAll());
      touwa.commands.registerCommand("noterminalinfo.self", async () => touwa.terminalInfo.getSelf());
      touwa.commands.registerCommand("noterminalinfo.ok", async () => touwa.debugExecutionInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.51.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 146, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noterminalinfo-ext", "noterminalinfo.all"), /workbench\.terminalInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noterminalinfo-ext", "noterminalinfo.self"), /workbench\.terminalInfo/);
    const counts = await invokeExtensionCommand("user", "noterminalinfo-ext", "noterminalinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noterminalinfo-ext");
  }
});

// 📝 出力制限の情報（拡張API 1.45.0）。拡張の出力制限まわりの
// 📝 規則とこの拡張自身の出力状況の参照のみで、本文・チャンネル名や
// 📝 他の拡張の状態は返さず、制限も変更できないこと。
test("output info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "outputinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.45.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "outputinfo.all", title: "All" },
        { command: "outputinfo.writing", title: "Writing" },
        { command: "outputinfo.one", title: "One" },
        { command: "outputinfo.unknown", title: "Unknown" },
        { command: "outputinfo.format", title: "Format" },
        { command: "outputinfo.counts", title: "Counts" },
        { command: "outputinfo.self", title: "Self" },
        { command: "outputinfo.badLimit", title: "Bad Limit" },
        { command: "outputinfo.badCategory", title: "Bad Category" },
        { command: "outputinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "output", "workbench.outputInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      const channel = await touwa.window.createOutputChannel("zebra-channel");
      await channel.appendLine("zebra-body");
      await channel.show();
      touwa.commands.registerCommand("outputinfo.all", async () => touwa.outputInfo.getAll());
      touwa.commands.registerCommand("outputinfo.writing", async () => touwa.outputInfo.getAll({ category: "writing", maxResults: 2 }));
      touwa.commands.registerCommand("outputinfo.one", async () => touwa.outputInfo.get("retention.retained"));
      touwa.commands.registerCommand("outputinfo.unknown", async () => touwa.outputInfo.get("retention.unknown"));
      touwa.commands.registerCommand("outputinfo.format", async () => touwa.outputInfo.getFormat());
      touwa.commands.registerCommand("outputinfo.counts", async () => touwa.outputInfo.getCounts());
      touwa.commands.registerCommand("outputinfo.self", async () => touwa.outputInfo.getSelf());
      touwa.commands.registerCommand("outputinfo.badLimit", async () => touwa.outputInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("outputinfo.badCategory", async () => touwa.outputInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("outputinfo.badId", async () => touwa.outputInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.52.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 147, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "creation.count");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const writing = await invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.writing");
    assert.equal(writing.total, 3);
    assert.equal(writing.rules.length, 2);
    assert.equal(writing.truncated, true);
    const one = await invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.one");
    assert.equal(one.category, "retention");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["retainedChars", 50000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "creation", "writing", "retention", "display", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      creation: 3, writing: 3, retention: 3, display: 3,
      lifecycle: 2, access: 2,
    });
    assert.equal(counts.totalLimits, 7);
    assert.equal(counts.totalExamples, 0);
    const self = await invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canWriteOutput: true,
      channelCount: 1,
      visibleCount: 1,
      retainedChars: 11,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "outputinfo-ext", "outputinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "outputinfo-ext");
  }
});

test("output info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nooutputinfo-ext", version: "1.0.0", apiVersion: "^1.45.0", main: "main.js",
    contributes: { commands: [
      { command: "nooutputinfo.all", title: "All" },
      { command: "nooutputinfo.self", title: "Self" },
      { command: "nooutputinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "output", "workbench.terminalInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nooutputinfo.all", async () => touwa.outputInfo.getAll());
      touwa.commands.registerCommand("nooutputinfo.self", async () => touwa.outputInfo.getSelf());
      touwa.commands.registerCommand("nooutputinfo.ok", async () => touwa.terminalInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.52.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 148, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nooutputinfo-ext", "nooutputinfo.all"), /workbench\.outputInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nooutputinfo-ext", "nooutputinfo.self"), /workbench\.outputInfo/);
    const counts = await invokeExtensionCommand("user", "nooutputinfo-ext", "nooutputinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nooutputinfo-ext");
  }
});

// 📝 通知制限の情報（拡張API 1.46.0）。拡張の通知制限まわりの
// 📝 規則とこの拡張自身の通知状況の参照のみで、本文・ボタン表示名や
// 📝 他の拡張の状態は返さず、制限も変更できないこと。
test("notification info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "notificationinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.46.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "notificationinfo.all", title: "All" },
        { command: "notificationinfo.pending", title: "Pending" },
        { command: "notificationinfo.one", title: "One" },
        { command: "notificationinfo.unknown", title: "Unknown" },
        { command: "notificationinfo.format", title: "Format" },
        { command: "notificationinfo.counts", title: "Counts" },
        { command: "notificationinfo.self", title: "Self" },
        { command: "notificationinfo.badLimit", title: "Bad Limit" },
        { command: "notificationinfo.badCategory", title: "Bad Category" },
        { command: "notificationinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: ["commands", "notifications", "workbench.notificationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.window.showWarningMessage("zebra-body", { title: "zebra-action", command: "notificationinfo.all" });
      touwa.commands.registerCommand("notificationinfo.all", async () => touwa.notificationInfo.getAll());
      touwa.commands.registerCommand("notificationinfo.pending", async () => touwa.notificationInfo.getAll({ category: "pending", maxResults: 2 }));
      touwa.commands.registerCommand("notificationinfo.one", async () => touwa.notificationInfo.get("pending.timeout"));
      touwa.commands.registerCommand("notificationinfo.unknown", async () => touwa.notificationInfo.get("pending.unknown"));
      touwa.commands.registerCommand("notificationinfo.format", async () => touwa.notificationInfo.getFormat());
      touwa.commands.registerCommand("notificationinfo.counts", async () => touwa.notificationInfo.getCounts());
      touwa.commands.registerCommand("notificationinfo.self", async () => touwa.notificationInfo.getSelf());
      touwa.commands.registerCommand("notificationinfo.badLimit", async () => touwa.notificationInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("notificationinfo.badCategory", async () => touwa.notificationInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("notificationinfo.badId", async () => touwa.notificationInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.53.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 149, onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "message.body");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const pending = await invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.pending");
    assert.equal(pending.total, 3);
    assert.equal(pending.rules.length, 2);
    assert.equal(pending.truncated, true);
    const one = await invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.one");
    assert.equal(one.category, "pending");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["timeoutMs", 120000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "message", "actions", "pending", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      message: 3, actions: 3, pending: 3, delivery: 2,
      lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 7);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canNotify: true,
      pendingCount: 1,
      pendingActionCount: 1,
      registeredCommandCount: 10,
      declaredCommandCount: 10,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "notificationinfo-ext", "notificationinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "notificationinfo-ext");
  }
});

test("notification info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nonotificationinfo-ext", version: "1.0.0", apiVersion: "^1.46.0", main: "main.js",
    contributes: { commands: [
      { command: "nonotificationinfo.all", title: "All" },
      { command: "nonotificationinfo.self", title: "Self" },
      { command: "nonotificationinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "notifications", "workbench.outputInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nonotificationinfo.all", async () => touwa.notificationInfo.getAll());
      touwa.commands.registerCommand("nonotificationinfo.self", async () => touwa.notificationInfo.getSelf());
      touwa.commands.registerCommand("nonotificationinfo.ok", async () => touwa.outputInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.53.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 150, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nonotificationinfo-ext", "nonotificationinfo.all"), /workbench\.notificationInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nonotificationinfo-ext", "nonotificationinfo.self"), /workbench\.notificationInfo/);
    const counts = await invokeExtensionCommand("user", "nonotificationinfo-ext", "nonotificationinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nonotificationinfo-ext");
  }
});

// 📝 進捗制限の情報（拡張API 1.47.0）。拡張の進捗制限まわりの
// 📝 規則とこの拡張自身の進捗状況の参照のみで、タイトル・メッセージや
// 📝 他の拡張の状態は返さず、制限も変更できないこと。
test("progress info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "progressinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.47.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "progressinfo.all", title: "All" },
        { command: "progressinfo.reporting", title: "Reporting" },
        { command: "progressinfo.one", title: "One" },
        { command: "progressinfo.unknown", title: "Unknown" },
        { command: "progressinfo.format", title: "Format" },
        { command: "progressinfo.counts", title: "Counts" },
        { command: "progressinfo.self", title: "Self" },
        { command: "progressinfo.badLimit", title: "Bad Limit" },
        { command: "progressinfo.badCategory", title: "Bad Category" },
        { command: "progressinfo.badId", title: "Bad Id" },
        { command: "progressinfo.finish", title: "Finish" },
      ],
    },
    capabilities: ["commands", "progress", "workbench.progressInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      let finishProgress;
      const progressDone = new Promise((resolve) => { finishProgress = resolve; });
      const progressTask = touwa.window.withProgress(
        { title: "zebra-title", cancellable: true },
        async (progress) => {
          await progress.report({ message: "zebra-message", increment: 40 });
          await progressDone;
        },
      );
      touwa.commands.registerCommand("progressinfo.all", async () => touwa.progressInfo.getAll());
      touwa.commands.registerCommand("progressinfo.reporting", async () => touwa.progressInfo.getAll({ category: "reporting", maxResults: 2 }));
      touwa.commands.registerCommand("progressinfo.one", async () => touwa.progressInfo.get("creation.count"));
      touwa.commands.registerCommand("progressinfo.unknown", async () => touwa.progressInfo.get("creation.unknown"));
      touwa.commands.registerCommand("progressinfo.format", async () => touwa.progressInfo.getFormat());
      touwa.commands.registerCommand("progressinfo.counts", async () => touwa.progressInfo.getCounts());
      touwa.commands.registerCommand("progressinfo.self", async () => touwa.progressInfo.getSelf());
      touwa.commands.registerCommand("progressinfo.badLimit", async () => touwa.progressInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("progressinfo.badCategory", async () => touwa.progressInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("progressinfo.badId", async () => touwa.progressInfo.get(""));
      touwa.commands.registerCommand("progressinfo.finish", async () => { finishProgress(); await progressTask; return true; });
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.54.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 151, onProgress: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "creation.count");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const reporting = await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.reporting");
    assert.equal(reporting.total, 3);
    assert.equal(reporting.rules.length, 2);
    assert.equal(reporting.truncated, true);
    const one = await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.one");
    assert.equal(one.category, "creation");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["itemsPerExtension", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "creation", "reporting", "cancellation", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      creation: 3, reporting: 3, cancellation: 3, delivery: 2,
      lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 7);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canReportProgress: true,
      activeCount: 1,
      cancellableCount: 1,
      cancelledCount: 0,
      determinateCount: 1,
      registeredCommandCount: 11,
      declaredCommandCount: 11,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.badId"), /IDが不正/);
    assert.equal(await invokeExtensionCommand("user", "progressinfo-ext", "progressinfo.finish"), true);
  } finally {
    stopExtension("user", "progressinfo-ext");
  }
});

test("progress info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noprogressinfo-ext", version: "1.0.0", apiVersion: "^1.47.0", main: "main.js",
    contributes: { commands: [
      { command: "noprogressinfo.all", title: "All" },
      { command: "noprogressinfo.self", title: "Self" },
      { command: "noprogressinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "progress", "workbench.notificationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noprogressinfo.all", async () => touwa.progressInfo.getAll());
      touwa.commands.registerCommand("noprogressinfo.self", async () => touwa.progressInfo.getSelf());
      touwa.commands.registerCommand("noprogressinfo.ok", async () => touwa.notificationInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.54.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 152, onProgress: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noprogressinfo-ext", "noprogressinfo.all"), /workbench\.progressInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noprogressinfo-ext", "noprogressinfo.self"), /workbench\.progressInfo/);
    const counts = await invokeExtensionCommand("user", "noprogressinfo-ext", "noprogressinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noprogressinfo-ext");
  }
});

// 📝 クイックピック制限の情報（拡張API 1.48.0）。拡張のクイックピック制限
// 📝 まわりの規則とこの拡張自身のクイックピック状況の参照のみで、候補の
// 📝 表示文字列・valueや他の拡張の状態は返さず、制限も変更できないこと。
test("quickpick info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "quickpickinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.48.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "quickpickinfo.all", title: "All" },
        { command: "quickpickinfo.text", title: "Text" },
        { command: "quickpickinfo.one", title: "One" },
        { command: "quickpickinfo.unknown", title: "Unknown" },
        { command: "quickpickinfo.format", title: "Format" },
        { command: "quickpickinfo.counts", title: "Counts" },
        { command: "quickpickinfo.self", title: "Self" },
        { command: "quickpickinfo.badLimit", title: "Bad Limit" },
        { command: "quickpickinfo.badCategory", title: "Bad Category" },
        { command: "quickpickinfo.badId", title: "Bad Id" },
        { command: "quickpickinfo.show", title: "Show" },
      ],
    },
    capabilities: ["commands", "quickpick", "workbench.quickPickInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("quickpickinfo.all", async () => touwa.quickPickInfo.getAll());
      touwa.commands.registerCommand("quickpickinfo.text", async () => touwa.quickPickInfo.getAll({ category: "text", maxResults: 2 }));
      touwa.commands.registerCommand("quickpickinfo.one", async () => touwa.quickPickInfo.get("items.count"));
      touwa.commands.registerCommand("quickpickinfo.unknown", async () => touwa.quickPickInfo.get("items.unknown"));
      touwa.commands.registerCommand("quickpickinfo.format", async () => touwa.quickPickInfo.getFormat());
      touwa.commands.registerCommand("quickpickinfo.counts", async () => touwa.quickPickInfo.getCounts());
      touwa.commands.registerCommand("quickpickinfo.self", async () => touwa.quickPickInfo.getSelf());
      touwa.commands.registerCommand("quickpickinfo.badLimit", async () => touwa.quickPickInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("quickpickinfo.badCategory", async () => touwa.quickPickInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("quickpickinfo.badId", async () => touwa.quickPickInfo.get(""));
      touwa.commands.registerCommand("quickpickinfo.show", async () => {
        touwa.window.showQuickPick(
          [
            { label: "zebra-label", value: "zebra-value" },
            { label: "other-label", value: 2 },
          ],
          { canPickMany: true, placeHolder: "zebra-placeholder" },
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
        return true;
      });
    };`);
  const requests = [];
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.55.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 161,
    onQuickPick: (request) => requests.push(request),
  });
  try {
    const all = await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "items.count");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const text = await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.text");
    assert.equal(text.total, 3);
    assert.equal(text.rules.length, 2);
    assert.equal(text.truncated, true);
    const one = await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.one");
    assert.equal(one.category, "items");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["items", 200],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "items", "text", "selection", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      items: 3, text: 3, selection: 3, delivery: 2,
      lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 10);
    assert.equal(counts.totalExamples, 2);
    assert.equal(await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.show"), true);
    const self = await invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canShowQuickPick: true,
      pendingCount: 1,
      pendingItemCount: 2,
      canPickMany: true,
      registeredCommandCount: 11,
      declaredCommandCount: 11,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "quickpickinfo-ext", "quickpickinfo.badId"), /IDが不正/);
    const request = requests.find((item) => item !== null);
    assert.equal(resolveQuickPick(161, request.requestId, [0]), true);
  } finally {
    stopExtension("user", "quickpickinfo-ext");
  }
});

test("quickpick info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noquickpickinfo-ext", version: "1.0.0", apiVersion: "^1.48.0", main: "main.js",
    contributes: { commands: [
      { command: "noquickpickinfo.all", title: "All" },
      { command: "noquickpickinfo.self", title: "Self" },
      { command: "noquickpickinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "quickpick", "workbench.progressInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noquickpickinfo.all", async () => touwa.quickPickInfo.getAll());
      touwa.commands.registerCommand("noquickpickinfo.self", async () => touwa.quickPickInfo.getSelf());
      touwa.commands.registerCommand("noquickpickinfo.ok", async () => touwa.progressInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.55.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 162, onQuickPick: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noquickpickinfo-ext", "noquickpickinfo.all"), /workbench\.quickPickInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noquickpickinfo-ext", "noquickpickinfo.self"), /workbench\.quickPickInfo/);
    const counts = await invokeExtensionCommand("user", "noquickpickinfo-ext", "noquickpickinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noquickpickinfo-ext");
  }
});

// 📝 入力ボックス制限の情報（拡張API 1.49.0）。拡張の入力ボックス制限
// 📝 まわりの規則とこの拡張自身の入力ボックス状況の参照のみで、初期値・
// 📝 入力結果や他の拡張の状態は返さず、制限も変更できないこと。
test("inputbox info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "inputboxinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.49.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "inputboxinfo.all", title: "All" },
        { command: "inputboxinfo.result", title: "Result" },
        { command: "inputboxinfo.one", title: "One" },
        { command: "inputboxinfo.unknown", title: "Unknown" },
        { command: "inputboxinfo.format", title: "Format" },
        { command: "inputboxinfo.counts", title: "Counts" },
        { command: "inputboxinfo.self", title: "Self" },
        { command: "inputboxinfo.badLimit", title: "Bad Limit" },
        { command: "inputboxinfo.badCategory", title: "Bad Category" },
        { command: "inputboxinfo.badId", title: "Bad Id" },
        { command: "inputboxinfo.show", title: "Show" },
      ],
    },
    capabilities: ["commands", "inputbox", "workbench.inputBoxInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("inputboxinfo.all", async () => touwa.inputBoxInfo.getAll());
      touwa.commands.registerCommand("inputboxinfo.result", async () => touwa.inputBoxInfo.getAll({ category: "result", maxResults: 2 }));
      touwa.commands.registerCommand("inputboxinfo.one", async () => touwa.inputBoxInfo.get("result.chars"));
      touwa.commands.registerCommand("inputboxinfo.unknown", async () => touwa.inputBoxInfo.get("result.unknown"));
      touwa.commands.registerCommand("inputboxinfo.format", async () => touwa.inputBoxInfo.getFormat());
      touwa.commands.registerCommand("inputboxinfo.counts", async () => touwa.inputBoxInfo.getCounts());
      touwa.commands.registerCommand("inputboxinfo.self", async () => touwa.inputBoxInfo.getSelf());
      touwa.commands.registerCommand("inputboxinfo.badLimit", async () => touwa.inputBoxInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("inputboxinfo.badCategory", async () => touwa.inputBoxInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("inputboxinfo.badId", async () => touwa.inputBoxInfo.get(""));
      touwa.commands.registerCommand("inputboxinfo.show", async () => {
        touwa.window.showInputBox({
          prompt: "zebra-prompt",
          placeHolder: "zebra-placeholder",
          value: "zebra-initial",
          password: true,
        });
        await new Promise((resolve) => setTimeout(resolve, 50));
        return true;
      });
    };`);
  const requests = [];
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.56.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 163,
    onInputBox: (request) => requests.push(request),
  });
  try {
    const all = await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "prompt.text");
    assert.equal(all.rules.at(-1).id, "access.unavailable");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const result = await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.result");
    assert.equal(result.total, 3);
    assert.equal(result.rules.length, 2);
    assert.equal(result.truncated, true);
    const one = await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.one");
    assert.equal(one.category, "result");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["resultChars", 4096],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "prompt", "password", "result", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      prompt: 3, password: 2, result: 3, delivery: 2,
      lifecycle: 3, access: 3,
    });
    assert.equal(counts.totalLimits, 8);
    assert.equal(counts.totalExamples, 4);
    assert.equal(await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.show"), true);
    const self = await invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canShowInputBox: true,
      pendingCount: 1,
      pendingPassword: true,
      registeredCommandCount: 11,
      declaredCommandCount: 11,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "inputboxinfo-ext", "inputboxinfo.badId"), /IDが不正/);
    const request = requests.find((item) => item !== null);
    assert.equal(resolveInputBox(163, request.requestId, null), true);
  } finally {
    stopExtension("user", "inputboxinfo-ext");
  }
});

test("inputbox info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noinputboxinfo-ext", version: "1.0.0", apiVersion: "^1.49.0", main: "main.js",
    contributes: { commands: [
      { command: "noinputboxinfo.all", title: "All" },
      { command: "noinputboxinfo.self", title: "Self" },
      { command: "noinputboxinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "inputbox", "workbench.quickPickInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noinputboxinfo.all", async () => touwa.inputBoxInfo.getAll());
      touwa.commands.registerCommand("noinputboxinfo.self", async () => touwa.inputBoxInfo.getSelf());
      touwa.commands.registerCommand("noinputboxinfo.ok", async () => touwa.quickPickInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.56.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 164, onInputBox: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noinputboxinfo-ext", "noinputboxinfo.all"), /workbench\.inputBoxInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noinputboxinfo-ext", "noinputboxinfo.self"), /workbench\.inputBoxInfo/);
    const counts = await invokeExtensionCommand("user", "noinputboxinfo-ext", "noinputboxinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noinputboxinfo-ext");
  }
});

// 📝 ステータスバー制限の情報（拡張API 1.50.0）。拡張のステータスバー制限
// 📝 まわりの規則とこの拡張自身のステータスバー状況の参照のみで、表示
// 📝 文字列・ツールチップ・コマンド名や他の拡張の状態は返さず、制限も
// 📝 変更できないこと。
test("statusbar info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "statusbarinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.50.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "statusbarinfo.all", title: "All" },
        { command: "statusbarinfo.command", title: "Command" },
        { command: "statusbarinfo.one", title: "One" },
        { command: "statusbarinfo.unknown", title: "Unknown" },
        { command: "statusbarinfo.format", title: "Format" },
        { command: "statusbarinfo.counts", title: "Counts" },
        { command: "statusbarinfo.self", title: "Self" },
        { command: "statusbarinfo.badLimit", title: "Bad Limit" },
        { command: "statusbarinfo.badCategory", title: "Bad Category" },
        { command: "statusbarinfo.badId", title: "Bad Id" },
        { command: "statusbarinfo.create", title: "Create" },
        { command: "statusbarinfo.action", title: "Action" },
      ],
    },
    capabilities: ["commands", "statusbar", "workbench.statusBarInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("statusbarinfo.all", async () => touwa.statusBarInfo.getAll());
      touwa.commands.registerCommand("statusbarinfo.command", async () => touwa.statusBarInfo.getAll({ category: "command", maxResults: 2 }));
      touwa.commands.registerCommand("statusbarinfo.one", async () => touwa.statusBarInfo.get("item.count"));
      touwa.commands.registerCommand("statusbarinfo.unknown", async () => touwa.statusBarInfo.get("item.unknown"));
      touwa.commands.registerCommand("statusbarinfo.format", async () => touwa.statusBarInfo.getFormat());
      touwa.commands.registerCommand("statusbarinfo.counts", async () => touwa.statusBarInfo.getCounts());
      touwa.commands.registerCommand("statusbarinfo.self", async () => touwa.statusBarInfo.getSelf());
      touwa.commands.registerCommand("statusbarinfo.badLimit", async () => touwa.statusBarInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("statusbarinfo.badCategory", async () => touwa.statusBarInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("statusbarinfo.badId", async () => touwa.statusBarInfo.get(""));
      touwa.commands.registerCommand("statusbarinfo.create", async () => {
        await touwa.window.createStatusBarItem({
          text: "zebra-text",
          tooltip: "zebra-tooltip",
          command: "statusbarinfo.action",
        });
        const hidden = await touwa.window.createStatusBarItem({
          text: "zebra-hidden",
        });
        await hidden.hide();
        await touwa.window.createStatusBarItem({ text: "zebra-plain" });
        return true;
      });
      touwa.commands.registerCommand("statusbarinfo.action", async () => true);
    };`);
  const changes = [];
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.57.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 165,
    onStatusBarChange: (change) => changes.push(change),
  });
  try {
    const all = await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "item.count");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const command = await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.command");
    assert.equal(command.total, 3);
    assert.equal(command.rules.length, 2);
    assert.equal(command.truncated, true);
    const one = await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.one");
    assert.equal(one.category, "item");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["itemsPerExtension", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "item", "text", "command", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      item: 3, text: 3, command: 3, delivery: 2,
      lifecycle: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 6);
    assert.equal(counts.totalExamples, 4);
    assert.equal(await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.create"), true);
    assert.equal(changes.at(-1).items.length, 3);
    const self = await invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canCreateStatusBarItem: true,
      itemCount: 3,
      visibleCount: 2,
      commandItemCount: 1,
      registeredCommandCount: 12,
      declaredCommandCount: 12,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes("statusbarinfo.action"), false);
    await assert.rejects(invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "statusbarinfo-ext", "statusbarinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "statusbarinfo-ext");
  }
});

test("statusbar info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nostatusbarinfo-ext", version: "1.0.0", apiVersion: "^1.50.0", main: "main.js",
    contributes: { commands: [
      { command: "nostatusbarinfo.all", title: "All" },
      { command: "nostatusbarinfo.self", title: "Self" },
      { command: "nostatusbarinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "statusbar", "workbench.inputBoxInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nostatusbarinfo.all", async () => touwa.statusBarInfo.getAll());
      touwa.commands.registerCommand("nostatusbarinfo.self", async () => touwa.statusBarInfo.getSelf());
      touwa.commands.registerCommand("nostatusbarinfo.ok", async () => touwa.inputBoxInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.57.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 166, onStatusBarChange: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nostatusbarinfo-ext", "nostatusbarinfo.all"), /workbench\.statusBarInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nostatusbarinfo-ext", "nostatusbarinfo.self"), /workbench\.statusBarInfo/);
    const counts = await invokeExtensionCommand("user", "nostatusbarinfo-ext", "nostatusbarinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nostatusbarinfo-ext");
  }
});

// 📝 ツリービュー制限の情報（拡張API 1.51.0）。拡張のツリービュー制限
// 📝 まわりの規則とこの拡張自身のツリービュー状況の参照のみで、
// 📝 タイトル・ラベル・説明・ツールチップ・コマンド名・引数や他の
// 📝 拡張の状態は返さず、制限も変更できないこと。
test("treeview info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "treeviewinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.51.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "treeviewinfo.all", title: "All" },
        { command: "treeviewinfo.command", title: "Command" },
        { command: "treeviewinfo.one", title: "One" },
        { command: "treeviewinfo.unknown", title: "Unknown" },
        { command: "treeviewinfo.format", title: "Format" },
        { command: "treeviewinfo.counts", title: "Counts" },
        { command: "treeviewinfo.self", title: "Self" },
        { command: "treeviewinfo.badLimit", title: "Bad Limit" },
        { command: "treeviewinfo.badCategory", title: "Bad Category" },
        { command: "treeviewinfo.badId", title: "Bad Id" },
        { command: "treeviewinfo.create", title: "Create" },
        { command: "treeviewinfo.action", title: "Action" },
      ],
    },
    capabilities: ["commands", "treeview", "workbench.treeViewInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("treeviewinfo.all", async () => touwa.treeViewInfo.getAll());
      touwa.commands.registerCommand("treeviewinfo.command", async () => touwa.treeViewInfo.getAll({ category: "command", maxResults: 2 }));
      touwa.commands.registerCommand("treeviewinfo.one", async () => touwa.treeViewInfo.get("item.count"));
      touwa.commands.registerCommand("treeviewinfo.unknown", async () => touwa.treeViewInfo.get("item.unknown"));
      touwa.commands.registerCommand("treeviewinfo.format", async () => touwa.treeViewInfo.getFormat());
      touwa.commands.registerCommand("treeviewinfo.counts", async () => touwa.treeViewInfo.getCounts());
      touwa.commands.registerCommand("treeviewinfo.self", async () => touwa.treeViewInfo.getSelf());
      touwa.commands.registerCommand("treeviewinfo.badLimit", async () => touwa.treeViewInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("treeviewinfo.badCategory", async () => touwa.treeViewInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("treeviewinfo.badId", async () => touwa.treeViewInfo.get(""));
      touwa.commands.registerCommand("treeviewinfo.create", async () => {
        await touwa.window.createTreeView({
          title: "zebra-title",
          items: [
            {
              label: "zebra-parent",
              description: "zebra-description",
              tooltip: "zebra-tooltip",
              expanded: true,
              command: "treeviewinfo.action",
              commandArgs: ["zebra-arg"],
              children: [{ label: "zebra-child" }],
            },
            { label: "zebra-plain" },
          ],
        });
        const hidden = await touwa.window.createTreeView({
          title: "zebra-hidden",
          items: [{ label: "zebra-hidden-item" }],
        });
        await hidden.hide();
        return true;
      });
      touwa.commands.registerCommand("treeviewinfo.action", async () => true);
    };`);
  const changes = [];
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.58.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 167,
    onTreeViewChange: (change) => changes.push(change),
  });
  try {
    const all = await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "view.count");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const command = await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.command");
    assert.equal(command.total, 3);
    assert.equal(command.rules.length, 2);
    assert.equal(command.truncated, true);
    const one = await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.one");
    assert.equal(one.category, "item");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["items", 500],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "view", "item", "command", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      view: 3, item: 3, command: 3, delivery: 2,
      lifecycle: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 11);
    assert.equal(counts.totalExamples, 4);
    assert.equal(await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.create"), true);
    assert.equal(changes.at(-1).views.length, 2);
    const self = await invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.self");
    assert.deepEqual(self, {
      scope: "user",
      ready: true,
      running: true,
      hasWorkspace: true,
      canCreateTreeView: true,
      viewCount: 2,
      visibleCount: 1,
      totalItemCount: 4,
      commandItemCount: 1,
      maxDepth: 2,
      registeredCommandCount: 12,
      declaredCommandCount: 12,
      capabilityCount: 3,
    });
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes("treeviewinfo.action"), false);
    await assert.rejects(invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "treeviewinfo-ext", "treeviewinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "treeviewinfo-ext");
  }
});

test("treeview info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notreeviewinfo-ext", version: "1.0.0", apiVersion: "^1.51.0", main: "main.js",
    contributes: { commands: [
      { command: "notreeviewinfo.all", title: "All" },
      { command: "notreeviewinfo.self", title: "Self" },
      { command: "notreeviewinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "treeview", "workbench.statusBarInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notreeviewinfo.all", async () => touwa.treeViewInfo.getAll());
      touwa.commands.registerCommand("notreeviewinfo.self", async () => touwa.treeViewInfo.getSelf());
      touwa.commands.registerCommand("notreeviewinfo.ok", async () => touwa.statusBarInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.58.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 168, onTreeViewChange: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notreeviewinfo-ext", "notreeviewinfo.all"), /workbench\.treeViewInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notreeviewinfo-ext", "notreeviewinfo.self"), /workbench\.treeViewInfo/);
    const counts = await invokeExtensionCommand("user", "notreeviewinfo-ext", "notreeviewinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "notreeviewinfo-ext");
  }
});

// 📝 Webview 制限の情報（拡張API 1.52.0）。拡張の Webview 制限
// 📝 まわりの規則とこの拡張自身の Webview 状況の参照のみで、
// 📝 タイトル・HTML・メッセージ本文や他の拡張の状態は返さず、
// 📝 制限も変更できないこと。
test("webview info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "webviewinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.52.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "webviewinfo.all", title: "All" },
        { command: "webviewinfo.message", title: "Message" },
        { command: "webviewinfo.one", title: "One" },
        { command: "webviewinfo.unknown", title: "Unknown" },
        { command: "webviewinfo.format", title: "Format" },
        { command: "webviewinfo.counts", title: "Counts" },
        { command: "webviewinfo.self", title: "Self" },
        { command: "webviewinfo.badLimit", title: "Bad Limit" },
        { command: "webviewinfo.badCategory", title: "Bad Category" },
        { command: "webviewinfo.badId", title: "Bad Id" },
        { command: "webviewinfo.create", title: "Create" },
      ],
    },
    capabilities: ["commands", "webview", "workbench.webviewInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("webviewinfo.all", async () => touwa.webviewInfo.getAll());
      touwa.commands.registerCommand("webviewinfo.message", async () => touwa.webviewInfo.getAll({ category: "message", maxResults: 2 }));
      touwa.commands.registerCommand("webviewinfo.one", async () => touwa.webviewInfo.get("message.size"));
      touwa.commands.registerCommand("webviewinfo.unknown", async () => touwa.webviewInfo.get("message.unknown"));
      touwa.commands.registerCommand("webviewinfo.format", async () => touwa.webviewInfo.getFormat());
      touwa.commands.registerCommand("webviewinfo.counts", async () => touwa.webviewInfo.getCounts());
      touwa.commands.registerCommand("webviewinfo.self", async () => touwa.webviewInfo.getSelf());
      touwa.commands.registerCommand("webviewinfo.badLimit", async () => touwa.webviewInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("webviewinfo.badCategory", async () => touwa.webviewInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("webviewinfo.badId", async () => touwa.webviewInfo.get(""));
      touwa.commands.registerCommand("webviewinfo.create", async () => {
        await touwa.window.createWebviewPanel({
          title: "zebra-title",
          html: "<p>zebra-html</p>",
        });
        const hidden = await touwa.window.createWebviewPanel({
          title: "zebra-hidden",
          html: "<p>zebra-hidden-html</p>",
        });
        await hidden.hide();
        return true;
      });
    };`);
  const changes = [];
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.58.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 169,
    onWebviewChange: (change) => changes.push(change),
  });
  try {
    const all = await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "panel.count");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const message = await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.message");
    assert.equal(message.total, 3);
    assert.equal(message.rules.length, 2);
    assert.equal(message.truncated, true);
    const one = await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.one");
    assert.equal(one.category, "message");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["messageChars", 65536],
      ["messageDepth", 8],
      ["messageKeys", 256],
      ["messageKeyChars", 256],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "panel", "document", "message", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      panel: 3, document: 3, message: 3, delivery: 2,
      lifecycle: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 11);
    assert.equal(counts.totalExamples, 2);
    assert.equal(await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.create"), true);
    assert.equal(changes.at(-1).panels.length, 2);
    const self = await invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace", "canCreateWebviewPanel",
      "panelCount", "visibleCount", "totalDocumentChars",
      "registeredCommandCount", "declaredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canCreateWebviewPanel, true);
    assert.equal(self.panelCount, 2);
    assert.equal(self.visibleCount, 1);
    assert.equal(self.totalDocumentChars > 0, true);
    assert.equal(self.registeredCommandCount, 11);
    assert.equal(self.declaredCommandCount, 11);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "webviewinfo-ext", "webviewinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "webviewinfo-ext");
  }
});

test("webview info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nowebviewinfo-ext", version: "1.0.0", apiVersion: "^1.52.0", main: "main.js",
    contributes: { commands: [
      { command: "nowebviewinfo.all", title: "All" },
      { command: "nowebviewinfo.self", title: "Self" },
      { command: "nowebviewinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "webview", "workbench.treeViewInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nowebviewinfo.all", async () => touwa.webviewInfo.getAll());
      touwa.commands.registerCommand("nowebviewinfo.self", async () => touwa.webviewInfo.getSelf());
      touwa.commands.registerCommand("nowebviewinfo.ok", async () => touwa.treeViewInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.58.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 170, onWebviewChange: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nowebviewinfo-ext", "nowebviewinfo.all"), /workbench\.webviewInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nowebviewinfo-ext", "nowebviewinfo.self"), /workbench\.webviewInfo/);
    const counts = await invokeExtensionCommand("user", "nowebviewinfo-ext", "nowebviewinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nowebviewinfo-ext");
  }
});

// 📝 設定・シークレット制限の情報（拡張API 1.53.0）。拡張の設定・
// 📝 シークレット制限まわりの規則とこの拡張自身の状況の参照のみで、
// 📝 設定値・シークレット値・キーや他の拡張の状態は返さず、
// 📝 制限も変更できないこと。
test("configuration secrets info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "configsecretsinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.53.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "configsecretsinfo.all", title: "All" },
        { command: "configsecretsinfo.secrets", title: "Secrets" },
        { command: "configsecretsinfo.one", title: "One" },
        { command: "configsecretsinfo.unknown", title: "Unknown" },
        { command: "configsecretsinfo.format", title: "Format" },
        { command: "configsecretsinfo.counts", title: "Counts" },
        { command: "configsecretsinfo.self", title: "Self" },
        { command: "configsecretsinfo.badLimit", title: "Bad Limit" },
        { command: "configsecretsinfo.badCategory", title: "Bad Category" },
        { command: "configsecretsinfo.badId", title: "Bad Id" },
        { command: "configsecretsinfo.write", title: "Write" },
      ],
    },
    capabilities: [
      "commands",
      "configuration",
      "secrets",
      "workbench.configurationSecretsInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("configsecretsinfo.all", async () => touwa.configurationSecretsInfo.getAll());
      touwa.commands.registerCommand("configsecretsinfo.secrets", async () => touwa.configurationSecretsInfo.getAll({ category: "secrets", maxResults: 2 }));
      touwa.commands.registerCommand("configsecretsinfo.one", async () => touwa.configurationSecretsInfo.get("key.entries"));
      touwa.commands.registerCommand("configsecretsinfo.unknown", async () => touwa.configurationSecretsInfo.get("key.unknown"));
      touwa.commands.registerCommand("configsecretsinfo.format", async () => touwa.configurationSecretsInfo.getFormat());
      touwa.commands.registerCommand("configsecretsinfo.counts", async () => touwa.configurationSecretsInfo.getCounts());
      touwa.commands.registerCommand("configsecretsinfo.self", async () => touwa.configurationSecretsInfo.getSelf());
      touwa.commands.registerCommand("configsecretsinfo.badLimit", async () => touwa.configurationSecretsInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("configsecretsinfo.badCategory", async () => touwa.configurationSecretsInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("configsecretsinfo.badId", async () => touwa.configurationSecretsInfo.get(""));
      touwa.commands.registerCommand("configsecretsinfo.write", async () => {
        const config = touwa.workspace.getConfiguration("zebra");
        await config.update("label", "zebra-config-value");
        await config.update("count", 3);
        await touwa.secrets.store("zebra-token", "zebra-secret-value");
        return true;
      });
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.60.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 171,
    onNotification: () => {},
    storage: createExtensionStorage({
      directory: path.join(base, "storage"),
      cipher: fakeCipher(),
    }),
  });
  try {
    const all = await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "configuration.section");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const secrets = await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.secrets");
    assert.equal(secrets.total, 4);
    assert.equal(secrets.rules.length, 2);
    assert.equal(secrets.truncated, true);
    const one = await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.one");
    assert.equal(one.category, "key");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["configurationEntries", 256],
      ["secretEntries", 64],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "configuration", "secrets", "value", "key", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      configuration: 4, secrets: 4, value: 3, key: 2,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 12);
    assert.equal(counts.totalExamples, 2);
    assert.equal(await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.write"), true);
    const self = await invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace", "canUseConfiguration",
      "canUseSecrets", "storageAvailable", "cipherAvailable",
      "configurationCount", "secretCount", "registeredCommandCount",
      "declaredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseConfiguration, true);
    assert.equal(self.canUseSecrets, true);
    assert.equal(self.storageAvailable, true);
    assert.equal(self.cipherAvailable, true);
    assert.equal(self.configurationCount, 2);
    assert.equal(self.secretCount, 1);
    assert.equal(self.registeredCommandCount, 11);
    assert.equal(self.declaredCommandCount, 11);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "configsecretsinfo-ext", "configsecretsinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "configsecretsinfo-ext");
  }
});

test("configuration secrets info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noconfigsecretsinfo-ext", version: "1.0.0", apiVersion: "^1.53.0", main: "main.js",
    contributes: { commands: [
      { command: "noconfigsecretsinfo.all", title: "All" },
      { command: "noconfigsecretsinfo.self", title: "Self" },
      { command: "noconfigsecretsinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "configuration", "secrets", "workbench.webviewInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noconfigsecretsinfo.all", async () => touwa.configurationSecretsInfo.getAll());
      touwa.commands.registerCommand("noconfigsecretsinfo.self", async () => touwa.configurationSecretsInfo.getSelf());
      touwa.commands.registerCommand("noconfigsecretsinfo.ok", async () => touwa.webviewInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.60.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 172, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noconfigsecretsinfo-ext", "noconfigsecretsinfo.all"), /workbench\.configurationSecretsInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noconfigsecretsinfo-ext", "noconfigsecretsinfo.self"), /workbench\.configurationSecretsInfo/);
    const counts = await invokeExtensionCommand("user", "noconfigsecretsinfo-ext", "noconfigsecretsinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noconfigsecretsinfo-ext");
  }
});

// 📝 コマンド制限の情報（拡張API 1.54.0）。拡張のコマンド制限まわりの
// 📝 規則とこの拡張自身の状況の参照のみで、コマンドID・表示名・
// 📝 引数の値や他の拡張の状態は返さず、制限も変更できないこと。
test("command info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "commandinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.54.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "commandinfo.all", title: "All" },
        { command: "commandinfo.execution", title: "Execution" },
        { command: "commandinfo.one", title: "One" },
        { command: "commandinfo.unknown", title: "Unknown" },
        { command: "commandinfo.format", title: "Format" },
        { command: "commandinfo.counts", title: "Counts" },
        { command: "commandinfo.self", title: "Self" },
        { command: "commandinfo.badLimit", title: "Bad Limit" },
        { command: "commandinfo.badCategory", title: "Bad Category" },
        { command: "commandinfo.badId", title: "Bad Id" },
        { command: "commandinfo.zebra", title: "Zebra" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.commands",
      "workbench.commandInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("commandinfo.all", async () => touwa.commandInfo.getAll());
      touwa.commands.registerCommand("commandinfo.execution", async () => touwa.commandInfo.getAll({ category: "execution", maxResults: 2 }));
      touwa.commands.registerCommand("commandinfo.one", async () => touwa.commandInfo.get("execution.workbench"));
      touwa.commands.registerCommand("commandinfo.unknown", async () => touwa.commandInfo.get("execution.unknown"));
      touwa.commands.registerCommand("commandinfo.format", async () => touwa.commandInfo.getFormat());
      touwa.commands.registerCommand("commandinfo.counts", async () => touwa.commandInfo.getCounts());
      touwa.commands.registerCommand("commandinfo.self", async () => touwa.commandInfo.getSelf());
      touwa.commands.registerCommand("commandinfo.badLimit", async () => touwa.commandInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("commandinfo.badCategory", async () => touwa.commandInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("commandinfo.badId", async () => touwa.commandInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.61.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 173,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "declaration.manifest");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const execution = await invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.execution");
    assert.equal(execution.total, 4);
    assert.equal(execution.rules.length, 2);
    assert.equal(execution.truncated, true);
    const one = await invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.one");
    assert.equal(one.category, "execution");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["workbenchCommands", 13],
      ["workbenchCommandIdChars", 64],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "declaration", "registration", "execution", "arguments",
      "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      declaration: 3, registration: 3, execution: 4, arguments: 3,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 12);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace", "canRegisterCommands",
      "canExecuteWorkbenchCommands", "declaredCommandCount",
      "registeredCommandCount", "unregisteredCommandCount",
      "workbenchCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canRegisterCommands, true);
    assert.equal(self.canExecuteWorkbenchCommands, true);
    assert.equal(self.declaredCommandCount, 11);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.unregisteredCommandCount, 1);
    assert.equal(self.workbenchCommandCount, 13);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes("commandinfo."), false);
    await assert.rejects(invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "commandinfo-ext", "commandinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "commandinfo-ext");
  }
});

test("command info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nocommandinfo-ext", version: "1.0.0", apiVersion: "^1.54.0", main: "main.js",
    contributes: { commands: [
      { command: "nocommandinfo.all", title: "All" },
      { command: "nocommandinfo.self", title: "Self" },
      { command: "nocommandinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.commands", "workbench.configurationSecretsInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nocommandinfo.all", async () => touwa.commandInfo.getAll());
      touwa.commands.registerCommand("nocommandinfo.self", async () => touwa.commandInfo.getSelf());
      touwa.commands.registerCommand("nocommandinfo.ok", async () => touwa.configurationSecretsInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.61.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 174, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nocommandinfo-ext", "nocommandinfo.all"), /workbench\.commandInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nocommandinfo-ext", "nocommandinfo.self"), /workbench\.commandInfo/);
    const counts = await invokeExtensionCommand("user", "nocommandinfo-ext", "nocommandinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nocommandinfo-ext");
  }
});

// 📝 キーバインド・スニペット制限の情報（拡張API 1.55.0）。拡張の
// 📝 キーバインド・スニペット制限まわりの規則とこの拡張自身の登録状況の
// 📝 参照のみで、キー・引数の値・prefix・本文や他の拡張の状態は返さず、
// 📝 制限も変更できないこと。
test("keybinding snippet info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "ksinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.55.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "ksinfo.all", title: "All" },
        { command: "ksinfo.snippet", title: "Snippet" },
        { command: "ksinfo.one", title: "One" },
        { command: "ksinfo.unknown", title: "Unknown" },
        { command: "ksinfo.format", title: "Format" },
        { command: "ksinfo.counts", title: "Counts" },
        { command: "ksinfo.self", title: "Self" },
        { command: "ksinfo.badLimit", title: "Bad Limit" },
        { command: "ksinfo.badCategory", title: "Bad Category" },
        { command: "ksinfo.badId", title: "Bad Id" },
        { command: "ksinfo.zebra", title: "Zebra" },
      ],
    },
    capabilities: [
      "commands",
      "keybindings",
      "snippets",
      "workbench.keybindingSnippetInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("ksinfo.all", async () => touwa.keybindingSnippetInfo.getAll());
      touwa.commands.registerCommand("ksinfo.snippet", async () => touwa.keybindingSnippetInfo.getAll({ category: "snippet", maxResults: 2 }));
      touwa.commands.registerCommand("ksinfo.one", async () => touwa.keybindingSnippetInfo.get("registration.counts"));
      touwa.commands.registerCommand("ksinfo.unknown", async () => touwa.keybindingSnippetInfo.get("snippet.unknown"));
      touwa.commands.registerCommand("ksinfo.format", async () => touwa.keybindingSnippetInfo.getFormat());
      touwa.commands.registerCommand("ksinfo.counts", async () => touwa.keybindingSnippetInfo.getCounts());
      touwa.commands.registerCommand("ksinfo.self", async () => touwa.keybindingSnippetInfo.getSelf());
      touwa.commands.registerCommand("ksinfo.badLimit", async () => touwa.keybindingSnippetInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("ksinfo.badCategory", async () => touwa.keybindingSnippetInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("ksinfo.badId", async () => touwa.keybindingSnippetInfo.get(""));
      await touwa.commands.registerKeybindings([
        { key: "ctrl+shift+k", command: "ksinfo.zebra", args: ["zebra-arg"] },
      ]);
      await touwa.languages.registerSnippets("typescript", [
        { label: "Zebra", prefix: "zebra", body: "zebra-body $1" },
      ]);
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.62.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 175,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "keybinding.key");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const snippet = await invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.snippet");
    assert.equal(snippet.total, 4);
    assert.equal(snippet.rules.length, 2);
    assert.equal(snippet.truncated, true);
    const one = await invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.one");
    assert.equal(one.category, "registration");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["keybindingRegistrationsPerExtension", 4],
      ["keybindingsPerRegistration", 50],
      ["keybindingsPerExtension", 100],
      ["snippetRegistrationsPerExtension", 4],
      ["snippetsPerRegistration", 100],
      ["snippetsPerExtension", 200],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "keybinding", "snippet", "registration", "conflict",
      "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      keybinding: 5, snippet: 4, registration: 2, conflict: 2,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 20);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canRegisterKeybindings", "canRegisterSnippets",
      "declaredCommandCount", "keybindingRegistrationCount",
      "keybindingCount", "snippetRegistrationCount", "snippetCount",
      "builtinKeybindingCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canRegisterKeybindings, true);
    assert.equal(self.canRegisterSnippets, true);
    assert.equal(self.declaredCommandCount, 11);
    assert.equal(self.keybindingRegistrationCount, 1);
    assert.equal(self.keybindingCount, 1);
    assert.equal(self.snippetRegistrationCount, 1);
    assert.equal(self.snippetCount, 1);
    assert.equal(self.builtinKeybindingCount, 17);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes("ksinfo."), false);
    await assert.rejects(invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "ksinfo-ext", "ksinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "ksinfo-ext");
  }
});

test("keybinding snippet info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noksinfo-ext", version: "1.0.0", apiVersion: "^1.55.0", main: "main.js",
    contributes: { commands: [
      { command: "noksinfo.all", title: "All" },
      { command: "noksinfo.self", title: "Self" },
      { command: "noksinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "keybindings", "snippets", "workbench.commandInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noksinfo.all", async () => touwa.keybindingSnippetInfo.getAll());
      touwa.commands.registerCommand("noksinfo.self", async () => touwa.keybindingSnippetInfo.getSelf());
      touwa.commands.registerCommand("noksinfo.ok", async () => touwa.commandInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.62.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 176, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noksinfo-ext", "noksinfo.all"), /workbench\.keybindingSnippetInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noksinfo-ext", "noksinfo.self"), /workbench\.keybindingSnippetInfo/);
    const counts = await invokeExtensionCommand("user", "noksinfo-ext", "noksinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noksinfo-ext");
  }
});

// 📝 テーマ・アイコン制限の情報（拡張API 1.56.0）。拡張の
// 📝 テーマ・アイコン制限まわりの規則とこの拡張自身の登録状況の
// 📝 参照のみで、id・表示名・色・グリフ・対応付けや他の拡張の状態は
// 📝 返さず、制限も変更できないこと。
test("theme icon info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "tiinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.56.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tiinfo.all", title: "All" },
        { command: "tiinfo.icon", title: "Icon" },
        { command: "tiinfo.one", title: "One" },
        { command: "tiinfo.unknown", title: "Unknown" },
        { command: "tiinfo.format", title: "Format" },
        { command: "tiinfo.counts", title: "Counts" },
        { command: "tiinfo.self", title: "Self" },
        { command: "tiinfo.badLimit", title: "Bad Limit" },
        { command: "tiinfo.badCategory", title: "Bad Category" },
        { command: "tiinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "themes", "icons", "workbench.themeIconInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("tiinfo.all", async () => touwa.themeIconInfo.getAll());
      touwa.commands.registerCommand("tiinfo.icon", async () => touwa.themeIconInfo.getAll({ category: "icon", maxResults: 2 }));
      touwa.commands.registerCommand("tiinfo.one", async () => touwa.themeIconInfo.get("registration.counts"));
      touwa.commands.registerCommand("tiinfo.unknown", async () => touwa.themeIconInfo.get("theme.unknown"));
      touwa.commands.registerCommand("tiinfo.format", async () => touwa.themeIconInfo.getFormat());
      touwa.commands.registerCommand("tiinfo.counts", async () => touwa.themeIconInfo.getCounts());
      touwa.commands.registerCommand("tiinfo.self", async () => touwa.themeIconInfo.getSelf());
      touwa.commands.registerCommand("tiinfo.badLimit", async () => touwa.themeIconInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("tiinfo.badCategory", async () => touwa.themeIconInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("tiinfo.badId", async () => touwa.themeIconInfo.get(""));
      await touwa.window.registerColorThemes([
        { id: "zebra", label: "Zebra", colorScheme: "dark",
          colors: { background: "#101820", text: "#e8f0f8", accent: "#4cc",
            editorBackground: "#0d141c", editorForeground: "#e8f0f8" } },
      ]);
      await touwa.window.registerFileIconThemes([
        { id: "zebra-icons", label: "Zebra Icons", icons: [
          { id: "zebra-file", glyph: "ZB", color: "#3178c6",
            extensions: ["zebra"] },
        ] },
      ]);
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.63.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 177,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "theme.idLabel");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const icon = await invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.icon");
    assert.equal(icon.total, 4);
    assert.equal(icon.rules.length, 2);
    assert.equal(icon.truncated, true);
    const one = await invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.one");
    assert.equal(one.category, "registration");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["themeRegistrationsPerExtension", 4],
      ["themesPerRegistration", 20],
      ["themesPerExtension", 50],
      ["iconThemeRegistrationsPerExtension", 4],
      ["iconThemesPerRegistration", 20],
      ["iconThemesPerExtension", 50],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "theme", "icon", "registration", "conflict", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      theme: 5, icon: 4, registration: 2, conflict: 2,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 29);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canRegisterColorThemes", "canRegisterIconThemes",
      "colorThemeRegistrationCount", "colorThemeCount",
      "iconThemeRegistrationCount", "iconThemeCount", "iconCount",
      "builtinColorThemeCount", "builtinIconThemeCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canRegisterColorThemes, true);
    assert.equal(self.canRegisterIconThemes, true);
    assert.equal(self.colorThemeRegistrationCount, 1);
    assert.equal(self.colorThemeCount, 1);
    assert.equal(self.iconThemeRegistrationCount, 1);
    assert.equal(self.iconThemeCount, 1);
    assert.equal(self.iconCount, 1);
    assert.equal(self.builtinColorThemeCount, 3);
    assert.equal(self.builtinIconThemeCount, 1);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes("ZB"), false);
    assert.equal(JSON.stringify(self).includes("#101820"), false);
    await assert.rejects(invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "tiinfo-ext", "tiinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "tiinfo-ext");
  }
});

test("theme icon info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notiinfo-ext", version: "1.0.0", apiVersion: "^1.56.0", main: "main.js",
    contributes: { commands: [
      { command: "notiinfo.all", title: "All" },
      { command: "notiinfo.self", title: "Self" },
      { command: "notiinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "themes", "icons", "workbench.keybindingSnippetInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notiinfo.all", async () => touwa.themeIconInfo.getAll());
      touwa.commands.registerCommand("notiinfo.self", async () => touwa.themeIconInfo.getSelf());
      touwa.commands.registerCommand("notiinfo.ok", async () => touwa.keybindingSnippetInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.63.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 178, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notiinfo-ext", "notiinfo.all"), /workbench\.themeIconInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notiinfo-ext", "notiinfo.self"), /workbench\.themeIconInfo/);
    const counts = await invokeExtensionCommand("user", "notiinfo-ext", "notiinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "notiinfo-ext");
  }
});

// 📝 エディタ操作制限の情報（拡張API 1.57.0）。拡張のエディタ操作
// 📝 制限まわりの規則とこの拡張自身の要求状況の参照のみで、
// 📝 相対パス・本文・選択内容や他の拡張の状態は返さず、
// 📝 制限も変更できないこと。
test("editor operation info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "eoinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.57.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "eoinfo.all", title: "All" },
        { command: "eoinfo.request", title: "Request" },
        { command: "eoinfo.one", title: "One" },
        { command: "eoinfo.unknown", title: "Unknown" },
        { command: "eoinfo.format", title: "Format" },
        { command: "eoinfo.counts", title: "Counts" },
        { command: "eoinfo.self", title: "Self" },
        { command: "eoinfo.badLimit", title: "Bad Limit" },
        { command: "eoinfo.badCategory", title: "Bad Category" },
        { command: "eoinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "editor", "tabs", "workbench.editorOperationInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("eoinfo.all", async () => touwa.editorOperationInfo.getAll());
      touwa.commands.registerCommand("eoinfo.request", async () => touwa.editorOperationInfo.getAll({ category: "request", maxResults: 2 }));
      touwa.commands.registerCommand("eoinfo.one", async () => touwa.editorOperationInfo.get("request.pending"));
      touwa.commands.registerCommand("eoinfo.unknown", async () => touwa.editorOperationInfo.get("edit.unknown"));
      touwa.commands.registerCommand("eoinfo.format", async () => touwa.editorOperationInfo.getFormat());
      touwa.commands.registerCommand("eoinfo.counts", async () => touwa.editorOperationInfo.getCounts());
      touwa.commands.registerCommand("eoinfo.self", async () => touwa.editorOperationInfo.getSelf());
      touwa.commands.registerCommand("eoinfo.badLimit", async () => touwa.editorOperationInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("eoinfo.badCategory", async () => touwa.editorOperationInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("eoinfo.badId", async () => touwa.editorOperationInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.64.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 179,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "target.activeOnly");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const request = await invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.request");
    assert.equal(request.total, 4);
    assert.equal(request.rules.length, 2);
    assert.equal(request.truncated, true);
    const one = await invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["pendingRequestsPerExtension", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "target", "read", "edit", "selection", "request", "lifecycle",
      "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      target: 3, read: 1, edit: 3, selection: 2, request: 4,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 18);
    assert.equal(counts.totalExamples, 1);
    const self = await invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace", "canUseEditor",
      "canUseTabs", "pendingRequestCount", "editorOperationCount",
      "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseEditor, true);
    assert.equal(self.canUseTabs, true);
    assert.equal(self.pendingRequestCount, 0);
    assert.equal(self.editorOperationCount, 4);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "eoinfo-ext", "eoinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "eoinfo-ext");
  }
});

test("editor operation info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noeoinfo-ext", version: "1.0.0", apiVersion: "^1.57.0", main: "main.js",
    contributes: { commands: [
      { command: "noeoinfo.all", title: "All" },
      { command: "noeoinfo.self", title: "Self" },
      { command: "noeoinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "editor", "tabs", "workbench.themeIconInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noeoinfo.all", async () => touwa.editorOperationInfo.getAll());
      touwa.commands.registerCommand("noeoinfo.self", async () => touwa.editorOperationInfo.getSelf());
      touwa.commands.registerCommand("noeoinfo.ok", async () => touwa.themeIconInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.64.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 180, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noeoinfo-ext", "noeoinfo.all"), /workbench\.editorOperationInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noeoinfo-ext", "noeoinfo.self"), /workbench\.editorOperationInfo/);
    const counts = await invokeExtensionCommand("user", "noeoinfo-ext", "noeoinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noeoinfo-ext");
  }
});

// 📝 タブ・ワークスペース制限の情報（拡張API 1.58.0）。拡張のタブ・
// 📝 ワークスペース制限まわりの規則とこの拡張自身の要求状況の参照のみで、
// 📝 本文・絶対パスや他の拡張の状態は返さず、制限も変更できないこと。
test("tab workspace info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "twinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.58.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "twinfo.all", title: "All" },
        { command: "twinfo.request", title: "Request" },
        { command: "twinfo.one", title: "One" },
        { command: "twinfo.unknown", title: "Unknown" },
        { command: "twinfo.format", title: "Format" },
        { command: "twinfo.counts", title: "Counts" },
        { command: "twinfo.self", title: "Self" },
        { command: "twinfo.badLimit", title: "Bad Limit" },
        { command: "twinfo.badCategory", title: "Bad Category" },
        { command: "twinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "tabs", "workbench.workspace",
      "workbench.tabWorkspaceInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("twinfo.all", async () => touwa.tabWorkspaceInfo.getAll());
      touwa.commands.registerCommand("twinfo.request", async () => touwa.tabWorkspaceInfo.getAll({ category: "request", maxResults: 2 }));
      touwa.commands.registerCommand("twinfo.one", async () => touwa.tabWorkspaceInfo.get("request.pending"));
      touwa.commands.registerCommand("twinfo.unknown", async () => touwa.tabWorkspaceInfo.get("tab.unknown"));
      touwa.commands.registerCommand("twinfo.format", async () => touwa.tabWorkspaceInfo.getFormat());
      touwa.commands.registerCommand("twinfo.counts", async () => touwa.tabWorkspaceInfo.getCounts());
      touwa.commands.registerCommand("twinfo.self", async () => touwa.tabWorkspaceInfo.getSelf());
      touwa.commands.registerCommand("twinfo.badLimit", async () => touwa.tabWorkspaceInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("twinfo.badCategory", async () => touwa.tabWorkspaceInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("twinfo.badId", async () => touwa.tabWorkspaceInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.65.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 181,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "twinfo-ext", "twinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "tab.list");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const request = await invokeExtensionCommand("user", "twinfo-ext", "twinfo.request");
    assert.equal(request.total, 3);
    assert.equal(request.rules.length, 2);
    assert.equal(request.truncated, true);
    const one = await invokeExtensionCommand("user", "twinfo-ext", "twinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["pendingRequestsPerExtension", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "twinfo-ext", "twinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "twinfo-ext", "twinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "tab", "open", "workspace", "request", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "twinfo-ext", "twinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      tab: 4, open: 3, workspace: 3, request: 3,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 23);
    assert.equal(counts.totalExamples, 1);
    const self = await invokeExtensionCommand("user", "twinfo-ext", "twinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace", "canUseTabs",
      "canUseWorkspace", "pendingRequestCount", "tabOperationCount",
      "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseTabs, true);
    assert.equal(self.canUseWorkspace, true);
    assert.equal(self.pendingRequestCount, 0);
    assert.equal(self.tabOperationCount, 3);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "twinfo-ext", "twinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "twinfo-ext", "twinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "twinfo-ext", "twinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "twinfo-ext");
  }
});

test("tab workspace info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notwinfo-ext", version: "1.0.0", apiVersion: "^1.58.0", main: "main.js",
    contributes: { commands: [
      { command: "notwinfo.all", title: "All" },
      { command: "notwinfo.self", title: "Self" },
      { command: "notwinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "tabs", "workbench.editorOperationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notwinfo.all", async () => touwa.tabWorkspaceInfo.getAll());
      touwa.commands.registerCommand("notwinfo.self", async () => touwa.tabWorkspaceInfo.getSelf());
      touwa.commands.registerCommand("notwinfo.ok", async () => touwa.editorOperationInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.65.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 182, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notwinfo-ext", "notwinfo.all"), /workbench\.tabWorkspaceInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notwinfo-ext", "notwinfo.self"), /workbench\.tabWorkspaceInfo/);
    const counts = await invokeExtensionCommand("user", "notwinfo-ext", "notwinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "notwinfo-ext");
  }
});

// 📝 ワークベンチ操作制限の情報（拡張API 1.59.0）。拡張のワークベンチ
// 📝 操作制限まわりの規則とこの拡張自身の利用可否の参照のみで、
// 📝 本文・絶対パスや他の拡張の状態は返さず、制限も変更できないこと。
test("workbench operation info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "woinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.59.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "woinfo.all", title: "All" },
        { command: "woinfo.search", title: "Search" },
        { command: "woinfo.one", title: "One" },
        { command: "woinfo.unknown", title: "Unknown" },
        { command: "woinfo.format", title: "Format" },
        { command: "woinfo.counts", title: "Counts" },
        { command: "woinfo.self", title: "Self" },
        { command: "woinfo.badLimit", title: "Bad Limit" },
        { command: "woinfo.badCategory", title: "Bad Category" },
        { command: "woinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.commands", "workbench.search",
      "workbench.workbenchOperationInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("woinfo.all", async () => touwa.workbenchOperationInfo.getAll());
      touwa.commands.registerCommand("woinfo.search", async () => touwa.workbenchOperationInfo.getAll({ category: "search", maxResults: 1 }));
      touwa.commands.registerCommand("woinfo.one", async () => touwa.workbenchOperationInfo.get("request.frequency"));
      touwa.commands.registerCommand("woinfo.unknown", async () => touwa.workbenchOperationInfo.get("command.unknown"));
      touwa.commands.registerCommand("woinfo.format", async () => touwa.workbenchOperationInfo.getFormat());
      touwa.commands.registerCommand("woinfo.counts", async () => touwa.workbenchOperationInfo.getCounts());
      touwa.commands.registerCommand("woinfo.self", async () => touwa.workbenchOperationInfo.getSelf());
      touwa.commands.registerCommand("woinfo.badLimit", async () => touwa.workbenchOperationInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("woinfo.badCategory", async () => touwa.workbenchOperationInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("woinfo.badId", async () => touwa.workbenchOperationInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.66.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 183,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "woinfo-ext", "woinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "command.allowlist");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const search = await invokeExtensionCommand("user", "woinfo-ext", "woinfo.search");
    assert.equal(search.total, 2);
    assert.equal(search.rules.length, 1);
    assert.equal(search.truncated, true);
    const one = await invokeExtensionCommand("user", "woinfo-ext", "woinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100], ["operationWindowMs", 10000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "woinfo-ext", "woinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "woinfo-ext", "woinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "command", "settings", "terminal", "task", "debug", "git",
      "search", "problems", "workspace", "request", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "woinfo-ext", "woinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      command: 2, settings: 1, terminal: 1, task: 2, debug: 1, git: 1,
      search: 2, problems: 1, workspace: 1, request: 1,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 45);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "woinfo-ext", "woinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace", "canUseCommands",
      "canUseSettings", "canUseTerminals", "canUseTasks", "canUseDebug",
      "canUseGit", "canUseSearch", "canUseProblems", "canUseWorkspace",
      "operationCount", "builtinCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseCommands, true);
    assert.equal(self.canUseSettings, false);
    assert.equal(self.canUseSearch, true);
    assert.equal(self.canUseWorkspace, false);
    assert.equal(self.operationCount, 17);
    assert.equal(self.builtinCommandCount, 13);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "woinfo-ext", "woinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "woinfo-ext", "woinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "woinfo-ext", "woinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "woinfo-ext");
  }
});

test("workbench operation info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nowoinfo-ext", version: "1.0.0", apiVersion: "^1.59.0", main: "main.js",
    contributes: { commands: [
      { command: "nowoinfo.all", title: "All" },
      { command: "nowoinfo.self", title: "Self" },
      { command: "nowoinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.commands", "workbench.tabWorkspaceInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nowoinfo.all", async () => touwa.workbenchOperationInfo.getAll());
      touwa.commands.registerCommand("nowoinfo.self", async () => touwa.workbenchOperationInfo.getSelf());
      touwa.commands.registerCommand("nowoinfo.ok", async () => touwa.tabWorkspaceInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.66.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 184, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nowoinfo-ext", "nowoinfo.all"), /workbench\.workbenchOperationInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nowoinfo-ext", "nowoinfo.self"), /workbench\.workbenchOperationInfo/);
    const counts = await invokeExtensionCommand("user", "nowoinfo-ext", "nowoinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nowoinfo-ext");
  }
});

// 📝 権限制限の情報（拡張API 1.60.0）。拡張の権限制限まわりの規則と
// 📝 この拡張自身の宣言件数の参照のみで、他の拡張の状態は返さず、
// 📝 権限の付与・剥奪もできないこと。
test("permission limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "plinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.60.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "plinfo.all", title: "All" },
        { command: "plinfo.gate", title: "Gate" },
        { command: "plinfo.one", title: "One" },
        { command: "plinfo.unknown", title: "Unknown" },
        { command: "plinfo.format", title: "Format" },
        { command: "plinfo.counts", title: "Counts" },
        { command: "plinfo.self", title: "Self" },
        { command: "plinfo.badLimit", title: "Bad Limit" },
        { command: "plinfo.badCategory", title: "Bad Category" },
        { command: "plinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.permissionInfo",
      "workbench.permissionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("plinfo.all", async () => touwa.permissionLimitInfo.getAll());
      touwa.commands.registerCommand("plinfo.gate", async () => touwa.permissionLimitInfo.getAll({ category: "gate", maxResults: 1 }));
      touwa.commands.registerCommand("plinfo.one", async () => touwa.permissionLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("plinfo.unknown", async () => touwa.permissionLimitInfo.get("catalog.unknown"));
      touwa.commands.registerCommand("plinfo.format", async () => touwa.permissionLimitInfo.getFormat());
      touwa.commands.registerCommand("plinfo.counts", async () => touwa.permissionLimitInfo.getCounts());
      touwa.commands.registerCommand("plinfo.self", async () => touwa.permissionLimitInfo.getSelf());
      touwa.commands.registerCommand("plinfo.badLimit", async () => touwa.permissionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("plinfo.badCategory", async () => touwa.permissionLimitInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("plinfo.badId", async () => touwa.permissionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.67.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 185,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "plinfo-ext", "plinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "catalog.count");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const gate = await invokeExtensionCommand("user", "plinfo-ext", "plinfo.gate");
    assert.equal(gate.total, 4);
    assert.equal(gate.rules.length, 1);
    assert.equal(gate.truncated, true);
    const one = await invokeExtensionCommand("user", "plinfo-ext", "plinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100], ["operationWindowMs", 10000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "plinfo-ext", "plinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "plinfo-ext", "plinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "catalog", "declaration", "gate", "request", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "plinfo-ext", "plinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      catalog: 3, declaration: 4, gate: 4, request: 2,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 11);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "plinfo-ext", "plinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUsePermissionInfo", "canUsePermissionLimitInfo",
      "catalogCount", "categoryCount", "namespaceCount",
      "workbenchDeclaredCount", "otherDeclaredCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUsePermissionInfo, true);
    assert.equal(self.canUsePermissionLimitInfo, true);
    assert.equal(self.catalogCount, 126);
    assert.equal(self.categoryCount, 7);
    assert.equal(self.namespaceCount, 24);
    assert.equal(self.workbenchDeclaredCount, 2);
    assert.equal(self.otherDeclaredCount, 1);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "plinfo-ext", "plinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "plinfo-ext", "plinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "plinfo-ext", "plinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "plinfo-ext");
  }
});

test("permission limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noplinfo-ext", version: "1.0.0", apiVersion: "^1.60.0", main: "main.js",
    contributes: { commands: [
      { command: "noplinfo.all", title: "All" },
      { command: "noplinfo.self", title: "Self" },
      { command: "noplinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.permissionInfo", "workbench.workbenchOperationInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noplinfo.all", async () => touwa.permissionLimitInfo.getAll());
      touwa.commands.registerCommand("noplinfo.self", async () => touwa.permissionLimitInfo.getSelf());
      touwa.commands.registerCommand("noplinfo.ok", async () => touwa.workbenchOperationInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.67.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 186, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noplinfo-ext", "noplinfo.all"), /workbench\.permissionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noplinfo-ext", "noplinfo.self"), /workbench\.permissionLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noplinfo-ext", "noplinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noplinfo-ext");
  }
});

// 📝 宣言制限の情報（拡張API 1.61.0）。拡張の宣言制限まわりの規則と
// 📝 この拡張自身の宣言件数の参照のみで、他の拡張の状態は返さず、
// 📝 宣言の変更もできないこと。
test("manifest limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "mlinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.61.0",
    main: "main.js",
    activationEvents: ["onStartup"],
    contributes: {
      commands: [
        { command: "mlinfo.all", title: "All" },
        { command: "mlinfo.decl", title: "Decl" },
        { command: "mlinfo.one", title: "One" },
        { command: "mlinfo.unknown", title: "Unknown" },
        { command: "mlinfo.format", title: "Format" },
        { command: "mlinfo.counts", title: "Counts" },
        { command: "mlinfo.self", title: "Self" },
        { command: "mlinfo.badLimit", title: "Bad Limit" },
        { command: "mlinfo.badCategory", title: "Bad Category" },
        { command: "mlinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.manifestInfo",
      "workbench.manifestLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("mlinfo.all", async () => touwa.manifestLimitInfo.getAll());
      touwa.commands.registerCommand("mlinfo.decl", async () => touwa.manifestLimitInfo.getAll({ category: "declaration", maxResults: 1 }));
      touwa.commands.registerCommand("mlinfo.one", async () => touwa.manifestLimitInfo.get("scan.manifestBytes"));
      touwa.commands.registerCommand("mlinfo.unknown", async () => touwa.manifestLimitInfo.get("scan.unknown"));
      touwa.commands.registerCommand("mlinfo.format", async () => touwa.manifestLimitInfo.getFormat());
      touwa.commands.registerCommand("mlinfo.counts", async () => touwa.manifestLimitInfo.getCounts());
      touwa.commands.registerCommand("mlinfo.self", async () => touwa.manifestLimitInfo.getSelf());
      touwa.commands.registerCommand("mlinfo.badLimit", async () => touwa.manifestLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("mlinfo.badCategory", async () => touwa.manifestLimitInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("mlinfo.badId", async () => touwa.manifestLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.68.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 187,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "scan.folders");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const decl = await invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.decl");
    assert.equal(decl.total, 3);
    assert.equal(decl.rules.length, 1);
    assert.equal(decl.truncated, true);
    const one = await invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.one");
    assert.equal(one.category, "scan");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["manifestBytes", 256000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "scan", "identity", "entry", "declaration", "request",
      "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      scan: 3, identity: 3, entry: 2, declaration: 3, request: 2,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 18);
    assert.equal(counts.totalExamples, 0);
    const self = await invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseManifestInfo", "canUseManifestLimitInfo",
      "declarationCount", "requiredCount", "declaredCount",
      "activationEventCount", "commandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseManifestInfo, true);
    assert.equal(self.canUseManifestLimitInfo, true);
    assert.equal(self.declarationCount, 11);
    assert.equal(self.requiredCount, 2);
    assert.equal(self.declaredCount, 7);
    assert.equal(self.activationEventCount, 1);
    assert.equal(self.commandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "mlinfo-ext", "mlinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "mlinfo-ext");
  }
});

test("manifest limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nomlinfo-ext", version: "1.0.0", apiVersion: "^1.61.0", main: "main.js",
    contributes: { commands: [
      { command: "nomlinfo.all", title: "All" },
      { command: "nomlinfo.self", title: "Self" },
      { command: "nomlinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.manifestInfo", "workbench.permissionLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nomlinfo.all", async () => touwa.manifestLimitInfo.getAll());
      touwa.commands.registerCommand("nomlinfo.self", async () => touwa.manifestLimitInfo.getSelf());
      touwa.commands.registerCommand("nomlinfo.ok", async () => touwa.permissionLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.68.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 188, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nomlinfo-ext", "nomlinfo.all"), /workbench\.manifestLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nomlinfo-ext", "nomlinfo.self"), /workbench\.manifestLimitInfo/);
    const counts = await invokeExtensionCommand("user", "nomlinfo-ext", "nomlinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nomlinfo-ext");
  }
});

// 📝 互換制限の情報（拡張API 1.62.0）。拡張の互換制限まわりの規則と
// 📝 この拡張自身の互換要件・理由の件数の参照のみで、他の拡張の状態は
// 📝 返さず、判定の変更もできないこと。
test("compatibility limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "clinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.62.0",
    engines: { touwa: ">=1.69.0 <2.0.0" },
    main: "main.js",
    contributes: {
      commands: [
        { command: "clinfo.all", title: "All" },
        { command: "clinfo.range", title: "Range" },
        { command: "clinfo.one", title: "One" },
        { command: "clinfo.unknown", title: "Unknown" },
        { command: "clinfo.format", title: "Format" },
        { command: "clinfo.counts", title: "Counts" },
        { command: "clinfo.self", title: "Self" },
        { command: "clinfo.badLimit", title: "Bad Limit" },
        { command: "clinfo.badCategory", title: "Bad Category" },
        { command: "clinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.compatibilityInfo",
      "workbench.compatibilityLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("clinfo.all", async () => touwa.compatibilityLimitInfo.getAll());
      touwa.commands.registerCommand("clinfo.range", async () => touwa.compatibilityLimitInfo.getAll({ category: "range", maxResults: 1 }));
      touwa.commands.registerCommand("clinfo.one", async () => touwa.compatibilityLimitInfo.get("range.lengthClauses"));
      touwa.commands.registerCommand("clinfo.unknown", async () => touwa.compatibilityLimitInfo.get("range.unknown"));
      touwa.commands.registerCommand("clinfo.format", async () => touwa.compatibilityLimitInfo.getFormat());
      touwa.commands.registerCommand("clinfo.counts", async () => touwa.compatibilityLimitInfo.getCounts());
      touwa.commands.registerCommand("clinfo.self", async () => touwa.compatibilityLimitInfo.getSelf());
      touwa.commands.registerCommand("clinfo.badLimit", async () => touwa.compatibilityLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("clinfo.badCategory", async () => touwa.compatibilityLimitInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("clinfo.badId", async () => touwa.compatibilityLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.69.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 189,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "clinfo-ext", "clinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "target.engine");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const range = await invokeExtensionCommand("user", "clinfo-ext", "clinfo.range");
    assert.equal(range.total, 3);
    assert.equal(range.rules.length, 1);
    assert.equal(range.truncated, true);
    const one = await invokeExtensionCommand("user", "clinfo-ext", "clinfo.one");
    assert.equal(one.category, "range");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["rangeChars", 128], ["clauses", 8],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "clinfo-ext", "clinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "clinfo-ext", "clinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "target", "range", "evaluation", "status", "request",
      "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "clinfo-ext", "clinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      target: 2, range: 3, evaluation: 3, status: 3, request: 2,
      lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 16);
    assert.equal(counts.totalExamples, 0);
    const self = await invokeExtensionCommand("user", "clinfo-ext", "clinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseCompatibilityInfo", "canUseCompatibilityLimitInfo",
      "ruleCount", "categoryCount", "targetCount",
      "declaredRequirementCount", "issueCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseCompatibilityInfo, true);
    assert.equal(self.canUseCompatibilityLimitInfo, true);
    assert.equal(self.ruleCount, 13);
    assert.equal(self.categoryCount, 3);
    assert.equal(self.targetCount, 2);
    assert.equal(self.declaredRequirementCount, 2);
    assert.equal(self.issueCount, 0);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes(">=1.69.0"), false);
    await assert.rejects(invokeExtensionCommand("user", "clinfo-ext", "clinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "clinfo-ext", "clinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "clinfo-ext", "clinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "clinfo-ext");
  }
});

test("compatibility limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noclinfo-ext", version: "1.0.0", apiVersion: "^1.62.0", main: "main.js",
    contributes: { commands: [
      { command: "noclinfo.all", title: "All" },
      { command: "noclinfo.self", title: "Self" },
      { command: "noclinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.compatibilityInfo", "workbench.manifestLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noclinfo.all", async () => touwa.compatibilityLimitInfo.getAll());
      touwa.commands.registerCommand("noclinfo.self", async () => touwa.compatibilityLimitInfo.getSelf());
      touwa.commands.registerCommand("noclinfo.ok", async () => touwa.manifestLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.69.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 190, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noclinfo-ext", "noclinfo.all"), /workbench\.compatibilityLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noclinfo-ext", "noclinfo.self"), /workbench\.compatibilityLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noclinfo-ext", "noclinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noclinfo-ext");
  }
});


// 📝 起動制限の情報（拡張API 1.63.0）。拡張の起動制限まわりの規則と
// 📝 この拡張自身の宣言・登録の件数の参照のみで、他の拡張の状態は
// 📝 返さず、起動条件の変更もできないこと。
test("activation limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "alinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.63.0",
    activationEvents: ["onCommand:alinfo.all"],
    main: "main.js",
    contributes: {
      commands: [
        { command: "alinfo.all", title: "All" },
        { command: "alinfo.lifecycle", title: "Lifecycle" },
        { command: "alinfo.one", title: "One" },
        { command: "alinfo.unknown", title: "Unknown" },
        { command: "alinfo.format", title: "Format" },
        { command: "alinfo.counts", title: "Counts" },
        { command: "alinfo.self", title: "Self" },
        { command: "alinfo.badLimit", title: "Bad Limit" },
        { command: "alinfo.badCategory", title: "Bad Category" },
        { command: "alinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.activationInfo",
      "workbench.activationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("alinfo.all", async () => touwa.activationLimitInfo.getAll());
      touwa.commands.registerCommand("alinfo.lifecycle", async () => touwa.activationLimitInfo.getAll({ category: "lifecycle", maxResults: 1 }));
      touwa.commands.registerCommand("alinfo.one", async () => touwa.activationLimitInfo.get("lifecycle.activate"));
      touwa.commands.registerCommand("alinfo.unknown", async () => touwa.activationLimitInfo.get("lifecycle.unknown"));
      touwa.commands.registerCommand("alinfo.format", async () => touwa.activationLimitInfo.getFormat());
      touwa.commands.registerCommand("alinfo.counts", async () => touwa.activationLimitInfo.getCounts());
      touwa.commands.registerCommand("alinfo.self", async () => touwa.activationLimitInfo.getSelf());
      touwa.commands.registerCommand("alinfo.badLimit", async () => touwa.activationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("alinfo.badCategory", async () => touwa.activationLimitInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("alinfo.badId", async () => touwa.activationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.70.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 191,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "alinfo-ext", "alinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "trigger.explicit");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const lifecycle = await invokeExtensionCommand("user", "alinfo-ext", "alinfo.lifecycle");
    assert.equal(lifecycle.total, 4);
    assert.equal(lifecycle.rules.length, 1);
    assert.equal(lifecycle.truncated, true);
    const one = await invokeExtensionCommand("user", "alinfo-ext", "alinfo.one");
    assert.equal(one.category, "lifecycle");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["activationTimeoutMs", 10000], ["lifecycleCount", 6],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "alinfo-ext", "alinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "alinfo-ext", "alinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "trigger", "gate", "lifecycle", "state", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "alinfo-ext", "alinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      trigger: 3, gate: 3, lifecycle: 4, state: 2, request: 2, access: 2,
    });
    assert.equal(counts.totalLimits, 20);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "alinfo-ext", "alinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseActivationInfo", "canUseActivationLimitInfo",
      "ruleCount", "categoryCount", "compatible",
      "activationEventCount", "declaredCommandCount",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseActivationInfo, true);
    assert.equal(self.canUseActivationLimitInfo, true);
    assert.equal(self.ruleCount, 15);
    assert.equal(self.categoryCount, 4);
    assert.equal(self.compatible, true);
    assert.equal(self.activationEventCount, 1);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("onCommand:alinfo.all"), false);
    await assert.rejects(invokeExtensionCommand("user", "alinfo-ext", "alinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "alinfo-ext", "alinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "alinfo-ext", "alinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "alinfo-ext");
  }
});

test("activation limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noalinfo-ext", version: "1.0.0", apiVersion: "^1.63.0", main: "main.js",
    contributes: { commands: [
      { command: "noalinfo.all", title: "All" },
      { command: "noalinfo.self", title: "Self" },
      { command: "noalinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.activationInfo", "workbench.compatibilityLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noalinfo.all", async () => touwa.activationLimitInfo.getAll());
      touwa.commands.registerCommand("noalinfo.self", async () => touwa.activationLimitInfo.getSelf());
      touwa.commands.registerCommand("noalinfo.ok", async () => touwa.compatibilityLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.70.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 192, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noalinfo-ext", "noalinfo.all"), /workbench\.activationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noalinfo-ext", "noalinfo.self"), /workbench\.activationLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noalinfo-ext", "noalinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noalinfo-ext");
  }
});

// 📝 隔離制限の情報（拡張API 1.64.0）。拡張の隔離制限まわりの規則と
// 📝 この拡張自身の隔離の形・宣言・登録の件数の参照のみで、他の拡張の
// 📝 状態は返さず、隔離の形の変更もできないこと。
test("isolation limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "ilinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.64.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "ilinfo.all", title: "All" },
        { command: "ilinfo.globals", title: "Globals" },
        { command: "ilinfo.one", title: "One" },
        { command: "ilinfo.unknown", title: "Unknown" },
        { command: "ilinfo.format", title: "Format" },
        { command: "ilinfo.counts", title: "Counts" },
        { command: "ilinfo.self", title: "Self" },
        { command: "ilinfo.badLimit", title: "Bad Limit" },
        { command: "ilinfo.badCategory", title: "Bad Category" },
        { command: "ilinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.isolationInfo",
      "workbench.isolationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("ilinfo.all", async () => touwa.isolationLimitInfo.getAll());
      touwa.commands.registerCommand("ilinfo.globals", async () => touwa.isolationLimitInfo.getAll({ category: "globals", maxResults: 1 }));
      touwa.commands.registerCommand("ilinfo.one", async () => touwa.isolationLimitInfo.get("process.entryLimit"));
      touwa.commands.registerCommand("ilinfo.unknown", async () => touwa.isolationLimitInfo.get("process.unknown"));
      touwa.commands.registerCommand("ilinfo.format", async () => touwa.isolationLimitInfo.getFormat());
      touwa.commands.registerCommand("ilinfo.counts", async () => touwa.isolationLimitInfo.getCounts());
      touwa.commands.registerCommand("ilinfo.self", async () => touwa.isolationLimitInfo.getSelf());
      touwa.commands.registerCommand("ilinfo.badLimit", async () => touwa.isolationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("ilinfo.badCategory", async () => touwa.isolationLimitInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("ilinfo.badId", async () => touwa.isolationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.71.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 193,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "process.forkPerExtension");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const globals = await invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.globals");
    assert.equal(globals.total, 3);
    assert.equal(globals.rules.length, 1);
    assert.equal(globals.truncated, true);
    const one = await invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.one");
    assert.equal(one.category, "process");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["entryBytes", 1000000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "process", "context", "globals", "bridge", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      process: 3, context: 3, globals: 3, bridge: 3, request: 2, access: 2,
    });
    assert.equal(counts.totalLimits, 15);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseIsolationInfo", "canUseIsolationLimitInfo",
      "ruleCount", "categoryCount", "isolationMode", "codeGeneration",
      "requireScope", "processAccess", "declaredCommandCount",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseIsolationInfo, true);
    assert.equal(self.canUseIsolationLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 4);
    assert.equal(self.isolationMode, "child-process+vm");
    assert.equal(self.codeGeneration, "disabled");
    assert.equal(self.requireScope, "touwa-only");
    assert.equal(self.processAccess, false);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "ilinfo-ext", "ilinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "ilinfo-ext");
  }
});

test("isolation limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noilinfo-ext", version: "1.0.0", apiVersion: "^1.64.0", main: "main.js",
    contributes: { commands: [
      { command: "noilinfo.all", title: "All" },
      { command: "noilinfo.self", title: "Self" },
      { command: "noilinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.isolationInfo", "workbench.activationLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noilinfo.all", async () => touwa.isolationLimitInfo.getAll());
      touwa.commands.registerCommand("noilinfo.self", async () => touwa.isolationLimitInfo.getSelf());
      touwa.commands.registerCommand("noilinfo.ok", async () => touwa.activationLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.71.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 194, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noilinfo-ext", "noilinfo.all"), /workbench\.isolationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noilinfo-ext", "noilinfo.self"), /workbench\.isolationLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noilinfo-ext", "noilinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noilinfo-ext");
  }
});

// 📝 起動制限の情報（拡張API 1.65.0）。拡張の起動（startup）制限まわりの
// 📝 規則とこの拡張自身の起動状態・宣言・登録・ログの件数の参照のみで、
// 📝 他の拡張の状態は返さず、起動条件の変更もできないこと。
test("startup limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "slinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.65.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "slinfo.all", title: "All" },
        { command: "slinfo.launch", title: "Launch" },
        { command: "slinfo.one", title: "One" },
        { command: "slinfo.unknown", title: "Unknown" },
        { command: "slinfo.format", title: "Format" },
        { command: "slinfo.counts", title: "Counts" },
        { command: "slinfo.self", title: "Self" },
        { command: "slinfo.badLimit", title: "Bad Limit" },
        { command: "slinfo.badCategory", title: "Bad Category" },
        { command: "slinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.startupInfo",
      "workbench.startupLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("slinfo.all", async () => touwa.startupLimitInfo.getAll());
      touwa.commands.registerCommand("slinfo.launch", async () => touwa.startupLimitInfo.getAll({ category: "launch", maxResults: 1 }));
      touwa.commands.registerCommand("slinfo.one", async () => touwa.startupLimitInfo.get("launch.entrySize"));
      touwa.commands.registerCommand("slinfo.unknown", async () => touwa.startupLimitInfo.get("launch.unknown"));
      touwa.commands.registerCommand("slinfo.format", async () => touwa.startupLimitInfo.getFormat());
      touwa.commands.registerCommand("slinfo.counts", async () => touwa.startupLimitInfo.getCounts());
      touwa.commands.registerCommand("slinfo.self", async () => touwa.startupLimitInfo.getSelf());
      touwa.commands.registerCommand("slinfo.badLimit", async () => touwa.startupLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("slinfo.badCategory", async () => touwa.startupLimitInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("slinfo.badId", async () => touwa.startupLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.72.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 195,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "discovery.scanLocations");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const launch = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.launch");
    assert.equal(launch.total, 4);
    assert.equal(launch.rules.length, 1);
    assert.equal(launch.truncated, true);
    const one = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.one");
    assert.equal(one.category, "launch");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["entryBytes", 1000000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "slinfo-ext", "slinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "discovery", "gate", "launch", "failure", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      discovery: 3, gate: 3, launch: 4, failure: 2, request: 2, access: 2,
    });
    assert.equal(counts.totalLimits, 23);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseStartupInfo", "canUseStartupLimitInfo",
      "ruleCount", "categoryCount", "startBlocker",
      "activationTimeoutMs", "entryBytes", "logCount",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseStartupInfo, true);
    assert.equal(self.canUseStartupLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 4);
    assert.equal(self.startBlocker, null);
    assert.equal(self.activationTimeoutMs, 10000);
    assert.equal(self.entryBytes, 1000000);
    assert.equal(self.logCount, 0);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "slinfo-ext");
  }
});

test("startup limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noslinfo-ext", version: "1.0.0", apiVersion: "^1.65.0", main: "main.js",
    contributes: { commands: [
      { command: "noslinfo.all", title: "All" },
      { command: "noslinfo.self", title: "Self" },
      { command: "noslinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.startupInfo", "workbench.isolationLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noslinfo.all", async () => touwa.startupLimitInfo.getAll());
      touwa.commands.registerCommand("noslinfo.self", async () => touwa.startupLimitInfo.getSelf());
      touwa.commands.registerCommand("noslinfo.ok", async () => touwa.isolationLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.72.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 196, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noslinfo-ext", "noslinfo.all"), /workbench\.startupLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noslinfo-ext", "noslinfo.self"), /workbench\.startupLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noslinfo-ext", "noslinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noslinfo-ext");
  }
});

// 📝 応答制限の情報（拡張API 1.66.0）。応答制限まわりの規則と
// 📝 この拡張自身の応答待ち状態・宣言・登録の件数の参照のみで、
// 📝 他の拡張の状態は返さず、応答条件の変更もできないこと。
test("response limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "rlinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.66.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "rlinfo.all", title: "All" },
        { command: "rlinfo.rate", title: "Rate" },
        { command: "rlinfo.one", title: "One" },
        { command: "rlinfo.unknown", title: "Unknown" },
        { command: "rlinfo.format", title: "Format" },
        { command: "rlinfo.counts", title: "Counts" },
        { command: "rlinfo.self", title: "Self" },
        { command: "rlinfo.badLimit", title: "Bad Limit" },
        { command: "rlinfo.badCategory", title: "Bad Category" },
        { command: "rlinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.responseInfo",
      "workbench.responseLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("rlinfo.all", async () => touwa.responseLimitInfo.getAll());
      touwa.commands.registerCommand("rlinfo.rate", async () => touwa.responseLimitInfo.getAll({ category: "rate", maxResults: 1 }));
      touwa.commands.registerCommand("rlinfo.one", async () => touwa.responseLimitInfo.get("timeout.invoke"));
      touwa.commands.registerCommand("rlinfo.unknown", async () => touwa.responseLimitInfo.get("timeout.unknown"));
      touwa.commands.registerCommand("rlinfo.format", async () => touwa.responseLimitInfo.getFormat());
      touwa.commands.registerCommand("rlinfo.counts", async () => touwa.responseLimitInfo.getCounts());
      touwa.commands.registerCommand("rlinfo.self", async () => touwa.responseLimitInfo.getSelf());
      touwa.commands.registerCommand("rlinfo.badLimit", async () => touwa.responseLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("rlinfo.badCategory", async () => touwa.responseLimitInfo.getAll({ category: "storage" }));
      touwa.commands.registerCommand("rlinfo.badId", async () => touwa.responseLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.73.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 197,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "timeout.invoke");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const rate = await invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.rate");
    assert.equal(rate.total, 4);
    assert.equal(rate.rules.length, 1);
    assert.equal(rate.truncated, true);
    const one = await invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.one");
    assert.equal(one.category, "timeout");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["invokeTimeoutMs", 30000],
      ["timeoutCount", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "timeout", "pending", "rate", "cancellation", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      timeout: 3, pending: 3, rate: 4, cancellation: 2,
      request: 2, access: 2,
    });
    assert.equal(counts.totalLimits, 36);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseResponseInfo", "canUseResponseLimitInfo",
      "ruleCount", "categoryCount", "invokeTimeoutMs",
      "pendingInvokeCount", "pendingEditorRequestCount",
      "pendingNotificationCount", "pendingModalCount",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseResponseInfo, true);
    assert.equal(self.canUseResponseLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 4);
    assert.equal(self.invokeTimeoutMs, 30000);
    assert.equal(self.pendingEditorRequestCount, 0);
    assert.equal(self.pendingNotificationCount, 0);
    assert.equal(self.pendingModalCount, 0);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "rlinfo-ext", "rlinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "rlinfo-ext");
  }
});

test("response limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "norlinfo-ext", version: "1.0.0", apiVersion: "^1.66.0", main: "main.js",
    contributes: { commands: [
      { command: "norlinfo.all", title: "All" },
      { command: "norlinfo.self", title: "Self" },
      { command: "norlinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.responseInfo", "workbench.startupLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("norlinfo.all", async () => touwa.responseLimitInfo.getAll());
      touwa.commands.registerCommand("norlinfo.self", async () => touwa.responseLimitInfo.getSelf());
      touwa.commands.registerCommand("norlinfo.ok", async () => touwa.startupLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.73.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 198, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "norlinfo-ext", "norlinfo.all"), /workbench\.responseLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "norlinfo-ext", "norlinfo.self"), /workbench\.responseLimitInfo/);
    const counts = await invokeExtensionCommand("user", "norlinfo-ext", "norlinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "norlinfo-ext");
  }
});

// 📝 保存制限の情報（拡張API 1.67.0）。保存制限まわりの規則と
// 📝 この拡張自身の保存状態・宣言・登録の件数の参照のみで、
// 📝 キー・値・保管場所・他の拡張の状態は返さず、保存条件の
// 📝 変更もできないこと。
test("storage limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "slinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.67.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "slinfo.all", title: "All" },
        { command: "slinfo.secrets", title: "Secrets" },
        { command: "slinfo.one", title: "One" },
        { command: "slinfo.unknown", title: "Unknown" },
        { command: "slinfo.format", title: "Format" },
        { command: "slinfo.counts", title: "Counts" },
        { command: "slinfo.self", title: "Self" },
        { command: "slinfo.badLimit", title: "Bad Limit" },
        { command: "slinfo.badCategory", title: "Bad Category" },
        { command: "slinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.storageInfo",
      "workbench.storageLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("slinfo.all", async () => touwa.storageLimitInfo.getAll());
      touwa.commands.registerCommand("slinfo.secrets", async () => touwa.storageLimitInfo.getAll({ category: "secrets", maxResults: 1 }));
      touwa.commands.registerCommand("slinfo.one", async () => touwa.storageLimitInfo.get("configuration.entries"));
      touwa.commands.registerCommand("slinfo.unknown", async () => touwa.storageLimitInfo.get("configuration.unknown"));
      touwa.commands.registerCommand("slinfo.format", async () => touwa.storageLimitInfo.getFormat());
      touwa.commands.registerCommand("slinfo.counts", async () => touwa.storageLimitInfo.getCounts());
      touwa.commands.registerCommand("slinfo.self", async () => touwa.storageLimitInfo.getSelf());
      touwa.commands.registerCommand("slinfo.badLimit", async () => touwa.storageLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("slinfo.badCategory", async () => touwa.storageLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("slinfo.badId", async () => touwa.storageLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.74.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 199,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "configuration.entries");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const secrets = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.secrets");
    assert.equal(secrets.total, 3);
    assert.equal(secrets.rules.length, 1);
    assert.equal(secrets.truncated, true);
    const one = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.one");
    assert.equal(one.category, "configuration");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["configurationEntries", 256],
      ["configurationRuleCount", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "slinfo-ext", "slinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "configuration", "secrets", "file", "integrity", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      configuration: 3, secrets: 3, file: 3, integrity: 2,
      request: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 20);
    assert.equal(counts.totalExamples, 1);
    const self = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseStorageInfo", "canUseStorageLimitInfo",
      "ruleCount", "categoryCount", "storageAvailable",
      "cipherAvailable", "configurationCount", "secretCount",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseStorageInfo, true);
    assert.equal(self.canUseStorageLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 4);
    assert.equal(self.storageAvailable, false);
    assert.equal(self.cipherAvailable, null);
    assert.equal(self.configurationCount, null);
    assert.equal(self.secretCount, null);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "slinfo-ext");
  }
});

test("storage limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noslinfo2-ext", version: "1.0.0", apiVersion: "^1.67.0", main: "main.js",
    contributes: { commands: [
      { command: "noslinfo2.all", title: "All" },
      { command: "noslinfo2.self", title: "Self" },
      { command: "noslinfo2.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.storageInfo", "workbench.responseLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noslinfo2.all", async () => touwa.storageLimitInfo.getAll());
      touwa.commands.registerCommand("noslinfo2.self", async () => touwa.storageLimitInfo.getSelf());
      touwa.commands.registerCommand("noslinfo2.ok", async () => touwa.responseLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.74.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 200, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noslinfo2-ext", "noslinfo2.all"), /workbench\.storageLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noslinfo2-ext", "noslinfo2.self"), /workbench\.storageLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noslinfo2-ext", "noslinfo2.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noslinfo2-ext");
  }
});

// 📝 ファイル操作制限の情報（拡張API 1.68.0）。ファイル操作制限
// 📝 まわりの規則とこの拡張自身の読み書き可否・上限・宣言・登録の
// 📝 件数の参照のみで、絶対パス・本文・他の拡張の状態は返さず、
// 📝 境界や上限の変更もできないこと。
test("file operation limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "folinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.68.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "folinfo.all", title: "All" },
        { command: "folinfo.write", title: "Write" },
        { command: "folinfo.one", title: "One" },
        { command: "folinfo.unknown", title: "Unknown" },
        { command: "folinfo.format", title: "Format" },
        { command: "folinfo.counts", title: "Counts" },
        { command: "folinfo.self", title: "Self" },
        { command: "folinfo.badLimit", title: "Bad Limit" },
        { command: "folinfo.badCategory", title: "Bad Category" },
        { command: "folinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workspace.read", "workspace.write",
      "workbench.fileOperationInfo",
      "workbench.fileOperationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("folinfo.all", async () => touwa.fileOperationLimitInfo.getAll());
      touwa.commands.registerCommand("folinfo.write", async () => touwa.fileOperationLimitInfo.getAll({ category: "write", maxResults: 1 }));
      touwa.commands.registerCommand("folinfo.one", async () => touwa.fileOperationLimitInfo.get("write.size"));
      touwa.commands.registerCommand("folinfo.unknown", async () => touwa.fileOperationLimitInfo.get("write.unknown"));
      touwa.commands.registerCommand("folinfo.format", async () => touwa.fileOperationLimitInfo.getFormat());
      touwa.commands.registerCommand("folinfo.counts", async () => touwa.fileOperationLimitInfo.getCounts());
      touwa.commands.registerCommand("folinfo.self", async () => touwa.fileOperationLimitInfo.getSelf());
      touwa.commands.registerCommand("folinfo.badLimit", async () => touwa.fileOperationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("folinfo.badCategory", async () => touwa.fileOperationLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("folinfo.badId", async () => touwa.fileOperationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.75.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 201,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "folinfo-ext", "folinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "boundary.relativePath");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const write = await invokeExtensionCommand("user", "folinfo-ext", "folinfo.write");
    assert.equal(write.total, 3);
    assert.equal(write.rules.length, 1);
    assert.equal(write.truncated, true);
    const one = await invokeExtensionCommand("user", "folinfo-ext", "folinfo.one");
    assert.equal(one.category, "write");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["writeChars", 2000000],
      ["writeBytes", 20000000],
      ["writeRuleCount", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "folinfo-ext", "folinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "folinfo-ext", "folinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "boundary", "read", "write", "list", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "folinfo-ext", "folinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      boundary: 3, read: 3, write: 3, list: 2,
      request: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 18);
    assert.equal(counts.totalExamples, 7);
    const self = await invokeExtensionCommand("user", "folinfo-ext", "folinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseFileOperationInfo", "canUseFileOperationLimitInfo",
      "ruleCount", "categoryCount", "canRead", "canWrite",
      "readFileBytes", "writeChars", "writeBytes",
      "listFiles", "walkDepth",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseFileOperationInfo, true);
    assert.equal(self.canUseFileOperationLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 5);
    assert.equal(self.canRead, true);
    assert.equal(self.canWrite, true);
    assert.equal(self.readFileBytes, 20000000);
    assert.equal(self.writeChars, 2000000);
    assert.equal(self.writeBytes, 20000000);
    assert.equal(self.listFiles, 2000);
    assert.equal(self.walkDepth, 12);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "folinfo-ext", "folinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "folinfo-ext", "folinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "folinfo-ext", "folinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "folinfo-ext");
  }
});

test("file operation limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nofolinfo-ext", version: "1.0.0", apiVersion: "^1.68.0", main: "main.js",
    contributes: { commands: [
      { command: "nofolinfo.all", title: "All" },
      { command: "nofolinfo.self", title: "Self" },
      { command: "nofolinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.fileOperationInfo", "workbench.storageLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nofolinfo.all", async () => touwa.fileOperationLimitInfo.getAll());
      touwa.commands.registerCommand("nofolinfo.self", async () => touwa.fileOperationLimitInfo.getSelf());
      touwa.commands.registerCommand("nofolinfo.ok", async () => touwa.storageLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.75.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 202, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nofolinfo-ext", "nofolinfo.all"), /workbench\.fileOperationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nofolinfo-ext", "nofolinfo.self"), /workbench\.fileOperationLimitInfo/);
    const counts = await invokeExtensionCommand("user", "nofolinfo-ext", "nofolinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nofolinfo-ext");
  }
});

// 📝 検索制限の情報（拡張API 1.69.0）。検索制限まわりの規則と
// 📝 この拡張自身の検索可否・上限・直近の検索回数・宣言・登録の
// 📝 件数の参照のみで、検索結果の本文・絶対パス・他の拡張の状態は
// 📝 返さず、上限の変更もできないこと。
test("search limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "slinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.69.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "slinfo.all", title: "All" },
        { command: "slinfo.results", title: "Results" },
        { command: "slinfo.one", title: "One" },
        { command: "slinfo.unknown", title: "Unknown" },
        { command: "slinfo.format", title: "Format" },
        { command: "slinfo.counts", title: "Counts" },
        { command: "slinfo.self", title: "Self" },
        { command: "slinfo.badLimit", title: "Bad Limit" },
        { command: "slinfo.badCategory", title: "Bad Category" },
        { command: "slinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workspace.search", "workbench.search",
      "workbench.searchInfo",
      "workbench.searchLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("slinfo.all", async () => touwa.searchLimitInfo.getAll());
      touwa.commands.registerCommand("slinfo.results", async () => touwa.searchLimitInfo.getAll({ category: "results", maxResults: 1 }));
      touwa.commands.registerCommand("slinfo.one", async () => touwa.searchLimitInfo.get("results.maxResults"));
      touwa.commands.registerCommand("slinfo.unknown", async () => touwa.searchLimitInfo.get("results.unknown"));
      touwa.commands.registerCommand("slinfo.format", async () => touwa.searchLimitInfo.getFormat());
      touwa.commands.registerCommand("slinfo.counts", async () => touwa.searchLimitInfo.getCounts());
      touwa.commands.registerCommand("slinfo.self", async () => touwa.searchLimitInfo.getSelf());
      touwa.commands.registerCommand("slinfo.badLimit", async () => touwa.searchLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("slinfo.badCategory", async () => touwa.searchLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("slinfo.badId", async () => touwa.searchLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.76.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 203,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "query.length");
    assert.equal(all.rules.at(-1).id, "access.readOnly");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const results = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.results");
    assert.equal(results.total, 3);
    assert.equal(results.rules.length, 1);
    assert.equal(results.truncated, true);
    const one = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.one");
    assert.equal(one.category, "results");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["resultsDefault", 200],
      ["resultsMax", 500],
      ["matchesCollected", 500],
      ["resultsRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "slinfo-ext", "slinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "query", "pattern", "scope", "results", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      query: 3, pattern: 2, scope: 3, results: 3,
      request: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 25);
    assert.equal(counts.totalExamples, 10);
    const self = await invokeExtensionCommand("user", "slinfo-ext", "slinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseSearchInfo", "canUseSearchLimitInfo",
      "ruleCount", "categoryCount", "canSearch", "canWorkbenchSearch",
      "recentSearchCount", "queryChars", "resultsMax",
      "searchesPerWindow",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseSearchInfo, true);
    assert.equal(self.canUseSearchLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canSearch, true);
    assert.equal(self.canWorkbenchSearch, true);
    assert.equal(self.recentSearchCount, 0);
    assert.equal(self.queryChars, 200);
    assert.equal(self.resultsMax, 500);
    assert.equal(self.searchesPerWindow, 10);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "slinfo-ext", "slinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "slinfo-ext");
  }
});

test("search limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noslinfo-ext", version: "1.0.0", apiVersion: "^1.69.0", main: "main.js",
    contributes: { commands: [
      { command: "noslinfo.all", title: "All" },
      { command: "noslinfo.self", title: "Self" },
      { command: "noslinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.searchInfo", "workbench.fileOperationLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noslinfo.all", async () => touwa.searchLimitInfo.getAll());
      touwa.commands.registerCommand("noslinfo.self", async () => touwa.searchLimitInfo.getSelf());
      touwa.commands.registerCommand("noslinfo.ok", async () => touwa.fileOperationLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.76.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 204, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noslinfo-ext", "noslinfo.all"), /workbench\.searchLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noslinfo-ext", "noslinfo.self"), /workbench\.searchLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noslinfo-ext", "noslinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noslinfo-ext");
  }
});

// 📝 言語機能制限の情報（拡張API 1.70.0）。言語機能制限まわりの規則と
// 📝 この拡張自身の提供可否・件数・上限・直近の要求回数・宣言・登録の
// 📝 件数の参照のみで、文書本文・絶対パス・他の拡張の状態は返さず、
// 📝 上限の変更もできないこと。
test("language feature limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "lflinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.70.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "lflinfo.all", title: "All" },
        { command: "lflinfo.completion", title: "Completion" },
        { command: "lflinfo.one", title: "One" },
        { command: "lflinfo.unknown", title: "Unknown" },
        { command: "lflinfo.format", title: "Format" },
        { command: "lflinfo.counts", title: "Counts" },
        { command: "lflinfo.self", title: "Self" },
        { command: "lflinfo.badLimit", title: "Bad Limit" },
        { command: "lflinfo.badCategory", title: "Bad Category" },
        { command: "lflinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "languages",
      "workbench.languageFeatureInfo",
      "workbench.languageFeatureLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("lflinfo.all", async () => touwa.languageFeatureLimitInfo.getAll());
      touwa.commands.registerCommand("lflinfo.completion", async () => touwa.languageFeatureLimitInfo.getAll({ category: "completion", maxResults: 1 }));
      touwa.commands.registerCommand("lflinfo.one", async () => touwa.languageFeatureLimitInfo.get("completion.items"));
      touwa.commands.registerCommand("lflinfo.unknown", async () => touwa.languageFeatureLimitInfo.get("completion.unknown"));
      touwa.commands.registerCommand("lflinfo.format", async () => touwa.languageFeatureLimitInfo.getFormat());
      touwa.commands.registerCommand("lflinfo.counts", async () => touwa.languageFeatureLimitInfo.getCounts());
      touwa.commands.registerCommand("lflinfo.self", async () => touwa.languageFeatureLimitInfo.getSelf());
      touwa.commands.registerCommand("lflinfo.badLimit", async () => touwa.languageFeatureLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("lflinfo.badCategory", async () => touwa.languageFeatureLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("lflinfo.badId", async () => touwa.languageFeatureLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.77.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 205,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "provider.kinds");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const completion = await invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.completion");
    assert.equal(completion.total, 3);
    assert.equal(completion.rules.length, 1);
    assert.equal(completion.truncated, true);
    const one = await invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.one");
    assert.equal(one.category, "completion");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["completionItemsPerProvider", 200],
      ["completionItemsTotal", 500],
      ["completionRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "provider", "selector", "completion", "hover",
      "definition", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      provider: 3, selector: 2, completion: 3, hover: 2,
      definition: 2, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 37);
    assert.equal(counts.totalExamples, 9);
    const self = await invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseLanguageFeatureInfo", "canUseLanguageFeatureLimitInfo",
      "ruleCount", "categoryCount", "canProvideLanguageFeatures",
      "providerCount", "completionProviderCount", "hoverProviderCount",
      "definitionProviderCount", "recentRequestCount",
      "providersPerExtension", "completionItemsTotal", "requestsPerWindow",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseLanguageFeatureInfo, true);
    assert.equal(self.canUseLanguageFeatureLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 7);
    assert.equal(self.canProvideLanguageFeatures, true);
    assert.equal(self.providerCount, 0);
    assert.equal(self.completionProviderCount, 0);
    assert.equal(self.hoverProviderCount, 0);
    assert.equal(self.definitionProviderCount, 0);
    assert.equal(self.recentRequestCount, 0);
    assert.equal(self.providersPerExtension, 12);
    assert.equal(self.completionItemsTotal, 500);
    assert.equal(self.requestsPerWindow, 200);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "lflinfo-ext", "lflinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "lflinfo-ext");
  }
});

test("language feature limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nolflinfo-ext", version: "1.0.0", apiVersion: "^1.70.0", main: "main.js",
    contributes: { commands: [
      { command: "nolflinfo.all", title: "All" },
      { command: "nolflinfo.self", title: "Self" },
      { command: "nolflinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.languageFeatureInfo", "workbench.searchLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nolflinfo.all", async () => touwa.languageFeatureLimitInfo.getAll());
      touwa.commands.registerCommand("nolflinfo.self", async () => touwa.languageFeatureLimitInfo.getSelf());
      touwa.commands.registerCommand("nolflinfo.ok", async () => touwa.searchLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.77.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 206, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nolflinfo-ext", "nolflinfo.all"), /workbench\.languageFeatureLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nolflinfo-ext", "nolflinfo.self"), /workbench\.languageFeatureLimitInfo/);
    const counts = await invokeExtensionCommand("user", "nolflinfo-ext", "nolflinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nolflinfo-ext");
  }
});

// 📝 診断制限の情報（拡張API 1.71.0）。診断制限まわりの規則と
// 📝 この拡張自身の表示可否・件数・上限・宣言・登録の件数の参照のみで、
// 📝 診断の本文・対象パス・他の拡張の状態は返さず、上限の変更も
// 📝 できないこと。
test("diagnostic limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "dlinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.71.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "dlinfo.all", title: "All" },
        { command: "dlinfo.item", title: "Item" },
        { command: "dlinfo.one", title: "One" },
        { command: "dlinfo.unknown", title: "Unknown" },
        { command: "dlinfo.format", title: "Format" },
        { command: "dlinfo.counts", title: "Counts" },
        { command: "dlinfo.self", title: "Self" },
        { command: "dlinfo.badLimit", title: "Bad Limit" },
        { command: "dlinfo.badCategory", title: "Bad Category" },
        { command: "dlinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "diagnostics",
      "workbench.diagnosticInfo",
      "workbench.diagnosticLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("dlinfo.all", async () => touwa.diagnosticLimitInfo.getAll());
      touwa.commands.registerCommand("dlinfo.item", async () => touwa.diagnosticLimitInfo.getAll({ category: "item", maxResults: 1 }));
      touwa.commands.registerCommand("dlinfo.one", async () => touwa.diagnosticLimitInfo.get("item.count"));
      touwa.commands.registerCommand("dlinfo.unknown", async () => touwa.diagnosticLimitInfo.get("item.unknown"));
      touwa.commands.registerCommand("dlinfo.format", async () => touwa.diagnosticLimitInfo.getFormat());
      touwa.commands.registerCommand("dlinfo.counts", async () => touwa.diagnosticLimitInfo.getCounts());
      touwa.commands.registerCommand("dlinfo.self", async () => touwa.diagnosticLimitInfo.getSelf());
      touwa.commands.registerCommand("dlinfo.badLimit", async () => touwa.diagnosticLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("dlinfo.badCategory", async () => touwa.diagnosticLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("dlinfo.badId", async () => touwa.diagnosticLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.78.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 207,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "collection.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const item = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.item");
    assert.equal(item.total, 3);
    assert.equal(item.rules.length, 1);
    assert.equal(item.truncated, true);
    const one = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.one");
    assert.equal(one.category, "item");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["diagnosticsPerCollection", 500],
      ["itemRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "collection", "item", "severity", "range", "text", "path", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      collection: 3, item: 3, severity: 2, range: 2,
      text: 3, path: 2, access: 1,
    });
    assert.equal(counts.totalLimits, 23);
    assert.equal(counts.totalExamples, 7);
    const self = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseDiagnosticInfo", "canUseDiagnosticLimitInfo",
      "ruleCount", "categoryCount", "canPublishDiagnostics",
      "collectionCount", "diagnosticCount", "maxDiagnosticsInCollection",
      "errorCount", "warningCount", "informationCount", "hintCount",
      "collectionsPerExtension", "diagnosticsPerCollection",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseDiagnosticInfo, true);
    assert.equal(self.canUseDiagnosticLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 7);
    assert.equal(self.canPublishDiagnostics, true);
    assert.equal(self.collectionCount, 0);
    assert.equal(self.diagnosticCount, 0);
    assert.equal(self.maxDiagnosticsInCollection, 0);
    assert.equal(self.errorCount, 0);
    assert.equal(self.warningCount, 0);
    assert.equal(self.informationCount, 0);
    assert.equal(self.hintCount, 0);
    assert.equal(self.collectionsPerExtension, 4);
    assert.equal(self.diagnosticsPerCollection, 500);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "dlinfo-ext");
  }
});

test("diagnostic limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodlinfo-ext", version: "1.0.0", apiVersion: "^1.71.0", main: "main.js",
    contributes: { commands: [
      { command: "nodlinfo.all", title: "All" },
      { command: "nodlinfo.self", title: "Self" },
      { command: "nodlinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.diagnosticInfo", "workbench.languageFeatureLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nodlinfo.all", async () => touwa.diagnosticLimitInfo.getAll());
      touwa.commands.registerCommand("nodlinfo.self", async () => touwa.diagnosticLimitInfo.getSelf());
      touwa.commands.registerCommand("nodlinfo.ok", async () => touwa.languageFeatureLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.78.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 208, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nodlinfo-ext", "nodlinfo.all"), /workbench\.diagnosticLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nodlinfo-ext", "nodlinfo.self"), /workbench\.diagnosticLimitInfo/);
    const counts = await invokeExtensionCommand("user", "nodlinfo-ext", "nodlinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nodlinfo-ext");
  }
});

// 📝 タスク実行制限の情報の追随（拡張API 1.72.0）。タスク実行制限
// 📝 まわりの規則とこの拡張自身の提供・実行可否・件数・上限・宣言・
// 📝 登録の件数の参照のみで、コマンド文字列・引数の値・出力・他の
// 📝 拡張の状態は返さず、上限の変更もできないこと。
test("task execution limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "tlinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.72.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tlinfo.all", title: "All" },
        { command: "tlinfo.definition", title: "Definition" },
        { command: "tlinfo.one", title: "One" },
        { command: "tlinfo.unknown", title: "Unknown" },
        { command: "tlinfo.format", title: "Format" },
        { command: "tlinfo.counts", title: "Counts" },
        { command: "tlinfo.self", title: "Self" },
        { command: "tlinfo.badLimit", title: "Bad Limit" },
        { command: "tlinfo.badCategory", title: "Bad Category" },
        { command: "tlinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "tasks", "workbench.tasks",
      "workbench.taskExecutionInfo",
      "workbench.taskExecutionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("tlinfo.all", async () => touwa.taskExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("tlinfo.definition", async () => touwa.taskExecutionLimitInfo.getAll({ category: "definition", maxResults: 1 }));
      touwa.commands.registerCommand("tlinfo.one", async () => touwa.taskExecutionLimitInfo.get("definition.counts"));
      touwa.commands.registerCommand("tlinfo.unknown", async () => touwa.taskExecutionLimitInfo.get("definition.unknown"));
      touwa.commands.registerCommand("tlinfo.format", async () => touwa.taskExecutionLimitInfo.getFormat());
      touwa.commands.registerCommand("tlinfo.counts", async () => touwa.taskExecutionLimitInfo.getCounts());
      touwa.commands.registerCommand("tlinfo.self", async () => touwa.taskExecutionLimitInfo.getSelf());
      touwa.commands.registerCommand("tlinfo.badLimit", async () => touwa.taskExecutionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("tlinfo.badCategory", async () => touwa.taskExecutionLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("tlinfo.badId", async () => touwa.taskExecutionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.79.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 209,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "provider.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const definition = await invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.definition");
    assert.equal(definition.total, 4);
    assert.equal(definition.rules.length, 1);
    assert.equal(definition.truncated, true);
    const one = await invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.one");
    assert.equal(one.category, "definition");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["providedTasksPerProvider", 50],
      ["providedTasksTotal", 200],
      ["workspaceTasks", 20],
      ["definitionRuleCount", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "provider", "definition", "execution", "output", "concurrency", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      provider: 3, definition: 4, execution: 4,
      output: 2, concurrency: 2, access: 1,
    });
    assert.equal(counts.totalLimits, 37);
    assert.equal(counts.totalExamples, 6);
    const self = await invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseTaskExecutionInfo", "canUseTaskExecutionLimitInfo",
      "ruleCount", "categoryCount", "canProvideTasks",
      "canRunWorkbenchTasks", "providerCount", "providedTaskCount",
      "runningProvidedTaskCount", "runningWorkbenchTaskCount",
      "lastResultCount", "providersPerExtension", "providedTasksTotal",
      "runningWorkbenchTasksPerExtension", "timeoutMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseTaskExecutionInfo, true);
    assert.equal(self.canUseTaskExecutionLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canProvideTasks, true);
    assert.equal(self.canRunWorkbenchTasks, true);
    assert.equal(self.providerCount, 0);
    assert.equal(self.providedTaskCount, 0);
    assert.equal(self.runningProvidedTaskCount, 0);
    assert.equal(self.runningWorkbenchTaskCount, 0);
    assert.equal(self.lastResultCount, 0);
    assert.equal(self.providersPerExtension, 8);
    assert.equal(self.providedTasksTotal, 200);
    assert.equal(self.runningWorkbenchTasksPerExtension, 4);
    assert.equal(self.timeoutMs, 120000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "tlinfo-ext", "tlinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "tlinfo-ext");
  }
});

test("task execution limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notlinfo-ext", version: "1.0.0", apiVersion: "^1.72.0", main: "main.js",
    contributes: { commands: [
      { command: "notlinfo.all", title: "All" },
      { command: "notlinfo.self", title: "Self" },
      { command: "notlinfo.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.taskExecutionInfo", "workbench.diagnosticLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notlinfo.all", async () => touwa.taskExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("notlinfo.self", async () => touwa.taskExecutionLimitInfo.getSelf());
      touwa.commands.registerCommand("notlinfo.ok", async () => touwa.diagnosticLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.79.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 210, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notlinfo-ext", "notlinfo.all"), /workbench\.taskExecutionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notlinfo-ext", "notlinfo.self"), /workbench\.taskExecutionLimitInfo/);
    const counts = await invokeExtensionCommand("user", "notlinfo-ext", "notlinfo.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "notlinfo-ext");
  }
});

// 📝 デバッグ実行制限の情報の追随（拡張API 1.73.0）。デバッグ実行制限
// 📝 まわりの規則とこの拡張自身の開始・提供・参照可否・件数・上限・宣言・
// 📝 登録の件数の参照のみで、コマンド文字列・引数の値・変数の値・出力・
// 📝 他の拡張の状態は返さず、上限の変更もできないこと。
test("debug execution limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "dlinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.73.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "dlinfo2.all", title: "All" },
        { command: "dlinfo2.definition", title: "Definition" },
        { command: "dlinfo2.one", title: "One" },
        { command: "dlinfo2.unknown", title: "Unknown" },
        { command: "dlinfo2.format", title: "Format" },
        { command: "dlinfo2.counts", title: "Counts" },
        { command: "dlinfo2.self", title: "Self" },
        { command: "dlinfo2.badLimit", title: "Bad Limit" },
        { command: "dlinfo2.badCategory", title: "Bad Category" },
        { command: "dlinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "debug.start", "debug.configurations", "workbench.debug",
      "workbench.debugExecutionInfo",
      "workbench.debugExecutionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("dlinfo2.all", async () => touwa.debugExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("dlinfo2.definition", async () => touwa.debugExecutionLimitInfo.getAll({ category: "definition", maxResults: 1 }));
      touwa.commands.registerCommand("dlinfo2.one", async () => touwa.debugExecutionLimitInfo.get("definition.counts"));
      touwa.commands.registerCommand("dlinfo2.unknown", async () => touwa.debugExecutionLimitInfo.get("definition.unknown"));
      touwa.commands.registerCommand("dlinfo2.format", async () => touwa.debugExecutionLimitInfo.getFormat());
      touwa.commands.registerCommand("dlinfo2.counts", async () => touwa.debugExecutionLimitInfo.getCounts());
      touwa.commands.registerCommand("dlinfo2.self", async () => touwa.debugExecutionLimitInfo.getSelf());
      touwa.commands.registerCommand("dlinfo2.badLimit", async () => touwa.debugExecutionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("dlinfo2.badCategory", async () => touwa.debugExecutionLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("dlinfo2.badId", async () => touwa.debugExecutionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.80.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 211,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "provider.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const definition = await invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.definition");
    assert.equal(definition.total, 4);
    assert.equal(definition.rules.length, 1);
    assert.equal(definition.truncated, true);
    const one = await invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.one");
    assert.equal(one.category, "definition");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["providedConfigurationsPerProvider", 50],
      ["providedConfigurationsTotal", 200],
      ["definitionRuleCount", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "provider", "definition", "adapter", "execution", "state", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      provider: 3, definition: 4, adapter: 2,
      execution: 4, state: 2, access: 1,
    });
    assert.equal(counts.totalLimits, 45);
    assert.equal(counts.totalExamples, 7);
    const self = await invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseDebugExecutionInfo", "canUseDebugExecutionLimitInfo",
      "ruleCount", "categoryCount", "canStartDebugging",
      "canProvideConfigurations", "canReadSession", "providerCount",
      "providedConfigurationCount", "debugging", "providersPerExtension",
      "providedConfigurationsTotal", "breakpoints", "dapRequestTimeoutMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseDebugExecutionInfo, true);
    assert.equal(self.canUseDebugExecutionLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canStartDebugging, true);
    assert.equal(self.canProvideConfigurations, true);
    assert.equal(self.canReadSession, true);
    assert.equal(self.providerCount, 0);
    assert.equal(self.providedConfigurationCount, 0);
    assert.equal(self.debugging, false);
    assert.equal(self.providersPerExtension, 8);
    assert.equal(self.providedConfigurationsTotal, 200);
    assert.equal(self.breakpoints, 500);
    assert.equal(self.dapRequestTimeoutMs, 30000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 6);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo2-ext", "dlinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "dlinfo2-ext");
  }
});

test("debug execution limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodlinfo2-ext", version: "1.0.0", apiVersion: "^1.73.0", main: "main.js",
    contributes: { commands: [
      { command: "nodlinfo2.all", title: "All" },
      { command: "nodlinfo2.self", title: "Self" },
      { command: "nodlinfo2.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.debugExecutionInfo", "workbench.taskExecutionLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nodlinfo2.all", async () => touwa.debugExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("nodlinfo2.self", async () => touwa.debugExecutionLimitInfo.getSelf());
      touwa.commands.registerCommand("nodlinfo2.ok", async () => touwa.taskExecutionLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.80.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 212, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nodlinfo2-ext", "nodlinfo2.all"), /workbench\.debugExecutionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nodlinfo2-ext", "nodlinfo2.self"), /workbench\.debugExecutionLimitInfo/);
    const counts = await invokeExtensionCommand("user", "nodlinfo2-ext", "nodlinfo2.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nodlinfo2-ext");
  }
});

// 📝 ターミナル制限の情報の追随（拡張API 1.74.0）。ターミナル制限
// 📝 まわりの規則とこの拡張自身の作成・参照可否・件数・上限・宣言・
// 📝 登録の件数の参照のみで、出力・入力・他の拡張の状態は返さず、
// 📝 上限の変更もできないこと。
test("terminal limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "tlinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.74.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tlinfo2.all", title: "All" },
        { command: "tlinfo2.input", title: "Input" },
        { command: "tlinfo2.one", title: "One" },
        { command: "tlinfo2.unknown", title: "Unknown" },
        { command: "tlinfo2.format", title: "Format" },
        { command: "tlinfo2.counts", title: "Counts" },
        { command: "tlinfo2.self", title: "Self" },
        { command: "tlinfo2.badLimit", title: "Bad Limit" },
        { command: "tlinfo2.badCategory", title: "Bad Category" },
        { command: "tlinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "terminal.create", "workbench.terminals",
      "workbench.terminalInfo",
      "workbench.terminalLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("tlinfo2.all", async () => touwa.terminalLimitInfo.getAll());
      touwa.commands.registerCommand("tlinfo2.input", async () => touwa.terminalLimitInfo.getAll({ category: "input", maxResults: 1 }));
      touwa.commands.registerCommand("tlinfo2.one", async () => touwa.terminalLimitInfo.get("input.writeCaps"));
      touwa.commands.registerCommand("tlinfo2.unknown", async () => touwa.terminalLimitInfo.get("input.unknown"));
      touwa.commands.registerCommand("tlinfo2.format", async () => touwa.terminalLimitInfo.getFormat());
      touwa.commands.registerCommand("tlinfo2.counts", async () => touwa.terminalLimitInfo.getCounts());
      touwa.commands.registerCommand("tlinfo2.self", async () => touwa.terminalLimitInfo.getSelf());
      touwa.commands.registerCommand("tlinfo2.badLimit", async () => touwa.terminalLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("tlinfo2.badCategory", async () => touwa.terminalLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("tlinfo2.badId", async () => touwa.terminalLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.81.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 213,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "creation.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const input = await invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.input");
    assert.equal(input.total, 3);
    assert.equal(input.rules.length, 1);
    assert.equal(input.truncated, true);
    const one = await invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.one");
    assert.equal(one.category, "input");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["ptyWriteChars", 1000000],
      ["pipeWriteCharsTotal", 8000000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "creation", "shell", "input", "output", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      creation: 3, shell: 3, input: 3,
      output: 2, lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 32);
    assert.equal(counts.totalExamples, 5);
    const self = await invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseTerminalInfo", "canUseTerminalLimitInfo",
      "ruleCount", "categoryCount", "canCreateTerminal",
      "canReadTerminals", "terminalCount", "ptyCount", "pipeCount",
      "terminalsPerExtension", "sendTextChars", "killGraceMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseTerminalInfo, true);
    assert.equal(self.canUseTerminalLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canCreateTerminal, true);
    assert.equal(self.canReadTerminals, true);
    assert.equal(self.terminalCount, 0);
    assert.equal(self.ptyCount, 0);
    assert.equal(self.pipeCount, 0);
    assert.equal(self.terminalsPerExtension, 4);
    assert.equal(self.sendTextChars, 10000);
    assert.equal(self.killGraceMs, 1500);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "tlinfo2-ext", "tlinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "tlinfo2-ext");
  }
});

test("terminal limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notlinfo2-ext", version: "1.0.0", apiVersion: "^1.74.0", main: "main.js",
    contributes: { commands: [
      { command: "notlinfo2.all", title: "All" },
      { command: "notlinfo2.self", title: "Self" },
      { command: "notlinfo2.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.terminalInfo", "workbench.debugExecutionLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notlinfo2.all", async () => touwa.terminalLimitInfo.getAll());
      touwa.commands.registerCommand("notlinfo2.self", async () => touwa.terminalLimitInfo.getSelf());
      touwa.commands.registerCommand("notlinfo2.ok", async () => touwa.debugExecutionLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.81.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 214, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notlinfo2-ext", "notlinfo2.all"), /workbench\.terminalLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notlinfo2-ext", "notlinfo2.self"), /workbench\.terminalLimitInfo/);
    const counts = await invokeExtensionCommand("user", "notlinfo2-ext", "notlinfo2.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "notlinfo2-ext");
  }
});

// 📝 出力制限の情報の追随（拡張API 1.75.0）。出力制限まわりの
// 📝 規則とこの拡張自身の書き込み・参照可否・件数・上限・宣言・
// 📝 登録の件数の参照のみで、本文・チャンネル名・他の拡張の状態は
// 📝 返さず、上限の変更もできないこと。
test("output limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "olinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.75.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "olinfo2.all", title: "All" },
        { command: "olinfo2.writing", title: "Writing" },
        { command: "olinfo2.one", title: "One" },
        { command: "olinfo2.unknown", title: "Unknown" },
        { command: "olinfo2.format", title: "Format" },
        { command: "olinfo2.counts", title: "Counts" },
        { command: "olinfo2.self", title: "Self" },
        { command: "olinfo2.badLimit", title: "Bad Limit" },
        { command: "olinfo2.badCategory", title: "Bad Category" },
        { command: "olinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "output",
      "workbench.outputInfo",
      "workbench.outputLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("olinfo2.all", async () => touwa.outputLimitInfo.getAll());
      touwa.commands.registerCommand("olinfo2.writing", async () => touwa.outputLimitInfo.getAll({ category: "writing", maxResults: 1 }));
      touwa.commands.registerCommand("olinfo2.one", async () => touwa.outputLimitInfo.get("writing.append"));
      touwa.commands.registerCommand("olinfo2.unknown", async () => touwa.outputLimitInfo.get("writing.unknown"));
      touwa.commands.registerCommand("olinfo2.format", async () => touwa.outputLimitInfo.getFormat());
      touwa.commands.registerCommand("olinfo2.counts", async () => touwa.outputLimitInfo.getCounts());
      touwa.commands.registerCommand("olinfo2.self", async () => touwa.outputLimitInfo.getSelf());
      touwa.commands.registerCommand("olinfo2.badLimit", async () => touwa.outputLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("olinfo2.badCategory", async () => touwa.outputLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("olinfo2.badId", async () => touwa.outputLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.82.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 215,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "creation.count");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const writing = await invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.writing");
    assert.equal(writing.total, 3);
    assert.equal(writing.rules.length, 1);
    assert.equal(writing.truncated, true);
    const one = await invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.one");
    assert.equal(one.category, "writing");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["appendChars", 10000],
      ["writingRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "creation", "writing", "retention", "display", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      creation: 3, writing: 3, retention: 3,
      display: 3, lifecycle: 2, access: 2,
    });
    assert.equal(counts.totalLimits, 20);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseOutputInfo", "canUseOutputLimitInfo",
      "ruleCount", "categoryCount", "canWriteOutput",
      "channelCount", "visibleCount", "retainedChars",
      "channelsPerExtension", "nameChars", "appendChars",
      "retainedCharsPerChannel",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseOutputInfo, true);
    assert.equal(self.canUseOutputLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canWriteOutput, true);
    assert.equal(self.channelCount, 0);
    assert.equal(self.visibleCount, 0);
    assert.equal(self.retainedChars, 0);
    assert.equal(self.channelsPerExtension, 4);
    assert.equal(self.nameChars, 64);
    assert.equal(self.appendChars, 10000);
    assert.equal(self.retainedCharsPerChannel, 50000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "olinfo2-ext", "olinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "olinfo2-ext");
  }
});

test("output limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noolinfo2-ext", version: "1.0.0", apiVersion: "^1.75.0", main: "main.js",
    contributes: { commands: [
      { command: "noolinfo2.all", title: "All" },
      { command: "noolinfo2.self", title: "Self" },
      { command: "noolinfo2.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.outputInfo", "workbench.terminalLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noolinfo2.all", async () => touwa.outputLimitInfo.getAll());
      touwa.commands.registerCommand("noolinfo2.self", async () => touwa.outputLimitInfo.getSelf());
      touwa.commands.registerCommand("noolinfo2.ok", async () => touwa.terminalLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.82.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 216, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noolinfo2-ext", "noolinfo2.all"), /workbench\.outputLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noolinfo2-ext", "noolinfo2.self"), /workbench\.outputLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noolinfo2-ext", "noolinfo2.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noolinfo2-ext");
  }
});


// 🔔 通知制限の情報の追随（拡張API 1.76.0）。通知制限まわりの
// 🔔 規則とこの拡張自身の表示・参照可否・件数・上限・宣言・
// 🔔 登録の件数の参照のみで、本文・ボタン表示名・他の拡張の状態は
// 🔔 返さず、上限の変更もできないこと。
test("notification limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "nlinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.76.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "nlinfo2.all", title: "All" },
        { command: "nlinfo2.pending", title: "Pending" },
        { command: "nlinfo2.one", title: "One" },
        { command: "nlinfo2.unknown", title: "Unknown" },
        { command: "nlinfo2.format", title: "Format" },
        { command: "nlinfo2.counts", title: "Counts" },
        { command: "nlinfo2.self", title: "Self" },
        { command: "nlinfo2.badLimit", title: "Bad Limit" },
        { command: "nlinfo2.badCategory", title: "Bad Category" },
        { command: "nlinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "notifications",
      "workbench.notificationInfo",
      "workbench.notificationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nlinfo2.all", async () => touwa.notificationLimitInfo.getAll());
      touwa.commands.registerCommand("nlinfo2.pending", async () => touwa.notificationLimitInfo.getAll({ category: "pending", maxResults: 1 }));
      touwa.commands.registerCommand("nlinfo2.one", async () => touwa.notificationLimitInfo.get("pending.count"));
      touwa.commands.registerCommand("nlinfo2.unknown", async () => touwa.notificationLimitInfo.get("pending.unknown"));
      touwa.commands.registerCommand("nlinfo2.format", async () => touwa.notificationLimitInfo.getFormat());
      touwa.commands.registerCommand("nlinfo2.counts", async () => touwa.notificationLimitInfo.getCounts());
      touwa.commands.registerCommand("nlinfo2.self", async () => touwa.notificationLimitInfo.getSelf());
      touwa.commands.registerCommand("nlinfo2.badLimit", async () => touwa.notificationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("nlinfo2.badCategory", async () => touwa.notificationLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("nlinfo2.badId", async () => touwa.notificationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.83.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 217,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "message.body");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const pending = await invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.pending");
    assert.equal(pending.total, 3);
    assert.equal(pending.rules.length, 1);
    assert.equal(pending.truncated, true);
    const one = await invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.one");
    assert.equal(one.category, "pending");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["pendingPerExtension", 4],
      ["pendingRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "message", "actions", "pending", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      message: 3, actions: 3, pending: 3,
      delivery: 2, lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 20);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseNotificationInfo", "canUseNotificationLimitInfo",
      "ruleCount", "categoryCount", "canNotify",
      "pendingCount", "pendingActionCount",
      "messageChars", "actions", "actionTitleChars",
      "pendingPerExtension", "timeoutMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseNotificationInfo, true);
    assert.equal(self.canUseNotificationLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canNotify, true);
    assert.equal(self.pendingCount, 0);
    assert.equal(self.pendingActionCount, 0);
    assert.equal(self.messageChars, 1000);
    assert.equal(self.actions, 4);
    assert.equal(self.actionTitleChars, 64);
    assert.equal(self.pendingPerExtension, 4);
    assert.equal(self.timeoutMs, 120000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "nlinfo2-ext", "nlinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "nlinfo2-ext");
  }
});

test("notification limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nonlinfo2-ext", version: "1.0.0", apiVersion: "^1.76.0", main: "main.js",
    contributes: { commands: [
      { command: "nonlinfo2.all", title: "All" },
      { command: "nonlinfo2.self", title: "Self" },
      { command: "nonlinfo2.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.notificationInfo", "workbench.outputLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nonlinfo2.all", async () => touwa.notificationLimitInfo.getAll());
      touwa.commands.registerCommand("nonlinfo2.self", async () => touwa.notificationLimitInfo.getSelf());
      touwa.commands.registerCommand("nonlinfo2.ok", async () => touwa.outputLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.83.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 218, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nonlinfo2-ext", "nonlinfo2.all"), /workbench\.notificationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nonlinfo2-ext", "nonlinfo2.self"), /workbench\.notificationLimitInfo/);
    const counts = await invokeExtensionCommand("user", "nonlinfo2-ext", "nonlinfo2.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "nonlinfo2-ext");
  }
});


// ⏳ 進捗制限の情報の追随（拡張API 1.77.0）。進捗制限まわりの
// ⏳ 規則とこの拡張自身の表示・参照可否・件数・上限・宣言・
// ⏳ 登録の件数の参照のみで、タイトル・メッセージ・他の拡張の状態は
// ⏳ 返さず、上限の変更もできないこと。
test("progress limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "prlinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.77.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "prlinfo2.all", title: "All" },
        { command: "prlinfo2.reporting", title: "Reporting" },
        { command: "prlinfo2.one", title: "One" },
        { command: "prlinfo2.unknown", title: "Unknown" },
        { command: "prlinfo2.format", title: "Format" },
        { command: "prlinfo2.counts", title: "Counts" },
        { command: "prlinfo2.self", title: "Self" },
        { command: "prlinfo2.badLimit", title: "Bad Limit" },
        { command: "prlinfo2.badCategory", title: "Bad Category" },
        { command: "prlinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "progress",
      "workbench.progressInfo",
      "workbench.progressLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("prlinfo2.all", async () => touwa.progressLimitInfo.getAll());
      touwa.commands.registerCommand("prlinfo2.reporting", async () => touwa.progressLimitInfo.getAll({ category: "reporting", maxResults: 1 }));
      touwa.commands.registerCommand("prlinfo2.one", async () => touwa.progressLimitInfo.get("creation.count"));
      touwa.commands.registerCommand("prlinfo2.unknown", async () => touwa.progressLimitInfo.get("creation.unknown"));
      touwa.commands.registerCommand("prlinfo2.format", async () => touwa.progressLimitInfo.getFormat());
      touwa.commands.registerCommand("prlinfo2.counts", async () => touwa.progressLimitInfo.getCounts());
      touwa.commands.registerCommand("prlinfo2.self", async () => touwa.progressLimitInfo.getSelf());
      touwa.commands.registerCommand("prlinfo2.badLimit", async () => touwa.progressLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("prlinfo2.badCategory", async () => touwa.progressLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("prlinfo2.badId", async () => touwa.progressLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.84.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 219,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "creation.count");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const reporting = await invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.reporting");
    assert.equal(reporting.total, 3);
    assert.equal(reporting.rules.length, 1);
    assert.equal(reporting.truncated, true);
    const one = await invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.one");
    assert.equal(one.category, "creation");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["itemsPerExtension", 4],
      ["creationRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "creation", "reporting", "cancellation", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      creation: 3, reporting: 3, cancellation: 3,
      delivery: 2, lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 20);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseProgressInfo", "canUseProgressLimitInfo",
      "ruleCount", "categoryCount", "canReportProgress",
      "activeCount", "cancellableCount", "cancelledCount",
      "determinateCount", "itemsPerExtension", "titleChars",
      "messageChars", "percentMax",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseProgressInfo, true);
    assert.equal(self.canUseProgressLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canReportProgress, true);
    assert.equal(self.activeCount, 0);
    assert.equal(self.cancellableCount, 0);
    assert.equal(self.cancelledCount, 0);
    assert.equal(self.determinateCount, 0);
    assert.equal(self.itemsPerExtension, 4);
    assert.equal(self.titleChars, 128);
    assert.equal(self.messageChars, 256);
    assert.equal(self.percentMax, 100);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "prlinfo2-ext", "prlinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "prlinfo2-ext");
  }
});

test("progress limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noprinfo2-ext", version: "1.0.0", apiVersion: "^1.77.0", main: "main.js",
    contributes: { commands: [
      { command: "noprinfo2.all", title: "All" },
      { command: "noprinfo2.self", title: "Self" },
      { command: "noprinfo2.ok", title: "OK" },
    ] },
    capabilities: ["commands", "workbench.progressInfo", "workbench.notificationLimitInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noprinfo2.all", async () => touwa.progressLimitInfo.getAll());
      touwa.commands.registerCommand("noprinfo2.self", async () => touwa.progressLimitInfo.getSelf());
      touwa.commands.registerCommand("noprinfo2.ok", async () => touwa.notificationLimitInfo.getCounts());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.84.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 220, onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noprinfo2-ext", "noprinfo2.all"), /workbench\.progressLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noprinfo2-ext", "noprinfo2.self"), /workbench\.progressLimitInfo/);
    const counts = await invokeExtensionCommand("user", "noprinfo2-ext", "noprinfo2.ok");
    assert.equal(counts.total, 16);
  } finally {
    stopExtension("user", "noprinfo2-ext");
  }
});


// 🔎 クイックピック制限の情報の追随（拡張API 1.78.0）。
// 🔎 規則とこの拡張自身の表示・参照可否・件数・上限・宣言・
// 🔎 登録の件数の参照のみで、タイトル・項目・他の拡張の状態は
// 🔎 返さず、上限の変更もできないこと。
test("quick pick limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "qplinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.78.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "qplinfo2.all", title: "All" },
        { command: "qplinfo2.text", title: "Text" },
        { command: "qplinfo2.one", title: "One" },
        { command: "qplinfo2.unknown", title: "Unknown" },
        { command: "qplinfo2.format", title: "Format" },
        { command: "qplinfo2.counts", title: "Counts" },
        { command: "qplinfo2.self", title: "Self" },
        { command: "qplinfo2.badLimit", title: "Bad Limit" },
        { command: "qplinfo2.badCategory", title: "Bad Category" },
        { command: "qplinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "quickpick",
      "workbench.quickPickInfo",
      "workbench.quickPickLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("qplinfo2.all", async () => touwa.quickPickLimitInfo.getAll());
      touwa.commands.registerCommand("qplinfo2.text", async () => touwa.quickPickLimitInfo.getAll({ category: "text", maxResults: 1 }));
      touwa.commands.registerCommand("qplinfo2.one", async () => touwa.quickPickLimitInfo.get("items.count"));
      touwa.commands.registerCommand("qplinfo2.unknown", async () => touwa.quickPickLimitInfo.get("items.unknown"));
      touwa.commands.registerCommand("qplinfo2.format", async () => touwa.quickPickLimitInfo.getFormat());
      touwa.commands.registerCommand("qplinfo2.counts", async () => touwa.quickPickLimitInfo.getCounts());
      touwa.commands.registerCommand("qplinfo2.self", async () => touwa.quickPickLimitInfo.getSelf());
      touwa.commands.registerCommand("qplinfo2.badLimit", async () => touwa.quickPickLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("qplinfo2.badCategory", async () => touwa.quickPickLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("qplinfo2.badId", async () => touwa.quickPickLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.85.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 220,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "items.count");
    assert.equal(all.rules.at(-1).id, "access.ownership");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const text = await invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.text");
    assert.equal(text.total, 3);
    assert.equal(text.rules.length, 1);
    assert.equal(text.truncated, true);
    const one = await invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.one");
    assert.equal(one.category, "items");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["items", 200],
      ["itemsRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "items", "text", "selection", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      items: 3, text: 3, selection: 3,
      delivery: 2, lifecycle: 3, access: 2,
    });
    assert.equal(counts.totalLimits, 23);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseQuickPickInfo", "canUseQuickPickLimitInfo",
      "ruleCount", "categoryCount", "canShowQuickPick",
      "pendingCount", "pendingItemCount", "canPickMany",
      "items", "labelChars", "descriptionChars", "detailChars",
      "placeHolderChars", "valueChars", "pendingPerWindow", "timeoutMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseQuickPickInfo, true);
    assert.equal(self.canUseQuickPickLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canShowQuickPick, true);
    assert.equal(self.pendingCount, 0);
    assert.equal(self.pendingItemCount, 0);
    assert.equal(self.canPickMany, false);
    assert.equal(self.items, 200);
    assert.equal(self.labelChars, 128);
    assert.equal(self.descriptionChars, 256);
    assert.equal(self.detailChars, 512);
    assert.equal(self.placeHolderChars, 128);
    assert.equal(self.valueChars, 1024);
    assert.equal(self.pendingPerWindow, 1);
    assert.equal(self.timeoutMs, 120000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "qplinfo2-ext", "qplinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "qplinfo2-ext");
  }
});

test("quick pick limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noqplinfo2-ext", version: "1.0.0", apiVersion: "^1.78.0", main: "main.js",
    contributes: { commands: [
      { command: "noqplinfo2.all", title: "All" },
      { command: "noqplinfo2.self", title: "Self" },
    ] },
    capabilities: ["commands", "quickpick", "workbench.quickPickInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noqplinfo2.all", async () => touwa.quickPickLimitInfo.getAll());
      touwa.commands.registerCommand("noqplinfo2.self", async () => touwa.quickPickLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.85.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 221,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noqplinfo2-ext", "noqplinfo2.all"), /workbench\.quickPickLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noqplinfo2-ext", "noqplinfo2.self"), /workbench\.quickPickLimitInfo/);
  } finally {
    stopExtension("user", "noqplinfo2-ext");
  }
});

// 🔎 入力ボックス制限の情報の追随（拡張API 1.79.0）。
// 🔎 規則とこの拡張自身の表示・参照可否・件数・上限・宣言・
// 🔎 登録の件数の参照のみで、案内文・初期値・入力結果・他の拡張の状態は
// 🔎 返さず、上限の変更もできないこと。
test("input box limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "iblinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.79.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "iblinfo2.all", title: "All" },
        { command: "iblinfo2.prompt", title: "Text" },
        { command: "iblinfo2.one", title: "One" },
        { command: "iblinfo2.unknown", title: "Unknown" },
        { command: "iblinfo2.format", title: "Format" },
        { command: "iblinfo2.counts", title: "Counts" },
        { command: "iblinfo2.self", title: "Self" },
        { command: "iblinfo2.badLimit", title: "Bad Limit" },
        { command: "iblinfo2.badCategory", title: "Bad Category" },
        { command: "iblinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "inputbox",
      "workbench.inputBoxInfo",
      "workbench.inputBoxLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("iblinfo2.all", async () => touwa.inputBoxLimitInfo.getAll());
      touwa.commands.registerCommand("iblinfo2.prompt", async () => touwa.inputBoxLimitInfo.getAll({ category: "prompt", maxResults: 1 }));
      touwa.commands.registerCommand("iblinfo2.one", async () => touwa.inputBoxLimitInfo.get("prompt.text"));
      touwa.commands.registerCommand("iblinfo2.unknown", async () => touwa.inputBoxLimitInfo.get("prompt.unknown"));
      touwa.commands.registerCommand("iblinfo2.format", async () => touwa.inputBoxLimitInfo.getFormat());
      touwa.commands.registerCommand("iblinfo2.counts", async () => touwa.inputBoxLimitInfo.getCounts());
      touwa.commands.registerCommand("iblinfo2.self", async () => touwa.inputBoxLimitInfo.getSelf());
      touwa.commands.registerCommand("iblinfo2.badLimit", async () => touwa.inputBoxLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("iblinfo2.badCategory", async () => touwa.inputBoxLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("iblinfo2.badId", async () => touwa.inputBoxLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.86.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 222,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "prompt.text");
    assert.equal(all.rules.at(-1).id, "access.unavailable");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const prompt = await invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.prompt");
    assert.equal(prompt.total, 3);
    assert.equal(prompt.rules.length, 1);
    assert.equal(prompt.truncated, true);
    const one = await invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.one");
    assert.equal(one.category, "prompt");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["promptChars", 128],
      ["promptRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "prompt", "password", "result", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      prompt: 3, password: 2, result: 3,
      delivery: 2, lifecycle: 3, access: 3,
    });
    assert.equal(counts.totalLimits, 21);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseInputBoxInfo", "canUseInputBoxLimitInfo",
      "ruleCount", "categoryCount", "canShowInputBox",
      "pendingCount", "pendingPassword",
      "promptChars", "placeHolderChars", "initialValueChars",
      "resultChars", "pendingPerWindow", "timeoutMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseInputBoxInfo, true);
    assert.equal(self.canUseInputBoxLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canShowInputBox, true);
    assert.equal(self.pendingCount, 0);
    assert.equal(self.pendingPassword, false);
    assert.equal(self.promptChars, 128);
    assert.equal(self.placeHolderChars, 128);
    assert.equal(self.initialValueChars, 1024);
    assert.equal(self.resultChars, 4096);
    assert.equal(self.pendingPerWindow, 1);
    assert.equal(self.timeoutMs, 120000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "iblinfo2-ext", "iblinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "iblinfo2-ext");
  }
});

test("input box limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noiblinfo2-ext", version: "1.0.0", apiVersion: "^1.79.0", main: "main.js",
    contributes: { commands: [
      { command: "noiblinfo2.all", title: "All" },
      { command: "noiblinfo2.self", title: "Self" },
    ] },
    capabilities: ["commands", "inputbox", "workbench.inputBoxInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noiblinfo2.all", async () => touwa.inputBoxLimitInfo.getAll());
      touwa.commands.registerCommand("noiblinfo2.self", async () => touwa.inputBoxLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.86.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 223,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noiblinfo2-ext", "noiblinfo2.all"), /workbench\.inputBoxLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noiblinfo2-ext", "noiblinfo2.self"), /workbench\.inputBoxLimitInfo/);
  } finally {
    stopExtension("user", "noiblinfo2-ext");
  }
});

// 🔎 ステータスバー制限の情報の追随（拡張API 1.80.0）。
// 🔎 規則とこの拡張自身の表示・参照可否・件数・上限・宣言・
// 🔎 登録の件数の参照のみで、表示文字列・ツールチップ・コマンド名・
// 🔎 他の拡張の状態は返さず、上限の変更もできないこと。
test("status bar limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "sblinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.80.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "sblinfo2.all", title: "All" },
        { command: "sblinfo2.item", title: "Text" },
        { command: "sblinfo2.one", title: "One" },
        { command: "sblinfo2.unknown", title: "Unknown" },
        { command: "sblinfo2.format", title: "Format" },
        { command: "sblinfo2.counts", title: "Counts" },
        { command: "sblinfo2.self", title: "Self" },
        { command: "sblinfo2.badLimit", title: "Bad Limit" },
        { command: "sblinfo2.badCategory", title: "Bad Category" },
        { command: "sblinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "statusbar",
      "workbench.statusBarInfo",
      "workbench.statusBarLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("sblinfo2.all", async () => touwa.statusBarLimitInfo.getAll());
      touwa.commands.registerCommand("sblinfo2.item", async () => touwa.statusBarLimitInfo.getAll({ category: "item", maxResults: 1 }));
      touwa.commands.registerCommand("sblinfo2.one", async () => touwa.statusBarLimitInfo.get("item.count"));
      touwa.commands.registerCommand("sblinfo2.unknown", async () => touwa.statusBarLimitInfo.get("item.unknown"));
      touwa.commands.registerCommand("sblinfo2.format", async () => touwa.statusBarLimitInfo.getFormat());
      touwa.commands.registerCommand("sblinfo2.counts", async () => touwa.statusBarLimitInfo.getCounts());
      touwa.commands.registerCommand("sblinfo2.self", async () => touwa.statusBarLimitInfo.getSelf());
      touwa.commands.registerCommand("sblinfo2.badLimit", async () => touwa.statusBarLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("sblinfo2.badCategory", async () => touwa.statusBarLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("sblinfo2.badId", async () => touwa.statusBarLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.87.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 224,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "item.count");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const item = await invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.item");
    assert.equal(item.total, 3);
    assert.equal(item.rules.length, 1);
    assert.equal(item.truncated, true);
    const one = await invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.one");
    assert.equal(one.category, "item");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["itemsPerExtension", 4],
      ["itemRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "item", "text", "command", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      item: 3, text: 3, command: 3,
      delivery: 2, lifecycle: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 19);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseStatusBarInfo", "canUseStatusBarLimitInfo",
      "ruleCount", "categoryCount", "canCreateStatusBarItem",
      "itemCount", "visibleCount", "commandItemCount",
      "itemsPerExtension", "textChars", "tooltipChars", "commandChars",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseStatusBarInfo, true);
    assert.equal(self.canUseStatusBarLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canCreateStatusBarItem, true);
    assert.equal(self.itemCount, 0);
    assert.equal(self.visibleCount, 0);
    assert.equal(self.commandItemCount, 0);
    assert.equal(self.itemsPerExtension, 4);
    assert.equal(self.textChars, 128);
    assert.equal(self.tooltipChars, 256);
    assert.equal(self.commandChars, 256);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "sblinfo2-ext", "sblinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "sblinfo2-ext");
  }
});

test("status bar limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nosblinfo2-ext", version: "1.0.0", apiVersion: "^1.80.0", main: "main.js",
    contributes: { commands: [
      { command: "nosblinfo2.all", title: "All" },
      { command: "nosblinfo2.self", title: "Self" },
    ] },
    capabilities: ["commands", "statusbar", "workbench.statusBarInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nosblinfo2.all", async () => touwa.statusBarLimitInfo.getAll());
      touwa.commands.registerCommand("nosblinfo2.self", async () => touwa.statusBarLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.87.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 225,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nosblinfo2-ext", "nosblinfo2.all"), /workbench\.statusBarLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nosblinfo2-ext", "nosblinfo2.self"), /workbench\.statusBarLimitInfo/);
  } finally {
    stopExtension("user", "nosblinfo2-ext");
  }
});

// 🔎 ツリービュー制限の情報の追随（拡張API 1.81.0）。
// 🔎 規則とこの拡張自身の表示・参照可否・件数・上限・宣言・
// 🔎 登録の件数の参照のみで、タイトル・項目名・説明・ツールチップ・
// 🔎 コマンド名・引数・他の拡張の状態は返さず、上限の変更も
// 🔎 できないこと。
test("tree view limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "tvlinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.81.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tvlinfo2.all", title: "All" },
        { command: "tvlinfo2.view", title: "View" },
        { command: "tvlinfo2.one", title: "One" },
        { command: "tvlinfo2.unknown", title: "Unknown" },
        { command: "tvlinfo2.format", title: "Format" },
        { command: "tvlinfo2.counts", title: "Counts" },
        { command: "tvlinfo2.self", title: "Self" },
        { command: "tvlinfo2.badLimit", title: "Bad Limit" },
        { command: "tvlinfo2.badCategory", title: "Bad Category" },
        { command: "tvlinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "treeview",
      "workbench.treeViewInfo",
      "workbench.treeViewLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("tvlinfo2.all", async () => touwa.treeViewLimitInfo.getAll());
      touwa.commands.registerCommand("tvlinfo2.view", async () => touwa.treeViewLimitInfo.getAll({ category: "view", maxResults: 1 }));
      touwa.commands.registerCommand("tvlinfo2.one", async () => touwa.treeViewLimitInfo.get("view.count"));
      touwa.commands.registerCommand("tvlinfo2.unknown", async () => touwa.treeViewLimitInfo.get("view.unknown"));
      touwa.commands.registerCommand("tvlinfo2.format", async () => touwa.treeViewLimitInfo.getFormat());
      touwa.commands.registerCommand("tvlinfo2.counts", async () => touwa.treeViewLimitInfo.getCounts());
      touwa.commands.registerCommand("tvlinfo2.self", async () => touwa.treeViewLimitInfo.getSelf());
      touwa.commands.registerCommand("tvlinfo2.badLimit", async () => touwa.treeViewLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("tvlinfo2.badCategory", async () => touwa.treeViewLimitInfo.getAll({ category: "panel" }));
      touwa.commands.registerCommand("tvlinfo2.badId", async () => touwa.treeViewLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.88.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 226,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "view.count");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const view = await invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.view");
    assert.equal(view.total, 3);
    assert.equal(view.rules.length, 1);
    assert.equal(view.truncated, true);
    const one = await invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.one");
    assert.equal(one.category, "view");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["viewsPerExtension", 4],
      ["viewRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "view", "item", "command", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      view: 3, item: 3, command: 3,
      delivery: 2, lifecycle: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 24);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseTreeViewInfo", "canUseTreeViewLimitInfo",
      "ruleCount", "categoryCount", "canCreateTreeView",
      "viewCount", "visibleCount", "totalItemCount",
      "commandItemCount", "maxDepth",
      "viewsPerExtension", "titleChars", "items", "depth",
      "labelChars", "descriptionChars", "tooltipChars",
      "commandArgs", "commandArgChars",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseTreeViewInfo, true);
    assert.equal(self.canUseTreeViewLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canCreateTreeView, true);
    assert.equal(self.viewCount, 0);
    assert.equal(self.visibleCount, 0);
    assert.equal(self.totalItemCount, 0);
    assert.equal(self.commandItemCount, 0);
    assert.equal(self.maxDepth, 0);
    assert.equal(self.viewsPerExtension, 4);
    assert.equal(self.titleChars, 64);
    assert.equal(self.items, 500);
    assert.equal(self.depth, 8);
    assert.equal(self.labelChars, 128);
    assert.equal(self.descriptionChars, 256);
    assert.equal(self.tooltipChars, 256);
    assert.equal(self.commandArgs, 8);
    assert.equal(self.commandArgChars, 1024);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "tvlinfo2-ext", "tvlinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "tvlinfo2-ext");
  }
});

test("tree view limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notvlinfo2-ext", version: "1.0.0", apiVersion: "^1.81.0", main: "main.js",
    contributes: { commands: [
      { command: "notvlinfo2.all", title: "All" },
      { command: "notvlinfo2.self", title: "Self" },
    ] },
    capabilities: ["commands", "treeview", "workbench.treeViewInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notvlinfo2.all", async () => touwa.treeViewLimitInfo.getAll());
      touwa.commands.registerCommand("notvlinfo2.self", async () => touwa.treeViewLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.88.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 227,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notvlinfo2-ext", "notvlinfo2.all"), /workbench\.treeViewLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notvlinfo2-ext", "notvlinfo2.self"), /workbench\.treeViewLimitInfo/);
  } finally {
    stopExtension("user", "notvlinfo2-ext");
  }
});

// 🔎 Webview制限の情報の追随（拡張API 1.82.0）。
// 🔎 規則とこの拡張自身の表示・参照可否・件数・上限・宣言・
// 🔎 登録の件数の参照のみで、タイトル・HTML本文・メッセージ本文・
// 🔎 他の拡張の状態は返さず、上限の変更もできないこと。
test("webview limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "wvlinfo2-ext",
    version: "1.0.0",
    apiVersion: "^1.82.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "wvlinfo2.all", title: "All" },
        { command: "wvlinfo2.panel", title: "Panel" },
        { command: "wvlinfo2.one", title: "One" },
        { command: "wvlinfo2.unknown", title: "Unknown" },
        { command: "wvlinfo2.format", title: "Format" },
        { command: "wvlinfo2.counts", title: "Counts" },
        { command: "wvlinfo2.self", title: "Self" },
        { command: "wvlinfo2.badLimit", title: "Bad Limit" },
        { command: "wvlinfo2.badCategory", title: "Bad Category" },
        { command: "wvlinfo2.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "webview",
      "workbench.webviewInfo",
      "workbench.webviewLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("wvlinfo2.all", async () => touwa.webviewLimitInfo.getAll());
      touwa.commands.registerCommand("wvlinfo2.panel", async () => touwa.webviewLimitInfo.getAll({ category: "panel", maxResults: 1 }));
      touwa.commands.registerCommand("wvlinfo2.one", async () => touwa.webviewLimitInfo.get("panel.count"));
      touwa.commands.registerCommand("wvlinfo2.unknown", async () => touwa.webviewLimitInfo.get("panel.unknown"));
      touwa.commands.registerCommand("wvlinfo2.format", async () => touwa.webviewLimitInfo.getFormat());
      touwa.commands.registerCommand("wvlinfo2.counts", async () => touwa.webviewLimitInfo.getCounts());
      touwa.commands.registerCommand("wvlinfo2.self", async () => touwa.webviewLimitInfo.getSelf());
      touwa.commands.registerCommand("wvlinfo2.badLimit", async () => touwa.webviewLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("wvlinfo2.badCategory", async () => touwa.webviewLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("wvlinfo2.badId", async () => touwa.webviewLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.89.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 228,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "panel.count");
    assert.equal(all.rules.at(-1).id, "access.validation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const panel = await invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.panel");
    assert.equal(panel.total, 3);
    assert.equal(panel.rules.length, 1);
    assert.equal(panel.truncated, true);
    const one = await invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.one");
    assert.equal(one.category, "panel");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["panelsPerExtension", 4],
      ["panelRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "panel", "document", "message", "delivery", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      panel: 3, document: 3, message: 3,
      delivery: 2, lifecycle: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 25);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseWebviewInfo", "canUseWebviewLimitInfo",
      "ruleCount", "categoryCount", "canCreateWebviewPanel",
      "panelCount", "visibleCount", "totalDocumentChars",
      "panelsPerExtension", "titleChars", "htmlChars",
      "messageChars", "messageDepth", "messageKeys", "messageKeyChars",
      "messagesPerWindow", "messageWindowMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseWebviewInfo, true);
    assert.equal(self.canUseWebviewLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canCreateWebviewPanel, true);
    assert.equal(self.panelCount, 0);
    assert.equal(self.visibleCount, 0);
    assert.equal(self.totalDocumentChars, 0);
    assert.equal(self.panelsPerExtension, 4);
    assert.equal(self.titleChars, 64);
    assert.equal(self.htmlChars, 262144);
    assert.equal(self.messageChars, 65536);
    assert.equal(self.messageDepth, 8);
    assert.equal(self.messageKeys, 256);
    assert.equal(self.messageKeyChars, 256);
    assert.equal(self.messagesPerWindow, 100);
    assert.equal(self.messageWindowMs, 10000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "wvlinfo2-ext", "wvlinfo2.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "wvlinfo2-ext");
  }
});

test("webview limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nowvlinfo2-ext", version: "1.0.0", apiVersion: "^1.82.0", main: "main.js",
    contributes: { commands: [
      { command: "nowvlinfo2.all", title: "All" },
      { command: "nowvlinfo2.self", title: "Self" },
    ] },
    capabilities: ["commands", "webview", "workbench.webviewInfo"],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nowvlinfo2.all", async () => touwa.webviewLimitInfo.getAll());
      touwa.commands.registerCommand("nowvlinfo2.self", async () => touwa.webviewLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.89.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 229,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nowvlinfo2-ext", "nowvlinfo2.all"), /workbench\.webviewLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nowvlinfo2-ext", "nowvlinfo2.self"), /workbench\.webviewLimitInfo/);
  } finally {
    stopExtension("user", "nowvlinfo2-ext");
  }
});

// 🔎 設定・シークレット制限の情報の追随（拡張API 1.83.0）。
// 🔎 規則とこの拡張自身の参照可否・件数・上限・宣言・登録の
// 🔎 件数の参照のみで、設定値・シークレット値・キー・他の拡張の
// 🔎 状態は返さず、上限の変更もできないこと。
test("configuration secrets limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "cssecretslinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.83.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "cssecretslinfo.all", title: "All" },
        { command: "cssecretslinfo.secrets", title: "Secrets" },
        { command: "cssecretslinfo.one", title: "One" },
        { command: "cssecretslinfo.unknown", title: "Unknown" },
        { command: "cssecretslinfo.format", title: "Format" },
        { command: "cssecretslinfo.counts", title: "Counts" },
        { command: "cssecretslinfo.self", title: "Self" },
        { command: "cssecretslinfo.badLimit", title: "Bad Limit" },
        { command: "cssecretslinfo.badCategory", title: "Bad Category" },
        { command: "cssecretslinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "configuration", "secrets",
      "workbench.configurationSecretsInfo",
      "workbench.configurationSecretsLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.workspace.getConfiguration("demo").update("greeting", "zebra-value");
      await touwa.secrets.store("api.token", "zebra-secret");
      touwa.commands.registerCommand("cssecretslinfo.all", async () => touwa.configurationSecretsLimitInfo.getAll());
      touwa.commands.registerCommand("cssecretslinfo.secrets", async () => touwa.configurationSecretsLimitInfo.getAll({ category: "secrets", maxResults: 2 }));
      touwa.commands.registerCommand("cssecretslinfo.one", async () => touwa.configurationSecretsLimitInfo.get("secrets.entries"));
      touwa.commands.registerCommand("cssecretslinfo.unknown", async () => touwa.configurationSecretsLimitInfo.get("secrets.unknown"));
      touwa.commands.registerCommand("cssecretslinfo.format", async () => touwa.configurationSecretsLimitInfo.getFormat());
      touwa.commands.registerCommand("cssecretslinfo.counts", async () => touwa.configurationSecretsLimitInfo.getCounts());
      touwa.commands.registerCommand("cssecretslinfo.self", async () => touwa.configurationSecretsLimitInfo.getSelf());
      touwa.commands.registerCommand("cssecretslinfo.badLimit", async () => touwa.configurationSecretsLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("cssecretslinfo.badCategory", async () => touwa.configurationSecretsLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("cssecretslinfo.badId", async () => touwa.configurationSecretsLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.90.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 230,
    onNotification: () => {},
    storage: createExtensionStorage({
      directory: path.join(base, "storage"),
      cipher: fakeCipher(),
    }),
  });
  try {
    const all = await invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "configuration.entries");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const secrets = await invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.secrets");
    assert.equal(secrets.total, 4);
    assert.equal(secrets.rules.length, 2);
    assert.equal(secrets.truncated, true);
    const one = await invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.one");
    assert.equal(one.category, "secrets");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["secretEntries", 64],
      ["secretsRuleCount", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "configuration", "secrets", "value", "key", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      configuration: 4, secrets: 4, value: 3,
      key: 2, lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 24);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseConfigurationSecretsInfo",
      "canUseConfigurationSecretsLimitInfo",
      "ruleCount", "categoryCount",
      "canUseConfiguration", "canUseSecrets",
      "storageAvailable", "cipherAvailable",
      "configurationCount", "secretCount",
      "keyChars", "configurationEntries", "configurationValueChars",
      "configurationDepth", "configurationKeysPerLevel",
      "secretEntries", "secretValueChars",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseConfigurationSecretsInfo, true);
    assert.equal(self.canUseConfigurationSecretsLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canUseConfiguration, true);
    assert.equal(self.canUseSecrets, true);
    assert.equal(self.storageAvailable, true);
    assert.equal(self.cipherAvailable, true);
    assert.equal(self.configurationCount, 1);
    assert.equal(self.secretCount, 1);
    assert.equal(self.keyChars, 128);
    assert.equal(self.configurationEntries, 256);
    assert.equal(self.configurationValueChars, 16384);
    assert.equal(self.configurationDepth, 8);
    assert.equal(self.configurationKeysPerLevel, 256);
    assert.equal(self.secretEntries, 64);
    assert.equal(self.secretValueChars, 8192);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(all).includes("zebra"), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(self).includes("zebra"), false);
    await assert.rejects(invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "cssecretslinfo-ext", "cssecretslinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "cssecretslinfo-ext");
  }
});

test("configuration secrets limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nocssecretslinfo-ext", version: "1.0.0", apiVersion: "^1.83.0", main: "main.js",
    contributes: { commands: [
      { command: "nocssecretslinfo.all", title: "All" },
      { command: "nocssecretslinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "configuration", "secrets",
      "workbench.configurationSecretsInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nocssecretslinfo.all", async () => touwa.configurationSecretsLimitInfo.getAll());
      touwa.commands.registerCommand("nocssecretslinfo.self", async () => touwa.configurationSecretsLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.90.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 231,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nocssecretslinfo-ext", "nocssecretslinfo.all"), /workbench\.configurationSecretsLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nocssecretslinfo-ext", "nocssecretslinfo.self"), /workbench\.configurationSecretsLimitInfo/);
  } finally {
    stopExtension("user", "nocssecretslinfo-ext");
  }
});

// 🔎 ワークスペース・ファイル制限の情報の追随（拡張API 1.84.0）。
// 🔎 規則とこの拡張自身の参照可否・件数・上限・宣言・登録の
// 🔎 件数の参照のみで、ファイルパス・内容・ワークスペース名・
// 🔎 他の拡張の状態は返さず、上限の変更もできないこと。
test("tab workspace limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "twslinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.84.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "twslinfo.all", title: "All" },
        { command: "twslinfo.open", title: "Open" },
        { command: "twslinfo.one", title: "One" },
        { command: "twslinfo.unknown", title: "Unknown" },
        { command: "twslinfo.format", title: "Format" },
        { command: "twslinfo.counts", title: "Counts" },
        { command: "twslinfo.self", title: "Self" },
        { command: "twslinfo.badLimit", title: "Bad Limit" },
        { command: "twslinfo.badCategory", title: "Bad Category" },
        { command: "twslinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "tabs", "workbench.workspace",
      "workbench.tabWorkspaceInfo",
      "workbench.tabWorkspaceLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("twslinfo.all", async () => touwa.tabWorkspaceLimitInfo.getAll());
      touwa.commands.registerCommand("twslinfo.open", async () => touwa.tabWorkspaceLimitInfo.getAll({ category: "open", maxResults: 2 }));
      touwa.commands.registerCommand("twslinfo.one", async () => touwa.tabWorkspaceLimitInfo.get("open.file"));
      touwa.commands.registerCommand("twslinfo.unknown", async () => touwa.tabWorkspaceLimitInfo.get("open.unknown"));
      touwa.commands.registerCommand("twslinfo.format", async () => touwa.tabWorkspaceLimitInfo.getFormat());
      touwa.commands.registerCommand("twslinfo.counts", async () => touwa.tabWorkspaceLimitInfo.getCounts());
      touwa.commands.registerCommand("twslinfo.self", async () => touwa.tabWorkspaceLimitInfo.getSelf());
      touwa.commands.registerCommand("twslinfo.badLimit", async () => touwa.tabWorkspaceLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("twslinfo.badCategory", async () => touwa.tabWorkspaceLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("twslinfo.badId", async () => touwa.tabWorkspaceLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.91.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 232,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "tab.list");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const open = await invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.open");
    assert.equal(open.total, 3);
    assert.equal(open.rules.length, 2);
    assert.equal(open.truncated, true);
    const one = await invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.one");
    assert.equal(one.category, "open");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["pathChars", 1024],
      ["openRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "tab", "open", "workspace", "request", "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      tab: 4, open: 3, workspace: 3,
      request: 3, lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 34);
    assert.equal(counts.totalExamples, 1);
    const self = await invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseTabWorkspaceInfo", "canUseTabWorkspaceLimitInfo",
      "ruleCount", "categoryCount",
      "canUseTabs", "canUseWorkspace",
      "pendingRequestCount", "tabOperationCount",
      "tabsReturned", "pathChars", "languageIdChars",
      "maxGroupIndex", "maxPosition",
      "workspaceNameChars", "workspaceRootEntriesDefault",
      "workspaceRootEntriesMax", "workspaceExtensionsReturned",
      "workspaceTopDirectoriesReturned",
      "pendingRequestsPerExtension", "requestsPerWindow",
      "requestWindowMs", "requestTimeoutMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseTabWorkspaceInfo, true);
    assert.equal(self.canUseTabWorkspaceLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canUseTabs, true);
    assert.equal(self.canUseWorkspace, true);
    assert.equal(self.pendingRequestCount, 0);
    assert.equal(self.tabOperationCount, 3);
    assert.equal(self.tabsReturned, 200);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.languageIdChars, 64);
    assert.equal(self.maxGroupIndex, 7);
    assert.equal(self.maxPosition, 1000000);
    assert.equal(self.workspaceNameChars, 256);
    assert.equal(self.workspaceRootEntriesDefault, 100);
    assert.equal(self.workspaceRootEntriesMax, 200);
    assert.equal(self.workspaceExtensionsReturned, 50);
    assert.equal(self.workspaceTopDirectoriesReturned, 50);
    assert.equal(self.pendingRequestsPerExtension, 4);
    assert.equal(self.requestsPerWindow, 100);
    assert.equal(self.requestWindowMs, 10000);
    assert.equal(self.requestTimeoutMs, 5000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "twslinfo-ext", "twslinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "twslinfo-ext");
  }
});

test("tab workspace limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notwslinfo-ext", version: "1.0.0", apiVersion: "^1.84.0", main: "main.js",
    contributes: { commands: [
      { command: "notwslinfo.all", title: "All" },
      { command: "notwslinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "tabs", "workbench.workspace",
      "workbench.tabWorkspaceInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notwslinfo.all", async () => touwa.tabWorkspaceLimitInfo.getAll());
      touwa.commands.registerCommand("notwslinfo.self", async () => touwa.tabWorkspaceLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.91.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 233,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notwslinfo-ext", "notwslinfo.all"), /workbench\.tabWorkspaceLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notwslinfo-ext", "notwslinfo.self"), /workbench\.tabWorkspaceLimitInfo/);
  } finally {
    stopExtension("user", "notwslinfo-ext");
  }
});

// 🔎 検索・置換制限の情報の追随（拡張API 1.85.0）。
// 🔎 規則とこの拡張自身の参照可否・件数・上限・宣言・登録の
// 🔎 件数の参照のみで、検索語・置換文字列・ファイルパス・
// 🔎 他の拡張の状態は返さず、上限の変更もできないこと。
test("search replace limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "srlinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.85.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "srlinfo.all", title: "All" },
        { command: "srlinfo.replace", title: "Replace" },
        { command: "srlinfo.one", title: "One" },
        { command: "srlinfo.unknown", title: "Unknown" },
        { command: "srlinfo.format", title: "Format" },
        { command: "srlinfo.counts", title: "Counts" },
        { command: "srlinfo.self", title: "Self" },
        { command: "srlinfo.badLimit", title: "Bad Limit" },
        { command: "srlinfo.badCategory", title: "Bad Category" },
        { command: "srlinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workspace.search", "workbench.search", "editor",
      "workbench.searchInfo", "workbench.searchLimitInfo",
      "workbench.searchReplaceLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("srlinfo.all", async () => touwa.searchReplaceLimitInfo.getAll());
      touwa.commands.registerCommand("srlinfo.replace", async () => touwa.searchReplaceLimitInfo.getAll({ category: "replace", maxResults: 2 }));
      touwa.commands.registerCommand("srlinfo.one", async () => touwa.searchReplaceLimitInfo.get("replace.text"));
      touwa.commands.registerCommand("srlinfo.unknown", async () => touwa.searchReplaceLimitInfo.get("replace.unknown"));
      touwa.commands.registerCommand("srlinfo.format", async () => touwa.searchReplaceLimitInfo.getFormat());
      touwa.commands.registerCommand("srlinfo.counts", async () => touwa.searchReplaceLimitInfo.getCounts());
      touwa.commands.registerCommand("srlinfo.self", async () => touwa.searchReplaceLimitInfo.getSelf());
      touwa.commands.registerCommand("srlinfo.badLimit", async () => touwa.searchReplaceLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("srlinfo.badCategory", async () => touwa.searchReplaceLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("srlinfo.badId", async () => touwa.searchReplaceLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.92.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 234,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "search.query");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const replace = await invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.replace");
    assert.equal(replace.total, 4);
    assert.equal(replace.rules.length, 2);
    assert.equal(replace.truncated, true);
    const one = await invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.one");
    assert.equal(one.category, "replace");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["replacementTextChars", 100000],
      ["replaceRuleCount", 4],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "search", "replace", "scope", "results", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      search: 3, replace: 4, scope: 3,
      results: 2, request: 2, access: 2,
    });
    assert.equal(counts.totalLimits, 33);
    assert.equal(counts.totalExamples, 11);
    const self = await invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseSearchInfo", "canUseSearchLimitInfo",
      "canUseSearchReplaceLimitInfo",
      "ruleCount", "categoryCount",
      "canSearch", "canWorkbenchSearch", "canUseEditor",
      "recentSearchCount", "pendingRequestCount",
      "queryChars", "globPatternChars",
      "resultsDefault", "resultsMax", "lineChars",
      "searchesPerWindow", "searchWindowMs",
      "filesScanned", "matchesCollected", "fileBytes", "walkDepth",
      "skippedDirCount", "replacementTextChars", "maxPosition", "pathChars",
      "pendingRequestsPerExtension", "requestsPerWindow",
      "requestWindowMs", "requestTimeoutMs",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseSearchInfo, true);
    assert.equal(self.canUseSearchLimitInfo, true);
    assert.equal(self.canUseSearchReplaceLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canSearch, true);
    assert.equal(self.canWorkbenchSearch, true);
    assert.equal(self.canUseEditor, true);
    assert.equal(self.recentSearchCount, 0);
    assert.equal(self.pendingRequestCount, 0);
    assert.equal(self.queryChars, 200);
    assert.equal(self.globPatternChars, 128);
    assert.equal(self.resultsDefault, 200);
    assert.equal(self.resultsMax, 500);
    assert.equal(self.lineChars, 512);
    assert.equal(self.searchesPerWindow, 10);
    assert.equal(self.searchWindowMs, 10000);
    assert.equal(self.replacementTextChars, 100000);
    assert.equal(self.maxPosition, 1000000);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.pendingRequestsPerExtension, 4);
    assert.equal(self.requestsPerWindow, 100);
    assert.equal(self.requestWindowMs, 10000);
    assert.equal(self.requestTimeoutMs, 5000);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 7);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "srlinfo-ext", "srlinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "srlinfo-ext");
  }
});

test("search replace limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nosrlinfo-ext", version: "1.0.0", apiVersion: "^1.85.0", main: "main.js",
    contributes: { commands: [
      { command: "nosrlinfo.all", title: "All" },
      { command: "nosrlinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "workspace.search", "workbench.search", "editor",
      "workbench.searchInfo", "workbench.searchLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nosrlinfo.all", async () => touwa.searchReplaceLimitInfo.getAll());
      touwa.commands.registerCommand("nosrlinfo.self", async () => touwa.searchReplaceLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.92.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 235,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nosrlinfo-ext", "nosrlinfo.all"), /workbench\.searchReplaceLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nosrlinfo-ext", "nosrlinfo.self"), /workbench\.searchReplaceLimitInfo/);
  } finally {
    stopExtension("user", "nosrlinfo-ext");
  }
});


// ⌨️ コマンド制限の情報の追随（拡張API 1.86.0）。
// ⌨️ 規則とこの拡張自身の参照可否・件数・上限・宣言・登録の
// ⌨️ 件数の参照のみで、コマンド名・表示名・引数・他の拡張の
// ⌨️ 状態は返さず、上限の変更もできないこと。
test("command limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "cmdlinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.86.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "cmdlinfo.all", title: "All" },
        { command: "cmdlinfo.execution", title: "Execution" },
        { command: "cmdlinfo.one", title: "One" },
        { command: "cmdlinfo.unknown", title: "Unknown" },
        { command: "cmdlinfo.format", title: "Format" },
        { command: "cmdlinfo.counts", title: "Counts" },
        { command: "cmdlinfo.self", title: "Self" },
        { command: "cmdlinfo.badLimit", title: "Bad Limit" },
        { command: "cmdlinfo.badCategory", title: "Bad Category" },
        { command: "cmdlinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "workbench.commands",
      "workbench.commandInfo", "workbench.commandLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("cmdlinfo.all", async () => touwa.commandLimitInfo.getAll());
      touwa.commands.registerCommand("cmdlinfo.execution", async () => touwa.commandLimitInfo.getAll({ category: "execution", maxResults: 2 }));
      touwa.commands.registerCommand("cmdlinfo.one", async () => touwa.commandLimitInfo.get("execution.workbench"));
      touwa.commands.registerCommand("cmdlinfo.unknown", async () => touwa.commandLimitInfo.get("execution.unknown"));
      touwa.commands.registerCommand("cmdlinfo.format", async () => touwa.commandLimitInfo.getFormat());
      touwa.commands.registerCommand("cmdlinfo.counts", async () => touwa.commandLimitInfo.getCounts());
      touwa.commands.registerCommand("cmdlinfo.self", async () => touwa.commandLimitInfo.getSelf());
      touwa.commands.registerCommand("cmdlinfo.badLimit", async () => touwa.commandLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("cmdlinfo.badCategory", async () => touwa.commandLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("cmdlinfo.badId", async () => touwa.commandLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.93.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 236,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "declaration.manifest");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const execution = await invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.execution");
    assert.equal(execution.total, 4);
    assert.equal(execution.rules.length, 2);
    assert.equal(execution.truncated, true);
    const one = await invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.one");
    assert.equal(one.category, "execution");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["workbenchCommands", 13],
      ["workbenchCommandIdChars", 64],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "declaration", "registration", "execution", "arguments",
      "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      declaration: 3, registration: 3, execution: 4,
      arguments: 3, lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 24);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseCommandInfo", "canUseCommandLimitInfo",
      "ruleCount", "categoryCount",
      "canRegisterCommands", "canExecuteWorkbenchCommands",
      "unregisteredCommandCount", "workbenchCommandCount",
      "declaredCommands", "statusBarCommandChars",
      "workbenchCommands", "workbenchCommandIdChars",
      "invokeTimeoutMs", "keybindingArgs", "keybindingArgChars",
      "treeCommandArgs", "treeCommandArgChars", "notificationActions",
      "declaredCommandCount", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseCommandInfo, true);
    assert.equal(self.canUseCommandLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canRegisterCommands, true);
    assert.equal(self.canExecuteWorkbenchCommands, true);
    assert.equal(self.unregisteredCommandCount, 0);
    assert.equal(self.workbenchCommandCount, 13);
    assert.equal(self.declaredCommands, 64);
    assert.equal(self.statusBarCommandChars, 256);
    assert.equal(self.workbenchCommands, 13);
    assert.equal(self.workbenchCommandIdChars, 64);
    assert.equal(self.invokeTimeoutMs, 30000);
    assert.equal(self.keybindingArgs, 8);
    assert.equal(self.keybindingArgChars, 1024);
    assert.equal(self.treeCommandArgs, 8);
    assert.equal(self.treeCommandArgChars, 1024);
    assert.equal(self.notificationActions, 4);
    assert.equal(self.declaredCommandCount, 10);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "cmdlinfo-ext", "cmdlinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "cmdlinfo-ext");
  }
});

test("command limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nocmdlinfo-ext", version: "1.0.0", apiVersion: "^1.86.0", main: "main.js",
    contributes: { commands: [
      { command: "nocmdlinfo.all", title: "All" },
      { command: "nocmdlinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "workbench.commands", "workbench.commandInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nocmdlinfo.all", async () => touwa.commandLimitInfo.getAll());
      touwa.commands.registerCommand("nocmdlinfo.self", async () => touwa.commandLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.93.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 237,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nocmdlinfo-ext", "nocmdlinfo.all"), /workbench\.commandLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nocmdlinfo-ext", "nocmdlinfo.self"), /workbench\.commandLimitInfo/);
  } finally {
    stopExtension("user", "nocmdlinfo-ext");
  }
});


// ⌨️ キーバインド・スニペット制限の情報の追随（拡張API 1.87.0）。
// ⌨️ 規則とこの拡張自身の参照可否・件数・上限・宣言・登録の
// ⌨️ 件数の参照のみで、キー・コマンドID・引数の値・prefix・
// ⌨️ 本文・他の拡張の状態は返さず、上限の変更もできないこと。
test("keybinding snippet limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "kslinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.87.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "kslinfo.all", title: "All" },
        { command: "kslinfo.registration", title: "Registration" },
        { command: "kslinfo.one", title: "One" },
        { command: "kslinfo.unknown", title: "Unknown" },
        { command: "kslinfo.format", title: "Format" },
        { command: "kslinfo.counts", title: "Counts" },
        { command: "kslinfo.self", title: "Self" },
        { command: "kslinfo.badLimit", title: "Bad Limit" },
        { command: "kslinfo.badCategory", title: "Bad Category" },
        { command: "kslinfo.badId", title: "Bad Id" },
        { command: "kslinfo.run", title: "Run" },
      ],
    },
    capabilities: [
      "commands", "keybindings", "snippets",
      "workbench.keybindingSnippetInfo",
      "workbench.keybindingSnippetLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.languages.registerSnippets("typescript", [
        { prefix: "secretprefix", body: "secret-body-$1", description: "Secret" },
        { label: "Second", prefix: "secondprefix", body: "second-body" },
      ]);
      await touwa.commands.registerKeybindings([
        { key: "ctrl+shift+y", command: "kslinfo.run", args: ["secret-arg"] },
        { key: "alt+f8", command: "kslinfo.run", when: "always" },
      ]);
      touwa.commands.registerCommand("kslinfo.all", async () => touwa.keybindingSnippetLimitInfo.getAll());
      touwa.commands.registerCommand("kslinfo.registration", async () => touwa.keybindingSnippetLimitInfo.getAll({ category: "registration", maxResults: 2 }));
      touwa.commands.registerCommand("kslinfo.one", async () => touwa.keybindingSnippetLimitInfo.get("registration.counts"));
      touwa.commands.registerCommand("kslinfo.unknown", async () => touwa.keybindingSnippetLimitInfo.get("registration.unknown"));
      touwa.commands.registerCommand("kslinfo.format", async () => touwa.keybindingSnippetLimitInfo.getFormat());
      touwa.commands.registerCommand("kslinfo.counts", async () => touwa.keybindingSnippetLimitInfo.getCounts());
      touwa.commands.registerCommand("kslinfo.self", async () => touwa.keybindingSnippetLimitInfo.getSelf());
      touwa.commands.registerCommand("kslinfo.badLimit", async () => touwa.keybindingSnippetLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("kslinfo.badCategory", async () => touwa.keybindingSnippetLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("kslinfo.badId", async () => touwa.keybindingSnippetLimitInfo.get(""));
      touwa.commands.registerCommand("kslinfo.run", async () => "ran");
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.94.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 238,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "keybinding.key");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const registration = await invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.registration");
    assert.equal(registration.total, 3);
    assert.equal(registration.rules.length, 2);
    assert.equal(registration.truncated, true);
    const one = await invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.one");
    assert.equal(one.category, "registration");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["keybindingRegistrationsPerExtension", 4],
      ["keybindingsPerRegistration", 50],
      ["keybindingsPerExtension", 100],
      ["snippetRegistrationsPerExtension", 4],
      ["snippetsPerRegistration", 100],
      ["snippetsPerExtension", 200],
      ["registrationRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "keybinding", "snippet", "registration", "conflict",
      "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      keybinding: 4, snippet: 4, registration: 3,
      conflict: 2, lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 32);
    assert.equal(counts.totalExamples, 4);
    const self = await invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseKeybindingSnippetInfo", "canUseKeybindingSnippetLimitInfo",
      "ruleCount", "categoryCount",
      "canRegisterKeybindings", "canRegisterSnippets", "canRegisterCommands",
      "declaredCommandCount",
      "keybindingRegistrationCount", "keybindingCount",
      "keybindingRegistrationRemaining", "keybindingRemaining",
      "snippetRegistrationCount", "snippetCount",
      "snippetRegistrationRemaining", "snippetRemaining",
      "builtinKeybindingCount", "builtinKeybindings",
      "keybindingRegistrationsPerExtension", "keybindingsPerRegistration",
      "keybindingsPerExtension", "keybindingKeyChars", "keybindingKeyParts",
      "keybindingWhenValues", "keybindingArgs", "keybindingArgChars",
      "snippetRegistrationsPerExtension", "snippetsPerRegistration",
      "snippetsPerExtension", "snippetLanguagesPerRegistration",
      "snippetLabelChars", "snippetPrefixChars", "snippetBodyChars",
      "snippetDescriptionChars", "snippetDetailChars",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseKeybindingSnippetInfo, true);
    assert.equal(self.canUseKeybindingSnippetLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canRegisterKeybindings, true);
    assert.equal(self.canRegisterSnippets, true);
    assert.equal(self.canRegisterCommands, true);
    assert.equal(self.declaredCommandCount, 11);
    assert.equal(self.keybindingRegistrationCount, 1);
    assert.equal(self.keybindingCount, 2);
    assert.equal(self.keybindingRegistrationRemaining, 3);
    assert.equal(self.keybindingRemaining, 98);
    assert.equal(self.snippetRegistrationCount, 1);
    assert.equal(self.snippetCount, 2);
    assert.equal(self.snippetRegistrationRemaining, 3);
    assert.equal(self.snippetRemaining, 198);
    assert.equal(self.builtinKeybindingCount, 17);
    assert.equal(self.builtinKeybindings, 17);
    assert.equal(self.keybindingRegistrationsPerExtension, 4);
    assert.equal(self.keybindingsPerRegistration, 50);
    assert.equal(self.keybindingsPerExtension, 100);
    assert.equal(self.keybindingKeyChars, 64);
    assert.equal(self.keybindingKeyParts, 5);
    assert.equal(self.keybindingWhenValues, 2);
    assert.equal(self.keybindingArgs, 8);
    assert.equal(self.keybindingArgChars, 1024);
    assert.equal(self.snippetRegistrationsPerExtension, 4);
    assert.equal(self.snippetsPerRegistration, 100);
    assert.equal(self.snippetsPerExtension, 200);
    assert.equal(self.snippetLanguagesPerRegistration, 8);
    assert.equal(self.snippetLabelChars, 64);
    assert.equal(self.snippetPrefixChars, 64);
    assert.equal(self.snippetBodyChars, 4096);
    assert.equal(self.snippetDescriptionChars, 256);
    assert.equal(self.snippetDetailChars, 256);
    assert.equal(self.registeredCommandCount, 11);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("ctrl+shift+y"), false);
    await assert.rejects(invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "kslinfo-ext", "kslinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "kslinfo-ext");
  }
});

test("keybinding snippet limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nokslinfo-ext", version: "1.0.0", apiVersion: "^1.87.0", main: "main.js",
    contributes: { commands: [
      { command: "nokslinfo.all", title: "All" },
      { command: "nokslinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "keybindings", "snippets",
      "workbench.keybindingSnippetInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nokslinfo.all", async () => touwa.keybindingSnippetLimitInfo.getAll());
      touwa.commands.registerCommand("nokslinfo.self", async () => touwa.keybindingSnippetLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.94.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 239,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nokslinfo-ext", "nokslinfo.all"), /workbench\.keybindingSnippetLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nokslinfo-ext", "nokslinfo.self"), /workbench\.keybindingSnippetLimitInfo/);
  } finally {
    stopExtension("user", "nokslinfo-ext");
  }
});


// 🎨 テーマ・アイコン制限の情報の追随（拡張API 1.88.0）。
// 🎨 規則とこの拡張自身の参照可否・件数・上限・宣言・登録の
// 🎨 件数の参照のみで、テーマ・アイコンの id・表示名・色・
// 🎨 グリフ・対応付け・他の拡張の状態は返さず、上限の変更も
// 🎨 できないこと。
test("theme icon limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "tilinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.88.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "tilinfo.all", title: "All" },
        { command: "tilinfo.registration", title: "Registration" },
        { command: "tilinfo.one", title: "One" },
        { command: "tilinfo.unknown", title: "Unknown" },
        { command: "tilinfo.format", title: "Format" },
        { command: "tilinfo.counts", title: "Counts" },
        { command: "tilinfo.self", title: "Self" },
        { command: "tilinfo.badLimit", title: "Bad Limit" },
        { command: "tilinfo.badCategory", title: "Bad Category" },
        { command: "tilinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "themes", "icons",
      "workbench.themeIconInfo",
      "workbench.themeIconLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      await touwa.window.registerColorThemes([
        {
          id: "secret-theme",
          label: "Secret Theme",
          colorScheme: "dark",
          colors: {
            background: "#101820", text: "#e8f0f8", accent: "#4cc",
            editorBackground: "#0d141c", editorForeground: "#e8f0f8",
          },
        },
        {
          id: "second-theme",
          label: "Second Theme",
          colorScheme: "light",
          colors: {
            background: "#ffffff", text: "#111111", accent: "#06c",
            editorBackground: "#ffffff", editorForeground: "#111111",
          },
        },
      ]);
      await touwa.window.registerFileIconThemes([
        {
          id: "secret-icons",
          label: "Secret Icons",
          icons: [
            { id: "typescript", glyph: "TS", color: "#3178c6", extensions: [".ts"] },
            { id: "folder", glyph: "DIR", folder: true, defaultFolder: true },
            { id: "file", glyph: "·", defaultFile: true },
          ],
        },
      ]);
      touwa.commands.registerCommand("tilinfo.all", async () => touwa.themeIconLimitInfo.getAll());
      touwa.commands.registerCommand("tilinfo.registration", async () => touwa.themeIconLimitInfo.getAll({ category: "registration", maxResults: 1 }));
      touwa.commands.registerCommand("tilinfo.one", async () => touwa.themeIconLimitInfo.get("registration.counts"));
      touwa.commands.registerCommand("tilinfo.unknown", async () => touwa.themeIconLimitInfo.get("registration.unknown"));
      touwa.commands.registerCommand("tilinfo.format", async () => touwa.themeIconLimitInfo.getFormat());
      touwa.commands.registerCommand("tilinfo.counts", async () => touwa.themeIconLimitInfo.getCounts());
      touwa.commands.registerCommand("tilinfo.self", async () => touwa.themeIconLimitInfo.getSelf());
      touwa.commands.registerCommand("tilinfo.badLimit", async () => touwa.themeIconLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("tilinfo.badCategory", async () => touwa.themeIconLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("tilinfo.badId", async () => touwa.themeIconLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.95.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 240,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "theme.idLabel");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const registration = await invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.registration");
    assert.equal(registration.total, 2);
    assert.equal(registration.rules.length, 1);
    assert.equal(registration.truncated, true);
    const one = await invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.one");
    assert.equal(one.category, "registration");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["themeRegistrationsPerExtension", 4],
      ["themesPerRegistration", 20],
      ["themesPerExtension", 50],
      ["iconThemeRegistrationsPerExtension", 4],
      ["iconThemesPerRegistration", 20],
      ["iconThemesPerExtension", 50],
      ["registrationRuleCount", 2],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "theme", "icon", "registration", "conflict",
      "lifecycle", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      theme: 5, icon: 4, registration: 2,
      conflict: 2, lifecycle: 1, access: 2,
    });
    assert.equal(counts.totalLimits, 41);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseThemeIconInfo", "canUseThemeIconLimitInfo",
      "ruleCount", "categoryCount",
      "canRegisterColorThemes", "canRegisterIconThemes",
      "colorThemeRegistrationCount", "colorThemeCount",
      "colorThemeRegistrationRemaining", "colorThemeRemaining",
      "iconThemeRegistrationCount", "iconThemeCount",
      "iconThemeRegistrationRemaining", "iconThemeRemaining",
      "iconCount", "builtinColorThemeCount", "builtinIconThemeCount",
      "builtinColorThemes", "builtinIconThemes",
      "colorSchemeValues", "monacoBaseValues",
      "themeRegistrationsPerExtension", "themesPerRegistration",
      "themesPerExtension", "themeIdChars", "themeLabelChars",
      "themeColorKeys", "requiredThemeColorKeys", "editorColorKeys",
      "tokenColorsPerTheme", "tokenChars", "fontStyleValues",
      "iconThemeRegistrationsPerExtension", "iconThemesPerRegistration",
      "iconThemesPerExtension", "iconsPerTheme", "iconIdChars",
      "iconLabelChars", "iconGlyphCodePoints", "iconAssociations",
      "iconExtensionChars", "iconFileNameChars", "defaultIconsPerKind",
      "resourceFields", "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseThemeIconInfo, true);
    assert.equal(self.canUseThemeIconLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.canRegisterColorThemes, true);
    assert.equal(self.canRegisterIconThemes, true);
    assert.equal(self.colorThemeRegistrationCount, 1);
    assert.equal(self.colorThemeCount, 2);
    assert.equal(self.colorThemeRegistrationRemaining, 3);
    assert.equal(self.colorThemeRemaining, 48);
    assert.equal(self.iconThemeRegistrationCount, 1);
    assert.equal(self.iconThemeCount, 1);
    assert.equal(self.iconThemeRegistrationRemaining, 3);
    assert.equal(self.iconThemeRemaining, 49);
    assert.equal(self.iconCount, 3);
    assert.equal(self.builtinColorThemeCount, 3);
    assert.equal(self.builtinIconThemeCount, 1);
    assert.equal(self.builtinColorThemes, 3);
    assert.equal(self.builtinIconThemes, 1);
    assert.equal(self.colorSchemeValues, 2);
    assert.equal(self.monacoBaseValues, 3);
    assert.equal(self.themeRegistrationsPerExtension, 4);
    assert.equal(self.themesPerRegistration, 20);
    assert.equal(self.themesPerExtension, 50);
    assert.equal(self.themeIdChars, 64);
    assert.equal(self.themeLabelChars, 64);
    assert.equal(self.themeColorKeys, 34);
    assert.equal(self.requiredThemeColorKeys, 5);
    assert.equal(self.editorColorKeys, 20);
    assert.equal(self.tokenColorsPerTheme, 100);
    assert.equal(self.tokenChars, 128);
    assert.equal(self.fontStyleValues, 4);
    assert.equal(self.iconThemeRegistrationsPerExtension, 4);
    assert.equal(self.iconThemesPerRegistration, 20);
    assert.equal(self.iconThemesPerExtension, 50);
    assert.equal(self.iconsPerTheme, 200);
    assert.equal(self.iconIdChars, 64);
    assert.equal(self.iconLabelChars, 64);
    assert.equal(self.iconGlyphCodePoints, 8);
    assert.equal(self.iconAssociations, 50);
    assert.equal(self.iconExtensionChars, 64);
    assert.equal(self.iconFileNameChars, 128);
    assert.equal(self.defaultIconsPerKind, 1);
    assert.equal(self.resourceFields, 12);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("#101820"), false);
    await assert.rejects(invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "tilinfo-ext", "tilinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "tilinfo-ext");
  }
});

test("theme icon limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notilinfo-ext", version: "1.0.0", apiVersion: "^1.88.0", main: "main.js",
    contributes: { commands: [
      { command: "notilinfo.all", title: "All" },
      { command: "notilinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "themes", "icons",
      "workbench.themeIconInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notilinfo.all", async () => touwa.themeIconLimitInfo.getAll());
      touwa.commands.registerCommand("notilinfo.self", async () => touwa.themeIconLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.95.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 241,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notilinfo-ext", "notilinfo.all"), /workbench\.themeIconLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notilinfo-ext", "notilinfo.self"), /workbench\.themeIconLimitInfo/);
  } finally {
    stopExtension("user", "notilinfo-ext");
  }
});


// 🖥️ 表示制限の情報の追随（拡張API 1.89.0）。
// 🖥️ 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 🖥️ 表示本文・候補・入力値・他の拡張の状態は返さず、
// 🖥️ 上限の変更もできないこと。
test("display limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "dlinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.89.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "dlinfo.all", title: "All" },
        { command: "dlinfo.panel", title: "Panel" },
        { command: "dlinfo.one", title: "One" },
        { command: "dlinfo.unknown", title: "Unknown" },
        { command: "dlinfo.format", title: "Format" },
        { command: "dlinfo.counts", title: "Counts" },
        { command: "dlinfo.self", title: "Self" },
        { command: "dlinfo.badLimit", title: "Bad Limit" },
        { command: "dlinfo.badCategory", title: "Bad Category" },
        { command: "dlinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "notifications", "output", "statusbar",
      "quickpick", "inputbox", "progress", "treeview", "webview",
      "workbench.displayInfo", "workbench.displayLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      const channel = await touwa.window.createOutputChannel("secret-channel");
      await channel.appendLine("secret-output");
      await touwa.window.createStatusBarItem({ text: "secret-status", tooltip: "secret-tooltip" });
      await touwa.window.createTreeView({ title: "secret-tree", items: [{ label: "secret-label" }] });
      await touwa.window.createWebviewPanel({ title: "secret-panel", html: "<p>secret-html</p>" });
      touwa.commands.registerCommand("dlinfo.all", async () => touwa.displayLimitInfo.getAll());
      touwa.commands.registerCommand("dlinfo.panel", async () => touwa.displayLimitInfo.getAll({ category: "panel", maxResults: 2 }));
      touwa.commands.registerCommand("dlinfo.one", async () => touwa.displayLimitInfo.get("panel.webviews"));
      touwa.commands.registerCommand("dlinfo.unknown", async () => touwa.displayLimitInfo.get("panel.unknown"));
      touwa.commands.registerCommand("dlinfo.format", async () => touwa.displayLimitInfo.getFormat());
      touwa.commands.registerCommand("dlinfo.counts", async () => touwa.displayLimitInfo.getCounts());
      touwa.commands.registerCommand("dlinfo.self", async () => touwa.displayLimitInfo.getSelf());
      touwa.commands.registerCommand("dlinfo.badLimit", async () => touwa.displayLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("dlinfo.badCategory", async () => touwa.displayLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("dlinfo.badId", async () => touwa.displayLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.96.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 242,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "message.notificationText");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const panel = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.panel");
    assert.equal(panel.total, 5);
    assert.equal(panel.rules.length, 2);
    assert.equal(panel.truncated, true);
    const one = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.one");
    assert.equal(one.category, "panel");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["webviewPanelsPerExtension", 4],
      ["webviewTitleChars", 64],
      ["webviewHtmlChars", 262144],
      ["webviewMessageChars", 65536],
      ["webviewMessageDepth", 8],
      ["webviewMessageKeys", 256],
      ["webviewMessagesPerWindow", 100],
      ["webviewMessageWindowMs", 10000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "message", "panel", "bar", "modal", "indicator", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      message: 2, panel: 5, bar: 1,
      modal: 4, indicator: 1, access: 3,
    });
    assert.equal(counts.totalLimits, 58);
    assert.equal(counts.totalExamples, 0);
    const self = await invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseDisplayInfo", "canUseDisplayLimitInfo",
      "ruleCount", "categoryCount", "surfaceCount",
      "canUseNotifications", "canUseOutput", "canUseStatusBar",
      "canUseQuickPick", "canUseInputBox", "canUseProgress",
      "canUseTreeView", "canUseWebview",
      "pendingNotificationCount", "pendingNotificationRemaining",
      "outputChannelCount", "outputChannelRemaining",
      "statusBarItemCount", "statusBarItemRemaining",
      "pendingQuickPickCount", "pendingInputBoxCount",
      "progressItemCount", "progressItemRemaining",
      "treeViewCount", "treeViewRemaining",
      "webviewPanelCount", "webviewPanelRemaining",
      "notificationMessageChars", "notificationActions",
      "notificationActionTitleChars", "pendingNotificationsPerExtension",
      "notificationTimeoutMs", "outputChannelsPerExtension",
      "outputNameChars", "outputAppendChars", "outputRetainedChars",
      "statusBarItemsPerExtension", "statusBarTextChars",
      "statusBarTooltipChars", "quickPickItems", "quickPickLabelChars",
      "quickPickDescriptionChars", "quickPickDetailChars",
      "quickPickPlaceHolderChars", "quickPickValueChars",
      "quickPickTimeoutMs", "inputBoxPromptChars",
      "inputBoxPlaceHolderChars", "inputBoxInitialValueChars",
      "inputBoxResultChars", "inputBoxTimeoutMs",
      "progressItemsPerExtension", "progressTitleChars",
      "progressMessageChars", "treeViewsPerExtension", "treeTitleChars",
      "treeItems", "treeDepth", "treeLabelChars", "treeDescriptionChars",
      "treeTooltipChars", "treeCommandArgs", "treeCommandArgChars",
      "webviewPanelsPerExtension", "webviewTitleChars", "webviewHtmlChars",
      "webviewMessageChars", "webviewMessageDepth", "webviewMessageKeys",
      "webviewMessagesPerWindow", "webviewMessageWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseDisplayInfo, true);
    assert.equal(self.canUseDisplayLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.surfaceCount, 8);
    assert.equal(self.canUseNotifications, true);
    assert.equal(self.canUseOutput, true);
    assert.equal(self.canUseStatusBar, true);
    assert.equal(self.canUseQuickPick, true);
    assert.equal(self.canUseInputBox, true);
    assert.equal(self.canUseProgress, true);
    assert.equal(self.canUseTreeView, true);
    assert.equal(self.canUseWebview, true);
    assert.equal(self.pendingNotificationCount, 0);
    assert.equal(self.pendingNotificationRemaining, 4);
    assert.equal(self.outputChannelCount, 1);
    assert.equal(self.outputChannelRemaining, 3);
    assert.equal(self.statusBarItemCount, 1);
    assert.equal(self.statusBarItemRemaining, 3);
    assert.equal(self.pendingQuickPickCount, 0);
    assert.equal(self.pendingInputBoxCount, 0);
    assert.equal(self.progressItemCount, 0);
    assert.equal(self.progressItemRemaining, 4);
    assert.equal(self.treeViewCount, 1);
    assert.equal(self.treeViewRemaining, 3);
    assert.equal(self.webviewPanelCount, 1);
    assert.equal(self.webviewPanelRemaining, 3);
    assert.equal(self.notificationMessageChars, 1000);
    assert.equal(self.outputRetainedChars, 50000);
    assert.equal(self.quickPickItems, 200);
    assert.equal(self.inputBoxResultChars, 4096);
    assert.equal(self.treeItems, 500);
    assert.equal(self.webviewHtmlChars, 262144);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 11);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("secret"), false);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "dlinfo-ext", "dlinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "dlinfo-ext");
  }
});

test("display limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodlinfo-ext", version: "1.0.0", apiVersion: "^1.89.0", main: "main.js",
    contributes: { commands: [
      { command: "nodlinfo.all", title: "All" },
      { command: "nodlinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "notifications", "output",
      "workbench.displayInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nodlinfo.all", async () => touwa.displayLimitInfo.getAll());
      touwa.commands.registerCommand("nodlinfo.self", async () => touwa.displayLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.96.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 243,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nodlinfo-ext", "nodlinfo.all"), /workbench\.displayLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nodlinfo-ext", "nodlinfo.self"), /workbench\.displayLimitInfo/);
  } finally {
    stopExtension("user", "nodlinfo-ext");
  }
});


// 📝 エディタ操作制限の情報の追随（拡張API 1.90.0）。
// 📝 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 📝 相対パス・本文・選択内容・他の拡張の状態は返さず、
// 📝 上限の変更もできないこと。
test("editor operation limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "eolinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.90.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "eolinfo.all", title: "All" },
        { command: "eolinfo.request", title: "Request" },
        { command: "eolinfo.one", title: "One" },
        { command: "eolinfo.unknown", title: "Unknown" },
        { command: "eolinfo.format", title: "Format" },
        { command: "eolinfo.counts", title: "Counts" },
        { command: "eolinfo.self", title: "Self" },
        { command: "eolinfo.badLimit", title: "Bad Limit" },
        { command: "eolinfo.badCategory", title: "Bad Category" },
        { command: "eolinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands", "editor", "tabs",
      "workbench.editorOperationInfo",
      "workbench.editorOperationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("eolinfo.all", async () => touwa.editorOperationLimitInfo.getAll());
      touwa.commands.registerCommand("eolinfo.request", async () => touwa.editorOperationLimitInfo.getAll({ category: "request", maxResults: 2 }));
      touwa.commands.registerCommand("eolinfo.one", async () => touwa.editorOperationLimitInfo.get("request.pending"));
      touwa.commands.registerCommand("eolinfo.unknown", async () => touwa.editorOperationLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("eolinfo.format", async () => touwa.editorOperationLimitInfo.getFormat());
      touwa.commands.registerCommand("eolinfo.counts", async () => touwa.editorOperationLimitInfo.getCounts());
      touwa.commands.registerCommand("eolinfo.self", async () => touwa.editorOperationLimitInfo.getSelf());
      touwa.commands.registerCommand("eolinfo.badLimit", async () => touwa.editorOperationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("eolinfo.badCategory", async () => touwa.editorOperationLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("eolinfo.badId", async () => touwa.editorOperationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.97.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 244,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "target.activeOnly");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const request = await invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.request");
    assert.equal(request.total, 3);
    assert.equal(request.rules.length, 2);
    assert.equal(request.truncated, true);
    const one = await invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["pendingRequestsPerExtension", 4],
      ["requestRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "target", "read", "edit", "selection", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      target: 3, read: 2, edit: 3,
      selection: 2, request: 3, access: 3,
    });
    assert.equal(counts.totalLimits, 30);
    assert.equal(counts.totalExamples, 1);
    const self = await invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseEditorOperationInfo", "canUseEditorOperationLimitInfo",
      "ruleCount", "categoryCount", "editorOperationInfoRuleCount",
      "canUseEditor", "canUseTabs",
      "pendingRequestCount", "pendingRequestRemaining",
      "editorOperationCount", "textChars", "maxPosition", "pathChars",
      "languageIdChars", "pendingRequestsPerExtension",
      "requestsPerWindow", "requestWindowMs", "requestTimeoutMs",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseEditorOperationInfo, true);
    assert.equal(self.canUseEditorOperationLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.editorOperationInfoRuleCount, 16);
    assert.equal(self.canUseEditor, true);
    assert.equal(self.canUseTabs, true);
    assert.equal(self.pendingRequestCount, 0);
    assert.equal(self.pendingRequestRemaining, 4);
    assert.equal(self.textChars, 100000);
    assert.equal(self.maxPosition, 1000000);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.languageIdChars, 64);
    assert.equal(self.requestsPerWindow, 100);
    assert.equal(self.requestTimeoutMs, 5000);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("secret"), false);
    await assert.rejects(invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "eolinfo-ext", "eolinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "eolinfo-ext");
  }
});

test("editor operation limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noeolinfo-ext", version: "1.0.0", apiVersion: "^1.90.0", main: "main.js",
    contributes: { commands: [
      { command: "noeolinfo.all", title: "All" },
      { command: "noeolinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands", "editor", "tabs",
      "workbench.editorOperationInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noeolinfo.all", async () => touwa.editorOperationLimitInfo.getAll());
      touwa.commands.registerCommand("noeolinfo.self", async () => touwa.editorOperationLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.97.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 245,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noeolinfo-ext", "noeolinfo.all"), /workbench\.editorOperationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noeolinfo-ext", "noeolinfo.self"), /workbench\.editorOperationLimitInfo/);
  } finally {
    stopExtension("user", "noeolinfo-ext");
  }
});


// 📝 ワークベンチ操作制限の情報の追随（拡張API 1.91.0）。
// 📝 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 📝 コマンド名・パス・本文・他の拡張の状態は返さず、
// 📝 上限の変更もできないこと。
test("workbench operation limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "wolinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.91.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "wolinfo.all", title: "All" },
        { command: "wolinfo.inspect", title: "Inspect" },
        { command: "wolinfo.one", title: "One" },
        { command: "wolinfo.unknown", title: "Unknown" },
        { command: "wolinfo.format", title: "Format" },
        { command: "wolinfo.counts", title: "Counts" },
        { command: "wolinfo.self", title: "Self" },
        { command: "wolinfo.badLimit", title: "Bad Limit" },
        { command: "wolinfo.badCategory", title: "Bad Category" },
        { command: "wolinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.commands", "workbench.settings", "workbench.terminals",
      "workbench.tasks", "workbench.debug", "workbench.git",
      "workbench.search", "workbench.problems", "workbench.workspace",
      "workbench.workbenchOperationInfo",
      "workbench.workbenchOperationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("wolinfo.all", async () => touwa.workbenchOperationLimitInfo.getAll());
      touwa.commands.registerCommand("wolinfo.inspect", async () => touwa.workbenchOperationLimitInfo.getAll({ category: "inspect", maxResults: 2 }));
      touwa.commands.registerCommand("wolinfo.one", async () => touwa.workbenchOperationLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("wolinfo.unknown", async () => touwa.workbenchOperationLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("wolinfo.format", async () => touwa.workbenchOperationLimitInfo.getFormat());
      touwa.commands.registerCommand("wolinfo.counts", async () => touwa.workbenchOperationLimitInfo.getCounts());
      touwa.commands.registerCommand("wolinfo.self", async () => touwa.workbenchOperationLimitInfo.getSelf());
      touwa.commands.registerCommand("wolinfo.badLimit", async () => touwa.workbenchOperationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("wolinfo.badCategory", async () => touwa.workbenchOperationLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("wolinfo.badId", async () => touwa.workbenchOperationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.98.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 246,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "command.allowlist");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const inspect = await invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.inspect");
    assert.equal(inspect.total, 3);
    assert.equal(inspect.rules.length, 2);
    assert.equal(inspect.truncated, true);
    const one = await invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100],
      ["operationWindowMs", 10000],
      ["requestRuleCount", 1],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "command", "runtime", "inspect", "searchWorkspace",
      "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      command: 3, runtime: 3, inspect: 3,
      searchWorkspace: 3, request: 1, access: 3,
    });
    assert.equal(counts.totalLimits, 59);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseWorkbenchOperationInfo", "canUseWorkbenchOperationLimitInfo",
      "ruleCount", "categoryCount", "workbenchOperationInfoRuleCount",
      "canUseCommands", "canUseSettings", "canUseTerminals",
      "canUseTasks", "canUseDebug", "canUseGit", "canUseSearch",
      "canUseProblems", "canUseWorkspace",
      "operationCount", "builtinCommandCount",
      "commandIdChars", "settingKeyChars", "terminalsReturned",
      "runningTasksPerExtension", "gitLogMax", "searchResultsMax",
      "problemsReturned", "workspaceRootEntriesMax",
      "pathChars", "maxPosition",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseWorkbenchOperationInfo, true);
    assert.equal(self.canUseWorkbenchOperationLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.workbenchOperationInfoRuleCount, 16);
    assert.equal(self.canUseCommands, true);
    assert.equal(self.canUseWorkspace, true);
    assert.equal(self.operationCount, 17);
    assert.equal(self.builtinCommandCount, 13);
    assert.equal(self.terminalsReturned, 50);
    assert.equal(self.runningTasksPerExtension, 4);
    assert.equal(self.searchResultsMax, 500);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 12);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("secret"), false);
    await assert.rejects(invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "wolinfo-ext", "wolinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "wolinfo-ext");
  }
});

test("workbench operation limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nowolinfo-ext", version: "1.0.0", apiVersion: "^1.91.0", main: "main.js",
    contributes: { commands: [
      { command: "nowolinfo.all", title: "All" },
      { command: "nowolinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.workbenchOperationInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nowolinfo.all", async () => touwa.workbenchOperationLimitInfo.getAll());
      touwa.commands.registerCommand("nowolinfo.self", async () => touwa.workbenchOperationLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.98.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 247,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nowolinfo-ext", "nowolinfo.all"), /workbench\.workbenchOperationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nowolinfo-ext", "nowolinfo.self"), /workbench\.workbenchOperationLimitInfo/);
  } finally {
    stopExtension("user", "nowolinfo-ext");
  }
});

// 📝 言語制限の情報の追随（拡張API 1.92.0）。
// 📝 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 📝 パス・本文・他の拡張の状態は返さず、
// 📝 上限の変更もできないこと。
test("language limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "langlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.92.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "langlimitinfo.all", title: "All" },
        { command: "langlimitinfo.detect", title: "Detect" },
        { command: "langlimitinfo.one", title: "One" },
        { command: "langlimitinfo.unknown", title: "Unknown" },
        { command: "langlimitinfo.format", title: "Format" },
        { command: "langlimitinfo.counts", title: "Counts" },
        { command: "langlimitinfo.self", title: "Self" },
        { command: "langlimitinfo.badLimit", title: "Bad Limit" },
        { command: "langlimitinfo.badCategory", title: "Bad Category" },
        { command: "langlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.languages",
      "workbench.languageLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("langlimitinfo.all", async () => touwa.languageLimitInfo.getAll());
      touwa.commands.registerCommand("langlimitinfo.detect", async () => touwa.languageLimitInfo.getAll({ category: "detect", maxResults: 2 }));
      touwa.commands.registerCommand("langlimitinfo.one", async () => touwa.languageLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("langlimitinfo.unknown", async () => touwa.languageLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("langlimitinfo.format", async () => touwa.languageLimitInfo.getFormat());
      touwa.commands.registerCommand("langlimitinfo.counts", async () => touwa.languageLimitInfo.getCounts());
      touwa.commands.registerCommand("langlimitinfo.self", async () => touwa.languageLimitInfo.getSelf());
      touwa.commands.registerCommand("langlimitinfo.badLimit", async () => touwa.languageLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("langlimitinfo.badCategory", async () => touwa.languageLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("langlimitinfo.badId", async () => touwa.languageLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.99.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 248,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "catalog.list");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const detect = await invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.detect");
    assert.equal(detect.total, 4);
    assert.equal(detect.rules.length, 2);
    assert.equal(detect.truncated, true);
    const one = await invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100],
      ["operationWindowMs", 10000],
      ["requestRuleCount", 1],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "catalog", "fileType", "detect", "support",
      "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      catalog: 3, fileType: 2, detect: 4,
      support: 3, request: 1, access: 3,
    });
    assert.equal(counts.totalLimits, 30);
    assert.equal(counts.totalExamples, 5);
    const self = await invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseLanguages", "canUseLanguageLimitInfo",
      "ruleCount", "categoryCount", "languageCount",
      "fileTypeCount", "syntaxHighlightingCount",
      "languageServerCount", "debuggableCount",
      "languagesReturned", "languageIdChars", "pathChars",
      "detections",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseLanguages, true);
    assert.equal(self.canUseLanguageLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.fileTypeCount, 9);
    assert.equal(self.languagesReturned, 100);
    assert.equal(self.languageIdChars, 64);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.detections, 100);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("secret"), false);
    assert.equal(JSON.stringify(self).includes("secret"), false);
    await assert.rejects(invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "langlimitinfo-ext", "langlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "langlimitinfo-ext");
  }
});

test("language limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nolanglimitinfo-ext", version: "1.0.0", apiVersion: "^1.92.0", main: "main.js",
    contributes: { commands: [
      { command: "nolanglimitinfo.all", title: "All" },
      { command: "nolanglimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.languages",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nolanglimitinfo.all", async () => touwa.languageLimitInfo.getAll());
      touwa.commands.registerCommand("nolanglimitinfo.self", async () => touwa.languageLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.99.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 249,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nolanglimitinfo-ext", "nolanglimitinfo.all"), /workbench\.languageLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nolanglimitinfo-ext", "nolanglimitinfo.self"), /workbench\.languageLimitInfo/);
  } finally {
    stopExtension("user", "nolanglimitinfo-ext");
  }
});

// ⚙️ 設定制限の情報の追随（拡張API 1.93.0）。
// ⚙️ 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// ⚙️ 現在値・パス・本文・他の拡張の状態は返さず、
// ⚙️ 上限の変更もできないこと。
test("setting limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "settinglimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.93.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "settinglimitinfo.all", title: "All" },
        { command: "settinglimitinfo.constraint", title: "Constraint" },
        { command: "settinglimitinfo.one", title: "One" },
        { command: "settinglimitinfo.unknown", title: "Unknown" },
        { command: "settinglimitinfo.format", title: "Format" },
        { command: "settinglimitinfo.counts", title: "Counts" },
        { command: "settinglimitinfo.self", title: "Self" },
        { command: "settinglimitinfo.badLimit", title: "Bad Limit" },
        { command: "settinglimitinfo.badCategory", title: "Bad Category" },
        { command: "settinglimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.settings",
      "workbench.settingDefinitions",
      "workbench.settingLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("settinglimitinfo.all", async () => touwa.settingLimitInfo.getAll());
      touwa.commands.registerCommand("settinglimitinfo.constraint", async () => touwa.settingLimitInfo.getAll({ category: "constraint", maxResults: 2 }));
      touwa.commands.registerCommand("settinglimitinfo.one", async () => touwa.settingLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("settinglimitinfo.unknown", async () => touwa.settingLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("settinglimitinfo.format", async () => touwa.settingLimitInfo.getFormat());
      touwa.commands.registerCommand("settinglimitinfo.counts", async () => touwa.settingLimitInfo.getCounts());
      touwa.commands.registerCommand("settinglimitinfo.self", async () => touwa.settingLimitInfo.getSelf());
      touwa.commands.registerCommand("settinglimitinfo.badLimit", async () => touwa.settingLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("settinglimitinfo.badCategory", async () => touwa.settingLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("settinglimitinfo.badId", async () => touwa.settingLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.101.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 250,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "catalog.list");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const constraint = await invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.constraint");
    assert.equal(constraint.total, 4);
    assert.equal(constraint.rules.length, 2);
    assert.equal(constraint.truncated, true);
    const one = await invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100],
      ["operationWindowMs", 10000],
      ["requestRuleCount", 1],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "catalog", "definition", "constraint", "scope",
      "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      catalog: 3, definition: 3, constraint: 4,
      scope: 2, request: 1, access: 3,
    });
    assert.equal(counts.totalLimits, 25);
    assert.equal(counts.totalExamples, 9);
    const self = await invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseSettings", "canUseSettingDefinitions",
      "canUseSettingLimitInfo",
      "ruleCount", "categoryCount", "definitionCount",
      "typeCount", "scopeCount", "settingCategoryCount",
      "editorDefinitionCount", "workbenchDefinitionCount",
      "bothScopeCount", "userScopeCount",
      "definitionsReturned", "keyChars", "definitionTextChars",
      "valuesReturned",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseSettings, true);
    assert.equal(self.canUseSettingDefinitions, true);
    assert.equal(self.canUseSettingLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.definitionCount, SETTING_DEFS.length);
    assert.equal(self.typeCount, 4);
    assert.equal(self.scopeCount, 2);
    assert.equal(self.settingCategoryCount, 2);
    assert.equal(self.editorDefinitionCount, 5);
    assert.equal(self.workbenchDefinitionCount, 2);
    assert.equal(self.bothScopeCount, 5);
    assert.equal(self.userScopeCount, 2);
    assert.equal(self.definitionsReturned, 100);
    assert.equal(self.keyChars, 128);
    assert.equal(self.definitionTextChars, 512);
    assert.equal(self.valuesReturned, 32);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("editor.fontSize"), false);
    assert.equal(JSON.stringify(self).includes("editor.fontSize"), false);
    await assert.rejects(invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "settinglimitinfo-ext", "settinglimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "settinglimitinfo-ext");
  }
});

test("setting limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nosettinglimitinfo-ext", version: "1.0.0", apiVersion: "^1.93.0", main: "main.js",
    contributes: { commands: [
      { command: "nosettinglimitinfo.all", title: "All" },
      { command: "nosettinglimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.settings",
      "workbench.settingDefinitions",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nosettinglimitinfo.all", async () => touwa.settingLimitInfo.getAll());
      touwa.commands.registerCommand("nosettinglimitinfo.self", async () => touwa.settingLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.101.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 251,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nosettinglimitinfo-ext", "nosettinglimitinfo.all"), /workbench\.settingLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nosettinglimitinfo-ext", "nosettinglimitinfo.self"), /workbench\.settingLimitInfo/);
  } finally {
    stopExtension("user", "nosettinglimitinfo-ext");
  }
});

// 🧩 拡張制限の情報の追随（拡張API 1.94.0）。
// 🧩 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 🧩 パス・本文・設定値・秘密情報・他の拡張の状態は返さず、
// 🧩 上限の変更もできないこと。
test("extension limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "extensionlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.94.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "extensionlimitinfo.all", title: "All" },
        { command: "extensionlimitinfo.constraint", title: "Constraint" },
        { command: "extensionlimitinfo.one", title: "One" },
        { command: "extensionlimitinfo.unknown", title: "Unknown" },
        { command: "extensionlimitinfo.format", title: "Format" },
        { command: "extensionlimitinfo.counts", title: "Counts" },
        { command: "extensionlimitinfo.self", title: "Self" },
        { command: "extensionlimitinfo.badLimit", title: "Bad Limit" },
        { command: "extensionlimitinfo.badCategory", title: "Bad Category" },
        { command: "extensionlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.extensions",
      "workbench.extensionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("extensionlimitinfo.all", async () => touwa.extensionLimitInfo.getAll());
      touwa.commands.registerCommand("extensionlimitinfo.constraint", async () => touwa.extensionLimitInfo.getAll({ category: "constraint", maxResults: 2 }));
      touwa.commands.registerCommand("extensionlimitinfo.one", async () => touwa.extensionLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("extensionlimitinfo.unknown", async () => touwa.extensionLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("extensionlimitinfo.format", async () => touwa.extensionLimitInfo.getFormat());
      touwa.commands.registerCommand("extensionlimitinfo.counts", async () => touwa.extensionLimitInfo.getCounts());
      touwa.commands.registerCommand("extensionlimitinfo.self", async () => touwa.extensionLimitInfo.getSelf());
      touwa.commands.registerCommand("extensionlimitinfo.badLimit", async () => touwa.extensionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("extensionlimitinfo.badCategory", async () => touwa.extensionLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("extensionlimitinfo.badId", async () => touwa.extensionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.102.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 252,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "catalog.list");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const constraint = await invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.constraint");
    assert.equal(constraint.total, 4);
    assert.equal(constraint.rules.length, 2);
    assert.equal(constraint.truncated, true);
    const one = await invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100],
      ["operationWindowMs", 10000],
      ["requestRuleCount", 1],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "catalog", "definition", "constraint", "scope",
      "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      catalog: 3, definition: 3, constraint: 4,
      scope: 2, request: 1, access: 3,
    });
    assert.equal(counts.totalLimits, 36);
    assert.equal(counts.totalExamples, 5);
    const self = await invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseExtensions", "canUseExtensionLimitInfo",
      "ruleCount", "categoryCount", "capabilityCatalogCount",
      "scopeCount", "enabledReturned", "extensionIdChars",
      "textChars", "nameChars", "versionChars", "publisherChars",
      "capabilitiesReturned", "commandsReturned",
      "commandTitleChars", "activationEventsReturned",
      "activationEventChars", "requirementChars",
      "compatibilityStatusChars", "appVersionChars",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseExtensions, true);
    assert.equal(self.canUseExtensionLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.scopeCount, 2);
    assert.equal(self.enabledReturned, 100);
    assert.equal(self.extensionIdChars, 256);
    assert.equal(self.textChars, 1024);
    assert.equal(self.nameChars, 128);
    assert.equal(self.versionChars, 64);
    assert.equal(self.publisherChars, 64);
    assert.equal(self.capabilitiesReturned, 100);
    assert.equal(self.commandsReturned, 64);
    assert.equal(self.commandTitleChars, 256);
    assert.equal(self.activationEventsReturned, 32);
    assert.equal(self.activationEventChars, 128);
    assert.equal(self.requirementChars, 128);
    assert.equal(self.compatibilityStatusChars, 64);
    assert.equal(self.appVersionChars, 64);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("extensionlimitinfo-ext"), false);
    assert.equal(JSON.stringify(self).includes("extensionlimitinfo-ext"), false);
    await assert.rejects(invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "extensionlimitinfo-ext", "extensionlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "extensionlimitinfo-ext");
  }
});

test("extension limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noextensionlimitinfo-ext", version: "1.0.0", apiVersion: "^1.94.0", main: "main.js",
    contributes: { commands: [
      { command: "noextensionlimitinfo.all", title: "All" },
      { command: "noextensionlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.extensions",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noextensionlimitinfo.all", async () => touwa.extensionLimitInfo.getAll());
      touwa.commands.registerCommand("noextensionlimitinfo.self", async () => touwa.extensionLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.102.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 253,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noextensionlimitinfo-ext", "noextensionlimitinfo.all"), /workbench\.extensionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noextensionlimitinfo-ext", "noextensionlimitinfo.self"), /workbench\.extensionLimitInfo/);
  } finally {
    stopExtension("user", "noextensionlimitinfo-ext");
  }
});

// 🧩 Git制限の情報の追随（拡張API 1.95.0）。
// 🧩 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 🧩 パス・本文・設定値・秘密情報・他の拡張の状態は返さず、
// 🧩 上限の変更もできないこと。
test("git limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "gitlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.95.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "gitlimitinfo.all", title: "All" },
        { command: "gitlimitinfo.definition", title: "Definition" },
        { command: "gitlimitinfo.one", title: "One" },
        { command: "gitlimitinfo.unknown", title: "Unknown" },
        { command: "gitlimitinfo.format", title: "Format" },
        { command: "gitlimitinfo.counts", title: "Counts" },
        { command: "gitlimitinfo.self", title: "Self" },
        { command: "gitlimitinfo.badLimit", title: "Bad Limit" },
        { command: "gitlimitinfo.badCategory", title: "Bad Category" },
        { command: "gitlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.git",
      "workbench.gitLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("gitlimitinfo.all", async () => touwa.gitLimitInfo.getAll());
      touwa.commands.registerCommand("gitlimitinfo.definition", async () => touwa.gitLimitInfo.getAll({ category: "definition", maxResults: 2 }));
      touwa.commands.registerCommand("gitlimitinfo.one", async () => touwa.gitLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("gitlimitinfo.unknown", async () => touwa.gitLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("gitlimitinfo.format", async () => touwa.gitLimitInfo.getFormat());
      touwa.commands.registerCommand("gitlimitinfo.counts", async () => touwa.gitLimitInfo.getCounts());
      touwa.commands.registerCommand("gitlimitinfo.self", async () => touwa.gitLimitInfo.getSelf());
      touwa.commands.registerCommand("gitlimitinfo.badLimit", async () => touwa.gitLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("gitlimitinfo.badCategory", async () => touwa.gitLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("gitlimitinfo.badId", async () => touwa.gitLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.103.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 254,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "status.entries");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const definition = await invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.definition");
    assert.equal(definition.total, 4);
    assert.equal(definition.rules.length, 2);
    assert.equal(definition.truncated, true);
    const one = await invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100],
      ["operationWindowMs", 10000],
      ["requestRuleCount", 1],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "status", "log", "definition", "scope",
      "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      status: 3, log: 3, definition: 4,
      scope: 2, request: 1, access: 3,
    });
    assert.equal(counts.totalLimits, 29);
    assert.equal(counts.totalExamples, 1);
    const self = await invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseGit", "canUseGitLimitInfo",
      "ruleCount", "categoryCount", "capabilityCatalogCount",
      "statusEntriesReturned", "logDefault", "logMax",
      "labelChars", "subjectChars", "authorNameChars",
      "pathChars", "statusCodeChars",
      "hashMinChars", "hashMaxChars",
      "shortHashMinChars", "shortHashMaxChars",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseGit, true);
    assert.equal(self.canUseGitLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.statusEntriesReturned, 200);
    assert.equal(self.logDefault, 20);
    assert.equal(self.logMax, 50);
    assert.equal(self.labelChars, 256);
    assert.equal(self.subjectChars, 512);
    assert.equal(self.authorNameChars, 128);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.statusCodeChars, 1);
    assert.equal(self.hashMinChars, 7);
    assert.equal(self.hashMaxChars, 64);
    assert.equal(self.shortHashMinChars, 4);
    assert.equal(self.shortHashMaxChars, 64);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("gitlimitinfo-ext"), false);
    assert.equal(JSON.stringify(self).includes("gitlimitinfo-ext"), false);
    await assert.rejects(invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "gitlimitinfo-ext", "gitlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "gitlimitinfo-ext");
  }
});

test("git limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nogitlimitinfo-ext", version: "1.0.0", apiVersion: "^1.95.0", main: "main.js",
    contributes: { commands: [
      { command: "nogitlimitinfo.all", title: "All" },
      { command: "nogitlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.git",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nogitlimitinfo.all", async () => touwa.gitLimitInfo.getAll());
      touwa.commands.registerCommand("nogitlimitinfo.self", async () => touwa.gitLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.103.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 255,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nogitlimitinfo-ext", "nogitlimitinfo.all"), /workbench\.gitLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nogitlimitinfo-ext", "nogitlimitinfo.self"), /workbench\.gitLimitInfo/);
  } finally {
    stopExtension("user", "nogitlimitinfo-ext");
  }
});

// 🧩 ワークスペース制限の情報の追随（拡張API 1.96.0）。
// 🧩 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 🧩 パス・本文・設定値・秘密情報・他の拡張の状態は返さず、
// 🧩 上限の変更もできないこと。
test("workspace limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "workspacelimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.96.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "workspacelimitinfo.all", title: "All" },
        { command: "workspacelimitinfo.scan", title: "Scan" },
        { command: "workspacelimitinfo.one", title: "One" },
        { command: "workspacelimitinfo.unknown", title: "Unknown" },
        { command: "workspacelimitinfo.format", title: "Format" },
        { command: "workspacelimitinfo.counts", title: "Counts" },
        { command: "workspacelimitinfo.self", title: "Self" },
        { command: "workspacelimitinfo.badLimit", title: "Bad Limit" },
        { command: "workspacelimitinfo.badCategory", title: "Bad Category" },
        { command: "workspacelimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.workspace",
      "workbench.workspaceLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("workspacelimitinfo.all", async () => touwa.workspaceLimitInfo.getAll());
      touwa.commands.registerCommand("workspacelimitinfo.scan", async () => touwa.workspaceLimitInfo.getAll({ category: "scan", maxResults: 2 }));
      touwa.commands.registerCommand("workspacelimitinfo.one", async () => touwa.workspaceLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("workspacelimitinfo.unknown", async () => touwa.workspaceLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("workspacelimitinfo.format", async () => touwa.workspaceLimitInfo.getFormat());
      touwa.commands.registerCommand("workspacelimitinfo.counts", async () => touwa.workspaceLimitInfo.getCounts());
      touwa.commands.registerCommand("workspacelimitinfo.self", async () => touwa.workspaceLimitInfo.getSelf());
      touwa.commands.registerCommand("workspacelimitinfo.badLimit", async () => touwa.workspaceLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("workspacelimitinfo.badCategory", async () => touwa.workspaceLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("workspacelimitinfo.badId", async () => touwa.workspaceLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.104.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 256,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "overview.rootEntries");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const scan = await invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.scan");
    assert.equal(scan.total, 4);
    assert.equal(scan.rules.length, 2);
    assert.equal(scan.truncated, true);
    const one = await invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["operationsPerWindow", 100],
      ["operationWindowMs", 10000],
      ["requestRuleCount", 1],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "overview", "entry", "scan", "scope",
      "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      overview: 3, entry: 3, scan: 4,
      scope: 2, request: 1, access: 3,
    });
    assert.equal(counts.totalLimits, 30);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseWorkspace", "canUseWorkspaceLimitInfo",
      "ruleCount", "categoryCount", "capabilityCatalogCount",
      "rootEntriesDefault", "rootEntriesMax", "nameChars",
      "extensionsReturned", "topDirectoriesReturned",
      "listEntries", "filesScanned", "walkDepth",
      "skippedDirCount", "extensionChars", "pathChars",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseWorkspace, true);
    assert.equal(self.canUseWorkspaceLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.rootEntriesDefault, 100);
    assert.equal(self.rootEntriesMax, 200);
    assert.equal(self.nameChars, 256);
    assert.equal(self.extensionsReturned, 50);
    assert.equal(self.topDirectoriesReturned, 50);
    assert.equal(self.listEntries, 1000);
    assert.equal(self.filesScanned, 2000);
    assert.equal(self.walkDepth, 12);
    assert.equal(self.skippedDirCount, 6);
    assert.equal(self.extensionChars, 64);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 3);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("workspacelimitinfo-ext"), false);
    assert.equal(JSON.stringify(self).includes("workspacelimitinfo-ext"), false);
    await assert.rejects(invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "workspacelimitinfo-ext", "workspacelimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "workspacelimitinfo-ext");
  }
});

test("workspace limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noworkspacelimitinfo-ext", version: "1.0.0", apiVersion: "^1.96.0", main: "main.js",
    contributes: { commands: [
      { command: "noworkspacelimitinfo.all", title: "All" },
      { command: "noworkspacelimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.workspace",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noworkspacelimitinfo.all", async () => touwa.workspaceLimitInfo.getAll());
      touwa.commands.registerCommand("noworkspacelimitinfo.self", async () => touwa.workspaceLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.104.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 257,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noworkspacelimitinfo-ext", "noworkspacelimitinfo.all"), /workbench\.workspaceLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noworkspacelimitinfo-ext", "noworkspacelimitinfo.self"), /workbench\.workspaceLimitInfo/);
  } finally {
    stopExtension("user", "noworkspacelimitinfo-ext");
  }
});

// 🧩 エディター・タブ制限の情報の追随（拡張API 1.97.0）。
// 🧩 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// 🧩 パス・本文・設定値・秘密情報・他の拡張の状態は返さず、
// 🧩 上限の変更もできないこと。
test("editor tab limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "editortablimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.97.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "editortablimitinfo.all", title: "All" },
        { command: "editortablimitinfo.tabs", title: "Scan" },
        { command: "editortablimitinfo.one", title: "One" },
        { command: "editortablimitinfo.unknown", title: "Unknown" },
        { command: "editortablimitinfo.format", title: "Format" },
        { command: "editortablimitinfo.counts", title: "Counts" },
        { command: "editortablimitinfo.self", title: "Self" },
        { command: "editortablimitinfo.badLimit", title: "Bad Limit" },
        { command: "editortablimitinfo.badCategory", title: "Bad Category" },
        { command: "editortablimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "editor",
      "tabs",
      "workbench.editorTabLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("editortablimitinfo.all", async () => touwa.editorTabLimitInfo.getAll());
      touwa.commands.registerCommand("editortablimitinfo.tabs", async () => touwa.editorTabLimitInfo.getAll({ category: "tabs", maxResults: 2 }));
      touwa.commands.registerCommand("editortablimitinfo.one", async () => touwa.editorTabLimitInfo.get("request.frequency"));
      touwa.commands.registerCommand("editortablimitinfo.unknown", async () => touwa.editorTabLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("editortablimitinfo.format", async () => touwa.editorTabLimitInfo.getFormat());
      touwa.commands.registerCommand("editortablimitinfo.counts", async () => touwa.editorTabLimitInfo.getCounts());
      touwa.commands.registerCommand("editortablimitinfo.self", async () => touwa.editorTabLimitInfo.getSelf());
      touwa.commands.registerCommand("editortablimitinfo.badLimit", async () => touwa.editorTabLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("editortablimitinfo.badCategory", async () => touwa.editorTabLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("editortablimitinfo.badId", async () => touwa.editorTabLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.105.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 258,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "editor.selectionText");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const tabs = await invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.tabs");
    assert.equal(tabs.total, 3);
    assert.equal(tabs.rules.length, 2);
    assert.equal(tabs.truncated, true);
    const one = await invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["pendingRequestsPerExtension", 4],
      ["requestsPerWindow", 100],
      ["requestWindowMs", 10000],
      ["requestRuleCount", 2],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "editor", "tabs", "position", "request",
      "scope", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      editor: 3, tabs: 3, position: 2,
      request: 2, scope: 3, access: 3,
    });
    assert.equal(counts.totalLimits, 30);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseEditor", "canUseTabs", "canUseEditorTabLimitInfo",
      "ruleCount", "categoryCount", "capabilityCatalogCount",
      "textChars", "maxPosition", "pendingRequestsPerExtension",
      "requestsPerWindow", "requestWindowMs", "requestTimeoutMs",
      "tabsReturned", "pathChars", "languageIdChars",
      "maxGroupIndex", "pendingRequestCount",
      "pendingRequestRemaining", "requestCountInWindow",
      "requestRemainingInWindow",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseEditor, true);
    assert.equal(self.canUseTabs, true);
    assert.equal(self.canUseEditorTabLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.textChars, 100000);
    assert.equal(self.maxPosition, 1000000);
    assert.equal(self.pendingRequestsPerExtension, 4);
    assert.equal(self.requestsPerWindow, 100);
    assert.equal(self.requestWindowMs, 10000);
    assert.equal(self.requestTimeoutMs, 5000);
    assert.equal(self.tabsReturned, 200);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.languageIdChars, 64);
    assert.equal(self.maxGroupIndex, 7);
    assert.equal(self.pendingRequestCount, 0);
    assert.equal(self.pendingRequestRemaining, 4);
    assert.equal(self.requestCountInWindow, 0);
    assert.equal(self.requestRemainingInWindow, 100);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("editortablimitinfo-ext"), false);
    assert.equal(JSON.stringify(self).includes("editortablimitinfo-ext"), false);
    await assert.rejects(invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "editortablimitinfo-ext", "editortablimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "editortablimitinfo-ext");
  }
});

test("editor tab limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noeditortablimitinfo-ext", version: "1.0.0", apiVersion: "^1.97.0", main: "main.js",
    contributes: { commands: [
      { command: "noeditortablimitinfo.all", title: "All" },
      { command: "noeditortablimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "editor",
      "tabs",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noeditortablimitinfo.all", async () => touwa.editorTabLimitInfo.getAll());
      touwa.commands.registerCommand("noeditortablimitinfo.self", async () => touwa.editorTabLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.105.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 259,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noeditortablimitinfo-ext", "noeditortablimitinfo.all"), /workbench\.editorTabLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noeditortablimitinfo-ext", "noeditortablimitinfo.self"), /workbench\.editorTabLimitInfo/);
  } finally {
    stopExtension("user", "noeditortablimitinfo-ext");
  }
});

// ▶️ 実行構成制限の情報の追随（拡張API 1.98.0）。
// ▶️ 規則とこの拡張自身の参照可否・件数・上限の参照のみで、
// ▶️ パス・コマンド・引数の値・設定値・秘密情報・他の拡張の状態は返さず、
// ▶️ 上限の変更もできないこと。
test("run configuration limit info is read only and sanitized", async () => {
  const base = tempDir();
  const manifest = {
    name: "runconfigurationlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.98.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "runconfigurationlimitinfo.all", title: "All" },
        { command: "runconfigurationlimitinfo.file", title: "File" },
        { command: "runconfigurationlimitinfo.one", title: "One" },
        { command: "runconfigurationlimitinfo.unknown", title: "Unknown" },
        { command: "runconfigurationlimitinfo.format", title: "Format" },
        { command: "runconfigurationlimitinfo.counts", title: "Counts" },
        { command: "runconfigurationlimitinfo.self", title: "Self" },
        { command: "runconfigurationlimitinfo.badLimit", title: "Bad Limit" },
        { command: "runconfigurationlimitinfo.badCategory", title: "Bad Category" },
        { command: "runconfigurationlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.taskDefinitions",
      "workbench.debugConfigurations",
      "workbench.runConfigurationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("runconfigurationlimitinfo.all", async () => touwa.runConfigurationLimitInfo.getAll());
      touwa.commands.registerCommand("runconfigurationlimitinfo.file", async () => touwa.runConfigurationLimitInfo.getAll({ category: "file", maxResults: 2 }));
      touwa.commands.registerCommand("runconfigurationlimitinfo.one", async () => touwa.runConfigurationLimitInfo.get("request.list"));
      touwa.commands.registerCommand("runconfigurationlimitinfo.unknown", async () => touwa.runConfigurationLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("runconfigurationlimitinfo.format", async () => touwa.runConfigurationLimitInfo.getFormat());
      touwa.commands.registerCommand("runconfigurationlimitinfo.counts", async () => touwa.runConfigurationLimitInfo.getCounts());
      touwa.commands.registerCommand("runconfigurationlimitinfo.self", async () => touwa.runConfigurationLimitInfo.getSelf());
      touwa.commands.registerCommand("runconfigurationlimitinfo.badLimit", async () => touwa.runConfigurationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("runconfigurationlimitinfo.badCategory", async () => touwa.runConfigurationLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("runconfigurationlimitinfo.badId", async () => touwa.runConfigurationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.106.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 260,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "task.types");
    assert.equal(all.rules.at(-1).id, "access.isolation");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const file = await invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.file");
    assert.equal(file.total, 3);
    assert.equal(file.rules.length, 2);
    assert.equal(file.truncated, true);
    const one = await invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["returned", 100],
      ["requestRuleCount", 2],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "task", "debug", "file", "request",
      "scope", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      task: 3, debug: 3, file: 3,
      request: 2, scope: 2, access: 3,
    });
    assert.equal(counts.totalLimits, 46);
    assert.equal(counts.totalExamples, 5);
    const self = await invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseTaskDefinitions", "canUseDebugConfigurations",
      "canUseRunConfigurationLimitInfo",
      "ruleCount", "categoryCount", "capabilityCatalogCount",
      "returned", "taskTypes", "debugTypes",
      "taskProvidersPerExtension", "debugProvidersPerExtension",
      "providedTasksPerProvider", "providedTasksTotal",
      "providedConfigurationsPerProvider", "providedConfigurationsTotal",
      "taskLabelChars", "workspaceTaskLabelChars", "debugNameChars",
      "detailChars", "scriptChars", "programPathChars",
      "providedArgs", "providedArgChars",
      "workspaceTasks", "workspaceArgs", "workspaceArgChars",
      "workspaceAdapters", "adapterIdChars", "adapterArgs",
      "adapterArgChars", "adapterExtensions",
      "launchKeys", "launchJsonChars",
      "taskProviderCount", "taskProviderRemaining", "providedTaskCount",
      "debugProviderCount", "debugProviderRemaining",
      "providedConfigurationCount",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseTaskDefinitions, true);
    assert.equal(self.canUseDebugConfigurations, true);
    assert.equal(self.canUseRunConfigurationLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.returned, 100);
    assert.equal(self.taskTypes, 4);
    assert.equal(self.debugTypes, 4);
    assert.equal(self.taskProvidersPerExtension, 8);
    assert.equal(self.debugProvidersPerExtension, 8);
    assert.equal(self.providedTasksPerProvider, 50);
    assert.equal(self.providedTasksTotal, 200);
    assert.equal(self.providedConfigurationsPerProvider, 50);
    assert.equal(self.providedConfigurationsTotal, 200);
    assert.equal(self.taskLabelChars, 128);
    assert.equal(self.workspaceTaskLabelChars, 100);
    assert.equal(self.debugNameChars, 128);
    assert.equal(self.detailChars, 256);
    assert.equal(self.scriptChars, 64);
    assert.equal(self.programPathChars, 1024);
    assert.equal(self.providedArgs, 16);
    assert.equal(self.providedArgChars, 256);
    assert.equal(self.workspaceTasks, 20);
    assert.equal(self.workspaceArgs, 64);
    assert.equal(self.workspaceArgChars, 32768);
    assert.equal(self.workspaceAdapters, 10);
    assert.equal(self.adapterIdChars, 64);
    assert.equal(self.adapterArgs, 32);
    assert.equal(self.adapterArgChars, 1024);
    assert.equal(self.adapterExtensions, 16);
    assert.equal(self.launchKeys, 32);
    assert.equal(self.launchJsonChars, 8192);
    assert.equal(self.taskProviderCount, 0);
    assert.equal(self.taskProviderRemaining, 8);
    assert.equal(self.providedTaskCount, 0);
    assert.equal(self.debugProviderCount, 0);
    assert.equal(self.debugProviderRemaining, 8);
    assert.equal(self.providedConfigurationCount, 0);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("runconfigurationlimitinfo-ext"), false);
    assert.equal(JSON.stringify(self).includes("runconfigurationlimitinfo-ext"), false);
    await assert.rejects(invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "runconfigurationlimitinfo-ext", "runconfigurationlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "runconfigurationlimitinfo-ext");
  }
});

test("run configuration limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "norunconfigurationlimitinfo-ext", version: "1.0.0", apiVersion: "^1.98.0", main: "main.js",
    contributes: { commands: [
      { command: "norunconfigurationlimitinfo.all", title: "All" },
      { command: "norunconfigurationlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.taskDefinitions",
      "workbench.debugConfigurations",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("norunconfigurationlimitinfo.all", async () => touwa.runConfigurationLimitInfo.getAll());
      touwa.commands.registerCommand("norunconfigurationlimitinfo.self", async () => touwa.runConfigurationLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.106.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 261,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "norunconfigurationlimitinfo-ext", "norunconfigurationlimitinfo.all"), /workbench\.runConfigurationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "norunconfigurationlimitinfo-ext", "norunconfigurationlimitinfo.self"), /workbench\.runConfigurationLimitInfo/);
  } finally {
    stopExtension("user", "norunconfigurationlimitinfo-ext");
  }
});

test("language server limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "languageserverlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.99.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "languageserverlimitinfo.all", title: "All" },
        { command: "languageserverlimitinfo.completion", title: "Completion" },
        { command: "languageserverlimitinfo.one", title: "One" },
        { command: "languageserverlimitinfo.unknown", title: "Unknown" },
        { command: "languageserverlimitinfo.format", title: "Format" },
        { command: "languageserverlimitinfo.counts", title: "Counts" },
        { command: "languageserverlimitinfo.self", title: "Self" },
        { command: "languageserverlimitinfo.badLimit", title: "Bad Limit" },
        { command: "languageserverlimitinfo.badCategory", title: "Bad Category" },
        { command: "languageserverlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.languageFeatureLimitInfo",
      "workbench.languageLimitInfo",
      "workbench.languageServerLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("languageserverlimitinfo.all", async () => touwa.languageServerLimitInfo.getAll());
      touwa.commands.registerCommand("languageserverlimitinfo.completion", async () => touwa.languageServerLimitInfo.getAll({ category: "completion", maxResults: 2 }));
      touwa.commands.registerCommand("languageserverlimitinfo.one", async () => touwa.languageServerLimitInfo.get("request.buffer"));
      touwa.commands.registerCommand("languageserverlimitinfo.unknown", async () => touwa.languageServerLimitInfo.get("request.unknown"));
      touwa.commands.registerCommand("languageserverlimitinfo.format", async () => touwa.languageServerLimitInfo.getFormat());
      touwa.commands.registerCommand("languageserverlimitinfo.counts", async () => touwa.languageServerLimitInfo.getCounts());
      touwa.commands.registerCommand("languageserverlimitinfo.self", async () => touwa.languageServerLimitInfo.getSelf());
      touwa.commands.registerCommand("languageserverlimitinfo.badLimit", async () => touwa.languageServerLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("languageserverlimitinfo.badCategory", async () => touwa.languageServerLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("languageserverlimitinfo.badId", async () => touwa.languageServerLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.107.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 262,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "server.single");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const completion = await invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.completion");
    assert.equal(completion.total, 3);
    assert.equal(completion.rules.length, 2);
    assert.equal(completion.truncated, true);
    const one = await invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.one");
    assert.equal(one.category, "request");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["bufferBytes", 32000000],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "server", "document", "completion",
      "diagnostics", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      server: 3, document: 3, completion: 3,
      diagnostics: 2, request: 4, access: 1,
    });
    assert.equal(counts.totalLimits, 21);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseLanguageFeatureLimitInfo", "canUseLanguageLimitInfo",
      "canUseLanguageServerLimitInfo",
      "ruleCount", "categoryCount", "capabilityCatalogCount",
      "serversPerWorkspace", "serverSearchDepth", "bufferBytes",
      "requestTimeoutMs", "shutdownTimeoutMs", "completionItems",
      "requestMethods", "diagnosticSeverities",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseLanguageFeatureLimitInfo, true);
    assert.equal(self.canUseLanguageLimitInfo, true);
    assert.equal(self.canUseLanguageServerLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.serversPerWorkspace, 1);
    assert.equal(self.serverSearchDepth, 6);
    assert.equal(self.bufferBytes, 32000000);
    assert.equal(self.requestTimeoutMs, 30000);
    assert.equal(self.shutdownTimeoutMs, 3000);
    assert.equal(self.completionItems, 200);
    assert.equal(self.requestMethods, 3);
    assert.equal(self.diagnosticSeverities, 2);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("languageserverlimitinfo-ext"), false);
    assert.equal(JSON.stringify(self).includes("languageserverlimitinfo-ext"), false);
    await assert.rejects(invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "languageserverlimitinfo-ext", "languageserverlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "languageserverlimitinfo-ext");
  }
});

test("language server limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nolanguageserverlimitinfo-ext", version: "1.0.0", apiVersion: "^1.99.0", main: "main.js",
    contributes: { commands: [
      { command: "nolanguageserverlimitinfo.all", title: "All" },
      { command: "nolanguageserverlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.languageFeatureLimitInfo",
      "workbench.languageLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nolanguageserverlimitinfo.all", async () => touwa.languageServerLimitInfo.getAll());
      touwa.commands.registerCommand("nolanguageserverlimitinfo.self", async () => touwa.languageServerLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.107.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 263,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nolanguageserverlimitinfo-ext", "nolanguageserverlimitinfo.all"), /workbench\.languageServerLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nolanguageserverlimitinfo-ext", "nolanguageserverlimitinfo.self"), /workbench\.languageServerLimitInfo/);
  } finally {
    stopExtension("user", "nolanguageserverlimitinfo-ext");
  }
});

test("file watcher limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "filewatcherlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.100.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "filewatcherlimitinfo.all", title: "All" },
        { command: "filewatcherlimitinfo.event", title: "Event" },
        { command: "filewatcherlimitinfo.one", title: "One" },
        { command: "filewatcherlimitinfo.unknown", title: "Unknown" },
        { command: "filewatcherlimitinfo.format", title: "Format" },
        { command: "filewatcherlimitinfo.counts", title: "Counts" },
        { command: "filewatcherlimitinfo.self", title: "Self" },
        { command: "filewatcherlimitinfo.badLimit", title: "Bad Limit" },
        { command: "filewatcherlimitinfo.badCategory", title: "Bad Category" },
        { command: "filewatcherlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workspace.watch",
      "workbench.fileOperationLimitInfo",
      "workbench.searchLimitInfo",
      "workbench.fileWatcherLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("filewatcherlimitinfo.all", async () => touwa.fileWatcherLimitInfo.getAll());
      touwa.commands.registerCommand("filewatcherlimitinfo.event", async () => touwa.fileWatcherLimitInfo.getAll({ category: "event", maxResults: 2 }));
      touwa.commands.registerCommand("filewatcherlimitinfo.one", async () => touwa.fileWatcherLimitInfo.get("watcher.count"));
      touwa.commands.registerCommand("filewatcherlimitinfo.unknown", async () => touwa.fileWatcherLimitInfo.get("watcher.unknown"));
      touwa.commands.registerCommand("filewatcherlimitinfo.format", async () => touwa.fileWatcherLimitInfo.getFormat());
      touwa.commands.registerCommand("filewatcherlimitinfo.counts", async () => touwa.fileWatcherLimitInfo.getCounts());
      touwa.commands.registerCommand("filewatcherlimitinfo.self", async () => touwa.fileWatcherLimitInfo.getSelf());
      touwa.commands.registerCommand("filewatcherlimitinfo.badLimit", async () => touwa.fileWatcherLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("filewatcherlimitinfo.badCategory", async () => touwa.fileWatcherLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("filewatcherlimitinfo.badId", async () => touwa.fileWatcherLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.108.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 264,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "watcher.count");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    assert.deepEqual(Object.keys(all.rules[0]), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    const event = await invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.event");
    assert.equal(event.total, 3);
    assert.equal(event.rules.length, 2);
    assert.equal(event.truncated, true);
    const one = await invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.one");
    assert.equal(one.category, "watcher");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["watchersPerExtension", 4],
      ["watcherRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.format");
    assert.deepEqual(format.fields.map((field) => field.name), [
      "id", "title", "description", "category", "pattern", "examples",
      "limits", "fields",
    ]);
    assert.deepEqual(format.categories.map((item) => item.id), [
      "watcher", "pattern", "event",
      "workspace", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      watcher: 3, pattern: 3, event: 3,
      workspace: 3, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 23);
    assert.equal(counts.totalExamples, 5);
    const self = await invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.self");
    assert.deepEqual(Object.keys(self), [
      "scope", "ready", "running", "hasWorkspace",
      "canUseWorkspaceWatch", "canUseFileOperationLimitInfo",
      "canUseSearchLimitInfo", "canUseFileWatcherLimitInfo",
      "ruleCount", "categoryCount", "capabilityCatalogCount",
      "watcherCount", "watcherRemaining", "watchersPerExtension",
      "eventKinds", "ignoreFlags", "globPatternChars",
      "watcherEventsPerWindow", "watcherWindowMs",
      "watchDepth", "watchedDirs", "debounceMs", "skippedDirs",
      "operationCountInWindow", "operationRemainingInWindow",
      "operationsPerWindow", "operationWindowMs",
      "registeredCommandCount", "capabilityCount",
    ]);
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.running, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseWorkspaceWatch, true);
    assert.equal(self.canUseFileOperationLimitInfo, true);
    assert.equal(self.canUseSearchLimitInfo, true);
    assert.equal(self.canUseFileWatcherLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.watcherCount, 0);
    assert.equal(self.watcherRemaining, 4);
    assert.equal(self.watchersPerExtension, 4);
    assert.equal(self.eventKinds, 3);
    assert.equal(self.ignoreFlags, 3);
    assert.equal(self.globPatternChars, 128);
    assert.equal(self.watcherEventsPerWindow, 100);
    assert.equal(self.watcherWindowMs, 10000);
    assert.equal(self.watchDepth, 12);
    assert.equal(self.watchedDirs, 2048);
    assert.equal(self.debounceMs, 250);
    assert.equal(self.skippedDirs, 6);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    assert.equal(JSON.stringify(all).includes("filewatcherlimitinfo-ext"), false);
    assert.equal(JSON.stringify(self).includes("filewatcherlimitinfo-ext"), false);
    await assert.rejects(invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "filewatcherlimitinfo-ext", "filewatcherlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "filewatcherlimitinfo-ext");
  }
});

test("file watcher limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nofilewatcherlimitinfo-ext", version: "1.0.0", apiVersion: "^1.100.0", main: "main.js",
    contributes: { commands: [
      { command: "nofilewatcherlimitinfo.all", title: "All" },
      { command: "nofilewatcherlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workspace.watch",
      "workbench.fileOperationLimitInfo",
      "workbench.searchLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nofilewatcherlimitinfo.all", async () => touwa.fileWatcherLimitInfo.getAll());
      touwa.commands.registerCommand("nofilewatcherlimitinfo.self", async () => touwa.fileWatcherLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.108.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 265,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nofilewatcherlimitinfo-ext", "nofilewatcherlimitinfo.all"), /workbench\.fileWatcherLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nofilewatcherlimitinfo-ext", "nofilewatcherlimitinfo.self"), /workbench\.fileWatcherLimitInfo/);
  } finally {
    stopExtension("user", "nofilewatcherlimitinfo-ext");
  }
});

test("process execution limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "processexecutionlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.101.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "processexecutionlimitinfo.all", title: "All" },
        { command: "processexecutionlimitinfo.timeout", title: "Timeout" },
        { command: "processexecutionlimitinfo.one", title: "One" },
        { command: "processexecutionlimitinfo.unknown", title: "Unknown" },
        { command: "processexecutionlimitinfo.format", title: "Format" },
        { command: "processexecutionlimitinfo.counts", title: "Counts" },
        { command: "processexecutionlimitinfo.self", title: "Self" },
        { command: "processexecutionlimitinfo.badLimit", title: "Bad Limit" },
        { command: "processexecutionlimitinfo.badCategory", title: "Bad Category" },
        { command: "processexecutionlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "tasks",
      "workbench.taskExecutionLimitInfo",
      "workbench.debugExecutionLimitInfo",
      "workbench.processExecutionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("processexecutionlimitinfo.all", async () => touwa.processExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("processexecutionlimitinfo.timeout", async () => touwa.processExecutionLimitInfo.getAll({ category: "timeout", maxResults: 2 }));
      touwa.commands.registerCommand("processexecutionlimitinfo.one", async () => touwa.processExecutionLimitInfo.get("timeout.defaultMax"));
      touwa.commands.registerCommand("processexecutionlimitinfo.unknown", async () => touwa.processExecutionLimitInfo.get("timeout.unknown"));
      touwa.commands.registerCommand("processexecutionlimitinfo.format", async () => touwa.processExecutionLimitInfo.getFormat());
      touwa.commands.registerCommand("processexecutionlimitinfo.counts", async () => touwa.processExecutionLimitInfo.getCounts());
      touwa.commands.registerCommand("processexecutionlimitinfo.self", async () => touwa.processExecutionLimitInfo.getSelf());
      touwa.commands.registerCommand("processexecutionlimitinfo.badLimit", async () => touwa.processExecutionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("processexecutionlimitinfo.badCategory", async () => touwa.processExecutionLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("processexecutionlimitinfo.badId", async () => touwa.processExecutionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.109.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 266,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "command.bareName");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    const timeout = await invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.timeout");
    assert.equal(timeout.total, 3);
    assert.equal(timeout.rules.length, 2);
    assert.equal(timeout.truncated, true);
    const one = await invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.one");
    assert.equal(one.category, "timeout");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["defaultTimeoutMs", 30000],
      ["maxTimeoutMs", 120000],
      ["timeoutRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.format");
    assert.deepEqual(format.categories.map((item) => item.id), [
      "command", "argument", "timeout",
      "output", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      command: 3, argument: 3, timeout: 3,
      output: 3, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 21);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.self");
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseTasks, true);
    assert.equal(self.canUseTaskExecutionLimitInfo, true);
    assert.equal(self.canUseDebugExecutionLimitInfo, true);
    assert.equal(self.canUseProcessExecutionLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.maxArgs, 256);
    assert.equal(self.maxArgChars, 32768);
    assert.equal(self.defaultTimeoutMs, 30000);
    assert.equal(self.maxTimeoutMs, 120000);
    assert.equal(self.killGraceMs, 1500);
    assert.equal(self.defaultOutputBytes, 1000000);
    assert.equal(self.maxOutputBytes, 16000000);
    assert.equal(self.outputStreams, 2);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "processexecutionlimitinfo-ext", "processexecutionlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "processexecutionlimitinfo-ext");
  }
});

test("process execution limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noprocessexecutionlimitinfo-ext", version: "1.0.0", apiVersion: "^1.101.0", main: "main.js",
    contributes: { commands: [
      { command: "noprocessexecutionlimitinfo.all", title: "All" },
      { command: "noprocessexecutionlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "tasks",
      "workbench.taskExecutionLimitInfo",
      "workbench.debugExecutionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noprocessexecutionlimitinfo.all", async () => touwa.processExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("noprocessexecutionlimitinfo.self", async () => touwa.processExecutionLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.109.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 267,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noprocessexecutionlimitinfo-ext", "noprocessexecutionlimitinfo.all"), /workbench\.processExecutionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noprocessexecutionlimitinfo-ext", "noprocessexecutionlimitinfo.self"), /workbench\.processExecutionLimitInfo/);
  } finally {
    stopExtension("user", "noprocessexecutionlimitinfo-ext");
  }
});


test("event subscription limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "eventsubscriptionlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.102.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "eventsubscriptionlimitinfo.all", title: "All" },
        { command: "eventsubscriptionlimitinfo.subscription", title: "Subscription" },
        { command: "eventsubscriptionlimitinfo.one", title: "One" },
        { command: "eventsubscriptionlimitinfo.unknown", title: "Unknown" },
        { command: "eventsubscriptionlimitinfo.format", title: "Format" },
        { command: "eventsubscriptionlimitinfo.counts", title: "Counts" },
        { command: "eventsubscriptionlimitinfo.self", title: "Self" },
        { command: "eventsubscriptionlimitinfo.badLimit", title: "Bad Limit" },
        { command: "eventsubscriptionlimitinfo.badCategory", title: "Bad Category" },
        { command: "eventsubscriptionlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workspace.events",
      "workbench.fileWatcherLimitInfo",
      "workbench.processExecutionLimitInfo",
      "workbench.eventSubscriptionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.workspace.onDidSaveTextDocument(() => {});
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.all", async () => touwa.eventSubscriptionLimitInfo.getAll());
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.subscription", async () => touwa.eventSubscriptionLimitInfo.getAll({ category: "subscription", maxResults: 2 }));
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.one", async () => touwa.eventSubscriptionLimitInfo.get("subscription.perType"));
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.unknown", async () => touwa.eventSubscriptionLimitInfo.get("subscription.unknown"));
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.format", async () => touwa.eventSubscriptionLimitInfo.getFormat());
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.counts", async () => touwa.eventSubscriptionLimitInfo.getCounts());
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.self", async () => touwa.eventSubscriptionLimitInfo.getSelf());
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.badLimit", async () => touwa.eventSubscriptionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.badCategory", async () => touwa.eventSubscriptionLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("eventsubscriptionlimitinfo.badId", async () => touwa.eventSubscriptionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.110.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 268,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "subscription.types");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    const subscription = await invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.subscription");
    assert.equal(subscription.total, 3);
    assert.equal(subscription.rules.length, 2);
    assert.equal(subscription.truncated, true);
    const one = await invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.one");
    assert.equal(one.category, "subscription");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["subscriptionsPerType", 32],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.format");
    assert.deepEqual(format.categories.map((item) => item.id), [
      "subscription", "handler", "delivery",
      "payload", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      subscription: 3, handler: 3, delivery: 3,
      payload: 3, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 18);
    assert.equal(counts.totalExamples, 9);
    const self = await invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.self");
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseWorkspaceEvents, true);
    assert.equal(self.canUseFileWatcherLimitInfo, true);
    assert.equal(self.canUseProcessExecutionLimitInfo, true);
    assert.equal(self.canUseEventSubscriptionLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.eventTypes, 6);
    assert.equal(self.subscriptionsPerType, 32);
    assert.equal(self.maxSubscriptions, 192);
    assert.equal(self.subscribedTypeCount, 1);
    assert.equal(self.subscriptionCount, 1);
    assert.equal(self.remainingSubscriptions, 191);
    assert.equal(self.payloadFields, 3);
    assert.equal(self.pathChars, 1024);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 5);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "eventsubscriptionlimitinfo-ext", "eventsubscriptionlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "eventsubscriptionlimitinfo-ext");
  }
});

test("event subscription limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noeventsubscriptionlimitinfo-ext", version: "1.0.0", apiVersion: "^1.102.0", main: "main.js",
    contributes: { commands: [
      { command: "noeventsubscriptionlimitinfo.all", title: "All" },
      { command: "noeventsubscriptionlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workspace.events",
      "workbench.fileWatcherLimitInfo",
      "workbench.processExecutionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noeventsubscriptionlimitinfo.all", async () => touwa.eventSubscriptionLimitInfo.getAll());
      touwa.commands.registerCommand("noeventsubscriptionlimitinfo.self", async () => touwa.eventSubscriptionLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.110.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 269,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noeventsubscriptionlimitinfo-ext", "noeventsubscriptionlimitinfo.all"), /workbench\.eventSubscriptionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noeventsubscriptionlimitinfo-ext", "noeventsubscriptionlimitinfo.self"), /workbench\.eventSubscriptionLimitInfo/);
  } finally {
    stopExtension("user", "noeventsubscriptionlimitinfo-ext");
  }
});

test("ipc request limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "ipcrequestlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.103.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "ipcrequestlimitinfo.all", title: "All" },
        { command: "ipcrequestlimitinfo.mutation", title: "Mutation" },
        { command: "ipcrequestlimitinfo.one", title: "One" },
        { command: "ipcrequestlimitinfo.unknown", title: "Unknown" },
        { command: "ipcrequestlimitinfo.format", title: "Format" },
        { command: "ipcrequestlimitinfo.counts", title: "Counts" },
        { command: "ipcrequestlimitinfo.self", title: "Self" },
        { command: "ipcrequestlimitinfo.badLimit", title: "Bad Limit" },
        { command: "ipcrequestlimitinfo.badCategory", title: "Bad Category" },
        { command: "ipcrequestlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.processExecutionLimitInfo",
      "workbench.eventSubscriptionLimitInfo",
      "workbench.ipcRequestLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("ipcrequestlimitinfo.all", async () => touwa.ipcRequestLimitInfo.getAll());
      touwa.commands.registerCommand("ipcrequestlimitinfo.mutation", async () => touwa.ipcRequestLimitInfo.getAll({ category: "mutation", maxResults: 2 }));
      touwa.commands.registerCommand("ipcrequestlimitinfo.one", async () => touwa.ipcRequestLimitInfo.get("mutation.paths"));
      touwa.commands.registerCommand("ipcrequestlimitinfo.unknown", async () => touwa.ipcRequestLimitInfo.get("mutation.unknown"));
      touwa.commands.registerCommand("ipcrequestlimitinfo.format", async () => touwa.ipcRequestLimitInfo.getFormat());
      touwa.commands.registerCommand("ipcrequestlimitinfo.counts", async () => touwa.ipcRequestLimitInfo.getCounts());
      touwa.commands.registerCommand("ipcrequestlimitinfo.self", async () => touwa.ipcRequestLimitInfo.getSelf());
      touwa.commands.registerCommand("ipcrequestlimitinfo.badLimit", async () => touwa.ipcRequestLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("ipcrequestlimitinfo.badCategory", async () => touwa.ipcRequestLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("ipcrequestlimitinfo.badId", async () => touwa.ipcRequestLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.111.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 270,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "mutation.paths");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    const mutation = await invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.mutation");
    assert.equal(mutation.total, 3);
    assert.equal(mutation.rules.length, 2);
    assert.equal(mutation.truncated, true);
    const one = await invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.one");
    assert.equal(one.category, "mutation");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["mutationPaths", 200],
      ["mutationRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.format");
    assert.deepEqual(format.categories.map((item) => item.id), [
      "mutation", "history", "debug",
      "document", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      mutation: 3, history: 3, debug: 3,
      document: 3, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 22);
    assert.equal(counts.totalExamples, 3);
    const self = await invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.self");
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseProcessExecutionLimitInfo, true);
    assert.equal(self.canUseEventSubscriptionLimitInfo, true);
    assert.equal(self.canUseIpcRequestLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.mutationPaths, 200);
    assert.equal(self.mutationOperations, 3);
    assert.equal(self.logLimit, 100);
    assert.equal(self.commitMessageChars, 4000);
    assert.equal(self.breakpoints, 500);
    assert.equal(self.maxLine, 1000000);
    assert.equal(self.maxColumn, 100000);
    assert.equal(self.documentChars, 2000000);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "ipcrequestlimitinfo-ext", "ipcrequestlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "ipcrequestlimitinfo-ext");
  }
});

test("ipc request limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "noipcrequestlimitinfo-ext", version: "1.0.0", apiVersion: "^1.103.0", main: "main.js",
    contributes: { commands: [
      { command: "noipcrequestlimitinfo.all", title: "All" },
      { command: "noipcrequestlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.processExecutionLimitInfo",
      "workbench.eventSubscriptionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("noipcrequestlimitinfo.all", async () => touwa.ipcRequestLimitInfo.getAll());
      touwa.commands.registerCommand("noipcrequestlimitinfo.self", async () => touwa.ipcRequestLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.111.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 271,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "noipcrequestlimitinfo-ext", "noipcrequestlimitinfo.all"), /workbench\.ipcRequestLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "noipcrequestlimitinfo-ext", "noipcrequestlimitinfo.self"), /workbench\.ipcRequestLimitInfo/);
  } finally {
    stopExtension("user", "noipcrequestlimitinfo-ext");
  }
});

test("typecheck execution limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "typecheckexecutionlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.104.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "typecheckexecutionlimitinfo.all", title: "All" },
        { command: "typecheckexecutionlimitinfo.availability", title: "Mutation" },
        { command: "typecheckexecutionlimitinfo.one", title: "One" },
        { command: "typecheckexecutionlimitinfo.unknown", title: "Unknown" },
        { command: "typecheckexecutionlimitinfo.format", title: "Format" },
        { command: "typecheckexecutionlimitinfo.counts", title: "Counts" },
        { command: "typecheckexecutionlimitinfo.self", title: "Self" },
        { command: "typecheckexecutionlimitinfo.badLimit", title: "Bad Limit" },
        { command: "typecheckexecutionlimitinfo.badCategory", title: "Bad Category" },
        { command: "typecheckexecutionlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.eventSubscriptionLimitInfo",
      "workbench.ipcRequestLimitInfo",
      "workbench.typecheckExecutionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.all", async () => touwa.typecheckExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.availability", async () => touwa.typecheckExecutionLimitInfo.getAll({ category: "availability", maxResults: 2 }));
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.one", async () => touwa.typecheckExecutionLimitInfo.get("availability.tsconfig"));
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.unknown", async () => touwa.typecheckExecutionLimitInfo.get("availability.unknown"));
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.format", async () => touwa.typecheckExecutionLimitInfo.getFormat());
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.counts", async () => touwa.typecheckExecutionLimitInfo.getCounts());
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.self", async () => touwa.typecheckExecutionLimitInfo.getSelf());
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.badLimit", async () => touwa.typecheckExecutionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.badCategory", async () => touwa.typecheckExecutionLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("typecheckexecutionlimitinfo.badId", async () => touwa.typecheckExecutionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.112.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 272,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "availability.tsconfig");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    const availability = await invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.availability");
    assert.equal(availability.total, 3);
    assert.equal(availability.rules.length, 2);
    assert.equal(availability.truncated, true);
    const one = await invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.one");
    assert.equal(one.category, "availability");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["requiredFiles", 2],
      ["availabilityRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.format");
    assert.deepEqual(format.categories.map((item) => item.id), [
      "availability", "execution", "output",
      "parsing", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      availability: 3, execution: 3, output: 3,
      parsing: 3, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 21);
    assert.equal(counts.totalExamples, 2);
    const self = await invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.self");
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseEventSubscriptionLimitInfo, true);
    assert.equal(self.canUseIpcRequestLimitInfo, true);
    assert.equal(self.canUseTypecheckExecutionLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.requiredFiles, 2);
    assert.equal(self.commandArguments, 4);
    assert.equal(self.timeoutMs, 60000);
    assert.equal(self.maxOutputBytes, 4000000);
    assert.equal(self.outputStreams, 2);
    assert.equal(self.diagnosticsReturned, 500);
    assert.equal(self.parsePatterns, 2);
    assert.equal(self.severities, 2);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "typecheckexecutionlimitinfo-ext", "typecheckexecutionlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "typecheckexecutionlimitinfo-ext");
  }
});

test("typecheck execution limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "notypecheckexecutionlimitinfo-ext", version: "1.0.0", apiVersion: "^1.104.0", main: "main.js",
    contributes: { commands: [
      { command: "notypecheckexecutionlimitinfo.all", title: "All" },
      { command: "notypecheckexecutionlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.eventSubscriptionLimitInfo",
      "workbench.ipcRequestLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("notypecheckexecutionlimitinfo.all", async () => touwa.typecheckExecutionLimitInfo.getAll());
      touwa.commands.registerCommand("notypecheckexecutionlimitinfo.self", async () => touwa.typecheckExecutionLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.112.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 273,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "notypecheckexecutionlimitinfo-ext", "notypecheckexecutionlimitinfo.all"), /workbench\.typecheckExecutionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "notypecheckexecutionlimitinfo-ext", "notypecheckexecutionlimitinfo.self"), /workbench\.typecheckExecutionLimitInfo/);
  } finally {
    stopExtension("user", "notypecheckexecutionlimitinfo-ext");
  }
});

test("git operation limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "gitoperationlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.105.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "gitoperationlimitinfo.all", title: "All" },
        { command: "gitoperationlimitinfo.reading", title: "Reading" },
        { command: "gitoperationlimitinfo.one", title: "One" },
        { command: "gitoperationlimitinfo.unknown", title: "Unknown" },
        { command: "gitoperationlimitinfo.format", title: "Format" },
        { command: "gitoperationlimitinfo.counts", title: "Counts" },
        { command: "gitoperationlimitinfo.self", title: "Self" },
        { command: "gitoperationlimitinfo.badLimit", title: "Bad Limit" },
        { command: "gitoperationlimitinfo.badCategory", title: "Bad Category" },
        { command: "gitoperationlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.gitLimitInfo",
      "workbench.typecheckExecutionLimitInfo",
      "workbench.gitOperationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("gitoperationlimitinfo.all", async () => touwa.gitOperationLimitInfo.getAll());
      touwa.commands.registerCommand("gitoperationlimitinfo.reading", async () => touwa.gitOperationLimitInfo.getAll({ category: "reading", maxResults: 2 }));
      touwa.commands.registerCommand("gitoperationlimitinfo.one", async () => touwa.gitOperationLimitInfo.get("reading.statusEntries"));
      touwa.commands.registerCommand("gitoperationlimitinfo.unknown", async () => touwa.gitOperationLimitInfo.get("reading.unknown"));
      touwa.commands.registerCommand("gitoperationlimitinfo.format", async () => touwa.gitOperationLimitInfo.getFormat());
      touwa.commands.registerCommand("gitoperationlimitinfo.counts", async () => touwa.gitOperationLimitInfo.getCounts());
      touwa.commands.registerCommand("gitoperationlimitinfo.self", async () => touwa.gitOperationLimitInfo.getSelf());
      touwa.commands.registerCommand("gitoperationlimitinfo.badLimit", async () => touwa.gitOperationLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("gitoperationlimitinfo.badCategory", async () => touwa.gitOperationLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("gitoperationlimitinfo.badId", async () => touwa.gitOperationLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.113.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 274,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "reading.statusEntries");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    const reading = await invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.reading");
    assert.equal(reading.total, 3);
    assert.equal(reading.rules.length, 2);
    assert.equal(reading.truncated, true);
    const one = await invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.one");
    assert.equal(one.category, "reading");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["statusEntries", 2000],
      ["readingRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.format");
    assert.deepEqual(format.categories.map((item) => item.id), [
      "reading", "mutation", "commit",
      "sync", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      reading: 3, mutation: 3, commit: 3,
      sync: 3, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 24);
    assert.equal(counts.totalExamples, 11);
    const self = await invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.self");
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseGitLimitInfo, true);
    assert.equal(self.canUseTypecheckExecutionLimitInfo, true);
    assert.equal(self.canUseGitOperationLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.baseArguments, 3);
    assert.equal(self.statusEntries, 2000);
    assert.equal(self.statusEntryKinds, 5);
    assert.equal(self.logDefault, 30);
    assert.equal(self.logMax, 100);
    assert.equal(self.logFields, 5);
    assert.equal(self.mutationPaths, 200);
    assert.equal(self.mutationOperations, 3);
    assert.equal(self.commitMessageChars, 4000);
    assert.equal(self.syncTimeoutMs, 60000);
    assert.equal(self.syncOperations, 3);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "gitoperationlimitinfo-ext", "gitoperationlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "gitoperationlimitinfo-ext");
  }
});

test("git operation limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nogitoperationlimitinfo-ext", version: "1.0.0", apiVersion: "^1.105.0", main: "main.js",
    contributes: { commands: [
      { command: "nogitoperationlimitinfo.all", title: "All" },
      { command: "nogitoperationlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.gitLimitInfo",
      "workbench.typecheckExecutionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nogitoperationlimitinfo.all", async () => touwa.gitOperationLimitInfo.getAll());
      touwa.commands.registerCommand("nogitoperationlimitinfo.self", async () => touwa.gitOperationLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.113.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 275,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nogitoperationlimitinfo-ext", "nogitoperationlimitinfo.all"), /workbench\.gitOperationLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nogitoperationlimitinfo-ext", "nogitoperationlimitinfo.self"), /workbench\.gitOperationLimitInfo/);
  } finally {
    stopExtension("user", "nogitoperationlimitinfo-ext");
  }
});

test("debug adapter detection limit info exposes rules format counts and self", async () => {
  const base = tempDir();
  const manifest = {
    name: "debugadapterdetectionlimitinfo-ext",
    version: "1.0.0",
    apiVersion: "^1.106.0",
    main: "main.js",
    contributes: {
      commands: [
        { command: "debugadapterdetectionlimitinfo.all", title: "All" },
        { command: "debugadapterdetectionlimitinfo.catalog", title: "Reading" },
        { command: "debugadapterdetectionlimitinfo.one", title: "One" },
        { command: "debugadapterdetectionlimitinfo.unknown", title: "Unknown" },
        { command: "debugadapterdetectionlimitinfo.format", title: "Format" },
        { command: "debugadapterdetectionlimitinfo.counts", title: "Counts" },
        { command: "debugadapterdetectionlimitinfo.self", title: "Self" },
        { command: "debugadapterdetectionlimitinfo.badLimit", title: "Bad Limit" },
        { command: "debugadapterdetectionlimitinfo.badCategory", title: "Bad Category" },
        { command: "debugadapterdetectionlimitinfo.badId", title: "Bad Id" },
      ],
    },
    capabilities: [
      "commands",
      "workbench.debugExecutionLimitInfo",
      "workbench.runConfigurationLimitInfo",
      "workbench.debugAdapterDetectionLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = async () => {
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.all", async () => touwa.debugAdapterDetectionLimitInfo.getAll());
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.catalog", async () => touwa.debugAdapterDetectionLimitInfo.getAll({ category: "catalog", maxResults: 2 }));
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.one", async () => touwa.debugAdapterDetectionLimitInfo.get("catalog.entries"));
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.unknown", async () => touwa.debugAdapterDetectionLimitInfo.get("catalog.unknown"));
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.format", async () => touwa.debugAdapterDetectionLimitInfo.getFormat());
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.counts", async () => touwa.debugAdapterDetectionLimitInfo.getCounts());
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.self", async () => touwa.debugAdapterDetectionLimitInfo.getSelf());
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.badLimit", async () => touwa.debugAdapterDetectionLimitInfo.getAll({ maxResults: 101 }));
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.badCategory", async () => touwa.debugAdapterDetectionLimitInfo.getAll({ category: "view" }));
      touwa.commands.registerCommand("debugadapterdetectionlimitinfo.badId", async () => touwa.debugAdapterDetectionLimitInfo.get(""));
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.114.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 276,
    onNotification: () => {},
  });
  try {
    const all = await invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.all");
    assert.equal(all.total, 16);
    assert.equal(all.truncated, false);
    assert.equal(all.rules.length, 16);
    assert.equal(all.rules[0].id, "catalog.entries");
    assert.equal(all.rules.at(-1).id, "access.capabilityGate");
    const catalog = await invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.catalog");
    assert.equal(catalog.total, 3);
    assert.equal(catalog.rules.length, 2);
    assert.equal(catalog.truncated, true);
    const one = await invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.one");
    assert.equal(one.category, "catalog");
    assert.deepEqual(one.limits.map((limit) => [limit.name, limit.value]), [
      ["catalogEntries", 4],
      ["catalogRuleCount", 3],
    ]);
    assert.equal(
      await invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.unknown"),
      null,
    );
    const format = await invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.format");
    assert.deepEqual(format.categories.map((item) => item.id), [
      "catalog", "detection", "matching",
      "launch", "request", "access",
    ]);
    assert.equal(format.maxRulesReturned, 100);
    assert.equal(format.maxRuleIdChars, 64);
    const counts = await invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.counts");
    assert.equal(counts.total, 16);
    assert.deepEqual(counts.byCategory, {
      catalog: 3, detection: 3, matching: 3,
      launch: 3, request: 3, access: 1,
    });
    assert.equal(counts.totalLimits, 27);
    assert.equal(counts.totalExamples, 14);
    const self = await invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.self");
    assert.equal(self.scope, "user");
    assert.equal(self.ready, true);
    assert.equal(self.hasWorkspace, true);
    assert.equal(self.canUseDebugExecutionLimitInfo, true);
    assert.equal(self.canUseRunConfigurationLimitInfo, true);
    assert.equal(self.canUseDebugAdapterDetectionLimitInfo, true);
    assert.equal(self.ruleCount, 16);
    assert.equal(self.categoryCount, 6);
    assert.equal(self.capabilityCatalogCount, 126);
    assert.equal(self.catalogEntries, 4);
    assert.equal(self.autoAdapters, 2);
    assert.equal(self.manualAdapters, 2);
    assert.equal(self.adapterModes, 2);
    assert.equal(self.extensionsPerAdapter, 7);
    assert.equal(self.totalExtensions, 10);
    assert.equal(self.candidatesPerAdapter, 2);
    assert.equal(self.candidateArgs, 2);
    assert.equal(self.launchKeys, 2);
    assert.equal(self.detectionCacheMs, 5000);
    assert.equal(self.defaultPathExtEntries, 4);
    assert.equal(self.operationCountInWindow, 7);
    assert.equal(self.operationRemainingInWindow, 93);
    assert.equal(self.registeredCommandCount, 10);
    assert.equal(self.capabilityCount, 4);
    assert.equal(JSON.stringify(all).includes(base), false);
    assert.equal(JSON.stringify(self).includes(base), false);
    await assert.rejects(invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.badLimit"), /上限は1〜100件/);
    await assert.rejects(invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.badCategory"), /分類が不正/);
    await assert.rejects(invokeExtensionCommand("user", "debugadapterdetectionlimitinfo-ext", "debugadapterdetectionlimitinfo.badId"), /IDが不正/);
  } finally {
    stopExtension("user", "debugadapterdetectionlimitinfo-ext");
  }
});

test("debug adapter detection limit info is capability gated separately from other permissions", async () => {
  const base = tempDir();
  const manifest = {
    name: "nodebugadapterdetectionlimitinfo-ext", version: "1.0.0", apiVersion: "^1.106.0", main: "main.js",
    contributes: { commands: [
      { command: "nodebugadapterdetectionlimitinfo.all", title: "All" },
      { command: "nodebugadapterdetectionlimitinfo.self", title: "Self" },
    ] },
    capabilities: [
      "commands",
      "workbench.debugExecutionLimitInfo",
      "workbench.runConfigurationLimitInfo",
    ],
  };
  const dir = writeExtension(base, manifest, `const touwa = require("touwa");
    exports.activate = () => {
      touwa.commands.registerCommand("nodebugadapterdetectionlimitinfo.all", async () => touwa.debugAdapterDetectionLimitInfo.getAll());
      touwa.commands.registerCommand("nodebugadapterdetectionlimitinfo.self", async () => touwa.debugAdapterDetectionLimitInfo.getSelf());
    };`);
  await startExtension({
    info: parseExtensionManifest(JSON.stringify(manifest), "user", manifest.name, "1.114.0"),
    extensionDir: dir, workspaceRoot: base, ownerId: 277,
    onNotification: () => {},
  });
  try {
    await assert.rejects(invokeExtensionCommand("user", "nodebugadapterdetectionlimitinfo-ext", "nodebugadapterdetectionlimitinfo.all"), /workbench\.debugAdapterDetectionLimitInfo/);
    await assert.rejects(invokeExtensionCommand("user", "nodebugadapterdetectionlimitinfo-ext", "nodebugadapterdetectionlimitinfo.self"), /workbench\.debugAdapterDetectionLimitInfo/);
  } finally {
    stopExtension("user", "nodebugadapterdetectionlimitinfo-ext");
  }
});
