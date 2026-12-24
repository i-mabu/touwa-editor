// 🔐 拡張ごとの設定と秘密情報の保管（Main 側）。
//
// 💡 設定と秘密情報は拡張（スコープ＋ID）ごとに別ファイルへ分離し、
// 💡 他拡張・レンダラー・ログへ値を渡さない。秘密情報は OS の安全な
// 💡 保管（Electron safeStorage 等）で暗号化できた場合だけ保存し、
// 💡 暗号化できない環境では平文で残さず拒否する（fail-closed）。

import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseJsonFileText } from "../json-file.ts";
import { STORAGE_LIMITS } from "../../shared/storage-info.ts";

/** 💡 秘密情報の暗号化・復号。Electron safeStorage を想定する。 */
export type ExtensionSecretCipher = {
  isAvailable: () => boolean;
  encrypt: (plainText: string) => Buffer;
  decrypt: (cipherText: Buffer) => string;
};

/** 💡 拡張ごとの設定・秘密情報保管。キーは拡張の同一性キー。 */
export type ExtensionStorage = {
  getConfiguration: (
    extensionKey: string,
    key: string,
  ) => Promise<{ found: boolean; value: unknown }>;
  updateConfiguration: (
    extensionKey: string,
    key: string,
    value: unknown,
    remove: boolean,
  ) => Promise<boolean>;
  hasConfiguration: (extensionKey: string, key: string) => Promise<boolean>;
  configurationKeys: (
    extensionKey: string,
    prefix: string,
  ) => Promise<string[]>;
  getSecret: (extensionKey: string, key: string) => Promise<string | null>;
  storeSecret: (
    extensionKey: string,
    key: string,
    value: string,
  ) => Promise<boolean>;
  deleteSecret: (extensionKey: string, key: string) => Promise<boolean>;
  counts: (extensionKey: string) => Promise<{
    configurationCount: number;
    secretCount: number;
    cipherAvailable: boolean;
  }>;
};

const MAX_CONFIGURATION_ENTRIES = STORAGE_LIMITS.configurationEntries;
const MAX_CONFIGURATION_VALUE_CHARS = STORAGE_LIMITS.configurationValueChars;
const MAX_CONFIGURATION_DEPTH = STORAGE_LIMITS.configurationDepth;
const MAX_CONFIGURATION_KEYS = STORAGE_LIMITS.configurationKeysPerLevel;
const MAX_SECRET_ENTRIES = STORAGE_LIMITS.secretEntries;
const MAX_SECRET_VALUE_CHARS = STORAGE_LIMITS.secretValueChars;
const MAX_STORAGE_FILE_CHARS = STORAGE_LIMITS.storageFileChars;
const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const RESERVED_KEY_SEGMENTS = new Set([
  "__proto__",
  "prototype",
  "constructor",
]);

type StoredData = {
  configuration: Record<string, unknown>;
  secrets: Record<string, string>;
};

/** 💡 設定・秘密情報のキー形式を検証する。不正なら日本語で拒否する。 */
export function asExtensionStorageKey(value: unknown, label: string): string {
  if (
    typeof value !== "string" ||
    !KEY_PATTERN.test(value) ||
    value
      .split(".")
      .some((segment) => segment === "" || RESERVED_KEY_SEGMENTS.has(segment))
  ) {
    throw new Error(
      `${label}のキーは英数字で始まる128文字以内の英数字・.・_・- で指定してください。`,
    );
  }
  return value;
}

