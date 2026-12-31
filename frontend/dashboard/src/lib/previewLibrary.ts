import type {
  CurationInsight,
  DuplicateGroup,
  FileDetails,
  JobRecord,
  SmartLinkEdge,
  SmartLinkNode,
  TagRecord,
  TrashRecord,
  WatchedFolder,
} from "../types";

function svgUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function photoScene(
  bgTop: string,
  bgBottom: string,
  accent: string,
  variant: "coast" | "alpine" | "city" | "botanical" | "studio" | "horizon",
): string {
  const shapes: Record<typeof variant, string> = {
    coast: `
      <circle cx="295" cy="96" r="34" fill="${accent}" opacity="0.92"/>
      <path d="M0 162 Q100 144 210 158 T400 150 L400 260 L0 260 Z" fill="#183140" opacity="0.88"/>
      <path d="M0 184 Q120 174 240 188 T400 178 L400 260 L0 260 Z" fill="#11222e"/>
      <rect x="242" y="160" width="106" height="4" rx="2" fill="${accent}" opacity="0.45"/>
      <rect x="258" y="170" width="74" height="3" rx="1.5" fill="${accent}" opacity="0.32"/>
      <rect x="272" y="180" width="46" height="2.5" rx="1.2" fill="${accent}" opacity="0.22"/>
    `,
    alpine: `
      <circle cx="88" cy="72" r="22" fill="#f3f4f6" opacity="0.85"/>
      <path d="M0 190 L98 92 L176 168 L266 78 L400 202 L400 260 L0 260 Z" fill="#202a36"/>
      <path d="M98 92 L126 120 L102 126 L84 114 Z" fill="#e8edf2" opacity="0.82"/>
      <path d="M266 78 L302 114 L274 122 L248 106 Z" fill="#eef2f6" opacity="0.85"/>
      <path d="M0 198 Q140 186 260 202 T400 192 L400 260 L0 260 Z" fill="${accent}" opacity="0.72"/>
    `,
    city: `
      <rect x="24" y="110" width="44" height="150" fill="#141820"/>
      <rect x="76" y="76" width="58" height="184" fill="#1b202b"/>
      <rect x="142" y="128" width="48" height="132" fill="#12161d"/>
      <rect x="200" y="64" width="66" height="196" fill="#1e2430"/>
      <rect x="278" y="102" width="52" height="158" fill="#151a22"/>
      <rect x="338" y="138" width="62" height="122" fill="#101318"/>
      <g fill="${accent}" opacity="0.72">
        <rect x="88" y="92" width="8" height="6" rx="1"/>
        <rect x="104" y="92" width="8" height="6" rx="1"/>
        <rect x="88" y="112" width="8" height="6" rx="1"/>
        <rect x="216" y="84" width="9" height="7" rx="1"/>
        <rect x="234" y="84" width="9" height="7" rx="1"/>
        <rect x="216" y="108" width="9" height="7" rx="1"/>
        <rect x="234" y="132" width="9" height="7" rx="1"/>
        <rect x="294" y="122" width="8" height="6" rx="1"/>
      </g>
    `,
    botanical: `
      <ellipse cx="195" cy="145" rx="92" ry="52" transform="rotate(-24 195 145)" fill="${accent}" opacity="0.88"/>
      <ellipse cx="222" cy="162" rx="76" ry="40" transform="rotate(18 222 162)" fill="#1d6d53" opacity="0.9"/>
      <path d="M112 184 Q202 142 292 104" stroke="#d9f2e6" stroke-width="2.5" fill="none" opacity="0.7"/>
      <path d="M148 168 L168 128 M194 148 L212 108 M234 130 L248 96" stroke="#d9f2e6" stroke-width="1.4" opacity="0.45"/>
    `,
    studio: `
      <rect x="92" y="48" width="216" height="164" rx="18" fill="#18181b" opacity="0.92"/>
      <circle cx="200" cy="130" r="46" fill="none" stroke="${accent}" stroke-width="3" opacity="0.85"/>
      <circle cx="200" cy="130" r="22" fill="${accent}" opacity="0.32"/>
      <rect x="116" y="68" width="52" height="6" rx="3" fill="#ffffff" opacity="0.55"/>
    `,
    horizon: `
      <circle cx="136" cy="126" r="42" fill="${accent}" opacity="0.85"/>
      <rect x="0" y="156" width="400" height="104" fill="#1a1f24"/>
      <path d="M0 166 Q100 156 200 168 T400 160 L400 260 L0 260 Z" fill="#101418"/>
      <path d="M110 176 L162 176 M124 188 L152 188" stroke="${accent}" stroke-width="2.5" opacity="0.45" stroke-linecap="round"/>
    `,
  };

  return svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${bgTop}"/>
          <stop offset="100%" stop-color="${bgBottom}"/>
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill="url(#g)"/>
      ${shapes[variant]}
    </svg>
  `);
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function documentThumb(title: string, subtitle: string, accent: string): string {
  const safeTitle = escapeXml(title);
  const safeSubtitle = escapeXml(subtitle);
  return svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260">
      <rect width="400" height="260" fill="#171717"/>
      <rect x="86" y="20" width="228" height="224" rx="10" fill="#f6f7f9"/>
      <rect x="108" y="42" width="38" height="6" rx="3" fill="${accent}"/>
      <text x="108" y="72" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="#14171f">${safeTitle}</text>
      <text x="108" y="90" font-family="system-ui, sans-serif" font-size="9.5" fill="#646b78">${safeSubtitle}</text>
      <rect x="108" y="106" width="184" height="5" rx="2.5" fill="#d9dee7"/>
      <rect x="108" y="119" width="168" height="5" rx="2.5" fill="#e5e8ee"/>
      <rect x="108" y="132" width="180" height="5" rx="2.5" fill="#e5e8ee"/>
      <rect x="108" y="145" width="132" height="5" rx="2.5" fill="#e5e8ee"/>
      <rect x="108" y="168" width="184" height="44" rx="6" fill="#eef2f6"/>
      <rect x="122" y="182" width="52" height="16" rx="4" fill="${accent}" opacity="0.22"/>
      <rect x="184" y="186" width="94" height="8" rx="4" fill="#cdd4e0"/>
    </svg>
  `);
}

