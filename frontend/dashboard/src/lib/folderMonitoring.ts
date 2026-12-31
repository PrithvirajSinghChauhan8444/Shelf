import type { FileType, MonitoringConfig, PrivacyScope, WatchedFolder } from "../types";

const MONITORING_STORAGE_KEY = "shelf_monitoring_config_v1";
const PREVIEW_FOLDERS_STORAGE_KEY = "shelf_preview_folders_v1";

export const ALL_MONITORED_TYPES: Array<{ value: FileType; label: string }> = [
  { value: "image", label: "Photos" },
  { value: "video", label: "Videos" },
  { value: "document", label: "Documents" },
  { value: "audio", label: "Audio" },
  { value: "other", label: "Other" },
];

export const DEFAULT_FILE_TYPES: FileType[] = ["image", "video", "document", "audio"];

export const DEFAULT_MONITORING_CONFIG: MonitoringConfig = {
  debounce_ms: 500,
  pending_deletion_ttl_s: 5,
  ignore_hidden: true,
  follow_symlinks: false,
  auto_index_new: true,
  auto_duplicates: true,
  global_ignore_patterns: [".git", "node_modules", ".DS_Store", "*.tmp", "*.part", "Thumbs.db"],
};

export const PRESET_FOLDER_PATHS = [
  "~/Pictures",
  "~/Documents",
  "~/Videos",
  "~/Music",
  "~/Downloads",
];

export const PRESET_IGNORE_PATTERNS = [
  ".git",
  "node_modules",
  ".cache",
  "__pycache__",
  "*.tmp",
  "*.part",
  "*.bak",
  ".DS_Store",
];

export const PRIVACY_OPTIONS: Array<{ value: PrivacyScope; label: string }> = [
  { value: "local", label: "Local only" },
  { value: "cloud_allowed", label: "Cloud AI" },
  { value: "excluded", label: "Excluded" },
];

export const DEBOUNCE_OPTIONS = [
  { value: "250", label: "250 ms" },
  { value: "500", label: "500 ms (default)" },
  { value: "1000", label: "1 second" },
  { value: "2000", label: "2 seconds" },
  { value: "5000", label: "5 seconds" },
];

export const DELETION_TTL_OPTIONS = [
  { value: "5", label: "5 s (default)" },
  { value: "15", label: "15 seconds" },
  { value: "30", label: "30 seconds" },
  { value: "60", label: "60 seconds" },
];

/** Normalizes user-entered paths while preserving leading `~/` or `/` roots. */
export function normalizeFolderPath(raw: string): string {
  const trimmed = raw.trim().replace(/\\/g, "/").replace(/\/{2,}/g, "/");
  if (!trimmed) return "";
  if (trimmed === "/" || trimmed === "~") return trimmed;
  return trimmed.replace(/\/+$/, "");
}

export function folderDisplayName(folderPath: string): string {
  const normalized = normalizeFolderPath(folderPath);
  if (!normalized || normalized === "/") return "Root";
  if (normalized === "~") return "Home";
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? normalized;
}

export function validateFolderPath(
  raw: string,
  existingFolders: WatchedFolder[],
): string | null {
  const normalized = normalizeFolderPath(raw);
  if (!normalized) {
    return "Enter a folder path on your system (for example ~/Pictures or /media/photos).";
  }
  const isAbsoluteOrHome =
    normalized.startsWith("/") ||
    normalized.startsWith("~/") ||
    normalized === "~" ||
    /^[A-Za-z]:\//.test(normalized);
  if (!isAbsoluteOrHome) {
    return "Use a full path starting with /, ~/, or a drive letter (e.g. ~/Pictures).";
  }
  const lower = normalized.toLowerCase();
  const duplicate = existingFolders.some(
    (folder) => normalizeFolderPath(folder.path).toLowerCase() === lower,
  );
  if (duplicate) {
    return "That folder is already in your watched list.";
  }
  return null;
}

export function privacyBadgeInfo(privacy: PrivacyScope): { label: string; tone: string } {
  if (privacy === "cloud_allowed") {
    return { label: "Cloud opt-in", tone: "signal-pill signal-pill--review" };
  }
  if (privacy === "excluded") {
    return { label: "AI excluded", tone: "signal-pill" };
  }
  return { label: "Local only", tone: "signal-pill signal-pill--safe" };
}

export function updateFolderById(
  folders: WatchedFolder[],
  folderId: string,
  updater: (folder: WatchedFolder) => WatchedFolder,
): WatchedFolder[] {
  return folders.map((folder) => {
    if (folder.id === folderId) {
      return updater(folder);
    }
    if (!folder.children?.length) return folder;
    let changed = false;
    const nextChildren = folder.children.map((child) => {
      if (child.id !== folderId) return child;
      changed = true;
      return updater(child);
    });
    return changed ? { ...folder, children: nextChildren } : folder;
  });
}

export function readSavedMonitoringConfig(): MonitoringConfig {
  if (typeof window === "undefined") return DEFAULT_MONITORING_CONFIG;
  try {
    const raw = window.localStorage.getItem(MONITORING_STORAGE_KEY);
    if (!raw) return DEFAULT_MONITORING_CONFIG;
    const parsed = JSON.parse(raw) as Partial<MonitoringConfig>;
    return {
      debounce_ms: typeof parsed.debounce_ms === "number" ? parsed.debounce_ms : DEFAULT_MONITORING_CONFIG.debounce_ms,
      pending_deletion_ttl_s:
        typeof parsed.pending_deletion_ttl_s === "number"
          ? parsed.pending_deletion_ttl_s
          : DEFAULT_MONITORING_CONFIG.pending_deletion_ttl_s,
      ignore_hidden:
        typeof parsed.ignore_hidden === "boolean"
          ? parsed.ignore_hidden
          : DEFAULT_MONITORING_CONFIG.ignore_hidden,
      follow_symlinks:
        typeof parsed.follow_symlinks === "boolean"
          ? parsed.follow_symlinks
          : DEFAULT_MONITORING_CONFIG.follow_symlinks,
      auto_index_new:
        typeof parsed.auto_index_new === "boolean"
          ? parsed.auto_index_new
          : DEFAULT_MONITORING_CONFIG.auto_index_new,
      auto_duplicates:
        typeof parsed.auto_duplicates === "boolean"
          ? parsed.auto_duplicates
          : DEFAULT_MONITORING_CONFIG.auto_duplicates,
      global_ignore_patterns: Array.isArray(parsed.global_ignore_patterns)
        ? parsed.global_ignore_patterns.filter((item): item is string => typeof item === "string")
        : DEFAULT_MONITORING_CONFIG.global_ignore_patterns,
    };
  } catch {
    return DEFAULT_MONITORING_CONFIG;
  }
}

export function saveMonitoringConfig(config: MonitoringConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MONITORING_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or restricted context errors.
  }
}

export function readSavedPreviewFolders(fallback: WatchedFolder[]): WatchedFolder[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(PREVIEW_FOLDERS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return parsed as WatchedFolder[];
  } catch {
    return fallback;
  }
}

export function savePreviewFolders(folders: WatchedFolder[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREVIEW_FOLDERS_STORAGE_KEY, JSON.stringify(folders));
  } catch {
    // Ignore storage quota or restricted context errors.
  }
}
