// 🚀 Phase 3 tests: process runner, sessions, PTY manager,
// terminal service, git service, diagnostics and tasks — against
// temp folders and real child processes.

import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  parseTscOutput,
  runDiagnostics,
} from "../src/main/diagnostics/diagnostics-service.ts";
import {
  commitChanges,
  discardChanges,
  getGitLog,
  getGitStatus,
  parseGitLog,
  parseGitStatusPorcelainV2,
  stageFiles,
  unstageFiles,
} from "../src/main/git/git-service.ts";
import {
  clampTimeout,
  runProcess,
} from "../src/main/process/process-runner.ts";
import {
  PtyManager,
  resolveWindowsExecutable,
} from "../src/main/process/pty-manager.ts";
import { SessionManager } from "../src/main/process/session-manager.ts";
import {
  isTaskRunning,
  loadTasks,
  parseTasksFile,
  runTask,
  stopTask,
} from "../src/main/tasks/tasks-service.ts";
import {
  TerminalService,
  shellCandidates,
} from "../src/main/terminal/terminal-service.ts";

const repoRoot = path.dirname(
  fileURLToPath(new URL("../package.json", import.meta.url)),
);

function tempDir(prefix = "touwa-phase3-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function waitFor(check, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await check();
    if (last) return last;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return last;
}

// 📌 Process runner

test("runProcess captures stdout and the exit code", async () => {
  const result = await runProcess({
    command: "node",
    args: ["-e", "console.log('hi there')"],
    cwd: tempDir(),
  });
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /hi there/);
  assert.equal(result.timedOut, false);
});

test("runProcess validates command, args, env and timeout", async () => {
  const cwd = tempDir();
  await assert.rejects(
    runProcess({ command: "node; rm -rf /", args: [], cwd }),
    /A bare executable name is required\./,
  );
  await assert.rejects(
    runProcess({ command: "node", args: new Array(257).fill("x"), cwd }),
    /Invalid process arguments/,
  );
  await assert.rejects(
    runProcess({ command: "node", args: [], cwd, env: { "A=B": "1" } }),
    /Invalid process environment/,
  );
  assert.equal(clampTimeout(undefined), 30_000);
  assert.equal(clampTimeout(999_999), 120_000);
  assert.throws(() => clampTimeout(0), /Invalid timeout/);
});

test("runProcess times out and truncates oversized output", async () => {
  const cwd = tempDir();
  const slow = await runProcess({
    command: "node",
    args: ["-e", "setTimeout(() => {}, 10000)"],
    cwd,
    timeoutMs: 200,
  });
  assert.equal(slow.timedOut, true);
  const loud = await runProcess({
    command: "node",
    args: ["-e", "process.stdout.write('x'.repeat(100000))"],
    cwd,
    maxOutputBytes: 1000,
  });
  assert.equal(loud.stdoutTruncated, true);
  assert.ok(loud.stdout.length < 5000);
});

test("runProcess stops early when the abort signal fires", async () => {
  const controller = new AbortController();
  const pending = runProcess({
    command: "node",
    args: ["-e", "console.log('started'); setTimeout(() => {}, 10000)"],
    cwd: tempDir(),
    signal: controller.signal,
  });
  setTimeout(() => controller.abort(), 300);
  const result = await pending;
  assert.equal(result.stopped, true);
  assert.equal(result.timedOut, false);
  assert.equal(result.exitCode, null);
  assert.ok(result.durationMs < 5000, String(result.durationMs));

  const already = new AbortController();
  already.abort();
  const skipped = await runProcess({
    command: "node",
    args: ["-e", "console.log('never')"],
    cwd: tempDir(),
    signal: already.signal,
  });
  assert.equal(skipped.stopped, true);
  assert.equal(skipped.stdout, "");
});

test("runProcess reports spawn failures", async () => {
  await assert.rejects(
    runProcess({
      command: "touwa-no-such-command",
      args: [],
      cwd: tempDir(),
    }),
    /Failed to start/,
  );
});

// 📌 Session manager and PTY manager

test("SessionManager echoes stdin and reports exit", async () => {
  const sessions = new SessionManager();
  let text = "";
  let binaryChunks = 0;
  let exitEvent = null;
  const id = await sessions.start(
    {
      command: "node",
      args: [
        "-e",
        "process.stdin.on('data', (d) => process.stdout.write('ECHO:' + d))",
      ],
      cwd: tempDir(),
    },
    {
      onData: (event) => {
        text += event.text;
      },
      onBinaryData: () => {
        binaryChunks += 1;
      },
      onExit: (event) => {
        exitEvent = event;
      },
    },
  );
  assert.match(id, /^session-\d+$/);
  assert.equal(sessions.has(id), true);
  sessions.write(id, "hello\n");
  const echoed = await waitFor(() => text.includes("ECHO:hello"));
  assert.ok(echoed, `expected echo, got ${JSON.stringify(text)}`);
  assert.ok(binaryChunks > 0);
  sessions.kill(id);
  await waitFor(() => exitEvent !== null);
  assert.ok(exitEvent !== null);
  assert.equal(sessions.has(id), false);
});

