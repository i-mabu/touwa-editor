// 🧩 Phase 4 テストの分割ファイル 6/8（29 件）。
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
