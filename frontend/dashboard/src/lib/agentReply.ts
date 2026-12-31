import { fileName, formatBytes } from "./format";
import type {
  ChatCitation,
  ChatSession,
  FileDetails,
  FileSummary,
  NavRoute,
  SearchMode,
} from "../types";

const ROUTE_LABEL: Record<NavRoute, string> = {
  library: "Library",
  search: "Search",
  chat: "Chat",
  timeline: "Timeline",
  links: "Smart Links",
  curation: "Curation",
  trash: "Trash",
  settings: "Settings",
};

export function routeContextLabel(route: NavRoute): string {
  return ROUTE_LABEL[route];
}

export function starterPromptsForRoute(route: NavRoute): string[] {
  switch (route) {
    case "timeline":
      return [
        "What did I capture most recently?",
        "Summarize my coast photos from 2026",
        "Which videos were added this year?",
      ];
    case "links":
      return [
        "Which files are most strongly connected?",
        "Group my Shelf architecture notes and media",
        "Find items related to the design review audio",
      ];
    case "curation":
      return [
        "Which duplicates can I safely clean up?",
        "Compare my resume versions",
        "Show the largest files in my library",
      ];
    case "trash":
      return [
        "What is currently waiting in Trash?",
        "Check if any documents are expiring soon",
        "Summarize my active local library",
      ];
    case "settings":
      return [
        "Which files stay strictly local-only?",
        "Summarize my watched folders by size",
        "How many items are indexed right now?",
      ];
    case "search":
      return [
        "Find sunset coast photos",
        "Summarize Shelf architecture spec",
        "What did the design review voice note say?",
      ];
    default:
      return [
        "Summarize my recent documents",
        "Find sunset coast photos",
        "Check duplicates and largest files",
        "Recall the design review voice note",
      ];
  }
}

export function deriveSessionTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New session";
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 42).trimEnd()}…`;
}

export function createMessageId(prefix: "u" | "a"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createSessionId(): string {
  return `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

interface ScoreHit {
  file: FileSummary;
  score: number;
}

function searchHaystack(file: FileSummary, details?: FileDetails): string {
  return [
    file.path,
    file.snippet ?? "",
    details?.ai_summary ?? "",
    (file.tags ?? []).join(" "),
    details ? Object.values(details.metadata).join(" ") : "",
    file.file_type,
  ]
    .join(" ")
    .toLowerCase();
}

function rankFilesForPrompt(
  prompt: string,
  files: FileSummary[],
  detailsMap: Record<number, FileDetails>,
  focusedFileId?: number | null,
): ScoreHit[] {
  const lower = prompt.toLowerCase();
  const terms = lower
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((term) => term.length > 1 && !STOP_WORDS.has(term));

  const hits: ScoreHit[] = [];

  for (const file of files) {
    const details = detailsMap[file.id];
    const hay = searchHaystack(file, details);
    let score = focusedFileId === file.id ? 6 : 0;

    for (const term of terms) {
      if (hay.includes(term)) {
        score += file.path.toLowerCase().includes(term) ? 2.5 : 1.5;
      }
      if (term === "photo" || term === "photos" || term === "image" || term === "images") {
        if (file.file_type === "image") score += 1.2;
      }
      if (term === "doc" || term === "docs" || term === "document" || term === "documents" || term === "pdf") {
        if (file.file_type === "document") score += 1.2;
      }
      if (term === "video" || term === "videos" || term === "clip") {
        if (file.file_type === "video") score += 1.2;
      }
      if (term === "audio" || term === "voice" || term === "note" || term === "podcast") {
        if (file.file_type === "audio") score += 1.2;
      }
    }

    if (score > 0) hits.push({ file, score });
  }

  return hits.sort((a, b) => b.score - a.score);
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "about",
  "that",
  "this",
  "what",
  "which",
  "where",
  "when",
  "have",
  "been",
  "are",
  "was",
  "were",
  "you",
  "your",
  "can",
  "show",
  "find",
  "tell",
  "give",
  "did",
  "does",
  "into",
  "most",
  "any",
  "all",
]);

function toCitation(file: FileSummary, details?: FileDetails): ChatCitation {
  return {
    file_id: file.id,
    path: file.path,
    file_type: file.file_type,
    snippet: details?.ai_summary ?? file.snippet,
  };
}

export interface PreviewReplyInput {
  prompt: string;
  mode: SearchMode;
  routeContext?: NavRoute;
  focusedFileId?: number | null;
  files: FileSummary[];
  detailsMap: Record<number, FileDetails>;
}