test("resolveWindowsExecutable searches PATH x PATHEXT and passes misses through", () => {
  const env = { PATH: "C:\\a;C:\\b", PATHEXT: ".EXE;.CMD" };
  const exists = (candidate) => candidate === "C:\\b\\git.CMD";
  assert.equal(resolveWindowsExecutable("git", env, exists), "C:\\b\\git.CMD");
  assert.equal(resolveWindowsExecutable("node.exe", env, exists), "node.exe");
  assert.equal(
    resolveWindowsExecutable("C:\\tools\\x", env, exists),
    "C:\\tools\\x",
  );
  assert.equal(resolveWindowsExecutable("missing", env, exists), "missing");
});

test("PtyManager drives an injected PTY implementation", async () => {
  const written = [];
  let exitCallback = null;
  const proc = {
    onData: () => undefined,
    onExit: (callback) => {
      exitCallback = callback;
    },
    write: (data) => written.push(data),
    resize: () => undefined,
    kill: () => exitCallback?.({ exitCode: 0 }),
  };
  const manager = new PtyManager(async () => ({
    spawn: () => proc,
  }));
  let exited = false;
  const id = await manager.start(
    { command: "sh", args: [], cwd: tempDir() },
    {
      onData: () => undefined,
      onExit: () => {
        exited = true;
      },
    },
  );
  assert.equal(id, "pty-1");
  manager.write(id, "ls\n");
  assert.deepEqual(written, ["ls\n"]);
  assert.equal(manager.resize(id, 0, 24), false);
  assert.equal(manager.resize(id, 100, 40), true);
  manager.kill(id);
  assert.equal(exited, true);
});

// 📌 Terminal service

test("shellCandidates prefers powershell on Windows and $SHELL elsewhere", () => {
  assert.deepEqual(
    shellCandidates("win32", {}).map((candidate) => candidate.command),
    ["powershell", "cmd"],
  );
  assert.deepEqual(
    shellCandidates("linux", { SHELL: "/bin/bash" }).map(
      (candidate) => candidate.command,
    ),
    ["bash", "sh"],
  );
  assert.deepEqual(
    shellCandidates("linux", {}).map((candidate) => candidate.command),
    ["sh"],
  );
});

test("TerminalService runs a shell in the workspace", async () => {
  const service = new TerminalService(new SessionManager(), new PtyManager());
  let text = "";
  const started = await service.start(tempDir(), {
    onData: (event) => {
      text += event.text;
    },
    onExit: () => undefined,
  });
  assert.ok(started.mode === "pty" || started.mode === "pipe");
  service.write(started.id, "echo touwa-term-marker\n");
  const seen = await waitFor(() => text.includes("touwa-term-marker"), 10000);
  assert.ok(seen, `terminal output was ${JSON.stringify(text)}`);
  service.killAll();
});

// 📌 Git service

test("parseGitStatusPorcelainV2 parses headers and every entry kind", () => {
  const output = [
    "# branch.oid 1234567890abcdef",
    "# branch.head main",
    "# branch.upstream origin/main",
    "# branch.ab +1 -2",
    "1 M. N... 100644 100644 100644 abc1234 abc1234 staged.txt",
    "1 .M N... 100644 100644 100644 abc1234 abc1234 modified.txt",
    "2 R. N... 100644 100644 100644 abc1234 abc1234 R100 new name.txt\told name.txt",
    "u UU N... 100644 100644 100644 100644 aaa bbb ccc conflict.txt",
    "? untracked.txt",
    "! ignored.log",
    "",
  ].join("\n");
  const status = parseGitStatusPorcelainV2(output);
  assert.equal(status.branch, "main");
  assert.equal(status.upstream, "origin/main");
  assert.equal(status.ahead, 1);
  assert.equal(status.behind, 2);
  const byPath = new Map(
    status.entries.map((entry) => [entry.relativePath, entry]),
  );
  assert.equal(byPath.get("staged.txt").indexStatus, "M");
  assert.equal(byPath.get("modified.txt").worktreeStatus, "M");
  const renamed = byPath.get("new name.txt");
  assert.equal(renamed.kind, "renamed");
  assert.equal(renamed.originalPath, "old name.txt");
  assert.equal(byPath.get("conflict.txt").kind, "unmerged");
  assert.equal(byPath.get("untracked.txt").kind, "untracked");
  assert.equal(byPath.get("ignored.log").kind, "ignored");
});

test("parseGitLog parses the unit-separated format", () => {
  const line = [
    "fullhash",
    "shorthash",
    "subject line",
    "Author",
    "1700000000",
  ].join("\x1f");
  const commits = parseGitLog(`${line}\n`);
  assert.deepEqual(commits, [
    {
      hash: "fullhash",
      shortHash: "shorthash",
      subject: "subject line",
      authorName: "Author",
      authorTime: 1700000000,
    },
  ]);
  assert.deepEqual(parseGitLog(""), []);
});

