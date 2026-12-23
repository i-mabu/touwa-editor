// 🧩 Extension discovery (detection only).
//
// 💡 Scans the user extensions folder and the workspace's
// .touwa/extensions for extension folders, validates each
// package.json manifest and reports what the extension declares.
// Extension code is never executed — this phase is discovery and
// validation only. Unknown capabilities are reported separately,
// never silently granted.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type ExtensionInfo = {
  id: string;
  name: string;
  displayName: string;
  version: string;
  description: string;
  publisher: string;
  scope: "user" | "workspace";
  folder: string;
  main: string | null;
  activationEvents: string[];
  commands: { command: string; title: string }[];
  capabilities: string[];
  unknownCapabilities: string[];
  compatible: boolean;
};

export type ExtensionsListResult = {
  extensions: ExtensionInfo[];
  errors: string[];
};

export type ExtensionLocation = {
  scope: "user" | "workspace";
  dir: string;
};

/** 💡 Capabilities this version of Touwa Editor understands. */
export const KNOWN_CAPABILITIES = [
  "commands",
  "workspace.read",
  "workspace.write",
  "notifications",
  "terminal.create",
  "debug.start",
];

const NAME_PATTERN = /^[a-z0-9][a-z0-9-._]*$/i;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const MAX_MANIFEST_BYTES = 256_000;
const MAX_FOLDERS_PER_LOCATION = 100;
const MAX_NAME_LENGTH = 128;
const MAX_PUBLISHER_LENGTH = 64;
const MAX_DISPLAY_NAME_LENGTH = 128;
const MAX_DESCRIPTION_LENGTH = 1024;
const MAX_ACTIVATION_EVENTS = 32;
const MAX_COMMANDS = 64;

function parseVersion(version: string): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareVersion(
  a: [number, number, number],
  b: [number, number, number],
): number {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/**
 * Checks an engines.touwa range against the app version. Supported
 * forms: absent / "" / "*" (any), "^x.y.z" (same major, not older),
 * and an exact "x.y.z". Anything else is incompatible — the check
 * fails closed.
 */
export function engineSatisfied(
  range: string | undefined,
  appVersion: string,
): boolean {
  if (range === undefined || range === "" || range === "*") return true;
  const version = parseVersion(appVersion);
  if (version === null) return false;
  if (range.startsWith("^")) {
    const base = parseVersion(range.slice(1));
    if (base === null) return false;
    return version[0] === base[0] && compareVersion(version, base) >= 0;
  }
  const exact = parseVersion(range);
  if (exact === null) return false;
  return compareVersion(version, exact) === 0;
}

/** 💡 Parses and validates one extension manifest (package.json). */
export function parseExtensionManifest(
  text: string,
  scope: "user" | "workspace",
  folder: string,
  appVersion: string,
): ExtensionInfo {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("マニフェストの JSON が不正です。");
  }
  if (typeof data !== "object" || data === null) {
    throw new Error("マニフェストの形式が不正です。");
  }
  const manifest = data as Record<string, unknown>;

  const name = manifest.name;
  if (
    typeof name !== "string" ||
    name.length > MAX_NAME_LENGTH ||
    !NAME_PATTERN.test(name)
  ) {
    throw new Error("マニフェストの name が不正です。");
  }
  const version = manifest.version;
  if (typeof version !== "string" || !VERSION_PATTERN.test(version)) {
    throw new Error("マニフェストの version が不正です。");
  }
  const publisher = manifest.publisher;
  if (
    publisher !== undefined &&
    (typeof publisher !== "string" || publisher.length > MAX_PUBLISHER_LENGTH)
  ) {
    throw new Error("マニフェストの publisher が不正です。");
  }
  const publisherText = typeof publisher === "string" ? publisher : "";
  const displayName = manifest.displayName;
  if (
    displayName !== undefined &&
    (typeof displayName !== "string" ||
      displayName.length > MAX_DISPLAY_NAME_LENGTH)
  ) {
    throw new Error("マニフェストの displayName が不正です。");
  }
  const description =
    typeof manifest.description === "string"
      ? manifest.description.slice(0, MAX_DESCRIPTION_LENGTH)
      : "";
  const main = typeof manifest.main === "string" ? manifest.main : null;
  const activationEvents = Array.isArray(manifest.activationEvents)
    ? manifest.activationEvents
        .filter((event): event is string => typeof event === "string")
        .slice(0, MAX_ACTIVATION_EVENTS)
    : [];
  const contributes = manifest.contributes as
    { commands?: unknown } | undefined;
  const commands: { command: string; title: string }[] = [];
  if (Array.isArray(contributes?.commands)) {
    for (const raw of contributes.commands) {
      if (commands.length >= MAX_COMMANDS) break;
      if (typeof raw !== "object" || raw === null) continue;
      const entry = raw as Record<string, unknown>;
      if (
        typeof entry.command === "string" &&
        typeof entry.title === "string"
      ) {
        commands.push({ command: entry.command, title: entry.title });
      }
    }
  }
  const capabilities: string[] = [];
  const unknownCapabilities: string[] = [];
  if (Array.isArray(manifest.capabilities)) {
    for (const raw of manifest.capabilities) {
      if (typeof raw !== "string") continue;
      if (KNOWN_CAPABILITIES.includes(raw)) capabilities.push(raw);
      else unknownCapabilities.push(raw);
    }
  }
  const engines = manifest.engines as { touwa?: unknown } | undefined;
  const range = typeof engines?.touwa === "string" ? engines.touwa : undefined;

  return {
    id: publisherText !== "" ? `${publisherText}.${name}` : name,
    name,
    displayName: typeof displayName === "string" ? displayName : name,
    version,
    description,
    publisher: publisherText,
    scope,
    folder,
    main,
    activationEvents,
    commands,
    capabilities,
    unknownCapabilities,
    compatible: engineSatisfied(range, appVersion),
  };
}

/**
 * Scans the given locations for extensions. A missing directory is
 * a normal state and contributes nothing; a broken folder is
 * reported in errors and never stops the rest of the scan.
 */
export async function scanExtensions(
  locations: ExtensionLocation[],
  appVersion: string,
): Promise<ExtensionsListResult> {
  const extensions: ExtensionInfo[] = [];
  const errors: string[] = [];
  for (const location of locations) {
    let dirents;
    try {
      dirents = await readdir(location.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    const folders = dirents
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => dirent.name)
      .sort((a, b) => a.localeCompare(b))
      .slice(0, MAX_FOLDERS_PER_LOCATION);
    for (const folder of folders) {
      const manifestPath = path.join(location.dir, folder, "package.json");
      let text: string;
      try {
        text = await readFile(manifestPath, "utf8");
      } catch {
        errors.push(
          `${location.scope}/${folder}: package.json が見つかりません。`,
        );
        continue;
      }
      if (Buffer.byteLength(text, "utf8") > MAX_MANIFEST_BYTES) {
        errors.push(
          `${location.scope}/${folder}: マニフェストが大きすぎます。`,
        );
        continue;
      }
      try {
        extensions.push(
          parseExtensionManifest(text, location.scope, folder, appVersion),
        );
      } catch (error) {
        errors.push(
          `${location.scope}/${folder}: ${error instanceof Error ? error.message : "マニフェストが不正です。"}`,
        );
      }
    }
  }
  extensions.sort((a, b) => a.id.localeCompare(b.id));
  return { extensions, errors };
}
