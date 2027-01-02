import type { NavRoute } from "../types.ts";

export interface AppLocationState {
  route: NavRoute;
  chatSessionId: string | null;
  search: string;
  requestedPath: string | null;
}

export interface ResolveRouteOptions {
  search?: string;
  hash?: string;
}

export interface ResolvedRoute extends AppLocationState {
  canonicalPath: string;
  canonicalUrl: string;
  needsReplace: boolean;
  migratedFromHash: boolean;
}

export const DEFAULT_ROUTE: NavRoute = "chat";

export const VIEW_PATHS: Readonly<Record<NavRoute, string>> = {
  chat: "/",
  library: "/library",
  search: "/search",
  timeline: "/timeline",
  links: "/links",
  manage: "/manage",
  settings: "/settings",
  not_found: "/404",
};

const ROUTE_BY_SEGMENT: Readonly<Record<string, NavRoute>> = {
  library: "library",
  search: "search",
  timeline: "timeline",
  links: "links",
  manage: "manage",
  settings: "settings",
  "404": "not_found",
};

// Old split views normalize into the unified Manage page.
const LEGACY_MANAGE_SEGMENTS: ReadonlySet<string> = new Set(["curation", "trash"]);

const ROOT_ALIAS_SEGMENTS: ReadonlySet<string> = new Set([
  "home",
  "chat",
  "index.html",
]);

/**
 * Collapse duplicate slashes and trim trailing slashes while keeping "/" intact.
 */
export function normalizePathname(rawPathname: string): string {
  const trimmed = rawPathname.trim();
  if (!trimmed) return "/";
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, "/");
  if (collapsed.length > 1 && collapsed.endsWith("/")) {
    return collapsed.replace(/\/+$/, "") || "/";
  }
  return collapsed;
}

/**
 * Extract a legacy hash-router path (e.g. "#/library?x=1" -> "/library?x=1").
 * Returns null for empty hashes or standard in-page anchors like "#section".
 */
export function extractLegacyHashPath(hash: string): string | null {
  if (!hash || !hash.startsWith("#/")) return null;
  const candidate = hash.slice(1);
  return candidate.length > 0 ? candidate : "/";
}

function splitTarget(target: string): { pathname: string; search: string; hash: string } {
  const hashIndex = target.indexOf("#");
  const hash = hashIndex >= 0 ? target.slice(hashIndex) : "";
  const beforeHash = hashIndex >= 0 ? target.slice(0, hashIndex) : target;
  const queryIndex = beforeHash.indexOf("?");
  const search = queryIndex >= 0 ? beforeHash.slice(queryIndex) : "";
  const pathname = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  return { pathname, search, hash };
}

function decodeSessionSegment(rawSegment: string): string | null {
  if (!rawSegment) return null;
  try {
    const decoded = decodeURIComponent(rawSegment).trim();
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

/**
 * Build the canonical pathname for a Shelf route and optional chat session ID.
 */
export function buildRoutePath(route: NavRoute, chatSessionId?: string | null): string {
  if (route === "chat") {
    const trimmedSession = chatSessionId?.trim();
    if (trimmedSession) {
      return `/chat/${encodeURIComponent(trimmedSession)}`;
    }
    return VIEW_PATHS.chat;
  }
  return VIEW_PATHS[route];
}

export type QueryPatch = Record<string, string | null | undefined>;

/**
 * Parse a URL query string into a plain key/value record.
 * Duplicate keys keep the first value so state stays predictable.
 */
export function parseQueryString(search: string): Record<string, string> {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const record: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    if (!(key in record)) record[key] = value;
  }
  return record;
}

/**
 * Serialize a query record, omitting empty values. Returns "" or "?a=b".
 */
export function buildQueryString(params: Record<string, string | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    search.set(key, trimmed);
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

/**
 * Merge a patch into an existing query string. `null`/empty removes the key.
 */
export function updateQueryString(currentSearch: string, patch: QueryPatch): string {
  const next = parseQueryString(currentSearch);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined || value.trim() === "") {
      delete next[key];
    } else {
      next[key] = value;
    }
  }
  return buildQueryString(next);
}

function normalizeSearchInput(search: string): string {
  if (!search) return "";
  return search.startsWith("?") ? search : `?${search}`;
}

function buildResolved(
  state: AppLocationState,
  canonicalPath: string,
  canonicalUrl: string,
  needsReplace: boolean,
  migratedFromHash: boolean,
): ResolvedRoute {
  return {
    route: state.route,
    chatSessionId: state.chatSessionId,
    search: state.search,
    requestedPath: state.requestedPath,
    canonicalPath,
    canonicalUrl,
    needsReplace,
    migratedFromHash,
  };
}

function validRoute(
  route: NavRoute,
  search: string,
  hash: string,
  originalUrl: string,
  migratedFromHash: boolean,
): ResolvedRoute {
  const canonicalPath = buildRoutePath(route);
  const canonicalUrl = `${canonicalPath}${search}${hash}`;
  return buildResolved(
    { route, chatSessionId: null, search, requestedPath: null },
    canonicalPath,
    canonicalUrl,
    migratedFromHash || originalUrl !== canonicalUrl,
    migratedFromHash,
  );
}