test("git service works against a real repository", async () => {
  const root = tempDir();
  execSync("git init -q -b main", { cwd: root });
  // 🏗️ Pin autocrlf off in the temp repo: Windows CI runners enable it
  // globally, which would make `git restore` write CRLF and break the
  // file-content assertion below. (The git service itself deliberately
  // uses the ambient git config, so the pin belongs to the test.)
  execSync("git config core.autocrlf false", { cwd: root });
  execSync("git config user.email test@example.com", { cwd: root });
  execSync("git config user.name Test", { cwd: root });
  fs.writeFileSync(path.join(root, "a.txt"), "one\n");

  let status = await getGitStatus(root);
  assert.equal(status.isRepository, true);
  assert.equal(
    status.entries.some(
      (entry) => entry.relativePath === "a.txt" && entry.kind === "untracked",
    ),
    true,
  );

  status = await stageFiles(root, ["a.txt"]);
  assert.equal(
    status.entries.find((entry) => entry.relativePath === "a.txt").indexStatus,
    "A",
  );

  status = await unstageFiles(root, ["a.txt"]);
  assert.equal(
    status.entries.find((entry) => entry.relativePath === "a.txt").kind,
    "untracked",
  );

  await stageFiles(root, ["a.txt"]);
  await commitChanges(root, "initial commit");
  const log = await getGitLog(root, 10);
  assert.equal(log.length, 1);
  assert.equal(log[0].subject, "initial commit");

  fs.writeFileSync(path.join(root, "a.txt"), "two\n");
  status = await getGitStatus(root);
  assert.equal(
    status.entries.find((entry) => entry.relativePath === "a.txt")
      .worktreeStatus,
    "M",
  );
  status = await discardChanges(root, ["a.txt"]);
  assert.equal(status.entries.length, 0);
  assert.equal(fs.readFileSync(path.join(root, "a.txt"), "utf8"), "one\n");

  await assert.rejects(commitChanges(root, "  "), /message is required/);
  await assert.rejects(stageFiles(root, []), /No paths/);
});

test("git service reports non-repositories without throwing", async () => {
  const root = tempDir();
  const status = await getGitStatus(root);
  assert.equal(status.isRepository, false);
  assert.deepEqual(status.entries, []);
  assert.deepEqual(await getGitLog(root, 10), []);
});

// 📌 Diagnostics

test("parseTscOutput parses positioned and global diagnostics", () => {
  const diagnostics = parseTscOutput(
    [
      "src/a.ts(3,5): error TS2322: Type 'string' is not assignable to type 'number'.",
      "src/b.ts(1,1): warning TS6133: 'x' is declared but its value is never read.",
      "error TS18003: No inputs were found in config file.",
      "random noise line",
    ].join("\n"),
  );
  assert.equal(diagnostics.length, 3);
  assert.deepEqual(diagnostics[0], {
    relativePath: "src/a.ts",
    line: 3,
    column: 5,
    severity: "error",
    code: "TS2322",
    message: "Type 'string' is not assignable to type 'number'.",
    source: "tsc",
  });
  assert.equal(diagnostics[1].severity, "warning");
  assert.equal(diagnostics[2].relativePath, "");
  assert.equal(diagnostics[2].line, 0);
});

test("parseTscOutput parses CRLF-terminated output", () => {
  // 📌 On Windows tsc terminates its output lines with CRLF; the parser
  // must not let the trailing "\r" defeat its anchored patterns.
  const diagnostics = parseTscOutput(
    [
      "src/a.ts(3,5): error TS2322: Type 'string' is not assignable to type 'number'.",
      "error TS18003: No inputs were found in config file.",
      "",
    ].join("\r\n"),
  );
  assert.equal(diagnostics.length, 2);
  assert.equal(diagnostics[0].relativePath, "src/a.ts");
  assert.equal(diagnostics[0].code, "TS2322");
  assert.equal(
    diagnostics[0].message,
    "Type 'string' is not assignable to type 'number'.",
  );
  assert.equal(diagnostics[1].relativePath, "");
  assert.equal(diagnostics[1].code, "TS18003");
});

test("runDiagnostics is unavailable without tsconfig or local TypeScript", async () => {
  const root = tempDir();
  const result = await runDiagnostics(root);
  assert.equal(result.available, false);
  assert.ok(result.reason !== null);
});

test("runDiagnostics type-checks with the workspace TypeScript", async () => {
  const root = tempDir();
  fs.mkdirSync(path.join(root, "node_modules"), { recursive: true });
  fs.symlinkSync(
    path.join(repoRoot, "node_modules", "typescript"),
    path.join(root, "node_modules", "typescript"),
    "dir",
  );
  fs.writeFileSync(
    path.join(root, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { strict: true }, include: ["*.ts"] }),
  );
  fs.writeFileSync(path.join(root, "bad.ts"), 'const n: number = "x";\n');
  const result = await runDiagnostics(root);
  assert.equal(result.available, true);
  assert.ok(
    result.diagnostics.some(
      (diagnostic) =>
        diagnostic.relativePath === "bad.ts" && diagnostic.code === "TS2322",
    ),
    JSON.stringify(result.diagnostics),
  );
});

// 📌 Tasks

test("parseTasksFile validates the whole file", () => {
  assert.throws(() => parseTasksFile("{oops"), /JSON/);
  assert.throws(() => parseTasksFile("{}"), /tasks/);
  assert.throws(
    () =>
      parseTasksFile(
        JSON.stringify({
          tasks: [
            { label: "a", command: "node", args: [] },
            { label: "a", command: "node", args: [] },
          ],
        }),
      ),
    /重複/,
  );
  assert.throws(
    () =>
      parseTasksFile(
        JSON.stringify({
          tasks: [{ label: "a", command: "node -e", args: [] }],
        }),
      ),
    /command/,
  );
  assert.throws(
    () =>
      parseTasksFile(
        JSON.stringify({ tasks: [{ label: "a", command: "node" }] }),
      ),
    /args/,
  );
});

