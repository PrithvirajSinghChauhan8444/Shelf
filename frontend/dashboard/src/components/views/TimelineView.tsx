import { CalendarDays, ChevronLeft, ChevronRight, Grid3x3, List, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { fileName, formatBytes, formatDayHeading, formatShortTime } from "../../lib/format";
import type { PendingDeleteEntry } from "../../lib/usePendingDeletes";
import { useWorkspace } from "../../state/WorkspaceContext";
import { useScrollRestoration } from "../../lib/useScrollRestoration";
import type { FileSummary, FileType } from "../../types";
import { EmptyState } from "../ui/EmptyState";
import { FileHoverCard, useFileHoverCard } from "../ui/FileHoverCard";
import { KindBadge } from "../ui/KindBadge";
import { LazyThumbnail } from "../ui/LazyThumbnail";
import { PendingDeleteMosaic } from "../ui/PendingDeleteMosaic";
import { Skeleton, SkeletonTimeline } from "../ui/Skeleton";
import { PendingDeleteOverlay } from "../ui/PendingDeleteOverlay";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Tooltip } from "../ui/Tooltip";

interface TimelineViewProps {
  files: FileSummary[];
  selectedId: number | null;
  pendingFileDeletes: Record<number, PendingDeleteEntry>;
  onSelectFile: (fileId: number) => void;
  onOpenPreview: (fileId: number) => void;
  onUndoFileDelete: (fileId: number) => void;
  isTransitioning?: boolean;
  loading?: boolean;
}

const KIND_COLOR: Record<FileType, string> = {
  image: "var(--kind-photo)",
  video: "var(--kind-video)",
  document: "var(--kind-document)",
  audio: "var(--kind-audio)",
  other: "var(--kind-other)",
};

