// 🧩 Phase 4 テストの分割ファイル 7/8（24 件）。
// 💡 test-phase4.mjs が登録順に読み込む。単体でも node --test で実行できる。

import {
  SETTING_DEFS,
  assert,
  createExtensionStorage,
  fakeCipher,
  invokeExtensionCommand,
  parseExtensionManifest,
  path,
  startExtension,
  stopExtension,
  tempDir,
  test,
  writeExtension,
} from "./helpers.mjs";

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