test("loadTasks and runTask roundtrip through .touwa/tasks.json", async () => {
  const root = tempDir();
  assert.deepEqual(await loadTasks(root), { tasks: [], error: null });
  fs.mkdirSync(path.join(root, ".touwa"), { recursive: true });
  fs.writeFileSync(
    path.join(root, ".touwa", "tasks.json"),
    JSON.stringify({
      tasks: [
        {
          label: "hello",
          command: "node",
          args: ["-e", "console.log('task-output')"],
        },
      ],
    }),
  );
  const list = await loadTasks(root);
  assert.equal(list.tasks.length, 1);
  const result = await runTask(root, "hello");
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /task-output/);
  await assert.rejects(runTask(root, "missing"), /Task not found/);
});

test("stopTask stops a running task and rejects duplicates", async () => {
  const root = tempDir();
  fs.mkdirSync(path.join(root, ".touwa"), { recursive: true });
  fs.writeFileSync(
    path.join(root, ".touwa", "tasks.json"),
    JSON.stringify({
      tasks: [
        {
          label: "long",
          command: "node",
          args: ["-e", "setTimeout(() => {}, 10000)"],
        },
      ],
    }),
  );
  assert.deepEqual(stopTask("long"), { label: "long", stopped: false });
  const pending = runTask(root, "long");
  const registered = await waitFor(() => isTaskRunning("long"));
  assert.equal(registered, true);
  await assert.rejects(runTask(root, "long"), /既に実行中/);
  assert.deepEqual(stopTask("long"), { label: "long", stopped: true });
  const result = await pending;
  assert.equal(result.stopped, true);
  assert.equal(result.timedOut, false);
  assert.equal(result.exitCode, null);
  assert.ok(result.durationMs < 5000, String(result.durationMs));
  assert.equal(isTaskRunning("long"), false);
  assert.deepEqual(stopTask("long"), { label: "long", stopped: false });
});

// 📌 Language server: mappers and the real server

import {
  adapterForPath,
  loadDebugConfig,
  parseDebugConfig,
} from "../src/main/debug/debug-config.ts";
import { DapDebugService } from "../src/main/debug/dap-debug-service.ts";
import {
  commandOnPath,
  detectKnownAdapters,
  detectedAdapterForPath,
  knownAdapterForPath,
  noDebuggerMessage,
} from "../src/main/debug/known-adapters.ts";
import {
  DebugService,
  debugLaunchArgs,
  isDebuggablePath as debugIsDebuggablePath,
  mapCallFrame,
  mapRemoteProperties,
  scriptUrlMatchesBreakpoint,
  urlToRelativePath,
} from "../src/main/debug/debug-service.ts";
import {
  LspService,
  languageIdForPath,
  mapCompletionResult,
  mapHoverResult,
  mapLspDiagnostic,
  mapPublishDiagnostics,
  mapSignatureHelpResult,
  markupToText,
  unpackedAsarPath,
} from "../src/main/lsp/lsp-service.ts";
import { pathToFileURL } from "node:url";

test("languageIdForPath maps extensions to LSP language ids", () => {
  assert.equal(languageIdForPath("a.ts"), "typescript");
  assert.equal(languageIdForPath("a.tsx"), "typescriptreact");
  assert.equal(languageIdForPath("a.mts"), "typescript");
  assert.equal(languageIdForPath("a.js"), "javascript");
  assert.equal(languageIdForPath("a.jsx"), "javascriptreact");
  assert.equal(languageIdForPath("a.mjs"), "javascript");
  assert.equal(languageIdForPath("a.py"), null);
});

test("markupToText flattens strings, markup content and arrays", () => {
  assert.equal(markupToText("plain"), "plain");
  assert.equal(
    markupToText({ kind: "markdown", value: "**bold**" }),
    "**bold**",
  );
  assert.equal(
    markupToText({ language: "ts", value: "const x" }),
    "```ts\nconst x\n```",
  );
  assert.equal(
    markupToText(["a", { kind: "plaintext", value: "b" }]),
    "a\n\nb",
  );
  assert.equal(markupToText(42), "");
  assert.equal(markupToText(null), "");
});

test("mapLspDiagnostic converts to the shared 1-based shape", () => {
  const diagnostic = mapLspDiagnostic({
    range: { start: { line: 2, character: 4 }, end: { line: 2, character: 9 } },
    severity: 1,
    code: 2322,
    message: "Type mismatch.",
  });
  assert.deepEqual(diagnostic, {
    relativePath: "",
    line: 3,
    column: 5,
    severity: "error",
    code: "2322",
    message: "Type mismatch.",
    source: "lsp",
  });
  const warning = mapLspDiagnostic({
    range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } },
    severity: 2,
    message: "careful",
  });
  assert.equal(warning.severity, "warning");
});