/** 💡 設定値が単純な JSON 値で、上限内かを検証して複製を返す。 */
export function asConfigurationValue(value: unknown): unknown {
  let json: string | undefined;
  try {
    json = JSON.stringify(value ?? null);
  } catch {
    json = undefined;
  }
  if (json === undefined || json.length > MAX_CONFIGURATION_VALUE_CHARS) {
    throw new Error(
      `設定値は ${MAX_CONFIGURATION_VALUE_CHARS} 文字以内の単純な JSON 値だけを指定できます。`,
    );
  }
  const parsed: unknown = JSON.parse(json);
  const check = (item: unknown, depth: number): void => {
    if (depth > MAX_CONFIGURATION_DEPTH) {
      throw new Error("設定値の入れ子が深すぎます。");
    }
    if (Array.isArray(item)) {
      if (item.length > MAX_CONFIGURATION_KEYS) {
        throw new Error("設定値の要素が多すぎます。");
      }
      for (const child of item) check(child, depth + 1);
      return;
    }
    if (typeof item === "object" && item !== null) {
      const entries = Object.entries(item);
      if (entries.length > MAX_CONFIGURATION_KEYS) {
        throw new Error("設定値の要素が多すぎます。");
      }
      for (const [key, child] of entries) {
        if (RESERVED_KEY_SEGMENTS.has(key)) {
          throw new Error("設定値に使えないキーが含まれています。");
        }
        check(child, depth + 1);
      }
    }
  };
  check(parsed, 0);
  return parsed;
}

