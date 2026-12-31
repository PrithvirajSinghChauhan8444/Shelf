import type { NavRoute } from "../types.ts";

export interface AppLocationState {
  route: NavRoute;
  chatSessionId: string | null;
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
  curation: "/curation",
  trash: "/trash",
  settings: "/settings",
};

const ROUTE_BY_SEGMENT: Readonly<Record<string, NavRoute>> = {
  library: "library",
  search: "search",
  timeline: "timeline",
  links: "links",
  curation: "curation",
  trash: "trash",
  settings: "settings",
};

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

function buildResolved(
  state: AppLocationState,
  canonicalUrl: string,
  needsReplace: boolean,
  migratedFromHash: boolean,
): ResolvedRoute {
  return {
    route: state.route,
    chatSessionId: state.chatSessionId,
    canonicalPath: buildRoutePath(state.route, state.chatSessionId),
    canonicalUrl,
    needsReplace,
    migratedFromHash,
  };
}

/**
 * Resolve a raw browser location into a canonical Shelf route and indicate
 * whether history.replaceState should normalize the visible URL.
 */
export function resolveRoute(
  rawPathname: string,
  options: ResolveRouteOptions = {},
): ResolvedRoute {
  const inputSearch = options.search ?? "";
  const inputHash = options.hash ?? "";
  const legacyTarget = extractLegacyHashPath(inputHash);
  const migratedFromHash = legacyTarget !== null;

  const parsedSource = migratedFromHash
    ? splitTarget(legacyTarget)
    : { pathname: rawPathname, search: inputSearch, hash: inputHash };

  const effectiveSearch = parsedSource.search || inputSearch;
  const effectiveHash = migratedFromHash ? parsedSource.hash : inputHash;
  const rawPath = parsedSource.pathname || "/";
  const normalizedPath = normalizePathname(rawPath);
  const originalUrl = `${rawPathname}${inputSearch}${inputHash}`;

  if (normalizedPath === "/") {
    const canonicalUrl = `/${effectiveSearch}${effectiveHash}`;
    return buildResolved(
      { route: DEFAULT_ROUTE, chatSessionId: null },
      canonicalUrl,
      migratedFromHash || originalUrl !== canonicalUrl,
      migratedFromHash,
    );
  }

  const segments = normalizedPath.slice(1).split("/");
  const firstLower = segments[0].toLowerCase();

  if (segments.length === 1 && ROOT_ALIAS_SEGMENTS.has(firstLower)) {
    const canonicalUrl = `/${effectiveSearch}${effectiveHash}`;
    return buildResolved(
      { route: DEFAULT_ROUTE, chatSessionId: null },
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
        { route: "chat", chatSessionId: sessionId },
        canonicalUrl,
        migratedFromHash || originalUrl !== canonicalUrl,
        migratedFromHash,
      );
    }
    return buildResolved(
      { route: DEFAULT_ROUTE, chatSessionId: null },
      "/",
      true,
      migratedFromHash,
    );
  }

  if (segments.length === 1) {
    const matchedRoute = ROUTE_BY_SEGMENT[firstLower];
    if (matchedRoute) {
      const canonicalPath = buildRoutePath(matchedRoute);
      const canonicalUrl = `${canonicalPath}${effectiveSearch}${effectiveHash}`;
      return buildResolved(
        { route: matchedRoute, chatSessionId: null },
        canonicalUrl,
        migratedFromHash || originalUrl !== canonicalUrl,
        migratedFromHash,
      );
    }
  }

  // Unknown paths fall back to Chat home with URL replacement.
  return buildResolved(
    { route: DEFAULT_ROUTE, chatSessionId: null },
    "/",
    true,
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
