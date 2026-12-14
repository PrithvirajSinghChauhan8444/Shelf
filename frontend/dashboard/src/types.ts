export type FileType = "image" | "video" | "document" | "audio" | "other";

export type SearchMode = "hybrid" | "text" | "semantic";

export interface FileSummary {
  id: number;
  path: string;
  content_hash: string;
  file_type: FileType;
  size_bytes: number;
  thumbnail_url?: string;
  captured_at?: string;
}

export interface FileDetails extends FileSummary {
  status: "active" | "missing" | "trashed";
  metadata: Record<string, string | number | boolean | null>;
  tags: string[];
  favorite: boolean;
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
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  total: number;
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
