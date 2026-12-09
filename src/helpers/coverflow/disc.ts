import {
  PlaybackState,
  type Album,
  type Player,
  type PlayerQueue,
  type Track,
} from "@/plugins/api/interfaces";
import type { DiscMode, DiscSpinStyle } from "@/plugins/settings";

export type ResolvedDiscType = "vinyl" | "cd";

export interface DiscPhysicsState {
  /** Slide-out progress: 0 = hidden inside sleeve, 1 = ejected on right */
  ejectProgress: number;
  /** Current disc rotation angle in radians */
  rotationRad: number;
  /** Current angular velocity in rad/s (with turntable inertia) */
  angularVelocity: number;
}

export interface DiscTargetState {
  targetEject: number;
  targetAngularVelocity: number;
}

/** Calm audiophile visual spin speeds (~14 RPM vinyl, ~18 RPM CD) */
export const VINYL_ANGULAR_VELOCITY = (14 * Math.PI * 2) / 60;
export const CD_ANGULAR_VELOCITY = (18 * Math.PI * 2) / 60;

/** Realistic physical speeds: true 33⅓ RPM vinyl & high-speed optical CD spin */
export const VINYL_REALISTIC_ANGULAR_VELOCITY = ((100 / 3) * Math.PI * 2) / 60;
export const CD_REALISTIC_ANGULAR_VELOCITY = (96 * Math.PI * 2) / 60;

const EJECT_LERP_SPEED = 5.2;
const MOTOR_SPIN_UP_RATE = 3.2;
const MOTOR_BRAKE_RATE = 3.6;
const REALISTIC_SPIN_UP_RATE = 2.1;
const REALISTIC_BRAKE_RATE = 1.9;
const CENTER_TOLERANCE = 0.28;

const PRE_CD_ERA_YEAR = 1983;
const CD_ERA_START_YEAR = 1986;
const CD_ERA_END_YEAR = 2008;
const SINGLE_LP_MAX_SECONDS = 52 * 60;

const EXPLICIT_VINYL_PATTERN =
  /\b(vinyl|lp|2lp|3lp|4lp|12["”]|7["”]|33\s?rpm|45\s?rpm|vinyl[\s_-]?rip|side\s?[a-d]|analog\s?pressing)\b/i;
const EXPLICIT_CD_PATTERN = /\b(cd|2cd|3cd|sacd|shm-?cd|blu-?spec|cd[\s_-]?rip|compact\s?disc)\b/i;

export function createInitialDiscState(): DiscPhysicsState {
  return {
    ejectProgress: 0,
    rotationRad: 0,
    angularVelocity: 0,
  };
}

function extractReleaseYear(album: Album): number | null {
  if (typeof album.year === "number" && Number.isFinite(album.year) && album.year > 1900) {
    return album.year;
  }
  const dateStr = album.metadata?.release_date;
  if (typeof dateStr === "string") {
    const match = /^(\d{4})/.exec(dateStr.trim());
    if (match) {
      const parsed = Number(match[1]);
      if (parsed > 1900) return parsed;
    }
  }
  return null;
}

function collectFormatHintStrings(album: Album, currentTrack?: Track | null): string[] {
  const hints: string[] = [];
  if (album.version) hints.push(album.version);
  if (currentTrack?.version) hints.push(currentTrack.version);
  if (currentTrack?.disc_subtitle) hints.push(currentTrack.disc_subtitle);
  if (album.provider_mappings) {
    for (const mapping of album.provider_mappings) {
      if (mapping.item_id) hints.push(mapping.item_id);
      if (mapping.details) hints.push(mapping.details);
    }
  }
  return hints;
}

/**
 * Resolves the concrete disc type (`"vinyl"` | `"cd"` | `null`) for an album.
 * In `"auto"` mode, applies a deterministic metadata heuristic cascade:
 * 1) Explicit version / disc_subtitle / provider path tokens (Vinyl/LP vs CD/SACD)
 * 2) Historical release era (< 1983 -> Vinyl; 1986–2008 -> CD)
 * 3) Single-disc album duration > 52 min -> CD (exceeds standard 12" LP capacity)
 * 4) Music Assistant DISCART presence -> CD (most DISCART scans are printed CDs)
 * 5) Fallback -> Vinyl
 */
