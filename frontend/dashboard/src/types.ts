export type FileType = "image" | "video" | "document" | "audio" | "other";

export type SearchMode = "hybrid" | "text" | "semantic";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export type HomeBackdropScene =
  | "koi_pond"
  | "forest"
  | "falling_leaves"
  | "landscape"
  | "village"
  | "space"
  | "botanical"
  | "none";

export type NavRoute =
  | "library"
  | "search"
  | "chat"
  | "timeline"
  | "links"
  | "manage"
  | "settings"
  | "not_found";

export interface BatchItemResult {
  file_id: number;
  ok: boolean;
  error_code?: string;
  error_reason?: string;
}

export interface BatchResponse {
  results: BatchItemResult[];
  succeeded: number;
  failed: number;
}

export interface BatchReportEntry {
  operation: string;
  total: number;
  succeeded: number;
  failed: BatchItemResult[];
}

export type DataSourceMode = "live" | "preview";

export type PrivacyScope = "local" | "cloud_allowed" | "excluded";

export type ProcessingEngine = "local_llm" | "cloud_api" | "cpu_only";

export interface FileSummary {
  id: number;
  path: string;
  content_hash: string;
  file_type: FileType;
  size_bytes: number;
  thumbnail_url?: string;
  thumbnail_srcset?: string;
  thumbnail_width?: number;
  thumbnail_height?: number;
  captured_at?: string;
  modified_at?: string;
  favorite?: boolean;
  tags?: string[];
  folder?: string;
  privacy?: PrivacyScope;
  indexed?: boolean;
  snippet?: string;
}

export interface FileDetails extends FileSummary {
  status: "active" | "missing" | "trashed";
  metadata: Record<string, string | number | boolean | null>;
  tags: string[];
  tag_sources?: Record<string, "manual" | "ai">;
  favorite: boolean;
  notes?: string;
  versions?: DocumentVersion[];
  linked_ids?: number[];
  ai_summary?: string;
}

export interface DocumentVersion {
  version: number;
  saved_at: string;
  size_bytes: number;
  hash_prefix: string;
  note: string;
}

export interface WatchedFolder {
  id: string;
  name: string;
  path: string;
  file_count: number;
  size_bytes: number;
  privacy: PrivacyScope;
  watching: boolean;
  last_scan: string;
  recursive?: boolean;
  ignore_patterns?: string[];
  file_types?: FileType[];
  scanning?: boolean;
  scan_progress?: number;
  source?: "default" | "user";
  children?: WatchedFolder[];
}

export interface MonitoringConfig {
  debounce_ms: number;
  pending_deletion_ttl_s: number;
  ignore_hidden: boolean;
  follow_symlinks: boolean;
  auto_index_new: boolean;
  auto_duplicates: boolean;
  global_ignore_patterns: string[];
}

export interface TagRecord {
  id: number;
  name: string;
  source: "manual" | "ai";
  count: number;
}

export interface FileListResponse {
  files: FileSummary[];
  total: number;
}

export interface SearchResult {
  file_id: number;
  path: string;
  file_type: FileType;
  score: number;
  snippet: string;
  matched_field?: "content" | "name" | "metadata" | "semantic";
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  total: number;
  answer?: string;
  citations?: number[];
}

export interface ServiceStatus {
  service: string;
  phase: number;
  status: string;
  time: string;
  data_dir: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export interface SmartLinkNode {
  id: string;
  file_id: number;
  x: number;
  y: number;
  kind: "media" | "document" | "collection";
  subtitle: string;
  tags: string[];
}

export interface SmartLinkEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  score: number;
}

export interface DuplicateGroup {
  id: string;
  content_hash: string;
  kind: "exact" | "near_duplicate" | "versions";
  file_ids: number[];
  reclaim_bytes: number;
  recommendation: string;
}

export interface JobRecord {
  id: string;
  kind: "thumbnail" | "metadata" | "embedding" | "duplicate_scan";
  file_path: string;
  status: "queued" | "running" | "succeeded" | "failed";
  source: "watcher" | "user";
  updated_at: string;
  duration_ms: number;
}

export interface TrashRecord {
  file_id: number;
  name: string;
  original_path: string;
  file_type: FileType;
  size_bytes: number;
  trashed_at: string;
  restore_after: string;
  days_left: number;
  thumbnail_url?: string;
}

export interface CurationInsight {
  id: string;
  title: string;
  detail: string;
  action_label: string;
  tone: "info" | "review" | "safe";
}

export type ChatRole = "user" | "assistant";

export interface ChatCitation {
  file_id: number;
  path: string;
  file_type: FileType;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  created_at: string;
  citations?: ChatCitation[];
  mode?: SearchMode;
  context_label?: string;
  status?: "ready" | "error";
}

export interface ChatSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  pinned?: boolean;
  route_context?: NavRoute;
  mode: SearchMode;
  messages: ChatMessage[];
}