test("mapPublishDiagnostics ignores files outside the workspace", () => {
  const root = tempDir();
  const inside = pathToFileURL(path.join(root, "a.ts")).href;
  const outside = pathToFileURL(path.join(tempDir(), "b.ts")).href;
  const mapped = mapPublishDiagnostics(root, {
    uri: inside,
    diagnostics: [
      {
        range: {
          start: { line: 0, character: 0 },
          end: { line: 0, character: 1 },
        },
        severity: 1,
        message: "boom",
      },
    ],
  });
  assert.equal(mapped.relativePath, "a.ts");
  assert.equal(mapped.diagnostics.length, 1);
  assert.equal(
    mapPublishDiagnostics(root, { uri: outside, diagnostics: [] }),
    null,
  );
});

test("mapCompletionResult prefers textEdit text and converts ranges", () => {
  const items = mapCompletionResult({
    isIncomplete: true,
    items: [
      {
        label: "charAt",
        kind: 3,
        detail: "method",
        textEdit: {
          newText: "charAt($0)",
          range: {
            start: { line: 1, character: 5 },
            end: { line: 1, character: 5 },
          },
        },
      },
      { label: "length", kind: 10 },
      { kind: 3 },
      "not-an-object",
    ],
  });
  assert.equal(items.length, 2);
  assert.equal(items[0].insertText, "charAt($0)");
  assert.deepEqual(items[0].range, {
    startLine: 2,
    startColumn: 6,
    endLine: 2,
    endColumn: 6,
  });
  assert.equal(items[1].insertText, "length");
  assert.equal(items[1].range, null);
  assert.deepEqual(mapCompletionResult(null), []);
});

test("mapHoverResult and mapSignatureHelpResult convert shapes", () => {
  assert.equal(mapHoverResult(null), null);
  assert.equal(mapHoverResult({ contents: "" }), null);
  const hover = mapHoverResult({
    contents: { kind: "markdown", value: "docs" },
    range: {
      start: { line: 0, character: 1 },
      end: { line: 0, character: 4 },
    },
  });
  assert.equal(hover.contents, "docs");
  assert.deepEqual(hover.range, {
    startLine: 1,
    startColumn: 2,
    endLine: 1,
    endColumn: 5,
  });
  const help = mapSignatureHelpResult({
    signatures: [
      {
        label: "add(a: number, b: number): number",
        parameters: [{ label: [4, 13] }, { label: "b: number" }],
      },
    ],
    activeSignature: 0,
    activeParameter: 1,
  });
  assert.equal(help.signatures[0].parameters[0].label, "a: number");
  assert.equal(help.signatures[0].parameters[1].label, "b: number");
  assert.equal(help.activeParameter, 1);
  assert.equal(mapSignatureHelpResult({ signatures: [] }), null);
});

test(
  "LspService talks to the real typescript-language-server",
  { timeout: 120000 },
  async () => {
    const root = tempDir();
    const service = new LspService();
    const diagnosticsEvents = [];
    service.onDiagnostics((relativePath, diagnostics) =>
      diagnosticsEvents.push({ relativePath, diagnostics }),
    );
    try {
      const main = [
        'const greeting: string = "hello";',
        "console.log(greeting);",
        "",
      ].join("\n");
      fs.writeFileSync(path.join(root, "main.ts"), main);
      await service.openDocument(root, "main.ts", main);
      const hover = await waitFor(async () => {
        const result = await service
          .hover(root, "main.ts", 2, 14)
          .catch(() => null);
        return result && result.contents.includes("string") ? result : null;
      }, 30000);
      assert.ok(hover, "hover should describe the string variable");

      const comp = ['const text = "abc";', "text.", ""].join("\n");
      fs.writeFileSync(path.join(root, "comp.ts"), comp);
      await service.openDocument(root, "comp.ts", comp);
      const completions = await waitFor(async () => {
        const items = await service
          .completion(root, "comp.ts", 2, 6)
          .catch(() => []);
        return items.some((item) => item.label === "charAt") ? items : null;
      }, 30000);
      assert.ok(completions, "completion should offer String methods");

      const sig = [
        "function add(a: number, b: number): number {",
        "  return a + b;",
        "}",
        "add(",
        "",
      ].join("\n");
      fs.writeFileSync(path.join(root, "sig.ts"), sig);
      await service.openDocument(root, "sig.ts", sig);
      const help = await waitFor(async () => {
        const result = await service
          .signatureHelp(root, "sig.ts", 4, 5)
          .catch(() => null);
        return result && result.signatures[0]?.label.includes("add")
          ? result
          : null;
      }, 30000);
      assert.ok(help, "signature help should describe add()");

      const bad = 'const n: number = "x";\n';
      fs.writeFileSync(path.join(root, "bad.ts"), bad);
      await service.openDocument(root, "bad.ts", bad);
      const published = await waitFor(
        () =>
          diagnosticsEvents.find(
            (event) =>
              event.relativePath === "bad.ts" &&
              event.diagnostics.some(
                (diagnostic) => diagnostic.code === "2322",
              ),
          ) ?? null,
        30000,
      );
      assert.ok(published, "diagnostics should publish TS2322 for bad.ts");
    } finally {
      await service.dispose();
    }
  },
);

// 🎨 Built-in debugger (CDP)

