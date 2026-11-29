// 🗂️ Editor tab and group state.
//
// Pure state transitions for the tab strip: up to two editor
// groups, one tab per file across all groups, dirty tracking
// against the last saved snapshot, and external-change flags.
// The renderer keeps this state immutable — every function here
// returns a new GroupsState.

export type TabState = {
  id: string;
  relativePath: string;
  name: string;
  content: string;
  savedContent: string;
  savedMtimeMs: number | null;
  savedHash: string | null;
  externalChanged: boolean;
};

export type EditorGroup = {
  id: string;
  tabs: TabState[];
  activeTabId: string | null;
};

export type GroupsState = {
  groups: EditorGroup[];
  activeGroupId: string;
};

export const MAX_GROUPS = 2;

let tabCounter = 0;

function baseName(relativePath: string): string {
  const slash = relativePath.lastIndexOf("/");
  return slash === -1 ? relativePath : relativePath.slice(slash + 1);
}

export function createTab(
  relativePath: string,
  content: string,
  snapshot?: { mtimeMs: number; hash: string },
): TabState {
  tabCounter += 1;
  return {
    id: `${relativePath}:${Date.now()}:${tabCounter}`,
    relativePath,
    name: baseName(relativePath),
    content,
    savedContent: content,
    savedMtimeMs: snapshot?.mtimeMs ?? null,
    savedHash: snapshot?.hash ?? null,
    externalChanged: false,
  };
}

export function isDirty(tab: TabState): boolean {
  return tab.content !== tab.savedContent;
}

export function emptyGroups(): GroupsState {
  return {
    groups: [{ id: "group-1", tabs: [], activeTabId: null }],
    activeGroupId: "group-1",
  };
}

export function activeGroup(state: GroupsState): EditorGroup {
  return (
    state.groups.find((group) => group.id === state.activeGroupId) ??
    state.groups[0]
  );
}

export function activeTab(state: GroupsState): TabState | null {
  const group = activeGroup(state);
  if (!group) return null;
  return group.tabs.find((tab) => tab.id === group.activeTabId) ?? null;
}

export function findTab(
  state: GroupsState,
  relativePath: string,
): { group: EditorGroup; tab: TabState } | null {
  for (const group of state.groups) {
    const tab = group.tabs.find((entry) => entry.relativePath === relativePath);
    if (tab) return { group, tab };
  }
  return null;
}

function mapGroup(
  state: GroupsState,
  groupId: string,
  update: (group: EditorGroup) => EditorGroup,
): GroupsState {
  return {
    ...state,
    groups: state.groups.map((group) =>
      group.id === groupId ? update(group) : group,
    ),
  };
}

function mapTab(
  state: GroupsState,
  tabId: string,
  update: (tab: TabState) => TabState,
): GroupsState {
  return {
    ...state,
    groups: state.groups.map((group) => ({
      ...group,
      tabs: group.tabs.map((tab) => (tab.id === tabId ? update(tab) : tab)),
    })),
  };
}

export function openTabInGroup(
  state: GroupsState,
  groupId: string,
  tab: TabState,
): GroupsState {
  const existing = findTab(state, tab.relativePath);
  if (existing) {
    return {
      ...mapGroup(state, existing.group.id, (group) => ({
        ...group,
        activeTabId: existing.tab.id,
      })),
      activeGroupId: existing.group.id,
    };
  }
  return {
    ...mapGroup(state, groupId, (group) => ({
      ...group,
      tabs: [...group.tabs, tab],
      activeTabId: tab.id,
    })),
    activeGroupId: groupId,
  };
}

export function activateTab(
  state: GroupsState,
  groupId: string,
  tabId: string,
): GroupsState {
  return {
    ...mapGroup(state, groupId, (group) => ({ ...group, activeTabId: tabId })),
    activeGroupId: groupId,
  };
}

function neighbourId(tabs: TabState[], removedIndex: number): string | null {
  if (tabs.length === 0) return null;
  return tabs[Math.min(removedIndex, tabs.length - 1)].id;
}

export function closeTab(
  state: GroupsState,
  groupId: string,
  tabId: string,
): GroupsState {
  return mapGroup(state, groupId, (group) => {
    const index = group.tabs.findIndex((tab) => tab.id === tabId);
    if (index === -1) return group;
    const tabs = group.tabs.filter((tab) => tab.id !== tabId);
    return {
      ...group,
      tabs,
      activeTabId:
        group.activeTabId === tabId
          ? neighbourId(tabs, index)
          : group.activeTabId,
    };
  });
}

