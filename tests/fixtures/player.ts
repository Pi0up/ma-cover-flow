import { PlaybackState, PlayerFeature, type Player } from "@/plugins/api/interfaces";

export function makePlayer(overrides: Partial<Player> = {}): Player {
  const id = overrides.player_id ?? "player-1";
  return {
    player_id: id,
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
    elapsed_time: 12,
    current_media: null,
    playback_state: PlaybackState.IDLE,
    powered: true,
    volume_level: 50,
    volume_muted: false,
    active_source: id,
    ...overrides,
  };
}
