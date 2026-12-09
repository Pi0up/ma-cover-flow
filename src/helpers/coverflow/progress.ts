import { PlaybackState, type Player, type PlayerQueue } from "@/plugins/api/interfaces";

export interface TrackProgressSnapshot {
  elapsedSeconds: number;
  durationSeconds: number;
  progressPercent: number;
  hasTrack: boolean;
}

/**
 * Computes real-time track progress from Music Assistant player/queue state.
 * Uses `elapsed_time_last_updated` (Unix seconds) when playing so progress advances
 * smoothly without polling the server.
 */
export function computeTrackProgress(
  player: Player | null | undefined,
  queue: PlayerQueue | null | undefined,
  nowMs: number = Date.now(),
): TrackProgressSnapshot {
  if (!player) {
    return { elapsedSeconds: 0, durationSeconds: 0, progressPercent: 0, hasTrack: false };
  }

  const durationSeconds = player.current_media?.duration ?? queue?.current_item?.duration ?? 0;
  const hasTrack = Boolean(player.current_media?.title || queue?.current_item?.name);

  if (!hasTrack || durationSeconds <= 0) {
    return {
      elapsedSeconds: 0,
      durationSeconds: Math.max(0, durationSeconds),
      progressPercent: 0,
      hasTrack,
    };
  }

  const baseElapsed = Math.max(0, player.elapsed_time ?? queue?.elapsed_time ?? 0);
  let elapsedSeconds = baseElapsed;

  if (
    player.playback_state === PlaybackState.PLAYING &&
    typeof player.elapsed_time_last_updated === "number" &&
    Number.isFinite(player.elapsed_time_last_updated)
  ) {
    const deltaSeconds = Math.max(0, nowMs / 1000 - player.elapsed_time_last_updated);
    elapsedSeconds = baseElapsed + deltaSeconds;
  }

  const clampedElapsed = Math.min(durationSeconds, Math.max(0, elapsedSeconds));
  const progressPercent = Math.min(100, Math.max(0, (clampedElapsed / durationSeconds) * 100));

  return {
    elapsedSeconds: clampedElapsed,
    durationSeconds,
    progressPercent,
    hasTrack: true,
  };
}