test("debug mappers convert CDP shapes", () => {
  const root = tempDir();
  const url = pathToFileURL(path.join(root, "src", "a.js")).href;
  assert.equal(urlToRelativePath(root, url), "src/a.js");
  assert.equal(urlToRelativePath(root, "node:internal/fs"), "");
  const frame = mapCallFrame(
    root,
    {
      functionName: "greet",
      location: { lineNumber: 1, columnNumber: 2 },
    },
    0,
    url,
  );
  assert.deepEqual(frame, {
    id: 0,
    name: "greet",
    relativePath: "src/a.js",
    line: 2,
    column: 3,
  });
  const properties = mapRemoteProperties([
    { name: "a", value: { type: "string", value: "x" } },
    { name: "b", value: { type: "undefined" } },
    {
      name: "c",
      value: { type: "object", description: "Object", objectId: "obj-1" },
    },
    { value: { type: "number", value: 1 } },
  ]);
  assert.equal(properties.length, 3);
  assert.equal(properties[0].value, "x");
  assert.equal(properties[1].value, "undefined");
  assert.equal(properties[2].objectId, "obj-1");
  assert.equal(debugIsDebuggablePath("a.mjs"), true);
  assert.equal(debugIsDebuggablePath("a.ts"), true);
  assert.equal(debugIsDebuggablePath("a.mts"), true);
  assert.equal(debugIsDebuggablePath("a.py"), false);
  assert.deepEqual(debugLaunchArgs(9229, "/tmp/a.js", "a.js"), [
    "--inspect-brk=127.0.0.1:9229",
    "/tmp/a.js",
  ]);
  assert.deepEqual(debugLaunchArgs(9229, "/tmp/a.ts", "a.ts"), [
    "--inspect-brk=127.0.0.1:9229",
    "--experimental-strip-types",
    "/tmp/a.ts",
  ]);
  // 💡 Windows spellings of the same file still match a breakpoint.
  assert.equal(
    scriptUrlMatchesBreakpoint(
      "file:///C:/Users/runneradmin/AppData/Local/Temp/touwa-x/script.ts",
      "file:///c:/Users/RUNNER%7E1/AppData/Local/Temp/touwa-x/script.ts",
    ),
    true,
  );
  assert.equal(
    scriptUrlMatchesBreakpoint(
      "file:///home/user/work/src/app.ts",
      "file:///home/user/other/src/app.ts",
    ),
    true,
  );
  assert.equal(
    scriptUrlMatchesBreakpoint(
      "file:///home/user/work/src/app.ts",
      "file:///home/user/work/lib/app.ts",
    ),
    false,
  );
  assert.equal(
    scriptUrlMatchesBreakpoint("file:///home/user/work/app.ts", ""),
    false,
  );
  // 💡 A differently-spelled root still maps frames into the workspace.
  assert.equal(
    urlToRelativePath("/home/user/work/proj", "/mnt/other/work/proj/src/app.ts"),
    "src/app.ts",
  );
  assert.equal(urlToRelativePath("/home/user/work/proj", "/etc/passwd"), "");
});

test(
  "DebugService stops at breakpoints and inspects variables",
  { timeout: 60000 },
  async () => {
    const root = tempDir();
    const script = [
      "function greet(name) {",
      '  const message = "hello " + name;',
      "  console.log(message);",
      "  return message;",
      "}",
      'greet("touwa");',
      "",
    ].join("\n");
    fs.writeFileSync(path.join(root, "script.js"), script);
    const service = new DebugService();
    const states = [];
    let output = "";
    try {
      await service.start(
        root,
        "script.js",
        [{ relativePath: "script.js", line: 2 }],
        {
          onState: (state) => states.push(state),
          onOutput: (_stream, text) => {
            output += text;
          },
        },
      );
      const paused = await waitFor(
        () => states.find((state) => state.status === "paused") ?? null,
        20000,
      );
      assert.ok(paused, `states were ${JSON.stringify(states)}`);
      assert.equal(paused.frames[0].relativePath, "script.js");
      assert.equal(paused.frames[0].line, 2);
      const variables = await service.frameVariables(0);
      assert.ok(
        variables.some((variable) => variable.name === "name"),
        `variables were ${JSON.stringify(variables)}`,
      );
      await service.resume();
      const terminated = await waitFor(
        () => states.find((state) => state.status === "terminated") ?? null,
        20000,
      );
      assert.ok(terminated);
      assert.match(output, /hello touwa/);
    } finally {
      await service.stop();
    }
    await assert.rejects(
      service.start(root, "script.py", [], {
        onState: () => undefined,
        onOutput: () => undefined,
      }),
      /Only \.js/,
    );
  },
);