const DOW = ["S", "M", "T", "W", "T", "F", "S"];
const DOW_FULL = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatCompactDate(dayKey: string): string {
  if (!dayKey || dayKey === "Undated") return "Undated";
  const date = new Date(`${dayKey}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return dayKey;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function TimelineView({
  files,
  selectedId,
  pendingFileDeletes,
  onSelectFile,
  onOpenPreview,
  onUndoFileDelete,
  isTransitioning = false,
  loading = false,
}: TimelineViewProps) {
  const { query, lastNavigationSource, navigationSeq, updateQueryParams } = useWorkspace();
  const initialMode = query.mode === "feed" || query.mode === "dense" || query.mode === "month" ? query.mode : "dense";
  const initialType = query.type === "image" || query.type === "video" || query.type === "document" || query.type === "audio" ? query.type : "all";
  const [mode, setMode] = useState<"feed" | "dense" | "month">(initialMode);
  const [rangeWeeks, setRangeWeeks] = useState<"16" | "26">("16");
  const [monthCursor, setMonthCursor] = useState(() => new Date(2026, 11, 1));
  const [focusedDay, setFocusedDay] = useState<string | null>(null);
  const [hoveredHeatDay, setHoveredHeatDay] = useState<string | null>(null);
  const [filteredDay, setFilteredDay] = useState<string | null>(() => query.day ?? null);
  const [visibleDays, setVisibleDays] = useState<string[]>([]);
  const [activeScrollDay, setActiveScrollDay] = useState<string | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const [typeFilter, setTypeFilter] = useState<"all" | FileType>(initialType);
  const [visibleDayLimit, setVisibleDayLimit] = useState(14);

  // Dated scrollbar live state (0..1 normalized scroll position + magnetic detent)
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [snappedDay, setSnappedDay] = useState<string | null>(null);
  const [tickPositions, setTickPositions] = useState<Array<{ day: string; pct: number }>>([]);
  const [snapBump, setSnapBump] = useState(false);

  const feedScrollRef = useRef<HTMLDivElement>(null);
  useScrollRestoration(feedScrollRef, "timeline-feed", mode !== "month");
  const trackRef = useRef<HTMLDivElement>(null);
  const denseTileRefs = useRef<Map<string, HTMLElement>>(new Map());
  const sectionRefs = useRef<Map<string, HTMLElement>>(new Map());
  const heatCellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const heatRailRef = useRef<HTMLDivElement>(null);
  const scrollIdleTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const snappedTickRef = useRef<{ day: string; pct: number } | null>(null);
  const snapBumpTimerRef = useRef<number | null>(null);

  const { hover, showHover, hideHover } = useFileHoverCard(260);

  useEffect(() => {
    if (lastNavigationSource === "replace") return;
    const nextMode = query.mode === "feed" || query.mode === "dense" || query.mode === "month" ? query.mode : "dense";
    const nextType = query.type === "image" || query.type === "video" || query.type === "document" || query.type === "audio" ? query.type : "all";
    setMode(nextMode);
    setTypeFilter(nextType);
    setFilteredDay(query.day ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigationSeq, lastNavigationSource]);

  useEffect(() => {
    updateQueryParams(
      {
        mode: mode === "dense" ? null : mode,
        type: typeFilter === "all" ? null : typeFilter,
        day: filteredDay,
      },
      { replace: false },
    );
  }, [filteredDay, mode, typeFilter, updateQueryParams]);

  useEffect(() => {
    setVisibleDayLimit(14);
  }, [typeFilter, filteredDay]);

  const todayDate = useMemo(() => new Date(2026, 11, 31), []);
  const todayKey = toLocalDayKey(todayDate);

  const dayBuckets = useMemo(() => {
    const map = new Map<string, FileSummary[]>();
    for (const file of files) {
      if (typeFilter !== "all" && file.file_type !== typeFilter) continue;
      const day = file.captured_at ? file.captured_at.slice(0, 10) : "Undated";
      const bucket = map.get(day) ?? [];
      bucket.push(file);
      map.set(day, bucket);
    }
    return map;
  }, [files, typeFilter]);

  const maxDayCount = useMemo(() => {
    let max = 1;
    for (const [day, list] of dayBuckets) {
      if (day !== "Undated" && list.length > max) max = list.length;
    }
    return max;
  }, [dayBuckets]);

  const groupedDays = useMemo(() => {
    const entries = [...dayBuckets.entries()].sort(([a], [b]) => b.localeCompare(a));
    if (filteredDay) return entries.filter(([day]) => day === filteredDay);
    return entries;
  }, [dayBuckets, filteredDay]);

  const flatChronological = useMemo(() => {
    const out: FileSummary[] = [];
    for (const [, list] of groupedDays) {
      for (const file of list) out.push(file);
    }
    return out;
  }, [groupedDays]);

  const paginatedDays = useMemo(() => groupedDays.slice(0, visibleDayLimit), [groupedDays, visibleDayLimit]);
  const visibleChronological = useMemo(() => {
    const out: FileSummary[] = [];
    for (const [, list] of paginatedDays) {
      for (const file of list) out.push(file);
    }
    return out;
  }, [paginatedDays]);
  const remainingDays = Math.max(0, groupedDays.length - paginatedDays.length);

  const verticalRows = useMemo(() => {
    const weekCount = rangeWeeks === "26" ? 26 : 16;
    const end = new Date(todayDate);
    end.setDate(end.getDate() + (6 - end.getDay()));

    const rows: Array<{
      weekKey: string;
      monthHeading?: string;
      days: Array<{
        key: string;
        label: string;
        count: number;
        future: boolean;
        level: 0 | 1 | 2 | 3 | 4;
      }>;
    }> = [];

    let prevMonthTag = "";
    for (let w = 0; w < weekCount; w += 1) {
      const weekEnd = new Date(end);
      weekEnd.setDate(end.getDate() - w * 7);
      const weekStart = new Date(weekEnd);
      weekStart.setDate(weekEnd.getDate() - 6);

      const labelDate = weekEnd > todayDate ? todayDate : weekEnd;
      const monthTag = labelDate.toLocaleDateString("en-US", { month: "short", year: "numeric" });
      const monthHeading = monthTag !== prevMonthTag ? monthTag : undefined;
      prevMonthTag = monthTag;

      const days: (typeof rows)[number]["days"] = [];
      for (let d = 0; d < 7; d += 1) {
        const cur = new Date(weekStart);
        cur.setDate(weekStart.getDate() + d);
        const key = toLocalDayKey(cur);
        const count = dayBuckets.get(key)?.length ?? 0;
        const future = cur > todayDate;
        const ratio = count / maxDayCount;
        const level: 0 | 1 | 2 | 3 | 4 =
          count === 0 ? 0 : ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 3 : 4;
        const label = cur.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        days.push({ key, label, count, future, level });
      }
      rows.push({ weekKey: toLocalDayKey(weekStart), monthHeading, days });
    }
    return rows;
  }, [dayBuckets, maxDayCount, rangeWeeks, todayDate]);

  // Measure section offset ticks for the dated scrollbar
  const measureTicks = useCallback(() => {
    const scroller = feedScrollRef.current;
    if (!scroller) return;
    const total = scroller.scrollHeight;
    if (total <= 0) {
      setTickPositions([]);
      return;
    }
    const ticks: Array<{ day: string; pct: number }> = [];
    const seen = new Set<string>();
    const map = mode === "dense" ? denseTileRefs.current : sectionRefs.current;
    for (const [day] of groupedDays) {
      const el = map.get(day);
      if (!el || seen.has(day)) continue;
      seen.add(day);
      ticks.push({ day, pct: Math.min(0.98, Math.max(0.01, el.offsetTop / total)) });
    }
    setTickPositions(ticks);
  }, [groupedDays, mode]);

  /**
   * Deterministic viewport geometry scan (replaces IntersectionObserver delta
   * counters so left-rail heatmap rings NEVER drift or get stuck when scrubbing).
   */
  const scrubbingRef = useRef(false);

  const syncVisibleFromGeometry = useCallback(() => {
    const scroller = feedScrollRef.current;
    if (!scroller || mode === "month") return;

    const sRect = scroller.getBoundingClientRect();
    const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
    const ratio = scroller.scrollHeight > scroller.clientHeight ? scroller.scrollTop / maxScroll : 0;
    if (!scrubbingRef.current) {
      setScrollProgress(Math.min(1, Math.max(0, ratio)));
    }

    // Focal horizontal band sits near the upper quarter of the visible wall
    const focusY = sRect.top + Math.min(120, sRect.height * 0.24);
    const visSet = new Set<string>();
    let bestDay: string | null = null;
    let bestDist = Infinity;

    const elements = scroller.querySelectorAll<HTMLElement>("[data-day]");
    elements.forEach((el) => {
      const day = el.dataset.day;
      if (!day) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom > sRect.top + 8 && rect.top < sRect.bottom - 8) {
        visSet.add(day);
        const centerY = rect.top + rect.height / 2;
        const dist = Math.abs(centerY - focusY);
        if (dist < bestDist) {
          bestDist = dist;
          bestDay = day;
        }
      }
    });

    const sorted = [...visSet].sort((a, b) => b.localeCompare(a));
    setVisibleDays(sorted);
    if (bestDay) setActiveScrollDay(bestDay);
  }, [mode]);

  useEffect(() => {
    if (mode === "month") {
      setVisibleDays([]);
      setActiveScrollDay(null);
      return;
    }
    const scroller = feedScrollRef.current;
    if (!scroller) return;

    const onScroll = () => {
      hideHover();
      setIsScrolling(true);
      if (scrollIdleTimerRef.current !== null) window.clearTimeout(scrollIdleTimerRef.current);
      scrollIdleTimerRef.current = window.setTimeout(() => {
        setIsScrolling(false);
        scrollIdleTimerRef.current = null;
      }, 620);

      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        syncVisibleFromGeometry();
      });
    };

    const onResize = () => {
      if (isTransitioning) return;
      measureTicks();
      syncVisibleFromGeometry();
    };

    const initialTimer = isTransitioning
      ? null
      : window.setTimeout(() => {
          measureTicks();
          syncVisibleFromGeometry();
        }, 40);

    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    return () => {
      if (initialTimer !== null) window.clearTimeout(initialTimer);
      if (scrollIdleTimerRef.current !== null) window.clearTimeout(scrollIdleTimerRef.current);
      if (snapBumpTimerRef.current !== null) window.clearTimeout(snapBumpTimerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [flatChronological.length, hideHover, isTransitioning, measureTicks, mode, syncVisibleFromGeometry, visibleDayLimit]);

  // Keep active day smoothly visible inside the left heatmap rail
  useEffect(() => {
    if (!activeScrollDay) return;
    const cell = heatCellRefs.current.get(activeScrollDay);
    const rail = heatRailRef.current;
    if (!cell || !rail) return;
    const cRect = cell.getBoundingClientRect();
    const rRect = rail.getBoundingClientRect();
    if (cRect.top < rRect.top + 88 || cRect.bottom > rRect.bottom - 36) {
      cell.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [activeScrollDay]);

  const triggerSnapBump = useCallback(() => {
    setSnapBump(true);
    if (snapBumpTimerRef.current !== null) window.clearTimeout(snapBumpTimerRef.current);
    snapBumpTimerRef.current = window.setTimeout(() => {
      setSnapBump(false);
      snapBumpTimerRef.current = null;
    }, 180);
  }, []);

  const scrollToDayInstant = useCallback(
    (dayKey: string, smooth = true) => {
      const scroller = feedScrollRef.current;
      const map = mode === "dense" ? denseTileRefs.current : sectionRefs.current;
      const target = map.get(dayKey);
      if (!scroller || !target) return;
      scroller.scrollTo({
        top: Math.max(0, target.offsetTop - 8),
        behavior: smooth ? "smooth" : "auto",
      });
    },
    [mode],
  );

  /**
   * Magnetic detent scrubbing:
   * - Holds onto the currently snapped date tick across small pointer jitter
   *   with subtle 0.2x rubber-band deflection so the lock feels physical.
   * - Once pointer motion breaks past the adaptive retention window, snaps
   *   fluently to the nearest next/previous date tick and pops its files.
   */
  const scrubToClientY = useCallback(
    (clientY: number, isInitialClick = false) => {
      const track = trackRef.current;
      const scroller = feedScrollRef.current;
      if (!track || !scroller) return;
      hideHover();

      const rect = track.getBoundingClientRect();
      const rawRatio = Math.min(1, Math.max(0, (clientY - rect.top) / Math.max(1, rect.height)));

      if (tickPositions.length === 0) {
        const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        scroller.scrollTop = rawRatio * maxScroll;
        syncVisibleFromGeometry();
        return;
      }

      // Compute nearest tick and an adaptive retention dead-zone
      let nearest = tickPositions[0];
      let nearestIdx = 0;
      let minDist = Math.abs(rawRatio - nearest.pct);
      for (let i = 1; i < tickPositions.length; i += 1) {
        const d = Math.abs(rawRatio - tickPositions[i].pct);
        if (d < minDist) {
          minDist = d;
          nearest = tickPositions[i];
          nearestIdx = i;
        }
      }

      const current = snappedTickRef.current;
      if (!isInitialClick && current) {
        const curIdx = tickPositions.findIndex((t) => t.day === current.day);
        const prevGap = curIdx > 0 ? Math.abs(current.pct - tickPositions[curIdx - 1].pct) : 0.08;
        const nextGap =
          curIdx >= 0 && curIdx < tickPositions.length - 1
            ? Math.abs(tickPositions[curIdx + 1].pct - current.pct)
            : 0.08;
        const dirGap = rawRatio < current.pct ? prevGap : nextGap;
        // Hold softly up to ~62% of the gap to the next date (clamped for tiny/huge gaps)
        const retention = Math.min(0.055, Math.max(0.018, dirGap * 0.62));
        const delta = rawRatio - current.pct;

        if (Math.abs(delta) < retention) {
          // Subtle rubber-band give while retained on the current date
          setScrollProgress(Math.min(1, Math.max(0, current.pct + delta * 0.2)));
          return;
        }
      }

      // Snap cleanly to the next/nearest date tick
      const targetTick = tickPositions[nearestIdx];
      const changed = snappedTickRef.current?.day !== targetTick.day;
      snappedTickRef.current = targetTick;
      setSnappedDay(targetTick.day);
      setActiveScrollDay(targetTick.day);
      setScrollProgress(targetTick.pct);
      if (changed) {
        triggerSnapBump();
        scrollToDayInstant(targetTick.day, true);
      }
    },
    [hideHover, scrollToDayInstant, syncVisibleFromGeometry, tickPositions, triggerSnapBump],
  );

  const onScrollbarPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubbingRef.current = true;
    setScrubbing(true);
    scrubToClientY(event.clientY, true);
  };

  const onScrollbarPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!scrubbing) return;
    scrubToClientY(event.clientY, false);
  };

  const onScrollbarPointerUp = () => {
    scrubbingRef.current = false;
    setScrubbing(false);
    // Settle handle cleanly onto the exact snapped tick position
    if (snappedTickRef.current) {
      setScrollProgress(snappedTickRef.current.pct);
    }
    snappedTickRef.current = null;
    window.setTimeout(() => setSnappedDay(null), 160);
  };

  const onScrollbarKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (tickPositions.length === 0) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const activeDay = snappedDay ?? activeScrollDay ?? tickPositions[0].day;
    const curIdx = Math.max(0, tickPositions.findIndex((t) => t.day === activeDay));
    const nextIdx =
      event.key === "ArrowDown"
        ? Math.min(tickPositions.length - 1, curIdx + 1)
        : Math.max(0, curIdx - 1);
    const nextTick = tickPositions[nextIdx];
    snappedTickRef.current = nextTick;
    setSnappedDay(nextTick.day);
    setActiveScrollDay(nextTick.day);
    setScrollProgress(nextTick.pct);
    triggerSnapBump();
    scrollToDayInstant(nextTick.day, true);
  };

  const jumpToDay = (dayKey: string, hasItems: boolean) => {
    if (!hasItems) return;
    setFocusedDay(dayKey);
    window.setTimeout(() => setFocusedDay((prev) => (prev === dayKey ? null : prev)), 1500);

    if (mode === "month") {
      setFilteredDay((prev) => (prev === dayKey ? null : dayKey));
      setMode("dense");
      return;
    }

    if (filteredDay && filteredDay !== dayKey) {
      setFilteredDay(null);
      window.setTimeout(() => {
        const scroller = feedScrollRef.current;
        const map = mode === "dense" ? denseTileRefs.current : sectionRefs.current;
        const target = map.get(dayKey);
        if (scroller && target) scroller.scrollTo({ top: Math.max(0, target.offsetTop - 8), behavior: "smooth" });
      }, 40);
      return;
    }

    const scroller = feedScrollRef.current;
    const map = mode === "dense" ? denseTileRefs.current : sectionRefs.current;
    const target = map.get(dayKey);
    if (scroller && target) {
      scroller.scrollTo({ top: Math.max(0, target.offsetTop - 8), behavior: "smooth" });
    }
  };

  const calendarCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevDays = new Date(year, month, 0).getDate();
    const cells: Array<{ key: string; label: number; inMonth: boolean }> = [];

    for (let i = firstDow - 1; i >= 0; i -= 1) {
      const prev = new Date(year, month - 1, prevDays - i);
      cells.push({ key: toLocalDayKey(prev), label: prev.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ key, label: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const next = new Date(year, month + 1, cells.length - (firstDow + daysInMonth) + 1);
      cells.push({ key: toLocalDayKey(next), label: next.getDate(), inMonth: false });
    }
    return cells;
  }, [monthCursor]);

  const primaryDay = snappedDay ?? activeScrollDay ?? visibleDays[0] ?? groupedDays[0]?.[0] ?? "";
  const activeHeadline = primaryDay
    ? formatDayHeading(primaryDay).replace(/^[A-Za-z]+,\s*/, "")
    : "All activity";
  const activeDayCount = primaryDay ? dayBuckets.get(primaryDay)?.length ?? 0 : 0;
  const monthLabel = monthCursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // Unified pop spotlight: works identically on heatmap hover, click, scrollbar scrub, AND scroll!
  const popDay =
    hoveredHeatDay ??
    focusedDay ??
    (scrubbing || isScrolling ? primaryDay : null);

  if (loading) {
    return (
      <div className="timeline-fixed-shell">
        <div className="timeline-top-bar">
          <div className="toolbar-cluster" style={{ gap: 12 }}>
            <Skeleton width={92} height={22} radius="var(--r-sm)" />
            <Skeleton width={220} height={28} radius="var(--r-pill)" />
          </div>
          <Skeleton width={188} height={30} radius="var(--r-pill)" />
        </div>
        <div className="timeline-split-locked">
          <SkeletonTimeline />
        </div>
      </div>
    );
  }

  return (
    <div className="timeline-fixed-shell">
      {/* SINGLE SLEEK TOP BAR (replaces double navbar + wasted subtitle) */}
      <div className="timeline-top-bar">
        <div className="toolbar-cluster" style={{ gap: 12 }}>
          <h1 style={{ fontSize: "1.125rem", whiteSpace: "nowrap" }}>Timeline</h1>
          <div className="toolbar-cluster" role="group" aria-label="Filter timeline by type" style={{ gap: 6 }}>
            {(
              [
                ["all", "All"],
                ["image", "Photos"],
                ["video", "Videos"],
                ["document", "Docs"],
                ["audio", "Audio"],
              ] as Array<["all" | FileType, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`filter-pill pressable${typeFilter === key ? " filter-pill--active" : ""}`}
                style={{ height: 28, padding: "0 11px", fontSize: "0.75rem" }}
                aria-pressed={typeFilter === key}
                onClick={() => setTypeFilter(key)}
              >
                {label}
              </button>
            ))}

            {filteredDay && (
              <button
                type="button"
                className="btn btn--sm btn--ghost pressable"
                onClick={() => setFilteredDay(null)}
              >
                <X size={12} aria-hidden="true" />
                {formatCompactDate(filteredDay)}
              </button>
            )}
          </div>
        </div>

        <SegmentedControl
          id="timeline-view-mode"
          ariaLabel="Timeline mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "dense", label: "Dense", icon: <Grid3x3 size={13} aria-hidden="true" /> },
            { value: "feed", label: "Grouped", icon: <List size={13} aria-hidden="true" /> },
            { value: "month", label: "Month", icon: <CalendarDays size={13} aria-hidden="true" /> },
          ]}
        />
      </div>

      {/* LOCKED SPLIT BODY: Left vertical heatmap fixed; ONLY files scroll */}
      <div className="timeline-split-locked">
        <aside
          ref={heatRailRef}
          className="vertical-heatmap shelf-scroll"
          aria-label="Vertical activity heatmap synced with visible documents"
        >
          <div className="vheat-header">
            <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              <span className="label-sm">{isScrolling || scrubbing ? "Scrolling" : "In view"}</span>
              <span className="truncate" style={{ fontSize: "0.8125rem", fontWeight: 600 }}>
                {activeHeadline}
              </span>
              {primaryDay && (
                <span className="muted tabular" style={{ fontSize: "0.7rem" }}>
                  {activeDayCount} {activeDayCount === 1 ? "file" : "files"} on this day
                </span>
              )}
            </div>
            <SegmentedControl
              id="vheat-range"
              ariaLabel="Heatmap weeks"
              value={rangeWeeks}
              onChange={setRangeWeeks}
              fullWidth
              options={[
                { value: "16", label: "4 mo" },
                { value: "26", label: "6 mo" },
              ]}
            />
          </div>

          <div className="vheat-dow" aria-hidden="true">
            {DOW.map((d, i) => (
              <span key={`${d}-${i}`}>{d}</span>
            ))}
          </div>

          <div className="vheat-body">
            {verticalRows.map((row) => (
              <div key={row.weekKey} className="vheat-week-group">
                {row.monthHeading && (
                  <span className="vheat-month-label">{row.monthHeading}</span>
                )}
                <div className="vheat-week-row">
                  {row.days.map((day) => {
                    const isActiveFocal = mode !== "month" && popDay === day.key;
                    const isVisible = mode !== "month" && visibleDays.includes(day.key) && !isActiveFocal;
                    const isFiltered = filteredDay === day.key;
                    const isToday = day.key === todayKey;
                    const tip = day.count
                      ? `${day.label} · ${day.count} ${day.count === 1 ? "file" : "files"}`
                      : `${day.label} · No activity`;
                    return (
                      <Tooltip key={day.key} content={tip} delayMs={120}>
                        <button
                          ref={(node) => {
                            if (node) heatCellRefs.current.set(day.key, node);
                            else heatCellRefs.current.delete(day.key);
                          }}
                          type="button"
                          disabled={day.future}
                          aria-label={tip}
                          onPointerEnter={() => day.count > 0 && setHoveredHeatDay(day.key)}
                          onPointerLeave={() => setHoveredHeatDay((prev) => (prev === day.key ? null : prev))}
                          className={[
                            "vheat-cell",
                            `heat-cell--l${day.level}`,
                            day.future ? "heat-cell--future" : "",
                            day.count > 0 ? "vheat-cell--interactive" : "",
                            isVisible ? "vheat-cell--inview-soft" : "",
                            isActiveFocal ? "vheat-cell--focused" : "",
                            isFiltered ? "heat-cell--selected" : "",
                            isToday ? "heat-cell--today" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onClick={() => jumpToDay(day.key, day.count > 0)}
                        />
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="vheat-legend" aria-hidden="true">
            <span className="label-sm">Less</span>
            <span className="heat-cell heat-cell--l0 heat-cell--legend" />
            <span className="heat-cell heat-cell--l1 heat-cell--legend" />
            <span className="heat-cell heat-cell--l2 heat-cell--legend" />
            <span className="heat-cell heat-cell--l3 heat-cell--legend" />
            <span className="heat-cell heat-cell--l4 heat-cell--legend" />
            <span className="label-sm">More</span>
          </div>
        </aside>

        {/* ONLY THIS PANE SCROLLS */}
        {mode !== "month" ? (
          <div className="timeline-feed-viewport">
            <div ref={feedScrollRef} className="timeline-feed-scroll">
              {flatChronological.length === 0 ? (
                <EmptyState
                  title={files.length === 0 ? "Nothing on your timeline yet" : "No activity matching this filter"}
                  description={
                    files.length === 0
                      ? "Files you add to watched folders will appear here grouped by the day they were captured."
                      : "Try another file type or clear the active day filter to see more of your timeline."
                  }
                  actions={
                    files.length === 0
                      ? []
                      : [
                          {
                            label: "Clear timeline filters",
                            primary: true,
                            onClick: () => {
                              setTypeFilter("all");
                              setFilteredDay(null);
                            },
                          },
                        ]
                  }
                />
              ) : mode === "dense" ? (
                <div
                  className={`dense-wall${popDay ? " dense-wall--popping" : ""}`}
                  aria-label="Dense chronological file wall"
                >
                  {visibleChronological.map((file, index) => {
                    const day = file.captured_at ? file.captured_at.slice(0, 10) : "Undated";
                    const isFirstOfDay =
                      index === 0 ||
                      (visibleChronological[index - 1].captured_at?.slice(0, 10) ?? "Undated") !== day;
                    const isPop = popDay === day;
                    const isDim = Boolean(popDay) && !isPop;
                    const pendingDelete = pendingFileDeletes[file.id];
                    const isDeleting = Boolean(pendingDelete && !pendingDelete.restoring);
                    return (
                      <div
                        key={file.id}
                        data-day={day}
                        role="button"
                        tabIndex={0}
                        ref={(node) => {
                          if (isFirstOfDay && node) denseTileRefs.current.set(day, node);
                          else if (isFirstOfDay) denseTileRefs.current.delete(day);
                        }}
                        className={[
                          "dense-tile pressable-tile",
                          selectedId === file.id ? "dense-tile--selected" : "",
                          isPop && !pendingDelete ? "dense-tile--pulse" : "",
                          isDim && !pendingDelete ? "dense-tile--dim" : "",
                          isDeleting ? "file-tile--deleting pending-delete-shake" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onPointerEnter={(event) => {
                          if (!pendingDelete) showHover(file, event.currentTarget);
                        }}
                        onPointerLeave={hideHover}
                        onClick={() => {
                          if (pendingDelete) return;
                          hideHover();
                          onSelectFile(file.id);
                          onOpenPreview(file.id);
                        }}
                        onKeyDown={(event) => {
                          if (pendingDelete) return;
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onOpenPreview(file.id);
                          }
                        }}
                      >
                        <LazyThumbnail
                          file={file}
                          alt={fileName(file.path)}
                          eager={index < 8}
                          sizes="(max-width: 640px) 50vw, 180px"
                        />
                        {!isDeleting && (
                          <>
                            <span className="dense-badge">
                              <KindBadge kind={file.file_type} size="sm" />
                            </span>
                            <span className="dense-caption">
                              <span className="truncate" style={{ fontWeight: 600 }}>
                                {fileName(file.path)}
                              </span>
                              <span className="tabular" style={{ opacity: 0.8, fontSize: "0.66rem" }}>
                                {formatCompactDate(day)} · {formatBytes(file.size_bytes)}
                              </span>
                            </span>
                          </>
                        )}
                        {pendingDelete && (
                          <PendingDeleteMosaic
                            entry={pendingDelete}
                            sources={[file.thumbnail_url]}
                            seed={file.content_hash ?? file.path}
                          />
                        )}
                        <AnimatePresence>
                          {isDeleting && pendingDelete && (
                            <div
                              className="pending-delete-overlay pending-delete-counter-shake"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <PendingDeleteOverlay
                                compact
                                entry={pendingDelete}
                                label={fileName(file.path)}
                                onUndo={() => onUndoFileDelete(file.id)}
                              />
                            </div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="timeline-feed">
                  {paginatedDays.map(([day, dayFiles]) => {
                    const isInView = popDay === day || visibleDays.includes(day);
                    const isPulsed = focusedDay === day || (isScrolling && primaryDay === day);
                    return (
                      <section
                        key={day}
                        data-day={day}
                        ref={(node) => {
                          if (node) sectionRefs.current.set(day, node);
                          else sectionRefs.current.delete(day);
                        }}
                        className={`timeline-section${isPulsed ? " timeline-section--pulse" : ""}`}
                      >
                        <div className="timeline-section-head">
                          <span
                            className={`timeline-sync-dot${isInView ? " timeline-sync-dot--active" : ""}`}
                            aria-hidden="true"
                          />
                          <h3>{formatDayHeading(day)}</h3>
                          <span className="count-chip">{dayFiles.length}</span>
                        </div>
                        <div className="file-grid">
                          {dayFiles.map((file) => {
                            const pendingDelete = pendingFileDeletes[file.id];
                            const isDeleting = Boolean(pendingDelete && !pendingDelete.restoring);
                            return (
                              <article
                                key={file.id}
                                role="button"
                                tabIndex={0}
                                className={`file-tile pressable-tile${selectedId === file.id ? " file-tile--selected" : ""}${isDeleting ? " file-tile--deleting pending-delete-shake" : ""}`}
                                onPointerEnter={(event) => {
                                  if (!pendingDelete) showHover(file, event.currentTarget);
                                }}
                                onPointerLeave={hideHover}
                                onClick={() => {
                                  if (pendingDelete) return;
                                  hideHover();
                                  onSelectFile(file.id);
                                  onOpenPreview(file.id);
                                }}
                                onKeyDown={(event) => {
                                  if (pendingDelete) return;
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    onOpenPreview(file.id);
                                  }
                                }}
                              >
                                <div className="file-tile-media">
                                  <LazyThumbnail
                                    file={file}
                                    alt={fileName(file.path)}
                                    sizes="(max-width: 640px) 50vw, 260px"
                                  />
                                  {!isDeleting && (
                                    <div className="file-tile-overlay">
                                      <span />
                                      <KindBadge kind={file.file_type} size="sm" />
                                    </div>
                                  )}
                                  {pendingDelete && (
                                    <PendingDeleteMosaic
                                      entry={pendingDelete}
                                      sources={[file.thumbnail_url]}
                                      seed={file.content_hash ?? file.path}
                                    />
                                  )}
                                </div>
                                <div className="file-tile-body">
                                  <span
                                    className="file-tile-name"
                                    style={{
                                      opacity: isDeleting ? 0.55 : 1,
                                      transition: "opacity 240ms var(--shelf-ease-out)",
                                    }}
                                  >
                                    {fileName(file.path)}
                                  </span>
                                  <div className="file-tile-meta tabular">
                                    <span>{isDeleting ? "Moving to Trash…" : formatShortTime(file.captured_at) || "—"}</span>
                                    <span>{isDeleting ? "" : formatBytes(file.size_bytes)}</span>
                                  </div>
                                </div>
                                <AnimatePresence>
                                  {isDeleting && pendingDelete && (
                                    <PendingDeleteOverlay
                                      entry={pendingDelete}
                                      label={fileName(file.path)}
                                      shakeCounter="card"
                                      onUndo={() => onUndoFileDelete(file.id)}
                                    />
                                  )}
                                </AnimatePresence>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
              {remainingDays > 0 && (
                <div className="load-more-row timeline-load-more">
                  <span className="muted tabular" style={{ fontSize: "0.76rem" }}>
                    Showing {paginatedDays.length} of {groupedDays.length} days
                  </span>
                  <button
                    type="button"
                    className="btn btn--sm btn--primary pressable"
                    onClick={() => setVisibleDayLimit((prev) => prev + 14)}
                  >
                    Load older days (+{Math.min(14, remainingDays)})
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Dated Scrollbar (1:1 Pointer scrubbing + live date pill) */}
            {groupedDays.length > 0 && (
              <div
                ref={trackRef}
                className={`dated-scrollbar${scrubbing || isScrolling ? " dated-scrollbar--active" : ""}`}
                role="slider"
                aria-label="Timeline date scrubber"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(scrollProgress * 100)}
                aria-valuetext={primaryDay ? formatDayHeading(primaryDay) : ""}
                tabIndex={0}
                onPointerDown={onScrollbarPointerDown}
                onPointerMove={onScrollbarPointerMove}
                onPointerUp={onScrollbarPointerUp}
                onPointerCancel={onScrollbarPointerUp}
                onKeyDown={onScrollbarKeyDown}
              >
                <div className="dated-scrollbar-rail">
                  {tickPositions.map((tick) => {
                    const isTickActive = primaryDay === tick.day;
                    return (
                      <span
                        key={tick.day}
                        className={`dated-scrollbar-tick${isTickActive ? " dated-scrollbar-tick--active" : ""}`}
                        style={{ top: `${tick.pct * 100}%` }}
                        aria-hidden="true"
                      />
                    );
                  })}
                </div>

                <div
                  className={`dated-scrollbar-handle${snapBump ? " dated-scrollbar-handle--snap" : ""}`}
                  style={{ top: `${scrollProgress * 100}%` }}
                >
                  <span className="dated-scrollbar-pill tabular">
                    {formatCompactDate(primaryDay)}
                  </span>
                  <span className="dated-scrollbar-thumb" aria-hidden="true" />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="timeline-feed-scroll" style={{ paddingRight: 4 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
              <div className="section-head">
                <h2 style={{ fontSize: "1.05rem" }}>{monthLabel}</h2>
                <div style={{ display: "inline-flex", gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn--icon btn--sm pressable"
                    aria-label="Previous month"
                    onClick={() =>
                      setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                    }
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--icon btn--sm pressable"
                    aria-label="Next month"
                    onClick={() =>
                      setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                    }
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>

              <div className="month-grid" role="grid" aria-label={`Calendar grid for ${monthLabel}`}>
                {DOW_FULL.map((d) => (
                  <div
                    key={d}
                    className="label-sm"
                    style={{
                      padding: "10px 12px",
                      borderBottom: "1px solid var(--border-subtle)",
                      background: "var(--rail)",
                    }}
                  >
                    {d}
                  </div>
                ))}
                {calendarCells.map((cell) => {
                  const items = dayBuckets.get(cell.key) ?? [];
                  const isToday = cell.key === todayKey;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className="month-cell"
                      style={{ opacity: cell.inMonth ? 1 : 0.38 }}
                      onClick={() => {
                        setFilteredDay(cell.key);
                        setMode("dense");
                      }}
                    >
                      <span
                        className="tabular"
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: isToday ? 700 : 500,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 24,
                          height: 24,
                          borderRadius: "var(--r-pill)",
                          background: isToday ? "var(--inverse-bg)" : undefined,
                          color: isToday ? "var(--inverse-ink)" : undefined,
                        }}
                      >
                        {cell.label}
                      </span>
                      {items.slice(0, 3).map((item) => (
                        <span
                          key={item.id}
                          className="month-event-pill"
                          style={{ background: KIND_COLOR[item.file_type] }}
                        >
                          {fileName(item.path)}
                        </span>
                      ))}
                      {items.length > 3 && (
                        <span className="muted tabular" style={{ fontSize: "0.68rem" }}>
                          +{items.length - 3} more
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <FileHoverCard hover={hover} />
    </div>
  );
}