export function resolveDiscType(params: {
  discMode: DiscMode;
  album: Album | undefined;
  currentTrack?: Track | null;
  albumTracks?: Track[];
  hasDiscArt: boolean;
}): ResolvedDiscType | null {
  if (params.discMode === "off" || !params.album) {
    return null;
  }
  if (params.discMode === "vinyl" || params.discMode === "cd") {
    return params.discMode;
  }

  // 1. Explicit metadata cues (highest priority)
  const hints = collectFormatHintStrings(params.album, params.currentTrack);
  for (const hint of hints) {
    if (EXPLICIT_VINYL_PATTERN.test(hint)) return "vinyl";
    if (EXPLICIT_CD_PATTERN.test(hint)) return "cd";
  }

  // 2. Historical release era
  const year = extractReleaseYear(params.album);
  if (year !== null) {
    if (year < PRE_CD_ERA_YEAR) return "vinyl";
    if (year >= CD_ERA_START_YEAR && year <= CD_ERA_END_YEAR) return "cd";
  }

  // 3. Single-disc duration heuristic (> 52 min on disc 1 exceeds standard single LP capacity)
  const tracks = params.albumTracks;
  if (tracks && tracks.length > 0) {
    const maxDisc = tracks.reduce((max, t) => Math.max(max, t.disc_number || 1), 1);
    if (maxDisc <= 1) {
      const totalSeconds = tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
      if (totalSeconds > SINGLE_LP_MAX_SECONDS) {
        return "cd";
      }
    }
  }

  // 4. Presence of DISCART scan (typically printed CD disc art)
  if (params.hasDiscArt) {
    return "cd";
  }

  // 5. Audiophile default fallback
  return "vinyl";
}

/**
 * Checks whether the given album corresponds to the active track on the player/queue.
 */
export function isAlbumActiveOnPlayer(
  album: Album | undefined,
  player: Player | null | undefined,
  queue: PlayerQueue | null | undefined,
): boolean {
  if (!album || !player) return false;
  if (
    player.playback_state !== PlaybackState.PLAYING &&
    player.playback_state !== PlaybackState.PAUSED
  ) {
    return false;
  }

  const queueAlbum = queue?.current_item?.media_item?.album;
  if (queueAlbum?.uri && queueAlbum.uri === album.uri) {
    return true;
  }
  if (queueAlbum?.item_id && queueAlbum.item_id === album.item_id) {
    return true;
  }

  const mediaAlbum = player.current_media?.album?.toLowerCase().trim();
  if (!mediaAlbum) return false;
  if (album.name.toLowerCase().trim() !== mediaAlbum) return false;

  const mediaArtist = player.current_media?.artist?.toLowerCase().trim();
  if (!mediaArtist) return true;
  return album.artists.some((artist) => artist.name.toLowerCase().trim() === mediaArtist);
}

/**
 * Finds the index of the album currently active (playing or paused) on the player/queue, or -1 if none.
 */
export function findActiveAlbumIndex(
  albums: Album[],
  player: Player | null | undefined,
  queue: PlayerQueue | null | undefined,
): number {
  if (!player || albums.length === 0) return -1;
  if (
    player.playback_state !== PlaybackState.PLAYING &&
    player.playback_state !== PlaybackState.PAUSED
  ) {
    return -1;
  }
  return albums.findIndex((album) => isAlbumActiveOnPlayer(album, player, queue));
}

/**
 * Computes the desired disc ejection and spin speed based on player state, scroll alignment, and resolved disc type.
 */
export function computeDiscTarget(params: {
  resolvedDiscType: ResolvedDiscType | null;
  discSpinStyle?: DiscSpinStyle;
  isPlayingAlbumCentered: boolean;
  centerDeltaAbs: number;
  isInspecting?: boolean;
  playbackState: PlaybackState | undefined;
  reducedMotion: boolean;
}): DiscTargetState {
  const canEject =
    params.resolvedDiscType !== null &&
    params.isPlayingAlbumCentered &&
    params.centerDeltaAbs <= CENTER_TOLERANCE &&
    (params.playbackState === PlaybackState.PLAYING ||
      params.playbackState === PlaybackState.PAUSED);

  if (!canEject) {
    return { targetEject: 0, targetAngularVelocity: 0 };
  }

  const shouldSpin = params.playbackState === PlaybackState.PLAYING && !params.reducedMotion;
  const isRealistic = params.discSpinStyle === "realistic";

  let speed: number;
  if (params.resolvedDiscType === "cd") {
    speed = isRealistic ? CD_REALISTIC_ANGULAR_VELOCITY : CD_ANGULAR_VELOCITY;
  } else {
    speed = isRealistic ? VINYL_REALISTIC_ANGULAR_VELOCITY : VINYL_ANGULAR_VELOCITY;
  }

  return {
    targetEject: 1,
    targetAngularVelocity: shouldSpin ? speed : 0,
  };
}

