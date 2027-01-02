import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_ROUTE,
  VIEW_PATHS,
  buildQueryString,
  buildRoutePath,
  extractLegacyHashPath,
  normalizePathname,
  parseQueryString,
  resolveRoute,
  syncBrowserUrl,
  updateQueryString,
} from "../src/lib/appRoutes.ts";

test("VIEW_PATHS exposes canonical deep-link URLs for every Shelf view", () => {
  assert.equal(DEFAULT_ROUTE, "chat");
  assert.deepEqual(VIEW_PATHS, {
    chat: "/",
    library: "/library",
    search: "/search",
    timeline: "/timeline",
    links: "/links",
    manage: "/manage",
    settings: "/settings",
    not_found: "/404",
  });
});

test("resolveRoute maps canonical view URLs without triggering replaceState", () => {
  for (const [route, path] of Object.entries(VIEW_PATHS)) {
    if (route === "not_found") continue;
    const resolved = resolveRoute(path);
    assert.equal(resolved.route, route);
    assert.equal(resolved.chatSessionId, null);
    assert.equal(resolved.canonicalPath, path);
    assert.equal(resolved.canonicalUrl, path);
    assert.equal(resolved.needsReplace, false);
    assert.equal(resolved.migratedFromHash, false);
  }
});

test("resolveRoute preserves query strings and standard hashes on valid routes", () => {
  const withQuery = resolveRoute("/search", { search: "?q=tokyo", hash: "#top" });
  assert.equal(withQuery.route, "search");
  assert.equal(withQuery.canonicalPath, "/search");
  assert.equal(withQuery.canonicalUrl, "/search?q=tokyo#top");
  assert.equal(withQuery.needsReplace, false);
  assert.equal(withQuery.migratedFromHash, false);
});

test("resolveRoute decodes and encodes chat session deep links cleanly", () => {
  const simple = resolveRoute("/chat/sess-abc-123");
  assert.equal(simple.route, "chat");
  assert.equal(simple.chatSessionId, "sess-abc-123");
  assert.equal(simple.canonicalPath, "/chat/sess-abc-123");
  assert.equal(simple.canonicalUrl, "/chat/sess-abc-123");
  assert.equal(simple.needsReplace, false);

  const mixedCase = resolveRoute("/chat/Session_Alpha");
  assert.equal(mixedCase.chatSessionId, "Session_Alpha");
  assert.equal(mixedCase.canonicalPath, "/chat/Session_Alpha");
  assert.equal(mixedCase.needsReplace, false);

  const encoded = resolveRoute("/chat/team%20notes%2F2026");
  assert.equal(encoded.chatSessionId, "team notes/2026");
  assert.equal(encoded.canonicalPath, "/chat/team%20notes%2F2026");
  assert.equal(encoded.needsReplace, false);

  assert.equal(buildRoutePath("chat", "team notes/2026"), "/chat/team%20notes%2F2026");
  assert.equal(buildRoutePath("chat", null), "/");
  assert.equal(buildRoutePath("chat", "   "), "/");
});

test("resolveRoute normalizes /home, /chat, /index.html, trailing slashes, and case", () => {
  assert.equal(normalizePathname("library"), "/library");
  assert.equal(normalizePathname("//library///"), "/library");
  assert.equal(normalizePathname("///"), "/");

  const home = resolveRoute("/home");
  assert.equal(home.route, "chat");
  assert.equal(home.canonicalUrl, "/");
  assert.equal(home.needsReplace, true);

  const homeWithQuery = resolveRoute("/home/", { search: "?ref=share" });
  assert.equal(homeWithQuery.route, "chat");
  assert.equal(homeWithQuery.canonicalUrl, "/?ref=share");
  assert.equal(homeWithQuery.needsReplace, true);

  const bareChat = resolveRoute("/chat");
  assert.equal(bareChat.route, "chat");
  assert.equal(bareChat.chatSessionId, null);
  assert.equal(bareChat.canonicalUrl, "/");
  assert.equal(bareChat.needsReplace, true);

  const indexHtml = resolveRoute("/index.html");
  assert.equal(indexHtml.route, "chat");
  assert.equal(indexHtml.canonicalUrl, "/");
  assert.equal(indexHtml.needsReplace, true);

  const trailingSlash = resolveRoute("/timeline/");
  assert.equal(trailingSlash.route, "timeline");
  assert.equal(trailingSlash.canonicalUrl, "/timeline");
  assert.equal(trailingSlash.needsReplace, true);

  const upperView = resolveRoute("/Library/");
  assert.equal(upperView.route, "library");
  assert.equal(upperView.canonicalUrl, "/library");
  assert.equal(upperView.needsReplace, true);

  const dupSlashChat = resolveRoute("/chat//sess-99/");
  assert.equal(dupSlashChat.route, "chat");
  assert.equal(dupSlashChat.chatSessionId, "sess-99");
  assert.equal(dupSlashChat.canonicalUrl, "/chat/sess-99");
  assert.equal(dupSlashChat.needsReplace, true);
});