export function closeGroup(state: GroupsState, groupId: string): GroupsState {
  if (state.groups.length <= 1) return state;
  const closing = state.groups.find((group) => group.id === groupId);
  const remaining = state.groups.find((group) => group.id !== groupId);
  if (!closing || !remaining) return state;
  const merged = [...remaining.tabs];
  for (const tab of closing.tabs) {
    if (!merged.some((entry) => entry.relativePath === tab.relativePath)) {
      merged.push(tab);
    }
  }
  const closingActiveSurvives =
    closing.activeTabId !== null &&
    merged.some((tab) => tab.id === closing.activeTabId);
  return {
    groups: [
      {
        ...remaining,
        tabs: merged,
        activeTabId: closingActiveSurvives
          ? closing.activeTabId
          : remaining.activeTabId,
      },
    ],
    activeGroupId: remaining.id,
  };
}

export function updateTabContent(
  state: GroupsState,
  tabId: string,
  content: string,
): GroupsState {
  return mapTab(state, tabId, (tab) => ({ ...tab, content }));
}

export function markTabSaved(
  state: GroupsState,
  tabId: string,
  snapshot: { mtimeMs: number; hash: string },
  savedContent: string,
): GroupsState {
  return mapTab(state, tabId, (tab) => ({
    ...tab,
    savedContent,
    savedMtimeMs: snapshot.mtimeMs,
    savedHash: snapshot.hash,
    externalChanged: false,
  }));
}

export function markTabExternalChanged(
  state: GroupsState,
  tabId: string,
): GroupsState {
  return mapTab(state, tabId, (tab) => ({ ...tab, externalChanged: true }));
}

export function reloadTab(
  state: GroupsState,
  tabId: string,
  content: string,
  snapshot: { mtimeMs: number; hash: string },
): GroupsState {
  return mapTab(state, tabId, (tab) => ({
    ...tab,
    content,
    savedContent: content,
    savedMtimeMs: snapshot.mtimeMs,
    savedHash: snapshot.hash,
    externalChanged: false,
  }));
}

export function splitActiveTabRight(state: GroupsState): GroupsState {
  if (state.groups.length >= MAX_GROUPS) return state;
  const group = activeGroup(state);
  const tab = activeTab(state);
  if (!group || !tab) return state;
  const newGroupId =
    ["group-1", "group-2"].find(
      (id) => !state.groups.some((entry) => entry.id === id),
    ) ?? `group-${state.groups.length + 1}`;
  const source = {
    ...group,
    tabs: group.tabs.filter((entry) => entry.id !== tab.id),
    activeTabId: neighbourId(
      group.tabs.filter((entry) => entry.id !== tab.id),
      group.tabs.findIndex((entry) => entry.id === tab.id),
    ),
  };
  const newGroup: EditorGroup = {
    id: newGroupId,
    tabs: [tab],
    activeTabId: tab.id,
  };
  return {
    groups: [
      ...state.groups.map((entry) => (entry.id === group.id ? source : entry)),
      newGroup,
    ],
    activeGroupId: newGroupId,
  };
}

export function activateNextTab(
  state: GroupsState,
  direction: 1 | -1,
): GroupsState {
  const group = activeGroup(state);
  if (!group || group.tabs.length === 0) return state;
  const index = group.tabs.findIndex((tab) => tab.id === group.activeTabId);
  const next =
    group.tabs[
      (index + direction + group.tabs.length) % group.tabs.length
    ];
  return mapGroup(state, group.id, (entry) => ({
    ...entry,
    activeTabId: next.id,
  }));
}

function remapPath(relativePath: string, oldPath: string, newPath: string): string {
  if (relativePath === oldPath) return newPath;
  if (relativePath.startsWith(`${oldPath}/`)) {
    return newPath + relativePath.slice(oldPath.length);
  }
  return relativePath;
}

export function renameTabs(
  state: GroupsState,
  oldPath: string,
  newPath: string,
): GroupsState {
  return {
    ...state,
    groups: state.groups.map((group) => ({
      ...group,
      tabs: group.tabs.map((tab) => {
        const relativePath = remapPath(tab.relativePath, oldPath, newPath);
        return relativePath === tab.relativePath
          ? tab
          : { ...tab, relativePath, name: baseName(relativePath) };
      }),
    })),
  };
}

export function closeTabsForPath(
  state: GroupsState,
  relativePath: string,
): GroupsState {
  return {
    ...state,
    groups: state.groups.map((group) => {
      const removedIndex = group.tabs.findIndex(
        (tab) =>
          tab.relativePath === relativePath ||
          tab.relativePath.startsWith(`${relativePath}/`),
      );
      const tabs = group.tabs.filter(
        (tab) =>
          tab.relativePath !== relativePath &&
          !tab.relativePath.startsWith(`${relativePath}/`),
      );
      if (tabs.length === group.tabs.length) return group;
      const activeRemoved =
        group.activeTabId !== null &&
        !tabs.some((tab) => tab.id === group.activeTabId);
      return {
        ...group,
        tabs,
        activeTabId: activeRemoved
          ? neighbourId(tabs, Math.max(removedIndex, 0))
          : group.activeTabId,
      };
    }),
  };
}
