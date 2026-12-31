// 🧩 Phase 4 テストの分割ファイル 5/8（30 件）。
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
