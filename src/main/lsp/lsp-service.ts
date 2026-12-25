// 🔤 Language server service.
//
// 🧩 Runs one typescript-language-server per workspace (lazily, on the
// first document) and mirrors open documents to it with full-text
// sync. Diagnostics are mapped to the shared Diagnostic shape and
// fanned out to listeners; completion, hover and signature help are
// mapped to plain renderer shapes. The server entry point is looked
// up in the workspace first (so the workspace's own server wins) and
// then in this app's own installation.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Diagnostic } from "../diagnostics/diagnostics-service.ts";
import { SessionManager } from "../process/session-manager.ts";
import { languageServerIdForPath } from "../../shared/language-info.ts";
import { LANGUAGE_SERVER_LIMIT_LIMITS } from "../../shared/language-server-limit-info.ts";
import { LspClient } from "./lsp-client.ts";

export type LspRange = {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
};

export type LspCompletionItem = {
  label: string;
  kind: number | null;
  detail: string;
  documentation: string;
  insertText: string;
  range: LspRange | null;
};

export type LspHoverResult = {
  contents: string;
  range: LspRange | null;
};

export type LspSignature = {
  label: string;
  documentation: string;
  parameters: { label: string; documentation: string }[];
};

export type LspSignatureHelpResult = {
  signatures: LspSignature[];
  activeSignature: number;
  activeParameter: number;
};

export type LspDiagnosticsListener = (
  relativePath: string,
  diagnostics: Diagnostic[],
) => void;

const MAX_COMPLETIONS = LANGUAGE_SERVER_LIMIT_LIMITS.completionItems;
const SERVER_ENTRY = path.join(
  "node_modules",
  "typescript-language-server",
  "lib",
  "cli.mjs",
);

/** 💡 The LSP language id for a path, or null when unsupported. */
export function languageIdForPath(relativePath: string): string | null {
  return languageServerIdForPath(relativePath);
}

/** 💡 Flattens LSP markup (string / MarkupContent / MarkedString) to text. */
export function markupToText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((part) => markupToText(part))
      .filter((part) => part.length > 0)
      .join("\n\n");
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    if (typeof record.value === "string") {
      if (typeof record.language === "string") {
        return `\`\`\`${record.language}\n${record.value}\n\`\`\``;
      }
      return record.value;
    }
  }
  return "";
}

type RawRange = {
  start: { line: number; character: number };
  end: { line: number; character: number };
};

function convertRange(range: RawRange): LspRange {
  return {
    startLine: range.start.line + 1,
    startColumn: range.start.character + 1,
    endLine: range.end.line + 1,
    endColumn: range.end.character + 1,
  };
}

/** 💡 Maps one LSP diagnostic to the shared shape (path filled by caller). */
export function mapLspDiagnostic(raw: unknown): Diagnostic {
  const diag = (raw ?? {}) as {
    range?: { start?: { line?: number; character?: number } };
    severity?: number;
    code?: unknown;
    message?: unknown;
  };
  return {
    relativePath: "",
    line: (diag.range?.start?.line ?? 0) + 1,
    column: (diag.range?.start?.character ?? 0) + 1,
    severity: diag.severity === 1 ? "error" : "warning",
    code:
      diag.code !== undefined && diag.code !== null ? String(diag.code) : "",
    message: typeof diag.message === "string" ? diag.message : "",
    source: "lsp",
  };
}

/**
 * Maps a publishDiagnostics notification to a workspace-relative
 * path and shared diagnostics, or null when the file is outside the
 * workspace.
 */
export function mapPublishDiagnostics(
  root: string,
  params: unknown,
): { relativePath: string; diagnostics: Diagnostic[] } | null {
  const record = (params ?? {}) as { uri?: unknown; diagnostics?: unknown };
  if (typeof record.uri !== "string") return null;
  let absolute: string;
  try {
    absolute = fileURLToPath(record.uri);
  } catch {
    return null;
  }
  const relative = path.relative(path.resolve(root), absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  const relativePath = relative.split(path.sep).join("/");
  const rawList = Array.isArray(record.diagnostics) ? record.diagnostics : [];
  return {
    relativePath,
    diagnostics: rawList.map((raw) => ({
      ...mapLspDiagnostic(raw),
      relativePath,
    })),
  };
}

/** 💡 Maps an LSP completion result (list or CompletionList) to renderer items. */
export function mapCompletionResult(result: unknown): LspCompletionItem[] {
  if (typeof result !== "object" || result === null) return [];
  const items = Array.isArray(result)
    ? result
    : ((result as { items?: unknown }).items ?? []);
  if (!Array.isArray(items)) return [];
  const mapped: LspCompletionItem[] = [];
  for (const raw of items) {
    if (mapped.length >= MAX_COMPLETIONS) break;
    if (typeof raw !== "object" || raw === null) continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.label !== "string" || item.label.length === 0) continue;
    const textEdit = item.textEdit as
      { newText?: unknown; range?: RawRange } | undefined;
    mapped.push({
      label: item.label,
      kind: typeof item.kind === "number" ? item.kind : null,
      detail: typeof item.detail === "string" ? item.detail : "",
      documentation: markupToText(item.documentation),
      insertText:
        typeof textEdit?.newText === "string"
          ? textEdit.newText
          : typeof item.insertText === "string"
            ? item.insertText
            : item.label,
      range: textEdit?.range ? convertRange(textEdit.range) : null,
    });
  }
  return mapped;
}

