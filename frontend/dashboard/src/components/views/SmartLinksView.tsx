import { Maximize2, Minus, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { animate, AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { fileName } from "../../lib/format";
import { glassPanelVariants, prefersReducedMotion, project, rubberband } from "../../lib/motion";
import type { FileSummary, SmartLinkEdge, SmartLinkNode } from "../../types";
import { KindBadge } from "../ui/KindBadge";
import { Switch } from "../ui/Switch";
import { Tooltip } from "../ui/Tooltip";

interface SmartLinksViewProps {
  nodes: SmartLinkNode[];
  edges: SmartLinkEdge[];
  files: FileSummary[];
  selectedId: number | null;
  onSelectFile: (fileId: number) => void;
  onOpenPreview: (fileId: number) => void;
  onAddLink: (fromNodeId: string) => void;
}

interface Vec2 {
  x: number;
  y: number;
}

interface VelocitySample {
  x: number;
  y: number;
  t: number;
}

const STORAGE_KEY = "shelf_smart_links_view_v1";
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.0;

interface SavedLinksState {
  pan: Vec2;
  zoom: number;
  nodePositions: Record<string, Vec2>;
}

function clampZoom(value: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
}

function readSavedState(): SavedLinksState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedLinksState>;
    if (
      !parsed ||
      typeof parsed.zoom !== "number" ||
      !Number.isFinite(parsed.zoom) ||
      !parsed.pan ||
      typeof parsed.pan.x !== "number" ||
      typeof parsed.pan.y !== "number" ||
      !Number.isFinite(parsed.pan.x) ||
      !Number.isFinite(parsed.pan.y)
    ) {
      return null;
    }
    return {
      pan: { x: parsed.pan.x, y: parsed.pan.y },
      zoom: clampZoom(parsed.zoom),
      nodePositions: parsed.nodePositions && typeof parsed.nodePositions === "object" ? parsed.nodePositions : {},
    };
  } catch {
    return null;
  }
}

function writeSavedState(state: SavedLinksState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function clearSavedState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function mergeSavedNodes(initialNodes: SmartLinkNode[], saved: SavedLinksState | null): SmartLinkNode[] {
  if (!saved) return initialNodes;
  return initialNodes.map((node) => {
    const pos = saved.nodePositions[node.id];
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      return { ...node, x: pos.x, y: pos.y };
    }
    return node;
  });
}