/**
 * Computes normalized rotational motion-blur intensity (0..1) from current angular velocity
 * in realistic CD mode (clears smoothly as the CD decelerates to a stop).
 */
export function computeDiscSpinBlur(
  angularVelocity: number,
  resolvedDiscType: ResolvedDiscType | null,
  discSpinStyle: DiscSpinStyle,
): number {
  if (discSpinStyle !== "realistic" || resolvedDiscType !== "cd") {
    return 0;
  }
  return Math.max(0, Math.min(1, angularVelocity / CD_REALISTIC_ANGULAR_VELOCITY));
}

export const DISC_ACTIVE_EJECT_RATIO = 0.45;
export const DISC_INSPECT_EJECT_RATIO = 0.28;
export const DISC_STANDBY_EJECT_RATIO = 0.23;

/**
 * Computes the local horizontal slide offset for the spinning disc.
 * - During tracklist inspect (`inspectProgress -> 1`), the disc stays out and spinning with a compact
 *   protrusion so it clears the side tracklist panel cleanly.
 * - During Ambient Standby (`standbyProgress -> 1`), the disc tucks further back inside
 *   the sleeve so only a subtle crescent remains visible beside the spotlighted artwork.
 */
export function computeDiscSlideOffsetX(
  ejectProgress: number,
  standbyProgress: number,
  coverSize: number,
  inspectProgress = 0,
): number {
  const clampedEject = Math.max(0, Math.min(1, ejectProgress));
  const clampedStandby = Math.max(0, Math.min(1, standbyProgress));
  const clampedInspect = Math.max(0, Math.min(1, inspectProgress));
  const standbyDelta = (DISC_STANDBY_EJECT_RATIO - DISC_ACTIVE_EJECT_RATIO) * clampedStandby;
  const inspectDelta = (DISC_INSPECT_EJECT_RATIO - DISC_ACTIVE_EJECT_RATIO) * clampedInspect;
  const ratio = Math.max(
    DISC_STANDBY_EJECT_RATIO,
    DISC_ACTIVE_EJECT_RATIO + standbyDelta + inspectDelta,
  );
  return clampedEject * coverSize * ratio;
}

/**
 * Computes the horizontal UV threshold on the disc mesh matching the right edge of the cover sleeve,
 * so the semi-transparent floor reflection never bleeds through the reflected album cover.
 */
export function computeDiscReflectionClipUv(
  localSlideX: number,
  coverSize: number,
  discSize: number,
): number {
  if (discSize <= 0) return 1;
  return 0.5 + (coverSize * 0.5 - localSlideX) / discSize;
}

/**
 * Advances disc slide-out and turntable motor inertia cleanly by `dtSeconds`.
 */
export function stepDiscPhysics(
  state: DiscPhysicsState,
  target: DiscTargetState,
  dtSeconds: number,
  reducedMotion = false,
  discSpinStyle: DiscSpinStyle = "calm",
): DiscPhysicsState {
  const dt = Math.min(Math.max(dtSeconds, 0), 0.05);

  if (reducedMotion) {
    return {
      ejectProgress: target.targetEject,
      rotationRad: state.rotationRad,
      angularVelocity: 0,
    };
  }

  let ejectProgress =
    state.ejectProgress +
    (target.targetEject - state.ejectProgress) * (1 - Math.exp(-EJECT_LERP_SPEED * dt));
  if (Math.abs(target.targetEject - ejectProgress) < 0.001) {
    ejectProgress = target.targetEject;
  }

  const spinUpRate = discSpinStyle === "realistic" ? REALISTIC_SPIN_UP_RATE : MOTOR_SPIN_UP_RATE;
  const brakeRate = discSpinStyle === "realistic" ? REALISTIC_BRAKE_RATE : MOTOR_BRAKE_RATE;
  const motorRate = target.targetAngularVelocity > state.angularVelocity ? spinUpRate : brakeRate;

  let angularVelocity =
    state.angularVelocity +
    (target.targetAngularVelocity - state.angularVelocity) * (1 - Math.exp(-motorRate * dt));
  if (Math.abs(target.targetAngularVelocity - angularVelocity) < 0.002) {
    angularVelocity = target.targetAngularVelocity;
  }

  const twoPi = Math.PI * 2;
  const rotationRad = (state.rotationRad + angularVelocity * dt) % twoPi;

  return {
    ejectProgress,
    rotationRad,
    angularVelocity,
  };
}
