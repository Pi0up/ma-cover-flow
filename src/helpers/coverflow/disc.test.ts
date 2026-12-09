import { describe, expect, it } from "vitest";
import {
  CD_ANGULAR_VELOCITY,
  computeDiscTarget,
  createInitialDiscState,
  isAlbumActiveOnPlayer,
  stepDiscPhysics,
  VINYL_ANGULAR_VELOCITY,
} from "@/helpers/coverflow/disc";
import { MediaType, PlaybackState } from "@/plugins/api/interfaces";
import { makeAlbum } from "../../../tests/fixtures/album";
import { makePlayer } from "../../../tests/fixtures/player";

describe("coverflow disc physics helper", () => {
  it("matches active album on player during playing or paused states only", () => {
    const album = makeAlbum({ name: "Midnight Analog" });
    const playingPlayer = makePlayer({
      playback_state: PlaybackState.PLAYING,
      current_media: {
        uri: "library://track/1",
        media_type: MediaType.TRACK,
        title: "Signal in Blue",
        artist: "Clara Voss",
        album: "Midnight Analog",
      },
    });

    expect(isAlbumActiveOnPlayer(album, playingPlayer, null)).toBe(true);

    const pausedPlayer = { ...playingPlayer, playback_state: PlaybackState.PAUSED };
    expect(isAlbumActiveOnPlayer(album, pausedPlayer, null)).toBe(true);

    const idlePlayer = { ...playingPlayer, playback_state: PlaybackState.IDLE };
    expect(isAlbumActiveOnPlayer(album, idlePlayer, null)).toBe(false);
  });

  it("ejects and spins when centered & playing, stops spinning when paused, and retracts when inspecting or off", () => {
    const vinylPlay = computeDiscTarget({
      discMode: "vinyl",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: false,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(vinylPlay.targetEject).toBe(1);
    expect(vinylPlay.targetAngularVelocity).toBeCloseTo(VINYL_ANGULAR_VELOCITY);

    const cdPlay = computeDiscTarget({
      discMode: "cd",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0.05,
      isInspecting: false,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(cdPlay.targetEject).toBe(1);
    expect(cdPlay.targetAngularVelocity).toBeCloseTo(CD_ANGULAR_VELOCITY);

    const paused = computeDiscTarget({
      discMode: "vinyl",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: false,
      playbackState: PlaybackState.PAUSED,
      reducedMotion: false,
    });
    expect(paused.targetEject).toBe(1);
    expect(paused.targetAngularVelocity).toBe(0);

    const inspecting = computeDiscTarget({
      discMode: "vinyl",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: true,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(inspecting.targetEject).toBe(0);
    expect(inspecting.targetAngularVelocity).toBe(0);

    const disabled = computeDiscTarget({
      discMode: "off",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: false,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(disabled.targetEject).toBe(0);
  });

  it("accelerates smoothly on play and coasts to a stop on pause with turntable inertia", () => {
    let state = createInitialDiscState();
    const playTarget = { targetEject: 1, targetAngularVelocity: VINYL_ANGULAR_VELOCITY };

    // Simulate 1.2s of play
    for (let i = 0; i < 60; i++) {
      state = stepDiscPhysics(state, playTarget, 0.02);
    }
    expect(state.ejectProgress).toBeGreaterThan(0.95);
    expect(state.angularVelocity).toBeGreaterThan(VINYL_ANGULAR_VELOCITY * 0.9);
    expect(state.rotationRad).toBeGreaterThan(0);

    // Pause: disc stays ejected while angular velocity coasts smoothly toward 0
    const pauseTarget = { targetEject: 1, targetAngularVelocity: 0 };
    const afterOneStep = stepDiscPhysics(state, pauseTarget, 0.02);
    expect(afterOneStep.angularVelocity).toBeGreaterThan(0);
    expect(afterOneStep.angularVelocity).toBeLessThan(state.angularVelocity);

    for (let i = 0; i < 120; i++) {
      state = stepDiscPhysics(state, pauseTarget, 0.02);
    }
    expect(state.ejectProgress).toBeGreaterThan(0.99);
    expect(state.angularVelocity).toBe(0);
  });
});