export function SmartLinksView({
  nodes: initialNodes,
  edges,
  files,
  selectedId,
  onSelectFile,
  onOpenPreview,
  onAddLink,
}: SmartLinksViewProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const initialSaved = useMemo(() => readSavedState(), []);
  const [nodes, setNodes] = useState<SmartLinkNode[]>(() => mergeSavedNodes(initialNodes, initialSaved));
  const [pan, setPan] = useState<Vec2>(() => initialSaved?.pan ?? { x: 96, y: 54 });
  const [zoom, setZoom] = useState<number>(() => initialSaved?.zoom ?? 0.92);
  const [draggingCanvas, setDraggingCanvas] = useState(false);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [showAllLabels, setShowAllLabels] = useState(false);
  const [showAllTags, setShowAllTags] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  // Live refs so non-passive wheel & unmount flush never read stale closures
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  const nodesRef = useRef(nodes);
  const hasUserViewportRef = useRef(Boolean(initialSaved));
  const panAnimRef = useRef<{ x?: ReturnType<typeof animate>; y?: ReturnType<typeof animate> }>({});
  const panStartRef = useRef<{ px: number; py: number; ox: number; oy: number; hist: VelocitySample[] } | null>(null);
  const nodeDragRef = useRef<{
    id: string;
    grabX: number;
    grabY: number;
  } | null>(null);

  panRef.current = pan;
  zoomRef.current = zoom;
  nodesRef.current = nodes;

  const fileMap = useMemo(() => new Map(files.map((item) => [item.id, item])), [files]);
  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  const buildSnapshot = useCallback((): SavedLinksState => {
    const nodePositions: Record<string, Vec2> = {};
    for (const node of nodesRef.current) {
      nodePositions[node.id] = { x: Math.round(node.x), y: Math.round(node.y) };
    }
    return {
      pan: { x: Math.round(panRef.current.x), y: Math.round(panRef.current.y) },
      zoom: Number(zoomRef.current.toFixed(3)),
      nodePositions,
    };
  }, []);

  const fitCanvas = useCallback((sourceNodes: SmartLinkNode[] = nodesRef.current) => {
    const el = canvasRef.current;
    if (!el || sourceNodes.length === 0) return;
    if (el.clientWidth < 120 || el.clientHeight < 120) return;
    const minX = Math.min(...sourceNodes.map((n) => n.x));
    const maxX = Math.max(...sourceNodes.map((n) => n.x + 236));
    const minY = Math.min(...sourceNodes.map((n) => n.y));
    const maxY = Math.max(...sourceNodes.map((n) => n.y + 190));
    const w = maxX - minX + 120;
    const h = maxY - minY + 120;
    const nextZoom = clampZoom(Math.min(1.06, Math.min(el.clientWidth / w, el.clientHeight / h)));
    const nextPan = {
      x: Math.round((el.clientWidth - (minX + maxX) * nextZoom) / 2),
      y: Math.round((el.clientHeight - (minY + maxY) * nextZoom) / 2 - 14),
    };
    zoomRef.current = nextZoom;
    panRef.current = nextPan;
    setZoom(Number(nextZoom.toFixed(3)));
    setPan(nextPan);
  }, []);

  // Re-fit automatically as the container expands during route morph or viewport resize,
  // unless the user already has a saved or manually adjusted viewport.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    if (!hasUserViewportRef.current) {
      fitCanvas();
    }
    const observer = new ResizeObserver(() => {
      if (!hasUserViewportRef.current) {
        fitCanvas();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitCanvas]);

  // Persist user's pan, zoom, and dragged card positions cleanly in localStorage
  useEffect(() => {
    if (!hasUserViewportRef.current) return;
    const timer = window.setTimeout(() => {
      writeSavedState(buildSnapshot());
    }, 120);
    return () => window.clearTimeout(timer);
  }, [pan, zoom, nodes, buildSnapshot]);

  useEffect(() => {
    return () => {
      if (hasUserViewportRef.current) {
        writeSavedState(buildSnapshot());
      }
    };
  }, [buildSnapshot]);

  const zoomAtPoint = useCallback((localX: number, localY: number, nextZoomRaw: number) => {
    stopPanAnims();
    const curZoom = zoomRef.current;
    const curPan = panRef.current;
    const nextZoom = clampZoom(nextZoomRaw);
    if (Math.abs(nextZoom - curZoom) < 0.0005) return;
    const worldX = (localX - curPan.x) / curZoom;
    const worldY = (localY - curPan.y) / curZoom;
    const nextPan = {
      x: localX - worldX * nextZoom,
      y: localY - worldY * nextZoom,
    };
    hasUserViewportRef.current = true;
    zoomRef.current = nextZoom;
    panRef.current = nextPan;
    setZoom(Number(nextZoom.toFixed(3)));
    setPan(nextPan);
  }, []);

  // Non-passive wheel listener for smooth cursor-anchored scroll-to-zoom (wheel & pinch)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if ((event.target as HTMLElement | null)?.closest(".canvas-popover")) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const localX = event.clientX - rect.left;
      const localY = event.clientY - rect.top;
      const sensitivity = event.ctrlKey ? 0.01 : 0.0018;
      const factor = Math.exp(-event.deltaY * sensitivity);
      zoomAtPoint(localX, localY, zoomRef.current * factor);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAtPoint]);

  const zoomByStep = (delta: number) => {
    const el = canvasRef.current;
    const cx = el ? el.clientWidth / 2 : 0;
    const cy = el ? el.clientHeight / 2 : 0;
    zoomAtPoint(cx, cy, zoomRef.current + delta);
  };

  const stopPanAnims = () => {
    panAnimRef.current.x?.stop();
    panAnimRef.current.y?.stop();
  };

  const computeVelocity = (hist: VelocitySample[]): Vec2 => {
    if (hist.length < 2) return { x: 0, y: 0 };
    const first = hist[0];
    const last = hist[hist.length - 1];
    const dt = (last.t - first.t) / 1000;
    if (dt <= 0.004) return { x: 0, y: 0 };
    return {
      x: (last.x - first.x) / dt,
      y: (last.y - first.y) / dt,
    };
  };

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest(".link-node, .floating-toolbar, .link-add-dot, .canvas-popover")) {
      return;
    }
    hasUserViewportRef.current = true;
    setOptionsOpen(false);
    stopPanAnims();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingCanvas(true);
    panStartRef.current = {
      px: event.clientX,
      py: event.clientY,
      ox: pan.x,
      oy: pan.y,
      hist: [{ x: event.clientX, y: event.clientY, t: performance.now() }],
    };
  };

  const onCanvasPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = panStartRef.current;
    if (!start) return;
    const dx = event.clientX - start.px;
    const dy = event.clientY - start.py;
    let nextX = start.ox + dx;
    let nextY = start.oy + dy;

    if (nextX > 640) nextX = 640 + rubberband(nextX - 640, 260);
    if (nextX < -1280) nextX = -1280 + rubberband(nextX + 1280, 260);
    if (nextY > 480) nextY = 480 + rubberband(nextY - 480, 220);
    if (nextY < -960) nextY = -960 + rubberband(nextY + 960, 220);

    setPan({ x: nextX, y: nextY });
    const now = performance.now();
    start.hist.push({ x: event.clientX, y: event.clientY, t: now });
    if (start.hist.length > 6) start.hist.shift();
  };

  const onCanvasPointerUp = useCallback(() => {
    const start = panStartRef.current;
    if (!start) return;
    panStartRef.current = null;
    setDraggingCanvas(false);

    const vel = computeVelocity(start.hist);
    const targetX = Math.max(-1280, Math.min(640, pan.x + project(vel.x, 0.992) * 0.35));
    const targetY = Math.max(-960, Math.min(480, pan.y + project(vel.y, 0.992) * 0.35));

    if (prefersReducedMotion()) {
      setPan({ x: targetX, y: targetY });
      return;
    }

    panAnimRef.current.x = animate(pan.x, targetX, {
      type: "spring",
      stiffness: 340,
      damping: 32,
      velocity: vel.x,
      onUpdate: (latest) => setPan((prev) => ({ ...prev, x: latest })),
    });
    panAnimRef.current.y = animate(pan.y, targetY, {
      type: "spring",
      stiffness: 340,
      damping: 32,
      velocity: vel.y,
      onUpdate: (latest) => setPan((prev) => ({ ...prev, y: latest })),
    });
  }, [pan.x, pan.y]);

  const onNodePointerDown = (event: ReactPointerEvent<HTMLElement>, node: SmartLinkNode) => {
    event.stopPropagation();
    stopPanAnims();
    hasUserViewportRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const worldX = (event.clientX - rect.left - pan.x) / zoom;
    const worldY = (event.clientY - rect.top - pan.y) / zoom;
    nodeDragRef.current = {
      id: node.id,
      grabX: worldX - node.x,
      grabY: worldY - node.y,
    };
    onSelectFile(node.file_id);
  };

  const onNodePointerMove = (event: ReactPointerEvent<HTMLElement>, nodeId: string) => {
    const drag = nodeDragRef.current;
    if (!drag || drag.id !== nodeId) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const worldX = (event.clientX - rect.left - pan.x) / zoom;
    const worldY = (event.clientY - rect.top - pan.y) / zoom;
    setNodes((prev) =>
      prev.map((node) => (node.id === nodeId ? { ...node, x: worldX - drag.grabX, y: worldY - drag.grabY } : node)),
    );
  };

  const onNodePointerUp = () => {
    nodeDragRef.current = null;
  };

  return (
    <div
      ref={canvasRef}
      className={`links-canvas${draggingCanvas ? " links-canvas--dragging" : ""}`}
      onPointerDown={onCanvasPointerDown}
      onPointerMove={onCanvasPointerMove}
      onPointerUp={onCanvasPointerUp}
      onPointerCancel={onCanvasPointerUp}
      aria-label="Smart Links graph canvas"
    >
      <div
        className="links-world"
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
      >
        <svg className="links-svg" aria-hidden="true">
          {edges.map((edge) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;
            const x1 = from.x + 236;
            const y1 = from.y + 84;
            const x2 = to.x;
            const y2 = to.y + 84;
            const curve = Math.max(60, Math.abs(x2 - x1) * 0.44);
            const d = `M ${x1} ${y1} C ${x1 + curve} ${y1}, ${x2 - curve} ${y2}, ${x2} ${y2}`;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const active =
              hoveredNodeId === edge.from ||
              hoveredNodeId === edge.to ||
              selectedId === from.file_id ||
              selectedId === to.file_id;
            const showLabel = showAllLabels || active;

            return (
              <g key={edge.id} style={{ transition: "opacity 180ms ease" }}>
                <path
                  d={d}
                  fill="none"
                  stroke={active ? "var(--focus-accent)" : "var(--border-strong)"}
                  strokeWidth={active ? 2.2 : 1.5}
                  opacity={active ? 0.92 : 0.42}
                />
                {active && (
                  <>
                    <circle cx={x1} cy={y1} r={3.5} fill="var(--focus-accent)" />
                    <circle cx={x2} cy={y2} r={3.5} fill="var(--safe)" />
                  </>
                )}
                {showLabel && (
                  <>
                    <rect
                      x={mx - 36}
                      y={my - 10}
                      width={72}
                      height={20}
                      rx={10}
                      fill="var(--surface)"
                      stroke="var(--border)"
                      strokeWidth={1}
                    />
                    <text
                      x={mx}
                      y={my + 3.5}
                      textAnchor="middle"
                      fill="var(--ink-secondary)"
                      fontSize="10"
                      fontFamily="Figtree, system-ui, sans-serif"
                      fontWeight="500"
                    >
                      {edge.label}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {nodes.map((node) => {
          const file = fileMap.get(node.file_id);
          const isSelected = selectedId === node.file_id;
          const isHovered = hoveredNodeId === node.id;
          const revealDetails = showAllTags || isHovered || isSelected;
          return (
            <div
              key={node.id}
              onPointerEnter={() => setHoveredNodeId(node.id)}
              onPointerLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
            >
              <article
                className={`link-node${isSelected ? " link-node--selected" : ""}`}
                style={{ left: node.x, top: node.y }}
                onPointerDown={(event) => onNodePointerDown(event, node)}
                onPointerMove={(event) => onNodePointerMove(event, node.id)}
                onPointerUp={onNodePointerUp}
                onDoubleClick={() => onOpenPreview(node.file_id)}
              >
                {file?.thumbnail_url && (
                  <div className="link-node-thumb">
                    <img src={file.thumbnail_url} alt="" />
                  </div>
                )}
                <div className="link-node-body">
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <KindBadge kind={file?.file_type ?? "other"} size="sm" />
                    <span className="truncate" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                      {file ? fileName(file.path) : `Node ${node.id}`}
                    </span>
                  </div>
                  <p className="muted truncate" style={{ fontSize: "0.72rem" }}>
                    {node.subtitle}
                  </p>
                  {revealDetails && (
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 3 }}>
                      {node.tags.map((tag) => (
                        <span
                          key={tag}
                          className="tag-chip"
                          style={{ height: 19, padding: "0 7px", fontSize: "0.65rem" }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </article>

              <AnimatePresence>
                {(isHovered || isSelected) && (
                  <Tooltip content="Add smart link">
                    <motion.button
                      type="button"
                      className="link-add-dot pressable"
                      aria-label="Add smart link"
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                      transition={{ type: "spring", bounce: 0.25, duration: 0.22 }}
                      style={{ left: node.x + 225, top: node.y + 73 }}
                      onClick={() => onAddLink(node.id)}
                    >
                      <Plus size={12} strokeWidth={2.5} />
                    </motion.button>
                  </Tooltip>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* View Options Popover (progressive disclosure instead of permanent clutter) */}
      <AnimatePresence>
        {optionsOpen && (
          <motion.div
            className="canvas-popover popover-surface"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={glassPanelVariants}
            style={{
              position: "absolute",
              left: "calc(50% - 118px)",
              bottom: 68,
              width: 236,
              padding: 12,
              transformOrigin: "bottom center",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.8rem" }}>
                <span>Always show labels</span>
                <Switch checked={showAllLabels} onChange={setShowAllLabels} ariaLabel="Always show edge labels" />
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.8rem" }}>
                <span>Always show tags</span>
                <Switch checked={showAllTags} onChange={setShowAllTags} ariaLabel="Always show node tags" />
              </div>
              <p className="muted" style={{ fontSize: "0.71rem", lineHeight: 1.4, paddingTop: 6, borderTop: "1px solid var(--border-subtle)" }}>
                Scroll to zoom · Drag background to pan · Drag cards to arrange · Layout saves automatically.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Frosted Bottom-Center Toolbar */}
      <div className="floating-toolbar" role="toolbar" aria-label="Canvas controls">
        <Tooltip content="Zoom out">
          <button
            type="button"
            className="btn btn--icon-sm btn--ghost pressable"
            aria-label="Zoom out"
            onClick={() => zoomByStep(-0.12)}
          >
            <Minus size={14} />
          </button>
        </Tooltip>
        <span className="tabular" style={{ fontSize: "0.75rem", fontWeight: 600, minWidth: 42, textAlign: "center" }}>
          {Math.round(zoom * 100)}%
        </span>
        <Tooltip content="Zoom in">
          <button
            type="button"
            className="btn btn--icon-sm btn--ghost pressable"
            aria-label="Zoom in"
            onClick={() => zoomByStep(0.12)}
          >
            <Plus size={14} />
          </button>
        </Tooltip>
        <span style={{ width: 1, height: 18, background: "var(--border)" }} aria-hidden="true" />
        <Tooltip content="Fit graph to view">
          <button
            type="button"
            className="btn btn--icon-sm btn--ghost pressable"
            aria-label="Fit graph to view"
            onClick={() => {
              hasUserViewportRef.current = true;
              fitCanvas();
            }}
          >
            <Maximize2 size={13} />
          </button>
        </Tooltip>
        <Tooltip content="Reset positions">
          <button
            type="button"
            className="btn btn--icon-sm btn--ghost pressable"
            aria-label="Reset card positions"
            onClick={() => {
              clearSavedState();
              hasUserViewportRef.current = false;
              nodesRef.current = initialNodes;
              setNodes(initialNodes);
              fitCanvas(initialNodes);
            }}
          >
            <RotateCcw size={13} />
          </button>
        </Tooltip>
        <Tooltip content="Display options">
          <button
            type="button"
            className={`btn btn--icon-sm pressable${optionsOpen ? " btn--primary" : " btn--ghost"}`}
            aria-label="Graph display options"
            aria-expanded={optionsOpen}
            onClick={() => setOptionsOpen((prev) => !prev)}
          >
            <SlidersHorizontal size={13} />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
