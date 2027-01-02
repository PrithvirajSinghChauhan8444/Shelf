import { Mic, MicOff, Search, SlidersHorizontal, Sparkles, Volume2, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { fileName, formatShortDate } from "../../lib/format";
import { useMediaQuery } from "../../lib/useMediaQuery";
import { useWorkspace } from "../../state/WorkspaceContext";
import type { FileSummary, FileType, SearchMode, SearchResult, TagRecord } from "../../types";
import { Dropdown } from "../ui/Dropdown";
import { EmptyState } from "../ui/EmptyState";
import { FileHoverCard, useFileHoverCard } from "../ui/FileHoverCard";
import { KindBadge } from "../ui/KindBadge";
import { LazyThumbnail } from "../ui/LazyThumbnail";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Skeleton, SkeletonLines } from "../ui/Skeleton";
import { Spinner } from "../ui/Spinner";
import { Tooltip } from "../ui/Tooltip";

interface SearchViewProps {
  query: string;
  mode: SearchMode;
  busy: boolean;
  results: SearchResult[] | null;
  answer?: string;
  citations?: number[];
  files: FileSummary[];
  tags: TagRecord[];
  onQueryChange: (value: string) => void;
  onModeChange: (mode: SearchMode) => void;
  onSubmitSearch: (explicitQuery?: string) => void;
  onSelectFile: (fileId: number) => void;
  onOpenPreview: (fileId: number) => void;
}

type ScopeFilter = "all" | FileType;
type DateRange = "any" | "7d" | "30d" | "year";

const SCOPES: ScopeFilter[] = ["all", "image", "video", "document", "audio", "other"];
const DATE_RANGES: DateRange[] = ["any", "7d", "30d", "year"];

function isValidScope(value: string | null): value is ScopeFilter {
  return value !== null && (SCOPES as string[]).includes(value);
}

function isValidDateRange(value: string | null): value is DateRange {
  return value !== null && (DATE_RANGES as string[]).includes(value);
}

function isWithinDateRange(capturedAt: string | undefined, range: DateRange): boolean {
  if (range === "any") return true;
  if (!capturedAt) return false;
  const timestamp = Date.parse(capturedAt);
  if (Number.isNaN(timestamp)) return false;
  const now = Date.now();
  const dayMs = 86_400_000;
  if (range === "7d") return now - timestamp <= 7 * dayMs;
  if (range === "30d") return now - timestamp <= 30 * dayMs;
  return new Date(timestamp).getFullYear() === new Date(now).getFullYear();
}

function SearchResultSkeleton() {
  return (
    <div className="search-skeleton-list" role="status" aria-busy="true" aria-label="Searching files">
      {Array.from({ length: 4 }).map((_, index) => (
        <div className="skeleton-result-card" key={index} aria-hidden="true">
          <Skeleton width={76} height={58} radius="var(--r-md)" />
          <div className="skeleton-result-copy">
            <Skeleton width="48%" height={12} />
            <SkeletonLines lines={2} />
          </div>
        </div>
      ))}
      <span className="sr-only">Searching your shelf…</span>
    </div>
  );
}

