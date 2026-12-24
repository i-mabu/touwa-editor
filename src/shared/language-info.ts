// 🔤 対応言語とファイル種別の正本。
// 💡 エディタ表示、言語サーバー判定、拡張APIの参照が同じ表を使う。
// 💡 判定はファイル名の拡張子だけに基づき、本文や実ファイルは読まない。

/** 💡 ファイル種別の分類ID。 */
export type FileTypeId =
  | "source"
  | "script"
  | "markup"
  | "style"
  | "data"
  | "documentation"
  | "query"
  | "text"
  | "unknown";

/** 💡 対応言語1件の公開情報。 */
export interface LanguageInfo {
  id: string;
  displayName: string;
  aliases: readonly string[];
  fileType: FileTypeId;
  extensions: readonly string[];
  fileNames: readonly string[];
  syntaxHighlighting: boolean;
  languageServer: boolean;
  languageServerLanguageIds: readonly string[];
  debuggableExtensions: readonly string[];
  fallback: boolean;
}

/** 💡 ファイル種別1件の公開情報。 */
export interface FileTypeInfo {
  id: FileTypeId;
  displayName: string;
  description: string;
  languageIds: readonly string[];
  extensions: readonly string[];
}

/** 💡 ファイル名から判定した言語とファイル種別。 */
export interface LanguageDetection {
  fileName: string;
  extension: string | null;
  languageId: string;
  displayName: string;
  fileType: FileTypeId;
  matchedBy: "extension" | "fileName" | "fallback";
  known: boolean;
  syntaxHighlighting: boolean;
  languageServerLanguageId: string | null;
  debuggable: boolean;
}

const FILE_TYPE_DEFINITIONS: readonly Omit<
  FileTypeInfo,
  "languageIds" | "extensions"
>[] = [
  {
    id: "source",
    displayName: "ソースコード",
    description: "プログラムのソースコード",
  },
  {
    id: "script",
    displayName: "スクリプト",
    description: "シェルなどで実行するスクリプト",
  },
  {
    id: "markup",
    displayName: "マークアップ",
    description: "HTMLなどのマークアップ",
  },
  {
    id: "style",
    displayName: "スタイル",
    description: "画面表示のスタイル定義",
  },
  {
    id: "data",
    displayName: "データ・設定",
    description: "構造化データや設定",
  },
  {
    id: "documentation",
    displayName: "ドキュメント",
    description: "Markdownなどの文書",
  },
  {
    id: "query",
    displayName: "クエリ",
    description: "データベースなどへの問い合わせ",
  },
  {
    id: "text",
    displayName: "テキスト",
    description: "装飾のないテキスト",
  },
  {
    id: "unknown",
    displayName: "不明",
    description: "対応表にないファイル種別",
  },
];

/**
 * 💡 エディタが言語IDを割り当てる対応表。未知の拡張子は plaintext へ落とす。
 * 💡 .tsx / .jsx のエディタ言語IDは従来どおり typescript / javascript で、
 * 💡 言語サーバーへ渡すIDだけ typescriptreact / javascriptreact に分ける。
 */