/** 💡 Maps an LSP hover result; null when there is nothing to show. */
export function mapHoverResult(result: unknown): LspHoverResult | null {
  if (typeof result !== "object" || result === null) return null;
  const hover = result as { contents?: unknown; range?: RawRange };
  const contents = markupToText(hover.contents);
  if (contents === "") return null;
  return {
    contents,
    range: hover.range ? convertRange(hover.range) : null,
  };
}

/** 💡 Maps an LSP signature-help result; null when there are no signatures. */
export function mapSignatureHelpResult(
  result: unknown,
): LspSignatureHelpResult | null {
  if (typeof result !== "object" || result === null) return null;
  const help = result as {
    signatures?: unknown;
    activeSignature?: unknown;
    activeParameter?: unknown;
  };
  if (!Array.isArray(help.signatures) || help.signatures.length === 0) {
    return null;
  }
  const signatures: LspSignature[] = help.signatures.map((raw) => {
    const signature = (raw ?? {}) as {
      label?: unknown;
      documentation?: unknown;
      parameters?: unknown;
    };
    const label = typeof signature.label === "string" ? signature.label : "";
    const parameters = Array.isArray(signature.parameters)
      ? signature.parameters.map((rawParam) => {
          const param = (rawParam ?? {}) as {
            label?: unknown;
            documentation?: unknown;
          };
          return {
            label: Array.isArray(param.label)
              ? label.substring(
                  Number(param.label[0]) || 0,
                  Number(param.label[1]) || 0,
                )
              : typeof param.label === "string"
                ? param.label
                : "",
            documentation: markupToText(param.documentation),
          };
        })
      : [];
    return {
      label,
      documentation: markupToText(signature.documentation),
      parameters,
    };
  });
  return {
    signatures,
    activeSignature:
      typeof help.activeSignature === "number" ? help.activeSignature : 0,
    activeParameter:
      typeof help.activeParameter === "number" ? help.activeParameter : 0,
  };
}

/**
 * 💡 asar内のパスは外部プロセスから実行できないため、同梱時に
 * 💡 asarUnpackされた実ファイル側のパスへ読み替える。
 */
export function unpackedAsarPath(candidate: string): string {
  const marker = `${path.sep}app.asar${path.sep}`;
  return candidate.includes(marker)
    ? candidate.replace(marker, `${path.sep}app.asar.unpacked${path.sep}`)
    : candidate;
}

