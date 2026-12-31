// 🧩 Phase 4 テストの分割ファイル 3/8（28 件）。
// 💡 test-phase4.mjs が登録順に読み込む。単体でも node --test で実行できる。

import {
  assert,
  createExtensionStorage,
  fakeCipher,
  fs,
  invokeExtensionCommand,
  parseExtensionManifest,
  path,
  startExtension,
  stopExtension,
  tempDir,
  test,
  writeExtension,
} from "./helpers.mjs";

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
