// 🧩 Phase 4 テストの分割ファイル 2/8（28 件）。
// 💡 test-phase4.mjs が登録順に読み込む。単体でも node --test で実行できる。

import {
  assert,
  execSync,
  fs,
  invokeExtensionCommand,
  invokeKeybinding,
  listExtensionDebugConfigurations,
  listExtensionTasks,
  parseExtensionManifest,
  path,
  resolveEditorRequest,
  startExtension,
  stateOf,
  stopExtension,
  tempDir,
  test,
  writeExtension,
} from "./helpers.mjs";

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
    await import("../../src/main/tasks/tasks-service.ts");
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
