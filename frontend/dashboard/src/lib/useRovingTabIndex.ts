import { useCallback, useState, type KeyboardEvent } from "react";

export interface RovingTabIndexOptions {
  count: number;
  orientation?: "horizontal" | "vertical" | "both";
  loop?: boolean;
  initialIndex?: number;
}

/**
 * Roving tabindex state for toolbars and filter groups: only one item is in
 * the tab order, arrow keys move the active index, Home/End jump to edges.
 */
export function useRovingTabIndex({
  count,
  orientation = "horizontal",
  loop = true,
  initialIndex = 0,
}: RovingTabIndexOptions) {
  const [activeIndex, setActiveIndex] = useState(() =>
    count > 0 ? Math.min(Math.max(0, initialIndex), count - 1) : 0,
  );

  const findNextIndex = useCallback(
    (current: number, delta: number): number => {
      if (count <= 0) return 0;
      const raw = current + delta;
      if (loop) return ((raw % count) + count) % count;
      return Math.min(count - 1, Math.max(0, raw));
    },
    [count, loop],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const isHorizontal = orientation === "horizontal" || orientation === "both";
      const isVertical = orientation === "vertical" || orientation === "both";
      let next: number | null = null;
      if (isHorizontal && event.key === "ArrowRight") next = findNextIndex(activeIndex, 1);
      if (isHorizontal && event.key === "ArrowLeft") next = findNextIndex(activeIndex, -1);
      if (isVertical && event.key === "ArrowDown") next = findNextIndex(activeIndex, 1);
      if (isVertical && event.key === "ArrowUp") next = findNextIndex(activeIndex, -1);
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = Math.max(0, count - 1);
      if (next === null) return;
      event.preventDefault();
      setActiveIndex(next);
      const target = event.currentTarget.querySelector<HTMLElement>(
        `[data-roving-index="${next}"]`,
      );
      target?.focus();
    },
    [activeIndex, count, findNextIndex, orientation],
  );

  return {
    activeIndex,
    setActiveIndex,
    onKeyDown,
    getItemProps: (index: number) => ({
      "data-roving-index": index,
      tabIndex: index === activeIndex ? 0 : -1,
      onFocus: () => setActiveIndex(index),
    }),
  };
}
