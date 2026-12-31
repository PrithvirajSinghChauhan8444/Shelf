import type {
  ApiErrorBody,
  FileDetails,
  FileListResponse,
  SearchMode,
  SearchResponse,
  ServiceStatus,
} from "../types";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (payload as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "http_error",
      error?.message ?? `Request failed with status ${response.status}`,
    );
  }

  return payload as T;
}

export function fetchStatus(): Promise<ServiceStatus> {
  return request<ServiceStatus>("/api/v1/status");
}

export function fetchFiles(): Promise<FileListResponse> {
  return request<FileListResponse>("/api/v1/files");
}

export function fetchFile(id: number): Promise<{ file: FileDetails }> {
  return request<{ file: FileDetails }>(`/api/v1/files/${id}`);
}

export function searchFiles(
  query: string,
  limit = 20,
  mode: SearchMode = "hybrid",
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query, limit: String(limit), mode });
  return request<SearchResponse>(`/api/v1/search?${params.toString()}`);
}

export function regenerateThumbnail(
  fileId: number,
): Promise<{ accepted: boolean; job_id: string }> {
  return request<{ accepted: boolean; job_id: string }>("/api/v1/thumbnails/regenerate", {
    method: "POST",
    body: JSON.stringify({ file_id: fileId }),
  });
}

export function reprocessPath(path: string): Promise<{ accepted: boolean; job_id: string }> {
  return request<{ accepted: boolean; job_id: string }>("/api/v1/reprocess", {
    method: "POST",
    body: JSON.stringify({ path }),
  });
}