export function findServerEntry(workspaceRoot: string): string | null {
  const bases = [workspaceRoot, path.dirname(fileURLToPath(import.meta.url))];
  for (const base of bases) {
    let dir = path.resolve(base);
    for (
      let depth = 0;
      depth < LANGUAGE_SERVER_LIMIT_LIMITS.serverSearchDepth;
      depth += 1
    ) {
      const candidate = unpackedAsarPath(path.join(dir, SERVER_ENTRY));
      if (existsSync(candidate)) return candidate;
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return null;
}

type OpenDocument = {
  uri: string;
  version: number;
  languageId: string;
};

export class LspService {
  private readonly sessions: SessionManager;
  private client: LspClient | null = null;
  private clientRoot: string | null = null;
  private starting: Promise<LspClient | null> | null = null;
  private readonly documents = new Map<string, OpenDocument>();
  private readonly listeners = new Set<LspDiagnosticsListener>();

  constructor(sessions: SessionManager = new SessionManager()) {
    this.sessions = sessions;
  }

  onDiagnostics(listener: LspDiagnosticsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitDiagnostics(
    relativePath: string,
    diagnostics: Diagnostic[],
  ): void {
    for (const listener of [...this.listeners]) {
      listener(relativePath, diagnostics);
    }
  }

  private async ensureClient(root: string): Promise<LspClient | null> {
    if (this.client !== null && this.clientRoot === root) {
      return this.client.running ? this.client : null;
    }
    if (this.client !== null && this.clientRoot !== root) {
      await this.dispose();
    }
    if (this.starting !== null) return this.starting;
    this.starting = (async () => {
      const entry = findServerEntry(root);
      if (entry === null) return null;
      const client = new LspClient(this.sessions);
      client.onNotification("textDocument/publishDiagnostics", (params) => {
        if (this.clientRoot === null) return;
        const mapped = mapPublishDiagnostics(this.clientRoot, params);
        if (mapped !== null) {
          this.emitDiagnostics(mapped.relativePath, mapped.diagnostics);
        }
      });
      try {
        await client.start({
          command: "node",
          args: [entry, "--stdio"],
          cwd: root,
          // 💡 利用者の環境にnodeが無くても同梱LSPを起動できるようにする
          useOwnExecutableAsNode: true,
        });
        await client.initialize(pathToFileURL(path.resolve(root)).href);
      } catch {
        return null;
      }
      this.client = client;
      this.clientRoot = root;
      return client;
    })();
    try {
      return await this.starting;
    } finally {
      this.starting = null;
    }
  }

  async openDocument(
    root: string,
    relativePath: string,
    text: string,
  ): Promise<void> {
    const languageId = languageIdForPath(relativePath);
    if (languageId === null) return;
    if (this.documents.has(relativePath)) {
      await this.changeDocument(root, relativePath, text);
      return;
    }
    const client = await this.ensureClient(root);
    if (client === null) return;
    const uri = pathToFileURL(path.join(path.resolve(root), relativePath)).href;
    this.documents.set(relativePath, { uri, version: 1, languageId });
    client.notify("textDocument/didOpen", {
      textDocument: { uri, languageId, version: 1, text },
    });
  }

  async changeDocument(
    root: string,
    relativePath: string,
    text: string,
  ): Promise<void> {
    const document = this.documents.get(relativePath);
    if (!document) return;
    const client = await this.ensureClient(root);
    if (client === null) return;
    document.version += 1;
    client.notify("textDocument/didChange", {
      textDocument: { uri: document.uri, version: document.version },
      contentChanges: [{ text }],
    });
  }

  async closeDocument(root: string, relativePath: string): Promise<void> {
    const document = this.documents.get(relativePath);
    if (!document) return;
    this.documents.delete(relativePath);
    const client = await this.ensureClient(root);
    if (client !== null) {
      client.notify("textDocument/didClose", {
        textDocument: { uri: document.uri },
      });
    }
    this.emitDiagnostics(relativePath, []);
  }

  private async requestFor(
    root: string,
    relativePath: string,
    line: number,
    column: number,
    method:
      | "textDocument/completion"
      | "textDocument/hover"
      | "textDocument/signatureHelp",
  ): Promise<unknown> {
    const document = this.documents.get(relativePath);
    if (!document) return null;
    const client = await this.ensureClient(root);
    if (client === null) return null;
    try {
      return await client.request(method, {
        textDocument: { uri: document.uri },
        position: { line: line - 1, character: column - 1 },
      });
    } catch {
      return null;
    }
  }

  async completion(
    root: string,
    relativePath: string,
    line: number,
    column: number,
  ): Promise<LspCompletionItem[]> {
    const result = await this.requestFor(
      root,
      relativePath,
      line,
      column,
      "textDocument/completion",
    );
    return mapCompletionResult(result);
  }

  async hover(
    root: string,
    relativePath: string,
    line: number,
    column: number,
  ): Promise<LspHoverResult | null> {
    const result = await this.requestFor(
      root,
      relativePath,
      line,
      column,
      "textDocument/hover",
    );
    return mapHoverResult(result);
  }

  async signatureHelp(
    root: string,
    relativePath: string,
    line: number,
    column: number,
  ): Promise<LspSignatureHelpResult | null> {
    const result = await this.requestFor(
      root,
      relativePath,
      line,
      column,
      "textDocument/signatureHelp",
    );
    return mapSignatureHelpResult(result);
  }

  async dispose(): Promise<void> {
    const client = this.client;
    this.client = null;
    this.clientRoot = null;
    this.documents.clear();
    if (client !== null) await client.stop();
  }
}

export const lspService = new LspService();
