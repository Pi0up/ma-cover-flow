import { describe, expect, it } from "vitest";
import {
  CD_ANGULAR_VELOCITY,
  CD_REALISTIC_ANGULAR_VELOCITY,
  computeDiscReflectionClipUv,
  computeDiscSlideOffsetX,
  computeDiscSpinBlur,
  computeDiscTarget,
  createInitialDiscState,
  DISC_ACTIVE_EJECT_RATIO,
  DISC_INSPECT_EJECT_RATIO,
  DISC_STANDBY_EJECT_RATIO,
  findActiveAlbumIndex,
  isAlbumActiveOnPlayer,
  resolveDiscType,
  stepDiscPhysics,
  VINYL_ANGULAR_VELOCITY,
  VINYL_REALISTIC_ANGULAR_VELOCITY,
} from "@/helpers/coverflow/disc";
import { MediaType, PlaybackState } from "@/plugins/api/interfaces";
import { makeAlbum } from "../../../tests/fixtures/album";
import { makePlayer } from "../../../tests/fixtures/player";
import { makeTrack } from "../../../tests/fixtures/track";

describe("coverflow disc physics and auto-detection helper", () => {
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

    const list = [
      makeAlbum({ item_id: "a1", uri: "library://album/a1", name: "Solaris Drift" }),
      album,
      makeAlbum({ item_id: "a3", uri: "library://album/a3", name: "Crimson Architecture" }),
    ];
    expect(findActiveAlbumIndex(list, playingPlayer, null)).toBe(1);
    expect(findActiveAlbumIndex(list, idlePlayer, null)).toBe(-1);
  });

  it("auto-detects Vinyl vs CD using explicit cues, release era, duration, and DISCART", () => {
    // 1. Explicit version/path cues override era and DISCART
    const vinylReissue = makeAlbum({ year: 1998, version: "2LP Vinyl Edition" });
    expect(resolveDiscType({ discMode: "auto", album: vinylReissue, hasDiscArt: true })).toBe(
      "vinyl",
    );

    const cdRemaster = makeAlbum({
      year: 1974,
      provider_mappings: [
        {
          item_id: "/music/Miles/1974 [SHM-CD]/",
          provider_domain: "filesystem_local",
          provider_instance: "fs_1",
          available: true,
        },
      ],
    });
    expect(resolveDiscType({ discMode: "auto", album: cdRemaster, hasDiscArt: false })).toBe("cd");

    // 2. Historical release era
    const classicVinyl = makeAlbum({ year: 1974, version: "" });
    expect(resolveDiscType({ discMode: "auto", album: classicVinyl, hasDiscArt: true })).toBe(
      "vinyl",
    );

    const ninetiesCd = makeAlbum({ year: 1997, version: "" });
    expect(resolveDiscType({ discMode: "auto", album: ninetiesCd, hasDiscArt: false })).toBe("cd");

    // 3. Single-disc duration > 52 min -> CD
    const longModernAlbum = makeAlbum({ year: 2024, version: "" });
    const longTracks = Array.from({ length: 12 }, (_, idx) =>
      makeTrack({ item_id: `t-${idx}`, duration: 300, disc_number: 1 }),
    );
    expect(
      resolveDiscType({
        discMode: "auto",
        album: longModernAlbum,
        albumTracks: longTracks,
        hasDiscArt: false,
      }),
    ).toBe("cd");

    // 4. Modern album with DISCART -> CD; without DISCART -> Vinyl fallback
    const modernAlbum = makeAlbum({ year: 2024, version: "" });
    expect(resolveDiscType({ discMode: "auto", album: modernAlbum, hasDiscArt: true })).toBe("cd");
    expect(resolveDiscType({ discMode: "auto", album: modernAlbum, hasDiscArt: false })).toBe(
      "vinyl",
    );

    // Manual overrides & off
    expect(resolveDiscType({ discMode: "vinyl", album: ninetiesCd, hasDiscArt: true })).toBe(
      "vinyl",
    );
    expect(resolveDiscType({ discMode: "cd", album: classicVinyl, hasDiscArt: false })).toBe("cd");
    expect(resolveDiscType({ discMode: "off", album: modernAlbum, hasDiscArt: true })).toBeNull();
  });

  it("ejects and spins when centered & playing (including while inspecting), stops spinning when paused, and retracts when off", () => {
    const vinylPlay = computeDiscTarget({
      resolvedDiscType: "vinyl",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: false,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(vinylPlay.targetEject).toBe(1);
    expect(vinylPlay.targetAngularVelocity).toBeCloseTo(VINYL_ANGULAR_VELOCITY);

    const cdPlay = computeDiscTarget({
      resolvedDiscType: "cd",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0.05,
      isInspecting: false,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(cdPlay.targetEject).toBe(1);
    expect(cdPlay.targetAngularVelocity).toBeCloseTo(CD_ANGULAR_VELOCITY);

    const paused = computeDiscTarget({
      resolvedDiscType: "vinyl",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: false,
      playbackState: PlaybackState.PAUSED,
      reducedMotion: false,
    });
    expect(paused.targetEject).toBe(1);
    expect(paused.targetAngularVelocity).toBe(0);

    const inspecting = computeDiscTarget({
      resolvedDiscType: "vinyl",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: true,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(inspecting.targetEject).toBe(1);
    expect(inspecting.targetAngularVelocity).toBeCloseTo(VINYL_ANGULAR_VELOCITY);

    const disabled = computeDiscTarget({
      resolvedDiscType: null,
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

    for (let i = 0; i < 60; i++) {
      state = stepDiscPhysics(state, playTarget, 0.02);
    }
    expect(state.ejectProgress).toBeGreaterThan(0.95);
    expect(state.angularVelocity).toBeGreaterThan(VINYL_ANGULAR_VELOCITY * 0.9);
    expect(state.rotationRad).toBeGreaterThan(0);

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

  it("uses true 33.3 RPM for realistic vinyl and radial motion blur for realistic CD", () => {
    const realisticVinyl = computeDiscTarget({
      resolvedDiscType: "vinyl",
      discSpinStyle: "realistic",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: false,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(realisticVinyl.targetAngularVelocity).toBeCloseTo(VINYL_REALISTIC_ANGULAR_VELOCITY);
    expect(realisticVinyl.targetAngularVelocity).toBeGreaterThan(VINYL_ANGULAR_VELOCITY * 2);

    const realisticCd = computeDiscTarget({
      resolvedDiscType: "cd",
      discSpinStyle: "realistic",
      isPlayingAlbumCentered: true,
      centerDeltaAbs: 0,
      isInspecting: false,
      playbackState: PlaybackState.PLAYING,
      reducedMotion: false,
    });
    expect(realisticCd.targetAngularVelocity).toBeCloseTo(CD_REALISTIC_ANGULAR_VELOCITY);

    expect(computeDiscSpinBlur(CD_REALISTIC_ANGULAR_VELOCITY, "cd", "realistic")).toBe(1);
    expect(computeDiscSpinBlur(CD_REALISTIC_ANGULAR_VELOCITY / 2, "cd", "realistic")).toBeCloseTo(
      0.5,
    );
    expect(computeDiscSpinBlur(CD_REALISTIC_ANGULAR_VELOCITY, "cd", "calm")).toBe(0);
    expect(computeDiscSpinBlur(VINYL_REALISTIC_ANGULAR_VELOCITY, "vinyl", "realistic")).toBe(0);
  });

  it("clips disc reflection UV cleanly at the sleeve right edge", () => {
    const coverSize = 2.2;
    const discSize = coverSize * 0.95;

    expect(computeDiscReflectionClipUv(0, coverSize, discSize)).toBeGreaterThan(1);

    const clipUv = computeDiscReflectionClipUv(coverSize * 0.4, coverSize, discSize);
    expect(clipUv).toBeGreaterThan(0.58);
    expect(clipUv).toBeLessThan(0.63);
  });

  it("tucks the disc slightly during tracklist inspect and deeper during Ambient Standby", () => {
    const coverSize = 2.2;
    const activeSlide = computeDiscSlideOffsetX(1, 0, coverSize, 0);
    const inspectSlide = computeDiscSlideOffsetX(1, 0, coverSize, 1);
    const standbySlide = computeDiscSlideOffsetX(1, 1, coverSize, 0);

    expect(activeSlide).toBeCloseTo(coverSize * DISC_ACTIVE_EJECT_RATIO);
    expect(inspectSlide).toBeCloseTo(coverSize * DISC_INSPECT_EJECT_RATIO);
    expect(standbySlide).toBeCloseTo(coverSize * DISC_STANDBY_EJECT_RATIO);
    expect(standbySlide).toBeLessThan(inspectSlide);
    expect(inspectSlide).toBeLessThan(activeSlide);
    expect(computeDiscSlideOffsetX(0, 1, coverSize, 1)).toBe(0);
  });
});