test(
  "DebugService maps frames when the root differs from the real path",
  { timeout: 60000 },
  async () => {
    // 📌 The debuggee is launched via the script's real path, so V8
    // reports script URLs in canonical form. A root that is only
    // lexically different (a symlink here; an 8.3 short name such as
    // RUNNER~1 vs runneradmin on Windows) must still map the paused
    // frame back to "script.js" instead of "".
    const base = tempDir();
    const realRoot = path.join(base, "real");
    fs.mkdirSync(realRoot);
    const linkRoot = path.join(base, "link");
    fs.symlinkSync(realRoot, linkRoot, "junction");
    const script = [
      "function greet(name) {",
      '  const message = "hello " + name;',
      "  return message;",
      "}",
      'greet("touwa");',
      "",
    ].join("\n");
    fs.writeFileSync(path.join(realRoot, "script.js"), script);
    const service = new DebugService();
    const states = [];
    try {
      await service.start(
        linkRoot,
        "script.js",
        [{ relativePath: "script.js", line: 2 }],
        {
          onState: (state) => states.push(state),
          onOutput: () => undefined,
        },
      );
      const paused = await waitFor(
        () => states.find((state) => state.status === "paused") ?? null,
        20000,
      );
      assert.ok(paused, `states were ${JSON.stringify(states)}`);
      assert.equal(paused.frames[0].relativePath, "script.js");
      assert.equal(paused.frames[0].line, 2);
    } finally {
      await service.stop();
    }
  },
);

test(
  "DebugService runs TypeScript through type stripping",
  { timeout: 60000 },
  async () => {
    const root = tempDir();
    const script = [
      "function greet(name: string): string {",
      '  const message: string = "hello " + name;',
      "  return message;",
      "}",
      'console.log(greet("touwa"));',
      "",
    ].join("\n");
    fs.writeFileSync(path.join(root, "script.ts"), script);
    const service = new DebugService();
    const states = [];
    let output = "";
    try {
      await service.start(
        root,
        "script.ts",
        [{ relativePath: "script.ts", line: 2 }],
        {
          onState: (state) => states.push(state),
          onOutput: (_stream, text) => {
            output += text;
          },
        },
      );
      const paused = await waitFor(
        () => states.find((state) => state.status === "paused") ?? null,
        20000,
      );
      assert.ok(paused, `states were ${JSON.stringify(states)} output: ${output} scripts: ${JSON.stringify([...service.scripts.values()])} desired: ${JSON.stringify([...service.desiredBreakpoints.keys()])} applied: ${JSON.stringify([...service.appliedBreakpointIds.values()])}`);
      assert.equal(paused.frames[0].relativePath, "script.ts");
      await service.resume();
      const terminated = await waitFor(
        () => states.find((state) => state.status === "terminated") ?? null,
        20000,
      );
      assert.ok(terminated);
      assert.match(output, /hello touwa/);
    } finally {
      await service.stop();
    }
  },
);

// 📌 External adapters (DAP)

test("parseDebugConfig validates adapters and adapterForPath matches", () => {
  const adapters = parseDebugConfig(
    JSON.stringify({
      adapters: [
        {
          id: "fake",
          command: "node",
          args: ["adapter.cjs"],
          extensions: [".FAKE"],
        },
      ],
    }),
  );
  assert.equal(adapters.length, 1);
  assert.deepEqual(adapters[0].extensions, [".fake"]);
  assert.equal(adapterForPath(adapters, "main.fake")?.id, "fake");
  assert.equal(adapterForPath(adapters, "main.js"), null);
  assert.throws(() => parseDebugConfig("{oops"), /JSON/);
  assert.throws(
    () =>
      parseDebugConfig(
        JSON.stringify({
          adapters: [{ id: "x", command: "a b", args: [], extensions: [".x"] }],
        }),
      ),
    /command/,
  );
  assert.throws(
    () =>
      parseDebugConfig(
        JSON.stringify({
          adapters: [{ id: "x", command: "node", args: [], extensions: ["x"] }],
        }),
      ),
    /extensions/,
  );
});

test("loadDebugConfig treats a missing file as no adapters", async () => {
  const result = await loadDebugConfig(tempDir());
  assert.deepEqual(result, { adapters: [], error: null });
});

test("parseDebugConfig validates launch arguments", () => {
  const adapters = parseDebugConfig(
    JSON.stringify({
      adapters: [
        {
          id: "py",
          command: "python3",
          args: ["-m", "debugpy.adapter"],
          extensions: [".py"],
          launch: { justMyCode: false },
        },
      ],
    }),
  );
  assert.deepEqual(adapters[0].launch, { justMyCode: false });
  for (const launch of [
    { program: "/etc/passwd" },
    { cwd: "/tmp" },
    { stopOnEntry: true },
    "nope",
    [1, 2],
  ]) {
    assert.throws(
      () =>
        parseDebugConfig(
          JSON.stringify({
            adapters: [
              { id: "x", command: "node", args: [], extensions: [".x"], launch },
            ],
          }),
        ),
      /launch/,
    );
  }
});