function videoThumb(duration: string, bgTop: string, bgBottom: string, accent: string): string {
  return svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260">
      <defs>
        <linearGradient id="vg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgTop}"/>
          <stop offset="100%" stop-color="${bgBottom}"/>
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill="url(#vg)"/>
      <path d="M0 176 Q110 120 220 166 T400 132 L400 260 L0 260 Z" fill="#0d111a" opacity="0.58"/>
      <circle cx="200" cy="126" r="28" fill="rgba(18,18,18,0.68)" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
      <polygon points="193,114 215,126 193,138" fill="#ffffff"/>
      <rect x="20" y="220" width="360" height="4" rx="2" fill="rgba(255,255,255,0.22)"/>
      <rect x="20" y="220" width="142" height="4" rx="2" fill="${accent}"/>
      <rect x="318" y="190" width="62" height="22" rx="11" fill="rgba(10,10,10,0.74)"/>
      <text x="349" y="205" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10.5" font-weight="600" fill="#f5f5f5">${duration}</text>
    </svg>
  `);
}

function audioThumb(label: string, accent: string): string {
  const safeLabel = escapeXml(label);
  const heights = [18, 32, 54, 42, 76, 60, 88, 46, 72, 96, 64, 38, 82, 52, 68, 40, 26, 48, 70, 44, 30, 56, 36, 20];
  const bars = heights
    .map(
      (h, i) =>
        `<rect x="${44 + i * 13}" y="${132 - h / 2}" width="7" height="${h}" rx="3.5" fill="${i < 13 ? accent : "#3b3b3f"}" opacity="${i < 13 ? 0.94 : 0.72}"/>`,
    )
    .join("");
  return svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260">
      <rect width="400" height="260" fill="#141416"/>
      ${bars}
      <text x="44" y="218" font-family="ui-monospace, monospace" font-size="11" fill="#a8a8a8">${safeLabel}</text>
    </svg>
  `);
}

export const PREVIEW_FILES: FileDetails[] = [
  {
    id: 101,
    path: "/Photos/2026-Coast/arabian-sea-sunset.jpg",
    content_hash: "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
    file_type: "image",
    size_bytes: 4_820_410,
    thumbnail_url: photoScene("#1f3a52", "#47697d", "#d8e6f2", "coast"),
    captured_at: "2026-12-28T17:42:10Z",
    modified_at: "2026-12-28T17:42:10Z",
    folder: "/Photos/2026-Coast",
    status: "active",
    favorite: true,
    privacy: "local",
    indexed: true,
    tags: ["coast", "sunset", "travel", "wallpaper"],
    tag_sources: { coast: "ai", sunset: "ai", travel: "manual", wallpaper: "manual" },
    snippet: "Calm silver-blue horizon over the Arabian Sea right after golden hour.",
    ai_summary: "Wide coastal shot taken at dusk with soft horizon reflection and low wind.",
    linked_ids: [104, 107, 111],
    metadata: {
      camera_model: "Pixel 9 Pro",
      lens: "24mm f/1.7",
      dimensions: "4032 × 3024",
      exposure: "1/320s · ISO 64",
      gps: "15.4909° N, 73.8278° E",
    },
  },
  {
    id: 102,
    path: "/Photos/2026-Alps/ridge-first-light.png",
    content_hash: "8c9012fe7a13880ab012e9e22f89c31a5f429d04a11906b7421c037ef9a03b14",
    file_type: "image",
    size_bytes: 6_314_880,
    thumbnail_url: photoScene("#2e3c4d", "#18212b", "#2a6e78", "alpine"),
    captured_at: "2026-12-26T06:58:00Z",
    modified_at: "2026-12-26T07:12:00Z",
    folder: "/Photos/2026-Alps",
    status: "active",
    favorite: true,
    privacy: "local",
    indexed: true,
    tags: ["mountains", "hike", "morning"],
    tag_sources: { mountains: "ai", hike: "manual", morning: "ai" },
    snippet: "Twin alpine peaks with early snow shadows reflected across the tarn.",
    ai_summary: "High-contrast morning mountain frame with crisp ridge geometry and alpine lake.",
    linked_ids: [106, 110],
    metadata: {
      camera_model: "Sony A7C II",
      lens: "35mm f/1.8",
      dimensions: "7008 × 4672",
      exposure: "1/800s · ISO 100",
    },
  },
  {
    id: 103,
    path: "/Documents/Career/Prithvi_Resume_2026_v3.pdf",
    content_hash: "77d19b0245ae8f341c094d5510fe2289e7a0f8892c34b8ab0d7719ef55a2c011",
    file_type: "document",
    size_bytes: 412_640,
    thumbnail_url: documentThumb("Resume — 2026", "Systems · Rust · Go · AI", "#0f8a8a"),
    captured_at: "2026-12-29T14:15:00Z",
    modified_at: "2026-12-29T14:15:00Z",
    folder: "/Documents/Career",
    status: "active",
    favorite: true,
    privacy: "local",
    indexed: true,
    tags: ["resume", "career", "pdf"],
    tag_sources: { resume: "manual", career: "ai", pdf: "ai" },
    snippet: "Architected Shelf local-first indexing pipeline across Rust, Go, and Python.",
    ai_summary: "Latest resume draft (v3) highlighting local-first systems, Rust workers, and retrieval APIs.",
    linked_ids: [105, 108],
    versions: [
      { version: 3, saved_at: "2026-12-29T14:15:00Z", size_bytes: 412_640, hash_prefix: "77d19b02", note: "Added Shelf architecture bullets" },
      { version: 2, saved_at: "2026-12-18T19:02:00Z", size_bytes: 398_220, hash_prefix: "4a88e01f", note: "Tightened summary section" },
      { version: 1, saved_at: "2026-11-30T11:20:00Z", size_bytes: 381_090, hash_prefix: "02c3d79a", note: "Initial 2026 export" },
    ],
    metadata: {
      author: "Shelf Owner",
      pages: 2,
      pdf_version: "1.7",
      modified_in_doc: "2026-12-29",
    },
  },
  {
    id: 104,
    path: "/Videos/Trips/monsoon-drive-4k.mp4",
    content_hash: "2b0e9133a45d0194f08bc667e91822a6734e81cd9910e589b32fd9142c8a710e",
    file_type: "video",
    size_bytes: 184_320_000,
    thumbnail_url: videoThumb("02:14", "#1b3366", "#0e1726", "#2f62e6"),
    captured_at: "2026-12-28T16:10:00Z",
    modified_at: "2026-12-28T16:10:00Z",
    folder: "/Videos/Trips",
    status: "active",
    favorite: false,
    privacy: "local",
    indexed: true,
    tags: ["video", "coast", "roadtrip"],
    tag_sources: { video: "ai", coast: "ai", roadtrip: "manual" },
    snippet: "Coastal highway footage captured from windshield mount before sunset.",
    ai_summary: "2m14s 4K 60fps clip along the coastal road with light rain and steady horizon.",
    linked_ids: [101, 107],
    metadata: {
      duration: "02:14",
      resolution: "3840 × 2160",
      codec: "HEVC (H.265)",
      frame_rate: "60 fps",
    },
  },
  {
    id: 105,
    path: "/Documents/Architecture/Shelf_Architecture_Spec.pdf",
    content_hash: "5901d8ae332c77101f44b890ce12d3908fa4301987bc2e10d4f9200a3c12e771",
    file_type: "document",
    size_bytes: 1_248_900,
    thumbnail_url: documentThumb("Shelf Architecture", "Rust · Go · Python · SQLite", "#0f8a8a"),
    captured_at: "2026-12-25T11:40:00Z",
    modified_at: "2026-12-29T09:05:00Z",
    folder: "/Documents/Architecture",
    status: "active",
    favorite: true,
    privacy: "cloud_allowed",
    indexed: true,
    tags: ["architecture", "shelf", "specs"],
    tag_sources: { architecture: "manual", shelf: "manual", specs: "ai" },
    snippet: "Redis Streams deliver fire-and-continue file events from Rust to Go orchestration.",
    ai_summary: "End-to-end service specification detailing BLAKE3 watching, SQLite metadata, and LanceDB hybrid search.",
    linked_ids: [103, 107, 108],
    versions: [
      { version: 2, saved_at: "2026-12-29T09:05:00Z", size_bytes: 1_248_900, hash_prefix: "5901d8ae", note: "Updated smart links graph contract" },
      { version: 1, saved_at: "2026-12-14T16:20:00Z", size_bytes: 1_102_410, hash_prefix: "82a0b44e", note: "Phase 1 contract draft" },
    ],
    metadata: {
      author: "Engineering",
      pages: 14,
      words: "6,420",
      modified_in_doc: "2026-12-29",
    },
  },
  {
    id: 106,
    path: "/Audio/Voice-Notes/design-review-dec26.m4a",
    content_hash: "c34a19ef8820d011bc9a3e714f9033d120ac8843f2a991c7d850e112b3847709",
    file_type: "audio",
    size_bytes: 9_842_112,
    thumbnail_url: audioThumb("08:42 · AAC 192 kbps · STT indexed", "#7c4fd1"),
    captured_at: "2026-12-26T20:14:00Z",
    modified_at: "2026-12-26T20:14:00Z",
    folder: "/Audio/Voice-Notes",
    status: "active",
    favorite: false,
    privacy: "local",
    indexed: true,
    tags: ["voice-note", "design", "transcript"],
    tag_sources: { "voice-note": "manual", design: "ai", transcript: "ai" },
    snippet: "“Keep the cards strictly neutral so photos and kind badges carry all the color.”",
    ai_summary: "Voice memo discussing dual-theme isolation, spring physics, and file-manager sweet spots.",
    linked_ids: [102, 105],
    metadata: {
      duration: "08:42",
      codec: "AAC-LC",
      sample_rate: "48 kHz",
      channels: "Stereo",
    },
  },
  {
    id: 107,
    path: "/Photos/2026-City/night-rain-street.jpg",
    content_hash: "91d42e0a55bc783910fa66d201be8371c49f0021ae337d8f091234abcd567890",
    file_type: "image",
    size_bytes: 3_761_200,
    thumbnail_url: photoScene("#11151f", "#090b10", "#6b93ff", "city"),
    captured_at: "2026-12-24T21:35:00Z",
    modified_at: "2026-12-24T21:35:00Z",
    folder: "/Photos/2026-City",
    status: "active",
    favorite: false,
    privacy: "local",
    indexed: true,
    tags: ["city", "night", "architecture"],
    tag_sources: { city: "ai", night: "ai", architecture: "manual" },
    snippet: "Blue office windows glowing across dark tower silhouettes after rain.",
    ai_summary: "Low-light urban architecture study with clean vertical lines and cool window highlights.",
    linked_ids: [101, 104, 105],
    metadata: {
      camera_model: "Pixel 9 Pro",
      lens: "50mm equiv",
      dimensions: "4032 × 3024",
      exposure: "1/30s · ISO 800",
    },
  },
  {
    id: 108,
    path: "/Documents/Finance/2026-Tax-Summary.pdf",
    content_hash: "f0318a77e2c900112b54d8a7e91c4452b7108d99c321aa77f01e2b3c4d5e6f70",
    file_type: "document",
    size_bytes: 684_012,
    thumbnail_url: documentThumb("Tax Summary 2026", "Excluded from cloud AI", "#0f8a8a"),
    captured_at: "2026-12-20T09:50:00Z",
    modified_at: "2026-12-20T09:50:00Z",
    folder: "/Documents/Finance",
    status: "active",
    favorite: false,
    privacy: "excluded",
    indexed: false,
    tags: ["finance", "private"],
    tag_sources: { finance: "manual", private: "manual" },
    snippet: "Excluded from AI indexing by folder privacy policy — local file listing only.",
    ai_summary: "AI processing disabled for /Documents/Finance.",
    linked_ids: [103],
    metadata: {
      pages: 6,
      ai_policy: "Excluded (local only)",
      modified_in_doc: "2026-12-20",
    },
  },
  {
    id: 109,
    path: "/Photos/2026-Macro/monstera-leaf-detail.jpg",
    content_hash: "e41129c088a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456",
    file_type: "image",
    size_bytes: 5_104_332,
    thumbnail_url: photoScene("#142620", "#0b1411", "#1fd17a", "botanical"),
    captured_at: "2026-12-22T10:12:00Z",
    modified_at: "2026-12-22T10:12:00Z",
    folder: "/Photos/2026-Macro",
    status: "active",
    favorite: true,
    privacy: "local",
    indexed: true,
    tags: ["macro", "botanical", "green"],
    tag_sources: { macro: "manual", botanical: "ai", green: "ai" },
    snippet: "Fine vein geometry captured in soft overcast morning light.",
    ai_summary: "Botanical close-up showing natural leaf symmetry and low background clutter.",
    linked_ids: [111],
    metadata: {
      camera_model: "Sony A7C II",
      lens: "90mm Macro",
      dimensions: "7008 × 4672",
      exposure: "1/250s · ISO 125",
    },
  },
  {
    id: 110,
    path: "/Audio/Podcasts/local-first-software-ep12.mp3",
    content_hash: "19f0823a6c7b4d11e2f304567890abcdef1234567890abcdef1234567890abcd",
    file_type: "audio",
    size_bytes: 42_110_800,
    thumbnail_url: audioThumb("41:18 · MP3 128 kbps · Episode 12", "#7c4fd1"),
    captured_at: "2026-12-19T18:30:00Z",
    modified_at: "2026-12-19T18:30:00Z",
    folder: "/Audio/Podcasts",
    status: "active",
    favorite: false,
    privacy: "local",
    indexed: true,
    tags: ["podcast", "local-first"],
    tag_sources: { podcast: "ai", "local-first": "manual" },
    snippet: "Discussion on owning SQLite metadata alongside fast vector indexes.",
    ai_summary: "41-minute episode covering privacy-first sync, CRDTs, and local retrieval pipelines.",
    linked_ids: [102, 105],
    metadata: {
      duration: "41:18",
      artist: "Systems Craft",
      codec: "MP3",
      bitrate: "128 kbps",
    },
  },
  {
    id: 111,
    path: "/Photos/2026-Coast/arabian-sea-sunset-copy.jpg",
    content_hash: "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
    file_type: "image",
    size_bytes: 4_820_410,
    thumbnail_url: photoScene("#1f3a52", "#47697d", "#d8e6f2", "coast"),
    captured_at: "2026-12-28T17:42:10Z",
    modified_at: "2026-12-28T18:05:00Z",
    folder: "/Photos/2026-Coast",
    status: "active",
    favorite: false,
    privacy: "local",
    indexed: true,
    tags: ["coast", "duplicate"],
    tag_sources: { coast: "ai", duplicate: "ai" },
    snippet: "Exact BLAKE3 match with arabian-sea-sunset.jpg.",
    ai_summary: "Bit-identical copy detected by BLAKE3 hash comparison.",
    linked_ids: [101],
    metadata: {
      camera_model: "Pixel 9 Pro",
      dimensions: "4032 × 3024",
      duplicate_of: "/Photos/2026-Coast/arabian-sea-sunset.jpg",
    },
  },
  {
    id: 112,
    path: "/Videos/Demos/shelf-ui-prototype.mov",
    content_hash: "66bc1902de84aa310f92b771c56d23809ab12f44e8091234567890abcdef1234",
    file_type: "video",
    size_bytes: 68_420_000,
    thumbnail_url: videoThumb("01:08", "#202024", "#121214", "#6b93ff"),
    captured_at: "2026-12-30T22:15:00Z",
    modified_at: "2026-12-30T22:15:00Z",
    folder: "/Videos/Demos",
    status: "active",
    favorite: true,
    privacy: "local",
    indexed: true,
    tags: ["demo", "motion", "shelf"],
    tag_sources: { demo: "manual", motion: "manual", shelf: "ai" },
    snippet: "Screen recording testing spring-driven segmented capsules and blur materialization.",
    ai_summary: "Short UI prototype capture verifying 60fps transitions and dark/light parity.",
    linked_ids: [105],
    metadata: {
      duration: "01:08",
      resolution: "2560 × 1440",
      codec: "ProRes Proxy",
      frame_rate: "60 fps",
    },
  },
  {
    id: 113,
    path: "/Photos/2026-Studio/camera-rig-flatlay.jpg",
    content_hash: "33ab88ef120987cd654321ab90fe12dc34ba5678901234567890abcdef654321",
    file_type: "image",
    size_bytes: 3_218_900,
    thumbnail_url: photoScene("#28282d", "#141417", "#6b93ff", "studio"),
    captured_at: "2026-12-27T13:05:00Z",
    modified_at: "2026-12-27T13:05:00Z",
    folder: "/Photos/2026-Studio",
    status: "active",
    favorite: false,
    privacy: "local",
    indexed: true,
    tags: ["studio", "gear"],
    tag_sources: { studio: "ai", gear: "manual" },
    snippet: "Minimal tabletop lens setup photographed under neutral daylight panel.",
    ai_summary: "Clean product-style frame of camera gear against neutral matte surface.",
    linked_ids: [102],
    metadata: {
      camera_model: "Sony A7C II",
      dimensions: "6000 × 4000",
      exposure: "1/160s · ISO 200",
    },
  },
  {
    id: 114,
    path: "/Photos/2026-Coast/dusk-pier-horizon.jpg",
    content_hash: "88de1029384756fbcd9012ae345678901234567890abcdef1234567890fedcba",
    file_type: "image",
    size_bytes: 4_112_770,
    thumbnail_url: photoScene("#262f3b", "#171c22", "#8baad9", "horizon"),
    captured_at: "2026-12-28T18:02:00Z",
    modified_at: "2026-12-28T18:02:00Z",
    folder: "/Photos/2026-Coast",
    status: "active",
    favorite: false,
    privacy: "local",
    indexed: true,
    tags: ["coast", "minimal", "dusk"],
    tag_sources: { coast: "ai", minimal: "ai", dusk: "manual" },
    snippet: "Minimal reflection line across calm tidal water twenty minutes after sunset.",
    ai_summary: "Near-duplicate mood pairing with arabian-sea-sunset.jpg from the same evening.",
    linked_ids: [101],
    metadata: {
      camera_model: "Pixel 9 Pro",
      dimensions: "4032 × 3024",
      exposure: "1/120s · ISO 200",
    },
  },
  ...buildArchiveFiles(),
];

function makeHash(seed: number): string {
  const hex = seed.toString(16).padStart(4, "0");
  return `${hex}a94c7120e3b8d6f052194c8a7d6e3f1b2c4d5e6f7a8b9c0d1e2f3a4b${hex}`.slice(0, 64);
}

function buildArchiveFiles(): FileDetails[] {
  type Variant = "coast" | "alpine" | "city" | "botanical" | "studio" | "horizon";
  const rows: Array<{
    id: number;
    path: string;
    type: "image" | "video" | "document" | "audio";
    day: string;
    time: string;
    size: number;
    tag: string;
    title: string;
    sub: string;
    top: string;
    bot: string;
    acc: string;
    variant?: Variant;
    fav?: boolean;
  }> = [
    // December 2026 bursts
    { id: 201, path: "/Photos/2026-Coast/harbor-morning-fog.jpg", type: "image", day: "2026-12-23", time: "07:18:00Z", size: 3_840_100, tag: "coast", title: "", sub: "", top: "#283645", bot: "#18212b", acc: "#b9d1e8", variant: "coast", fav: true },
    { id: 202, path: "/Photos/2026-City/metro-glass-facade.jpg", type: "image", day: "2026-12-23", time: "16:40:00Z", size: 4_215_900, tag: "architecture", title: "", sub: "", top: "#151a24", bot: "#0d1016", acc: "#5c8dff", variant: "city" },
    { id: 203, path: "/Documents/Architecture/Indexing_Queue_Notes.pdf", type: "document", day: "2026-12-21", time: "11:05:00Z", size: 512_300, tag: "shelf", title: "Indexing Queue", sub: "Batch TTL & Redis Streams", top: "", bot: "", acc: "#0f8a8a" },
    { id: 204, path: "/Audio/Voice-Notes/timeline-scrub-idea.m4a", type: "audio", day: "2026-12-21", time: "21:14:00Z", size: 4_620_000, tag: "voice-note", title: "03:48 · AAC · Idea memo", sub: "", top: "", bot: "", acc: "#7c4fd1" },
    { id: 205, path: "/Photos/2026-Macro/fern-drops-overcast.jpg", type: "image", day: "2026-12-18", time: "09:20:00Z", size: 5_440_220, tag: "botanical", title: "", sub: "", top: "#12241c", bot: "#0b1511", acc: "#20c97a", variant: "botanical" },
    { id: 206, path: "/Videos/Trips/ferry-crossing-dusk.mp4", type: "video", day: "2026-12-18", time: "17:55:00Z", size: 94_200_000, tag: "travel", title: "01:46", sub: "", top: "#1a2f4a", bot: "#0c1420", acc: "#2f62e6" },
    { id: 207, path: "/Photos/2026-Alps/snow-pass-switchback.jpg", type: "image", day: "2026-12-16", time: "08:10:00Z", size: 6_120_800, tag: "mountains", title: "", sub: "", top: "#273342", bot: "#141b24", acc: "#3a7d8a", variant: "alpine", fav: true },
    { id: 208, path: "/Photos/2026-Alps/cabin-dawn-smoke.jpg", type: "image", day: "2026-12-16", time: "08:28:00Z", size: 5_780_410, tag: "mountains", title: "", sub: "", top: "#1d2733", bot: "#10161d", acc: "#7da8bf", variant: "horizon" },
    { id: 209, path: "/Documents/Career/Portfolio_Outline_2026.pdf", type: "document", day: "2026-12-14", time: "15:10:00Z", size: 284_900, tag: "career", title: "Portfolio Outline", sub: "Case studies & systems", top: "", bot: "", acc: "#0f8a8a" },
    { id: 210, path: "/Photos/2026-Studio/desk-lamp-minimal.jpg", type: "image", day: "2026-12-12", time: "22:05:00Z", size: 2_980_000, tag: "studio", title: "", sub: "", top: "#1e1f24", bot: "#111215", acc: "#7b9cff", variant: "studio" },
    { id: 211, path: "/Photos/2026-Coast/low-tide-rocks.jpg", type: "image", day: "2026-12-09", time: "16:22:00Z", size: 4_560_120, tag: "coast", title: "", sub: "", top: "#203647", bot: "#13202b", acc: "#c8dbe8", variant: "coast" },
    { id: 212, path: "/Audio/Podcasts/rust-async-deepdive.mp3", type: "audio", day: "2026-12-07", time: "19:40:00Z", size: 36_400_000, tag: "local-first", title: "32:10 · MP3 · Systems", sub: "", top: "", bot: "", acc: "#7c4fd1" },
    { id: 213, path: "/Photos/2026-City/rainy-crosswalk.jpg", type: "image", day: "2026-12-05", time: "20:15:00Z", size: 3_620_400, tag: "city", title: "", sub: "", top: "#141822", bot: "#090b10", acc: "#6b93ff", variant: "city" },
    { id: 214, path: "/Videos/Demos/watcher-bench-capture.mp4", type: "video", day: "2026-12-04", time: "14:02:00Z", size: 48_100_000, tag: "shelf", title: "00:54", sub: "", top: "#18222e", bot: "#0e1217", acc: "#2f62e6" },
    { id: 215, path: "/Documents/Architecture/BLAKE3_Identity_Notes.pdf", type: "document", day: "2026-12-02", time: "10:12:00Z", size: 392_100, tag: "specs", title: "BLAKE3 Identity", sub: "Rename vs delete detection", top: "", bot: "", acc: "#0f8a8a" },

    // November 2026
    { id: 216, path: "/Photos/2026-Alps/glacial-lake-noon.jpg", type: "image", day: "2026-11-28", time: "12:04:00Z", size: 6_820_400, tag: "mountains", title: "", sub: "", top: "#223447", bot: "#111c26", acc: "#3a9c8f", variant: "alpine", fav: true },
    { id: 217, path: "/Photos/2026-Alps/trail-marker-ridge.jpg", type: "image", day: "2026-11-28", time: "13:18:00Z", size: 5_110_000, tag: "hike", title: "", sub: "", top: "#2b3946", bot: "#161d24", acc: "#9cc0d6", variant: "horizon" },
    { id: 218, path: "/Photos/2026-Alps/pine-valley-mist.jpg", type: "image", day: "2026-11-27", time: "06:45:00Z", size: 5_930_200, tag: "mountains", title: "", sub: "", top: "#172924", bot: "#0e1815", acc: "#2ca574", variant: "botanical" },
    { id: 219, path: "/Videos/Trips/alpine-ridge-timelapse.mp4", type: "video", day: "2026-11-27", time: "07:12:00Z", size: 122_400_000, tag: "travel", title: "01:28", sub: "", top: "#1d2c42", bot: "#0e1420", acc: "#2f62e6" },
    { id: 220, path: "/Documents/Finance/Q4_Hardware_Receipts.pdf", type: "document", day: "2026-11-22", time: "18:30:00Z", size: 618_400, tag: "finance", title: "Q4 Receipts", sub: "SSD & NVMe backup", top: "", bot: "", acc: "#0f8a8a" },
    { id: 221, path: "/Photos/2026-Studio/mechanical-board.jpg", type: "image", day: "2026-11-19", time: "11:44:00Z", size: 3_410_900, tag: "gear", title: "", sub: "", top: "#232328", bot: "#121215", acc: "#6b93ff", variant: "studio" },
    { id: 222, path: "/Audio/Voice-Notes/retrieval-eval-notes.m4a", type: "audio", day: "2026-11-16", time: "22:08:00Z", size: 7_250_000, tag: "voice-note", title: "06:15 · AAC · Eval memo", sub: "", top: "", bot: "", acc: "#7c4fd1" },
    { id: 223, path: "/Photos/2026-City/library-atrium.jpg", type: "image", day: "2026-11-13", time: "14:52:00Z", size: 4_120_600, tag: "architecture", title: "", sub: "", top: "#1a202c", bot: "#0e1118", acc: "#84a5ff", variant: "city" },
    { id: 224, path: "/Photos/2026-Macro/moss-texture-study.jpg", type: "image", day: "2026-11-10", time: "10:06:00Z", size: 4_890_000, tag: "macro", title: "", sub: "", top: "#142921", bot: "#0a1511", acc: "#1fd17a", variant: "botanical" },
    { id: 225, path: "/Documents/Architecture/SQLite_Schema_Draft.pdf", type: "document", day: "2026-11-06", time: "09:30:00Z", size: 448_200, tag: "specs", title: "SQLite Schema", sub: "FTS5 & WAL metadata", top: "", bot: "", acc: "#0f8a8a" },
    { id: 226, path: "/Photos/2026-Coast/breakwater-blue-hour.jpg", type: "image", day: "2026-11-03", time: "18:24:00Z", size: 3_920_100, tag: "coast", title: "", sub: "", top: "#1a3046", bot: "#0f1c29", acc: "#b6d0eb", variant: "coast" },

    // October 2026
    { id: 227, path: "/Photos/2026-City/subway-reflection.jpg", type: "image", day: "2026-10-29", time: "21:18:00Z", size: 3_540_000, tag: "city", title: "", sub: "", top: "#131720", bot: "#0a0c12", acc: "#6b93ff", variant: "city" },
    { id: 228, path: "/Photos/2026-City/bridge-cables-dusk.jpg", type: "image", day: "2026-10-29", time: "18:40:00Z", size: 4_180_500, tag: "architecture", title: "", sub: "", top: "#202736", bot: "#10141c", acc: "#91afff", variant: "horizon" },
    { id: 229, path: "/Documents/Career/System_Design_Notes.pdf", type: "document", day: "2026-10-24", time: "16:15:00Z", size: 782_000, tag: "architecture", title: "System Design", sub: "Local-first storage notes", top: "", bot: "", acc: "#0f8a8a" },
    { id: 230, path: "/Audio/Podcasts/edge-embeddings-ep09.mp3", type: "audio", day: "2026-10-19", time: "08:30:00Z", size: 28_900_000, tag: "local-first", title: "26:40 · MP3 · Embeddings", sub: "", top: "", bot: "", acc: "#7c4fd1" },
    { id: 231, path: "/Photos/2026-Macro/olive-branch-shadow.jpg", type: "image", day: "2026-10-15", time: "15:20:00Z", size: 4_740_300, tag: "botanical", title: "", sub: "", top: "#1a2821", bot: "#0d1612", acc: "#2cb37d", variant: "botanical" },
    { id: 232, path: "/Videos/Demos/search-latency-profile.mp4", type: "video", day: "2026-10-11", time: "13:05:00Z", size: 61_300_000, tag: "demo", title: "01:12", sub: "", top: "#1b2230", bot: "#0d1018", acc: "#2f62e6" },
    { id: 233, path: "/Photos/2026-Studio/prime-lens-closeup.jpg", type: "image", day: "2026-10-08", time: "10:14:00Z", size: 3_190_800, tag: "gear", title: "", sub: "", top: "#242429", bot: "#111114", acc: "#7aa0ff", variant: "studio" },
    { id: 234, path: "/Photos/2026-Coast/calm-bay-aerial.jpg", type: "image", day: "2026-10-04", time: "09:48:00Z", size: 5_210_900, tag: "coast", title: "", sub: "", top: "#1d384a", bot: "#10202b", acc: "#cbe0ee", variant: "coast", fav: true },

    // September 2026
    { id: 235, path: "/Photos/2026-Alps/high-ridge-clouds.jpg", type: "image", day: "2026-09-29", time: "11:30:00Z", size: 6_040_200, tag: "mountains", title: "", sub: "", top: "#293847", bot: "#151d26", acc: "#3f8794", variant: "alpine" },
    { id: 236, path: "/Documents/Architecture/Early_Roadmap_v1.pdf", type: "document", day: "2026-09-24", time: "14:40:00Z", size: 214_600, tag: "shelf", title: "Roadmap v1", sub: "Phase 1 & Phase 2 scope", top: "", bot: "", acc: "#0f8a8a" },
    { id: 237, path: "/Photos/2026-City/evening-arcade.jpg", type: "image", day: "2026-09-19", time: "19:22:00Z", size: 3_880_000, tag: "city", title: "", sub: "", top: "#181d29", bot: "#0c0f16", acc: "#6b93ff", variant: "city" },
    { id: 238, path: "/Photos/2026-Macro/bamboo-morning-dew.jpg", type: "image", day: "2026-09-14", time: "07:05:00Z", size: 4_520_100, tag: "macro", title: "", sub: "", top: "#152a21", bot: "#0b1712", acc: "#1fd17a", variant: "botanical" },
  ];

  return rows.map((row) => {
    const folder = row.path.slice(0, row.path.lastIndexOf("/"));
    const thumb =
      row.type === "image"
        ? photoScene(row.top, row.bot, row.acc, row.variant ?? "coast")
        : row.type === "video"
          ? videoThumb(row.title, row.top, row.bot, row.acc)
          : row.type === "document"
            ? documentThumb(row.title, row.sub, row.acc)
            : audioThumb(row.title, row.acc);

    const metadata: Record<string, string | number | boolean | null> =
      row.type === "image"
        ? { dimensions: "4032 × 3024", camera_model: row.id % 2 === 0 ? "Pixel 9 Pro" : "Sony A7C II" }
        : row.type === "video"
          ? { duration: row.title, resolution: "3840 × 2160", codec: "HEVC" }
          : row.type === "document"
            ? { pages: 3 + (row.id % 7), author: "Shelf Owner" }
            : { duration: row.title.split(" ")[0], codec: "AAC / MP3" };

    return {
      id: row.id,
      path: row.path,
      content_hash: makeHash(row.id),
      file_type: row.type,
      size_bytes: row.size,
      thumbnail_url: thumb,
      captured_at: `${row.day}T${row.time}`,
      modified_at: `${row.day}T${row.time}`,
      folder,
      status: "active",
      favorite: Boolean(row.fav),
      privacy: row.path.includes("/Finance/") ? "excluded" : "local",
      indexed: !row.path.includes("/Finance/"),
      tags: [row.tag],
      tag_sources: { [row.tag]: row.id % 2 === 0 ? "ai" : "manual" },
      snippet: `Indexed ${row.type} from ${folder} captured on ${row.day}.`,
      ai_summary: `Local ${row.type} entry inside ${folder}.`,
      metadata,
    };
  });
}

export const PREVIEW_FOLDERS: WatchedFolder[] = [
  {
    id: "f-photos",
    name: "Photos",
    path: "/Photos",
    file_count: 6,
    size_bytes: 28_332_492,
    privacy: "local",
    watching: true,
    last_scan: "2m ago",
    recursive: true,
    file_types: ["image", "video"],
    ignore_patterns: ["*.tmp", ".thumbnails/*"],
    source: "default",
    children: [
      { id: "f-coast", name: "2026-Coast", path: "/Photos/2026-Coast", file_count: 3, size_bytes: 13_753_590, privacy: "local", watching: true, last_scan: "2m ago" },
      { id: "f-alps", name: "2026-Alps", path: "/Photos/2026-Alps", file_count: 1, size_bytes: 6_314_880, privacy: "local", watching: true, last_scan: "4m ago" },
      { id: "f-city", name: "2026-City", path: "/Photos/2026-City", file_count: 1, size_bytes: 3_761_200, privacy: "local", watching: true, last_scan: "6m ago" },
      { id: "f-macro", name: "2026-Macro", path: "/Photos/2026-Macro", file_count: 1, size_bytes: 5_104_332, privacy: "local", watching: true, last_scan: "8m ago" },
      { id: "f-studio", name: "2026-Studio", path: "/Photos/2026-Studio", file_count: 1, size_bytes: 3_218_900, privacy: "local", watching: true, last_scan: "8m ago" },
    ],
  },
  {
    id: "f-docs",
    name: "Documents",
    path: "/Documents",
    file_count: 3,
    size_bytes: 2_345_552,
    privacy: "local",
    watching: true,
    last_scan: "1m ago",
    recursive: true,
    file_types: ["document", "other"],
    ignore_patterns: ["~$*", "*.bak"],
    source: "default",
    children: [
      { id: "f-career", name: "Career", path: "/Documents/Career", file_count: 1, size_bytes: 412_640, privacy: "local", watching: true, last_scan: "1m ago" },
      { id: "f-arch", name: "Architecture", path: "/Documents/Architecture", file_count: 1, size_bytes: 1_248_900, privacy: "cloud_allowed", watching: true, last_scan: "3m ago" },
      { id: "f-finance", name: "Finance", path: "/Documents/Finance", file_count: 1, size_bytes: 684_012, privacy: "excluded", watching: true, last_scan: "5m ago" },
    ],
  },
  {
    id: "f-videos",
    name: "Videos",
    path: "/Videos",
    file_count: 2,
    size_bytes: 252_740_000,
    privacy: "local",
    watching: true,
    last_scan: "2m ago",
    recursive: true,
    file_types: ["video"],
    ignore_patterns: ["*.part", "Cache/*"],
    source: "default",
  },
  {
    id: "f-audio",
    name: "Audio",
    path: "/Audio",
    file_count: 2,
    size_bytes: 51_952_912,
    privacy: "local",
    watching: true,
    last_scan: "4m ago",
    recursive: true,
    file_types: ["audio"],
    ignore_patterns: ["*.tmp"],
    source: "default",
  },
];

export const PREVIEW_TAGS: TagRecord[] = [
  { id: 1, name: "coast", source: "ai", count: 4 },
  { id: 2, name: "shelf", source: "manual", count: 2 },
  { id: 3, name: "architecture", source: "manual", count: 2 },
  { id: 4, name: "resume", source: "manual", count: 1 },
  { id: 5, name: "travel", source: "manual", count: 1 },
  { id: 6, name: "local-first", source: "manual", count: 1 },
  { id: 7, name: "voice-note", source: "manual", count: 1 },
  { id: 8, name: "private", source: "manual", count: 1 },
  { id: 9, name: "duplicate", source: "ai", count: 1 },
];

export const PREVIEW_SMART_NODES: SmartLinkNode[] = [
  { id: "n-1", file_id: 101, x: 24, y: 170, kind: "media", subtitle: "Coastal dusk · Pixel 9 Pro", tags: ["coast", "sunset"] },
  { id: "n-2", file_id: 104, x: 330, y: 50, kind: "media", subtitle: "4K highway clip · 02:14", tags: ["roadtrip", "coast"] },
  { id: "n-3", file_id: 114, x: 330, y: 310, kind: "media", subtitle: "Near-duplicate dusk frame", tags: ["minimal", "dusk"] },
  { id: "n-4", file_id: 105, x: 640, y: 160, kind: "document", subtitle: "14 pages · Service spec", tags: ["shelf", "specs"] },
  { id: "n-5", file_id: 103, x: 940, y: 40, kind: "document", subtitle: "v3 latest · 2 pages", tags: ["resume", "career"] },
  { id: "n-6", file_id: 106, x: 640, y: 430, kind: "collection", subtitle: "08:42 · STT transcript", tags: ["voice-note", "design"] },
  { id: "n-7", file_id: 112, x: 940, y: 350, kind: "media", subtitle: "UI motion recording", tags: ["demo", "motion"] },
];

export const PREVIEW_SMART_EDGES: SmartLinkEdge[] = [
  { id: "e-1", from: "n-1", to: "n-2", label: "Same day", score: 0.94 },
  { id: "e-2", from: "n-1", to: "n-3", label: "Visual", score: 0.91 },
  { id: "e-3", from: "n-2", to: "n-4", label: "Doc ref", score: 0.78 },
  { id: "e-4", from: "n-4", to: "n-5", label: "Terms", score: 0.88 },
  { id: "e-5", from: "n-4", to: "n-6", label: "Notes", score: 0.86 },
  { id: "e-6", from: "n-6", to: "n-7", label: "Demo", score: 0.83 },
];

export const PREVIEW_DUPLICATES: DuplicateGroup[] = [
  {
    id: "dup-1",
    content_hash: "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
    kind: "exact",
    file_ids: [101, 111],
    reclaim_bytes: 4_820_410,
    recommendation: "Exact BLAKE3 match. Move copy to Trash and keep arabian-sea-sunset.jpg.",
  },
  {
    id: "dup-2",
    content_hash: "88de1029384756fbcd9012ae34567890",
    kind: "near_duplicate",
    file_ids: [101, 114],
    reclaim_bytes: 4_112_770,
    recommendation: "Same evening coast sequence taken 20 minutes apart. Review before consolidating.",
  },
  {
    id: "dup-3",
    content_hash: "77d19b0245ae8f341c094d5510fe2289",
    kind: "versions",
    file_ids: [103],
    reclaim_bytes: 779_310,
    recommendation: "3 versions of Prithvi_Resume_2026.pdf tracked cleanly in document history.",
  },
];

export const PREVIEW_JOBS: JobRecord[] = [
  { id: "emb-112-8941", kind: "embedding", file_path: "/Videos/Demos/shelf-ui-prototype.mov", status: "running", source: "watcher", updated_at: "14s ago", duration_ms: 410 },
  { id: "thumb-101-8939", kind: "thumbnail", file_path: "/Photos/2026-Coast/arabian-sea-sunset.jpg", status: "succeeded", source: "user", updated_at: "2m ago", duration_ms: 128 },
  { id: "meta-103-8936", kind: "metadata", file_path: "/Documents/Career/Prithvi_Resume_2026_v3.pdf", status: "succeeded", source: "watcher", updated_at: "5m ago", duration_ms: 94 },
  { id: "dup-scan-8932", kind: "duplicate_scan", file_path: "/Photos/2026-Coast", status: "succeeded", source: "user", updated_at: "11m ago", duration_ms: 286 },
  { id: "meta-108-8928", kind: "metadata", file_path: "/Documents/Finance/2026-Tax-Summary.pdf", status: "queued", source: "watcher", updated_at: "18m ago", duration_ms: 0 },
  { id: "thumb-104-8921", kind: "thumbnail", file_path: "/Videos/Trips/monsoon-drive-4k.mp4", status: "failed", source: "watcher", updated_at: "27m ago", duration_ms: 1920 },
];

export const PREVIEW_TRASH: TrashRecord[] = [
  {
    file_id: 901,
    name: "arabian-sea-blurred-shot.jpg",
    original_path: "/Photos/2026-Coast/arabian-sea-blurred-shot.jpg",
    file_type: "image",
    size_bytes: 3_412_000,
    trashed_at: "2026-12-29T18:10:00Z",
    restore_after: "2027-01-28T18:10:00Z",
    days_left: 28,
    thumbnail_url: photoScene("#23323e", "#161d24", "#7e95a8", "coast"),
  },
  {
    file_id: 902,
    name: "Prithvi_Resume_old_export.pdf",
    original_path: "/Documents/Career/Prithvi_Resume_old_export.pdf",
    file_type: "document",
    size_bytes: 344_120,
    trashed_at: "2026-12-24T12:04:00Z",
    restore_after: "2027-01-23T12:04:00Z",
    days_left: 23,
    thumbnail_url: documentThumb("Resume — old", "Superseded by v3", "#0f8a8a"),
  },
  {
    file_id: 903,
    name: "scratch-mic-test.m4a",
    original_path: "/Audio/Voice-Notes/scratch-mic-test.m4a",
    file_type: "audio",
    size_bytes: 1_840_220,
    trashed_at: "2026-12-18T09:42:00Z",
    restore_after: "2027-01-17T09:42:00Z",
    days_left: 17,
    thumbnail_url: audioThumb("00:19 · test clip", "#7c4fd1"),
  },
];

export const PREVIEW_INSIGHTS: CurationInsight[] = [
  {
    id: "ins-1",
    title: "3 versions of Prithvi_Resume_2026.pdf found",
    detail: "Version history is active. Consolidating older drafts frees 779 KB without losing diffs.",
    action_label: "Review versions",
    tone: "review",
  },
  {
    id: "ins-2",
    title: "1 exact BLAKE3 duplicate pair in /Photos/2026-Coast",
    detail: "arabian-sea-sunset-copy.jpg matches byte-for-byte with arabian-sea-sunset.jpg (4.8 MB).",
    action_label: "Inspect pair",
    tone: "info",
  },
  {
    id: "ins-3",
    title: "/Documents/Finance is excluded from AI processing",
    detail: "Per-folder privacy boundary active — zero embeddings or cloud requests leave this device.",
    action_label: "Privacy settings",
    tone: "safe",
  },
];

export function buildPreviewDetailsMap(): Record<number, FileDetails> {
  const map: Record<number, FileDetails> = {};
  for (const file of PREVIEW_FILES) {
    map[file.id] = file;
  }
  return map;
}
