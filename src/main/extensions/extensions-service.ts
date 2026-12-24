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
import { parseJsonFileText } from "../json-file.ts";
import {
  EXTENSION_API_VERSION,
  EXTENSION_CAPABILITIES,
  evaluateExtensionCompatibility,
  isKnownExtensionCapability,
  versionRangeSatisfied,
  type ExtensionCompatibilityStatus,
} from "../../shared/extension-api.ts";
import { MANIFEST_LIMITS } from "../../shared/manifest-info.ts";

export { EXTENSION_API_VERSION };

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
  engineRequirement: string | null;
  apiVersionRequirement: string | null;
  compatibilityStatus: ExtensionCompatibilityStatus;
  compatibilityIssues: string[];
  compatible: boolean;
};

export type ExtensionsListResult = {
  extensions: ExtensionInfo[];
  errors: string[];
  appVersion: string;
  extensionApiVersion: string;
};

export type ExtensionLocation = {
  scope: "user" | "workspace";
  dir: string;
};

/** 💡 現在の拡張APIが理解する権限ID。定義の正本は共有カタログにある。 */
export const KNOWN_CAPABILITIES = EXTENSION_CAPABILITIES.map(
  (capability) => capability.id,
);

const NAME_PATTERN = /^[a-z0-9](?:[a-z0-9-._]*[a-z0-9])?$/i;
// 💡 publisher にドットを許すと拡張ID（publisher.name）が曖昧になる。
const PUBLISHER_PATTERN = /^[a-z0-9](?:[a-z0-9-_]*[a-z0-9])?$/i;
const VERSION_PATTERN =
  /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const MAX_MANIFEST_BYTES = MANIFEST_LIMITS.manifestBytes;
const MAX_FOLDERS_PER_LOCATION = MANIFEST_LIMITS.foldersPerLocation;
const MAX_NAME_LENGTH = MANIFEST_LIMITS.nameChars;
const MAX_PUBLISHER_LENGTH = MANIFEST_LIMITS.publisherChars;
const MAX_DISPLAY_NAME_LENGTH = MANIFEST_LIMITS.displayNameChars;
const MAX_DESCRIPTION_LENGTH = MANIFEST_LIMITS.descriptionChars;
const MAX_ACTIVATION_EVENTS = MANIFEST_LIMITS.activationEvents;
const MAX_COMMANDS = MANIFEST_LIMITS.commands;
const MAX_VERSION_REQUIREMENT_LENGTH =
  MANIFEST_LIMITS.versionRequirementChars;

/**
 * 💡 `engines.touwa` の範囲を本体版へ照合する。対応形式と
 * 💡 fail-closed の扱いは共有のバージョン範囲評価に従う。
 */
export function engineSatisfied(
  range: string | undefined,
  appVersion: string,
): boolean {
  return versionRangeSatisfied(range, appVersion);
}

/**
 * 💡 互換宣言を読む。不正な型・長さはマニフェスト全体を落とさず、
 * 💡 互換なしの理由として issues へ積む（一覧から消さないため）。
 */
function optionalRequirement(
  value: unknown,
  fieldName: string,
  issues: string[],
): string | null {
  if (value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  if (
    typeof value !== "string" ||
    value.length > MAX_VERSION_REQUIREMENT_LENGTH
  ) {
    issues.push(`マニフェストの ${fieldName} が不正です。`);
    return null;
  }
  return value.trim();
}

/** 💡 Parses and validates one extension manifest (package.json). */
export function parseExtensionManifest(
  text: string,
  scope: "user" | "workspace",
  folder: string,
  appVersion: string,
  extensionApiVersion: string = EXTENSION_API_VERSION,
): ExtensionInfo {
  let data: unknown;
  try {
    data = parseJsonFileText(text);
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
    publisher !== "" &&
    (typeof publisher !== "string" ||
      publisher.length > MAX_PUBLISHER_LENGTH ||
      !PUBLISHER_PATTERN.test(publisher))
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
    ? [
        ...new Set(
          manifest.activationEvents.filter(
            (event): event is string => typeof event === "string",
          ),
        ),
      ].slice(0, MAX_ACTIVATION_EVENTS)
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
        typeof entry.title === "string" &&
        !commands.some((command) => command.command === entry.command)
      ) {
        commands.push({ command: entry.command, title: entry.title });
      }
    }
  }
  const capabilities: string[] = [];
  const unknownCapabilities: string[] = [];
  // 💡 capabilities が配列でない場合は黙って権限ゼロにせずエラーにする。
  if (
    manifest.capabilities !== undefined &&
    !Array.isArray(manifest.capabilities)
  ) {
    throw new Error("マニフェストの capabilities が不正です。");
  }
  if (Array.isArray(manifest.capabilities)) {
    for (const raw of manifest.capabilities) {
      if (typeof raw !== "string") continue;
      if (isKnownExtensionCapability(raw)) {
        if (!capabilities.includes(raw)) capabilities.push(raw);
      } else if (!unknownCapabilities.includes(raw)) {
        unknownCapabilities.push(raw);
      }
    }
  }
  const engines = manifest.engines;
  if (
    engines !== undefined &&
    (typeof engines !== "object" || engines === null || Array.isArray(engines))
  ) {
    throw new Error("マニフェストの engines が不正です。");
  }
  const requirementIssues: string[] = [];
  const engineRequirement = optionalRequirement(
    (engines as { touwa?: unknown } | undefined)?.touwa,
    "engines.touwa",
    requirementIssues,
  );
  const apiVersionRequirement = optionalRequirement(
    manifest.apiVersion,
    "apiVersion",
    requirementIssues,
  );
  const evaluated = evaluateExtensionCompatibility({
    engineRequirement,
    apiVersionRequirement,
    appVersion,
    extensionApiVersion,
    capabilities,
  });
  const compatibility =
    requirementIssues.length > 0
      ? {
          compatible: false,
          status: "incompatible" as const,
          issues: [...requirementIssues, ...evaluated.issues],
        }
      : evaluated;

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
    engineRequirement,
    apiVersionRequirement,
    compatibilityStatus: compatibility.status,
    compatibilityIssues: compatibility.issues,
    compatible: compatibility.compatible,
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
  extensionApiVersion: string = EXTENSION_API_VERSION,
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
          parseExtensionManifest(
            text,
            location.scope,
            folder,
            appVersion,
            extensionApiVersion,
          ),
        );
      } catch (error) {
        errors.push(
          `${location.scope}/${folder}: ${error instanceof Error ? error.message : "マニフェストが不正です。"}`,
        );
      }
    }
  }
  extensions.sort((a, b) => a.id.localeCompare(b.id));
  return { extensions, errors, appVersion, extensionApiVersion };
}
