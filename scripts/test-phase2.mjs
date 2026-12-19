// ------------------------------------------------------------
// 📂 Phase 2 tests: workspace file service, path security,
// search/replace and the file watcher, all against temp folders.
// ------------------------------------------------------------

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  assertExistingWorkspacePath,
  assertWorkspacePath,
} from "../src/main/workspace/path-security.ts";
import {
  createWorkspaceEntry,
  deleteWorkspaceEntry,
  listDirectory,
  listWorkspace,
  listWorkspaceFiles,
  readWorkspaceFile,
  renameWorkspaceEntry,
  replaceInWorkspace,
  searchWorkspace,
  statWorkspaceFile,
  writeWorkspaceFile,
} from "../src/main/workspace/workspace-service.ts";
import { createWorkspaceWatcher } from "../src/main/workspace/watcher.ts";

function tempWorkspace() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "touwa-phase2-"));
}

function write(root, rel, content) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

test("assertWorkspacePath rejects absolute, empty and escaping paths", () => {
  const root = tempWorkspace();
  assert.throws(() => assertWorkspacePath(root, ""), /relative workspace path/);
  assert.throws(
    () => assertWorkspacePath(root, "/etc/passwd"),
    /relative workspace path/,
  );
  assert.throws(() => assertWorkspacePath(root, "../outside"), /outside/);
  assert.equal(
    assertWorkspacePath(root, "src/a.ts"),
    path.join(root, "src", "a.ts"),
  );
});

test("assertExistingWorkspacePath refuses a symlink that escapes", async () => {
  const root = tempWorkspace();
  const outside = tempWorkspace();
  write(outside, "secret.txt", "secret");
  fs.symlinkSync(path.join(outside, "secret.txt"), path.join(root, "link.txt"));
  await assert.rejects(
    assertExistingWorkspacePath(root, "link.txt"),
    /Resolved path is outside/,
  );
  await assert.rejects(readWorkspaceFile(root, "link.txt"), /outside/);
});

test("listWorkspace sorts directories first and hides dotfiles", async () => {
  const root = tempWorkspace();
  write(root, "b.txt", "b");
  write(root, "a.txt", "a");
  fs.mkdirSync(path.join(root, "zdir"));
  write(root, ".hidden", "h");
  const entries = await listWorkspace(root);
  assert.deepEqual(
    entries.map((entry) => entry.name),
    ["zdir", "a.txt", "b.txt"],
  );
  assert.equal(entries[0].kind, "directory");
});

test("write/read roundtrip with hash and mtime conflict detection", async () => {
  const root = tempWorkspace();
  const snapshot = await writeWorkspaceFile(root, "a.txt", "hello");
  assert.equal(snapshot.content, "hello");
  assert.equal(
    snapshot.hash,
    createHash("sha256").update("hello").digest("hex"),
  );
  const read = await readWorkspaceFile(root, "a.txt");
  assert.equal(read.content, "hello");
  await assert.rejects(
    writeWorkspaceFile(root, "a.txt", "changed", snapshot.mtimeMs - 1),
    /File changed on disk since it was opened/,
  );
  const next = await writeWorkspaceFile(
    root,
    "a.txt",
    "changed",
    snapshot.mtimeMs,
  );
  assert.equal(next.content, "changed");
});

test("writeWorkspaceFile enforces the UTF-8 size limit", async () => {
  const root = tempWorkspace();
  await assert.rejects(
    writeWorkspaceFile(root, "big.txt", "a".repeat(20_000_001)),
    /Invalid file content/,
  );
});

test("statWorkspaceFile refuses oversized files", async () => {
  const root = tempWorkspace();
  write(root, "big.bin", "a".repeat(20_000_001));
  await assert.rejects(statWorkspaceFile(root, "big.bin"), /too large/);
});

test("searchWorkspace finds matches with positions and honours options", async () => {
  const root = tempWorkspace();
  write(root, "a.txt", "Hello world\nhello again\n");
  write(root, "sub/b.txt", "say hello\n");
  write(root, "node_modules/skip.txt", "hello\n");

  const all = await searchWorkspace(root, "hello", {
    caseSensitive: false,
    regex: false,
  });
  assert.equal(all.matches.length, 3);
  assert.equal(all.filesSearched, 2);
  const first = all.matches.find((match) => match.relativePath === "a.txt");
  assert.equal(first.line, 1);
  assert.equal(first.column, 1);

  const sensitive = await searchWorkspace(root, "hello", {
    caseSensitive: true,
    regex: false,
  });
  assert.equal(sensitive.matches.length, 2);

  const regexed = await searchWorkspace(root, "h.llo", {
    caseSensitive: false,
    regex: true,
  });
  assert.equal(regexed.matches.length, 3);
});

