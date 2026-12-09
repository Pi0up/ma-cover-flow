import { PlaybackState, type Album, type Player, type PlayerQueue } from "@/plugins/api/interfaces";
import type { DiscMode } from "@/plugins/settings";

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

const EJECT_LERP_SPEED = 5.2;
const MOTOR_SPIN_UP_RATE = 3.2;
const MOTOR_BRAKE_RATE = 3.6;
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
 * Computes the desired disc ejection and spin speed based on player state, scroll alignment, and settings.
 */
export function computeDiscTarget(params: {
  discMode: DiscMode;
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
  const speed = params.discMode === "cd" ? CD_ANGULAR_VELOCITY : VINYL_ANGULAR_VELOCITY;

  return {
    targetEject: 1,
    targetAngularVelocity: shouldSpin ? speed : 0,
  };
}

/**
 * Advances disc slide-out and turntable motor inertia cleanly by `dtSeconds`.
 */
export function stepDiscPhysics(
  state: DiscPhysicsState,
  target: DiscTargetState,
  dtSeconds: number,
  reducedMotion = false,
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

  const motorRate =
    target.targetAngularVelocity > state.angularVelocity ? MOTOR_SPIN_UP_RATE : MOTOR_BRAKE_RATE;
  let angularVelocity =
    state.angularVelocity +
    (target.targetAngularVelocity - state.angularVelocity) * (1 - Math.exp(-motorRate * dt));
  if (Math.abs(target.targetAngularVelocity - angularVelocity) < 0.002) {
    angularVelocity = target.targetAngularVelocity;
  }

  // Clockwise spin (negative Z rotation in Three.js UV space handled via shader)
  const twoPi = Math.PI * 2;
  const rotationRad = (state.rotationRad + angularVelocity * dt) % twoPi;

  return {
    ejectProgress,
    rotationRad,
    angularVelocity,
  };
}
