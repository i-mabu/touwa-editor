// ⚡ VS Code-style UX tests: the fuzzy matcher behind the command
// palette and quick open, plus tab cycling behaviour.

import assert from "node:assert/strict";
import { test } from "node:test";
import { fuzzyFilter, fuzzyScore } from "../src/renderer/state/fuzzy.ts";
import {
  displayErrorMessage,
  isNoWorkspaceError,
  NO_WORKSPACE_MESSAGE,
} from "../src/renderer/state/error-message.ts";

test("fuzzyScore matches subsequences and rejects out-of-order queries", () => {
  assert.notEqual(fuzzyScore("abc", "axbyc"), null);
  assert.equal(fuzzyScore("abc", "acb"), null);
  assert.equal(fuzzyScore("", "anything"), 0);
});

test("fuzzyScore rewards consecutive runs over scattered matches", () => {
  const consecutive = fuzzyScore("abc", "abc");
  const scattered = fuzzyScore("abc", "axbyc");
  assert.ok(consecutive > scattered);
});

test("fuzzyFilter with an empty query keeps the original order", () => {
  const items = ["File: Save", "Go to File...", "View: Close Editor"];
  assert.deepEqual(
    fuzzyFilter("", items, (item) => item),
    items,
  );
});

test("fuzzyFilter ranks better matches first and drops non-matches", () => {
  const items = ["axbyc.txt", "abc.txt", "zzz.txt"];
  const filtered = fuzzyFilter("abc", items, (item) => item);
  assert.deepEqual(filtered, ["abc.txt", "axbyc.txt"]);
});

test("fuzzyFilter matches palette commands by subsequence", () => {
  const commands = [
    "File: Open Folder",
    "File: Save All",
    "View: Toggle Sidebar",
    "Preferences: Open Settings",
  ];
  const filtered = fuzzyFilter("save", commands, (item) => item);
  assert.deepEqual(filtered, ["File: Save All"]);
});

test("displayErrorMessage strips the raw IPC prefix", () => {
  const error = new Error(
    "Error invoking remote method 'git:status': Error: not a repository",
  );
  assert.equal(displayErrorMessage(error), "not a repository");
  assert.equal(displayErrorMessage(new Error("plain failure")), "plain failure");
  assert.equal(displayErrorMessage("string failure"), "string failure");
});

test("no-workspace IPC errors become Japanese guidance, not raw errors", () => {
  for (const method of [
    "git:status",
    "diagnostics:run",
    "tasks:list",
    "terminal:start",
  ]) {
    const error = new Error(
      `Error invoking remote method '${method}': Error: No workspace is open.`,
    );
    assert.equal(isNoWorkspaceError(error), true);
    assert.equal(displayErrorMessage(error), NO_WORKSPACE_MESSAGE);
    assert.ok(!displayErrorMessage(error).includes("Error invoking"));
  }
  assert.equal(isNoWorkspaceError(new Error("other")), false);
});