test("searchWorkspace validates the query and surfaces regex errors", async () => {
  const root = tempWorkspace();
  write(root, "a.txt", "x");
  await assert.rejects(
    searchWorkspace(root, "", { caseSensitive: false, regex: false }),
    /1 to 200/,
  );
  await assert.rejects(
    searchWorkspace(root, "x".repeat(201), {
      caseSensitive: false,
      regex: false,
    }),
    /1 to 200/,
  );
  await assert.rejects(
    searchWorkspace(root, "(", { caseSensitive: false, regex: true }),
    /Invalid regular expression/,
  );
});

test("searchWorkspace caps matches at 500 and reports truncation", async () => {
  const root = tempWorkspace();
  write(root, "many.txt", "hit\n".repeat(600));
  const result = await searchWorkspace(root, "hit", {
    caseSensitive: false,
    regex: false,
  });
  assert.equal(result.matches.length, 500);
  assert.equal(result.truncated, true);
});

test("replaceInWorkspace treats plain text literally, including $ patterns", async () => {
  const root = tempWorkspace();
  write(root, "a.txt", "price $5 and $5\n");
  const result = await replaceInWorkspace(root, "$5", "$&-$5", {
    caseSensitive: false,
    regex: false,
  });
  assert.equal(result.totalReplacements, 2);
  assert.equal(
    fs.readFileSync(path.join(root, "a.txt"), "utf8"),
    "price $&-$5 and $&-$5\n",
  );
});

test("replaceInWorkspace supports regex capture groups", async () => {
  const root = tempWorkspace();
  write(root, "a.txt", "hello world\n");
  const result = await replaceInWorkspace(root, "(hello) (world)", "$2 $1", {
    caseSensitive: false,
    regex: true,
  });
  assert.equal(result.totalReplacements, 1);
  assert.equal(
    fs.readFileSync(path.join(root, "a.txt"), "utf8"),
    "world hello\n",
  );
});

test("replaceInWorkspace is not limited by the search match cap", async () => {
  const root = tempWorkspace();
  write(root, "a.txt", "hit\n".repeat(300));
  write(root, "b.txt", "hit\n".repeat(210));
  const result = await replaceInWorkspace(root, "hit", "miss", {
    caseSensitive: false,
    regex: false,
  });
  assert.equal(result.filesChanged, 2);
  assert.equal(result.totalReplacements, 510);
});

test("create, rename and delete entries with root and .git protection", async () => {
  const root = tempWorkspace();
  await createWorkspaceEntry(root, "src", "directory");
  const created = await createWorkspaceEntry(root, "src/new.ts", "file");
  assert.equal(created.kind, "file");
  await assert.rejects(
    createWorkspaceEntry(root, "src/new.ts", "file"),
    /already exists/,
  );
  await createWorkspaceEntry(root, "docs", "directory");
  const renamed = await renameWorkspaceEntry(root, "src/new.ts", "src/old.ts");
  assert.equal(renamed.relativePath, "src/old.ts");
  await assert.rejects(
    renameWorkspaceEntry(root, "", "x"),
    /cannot be changed/,
  );
  await assert.rejects(deleteWorkspaceEntry(root, ""), /root/);
  fs.mkdirSync(path.join(root, ".git"));
  write(root, ".git/config", "x");
  await assert.rejects(
    deleteWorkspaceEntry(root, ".git/config"),
    /Protected paths/,
  );
  await deleteWorkspaceEntry(root, "src/old.ts");
  assert.equal(fs.existsSync(path.join(root, "src", "old.ts")), false);
});

test("listWorkspaceFiles walks recursively and skips heavy directories", async () => {
  const root = tempWorkspace();
  write(root, "a.txt", "a");
  write(root, "src/deep/b.ts", "b");
  write(root, "node_modules/pkg/index.js", "x");
  write(root, ".git/config", "x");
  write(root, ".hidden.txt", "x");
  const files = await listWorkspaceFiles(root);
  assert.deepEqual(files.sort(), ["a.txt", "src/deep/b.ts"]);
});

test("listDirectory lists only the requested directory", async () => {
  const root = tempWorkspace();
  write(root, "src/a.ts", "a");
  write(root, "src/b.ts", "b");
  write(root, "top.txt", "t");
  const entries = await listDirectory(root, "src");
  assert.deepEqual(
    entries.map((entry) => entry.name),
    ["a.ts", "b.ts"],
  );
});

test("watcher reports nested changes with posix relative paths", async () => {
  const root = tempWorkspace();
  write(root, "src/a.ts", "one\n");
  const events = [];
  const watcher = createWorkspaceWatcher(root, (change) =>
    events.push(change.relativePath),
  );
  try {
    await new Promise((resolve) => setTimeout(resolve, 300));
    fs.appendFileSync(path.join(root, "src", "a.ts"), "two\n");
    const deadline = Date.now() + 5000;
    while (!events.includes("src/a.ts") && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(
      events.includes("src/a.ts"),
      `expected src/a.ts in ${JSON.stringify(events)}`,
    );
    assert.ok(!events.includes("a.ts"), "bare file name must not be reported");
  } finally {
    watcher.close();
  }
});
