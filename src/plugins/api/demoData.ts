import {
  AlbumType,
  ImageType,
  MediaType,
  PlaybackState,
  PlayerFeature,
  type Album,
  type Player,
  type PlayerQueue,
  type Track,
} from "@/plugins/api/interfaces";

interface DemoAlbumSeed {
  id: string;
  name: string;
  artist: string;
  year: number;
  favorite: boolean;
  palette: [string, string, string];
  motif: "vinyl" | "horizon" | "prism" | "grid" | "eclipse" | "wave";
  addedDaysAgo: number;
  tracks: Array<{ title: string; duration: number }>;
}

const DEMO_SEEDS: DemoAlbumSeed[] = [
  {
    id: "demo-01",
    name: "Midnight Analog",
    artist: "Clara Voss",
    year: 2024,
    favorite: true,
    palette: ["#0f172a", "#1d4ed8", "#38bdf8"],
    motif: "eclipse",
    addedDaysAgo: 2,
    tracks: [
      { title: "Signal in Blue", duration: 248 },
      { title: "Tape Saturation", duration: 312 },
      { title: "Nocturne 04", duration: 196 },
      { title: "Glass Harbor", duration: 284 },
      { title: "Static & Velvet", duration: 261 },
      { title: "Afterhours Fade", duration: 342 },
    ],
  },
  {
    id: "demo-02",
    name: "Solaris Drift",
    artist: "Kaito Nakamura",
    year: 2023,
    favorite: true,
    palette: ["#2c0a18", "#be123c", "#fb923c"],
    motif: "horizon",
    addedDaysAgo: 5,
    tracks: [
      { title: "Red Shift", duration: 224 },
      { title: "Orbital Station", duration: 308 },
      { title: "Amber Horizon", duration: 271 },
      { title: "Zero Gravity Dub", duration: 356 },
      { title: "Re-entry", duration: 215 },
    ],
  },
  {
    id: "demo-03",
    name: "Botanical Resonance",
    artist: "Atelier Nord",
    year: 2022,
    favorite: false,
    palette: ["#06221b", "#047857", "#6ee7b7"],
    motif: "wave",
    addedDaysAgo: 9,
    tracks: [
      { title: "Greenhouse Morning", duration: 202 },
      { title: "Moss & Cedar", duration: 264 },
      { title: "Chlorophyll Pulse", duration: 319 },
      { title: "Rain on Conservatory", duration: 288 },
      { title: "Canopy Echo", duration: 245 },
      { title: "Root System", duration: 332 },
    ],
  },
  {
    id: "demo-04",
    name: "Velvet Telemetry",
    artist: "The Suburbia Quartet",
    year: 2019,
    favorite: true,
    palette: ["#1e1035", "#6d28d9", "#e879f9"],
    motif: "prism",
    addedDaysAgo: 14,
    tracks: [
      { title: "Opening Cue", duration: 185 },
      { title: "Magenta Line", duration: 256 },
      { title: "Crosstalk", duration: 294 },
      { title: "Late Tram Home", duration: 233 },
      { title: "Neon Choir", duration: 311 },
      { title: "Coda in F Minor", duration: 279 },
    ],
  },
  {
    id: "demo-05",
    name: "Monolith Sessions",
    artist: "Bram Vermeer",
    year: 2021,
    favorite: false,
    palette: ["#18181b", "#52525b", "#e4e4e7"],
    motif: "grid",
    addedDaysAgo: 18,
    tracks: [
      { title: "Concrete I", duration: 344 },
      { title: "Brutalist Hall", duration: 290 },
      { title: "Steel Tension", duration: 218 },
      { title: "Acoustic Shadow", duration: 365 },
      { title: "Granite Stillness", duration: 247 },
    ],
  },
  {
    id: "demo-06",
    name: "Golden Hour Tapes",
    artist: "Soraia & The Waves",
    year: 2025,
    favorite: true,
    palette: ["#2d1606", "#d97706", "#fde047"],
    motif: "vinyl",
    addedDaysAgo: 1,
    tracks: [
      { title: "Lisbon Rooftops", duration: 214 },
      { title: "Saltwater Breeze", duration: 242 },
      { title: "Ochre Sky", duration: 268 },
      { title: "Miradouro", duration: 231 },
      { title: "Last Ferry", duration: 305 },
      { title: "Warm Cassette", duration: 198 },
    ],
  },
  {
    id: "demo-07",
    name: "Arctic Frequencies",
    artist: "Nora Lindqvist",
    year: 2018,
    favorite: false,
    palette: ["#082032", "#0284c7", "#bae6fd"],
    motif: "wave",
    addedDaysAgo: 27,
    tracks: [
      { title: "Permafrost", duration: 276 },
      { title: "Polar Night", duration: 318 },
      { title: "Glacier Drift", duration: 349 },
      { title: "Icebreaker", duration: 229 },
      { title: "Aurora Veil", duration: 304 },
    ],
  },
  {
    id: "demo-08",
    name: "Crimson Architecture",
    artist: "Dario Bellini",
    year: 2016,
    favorite: true,
    palette: ["#27080a", "#b91c1c", "#fca5a5"],
    motif: "grid",
    addedDaysAgo: 35,
    tracks: [
      { title: "Colonnade", duration: 255 },
      { title: "Marble Steps", duration: 212 },
      { title: "Red Courtyard", duration: 289 },
      { title: "Bell Tower", duration: 334 },
      { title: "Vespers", duration: 263 },
    ],
  },
  {
    id: "demo-09",
    name: "Electric Indigo",
    artist: "Mireille Laurent",
    year: 2020,
    favorite: false,
    palette: ["#0f1035", "#4338ca", "#818cf8"],
    motif: "eclipse",
    addedDaysAgo: 40,
    tracks: [
      { title: "Paris Metro 02:00", duration: 238 },
      { title: "Cobalt Dreams", duration: 292 },
      { title: "Synthesizer Etude", duration: 204 },
      { title: "Rainy Boulevard", duration: 275 },
      { title: "Blue Neon", duration: 315 },
    ],
  },
  {
    id: "demo-10",
    name: "Desert Polyphony",
    artist: "Amadou & Tarek",
    year: 2017,
    favorite: true,
    palette: ["#2b1209", "#c2410c", "#fdba74"],
    motif: "horizon",
    addedDaysAgo: 44,
    tracks: [
      { title: "Dune Caravan", duration: 310 },
      { title: "Oud & Rhodes", duration: 267 },
      { title: "Mirage Loop", duration: 244 },
      { title: "Sirocco", duration: 298 },
      { title: "Oasis Night", duration: 352 },
    ],
  },
  {
    id: "demo-11",
    name: "Emerald Nocturnes",
    artist: "Hélène Moreau",
    year: 2015,
    favorite: false,
    palette: ["#041f1c", "#0f766e", "#5eead4"],
    motif: "prism",
    addedDaysAgo: 52,
    tracks: [
      { title: "Nocturne I in E", duration: 221 },
      { title: "Jade Water", duration: 278 },
      { title: "Quiet Harbor", duration: 314 },
      { title: "Lantern Light", duration: 249 },
      { title: "Mist Over Seine", duration: 286 },
    ],
  },
  {
    id: "demo-12",
    name: "Chrome & Brass",
    artist: "The Foundry Collective",
    year: 2024,
    favorite: false,
    palette: ["#1c1917", "#a16207", "#facc15"],
    motif: "vinyl",
    addedDaysAgo: 7,
    tracks: [
      { title: "Horn Section", duration: 236 },
      { title: "Brass Groove", duration: 274 },
      { title: "Polished Steel", duration: 251 },
      { title: "Smokestack Soul", duration: 319 },
      { title: "Closing Jam", duration: 368 },
    ],
  },
  {
    id: "demo-13",
    name: "Violet Signals",
    artist: "Yuki Takahashi",
    year: 2025,
    favorite: true,
    palette: ["#200b2e", "#9333ea", "#d8b4fe"],
    motif: "wave",
    addedDaysAgo: 3,
    tracks: [
      { title: "Shibuya Crossing", duration: 215 },
      { title: "Ultraviolet", duration: 263 },
      { title: "Arcade Reverie", duration: 248 },
      { title: "Subway Echo", duration: 295 },
      { title: "Dawn Over Tokyo", duration: 331 },
    ],
  },
  {
    id: "demo-14",
    name: "Kind of Cobalt",
    artist: "Miles Sterling Trio",
    year: 1974,
    favorite: true,
    palette: ["#081426", "#1e3a8a", "#60a5fa"],
    motif: "vinyl",
    addedDaysAgo: 61,
    tracks: [
      { title: "So Cool", duration: 382 },
      { title: "Blue Room Improv", duration: 344 },
      { title: "Walking Bassline", duration: 291 },
      { title: "Midnight Trumpet", duration: 412 },
      { title: "Last Call Blues", duration: 305 },
    ],
  },
  {
    id: "demo-15",
    name: "Coral Reefs",
    artist: "Isla Verde",
    year: 2022,
    favorite: false,
    palette: ["#2b0d17", "#e11d48", "#fda4af"],
    motif: "eclipse",
    addedDaysAgo: 21,
    tracks: [
      { title: "Lagoon Drift", duration: 228 },
      { title: "Coral Bloom", duration: 259 },
      { title: "Tidepool", duration: 211 },
      { title: "Pink Horizon", duration: 277 },
      { title: "Deep Current", duration: 324 },
    ],
  },
  {
    id: "demo-16",
    name: "Obsidian Groove",
    artist: "Kofi Mensah",
    year: 2023,
    favorite: true,
    palette: ["#111827", "#065f46", "#34d399"],
    motif: "grid",
    addedDaysAgo: 11,
    tracks: [
      { title: "Accra Pulse", duration: 268 },
      { title: "Highlife Drive", duration: 302 },
      { title: "Talking Drum", duration: 245 },
      { title: "Night Market", duration: 287 },
      { title: "Golden Coast", duration: 339 },
    ],
  },
  {
    id: "demo-17",
    name: "Analog Postcards",
    artist: "Félix & Co.",
    year: 2012,
    favorite: false,
    palette: ["#1e1b18", "#b45309", "#fed7aa"],
    motif: "horizon",
    addedDaysAgo: 73,
    tracks: [
      { title: "Super 8 Reel", duration: 192 },
      { title: "Biarritz 1978", duration: 246 },
      { title: "Postcard from Rome", duration: 229 },
      { title: "Train Window", duration: 281 },
      { title: "Faded Polaroid", duration: 254 },
    ],
  },
  {
    id: "demo-18",
    name: "Cyanide & Silk",
    artist: "Vespera",
    year: 2021,
    favorite: false,
    palette: ["#041b24", "#0891b2", "#67e8f9"],
    motif: "prism",
    addedDaysAgo: 31,
    tracks: [
      { title: "Silk Curtain", duration: 234 },
      { title: "Cyan Glow", duration: 288 },
      { title: "Glass Ceiling", duration: 262 },
      { title: "Nocturnal Pulse", duration: 317 },
      { title: "Static Horizon", duration: 273 },
    ],
  },
];