export const LANGUAGE_INFOS: readonly LanguageInfo[] = [
  {
    id: "typescript",
    displayName: "TypeScript",
    aliases: ["ts"],
    fileType: "source",
    extensions: [".ts", ".mts", ".cts", ".tsx"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: true,
    languageServerLanguageIds: ["typescript", "typescriptreact"],
    debuggableExtensions: [".ts", ".mts"],
    fallback: false,
  },
  {
    id: "javascript",
    displayName: "JavaScript",
    aliases: ["js"],
    fileType: "source",
    extensions: [".js", ".mjs", ".cjs", ".jsx"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: true,
    languageServerLanguageIds: ["javascript", "javascriptreact"],
    debuggableExtensions: [".js", ".mjs", ".cjs"],
    fallback: false,
  },
  {
    id: "json",
    displayName: "JSON",
    aliases: [],
    fileType: "data",
    extensions: [".json"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "css",
    displayName: "CSS",
    aliases: [],
    fileType: "style",
    extensions: [".css"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "html",
    displayName: "HTML",
    aliases: [],
    fileType: "markup",
    extensions: [".html"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "markdown",
    displayName: "Markdown",
    aliases: ["md"],
    fileType: "documentation",
    extensions: [".md", ".markdown"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "python",
    displayName: "Python",
    aliases: ["py"],
    fileType: "source",
    extensions: [".py"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [".py"],
    fallback: false,
  },
  {
    id: "rust",
    displayName: "Rust",
    aliases: ["rs"],
    fileType: "source",
    extensions: [".rs"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "go",
    displayName: "Go",
    aliases: ["golang"],
    fileType: "source",
    extensions: [".go"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [".go"],
    fallback: false,
  },
  {
    id: "yaml",
    displayName: "YAML",
    aliases: ["yml"],
    fileType: "data",
    extensions: [".yml", ".yaml"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "xml",
    displayName: "XML",
    aliases: [],
    fileType: "data",
    extensions: [".xml"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "shell",
    displayName: "Shell Script",
    aliases: ["sh", "bash"],
    fileType: "script",
    extensions: [".sh"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "sql",
    displayName: "SQL",
    aliases: [],
    fileType: "query",
    extensions: [".sql"],
    fileNames: [],
    syntaxHighlighting: true,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: false,
  },
  {
    id: "plaintext",
    displayName: "Plain Text",
    aliases: ["text", "txt"],
    fileType: "text",
    extensions: [".txt", ".text"],
    fileNames: [],
    syntaxHighlighting: false,
    languageServer: false,
    languageServerLanguageIds: [],
    debuggableExtensions: [],
    fallback: true,
  },
];

const LANGUAGE_BY_ID_OR_ALIAS = new Map<string, LanguageInfo>();
const LANGUAGE_BY_EXTENSION = new Map<string, LanguageInfo>();
const LANGUAGE_BY_FILE_NAME = new Map<string, LanguageInfo>();
for (const language of LANGUAGE_INFOS) {
  LANGUAGE_BY_ID_OR_ALIAS.set(language.id, language);
  for (const alias of language.aliases) {
    LANGUAGE_BY_ID_OR_ALIAS.set(alias, language);
  }
  for (const extension of language.extensions) {
    LANGUAGE_BY_EXTENSION.set(extension, language);
  }
  for (const fileName of language.fileNames) {
    LANGUAGE_BY_FILE_NAME.set(fileName.toLowerCase(), language);
  }
}

const FALLBACK_LANGUAGE = LANGUAGE_BY_ID_OR_ALIAS.get("plaintext")!;

const LANGUAGE_SERVER_ID_BY_EXTENSION: Readonly<Record<string, string>> = {
  ".ts": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".tsx": "typescriptreact",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "javascriptreact",
};

/** 💡 言語IDまたは別名から対応言語を返す。未知なら null。 */
export function languageInfoForId(id: string): LanguageInfo | null {
  return LANGUAGE_BY_ID_OR_ALIAS.get(id.trim().toLowerCase()) ?? null;
}

/** 💡 ファイル種別の一覧を、対応言語と拡張子つきで返す。 */
export function fileTypeInfos(): FileTypeInfo[] {
  return FILE_TYPE_DEFINITIONS.map((definition) => {
    const languages = LANGUAGE_INFOS.filter(
      (language) => language.fileType === definition.id,
    );
    return {
      ...definition,
      languageIds: languages.map((language) => language.id),
      extensions: languages.flatMap((language) => language.extensions),
    };
  });
}

/** 💡 ファイル種別IDから1件を返す。未知なら null。 */
export function fileTypeInfoForId(id: string): FileTypeInfo | null {
  const normalized = id.trim().toLowerCase();
  return fileTypeInfos().find((fileType) => fileType.id === normalized) ?? null;
}

/** 💡 パス末尾のファイル名を取り出す。区切りは / と \ の両方を受ける。 */
export function fileNameOfPath(pathOrName: string): string {
  const normalized = pathOrName.replace(/\\/g, "/").replace(/\/+$/, "");
  return normalized.split("/").pop() ?? "";
}

/**
 * 💡 ファイル名の拡張子を小文字で返す。拡張子が無ければ null。
 * 💡 .gitignore のような先頭ドットだけの名前は拡張子なしとして扱う。
 */
export function extensionOfFileName(fileName: string): string | null {
  const dot = fileName.lastIndexOf(".");
  if (dot <= 0 || dot === fileName.length - 1) return null;
  return fileName.slice(dot).toLowerCase();
}

/** 💡 ファイル名またはパスから、エディタが使う言語と種別を判定する。 */
export function detectLanguage(pathOrName: string): LanguageDetection {
  const fileName = fileNameOfPath(pathOrName);
  const extension = extensionOfFileName(fileName);
  const byFileName = LANGUAGE_BY_FILE_NAME.get(fileName.toLowerCase());
  const byExtension =
    extension === null ? undefined : LANGUAGE_BY_EXTENSION.get(extension);
  const language = byFileName ?? byExtension ?? FALLBACK_LANGUAGE;
  const matchedBy =
    byFileName !== undefined
      ? "fileName"
      : byExtension !== undefined
        ? "extension"
        : "fallback";
  return {
    fileName,
    extension,
    languageId: language.id,
    displayName: language.displayName,
    fileType: matchedBy === "fallback" ? "unknown" : language.fileType,
    matchedBy,
    known: matchedBy !== "fallback",
    syntaxHighlighting: language.syntaxHighlighting,
    languageServerLanguageId:
      extension === null
        ? null
        : (LANGUAGE_SERVER_ID_BY_EXTENSION[extension] ?? null),
    debuggable:
      extension !== null && language.debuggableExtensions.includes(extension),
  };
}

/** 💡 エディタ表示に使う言語ID。未知の拡張子は plaintext。 */
export function editorLanguageIdForPath(pathOrName: string): string {
  return detectLanguage(pathOrName).languageId;
}

/** 💡 言語サーバーへ渡す言語ID。対応外なら null。 */
export function languageServerIdForPath(pathOrName: string): string | null {
  return detectLanguage(pathOrName).languageServerLanguageId;
}
