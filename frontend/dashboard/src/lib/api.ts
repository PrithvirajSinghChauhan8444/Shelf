import type {
  ApiErrorBody,
  FileDetails,
  FileListResponse,
  SearchMode,
  SearchResponse,
  ServiceStatus,
} from "../types";
import { ApiError } from "./apiError";
import { retryWithBackoff } from "./retry";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export { ApiError };

interface RequestOptions extends RequestInit {
  /** Disable automatic transient-error retries (e.g. non-idempotent POSTs). */
  retry?: boolean;
  maxAttempts?: number;
}

export function createIdempotencyKey(prefix = "shelf"): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

async function performRequest<T>(path: string, init?: RequestOptions): Promise<T> {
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

async function request<T>(path: string, init?: RequestOptions): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const canRetry = init?.retry ?? (method === "GET" || method === "HEAD");
  const signal = init?.signal ?? undefined;
  if (!canRetry) return performRequest<T>(path, init);
  return retryWithBackoff(() => performRequest<T>(path, init), {
    maxAttempts: init?.maxAttempts ?? 3,
    baseDelayMs: 220,
    maxDelayMs: 1800,
    signal,
  });
}

export function fetchStatus(signal?: AbortSignal): Promise<ServiceStatus> {
  return request<ServiceStatus>("/api/v1/status", { signal });
}

export function fetchFiles(
  options: { cursor?: string; limit?: number; signal?: AbortSignal } = {},
): Promise<FileListResponse> {
  const params = new URLSearchParams();
  if (options.cursor) params.set("cursor", options.cursor);
  if (typeof options.limit === "number") params.set("limit", String(options.limit));
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return request<FileListResponse>(`/api/v1/files${suffix}`, { signal: options.signal });
}

export function fetchFile(id: number, signal?: AbortSignal): Promise<{ file: FileDetails }> {
  return request<{ file: FileDetails }>(`/api/v1/files/${id}`, { signal });
}

export function searchFiles(
  query: string,
  limit = 20,
  mode: SearchMode = "hybrid",
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query, limit: String(limit), mode });
  return request<SearchResponse>(`/api/v1/search?${params.toString()}`, { signal });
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

/**
 * Write helper with idempotency key + optional optimistic-concurrency token.
 * Phase 2 write endpoints accept these headers per the shared API contract.
 */
export function writeFileMutation<T>(
  path: string,
  body: unknown,
  options: { idempotencyKey?: string; ifMatch?: string; signal?: AbortSignal } = {},
): Promise<T> {
  return request<T>(path, {
    method: "PATCH",
    body: JSON.stringify(body),
    retry: false,
    signal: options.signal,
    headers: {
      "Idempotency-Key": options.idempotencyKey ?? createIdempotencyKey(),
      ...(options.ifMatch ? { "If-Match": options.ifMatch } : {}),
    },
  });
}

export function updateFileFavorite(fileId: number, favorite: boolean): Promise<{ file: FileDetails }> {
  return writeFileMutation<{ file: FileDetails }>(`/api/v1/files/${fileId}`, { favorite });
}

export function updateFileNotes(fileId: number, notes: string): Promise<{ file: FileDetails }> {
  return writeFileMutation<{ file: FileDetails }>(`/api/v1/files/${fileId}`, { notes });
}