function escapeXml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildMotifSvg(seed: DemoAlbumSeed): string {
  const [, mid, accent] = seed.palette;
  switch (seed.motif) {
    case "vinyl":
      return `
        <circle cx="256" cy="236" r="142" fill="rgba(0,0,0,0.42)" stroke="${accent}" stroke-opacity="0.4" stroke-width="2"/>
        <circle cx="256" cy="236" r="112" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="1.5"/>
        <circle cx="256" cy="236" r="82" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="1.5"/>
        <circle cx="256" cy="236" r="46" fill="${mid}" />
        <circle cx="256" cy="236" r="12" fill="#050608" />
      `;
    case "horizon":
      return `
        <circle cx="256" cy="210" r="96" fill="url(#accentGrad)" opacity="0.92"/>
        <rect x="0" y="252" width="512" height="260" fill="rgba(5,6,8,0.52)"/>
        <line x1="48" y1="268" x2="464" y2="268" stroke="${accent}" stroke-opacity="0.55" stroke-width="2"/>
        <line x1="92" y1="292" x2="420" y2="292" stroke="${accent}" stroke-opacity="0.32" stroke-width="2"/>
        <line x1="142" y1="316" x2="370" y2="316" stroke="${accent}" stroke-opacity="0.18" stroke-width="2"/>
      `;
    case "prism":
      return `
        <polygon points="256,74 410,336 102,336" fill="none" stroke="${accent}" stroke-width="3" stroke-opacity="0.82"/>
        <polygon points="256,118 370,312 142,312" fill="${mid}" fill-opacity="0.34"/>
        <line x1="44" y1="226" x2="210" y2="226" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2.5"/>
        <line x1="302" y1="226" x2="468" y2="188" stroke="${accent}" stroke-opacity="0.85" stroke-width="3"/>
        <line x1="302" y1="226" x2="468" y2="262" stroke="${mid}" stroke-opacity="0.7" stroke-width="3"/>
      `;
    case "grid":
      return `
        <rect x="86" y="72" width="150" height="150" rx="12" fill="${mid}" fill-opacity="0.55"/>
        <rect x="276" y="72" width="150" height="150" rx="12" fill="${accent}" fill-opacity="0.28"/>
        <rect x="86" y="246" width="150" height="106" rx="12" fill="${accent}" fill-opacity="0.18"/>
        <rect x="276" y="246" width="150" height="106" rx="12" fill="rgba(255,255,255,0.12)"/>
      `;
    case "eclipse":
      return `
        <circle cx="256" cy="222" r="122" fill="url(#accentGrad)" opacity="0.95"/>
        <circle cx="288" cy="204" r="112" fill="${seed.palette[0]}" opacity="0.92"/>
      `;
    case "wave":
      return `
        <path d="M0 240 Q 128 150 256 240 T 512 240 L 512 512 L 0 512 Z" fill="${mid}" fill-opacity="0.38"/>
        <path d="M0 278 Q 128 195 256 278 T 512 278 L 512 512 L 0 512 Z" fill="${accent}" fill-opacity="0.24"/>
        <path d="M0 210 Q 128 120 256 210 T 512 210" fill="none" stroke="${accent}" stroke-width="2.5" stroke-opacity="0.7"/>
      `;
  }
}