function emptyData(): StoredData {
  return { configuration: {}, secrets: {} };
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * 💡 拡張ごとの保管を作る。ファイル名は同一性キーのハッシュで、
 * 💡 拡張 ID からパスを組み立てない（境界外への書き込みを防ぐ）。
 */
export function createExtensionStorage(options: {
  directory: string;
  cipher: ExtensionSecretCipher;
}): ExtensionStorage {
  const queues = new Map<string, Promise<unknown>>();

  const filePathFor = (extensionKey: string): string => {
    const digest = createHash("sha256").update(extensionKey).digest("hex");
    return path.join(options.directory, `${digest}.json`);
  };

  const readData = async (extensionKey: string): Promise<StoredData> => {
    let text: string;
    try {
      text = await readFile(filePathFor(extensionKey), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return emptyData();
      }
      throw new Error("拡張の設定・秘密情報を読み込めませんでした。");
    }
    if (text.length > MAX_STORAGE_FILE_CHARS) {
      throw new Error("拡張の設定・秘密情報ファイルが大きすぎます。");
    }
    let parsed: unknown;
    try {
      parsed = parseJsonFileText(text);
    } catch {
      // 💡 壊れた保管を空として上書きせず、失敗として知らせる。
      throw new Error("拡張の設定・秘密情報ファイルが壊れています。");
    }
    const root = asRecord(parsed);
    const configuration: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(
      asRecord(root.configuration),
    ).slice(0, MAX_CONFIGURATION_ENTRIES)) {
      try {
        configuration[asExtensionStorageKey(key, "設定")] =
          asConfigurationValue(value);
      } catch {
        // 💡 検証を通らない保存済み項目は読み飛ばす。
      }
    }
    const secrets: Record<string, string> = {};
    for (const [key, value] of Object.entries(asRecord(root.secrets)).slice(
      0,
      MAX_SECRET_ENTRIES,
    )) {
      if (typeof value !== "string") continue;
      try {
        secrets[asExtensionStorageKey(key, "秘密情報")] = value;
      } catch {
        // 💡 検証を通らない保存済み項目は読み飛ばす。
      }
    }
    return { configuration, secrets };
  };

  const writeData = async (
    extensionKey: string,
    data: StoredData,
  ): Promise<void> => {
    await mkdir(options.directory, { recursive: true, mode: 0o700 });
    await chmod(options.directory, 0o700).catch(() => {});
    const target = filePathFor(extensionKey);
    const temporary = `${target}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify(data) + "\n", {
        encoding: "utf8",
        mode: 0o600,
      });
      await rename(temporary, target);
      await chmod(target, 0o600).catch(() => {});
    } catch {
      await rm(temporary, { force: true }).catch(() => {});
      throw new Error("拡張の設定・秘密情報を保存できませんでした。");
    }
  };

  // 💡 同じ拡張への読み書きを直列化し、同時更新で取りこぼさない。
  const enqueue = <T>(
    extensionKey: string,
    task: () => Promise<T>,
  ): Promise<T> => {
    const previous = queues.get(extensionKey) ?? Promise.resolve();
    const next = previous.then(task, task);
    queues.set(
      extensionKey,
      next.catch(() => {}),
    );
    return next;
  };

  const requireCipher = (): void => {
    let available = false;
    try {
      available = options.cipher.isAvailable();
    } catch {
      available = false;
    }
    if (!available) {
      throw new Error(
        "この環境では OS の安全な保管を利用できないため、秘密情報を保存・読み取りできません。",
      );
    }
  };

  return {
    getConfiguration: (extensionKey, key) =>
      enqueue(extensionKey, async () => {
        const data = await readData(extensionKey);
        const found = Object.hasOwn(data.configuration, key);
        return {
          found,
          value: found ? asConfigurationValue(data.configuration[key]) : null,
        };
      }),
    updateConfiguration: (extensionKey, key, value, remove) =>
      enqueue(extensionKey, async () => {
        const data = await readData(extensionKey);
        if (remove) {
          delete data.configuration[key];
        } else {
          if (
            !Object.hasOwn(data.configuration, key) &&
            Object.keys(data.configuration).length >=
              MAX_CONFIGURATION_ENTRIES
          ) {
            throw new Error(
              `設定は拡張ごとに最大 ${MAX_CONFIGURATION_ENTRIES} 件までです。`,
            );
          }
          data.configuration[key] = asConfigurationValue(value);
        }
        await writeData(extensionKey, data);
        return true;
      }),
    hasConfiguration: (extensionKey, key) =>
      enqueue(extensionKey, async () => {
        const data = await readData(extensionKey);
        return Object.hasOwn(data.configuration, key);
      }),
    configurationKeys: (extensionKey, prefix) =>
      enqueue(extensionKey, async () => {
        const data = await readData(extensionKey);
        return Object.keys(data.configuration)
          .filter(
            (key) =>
              prefix === "" || key === prefix || key.startsWith(`${prefix}.`),
          )
          .sort();
      }),
    getSecret: (extensionKey, key) =>
      enqueue(extensionKey, async () => {
        requireCipher();
        const data = await readData(extensionKey);
        const stored = data.secrets[key];
        if (stored === undefined) return null;
        try {
          return options.cipher.decrypt(Buffer.from(stored, "base64"));
        } catch {
          throw new Error("秘密情報を復号できませんでした。");
        }
      }),
    storeSecret: (extensionKey, key, value) =>
      enqueue(extensionKey, async () => {
        requireCipher();
        if (value.length > MAX_SECRET_VALUE_CHARS) {
          throw new Error(
            `秘密情報は ${MAX_SECRET_VALUE_CHARS} 文字までです。`,
          );
        }
        const data = await readData(extensionKey);
        if (
          !Object.hasOwn(data.secrets, key) &&
          Object.keys(data.secrets).length >= MAX_SECRET_ENTRIES
        ) {
          throw new Error(
            `秘密情報は拡張ごとに最大 ${MAX_SECRET_ENTRIES} 件までです。`,
          );
        }
        let encrypted: Buffer;
        try {
          encrypted = options.cipher.encrypt(value);
        } catch {
          throw new Error("秘密情報を暗号化できませんでした。");
        }
        data.secrets[key] = encrypted.toString("base64");
        await writeData(extensionKey, data);
        return true;
      }),
    deleteSecret: (extensionKey, key) =>
      enqueue(extensionKey, async () => {
        const data = await readData(extensionKey);
        const existed = Object.hasOwn(data.secrets, key);
        delete data.secrets[key];
        await writeData(extensionKey, data);
        return existed;
      }),
    // 💡 件数だけを返し、キーや値は返さない。暗号化の可否も値なしで知らせる。
    counts: (extensionKey) =>
      enqueue(extensionKey, async () => {
        const data = await readData(extensionKey);
        let cipherAvailable = false;
        try {
          cipherAvailable = options.cipher.isAvailable();
        } catch {
          cipherAvailable = false;
        }
        return {
          configurationCount: Object.keys(data.configuration).length,
          secretCount: Object.keys(data.secrets).length,
          cipherAvailable,
        };
      }),
  };
}
