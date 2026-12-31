// 🧩 Phase 4 テストの分割ファイル 4/8（27 件）。
// 💡 test-phase4.mjs が登録順に読み込む。単体でも node --test で実行できる。

import {
  assert,
  createExtensionStorage,
  fakeCipher,
  fs,
  invokeExtensionCommand,
  invokeLanguageProviders,
  listExtensionDebugConfigurations,
  listExtensionTasks,
  parseExtensionManifest,
  path,
  resolveInputBox,
  resolveQuickPick,
  startExtension,
  stopExtension,
  tempDir,
  test,
  writeExtension,
} from "./helpers.mjs";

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
