import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import CoverFlowNowPlayingPill from "@components/coverflow/CoverFlowNowPlayingPill.vue";
import { MediaType, PlaybackState } from "@/plugins/api/interfaces";
import { i18n } from "@/plugins/i18n";
import { store } from "@/plugins/store";
import { makePlayer } from "../fixtures/player";

describe("CoverFlowNowPlayingPill", () => {
  it("renders a discreet non-interactive progressbar and formatted track time", () => {
    const player = makePlayer({
      player_id: "test-hifi",
      name: "Living Room Hi-Fi",
      playback_state: PlaybackState.PAUSED,
      elapsed_time: 60,
      elapsed_time_last_updated: Date.now() / 1000,
      current_media: {
        uri: "library://track/t1",
        media_type: MediaType.TRACK,
        title: "Signal in Blue",
        artist: "Clara Voss",
        duration: 240,
      },
    });

    store.players = { [player.player_id]: player };
    store.selectedPlayerId = player.player_id;

    const wrapper = mount(CoverFlowNowPlayingPill, {
      global: {
        plugins: [i18n],
      },
    });

    const bar = wrapper.find('[role="progressbar"]');
    expect(bar.exists()).toBe(true);
    expect(bar.attributes("aria-valuenow")).toBe("25");
    expect(bar.classes()).toContain("pointer-events-none");
    expect(wrapper.text()).toContain("1:00 / 4:00");
  });
});
