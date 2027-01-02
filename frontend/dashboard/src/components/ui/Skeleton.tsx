import type { CSSProperties } from "react";

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  radius?: string;
  className?: string;
  shimmer?: boolean;
  style?: CSSProperties;
}

export function Skeleton({
  width = "100%",
  height = 14,
  radius,
  className = "",
  shimmer = true,
  style,
}: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={`skeleton${shimmer ? " skeleton--shimmer" : ""}${className ? ` ${className}` : ""}`}
      style={{
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
    />
  );
}

export function SkeletonLines({ lines = 3, shimmer = true }: { lines?: number; shimmer?: boolean }) {
  return (
    <div className="skeleton-lines">
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          height={10}
          width={index === lines - 1 ? "62%" : index === 0 ? "84%" : "74%"}
          shimmer={shimmer}
        />
      ))}
    </div>
  );
}

interface SkeletonFileGridProps {
  count?: number;
  shimmer?: boolean;
  columns?: number;
}

/** Grid-shaped placeholder matching the final Library/Timeline tile layout. */
export function SkeletonFileGrid({ count = 8, shimmer = true, columns }: SkeletonFileGridProps) {
  return (
    <div
      className="file-grid skeleton-file-grid"
      role="status"
      aria-busy="true"
      aria-label="Loading files"
      style={columns ? ({ "--skeleton-columns": columns } as CSSProperties) : undefined}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-tile" key={index} aria-hidden="true">
          <Skeleton className="skeleton-tile-media" height="auto" radius="0" shimmer={shimmer} />
          <div className="skeleton-tile-body">
            <Skeleton width="72%" height={12} shimmer={shimmer} />
            <Skeleton width="46%" height={9} shimmer={shimmer} />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading your library…</span>
    </div>
  );
}

interface SkeletonTableProps {
  rows?: number;
  shimmer?: boolean;
}

export function SkeletonTable({ rows = 6, shimmer = true }: SkeletonTableProps) {
  return (
    <div className="skeleton-table" role="status" aria-busy="true" aria-label="Loading file rows">
      {Array.from({ length: rows }).map((_, index) => (
        <div className="skeleton-table-row" key={index} aria-hidden="true">
          <Skeleton width={22} height={22} radius="7px" shimmer={shimmer} />
          <Skeleton width="34%" height={11} shimmer={shimmer} />
          <Skeleton width="12%" height={10} shimmer={shimmer} />
          <Skeleton width="22%" height={10} shimmer={shimmer} />
          <Skeleton width="9%" height={10} shimmer={shimmer} />
        </div>
      ))}
      <span className="sr-only">Loading file rows…</span>
    </div>
  );
}

export function SkeletonTimeline({ shimmer = true }: { shimmer?: boolean }) {
  return (
    <div className="skeleton-timeline" role="status" aria-busy="true" aria-label="Loading timeline">
      <div className="skeleton-timeline-rail" aria-hidden="true">
        {Array.from({ length: 10 }).map((_, index) => (
          <Skeleton key={index} width={12} height={12} radius="4px" shimmer={shimmer} />
        ))}
      </div>
      <div className="skeleton-timeline-feed" aria-hidden="true">
        {Array.from({ length: 3 }).map((_, sectionIndex) => (
          <div className="skeleton-timeline-section" key={sectionIndex}>
            <Skeleton width={180} height={13} shimmer={shimmer} />
            <SkeletonFileGrid count={4} shimmer={shimmer} />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading timeline activity…</span>
    </div>
  );
}