export function SearchView({
  query,
  mode,
  busy,
  results,
  answer,
  citations = [],
  files,
  tags,
  onQueryChange,
  onModeChange,
  onSubmitSearch,
  onSelectFile,
  onOpenPreview,
}: SearchViewProps) {
  const { query: urlQuery, lastNavigationSource, navigationSeq, updateQueryParams } = useWorkspace();
  const isMobile = useMediaQuery("(max-width: 820px)");
  const [scope, setScope] = useState<ScopeFilter>(() =>
    isValidScope(urlQuery.scope ?? null) ? (urlQuery.scope as ScopeFilter) : "all",
  );
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    isValidDateRange(urlQuery.date ?? null) ? (urlQuery.date as DateRange) : "any",
  );
  const [facetsOpen, setFacetsOpen] = useState(() => urlQuery.facets !== "off");
  const [activeTag, setActiveTag] = useState<string | null>(() => urlQuery.tag ?? null);
  const [localOnly, setLocalOnly] = useState(() => urlQuery.local === "1");
  const [voiceActive, setVoiceActive] = useState(false);
  const [speakAnswer, setSpeakAnswer] = useState(false);
  const { hover, showHover, hideHover } = useFileHoverCard(260);

  useEffect(() => {
    if (lastNavigationSource === "replace") return;
    setScope(isValidScope(urlQuery.scope ?? null) ? (urlQuery.scope as ScopeFilter) : "all");
    setDateRange(isValidDateRange(urlQuery.date ?? null) ? (urlQuery.date as DateRange) : "any");
    setFacetsOpen(urlQuery.facets !== "off");
    setActiveTag(urlQuery.tag ?? null);
    setLocalOnly(urlQuery.local === "1");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigationSeq, lastNavigationSource]);

  useEffect(() => {
    updateQueryParams(
      {
        scope: scope === "all" ? null : scope,
        date: dateRange === "any" ? null : dateRange,
        local: localOnly ? "1" : null,
        tag: activeTag,
        facets: facetsOpen ? null : "off",
      },
      { replace: false },
    );
  }, [activeTag, dateRange, facetsOpen, localOnly, scope, updateQueryParams]);


  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmitSearch();
  };

  const fileMap = useMemo(() => new Map(files.map((item) => [item.id, item])), [files]);

  const displayedResults = useMemo(() => {
    const base = results ?? [];
    return base.filter((hit) => {
      if (scope !== "all" && hit.file_type !== scope) return false;
      const meta = fileMap.get(hit.file_id);
      if (localOnly && meta?.privacy === "cloud_allowed") return false;
      if (activeTag && !(meta?.tags ?? []).includes(activeTag)) return false;
      if (!isWithinDateRange(meta?.captured_at, dateRange)) return false;
      return true;
    });
  }, [activeTag, dateRange, fileMap, localOnly, results, scope]);

  const countsByType = useMemo(() => {
    const map: Record<ScopeFilter, number> = {
      all: files.length,
      image: 0,
      video: 0,
      document: 0,
      audio: 0,
      other: 0,
    };
    for (const file of files) map[file.file_type] += 1;
    return map;
  }, [files]);

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const file of files) {
      for (const tag of file.tags ?? []) map.set(tag, (map.get(tag) ?? 0) + 1);
    }
    return tags.map((tag) => ({ ...tag, count: map.get(tag.name) ?? tag.count }));
  }, [files, tags]);

  const suggestions = [
    "sunset coast photos",
    "Shelf architecture Redis Streams",
    "resume 2026",
    "voice note about neutral cards",
  ];

  const activeChips: Array<{ id: string; label: string; onRemove: () => void }> = [];
  if (scope !== "all") {
    activeChips.push({ id: "scope", label: `Type: ${scope}`, onRemove: () => setScope("all") });
  }
  if (dateRange !== "any") {
    activeChips.push({ id: "date", label: `Date: ${dateRange}`, onRemove: () => setDateRange("any") });
  }
  if (localOnly) {
    activeChips.push({ id: "local", label: "Strictly local-only", onRemove: () => setLocalOnly(false) });
  }
  if (activeTag) {
    activeChips.push({ id: "tag", label: `Tag: #${activeTag}`, onRemove: () => setActiveTag(null) });
  }

  const clearAllFilters = () => {
    setScope("all");
    setDateRange("any");
    setLocalOnly(false);
    setActiveTag(null);
  };

  const currentYear = new Date().getFullYear();

  return (
    <div className="view-stack">
      <div className="section-head">
        <div>
          <h1>Search & Ask</h1>
          <p className="muted" style={{ fontSize: "0.84375rem" }}>
            Hybrid full-text (SQLite FTS5) and semantic vector retrieval (LanceDB) across watched folders.
            Results refresh as you type; stale responses are cancelled automatically.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--sm pressable"
          aria-expanded={facetsOpen}
          aria-controls="search-facet-rail"
          onClick={() => setFacetsOpen((open) => !open)}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          {facetsOpen ? "Hide filters" : "Show filters"}
        </button>
      </div>

      {/* Scoped Floating Search Composer */}
      <form className="search-composer" onSubmit={handleSubmit} role="search">
        <Dropdown
          pill
          ariaLabel="Search file scope"
          value={scope}
          onChange={setScope}
          options={[
            { value: "all", label: "All", count: countsByType.all },
            { value: "image", label: "Photos", count: countsByType.image },
            { value: "document", label: "Docs", count: countsByType.document },
            { value: "video", label: "Videos", count: countsByType.video },
            { value: "audio", label: "Audio", count: countsByType.audio },
          ]}
        />

        <Search size={16} style={{ color: "var(--ink-muted)", marginLeft: 4 }} aria-hidden="true" />
        <input
          type="search"
          className="search-composer-input"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search content, EXIF, filename, or ask a question…"
          aria-label="Search library"
          autoComplete="off"
        />
        {busy && <Spinner size={13} label="Searching" />}

        {query && (
          <button
            type="button"
            className="btn btn--icon-sm btn--ghost pressable"
            aria-label="Clear search"
            onClick={() => onQueryChange("")}
          >
            <X size={14} />
          </button>
        )}

        <SegmentedControl
          id="search-mode-capsule"
          ariaLabel="Search mode"
          value={mode}
          onChange={onModeChange}
          options={[
            { value: "hybrid", label: "Hybrid" },
            { value: "text", label: "Text" },
            { value: "semantic", label: "Semantic" },
          ]}
        />

        <Tooltip content={voiceActive ? "Stop voice query (STT)" : "Search by voice (STT endpoint)"}>
          <button
            type="button"
            className={`btn btn--icon pressable${voiceActive ? " btn--danger" : ""}`}
            aria-label="Voice search"
            aria-pressed={voiceActive}
            onClick={() => setVoiceActive((prev) => !prev)}
          >
            {voiceActive ? <MicOff size={15} /> : <Mic size={15} />}
          </button>
        </Tooltip>

        <button type="submit" className="btn btn--primary pressable" disabled={busy}>
          {busy ? <Spinner size={12} label="Searching" /> : null}
          {busy ? "Searching…" : "Search"}
        </button>
      </form>

      {voiceActive && (
        <div className="insight-strip">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.8125rem" }}>
            <span className="signal-dot alive-dot" style={{ color: "var(--risk)" }} />
            Voice capture ready — connects to Python <code className="mono">/v1/voice/transcribe</code> when STT is enabled.
          </span>
          <button
            type="button"
            className="btn btn--sm btn--ghost pressable"
            onClick={() => {
              onQueryChange("sunset coast photos");
              setVoiceActive(false);
            }}
          >
            Use sample query
          </button>
        </div>
      )}

      {/* Quick prompt chips when empty */}
      {results === null && !busy && (
        <div className="toolbar-cluster">
          <span className="label-sm">Try:</span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="filter-pill pressable"
              onClick={() => {
                onQueryChange(suggestion);
                onSubmitSearch(suggestion);
              }}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {facetsOpen && isMobile && (
        <button
          type="button"
          className="search-facets-backdrop"
          aria-label="Close search filters"
          onClick={() => setFacetsOpen(false)}
        />
      )}

      {/* Results Layout with Collapsible Faceted Filter Column / Mobile Drawer */}
      <div className="search-layout" style={facetsOpen ? undefined : { gridTemplateColumns: "1fr" }}>
        {facetsOpen && (
          <aside
            id="search-facet-rail"
            className={`facet-rail${isMobile ? " facet-rail--drawer" : ""}`}
            aria-label="Search filters"
          >
            {isMobile && (
              <div className="facet-drawer-head">
                <span className="label-sm">Filters</span>
                <button
                  type="button"
                  className="btn btn--icon-sm btn--ghost pressable"
                  aria-label="Close filters"
                  onClick={() => setFacetsOpen(false)}
                >
                  <X size={14} />
                </button>
              </div>
            )}
            <div className="facet-group">
              <span className="label-sm">File type</span>
              {(
                [
                  ["all", "All types"],
                  ["image", "Photos"],
                  ["document", "Documents"],
                  ["video", "Videos"],
                  ["audio", "Audio"],
                ] as Array<[ScopeFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`facet-item pressable${scope === key ? " facet-item--active" : ""}`}
                  aria-pressed={scope === key}
                  onClick={() => setScope(key)}
                >
                  <span>{label}</span>
                  <span className="count-chip">{countsByType[key]}</span>
                </button>
              ))}
            </div>

            <div className="facet-group" style={{ paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
              <span className="label-sm">Date range</span>
              <Dropdown
                ariaLabel="Filter by date range"
                value={dateRange}
                onChange={setDateRange}
                options={[
                  { value: "any", label: "Any time" },
                  { value: "7d", label: "Last 7 days" },
                  { value: "30d", label: "Last 30 days" },
                  { value: "year", label: `This year (${currentYear})` },
                ]}
              />
            </div>

            <div className="facet-group" style={{ paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
              <span className="label-sm">Privacy boundary</span>
              <button
                type="button"
                className={`facet-item pressable${localOnly ? " facet-item--active" : ""}`}
                aria-pressed={localOnly}
                onClick={() => setLocalOnly((prev) => !prev)}
              >
                <span>Strictly local-only</span>
                <span className="count-chip">{localOnly ? "On" : "Off"}</span>
              </button>
            </div>

            <div className="facet-group" style={{ paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
              <span className="label-sm">Tags</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {tagCounts.slice(0, 8).map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className={`filter-pill pressable${activeTag === tag.name ? " filter-pill--active" : ""}`}
                    style={{ height: 25, padding: "0 9px", fontSize: "0.72rem" }}
                    aria-pressed={activeTag === tag.name}
                    onClick={() => setActiveTag((prev) => (prev === tag.name ? null : tag.name))}
                  >
                    {tag.name}
                    <span className="tabular" style={{ opacity: 0.7, fontSize: "0.66rem" }}>
                      {tag.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
          {activeChips.length > 0 && (
            <div className="active-filter-row" role="group" aria-label="Active search filters">
              {activeChips.map((chip) => (
                <span key={chip.id} className="filter-chip">
                  <span className="truncate">{chip.label}</span>
                  <button
                    type="button"
                    className="filter-chip-remove pressable"
                    aria-label={`Remove ${chip.label}`}
                    onClick={chip.onRemove}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </span>
              ))}
              <button type="button" className="btn btn--sm btn--ghost pressable" onClick={clearAllFilters}>
                Clear all
              </button>
            </div>
          )}

          {answer && (
            <section className="ai-answer-card" aria-label="Synthesized answer">
              <div className="section-head">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 600 }}>
                  <Sparkles size={14} style={{ color: "var(--focus-accent)" }} aria-hidden="true" />
                  Direct answer
                </span>
                <Tooltip content="Read answer aloud (TTS endpoint)">
                  <button
                    type="button"
                    className={`btn btn--sm pressable${speakAnswer ? " btn--primary" : ""}`}
                    aria-pressed={speakAnswer}
                    onClick={() => setSpeakAnswer((prev) => !prev)}
                  >
                    <Volume2 size={13} aria-hidden="true" />
                    {speakAnswer ? "Audio ready" : "Listen"}
                  </button>
                </Tooltip>
              </div>
              <p className="ai-answer-body">{answer}</p>
              {citations.length > 0 && (
                <div className="toolbar-cluster">
                  <span className="label-sm">Sources:</span>
                  {citations.map((id) => {
                    const cited = fileMap.get(id);
                    if (!cited) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        className="filter-pill pressable"
                        style={{ height: 26, fontSize: "0.72rem" }}
                        onClick={() => onOpenPreview(id)}
                      >
                        <KindBadge kind={cited.file_type} size="sm" />
                        <span>{fileName(cited.path)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {results === null && busy ? (
            <SearchResultSkeleton />
          ) : results === null ? (
            <EmptyState
              icon={<KindBadge kind="link" size="lg" />}
              title="Ask anything across your shelf"
              description="Find photos by visual description, jump to paragraphs inside PDFs, recall voice memos, or curate summaries across multiple files without opening them one by one."
            />
          ) : displayedResults.length === 0 ? (
            <EmptyState
              title="No matches returned"
              description={
                activeChips.length > 0
                  ? "No results match the active filters. Clear or adjust them to widen the search."
                  : "No indexed files match this query yet. Try broader terms, another search mode, or clear the search."
              }
              actions={[
                ...(activeChips.length > 0
                  ? [{ label: "Clear filters", onClick: clearAllFilters, primary: true }]
                  : []),
                ...(query.trim()
                  ? [{ label: "Clear search", onClick: () => onQueryChange(""), primary: activeChips.length === 0 }]
                  : []),
              ]}
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="section-head">
                <span className="label-sm tabular">
                  {displayedResults.length} {displayedResults.length === 1 ? "result" : "results"} · mode: {mode}
                </span>
              </div>
              {displayedResults.map((hit) => {
                const file = fileMap.get(hit.file_id);
                return (
                  <button
                    key={`${hit.file_id}-${hit.path}`}
                    type="button"
                    className="result-card pressable-tile"
                    onPointerEnter={(event) => file && showHover(file, event.currentTarget)}
                    onPointerLeave={hideHover}
                    onClick={() => {
                      hideHover();
                      onSelectFile(hit.file_id);
                      onOpenPreview(hit.file_id);
                    }}
                  >
                    <div className="result-thumb">
                      {file ? (
                        <LazyThumbnail file={file} alt="" fill />
                      ) : (
                        <KindBadge kind={hit.file_type} size="md" />
                      )}
                    </div>
                    <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <KindBadge kind={hit.file_type} size="sm" />
                        <span className="truncate" style={{ fontWeight: 600 }}>
                          {fileName(hit.path)}
                        </span>
                        {hit.matched_field && (
                          <span className="ext-chip">{hit.matched_field}</span>
                        )}
                      </div>
                      <p className="secondary" style={{ fontSize: "0.8125rem" }}>
                        {hit.snippet}
                      </p>
                      <span className="mono muted truncate">
                        {hit.path} {file?.captured_at ? `· ${formatShortDate(file.captured_at)}` : ""}
                      </span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                      <span className="signal-pill signal-pill--safe tabular">
                        {Math.round(hit.score * 100)}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <FileHoverCard hover={hover} />
    </div>
  );
}