test("resolveRoute folds legacy curation and trash URLs into Manage", () => {
  for (const legacyPath of ["/curation", "/trash"]) {
    const resolved = resolveRoute(legacyPath, { search: "?from=bookmark" });
    assert.equal(resolved.route, "manage");
    assert.equal(resolved.canonicalPath, "/manage");
    assert.equal(resolved.canonicalUrl, "/manage?from=bookmark");
    assert.equal(resolved.needsReplace, true);
  }
});

test("resolveRoute maps unknown paths and invalid chat IDs to the catch-all 404 route", () => {
  for (const path of ["/unknown", "/foo/bar", "/history", "/mascot-lab", "/chat/%20%20", "/chat/a/b", "/chat/%E0%A4%A"]) {
    const resolved = resolveRoute(path);
    assert.equal(resolved.route, "not_found", `expected 404 route for ${path}`);
    assert.equal(resolved.chatSessionId, null, `expected null session for ${path}`);
    assert.equal(resolved.canonicalUrl, path, `expected URL preserved for ${path}`);
    assert.equal(resolved.requestedPath, path, `expected requestedPath for ${path}`);
    assert.equal(resolved.needsReplace, false, `expected no replace for ${path}`);
  }

  const canonical404 = resolveRoute("/404");
  assert.equal(canonical404.route, "not_found");
  assert.equal(canonical404.canonicalPath, "/404");
  assert.equal(canonical404.canonicalUrl, "/404");
  assert.equal(canonical404.needsReplace, false);
});

test("resolveRoute migrates legacy #/... hash routes to real paths", () => {
  assert.equal(extractLegacyHashPath(""), null);
  assert.equal(extractLegacyHashPath("#section"), null);
  assert.equal(extractLegacyHashPath("#/library"), "/library");

  const migratedLibrary = resolveRoute("/", { hash: "#/library" });
  assert.equal(migratedLibrary.route, "library");
  assert.equal(migratedLibrary.canonicalUrl, "/library");
  assert.equal(migratedLibrary.needsReplace, true);
  assert.equal(migratedLibrary.migratedFromHash, true);

  const migratedChat = resolveRoute("/", { hash: "#/chat/sess-42?from=legacy" });
  assert.equal(migratedChat.route, "chat");
  assert.equal(migratedChat.chatSessionId, "sess-42");
  assert.equal(migratedChat.canonicalUrl, "/chat/sess-42?from=legacy");
  assert.equal(migratedChat.needsReplace, true);
  assert.equal(migratedChat.migratedFromHash, true);

  const migratedHome = resolveRoute("/library", { hash: "#/home" });
  assert.equal(migratedHome.route, "chat");
  assert.equal(migratedHome.canonicalUrl, "/");
  assert.equal(migratedHome.needsReplace, true);
  assert.equal(migratedHome.migratedFromHash, true);

  const migratedUnknown = resolveRoute("/", { hash: "#/nonexistent" });
  assert.equal(migratedUnknown.route, "not_found");
  assert.equal(migratedUnknown.canonicalUrl, "/nonexistent");
  assert.equal(migratedUnknown.requestedPath, "/nonexistent");
  assert.equal(migratedUnknown.needsReplace, true);
  assert.equal(migratedUnknown.migratedFromHash, true);
});

test("query string helpers parse, build, and merge URL-as-state filters", () => {
  assert.deepEqual(parseQueryString("?view=list&sort=name&type=image"), {
    view: "list",
    sort: "name",
    type: "image",
  });
  assert.equal(buildQueryString({ q: " bright ", view: "list", empty: "  " }), "?q=bright&view=list");
  assert.equal(
    updateQueryString("?view=list&q=coast&folder=%2FPhotos", { q: null, folder: "~/Pictures", density: "compact" }),
    "?view=list&folder=%7E%2FPictures&density=compact",
  );
  assert.equal(updateQueryString("?q=test", { q: "" }), "");
});

test("syncBrowserUrl pushes/replaces only when target differs from current URL", () => {
  const originalWindow = globalThis.window;
  const calls = [];
  const location = { pathname: "/", search: "", hash: "" };

  const applyUrl = (url) => {
    const hashIdx = url.indexOf("#");
    location.hash = hashIdx >= 0 ? url.slice(hashIdx) : "";
    const beforeHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
    const queryIdx = beforeHash.indexOf("?");
    location.search = queryIdx >= 0 ? beforeHash.slice(queryIdx) : "";
    location.pathname = queryIdx >= 0 ? beforeHash.slice(0, queryIdx) : beforeHash;
  };

  globalThis.window = {
    location,
    history: {
      pushState(_state, _title, url) {
        calls.push(["push", url]);
        applyUrl(String(url));
      },
      replaceState(_state, _title, url) {
        calls.push(["replace", url]);
        applyUrl(String(url));
      },
    },
  };

  try {
    assert.equal(syncBrowserUrl("/", "push"), false);
    assert.equal(syncBrowserUrl("/library", "push"), true);
    assert.equal(syncBrowserUrl("/library", "push"), false);
    assert.equal(syncBrowserUrl("/chat/sess-7", "replace"), true);
    assert.deepEqual(calls, [
      ["push", "/library"],
      ["replace", "/chat/sess-7"],
    ]);
  } finally {
    globalThis.window = originalWindow;
  }
});
