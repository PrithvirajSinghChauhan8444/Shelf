import { useEffect, useRef, type RefObject } from "react";
import {
  PIXEL_DELETE_MAX_DPR,
  PIXEL_DELETE_WIPE_BAND,
  PIXEL_DELETE_WIPE_BLOCK_PX,
  buildPixelBurstCells,
  computePixelDeletePhase,
  createSeededRandom,
  fitPixelGrid,
  hashSeed,
  particleLocalProgress,
  particleOpacity,
  type PixelDeleteClock,
  type PixelDeletePhase,
  type PixelBurstCell,
  type PixelGrid,
} from "./pixelDelete";

interface UsePixelDeleteCanvasOptions {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  entry: PixelDeleteClock;
  sources: ReadonlyArray<string | null | undefined>;
  seed: string;
  rowId?: number;
  shellRef?: RefObject<HTMLDivElement | null>;
  rightInset?: number;
}

interface CanvasBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface LoadedMosaicImage {
  element: HTMLImageElement | null;
  version: number;
}

interface MosaicCache {
  key: string;
  mini: HTMLCanvasElement;
  colors: string[] | null;
  fallbackColors: string[];
  burstBaseColor: string;
}

type MosaicPalette = readonly [string, string, string, string, string, string];

function smoothstep(value: number): number {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function isCrossOriginUrl(url: string): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:")) return false;
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

function loadImageElement(url: string, withCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (withCors) image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load thumbnail for pixel delete: ${url}`));
    image.src = url;
  });
}

async function loadFirstMosaicImage(
  urls: string[],
  isCancelled: () => boolean,
): Promise<HTMLImageElement | null> {
  for (const rawUrl of urls) {
    const url = rawUrl.trim();
    if (!url) continue;
    const crossOrigin = isCrossOriginUrl(url);
    try {
      const image = await loadImageElement(url, crossOrigin);
      return isCancelled() ? null : image;
    } catch (error) {
      if (crossOrigin) {
        try {
          // Tainted images can still render a mosaic; only particle colors fall back to the palette.
          const image = await loadImageElement(url, false);
          return isCancelled() ? null : image;
        } catch (retryError) {
          if (import.meta.env.DEV) console.debug("Pixel delete thumbnail fallback:", retryError);
        }
      } else if (import.meta.env.DEV) {
        console.debug("Pixel delete thumbnail fallback:", error);
      }
    }
  }
  return null;
}

function readPalette(canvas: HTMLCanvasElement, seed: string): MosaicPalette {
  const style = getComputedStyle(canvas);
  const token = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  const hue = hashSeed(seed) % 360;

  return [
    token("--surface", "#131313"),
    token("--item", "#1c1c1c"),
    token("--ink-muted", "#a8a8a8"),
    `hsl(${hue} 44% 46%)`,
    `hsl(${(hue + 46) % 360} 38% 58%)`,
    token("--risk", "#ff6b6b"),
  ];
}

function createProceduralColors(
  cols: number,
  rows: number,
  seed: string,
  palette: MosaicPalette,
): string[] {
  const random = createSeededRandom(hashSeed(`${seed}:${cols}x${rows}`));
  const phase = random() * Math.PI * 2;
  const colors: string[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const u = (col + 0.5) / cols - 0.5;
      const v = (row + 0.5) / rows - 0.5;
      const wave = Math.sin(u * 3.4 * Math.PI + v * 2.8 * Math.PI + phase);
      const noise = random();
      let colorIndex = (col + row) % 2 === 0 ? 1 : 0;

      if (noise > 0.985) {
        colorIndex = 5;
      } else if (wave > 0.42 && noise > 0.28) {
        colorIndex = noise > 0.7 ? 3 : 4;
      } else if (wave < -0.62 && noise > 0.5) {
        colorIndex = 2;
      }
      colors.push(palette[colorIndex]);
    }
  }
  return colors;
}

function drawCoverIntoMini(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  cols: number,
  rows: number,
): void {
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (naturalWidth <= 0 || naturalHeight <= 0) return;

  const scale = Math.max(cols / naturalWidth, rows / naturalHeight);
  const sourceWidth = cols / scale;
  const sourceHeight = rows / scale;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "medium";
  context.drawImage(
    image,
    (naturalWidth - sourceWidth) / 2,
    (naturalHeight - sourceHeight) / 2,
    sourceWidth,
    sourceHeight,
    0,
    0,
    cols,
    rows,
  );
}

function readMiniColors(
  context: CanvasRenderingContext2D,
  cols: number,
  rows: number,
): string[] | null {
  try {
    const pixels = context.getImageData(0, 0, cols, rows).data;
    const colors: string[] = [];
    for (let index = 0; index < cols * rows; index += 1) {
      const offset = index * 4;
      const alpha = pixels[offset + 3];
      if (alpha < 8) {
        colors.push("");
      } else if (alpha < 250) {
        colors.push(
          `rgba(${pixels[offset]}, ${pixels[offset + 1]}, ${pixels[offset + 2]}, ${(alpha / 255).toFixed(3)})`,
        );
      } else {
        colors.push(`rgb(${pixels[offset]}, ${pixels[offset + 1]}, ${pixels[offset + 2]})`);
      }
    }
    return colors;
  } catch (error) {
    // Cross-origin thumbnails without CORS taint the canvas; the mosaic still renders.
    if (import.meta.env.DEV) console.debug("Pixel delete image sampling fallback:", error);
    return null;
  }
}

function buildMosaicCache(
  key: string,
  grid: PixelGrid,
  image: HTMLImageElement | null,
  seed: string,
  palette: MosaicPalette,
): MosaicCache {
  const fallbackColors = createProceduralColors(grid.cols, grid.rows, seed, palette);
  const mini = document.createElement("canvas");
  mini.width = grid.cols;
  mini.height = grid.rows;
  const miniContext = mini.getContext("2d");
  if (!miniContext) {
    throw new Error("2D canvas context is unavailable for pending-delete mosaic");
  }

  const burstBaseColor = palette[1];
  if (image && (image.naturalWidth || image.width) > 0) {
    drawCoverIntoMini(miniContext, image, grid.cols, grid.rows);
    return {
      key,
      mini,
      colors: readMiniColors(miniContext, grid.cols, grid.rows),
      fallbackColors,
      burstBaseColor,
    };
  }

  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      miniContext.fillStyle = fallbackColors[row * grid.cols + col];
      miniContext.fillRect(col, row, 1, 1);
    }
  }
  return { key, mini, colors: fallbackColors, fallbackColors, burstBaseColor };
}

/**
 * Sweeps pixel blocks diagonally from the target's top-left corner. Each block
 * fades in as a sampled-color pixel before darkening to solid black, so the
 * boundary reads as a blocky wave of pixelation followed by black.
 */
function drawDiagonalBlackWipeFrame(
  context: CanvasRenderingContext2D,
  grid: PixelGrid,
  phase: PixelDeletePhase,
  cache: MosaicCache,
): void {
  const sweep = phase.wipeProgress;
  if (sweep <= 0) return;

  const colSpan = Math.max(1, grid.cols - 1);
  const rowSpan = Math.max(1, grid.rows - 1);
  const diagonalThreshold = (col: number, row: number) =>
    0.5 * (col / colSpan + row / rowSpan);
  const startAt = (threshold: number) => threshold * (1 - PIXEL_DELETE_WIPE_BAND);
  const endAt = (threshold: number) => startAt(threshold) + PIXEL_DELETE_WIPE_BAND;

  // Solid black region behind the diagonal front.
  context.globalAlpha = 1;
  context.fillStyle = "#000000";
  context.beginPath();
  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      if (sweep >= endAt(diagonalThreshold(col, row))) {
        context.rect(
          col * grid.cellWidth,
          row * grid.cellHeight,
          grid.cellWidth + 0.3,
          grid.cellHeight + 0.3,
        );
      }
    }
  }
  context.fill();

  // Leading band: pixelated source blocks that fade in, then blacken.
  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      const threshold = diagonalThreshold(col, row);
      const start = startAt(threshold);
      if (sweep <= start) continue;
      const end = endAt(threshold);
      if (sweep >= end) continue;

      const local = (sweep - start) / PIXEL_DELETE_WIPE_BAND;
      const appear = smoothstep(local / 0.3);
      const blacken = smoothstep((local - 0.25) / 0.75);
      const color =
        cache.colors?.[row * grid.cols + col] || cache.fallbackColors[row * grid.cols + col];
      const x = col * grid.cellWidth;
      const y = row * grid.cellHeight;
      const width = grid.cellWidth + 0.25;
      const height = grid.cellHeight + 0.25;

      if (appear > 0 && color) {
        context.globalAlpha = appear;
        context.fillStyle = color;
        context.fillRect(x, y, width, height);
      }
      if (blacken > 0) {
        context.globalAlpha = blacken * appear;
        context.fillStyle = "#000000";
        context.fillRect(x, y, width, height);
      }
    }
  }
  context.globalAlpha = 1;
}

function drawBurstFrame(
  context: CanvasRenderingContext2D,
  grid: PixelGrid,
  phase: PixelDeletePhase,
  cells: PixelBurstCell[],
  cache: MosaicCache,
): void {
  const progress = phase.burstProgress;
  // Paint the media area opaque so the crisp thumbnail never shows through gaps
  // while the black pixel blocks scatter over the neutral media surface.
  context.globalAlpha = 1;
  context.fillStyle = cache.burstBaseColor;
  context.fillRect(0, 0, grid.cols * grid.cellWidth, grid.rows * grid.cellHeight);

  for (let index = 0; index < cells.length; index += 1) {
    const cell = cells[index];
    const local = particleLocalProgress(progress, cell.delay);
    const eased = 1 - Math.pow(1 - local, 3);
    const alpha = particleOpacity(local);
    if (alpha <= 0.001) continue;

    const scale = 1 - (1 - cell.scaleEnd) * eased;
    const width = grid.cellWidth * scale;
    const height = grid.cellHeight * scale;
    const x = (cell.col + 0.5) * grid.cellWidth + cell.dx * eased;
    const y = (cell.row + 0.5) * grid.cellHeight + cell.dy * eased;

    context.save();
    context.globalAlpha = alpha;
    context.translate(x, y);
    context.rotate(cell.spin * eased);
    context.fillStyle = "#000000";
    context.fillRect(-width / 2 - 0.3, -height / 2 - 0.3, width + 0.6, height + 0.6);
    context.restore();
  }
}

/**
 * Sweeps a diagonal wave of pixel blocks from the thumbnail's top-left corner,
 * darkening them to black, then scatters the black cells during the final phase
 * of the undo window and reverses the sweep smoothly on Undo.
 */
export function usePixelDeleteCanvas({
  canvasRef,
  entry,
  sources,
  seed,
  rowId,
  shellRef,
  rightInset = 0,
}: UsePixelDeleteCanvasOptions): void {
  const imageRef = useRef<LoadedMosaicImage>({ element: null, version: 0 });
  const cacheByKeyRef = useRef<Map<string, MosaicCache>>(new Map());
  const burstRef = useRef<{ key: string; cells: PixelBurstCell[] } | null>(null);
  const {
    startedAt,
    durationMs,
    restoring = false,
    restoreStartedAt,
    restoreDurationMs,
  } = entry;
  const sourceKey = sources
    .filter((source): source is string => typeof source === "string" && source.length > 0)
    .join("\u0000");

  useEffect(() => {
    imageRef.current = { element: null, version: imageRef.current.version + 1 };
    cacheByKeyRef.current.clear();
    if (!sourceKey) return;

    let cancelled = false;
    void loadFirstMosaicImage(sourceKey.split("\u0000"), () => cancelled).then((image) => {
      if (cancelled || !image) return;
      imageRef.current = { element: image, version: imageRef.current.version + 1 };
      cacheByKeyRef.current.clear();
    });
    return () => {
      cancelled = true;
    };
  }, [sourceKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let frameId = 0;
    let rowElement: HTMLElement | null = null;
    let lastWidth = 0;
    let lastHeight = 0;

    const resolveBox = (): CanvasBox | null => {
      if (rowId !== undefined) {
        const shell = shellRef?.current;
        if (!shell) return null;
        if (!rowElement || !rowElement.isConnected) {
          rowElement = shell.querySelector<HTMLElement>(`[data-file-row="${rowId}"]`);
        }
        if (!rowElement) return null;
        const shellRect = shell.getBoundingClientRect();
        const rowRect = rowElement.getBoundingClientRect();
        const width = Math.max(0, rowRect.width - rightInset);
        if (width <= 0 || rowRect.height <= 0) return null;
        return {
          left: rowRect.left - shellRect.left,
          top: rowRect.top - shellRect.top,
          width,
          height: rowRect.height,
        };
      }

      return {
        left: 0,
        top: 0,
        width: canvas.clientWidth,
        height: canvas.clientHeight,
      };
    };

    const getMosaicCache = (grid: PixelGrid): MosaicCache => {
      const themeKey = document.documentElement.dataset.theme ?? "";
      const key = `${grid.cols}x${grid.rows}|${imageRef.current.version}|${themeKey}|${seed}`;
      let cache = cacheByKeyRef.current.get(key);
      if (!cache) {
        cache = buildMosaicCache(
          key,
          grid,
          imageRef.current.element,
          seed,
          readPalette(canvas, seed),
        );
        cacheByKeyRef.current.set(key, cache);
        while (cacheByKeyRef.current.size > 4) {
          const oldestKey = cacheByKeyRef.current.keys().next().value;
          if (oldestKey === undefined) break;
          cacheByKeyRef.current.delete(oldestKey);
        }
      }
      return cache;
    };

    const drawFrame = (phase: PixelDeletePhase): void => {
      if (phase.isFinished) {
        canvas.style.opacity = "0";
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      const box = resolveBox();
      if (!box) return;
      // Overall opacity lives on the canvas so the final undo fade never
      // interferes with per-cell pixel transitions.
      canvas.style.opacity = phase.reveal.toFixed(3);

      const dpr = Math.min(PIXEL_DELETE_MAX_DPR, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.round(box.width * dpr));
      const pixelHeight = Math.max(1, Math.round(box.height * dpr));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      if (rowId !== undefined) {
        if (Math.abs(box.width - lastWidth) > 0.25) {
          canvas.style.width = `${box.width}px`;
          lastWidth = box.width;
        }
        if (Math.abs(box.height - lastHeight) > 0.25) {
          canvas.style.height = `${box.height}px`;
          lastHeight = box.height;
        }
        canvas.style.transform = `translate3d(${box.left.toFixed(2)}px, ${box.top.toFixed(2)}px, 0)`;
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.globalAlpha = 1;
      context.clearRect(0, 0, box.width, box.height);

      const grid = fitPixelGrid(box.width, box.height, PIXEL_DELETE_WIPE_BLOCK_PX);
      const cache = getMosaicCache(grid);

      if (!phase.isBursting) {
        drawDiagonalBlackWipeFrame(context, grid, phase, cache);
        return;
      }

      const burstKey = `${grid.cols}x${grid.rows}|${grid.cellWidth.toFixed(2)}x${grid.cellHeight.toFixed(2)}|${seed}`;
      if (!burstRef.current || burstRef.current.key !== burstKey) {
        burstRef.current = {
          key: burstKey,
          cells: buildPixelBurstCells(
            grid.cols,
            grid.rows,
            grid.cellWidth,
            grid.cellHeight,
            `${seed}:${grid.cols}x${grid.rows}`,
          ),
        };
      }
      drawBurstFrame(context, grid, phase, burstRef.current.cells, cache);
    };

    const tick = () => {
      if (cancelled) return;
      const phase = computePixelDeletePhase(
        { startedAt, durationMs, restoring, restoreStartedAt, restoreDurationMs },
        Date.now(),
      );
      drawFrame(phase);
      if (!phase.isFinished) frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [
    canvasRef,
    durationMs,
    restoreDurationMs,
    restoreStartedAt,
    restoring,
    rightInset,
    rowId,
    seed,
    shellRef,
    sourceKey,
    startedAt,
  ]);
}
