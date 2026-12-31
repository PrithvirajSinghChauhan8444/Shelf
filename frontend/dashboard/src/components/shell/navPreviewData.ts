import { fileName, formatShortDate } from "../../lib/format";
import type {
  ChatSession,
  CurationInsight,
  DataSourceMode,
  DuplicateGroup,
  FileSummary,
  FileType,
  JobRecord,
  NavRoute,
  ProcessingEngine,
  SearchMode,
  SearchResult,
  SmartLinkEdge,
  SmartLinkNode,
  TagRecord,
  ThemePreference,
  TrashRecord,
  WatchedFolder,
} from "../../types";

export interface LibraryPreview {
  kind: "library";
  totalFiles: number;
  totalBytes: number;
  folderCount: number;
  breakdown: Array<{ type: FileType; count: number; color: string }>;
  recentFiles: Array<{ id: number; name: string; fileType: FileType; thumbnailUrl?: string }>;
}

export interface SearchPreview {
  kind: "search";
  indexedCount: number;
  totalFiles: number;
  mode: SearchMode;
  lastQuery: string;
  lastHitCount: number | null;
  topTags: string[];
}

export interface ChatPreview {
  kind: "chat";
  sessionCount: number;
  messageCount: number;
  pinnedCount: number;
  latestTitle: string | null;
  latestSnippet: string | null;
}

export interface TimelinePreview {
  kind: "timeline";
  datedCount: number;
  latestLabel: string;
  bars: Array<{ key: string; label: string; count: number; ratio: number }>;
}

export interface LinksPreview {
  kind: "links";
  nodeCount: number;
  edgeCount: number;
  topPair: { fromName: string; toName: string; label: string } | null;
}

export interface CurationPreview {
  kind: "curation";
  duplicateGroups: number;
  reclaimBytes: number;
  activeJobs: number;
  failedJobs: number;
  insightCount: number;
  topInsightTitle: string | null;
}

export interface TrashPreview {
  kind: "trash";
  itemCount: number;
  totalBytes: number;
  soonestDaysLeft: number | null;
  sampleNames: string[];
}

export interface SettingsPreview {
  kind: "settings";
  themeLabel: string;
  engineLabel: string;
  dataSourceLabel: string;
  folderCount: number;
  watchingCount: number;
}

export type NavPreviewData =
  | LibraryPreview
  | SearchPreview
  | ChatPreview
  | TimelinePreview
  | LinksPreview
  | CurationPreview
  | TrashPreview
  | SettingsPreview;

export type NavPreviewMap = Record<NavRoute, NavPreviewData>;

export interface NavPreviewBuildInput {
  files: FileSummary[];
  folders: WatchedFolder[];
  tags: TagRecord[];
  searchQuery: string;
  searchMode: SearchMode;
  searchResults: SearchResult[] | null;
  nodes: SmartLinkNode[];
  edges: SmartLinkEdge[];
  duplicates: DuplicateGroup[];
  jobs: JobRecord[];
  insights: CurationInsight[];
  trashItems: TrashRecord[];
  chatSessions: ChatSession[];
  themePref: ThemePreference;
  engine: ProcessingEngine;
  dataSource: DataSourceMode;
}

const KIND_COLOR: Record<FileType, string> = {
  image: "var(--kind-photo)",
  video: "var(--kind-video)",
  document: "var(--kind-document)",
  audio: "var(--kind-audio)",
  other: "var(--kind-other)",
};

const THEME_LABEL: Record<ThemePreference, string> = {
  dark: "Dark",
  light: "Light",
  system: "Auto",
};

const ENGINE_LABEL: Record<ProcessingEngine, string> = {
  local_llm: "Local LLM",
  cloud_api: "Cloud API",
  cpu_only: "CPU Only",
};

function buildLibraryPreview(files: FileSummary[], folders: WatchedFolder[]): LibraryPreview {
  const counts: Record<FileType, number> = { image: 0, document: 0, video: 0, audio: 0, other: 0 };
  let totalBytes = 0;
  for (const file of files) {
    counts[file.file_type] += 1;
    totalBytes += file.size_bytes;
  }

  const recentFiles = [...files]
    .sort((a, b) => (b.captured_at ?? b.modified_at ?? "").localeCompare(a.captured_at ?? a.modified_at ?? ""))
    .slice(0, 3)
    .map((file) => ({
      id: file.id,
      name: fileName(file.path),
      fileType: file.file_type,
      thumbnailUrl: file.thumbnail_url,
    }));

  const breakdown = (["image", "document", "video", "audio", "other"] as FileType[])
    .filter((type) => counts[type] > 0)
    .map((type) => ({ type, count: counts[type], color: KIND_COLOR[type] }));

  return {
    kind: "library",
    totalFiles: files.length,
    totalBytes,
    folderCount: folders.length,
    breakdown,
    recentFiles,
  };
}

