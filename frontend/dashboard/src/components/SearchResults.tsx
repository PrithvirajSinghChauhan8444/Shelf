import type { SearchResult } from "../types";

interface SearchResultsProps {
  query: string;
  results: SearchResult[];
  total: number;
  onSelect: (fileId: number) => void;
}

export function SearchResults({ query, results, total, onSelect }: SearchResultsProps) {
  return (
    <section className="panel search-results" aria-label="Search results">
      <div className="panel-heading">
        <h2>Results for “{query}”</h2>
        <span className="muted">
          {total} {total === 1 ? "match" : "matches"}
        </span>
      </div>
      {results.length === 0 ? (
        <p className="muted">
          No results returned yet. The search endpoint is wired to the orchestrator scaffold.
        </p>
      ) : (
        <ul className="result-list">
          {results.map((result) => (
            <li key={`${result.file_id}-${result.path}`}>
              <button type="button" className="result-row" onClick={() => onSelect(result.file_id)}>
                <span className="type-badge" data-type={result.file_type}>
                  {result.file_type}
                </span>
                <span className="result-copy">
                  <span className="file-path">{result.path}</span>
                  {result.snippet && <span className="muted">{result.snippet}</span>}
                </span>
                <span className="score">{result.score.toFixed(2)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
