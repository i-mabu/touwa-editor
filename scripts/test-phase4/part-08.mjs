// 🧩 Phase 4 テストの分割ファイル 8/8（24 件）。
// 💡 test-phase4.mjs が登録順に読み込む。単体でも node --test で実行できる。

import {
  assert,
  invokeExtensionCommand,
  parseExtensionManifest,
  startExtension,
  stopExtension,
  tempDir,
  test,
  writeExtension,
} from "./helpers.mjs";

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
