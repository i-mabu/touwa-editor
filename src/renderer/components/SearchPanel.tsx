// 🔎 Search pane: workspace-wide text search and replace.
//
// 💡 Search and replace run in Main over the workspace files; this
// pane only collects the query and renders the grouped results.
// Editor-local find (Ctrl+F / Ctrl+H) is Monaco's own widget.

import { useMemo, useState } from "react";
import { displayErrorMessage } from "../state/error-message.ts";
import type {
  ReplaceResult,
  SearchMatch,
  SearchOptions,
  SearchResult,
} from "./types.ts";

type SearchPanelProps = {
  hasWorkspace: boolean;
  onOpenFolder: () => void;
  onSearch: (query: string, options: SearchOptions) => Promise<SearchResult>;
  onReplaceAll: (
    query: string,
    replacement: string,
    options: SearchOptions,
  ) => Promise<ReplaceResult>;
  onOpenMatch: (match: SearchMatch) => void;
};

export function SearchPanel({
  hasWorkspace,
  onOpenFolder,
  onSearch,
  onReplaceAll,
  onOpenMatch,
}: SearchPanelProps) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [regex, setRegex] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const grouped = useMemo(() => {
    const groups = new Map<string, SearchMatch[]>();
    for (const match of result?.matches ?? []) {
      const list = groups.get(match.relativePath) ?? [];
      list.push(match);
      groups.set(match.relativePath, list);
    }
    return [...groups.entries()];
  }, [result]);

  const options = (): SearchOptions => ({ caseSensitive, regex });

  const runSearch = async (): Promise<void> => {
    if (query === "" || busy) return;
    setBusy(true);
    setError(null);
    try {
      const found = await onSearch(query, options());
      setResult(found);
      setInfo(
        `${found.matches.length}件${found.truncated ? "（上限に達しました）" : ""} / ${found.filesSearched}ファイル`,
      );
    } catch (searchError) {
      setResult(null);
      setInfo(null);
      setError(displayErrorMessage(searchError));
    } finally {
      setBusy(false);
    }
  };

  const runReplace = async (): Promise<void> => {
    if (query === "" || busy) return;
    if (
      !window.confirm(
        `「${query}」を「${replacement}」に置換します。よろしいですか？`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const replaced = await onReplaceAll(query, replacement, options());
      setInfo(
        `${replaced.filesChanged}ファイルで${replaced.totalReplacements}件を置換しました` +
          (replaced.skipped.length > 0
            ? `（${replaced.skipped.length}ファイルは変更のためスキップ）`
            : ""),
      );
      setResult(null);
    } catch (replaceError) {
      setError(displayErrorMessage(replaceError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="search-panel">
      <div className="pane-header">
        <span>SEARCH</span>
      </div>
      {!hasWorkspace && (
        <>
          <p className="empty-note">
            フォルダーが開かれていません。ワークスペース内を検索するにはフォルダーを開いてください。
          </p>
          <button className="wide-button" onClick={onOpenFolder}>
            フォルダーを開く
          </button>
        </>
      )}
      <label className="field-label" htmlFor="search-query">
        検索
      </label>
      <input
        id="search-query"
        className="text-input"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") void runSearch();
        }}
      />
      <label className="field-label" htmlFor="search-replacement">
        置換
      </label>
      <input
        id="search-replacement"
        className="text-input"
        value={replacement}
        onChange={(event) => setReplacement(event.target.value)}
      />
      <label className="check-row">
        <input
          type="checkbox"
          checked={caseSensitive}
          onChange={(event) => setCaseSensitive(event.target.checked)}
        />
        大文字小文字を区別
      </label>
      <label className="check-row">
        <input
          type="checkbox"
          checked={regex}
          onChange={(event) => setRegex(event.target.checked)}
        />
        正規表現
      </label>
      <div className="button-row">
        <button
          onClick={() => void runSearch()}
          disabled={busy || !hasWorkspace}
        >
          検索
        </button>
        <button
          onClick={() => void runReplace()}
          disabled={busy || !hasWorkspace}
        >
          すべて置換
        </button>
      </div>
      {info && <p className="info-text">{info}</p>}
      {error && <p className="error-text">{error}</p>}
      <div className="search-results">
        {grouped.map(([relativePath, matches]) => (
          <div key={relativePath} className="search-file">
            <div className="search-file-name">
              {relativePath}
              <span className="muted"> ({matches.length})</span>
            </div>
            {matches.map((match, position) => (
              <button
                key={`${match.line}:${match.column}:${position}`}
                className="search-match"
                onClick={() => onOpenMatch(match)}
              >
                <span className="search-position">
                  {match.line}:{match.column}
                </span>
                <span className="search-line">{match.lineText}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="hint-text">
        エディター内の検索・置換は Ctrl+F / Ctrl+H が使えます。
      </p>
    </div>
  );
}