function buildTimelinePreview(files: FileSummary[]): TimelinePreview {
  const byDay = new Map<string, number>();
  let latestIso = "";

  for (const file of files) {
    const iso = file.captured_at ?? file.modified_at;
    if (!iso) continue;
    const dayKey = iso.slice(0, 10);
    byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + 1);
    if (!latestIso || iso > latestIso) latestIso = iso;
  }

  const sortedDays = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-7);
  const maxCount = Math.max(1, ...sortedDays.map((entry) => entry[1]));

  return {
    kind: "timeline",
    datedCount: [...byDay.values()].reduce((sum, n) => sum + n, 0),
    latestLabel: latestIso ? formatShortDate(latestIso) : "No dated items",
    bars: sortedDays.map(([key, count]) => ({
      key,
      label: key.slice(5),
      count,
      ratio: Math.max(0.18, count / maxCount),
    })),
  };
}

function buildLinksPreview(
  files: FileSummary[],
  nodes: SmartLinkNode[],
  edges: SmartLinkEdge[],
): LinksPreview {
  const fileById = new Map(files.map((file) => [file.id, file]));
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const strongest = [...edges].sort((a, b) => b.score - a.score)[0];

  let topPair: LinksPreview["topPair"] = null;
  if (strongest) {
    const fromNode = nodeById.get(strongest.from);
    const toNode = nodeById.get(strongest.to);
    const fromFile = fromNode ? fileById.get(fromNode.file_id) : undefined;
    const toFile = toNode ? fileById.get(toNode.file_id) : undefined;
    if (fromFile && toFile) {
      topPair = {
        fromName: fileName(fromFile.path),
        toName: fileName(toFile.path),
        label: strongest.label,
      };
    }
  }

  return {
    kind: "links",
    nodeCount: nodes.length,
    edgeCount: edges.length,
    topPair,
  };
}

function buildCurationPreview(
  duplicates: DuplicateGroup[],
  jobs: JobRecord[],
  insights: CurationInsight[],
): CurationPreview {
  const reclaimBytes = duplicates.reduce((sum, group) => sum + group.reclaim_bytes, 0);
  const activeJobs = jobs.filter((job) => job.status === "running" || job.status === "queued").length;
  const failedJobs = jobs.filter((job) => job.status === "failed").length;

  return {
    kind: "curation",
    duplicateGroups: duplicates.length,
    reclaimBytes,
    activeJobs,
    failedJobs,
    insightCount: insights.length,
    topInsightTitle: insights[0]?.title ?? null,
  };
}

function buildTrashPreview(trashItems: TrashRecord[]): TrashPreview {
  const totalBytes = trashItems.reduce((sum, item) => sum + item.size_bytes, 0);
  const soonestDaysLeft =
    trashItems.length > 0 ? Math.min(...trashItems.map((item) => item.days_left)) : null;

  return {
    kind: "trash",
    itemCount: trashItems.length,
    totalBytes,
    soonestDaysLeft,
    sampleNames: trashItems.slice(0, 2).map((item) => item.name),
  };
}

function buildChatPreview(sessions: ChatSession[]): ChatPreview {
  const sorted = [...sessions].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const latest = sorted[0] ?? null;
  const lastMsg = latest?.messages[latest.messages.length - 1];
  return {
    kind: "chat",
    sessionCount: sessions.length,
    messageCount: sessions.reduce((sum, s) => sum + s.messages.length, 0),
    pinnedCount: sessions.filter((s) => s.pinned).length,
    latestTitle: latest?.title ?? null,
    latestSnippet: lastMsg ? lastMsg.content.replace(/\s+/g, " ").trim() : null,
  };
}

export function buildNavPreviews(input: NavPreviewBuildInput): NavPreviewMap {
  const indexedCount = input.files.filter((file) => file.indexed !== false).length;
  const watchingCount = input.folders.filter((folder) => folder.watching).length;

  return {
    library: buildLibraryPreview(input.files, input.folders),
    search: {
      kind: "search",
      indexedCount,
      totalFiles: input.files.length,
      mode: input.searchMode,
      lastQuery: input.searchQuery.trim(),
      lastHitCount: input.searchResults ? input.searchResults.length : null,
      topTags: input.tags.slice(0, 4).map((tag) => tag.name),
    },
    chat: buildChatPreview(input.chatSessions),
    timeline: buildTimelinePreview(input.files),
    links: buildLinksPreview(input.files, input.nodes, input.edges),
    curation: buildCurationPreview(input.duplicates, input.jobs, input.insights),
    trash: buildTrashPreview(input.trashItems),
    settings: {
      kind: "settings",
      themeLabel: THEME_LABEL[input.themePref],
      engineLabel: ENGINE_LABEL[input.engine],
      dataSourceLabel: input.dataSource === "live" ? "Live API" : "Preview",
      folderCount: input.folders.length,
      watchingCount,
    },
  };
}