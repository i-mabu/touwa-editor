// ---------------------------------------------------------
// 🗂️ Tab/group state tests (pure transitions, no Electron).
// ---------------------------------------------------------

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activateNextTab,
  activeTab,
  closeGroup,
  closeTab,
  closeTabsForPath,
  createTab,
  emptyGroups,
  isDirty,
  markTabExternalChanged,
  markTabSaved,
  openTabInGroup,
  reloadTab,
  renameTabs,
  splitActiveTabRight,
  updateTabContent,
} from "../src/renderer/state/tabs.ts";

function open(state, groupId, path, content = "") {
  return openTabInGroup(state, groupId, createTab(path, content));
}

test("createTab starts clean and updateTabContent makes it dirty", () => {
  let state = open(emptyGroups(), "group-1", "a.ts", "one");
  const tab = activeTab(state);
  assert.equal(isDirty(tab), false);
  state = updateTabContent(state, tab.id, "two");
  assert.equal(isDirty(activeTab(state)), true);
  state = markTabSaved(state, tab.id, { mtimeMs: 5, hash: "h" }, "two");
  const saved = activeTab(state);
  assert.equal(isDirty(saved), false);
  assert.equal(saved.savedMtimeMs, 5);
  assert.equal(saved.savedHash, "h");
});

test("openTabInGroup focuses an existing tab instead of duplicating it", () => {
  let state = open(emptyGroups(), "group-1", "a.ts");
  state = splitActiveTabRight(state);
  assert.equal(state.groups.length, 2);
  const before = state.groups.map((group) => group.tabs.length).join(",");
  state = open(state, "group-1", "a.ts");
  assert.equal(state.activeGroupId, "group-2");
  assert.equal(
    state.groups.map((group) => group.tabs.length).join(","),
    before,
  );
});

test("closeTab activates the neighbour that slides into its place", () => {
  let state = emptyGroups();
  state = open(state, "group-1", "a.ts");
  state = open(state, "group-1", "b.ts");
  state = open(state, "group-1", "c.ts");
  const group = state.groups[0];
  const b = group.tabs[1];
  state = open(state, "group-1", "b.ts");
  state = closeTab(state, "group-1", b.id);
  assert.equal(activeTab(state).relativePath, "c.ts");
  const c = activeTab(state);
  state = closeTab(state, "group-1", c.id);
  assert.equal(activeTab(state).relativePath, "a.ts");
});

test("closeGroup merges tabs into the remaining group without duplicates", () => {
  let state = emptyGroups();
  state = open(state, "group-1", "a.ts");
  state = open(state, "group-1", "b.ts");
  state = splitActiveTabRight(state);
  state = open(state, "group-2", "c.ts");
  state = closeGroup(state, "group-2");
  assert.equal(state.groups.length, 1);
  assert.deepEqual(
    state.groups[0].tabs.map((tab) => tab.relativePath),
    ["a.ts", "b.ts", "c.ts"],
  );
});

test("splitActiveTabRight is a no-op once two groups exist", () => {
  let state = open(emptyGroups(), "group-1", "a.ts");
  state = splitActiveTabRight(state);
  assert.equal(state.groups.length, 2);
  assert.equal(state.activeGroupId, "group-2");
  const again = splitActiveTabRight(state);
  assert.equal(again.groups.length, 2);
});

test("activateNextTab wraps around in both directions", () => {
  let state = emptyGroups();
  state = open(state, "group-1", "a.ts");
  state = open(state, "group-1", "b.ts");
  state = open(state, "group-1", "c.ts");
  state = activateNextTab(state, 1);
  assert.equal(activeTab(state).relativePath, "a.ts");
  state = activateNextTab(state, -1);
  assert.equal(activeTab(state).relativePath, "c.ts");
});

test("external change flag is set by mark and cleared by reload", () => {
  let state = open(emptyGroups(), "group-1", "a.ts", "old");
  const tab = activeTab(state);
  state = markTabExternalChanged(state, tab.id);
  assert.equal(activeTab(state).externalChanged, true);
  state = reloadTab(state, tab.id, "new", { mtimeMs: 9, hash: "x" });
  const reloaded = activeTab(state);
  assert.equal(reloaded.externalChanged, false);
  assert.equal(reloaded.content, "new");
  assert.equal(isDirty(reloaded), false);
});

test("renameTabs and closeTabsForPath follow directory prefixes", () => {
  let state = emptyGroups();
  state = open(state, "group-1", "src/a.ts");
  state = open(state, "group-1", "src/sub/b.ts");
  state = open(state, "group-1", "other/c.ts");
  state = renameTabs(state, "src", "lib");
  assert.deepEqual(
    state.groups[0].tabs.map((tab) => tab.relativePath),
    ["lib/a.ts", "lib/sub/b.ts", "other/c.ts"],
  );
  state = closeTabsForPath(state, "lib/sub");
  assert.deepEqual(
    state.groups[0].tabs.map((tab) => tab.relativePath),
    ["lib/a.ts", "other/c.ts"],
  );
});
