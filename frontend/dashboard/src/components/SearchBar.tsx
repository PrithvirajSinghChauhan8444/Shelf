import type { FormEvent } from "react";
import type { SearchMode } from "../types";

interface SearchBarProps {
  query: string;
  mode: SearchMode;
  busy: boolean;
  onQueryChange: (value: string) => void;
  onModeChange: (mode: SearchMode) => void;
  onSearch: () => void;
  onClear: () => void;
}

export function SearchBar({
  query,
  mode,
  busy,
  onQueryChange,
  onModeChange,
  onSearch,
  onClear,
}: SearchBarProps) {
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch();
  }

  return (
    <form className="search-bar" onSubmit={submitSearch} role="search">
      <label className="sr-only" htmlFor="library-search">
        Search your library
      </label>
      <input
        id="library-search"
        type="search"
        value={query}
        placeholder="Search by content, name, or meaning…"
        onChange={(event) => onQueryChange(event.target.value)}
        autoComplete="off"
      />
      <label className="sr-only" htmlFor="search-mode">
        Search mode
      </label>
      <select
        id="search-mode"
        value={mode}
        onChange={(event) => onModeChange(event.target.value as SearchMode)}
      >
        <option value="hybrid">Hybrid</option>
        <option value="semantic">Semantic</option>
        <option value="text">Text</option>
      </select>
      <button type="submit" className="button button--primary" disabled={busy}>
        {busy ? "Searching…" : "Search"}
      </button>
      {query && (
        <button type="button" className="button button--ghost" onClick={onClear}>
          Clear
        </button>
      )}
    </form>
  );
}
