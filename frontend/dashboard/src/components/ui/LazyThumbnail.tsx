import { ImageOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FileType } from "../../types";
import { KindBadge } from "./KindBadge";

interface LazyThumbnailFile {
  path: string;
  file_type: FileType;
  content_hash?: string;
  thumbnail_url?: string;
  thumbnail_srcset?: string;
  thumbnail_width?: number;
  thumbnail_height?: number;
  metadata?: Record<string, string | number | boolean | null>;
}

interface LazyThumbnailProps {
  file: LazyThumbnailFile;
  alt?: string;
  /** Explicit CSS aspect-ratio (e.g. "4 / 3"). Derived from metadata otherwise. */
  aspectRatio?: string;
  sizes?: string;
  eager?: boolean;
  className?: string;
  imgClassName?: string;
  /** Fill a parent that already reserves aspect-ratio/height. */
  fill?: boolean;
  fit?: "cover" | "contain";
  showFallbackLabel?: boolean;
}

function parseDimensionRatio(metadata?: Record<string, string | number | boolean | null>): string | null {
  if (!metadata) return null;
  const width = Number(metadata.width ?? metadata.pixel_width);
  const height = Number(metadata.height ?? metadata.pixel_height);
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
    return `${width} / ${height}`;
  }
  const raw = metadata.dimensions ?? metadata.resolution;
  if (typeof raw === "string") {
    const match = raw.match(/(\d+)\s*[×x]\s*(\d+)/);
    if (match) {
      const w = Number(match[1]);
      const h = Number(match[2]);
      if (w > 0 && h > 0) return `${w} / ${h}`;
    }
  }
  return null;
}

function seedHue(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 360;
  }
  return hash;
}

/**
 * Aspect-ratio-stable lazy thumbnail with LQIP blur placeholder, shimmer while
 * decoding, and an explicit broken-image fallback (never a browser broken icon).
 */
export function LazyThumbnail({
  file,
  alt,
  aspectRatio,
  sizes,
  eager = false,
  className = "",
  imgClassName = "",
  fill = true,
  fit = "cover",
  showFallbackLabel = false,
}: LazyThumbnailProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(eager);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const reservedRatio = useMemo(
    () =>
      aspectRatio ??
      parseDimensionRatio(file.metadata) ??
      (file.file_type === "video" ? "16 / 9" : "4 / 3"),
    [aspectRatio, file.file_type, file.metadata],
  );

  const lqipHue = useMemo(
    () => seedHue(file.content_hash ?? file.path),
    [file.content_hash, file.path],
  );

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [file.thumbnail_url]);

  useEffect(() => {
    if (inView || eager) return;
    const node = wrapperRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [eager, inView]);

  const hasImage = Boolean(file.thumbnail_url) && !failed;
  const showImage = hasImage && (inView || eager);

  return (
    <div
      ref={wrapperRef}
      className={`lazy-thumb${fill ? " lazy-thumb--fill" : ""}${failed ? " lazy-thumb--failed" : ""}${className ? ` ${className}` : ""}`}
      style={{
        aspectRatio: fill ? undefined : reservedRatio,
        ["--lqip-hue" as string]: String(lqipHue),
      }}
    >
      {hasImage && !loaded && (
        <span className="lazy-thumb-placeholder" aria-hidden="true">
          <span className="lazy-thumb-blur" />
          <span className="skeleton skeleton--shimmer lazy-thumb-shimmer" />
        </span>
      )}

      {showImage && (
        <img
          src={file.thumbnail_url}
          srcSet={file.thumbnail_srcset}
          sizes={sizes}
          alt={alt ?? file.path.split("/").pop() ?? "File thumbnail"}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          className={`lazy-thumb-img${fit === "contain" ? " lazy-thumb-img--contain" : ""}${loaded ? " lazy-thumb-img--loaded" : ""}${imgClassName ? ` ${imgClassName}` : ""}`}
          onLoad={() => setLoaded(true)}
          onError={() => {
            setFailed(true);
            setLoaded(false);
          }}
        />
      )}

      {(!hasImage || failed) && (
        <span className="lazy-thumb-fallback" role="img" aria-label={`${alt ?? "File"} preview unavailable`}>
          {file.file_type === "other" || failed ? (
            <>
              <ImageOff size={18} aria-hidden="true" />
              <KindBadge kind={file.file_type} size="sm" />
              {showFallbackLabel && <span className="lazy-thumb-fallback-label">No preview</span>}
            </>
          ) : (
            <KindBadge kind={file.file_type} size="lg" />
          )}
        </span>
      )}
    </div>
  );
}
