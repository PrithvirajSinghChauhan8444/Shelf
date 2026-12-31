import { Mic, MicOff, Search, SlidersHorizontal, Sparkles, Volume2, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { fileName, formatShortDate } from "../../lib/format";
import type { FileSummary, FileType, SearchMode, SearchResult, TagRecord } from "../../types";
import { Dropdown } from "../ui/Dropdown";
import { FileHoverCard, useFileHoverCard } from "../ui/FileHoverCard";
import { KindBadge } from "../ui/KindBadge";
import { SegmentedControl } from "../ui/SegmentedControl";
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
  const [scope, setScope] = useState<ScopeFilter>("all");
  const [dateRange, setDateRange] = useState<DateRange>("any");
  const [facetsOpen, setFacetsOpen] = useState(true);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [localOnly, setLocalOnly] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [speakAnswer, setSpeakAnswer] = useState(false);
  const { hover, showHover, hideHover } = useFileHoverCard(260);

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
      return true;
    });
  }, [activeTag, fileMap, localOnly, results, scope]);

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

  const suggestions = [
    "sunset coast photos",
    "Shelf architecture Redis Streams",
    "resume 2026",
    "voice note about neutral cards",
  ];

  return (
    <div className="view-stack">
      <div className="section-head">
        <div>
          <h1>Search & Ask</h1>
          <p className="muted" style={{ fontSize: "0.84375rem" }}>
            Hybrid full-text (SQLite FTS5) and semantic vector retrieval (LanceDB) across watched folders.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--sm pressable"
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
      {results === null && (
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

      {/* Results Layout with Collapsible Faceted Filter Column */}
      <div className="search-layout" style={facetsOpen ? undefined : { gridTemplateColumns: "1fr" }}>
        {facetsOpen && (
          <aside className="facet-rail" aria-label="Search filters">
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
                  { value: "year", label: "This year (2026)" },
                ]}
              />
            </div>

            <div className="facet-group" style={{ paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
              <span className="label-sm">Privacy boundary</span>
              <button
                type="button"
                className={`facet-item pressable${localOnly ? " facet-item--active" : ""}`}
                onClick={() => setLocalOnly((prev) => !prev)}
              >
                <span>Strictly local-only</span>
                <span className="count-chip">{localOnly ? "On" : "Off"}</span>
              </button>
            </div>

            <div className="facet-group" style={{ paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
              <span className="label-sm">Tags</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {tags.slice(0, 8).map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className={`filter-pill pressable${activeTag === tag.name ? " filter-pill--active" : ""}`}
                    style={{ height: 25, padding: "0 9px", fontSize: "0.72rem" }}
                    onClick={() => setActiveTag((prev) => (prev === tag.name ? null : tag.name))}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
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

          {results === null ? (
            <div className="empty-card">
              <KindBadge kind="link" size="lg" />
              <h3>Ask anything across your shelf</h3>
              <p>
                Find photos by visual description, jump to paragraphs inside PDFs, recall voice memos,
                or curate summaries across multiple files without opening them one by one.
              </p>
            </div>
          ) : displayedResults.length === 0 ? (
            <div className="empty-card">
              <h3>No matches returned</h3>
              <p>
                Either no indexed files match your current filters, or the orchestration search endpoint
                is still running in scaffold mode.
              </p>
            </div>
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
                      {file?.thumbnail_url ? (
                        <img src={file.thumbnail_url} alt="" loading="lazy" />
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