function notFoundRoute(
  normalizedPath: string,
  search: string,
  hash: string,
  originalUrl: string,
  migratedFromHash: boolean,
): ResolvedRoute {
  const canonicalUrl = `${normalizedPath}${search}${hash}`;
  return buildResolved(
    { route: "not_found", chatSessionId: null, search, requestedPath: normalizedPath },
    normalizedPath,
    canonicalUrl,
    migratedFromHash || originalUrl !== canonicalUrl,
    migratedFromHash,
  );
}

/**
 * Resolve a raw browser location into a canonical Shelf route and indicate
 * whether history.replaceState should normalize the visible URL.
 */
export function resolveRoute(
  rawPathname: string,
  options: ResolveRouteOptions = {},
): ResolvedRoute {
  const inputSearch = normalizeSearchInput(options.search ?? "");
  const inputHash = options.hash ?? "";
  const legacyTarget = extractLegacyHashPath(inputHash);
  const migratedFromHash = legacyTarget !== null;

  const parsedSource = migratedFromHash
    ? splitTarget(legacyTarget)
    : { pathname: rawPathname, search: inputSearch, hash: inputHash };

  const effectiveSearch = normalizeSearchInput(parsedSource.search || inputSearch);
  const effectiveHash = migratedFromHash ? parsedSource.hash : inputHash;
  const rawPath = parsedSource.pathname || "/";
  const normalizedPath = normalizePathname(rawPath);
  const originalUrl = `${rawPathname}${inputSearch}${inputHash}`;

  if (normalizedPath === "/") {
    const canonicalPath = buildRoutePath("chat");
    const canonicalUrl = `${canonicalPath}${effectiveSearch}${effectiveHash}`;
    return buildResolved(
      { route: "chat", chatSessionId: null, search: effectiveSearch, requestedPath: null },
      canonicalPath,
      canonicalUrl,
      migratedFromHash || originalUrl !== canonicalUrl,
      migratedFromHash,
    );
  }

  const segments = normalizedPath.slice(1).split("/");
  const firstLower = segments[0].toLowerCase();

  if (segments.length === 1 && ROOT_ALIAS_SEGMENTS.has(firstLower)) {
    const canonicalPath = buildRoutePath("chat");
    const canonicalUrl = `${canonicalPath}${effectiveSearch}${effectiveHash}`;
    return buildResolved(
      { route: "chat", chatSessionId: null, search: effectiveSearch, requestedPath: null },
      canonicalPath,
      canonicalUrl,
      true,
      migratedFromHash,
    );
  }

  if (segments.length === 2 && firstLower === "chat") {
    const sessionId = decodeSessionSegment(segments[1]);
    if (sessionId) {
      const canonicalPath = buildRoutePath("chat", sessionId);
      const canonicalUrl = `${canonicalPath}${effectiveSearch}${effectiveHash}`;
      return buildResolved(
        {
          route: "chat",
          chatSessionId: sessionId,
          search: effectiveSearch,
          requestedPath: null,
        },
        canonicalPath,
        canonicalUrl,
        migratedFromHash || originalUrl !== canonicalUrl,
        migratedFromHash,
      );
    }
    return notFoundRoute(
      normalizedPath,
      effectiveSearch,
      effectiveHash,
      originalUrl,
      migratedFromHash,
    );
  }

  if (segments.length === 1) {
    const matchedRoute =
      ROUTE_BY_SEGMENT[firstLower] ??
      (LEGACY_MANAGE_SEGMENTS.has(firstLower) ? "manage" : undefined);
    if (matchedRoute === "not_found") {
      return buildResolved(
        {
          route: "not_found",
          chatSessionId: null,
          search: effectiveSearch,
          requestedPath: null,
        },
        VIEW_PATHS.not_found,
        `${VIEW_PATHS.not_found}${effectiveSearch}${effectiveHash}`,
        migratedFromHash ||
          originalUrl !== `${VIEW_PATHS.not_found}${effectiveSearch}${effectiveHash}`,
        migratedFromHash,
      );
    }
    if (matchedRoute) {
      return validRoute(
        matchedRoute,
        effectiveSearch,
        effectiveHash,
        originalUrl,
        migratedFromHash,
      );
    }
  }

  // Unknown paths render the catch-all 404 route without overwriting the URL,
  // so dead deep links stay shareable and diagnosable.
  return notFoundRoute(
    normalizedPath,
    effectiveSearch,
    effectiveHash,
    originalUrl,
    migratedFromHash,
  );
}

/**
 * Resolve the current window location, defaulting safely outside a browser DOM.
 */
export function readCurrentRoute(): ResolvedRoute {
  if (typeof window === "undefined") {
    return resolveRoute("/");
  }
  return resolveRoute(window.location.pathname, {
    search: window.location.search,
    hash: window.location.hash,
  });
}

/**
 * Push or replace the browser URL only when it differs from the active URL.
 * Returns true if window.history was mutated.
 */
export function syncBrowserUrl(targetUrl: string, mode: "push" | "replace"): boolean {
  if (typeof window === "undefined") return false;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (currentUrl === targetUrl) return false;
  if (mode === "replace") {
    window.history.replaceState(null, "", targetUrl);
  } else {
    window.history.pushState(null, "", targetUrl);
  }
  return true;
}
