import { useCallback, useEffect, useState } from "react";
import { FileBrowser } from "./components/FileBrowser";
import { FileDetails } from "./components/FileDetails";
import { SearchBar } from "./components/SearchBar";
import { SearchResults } from "./components/SearchResults";
import { StatusBadge, type ConnectionState } from "./components/StatusBadge";
import { Timeline } from "./components/Timeline";
import {
  fetchFile,
  fetchFiles,
  fetchStatus,
  regenerateThumbnail,
  searchFiles,
} from "./lib/api";
import type {
  FileDetails as FileDetailsModel,
  FileSummary,
  SearchMode,
  SearchResult,
  ServiceStatus,
} from "./types";

type ViewMode = "browser" | "timeline";

export default function App() {
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [files, setFiles] = useState<FileSummary[]>([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filesError, setFilesError] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>("browser");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMode, setSearchMode] = useState<SearchMode>("hybrid");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [searchTotal, setSearchTotal] = useState(0);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<FileDetailsModel | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchStatus()
      .then((nextStatus) => {
        if (cancelled) return;
        setStatus(nextStatus);
        setConnection("online");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setConnection("offline");
        setFilesError(reason instanceof Error ? reason.message : "Orchestration API is unreachable");
      });

    fetchFiles()
      .then((response) => {
        if (!cancelled) setFiles(response.files);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setFilesError(reason instanceof Error ? reason.message : "Unable to load files");
        }
      })
      .finally(() => {
        if (!cancelled) setFilesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selectedId === null) {
      setSelectedFile(null);
      setDetailsError(null);
      return;
    }

    let cancelled = false;
    setDetailsLoading(true);
    setDetailsError(null);
    setActionNotice(null);

    fetchFile(selectedId)
      .then((response) => {
        if (!cancelled) setSelectedFile(response.file);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setSelectedFile(null);
          setDetailsError(
            reason instanceof Error ? reason.message : "Unable to load file details",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setDetailsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const runSearch = useCallback(async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(null);
      setSearchTotal(0);
      return;
    }

    setSearching(true);
    try {
      const response = await searchFiles(trimmed, 20, searchMode);
      setSearchResults(response.results);
      setSearchTotal(response.total);
    } catch (reason: unknown) {
      setSearchResults([]);
      setSearchTotal(0);
      setFilesError(reason instanceof Error ? reason.message : "Search failed");
    } finally {
      setSearching(false);
    }
  }, [searchMode, searchQuery]);

  function clearSearch() {
    setSearchQuery("");
    setSearchResults(null);
    setSearchTotal(0);
  }

  async function requestThumbnailRegeneration() {
    if (selectedId === null) return;
    setRegenerating(true);
    setActionNotice(null);
    try {
      const response = await regenerateThumbnail(selectedId);
      setActionNotice(`Thumbnail job queued: ${response.job_id}`);
    } catch (reason: unknown) {
      setActionNotice(reason instanceof Error ? reason.message : "Regeneration request failed");
    } finally {
      setRegenerating(false);
    }
  }

  const selectedSummary = files.find((file) => file.id === selectedId) ?? null;

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Local-first library</p>
          <h1>Local Photos</h1>
        </div>
        <StatusBadge
          state={connection}
          detail={status ? `phase ${status.phase} · ${status.status}` : undefined}
        />
      </header>

      <SearchBar
        query={searchQuery}
        mode={searchMode}
        busy={searching}
        onQueryChange={setSearchQuery}
        onModeChange={setSearchMode}
        onSearch={runSearch}
        onClear={clearSearch}
      />

      {searchResults !== null && (
        <SearchResults
          query={searchQuery.trim()}
          results={searchResults}
          total={searchTotal}
          onSelect={setSelectedId}
        />
      )}

      <div className="workspace">
        <div className="workspace-main">
          <div className="view-switch" role="tablist" aria-label="Library view">
            <button
              type="button"
              role="tab"
              aria-selected={view === "browser"}
              className={`view-tab${view === "browser" ? " view-tab--active" : ""}`}
              onClick={() => setView("browser")}
            >
              Browser
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "timeline"}
              className={`view-tab${view === "timeline" ? " view-tab--active" : ""}`}
              onClick={() => setView("timeline")}
            >
              Timeline
            </button>
          </div>

          {view === "browser" ? (
            <FileBrowser
              files={files}
              loading={filesLoading}
              error={filesError}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          ) : (
            <Timeline files={files} selectedId={selectedId} onSelect={setSelectedId} />
          )}
        </div>

        <FileDetails
          summary={selectedSummary}
          file={selectedFile}
          loading={detailsLoading}
          error={detailsError}
          actionNotice={actionNotice}
          regenerating={regenerating}
          onRegenerateThumbnail={requestThumbnailRegeneration}
        />
      </div>
    </main>
  );
}