export function buildPreviewAgentReply(input: PreviewReplyInput): {
  content: string;
  citations: ChatCitation[];
} {
  const { prompt, mode, routeContext, focusedFileId, files, detailsMap } = input;
  const lower = prompt.toLowerCase();

  if (focusedFileId !== undefined && focusedFileId !== null) {
    const focused = files.find((item) => item.id === focusedFileId);
    if (focused) {
      const details = detailsMap[focused.id];
      const name = fileName(focused.path);
      const summary = details?.ai_summary ?? focused.snippet ?? "Indexed locally with metadata available in Preview.";
      const tags = (details?.tags ?? focused.tags ?? []).map((t) => `#${t}`).join(", ");
      const related = rankFilesForPrompt(
        `${name} ${(details?.tags ?? []).join(" ")}`,
        files.filter((item) => item.id !== focused.id),
        detailsMap,
      ).slice(0, 2);

      const lines = [
        `${name} (${formatBytes(focused.size_bytes)}, ${focused.privacy === "cloud_allowed" ? "cloud-allowed" : "local-only"}).`,
        summary,
      ];
      if (tags) lines.push(`Tags: ${tags}.`);
      if (related.length > 0) {
        lines.push(
          `Related items: ${related.map((hit) => fileName(hit.file.path)).join(", ")}.`,
        );
      }
      return {
        content: lines.join("\n\n"),
        citations: [toCitation(focused, details), ...related.map((hit) => toCitation(hit.file, detailsMap[hit.file.id]))],
      };
    }
  }

  if (lower.includes("duplicate") || lower.includes("clean") || lower.includes("largest") || lower.includes("size")) {
    const bySize = [...files].sort((a, b) => b.size_bytes - a.size_bytes).slice(0, 4);
    const totalBytes = files.reduce((sum, item) => sum + item.size_bytes, 0);
    const copyHit = files.find((item) => item.path.toLowerCase().includes("copy"));
    const originalHit = files.find((item) => item.id === 101);
    const lines = [
      `Your preview library holds ${files.length} indexed items totaling ${formatBytes(totalBytes)}.`,
      copyHit && originalHit
        ? `Duplicate check flags ${fileName(copyHit.path)} alongside ${fileName(originalHit.path)} as a matching copy you can review in Curation.`
        : "No exact filename copy pairs were flagged in the current file list.",
      `Largest items:\n${bySize.map((item) => `• ${fileName(item.path)} — ${formatBytes(item.size_bytes)}`).join("\n")}`,
    ];
    const cited = [copyHit, originalHit, ...bySize]
      .filter((item): item is FileSummary => Boolean(item))
      .filter((item, index, arr) => arr.findIndex((other) => other.id === item.id) === index)
      .slice(0, 4);
    return {
      content: lines.join("\n\n"),
      citations: cited.map((item) => toCitation(item, detailsMap[item.id])),
    };
  }

  if (lower.includes("local") || lower.includes("privacy") || lower.includes("cloud") || lower.includes("index")) {
    const localCount = files.filter((item) => item.privacy !== "cloud_allowed").length;
    const cloudCount = files.length - localCount;
    const indexedCount = files.filter((item) => item.indexed !== false).length;
    const sample = files.filter((item) => item.privacy !== "cloud_allowed").slice(0, 3);
    return {
      content: [
        `${indexedCount} of ${files.length} items are indexed. ${localCount} stay strictly local-only and ${cloudCount} allow optional cloud API processing.`,
        "You can tighten folder-level boundaries inside Settings or filter strictly local-only results in Search.",
      ].join("\n\n"),
      citations: sample.map((item) => toCitation(item, detailsMap[item.id])),
    };
  }

  const hits = rankFilesForPrompt(prompt, files, detailsMap, focusedFileId).slice(0, 4);
  if (hits.length > 0) {
    const top = hits[0];
    const topDetails = detailsMap[top.file.id];
    const intro = `Using ${mode} retrieval${routeContext ? ` from ${ROUTE_LABEL[routeContext]}` : ""}, I found ${hits.length} relevant ${hits.length === 1 ? "item" : "items"}.`;
    const lead = `${fileName(top.file.path)}: ${topDetails?.ai_summary ?? top.file.snippet ?? top.file.path}`;
    const bullets =
      hits.length > 1
        ? hits
            .slice(1)
            .map((hit) => `• ${fileName(hit.file.path)} — ${hit.file.snippet ?? hit.file.path}`)
            .join("\n")
        : "";
    return {
      content: [intro, lead, bullets].filter(Boolean).join("\n\n"),
      citations: hits.map((hit) => toCitation(hit.file, detailsMap[hit.file.id])),
    };
  }

  const recent = [...files]
    .sort((a, b) => (b.captured_at ?? b.modified_at ?? "").localeCompare(a.captured_at ?? a.modified_at ?? ""))
    .slice(0, 3);
  return {
    content: [
      `I couldn't find an exact match for “${prompt}” in the current preview library (${files.length} items).`,
      `Try asking about a specific folder, file type, or recent item such as ${recent.map((item) => fileName(item.path)).join(", ")}.`,
    ].join("\n\n"),
    citations: recent.map((item) => toCitation(item, detailsMap[item.id])),
  };
}