test("known adapters detect commands and resolve auto adapters", async () => {
  assert.equal(knownAdapterForPath("main.py")?.id, "python-debugpy");
  assert.equal(knownAdapterForPath("main.go")?.id, "go-dlv");
  assert.equal(knownAdapterForPath("main.rs")?.mode, "manual");
  assert.equal(knownAdapterForPath("main.txt"), null);
  const exists = async (command) => command === "python" || command === "dlv";
  const statuses = await detectKnownAdapters(exists);
  const python = statuses.find((status) => status.id === "python-debugpy");
  assert.equal(python.detectedCommand, "python");
  assert.equal(
    statuses.find((status) => status.id === "native-lldb").detectedCommand,
    null,
  );
  const adapter = await detectedAdapterForPath("main.py", exists);
  assert.equal(adapter.command, "python");
  assert.deepEqual(adapter.args, ["-m", "debugpy.adapter"]);
  assert.equal(adapter.launch.justMyCode, true);
  // 💡 Manual-mode and undetected languages never auto-launch.
  assert.equal(await detectedAdapterForPath("main.rs", async () => true), null);
  assert.equal(await detectedAdapterForPath("main.go", async () => false), null);
  assert.match(noDebuggerMessage("main.py"), /debugpy/);
  assert.match(noDebuggerMessage("main.txt"), /debug\.json/);
  // 💡 PATH detection is stat-only and honors the given environment.
  const root = tempDir();
  fs.writeFileSync(path.join(root, "fake-dlv"), "#!/bin/sh\n");
  fs.chmodSync(path.join(root, "fake-dlv"), 0o755);
  assert.equal(
    await commandOnPath("fake-dlv", { PATH: root }, "linux"),
    true,
  );
  assert.equal(
    await commandOnPath("missing-dlv", { PATH: root }, "linux"),
    false,
  );
});

const FAKE_ADAPTER = `
let buffer = Buffer.alloc(0);
let seq = 0;
let programPath = "";
function send(obj) {
  obj.seq = ++seq;
  const body = JSON.stringify(obj);
  process.stdout.write("Content-Length: " + Buffer.byteLength(body) + "\\r\\n\\r\\n" + body);
}
function respond(req, body) {
  send({ type: "response", request_seq: req.seq, success: true, command: req.command, body: body || {} });
}
function emit(name, body) {
  send({ type: "event", event: name, body: body || {} });
}
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const headerEnd = buffer.indexOf("\\r\\n\\r\\n");
    if (headerEnd === -1) return;
    const header = buffer.slice(0, headerEnd).toString("utf8");
    const length = Number(/Content-Length: (\\d+)/.exec(header)[1]);
    if (buffer.length < headerEnd + 4 + length) return;
    const raw = buffer.slice(headerEnd + 4, headerEnd + 4 + length).toString("utf8");
    buffer = buffer.slice(headerEnd + 4 + length);
    const message = JSON.parse(raw);
    if (message.type !== "request") continue;
    switch (message.command) {
      case "initialize":
        respond(message, { supportsConfigurationDoneRequest: true });
        break;
      case "launch":
        programPath = message.arguments.program;
        respond(message);
        emit("initialized");
        break;
      case "setBreakpoints":
        respond(message, {
          breakpoints: (message.arguments.breakpoints || []).map((b) => ({ verified: true, line: b.line })),
        });
        break;
      case "configurationDone":
        respond(message);
        setTimeout(() => emit("stopped", { reason: "breakpoint", threadId: 1 }), 20);
        break;
      case "stackTrace":
        respond(message, {
          stackFrames: [{ id: 11, name: "main", source: { path: programPath }, line: 3, column: 1 }],
          totalFrames: 1,
        });
        break;
      case "scopes":
        respond(message, { scopes: [{ name: "Locals", variablesReference: 100, expensive: false }] });
        break;
      case "variables":
        respond(message, { variables: [{ name: "answer", value: "42", type: "number", variablesReference: 0 }] });
        break;
      case "continue":
        respond(message);
        setTimeout(() => emit("terminated", {}), 20);
        break;
      case "disconnect":
        respond(message);
        break;
      default:
        respond(message);
    }
  }
});
`;

test(
  "DapDebugService runs a session against a fake adapter",
  { timeout: 60000 },
  async () => {
    const root = tempDir();
    fs.writeFileSync(path.join(root, "main.fake"), "fake program\n");
    const adapterPath = path.join(root, "adapter.cjs");
    fs.writeFileSync(adapterPath, FAKE_ADAPTER);
    const service = new DapDebugService();
    const states = [];
    try {
      await service.start(
        root,
        {
          id: "fake",
          command: "node",
          args: [adapterPath],
          extensions: [".fake"],
        },
        "main.fake",
        [{ relativePath: "main.fake", line: 3 }],
        {
          onState: (state) => states.push(state),
          onOutput: () => undefined,
        },
      );
      const paused = await waitFor(
        () => states.find((state) => state.status === "paused") ?? null,
        20000,
      );
      assert.ok(paused, `states were ${JSON.stringify(states)}`);
      assert.equal(paused.frames[0].relativePath, "main.fake");
      assert.equal(paused.frames[0].line, 3);
      const variables = await service.frameVariables(0);
      assert.deepEqual(variables, [
        { name: "answer", value: "42", type: "number", variablesReference: 0 },
      ]);
      await service.resume();
      const terminated = await waitFor(
        () => states.find((state) => state.status === "terminated") ?? null,
        20000,
      );
      assert.ok(terminated);
    } finally {
      await service.stop();
    }
  },
);

test("unpackedAsarPath rewrites packaged asar paths", () => {
  const sep = path.sep;
  assert.equal(
    unpackedAsarPath(
      ["", "app", "resources", "app.asar", "node_modules", "x.js"].join(sep),
    ),
    ["", "app", "resources", "app.asar.unpacked", "node_modules", "x.js"].join(
      sep,
    ),
  );
  const plain = ["", "home", "user", "x.js"].join(sep);
  assert.equal(unpackedAsarPath(plain), plain);
});