export function createDemoArtworkDataUrl(seed: DemoAlbumSeed): string {
  const [dark, mid, accent] = seed.palette;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${dark}"/>
        <stop offset="58%" stop-color="${mid}"/>
        <stop offset="100%" stop-color="${dark}"/>
      </linearGradient>
      <radialGradient id="accentGrad" cx="45%" cy="40%" r="65%">
        <stop offset="0%" stop-color="${accent}"/>
        <stop offset="100%" stop-color="${mid}"/>
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#bg)"/>
    ${buildMotifSvg(seed)}
    <rect x="0" y="366" width="512" height="146" fill="rgba(5,6,8,0.52)"/>
    <text x="34" y="424" fill="#ffffff" font-family="Inter, -apple-system, sans-serif" font-size="30" font-weight="700" letter-spacing="-0.5">${escapeXml(seed.name)}</text>
    <text x="34" y="462" fill="rgba(255,255,255,0.78)" font-family="Inter, -apple-system, sans-serif" font-size="20" font-weight="500">${escapeXml(seed.artist)} · ${seed.year}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const NOW_SECONDS = Math.floor(Date.now() / 1000);
const SECONDS_PER_DAY = 86400;

export const DEMO_ALBUMS: Album[] = DEMO_SEEDS.map((seed) => {
  const dataUrl = createDemoArtworkDataUrl(seed);
  return {
    item_id: seed.id,
    provider: "library",
    name: seed.name,
    version: "",
    sort_name: seed.name.toLowerCase(),
    uri: `library://album/${seed.id}`,
    media_type: MediaType.ALBUM,
    available: true,
    favorite: seed.favorite,
    year: seed.year,
    album_type: AlbumType.ALBUM,
    timestamp_added: NOW_SECONDS - seed.addedDaysAgo * SECONDS_PER_DAY,
    image: {
      type: ImageType.THUMB,
      path: dataUrl,
      provider: "builtin",
      remotely_accessible: true,
      proxy_id: null,
    },
    metadata: {
      images: [
        {
          type: ImageType.THUMB,
          path: dataUrl,
          provider: "builtin",
          remotely_accessible: true,
          proxy_id: null,
        },
      ],
    },
    artists: [
      {
        item_id: `artist-${seed.id}`,
        provider: "library",
        name: seed.artist,
        version: "",
        sort_name: seed.artist.toLowerCase(),
        uri: `library://artist/${seed.id}`,
        media_type: MediaType.ARTIST,
        available: true,
      },
    ],
  };
});

export const DEMO_TRACKS_BY_ALBUM: Record<string, Track[]> = Object.fromEntries(
  DEMO_SEEDS.map((seed, albumIdx) => {
    const album = DEMO_ALBUMS[albumIdx];
    const tracks: Track[] = seed.tracks.map((entry, trackIdx) => ({
      item_id: `${seed.id}-t${trackIdx + 1}`,
      provider: "library",
      name: entry.title,
      version: "",
      sort_name: entry.title.toLowerCase(),
      uri: `library://track/${seed.id}-t${trackIdx + 1}`,
      media_type: MediaType.TRACK,
      available: true,
      favorite: trackIdx === 0 && seed.favorite,
      duration: entry.duration,
      disc_number: 1,
      track_number: trackIdx + 1,
      artists: album.artists,
      album,
      image: album.image,
      metadata: {},
    }));
    return [seed.id, tracks];
  }),
);

export function createDemoPlayers(): {
  players: Record<string, Player>;
  queues: Record<string, PlayerQueue>;
} {
  const firstAlbum = DEMO_ALBUMS[0];
  const firstTrack = DEMO_TRACKS_BY_ALBUM[firstAlbum.item_id][0];

  const livingRoom: Player = {
    player_id: "demo-living-room",
    provider: "sonos",
    name: "Living Room Hi-Fi",
    available: true,
    enabled: true,
    supported_features: [
      PlayerFeature.PAUSE,
      PlayerFeature.NEXT_PREVIOUS,
      PlayerFeature.VOLUME_SET,
      PlayerFeature.VOLUME_MUTE,
      PlayerFeature.ENQUEUE,
    ],
    elapsed_time: 42,
    current_media: {
      uri: firstTrack.uri,
      media_type: MediaType.TRACK,
      title: firstTrack.name,
      artist: firstAlbum.artists[0]?.name ?? "",
      album: firstAlbum.name,
      image_url: firstAlbum.image?.path ?? null,
      duration: firstTrack.duration,
    },
    playback_state: PlaybackState.PLAYING,
    powered: true,
    volume_level: 58,
    volume_muted: false,
    active_source: "demo-living-room",
  };

  const studio: Player = {
    player_id: "demo-studio",
    provider: "airplay",
    name: "Studio Desk DAC",
    available: true,
    enabled: true,
    supported_features: [
      PlayerFeature.PAUSE,
      PlayerFeature.NEXT_PREVIOUS,
      PlayerFeature.VOLUME_SET,
      PlayerFeature.VOLUME_MUTE,
      PlayerFeature.ENQUEUE,
    ],
    elapsed_time: 0,
    current_media: null,
    playback_state: PlaybackState.IDLE,
    powered: true,
    volume_level: 44,
    volume_muted: false,
    active_source: "demo-studio",
  };

  const kitchen: Player = {
    player_id: "demo-kitchen",
    provider: "chromecast",
    name: "Kitchen Speaker",
    available: true,
    enabled: true,
    supported_features: [
      PlayerFeature.PAUSE,
      PlayerFeature.NEXT_PREVIOUS,
      PlayerFeature.VOLUME_SET,
      PlayerFeature.VOLUME_MUTE,
      PlayerFeature.ENQUEUE,
    ],
    elapsed_time: 0,
    current_media: null,
    playback_state: PlaybackState.IDLE,
    powered: true,
    volume_level: 36,
    volume_muted: false,
    active_source: "demo-kitchen",
  };

  const queues: Record<string, PlayerQueue> = {
    "demo-living-room": {
      queue_id: "demo-living-room",
      active: true,
      display_name: livingRoom.name,
      available: true,
      items: DEMO_TRACKS_BY_ALBUM[firstAlbum.item_id].length,
      shuffle_enabled: false,
      state: PlaybackState.PLAYING,
      elapsed_time: 42,
      current_item: {
        queue_id: "demo-living-room",
        queue_item_id: "q-1",
        name: `${firstAlbum.artists[0]?.name ?? ""} - ${firstTrack.name}`,
        duration: firstTrack.duration,
        sort_index: 0,
        media_item: firstTrack,
        image: firstAlbum.image ?? null,
        available: true,
      },
    },
    "demo-studio": {
      queue_id: "demo-studio",
      active: false,
      display_name: studio.name,
      available: true,
      items: 0,
      shuffle_enabled: false,
      state: PlaybackState.IDLE,
      elapsed_time: 0,
      current_item: null,
    },
    "demo-kitchen": {
      queue_id: "demo-kitchen",
      active: false,
      display_name: kitchen.name,
      available: true,
      items: 0,
      shuffle_enabled: false,
      state: PlaybackState.IDLE,
      elapsed_time: 0,
      current_item: null,
    },
  };

  return {
    players: {
      [livingRoom.player_id]: livingRoom,
      [studio.player_id]: studio,
      [kitchen.player_id]: kitchen,
    },
    queues,
  };
}
