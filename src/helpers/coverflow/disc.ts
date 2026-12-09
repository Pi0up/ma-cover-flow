import { PlaybackState, type Album, type Player, type PlayerQueue } from "@/plugins/api/interfaces";
import type { DiscMode, DiscSpinStyle } from "@/plugins/settings";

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

export function createInitialDiscState(): DiscPhysicsState {
  return {
    ejectProgress: 0,
    rotationRad: 0,
    angularVelocity: 0,
  };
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
 * Computes the desired disc ejection and spin speed based on player state, scroll alignment, and settings.
 */
export function computeDiscTarget(params: {
  discMode: DiscMode;
  discSpinStyle?: DiscSpinStyle;
  isPlayingAlbumCentered: boolean;
  centerDeltaAbs: number;
  isInspecting: boolean;
  playbackState: PlaybackState | undefined;
  reducedMotion: boolean;
}): DiscTargetState {
  const canEject =
    params.discMode !== "off" &&
    params.isPlayingAlbumCentered &&
    params.centerDeltaAbs <= CENTER_TOLERANCE &&
    !params.isInspecting &&
    (params.playbackState === PlaybackState.PLAYING ||
      params.playbackState === PlaybackState.PAUSED);

  if (!canEject) {
    return { targetEject: 0, targetAngularVelocity: 0 };
  }

  const shouldSpin = params.playbackState === PlaybackState.PLAYING && !params.reducedMotion;
  const isRealistic = params.discSpinStyle === "realistic";

  let speed: number;
  if (params.discMode === "cd") {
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
  discMode: DiscMode,
  discSpinStyle: DiscSpinStyle,
): number {
  if (discSpinStyle !== "realistic" || discMode !== "cd") {
    return 0;
  }
  return Math.max(0, Math.min(1, angularVelocity / CD_REALISTIC_ANGULAR_VELOCITY));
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
