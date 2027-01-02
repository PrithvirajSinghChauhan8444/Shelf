import type { LibraryView as LibraryViewComponent } from "../components/views/LibraryView";
import type { SearchView as SearchViewComponent } from "../components/views/SearchView";
import type { ChatView as ChatViewComponent } from "../components/views/ChatView";
import type { TimelineView as TimelineViewComponent } from "../components/views/TimelineView";
import type { SmartLinksView as SmartLinksViewComponent } from "../components/views/SmartLinksView";
import type { ManageView as ManageViewComponent } from "../components/views/ManageView";
import type { SettingsView as SettingsViewComponent } from "../components/views/SettingsView";
import type { NavRoute } from "../types";

type LoadableRoute = Exclude<NavRoute, "not_found">;

interface RouteLoaderMap {
  library: () => Promise<{ default: typeof LibraryViewComponent }>;
  search: () => Promise<{ default: typeof SearchViewComponent }>;
  chat: () => Promise<{ default: typeof ChatViewComponent }>;
  timeline: () => Promise<{ default: typeof TimelineViewComponent }>;
  links: () => Promise<{ default: typeof SmartLinksViewComponent }>;
  manage: () => Promise<{ default: typeof ManageViewComponent }>;
  settings: () => Promise<{ default: typeof SettingsViewComponent }>;
}

/**
 * Route-level code-splitting loaders shared by React.lazy() and prefetching.
 * Each loader returns a module with a default export so lazy() can consume it.
 */
export const ROUTE_LOADERS: RouteLoaderMap = {
  library: () =>
    import("../components/views/LibraryView").then((module) => ({ default: module.LibraryView })),
  search: () =>
    import("../components/views/SearchView").then((module) => ({ default: module.SearchView })),
  chat: () =>
    import("../components/views/ChatView").then((module) => ({ default: module.ChatView })),
  timeline: () =>
    import("../components/views/TimelineView").then((module) => ({ default: module.TimelineView })),
  links: () =>
    import("../components/views/SmartLinksView").then((module) => ({ default: module.SmartLinksView })),
  manage: () =>
    import("../components/views/ManageView").then((module) => ({ default: module.ManageView })),
  settings: () =>
    import("../components/views/SettingsView").then((module) => ({ default: module.SettingsView })),
};

const prefetched = new Set<LoadableRoute>();

export function prefetchRoute(route: NavRoute): void {
  if (route === "not_found" || prefetched.has(route)) return;
  prefetched.add(route);
  void ROUTE_LOADERS[route]().catch(() => {
    prefetched.delete(route);
  });
}

/** Warm all primary view chunks during browser idle time. */
export function prefetchRoutesOnIdle(routes: NavRoute[]): () => void {
  const loadable = routes.filter((route): route is LoadableRoute => route !== "not_found");
  const run = () => loadable.forEach((route) => prefetchRoute(route));
  const idleApi = (window as Window & {
    requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  });
  if (typeof idleApi.requestIdleCallback === "function") {
    const id = idleApi.requestIdleCallback(run, { timeout: 2500 });
    return () => idleApi.cancelIdleCallback?.(id);
  }
  const timer = window.setTimeout(run, 1200);
  return () => window.clearTimeout(timer);
}
