import { useCallback, useLayoutEffect, useRef, useState } from "react";

export interface VirtualWindowOptions {
  itemCount: number;
  /** Enable windowing only past this count to keep small libraries cheap. */
  threshold?: number;
  /** Grid mode: minimum tile width in px. */
  minColumnWidth?: number;
  gap?: number;
  /** Fixed row height for list/table mode. */
  fixedRowHeight?: number;
  /** Tile body height below the 4:3 media area (grid mode). */
  tileBodyHeight?: number;
  overscanRows?: number;
}

export interface VirtualWindowResult {
  containerRef: React.RefObject<HTMLDivElement | null>;
  columns: number;
  startIndex: number;
  endIndex: number;
  topPadding: number;
  bottomPadding: number;
  rowHeight: number;
  virtualized: boolean;
}

function findScrollParent(node: HTMLElement | null): HTMLElement | null {
  let current = node?.parentElement ?? null;
  while (current) {
    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    if ((overflowY === "auto" || overflowY === "scroll") && current.scrollHeight > current.clientHeight) {
      return current;
    }
    current = current.parentElement;
  }
  return (document.scrollingElement as HTMLElement | null) ?? null;
}

/**
 * Lightweight list/grid windowing for large libraries and timelines.
 * Renders only the rows intersecting the nearest scroll container viewport
 * plus overscan, emitting top/bottom spacers to keep scroll geometry stable.
 */
export function useVirtualWindow({
  itemCount,
  threshold = 60,
  minColumnWidth = 232,
  gap = 18,
  fixedRowHeight,
  tileBodyHeight = 72,
  overscanRows = 2,
}: VirtualWindowOptions): VirtualWindowResult {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [columns, setColumns] = useState(1);
  const [startIndex, setStartIndex] = useState(0);
  const [endIndex, setEndIndex] = useState(itemCount);
  const [rowHeight, setRowHeight] = useState(fixedRowHeight ?? 0);
  const virtualized = itemCount > threshold;
  const mode = fixedRowHeight ? "list" : "grid";

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth;
    let nextColumns = 1;
    let nextRowHeight = fixedRowHeight ?? 0;

    if (mode === "grid") {
      nextColumns = Math.max(1, Math.floor((width + gap) / (minColumnWidth + gap)));
      const columnWidth = (width - gap * (nextColumns - 1)) / nextColumns;
      nextRowHeight = Math.max(120, columnWidth * 0.75 + tileBodyHeight + gap);
    }
    setColumns(nextColumns);
    setRowHeight(nextRowHeight);

    const scrollParent = findScrollParent(container);
    if (!scrollParent || nextColumns < 1 || nextRowHeight <= 0) {
      setStartIndex(0);
      setEndIndex(itemCount);
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const scrollRect = scrollParent.getBoundingClientRect();
    const scrollTop =
      scrollParent === document.scrollingElement
        ? window.scrollY
        : scrollParent.scrollTop;
    const containerOffset = containerRect.top - scrollRect.top + scrollTop;
    const viewTop = Math.max(0, scrollTop - containerOffset);
    const viewHeight = scrollParent.clientHeight;
    const totalRows = Math.ceil(itemCount / nextColumns);
    const firstRow = Math.max(0, Math.floor(viewTop / nextRowHeight) - overscanRows);
    const lastRow = Math.min(
      totalRows,
      Math.ceil((viewTop + viewHeight) / nextRowHeight) + overscanRows,
    );
    setStartIndex(firstRow * nextColumns);
    setEndIndex(Math.min(itemCount, lastRow * nextColumns));
  }, [fixedRowHeight, gap, itemCount, minColumnWidth, mode, overscanRows, tileBodyHeight]);

  useLayoutEffect(() => {
    if (!virtualized) {
      setStartIndex(0);
      setEndIndex(itemCount);
      return;
    }
    const container = containerRef.current;
    if (!container) return;

    let rafId: number | null = null;
    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measure();
      });
    };

    measure();
    const scrollParent = findScrollParent(container);
    scrollParent?.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleMeasure);
      observer.observe(container);
    }
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      scrollParent?.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
      observer?.disconnect();
    };
  }, [itemCount, measure, virtualized]);

  if (!virtualized) {
    return {
      containerRef,
      columns: fixedRowHeight ? 1 : columns,
      startIndex: 0,
      endIndex: itemCount,
      topPadding: 0,
      bottomPadding: 0,
      rowHeight,
      virtualized: false,
    };
  }

  const rowsVisible = columns > 0 ? endIndex - startIndex : 0;
  const totalRows = Math.ceil(itemCount / Math.max(1, columns));
  const topRows = Math.floor(startIndex / Math.max(1, columns));
  const bottomRows = Math.max(0, totalRows - topRows - Math.ceil(rowsVisible / Math.max(1, columns)));
  return {
    containerRef,
    columns,
    startIndex,
    endIndex,
    topPadding: topRows * rowHeight,
    bottomPadding: bottomRows * rowHeight,
    rowHeight,
    virtualized: true,
  };
}