export function buildSeedSessions(): ChatSession[] {
  const now = Date.now();
  const minsAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

  return [
    {
      id: "sess-seed-architecture",
      title: "Shelf architecture & Redis Streams",
      created_at: minsAgo(180),
      updated_at: minsAgo(18),
      pinned: true,
      route_context: "search",
      mode: "hybrid",
      messages: [
        {
          id: "u-seed-1",
          role: "user",
          content: "Summarize my Shelf architecture spec and link the design review notes.",
          created_at: minsAgo(24),
          mode: "hybrid",
          context_label: "Library",
        },
        {
          id: "a-seed-1",
          role: "assistant",
          content: [
            "Using hybrid retrieval, I pulled the architecture specification and your December design review voice note.",
            "Shelf_Architecture_Spec.pdf outlines the event-driven pipeline: Rust handles file monitoring and thumbnails, Go orchestrates jobs and the REST API, and Python runs retrieval and generation.",
            "• design-review-dec26.m4a captures the follow-up decision to keep cards neutral and rely on real thumbnails and solid kind badges.",
          ].join("\n\n"),
          created_at: minsAgo(18),
          mode: "hybrid",
          citations: [
            {
              file_id: 105,
              path: "/Documents/Architecture/Shelf_Architecture_Spec.pdf",
              file_type: "document",
              snippet: "Go orchestration, Rust workers, Python retrieval & generation.",
            },
            {
              file_id: 106,
              path: "/Audio/Voice-Notes/design-review-dec26.m4a",
              file_type: "audio",
              snippet: "Design review notes on neutral surfaces and visual hierarchy.",
            },
          ],
        },
      ],
    },
    {
      id: "sess-seed-coast",
      title: "Coastal sunset photo set",
      created_at: minsAgo(480),
      updated_at: minsAgo(140),
      pinned: false,
      route_context: "timeline",
      mode: "semantic",
      messages: [
        {
          id: "u-seed-2",
          role: "user",
          content: "Find sunset coast photos and spot any duplicate copies.",
          created_at: minsAgo(144),
          mode: "semantic",
          context_label: "Timeline",
        },
        {
          id: "a-seed-2",
          role: "assistant",
          content: [
            "I found 3 matching items in /Photos/2026-Coast.",
            "arabian-sea-sunset-copy.jpg matches arabian-sea-sunset.jpg — review it in Curation if you want to reclaim space without touching the original.",
            "• dusk-pier-horizon.jpg belongs to the same evening sequence and is linked as part of your coastal collection.",
          ].join("\n\n"),
          created_at: minsAgo(140),
          mode: "semantic",
          citations: [
            {
              file_id: 101,
              path: "/Photos/2026-Coast/arabian-sea-sunset.jpg",
              file_type: "image",
            },
            {
              file_id: 111,
              path: "/Photos/2026-Coast/arabian-sea-sunset-copy.jpg",
              file_type: "image",
            },
            {
              file_id: 114,
              path: "/Photos/2026-Coast/dusk-pier-horizon.jpg",
              file_type: "image",
            },
          ],
        },
      ],
    },
    {
      id: "sess-seed-tax",
      title: "2026 documents check",
      created_at: minsAgo(1440),
      updated_at: minsAgo(1320),
      pinned: false,
      route_context: "curation",
      mode: "text",
      messages: [
        {
          id: "u-seed-3",
          role: "user",
          content: "Which 2026 personal documents stay local-only?",
          created_at: minsAgo(1324),
          mode: "text",
          context_label: "Curation",
        },
        {
          id: "a-seed-3",
          role: "assistant",
          content: [
            "Both 2026-Tax-Summary.pdf and Prithvi_Resume_2026_v3.pdf are marked strictly local-only in your preview library.",
            "Neither document is sent to external APIs while your engine stays on Local LLM.",
          ].join("\n\n"),
          created_at: minsAgo(1320),
          mode: "text",
          citations: [
            {
              file_id: 108,
              path: "/Documents/Finance/2026-Tax-Summary.pdf",
              file_type: "document",
            },
            {
              file_id: 103,
              path: "/Documents/Career/Prithvi_Resume_2026_v3.pdf",
              file_type: "document",
            },
          ],
        },
      ],
    },
  ];
}
