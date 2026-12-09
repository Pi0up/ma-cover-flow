import { describe, expect, it } from "vitest";
import { computeTrackProgress } from "@/helpers/coverflow/progress";
import { MediaType, PlaybackState } from "@/plugins/api/interfaces";
import { makePlayer } from "../../../tests/fixtures/player";

describe("track progress helper", () => {
  it("returns zeroed snapshot when no player or track is active", () => {
    expect(computeTrackProgress(null, null, 1000000)).toEqual({
      elapsedSeconds: 0,
      durationSeconds: 0,
      progressPercent: 0,
      hasTrack: false,
    });

    const idlePlayer = makePlayer({ current_media: null });
    expect(computeTrackProgress(idlePlayer, null, 1000000).hasTrack).toBe(false);
  });

  it("advances elapsed time smoothly when playing based on elapsed_time_last_updated", () => {
    const player = makePlayer({
      playback_state: PlaybackState.PLAYING,
      elapsed_time: 30,
      elapsed_time_last_updated: 1000,
      current_media: {
        uri: "library://track/1",
        media_type: MediaType.TRACK,
        title: "Signal in Blue",
        duration: 200,
      },
    });

    const snapshot = computeTrackProgress(player, null, 1020 * 1000);
    expect(snapshot.hasTrack).toBe(true);
    expect(snapshot.elapsedSeconds).toBeCloseTo(50);
    expect(snapshot.durationSeconds).toBe(200);
    expect(snapshot.progressPercent).toBeCloseTo(25);
  });

  it("holds elapsed time steady while paused and clamps at track duration", () => {
    const pausedPlayer = makePlayer({
      playback_state: PlaybackState.PAUSED,
      elapsed_time: 80,
      elapsed_time_last_updated: 1000,
      current_media: {
        uri: "library://track/1",
        media_type: MediaType.TRACK,
        title: "Signal in Blue",
        duration: 200,
      },
    });

    const pausedSnap = computeTrackProgress(pausedPlayer, null, 1050 * 1000);
    expect(pausedSnap.elapsedSeconds).toBe(80);
    expect(pausedSnap.progressPercent).toBe(40);

    const playingEnd = makePlayer({
      playback_state: PlaybackState.PLAYING,
      elapsed_time: 190,
      elapsed_time_last_updated: 1000,
      current_media: {
        uri: "library://track/1",
        media_type: MediaType.TRACK,
        title: "Signal in Blue",
        duration: 200,
      },
    });

    const clampedSnap = computeTrackProgress(playingEnd, null, 1050 * 1000);
    expect(clampedSnap.elapsedSeconds).toBe(200);
    expect(clampedSnap.progressPercent).toBe(100);
  });
});
