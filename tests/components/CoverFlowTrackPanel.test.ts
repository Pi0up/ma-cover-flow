import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import CoverFlowTrackPanel from "@components/coverflow/CoverFlowTrackPanel.vue";
import { i18n } from "@/plugins/i18n";
import { QueueOption } from "@/plugins/api/interfaces";
import { makeAlbum } from "../fixtures/album";
import { makeTrack } from "../fixtures/track";

describe("CoverFlowTrackPanel", () => {
  it("renders album metadata and tracklist and emits playback actions", async () => {
    const album = makeAlbum({ name: "Midnight Analog", year: 2024 });
    const tracks = [
      makeTrack({
        item_id: "t1",
        uri: "library://track/t1",
        name: "Signal in Blue",
        track_number: 1,
        duration: 248,
      }),
      makeTrack({
        item_id: "t2",
        uri: "library://track/t2",
        name: "Tape Saturation",
        track_number: 2,
        duration: 312,
      }),
    ];

    const wrapper = mount(CoverFlowTrackPanel, {
      props: {
        open: true,
        album,
        tracks,
        loading: false,
        currentTrackUri: "library://track/t1",
      },
      global: {
        plugins: [i18n],
      },
    });

    expect(wrapper.text()).toContain("Midnight Analog");
    expect(wrapper.text()).toContain("Signal in Blue");
    expect(wrapper.text()).toContain("Tape Saturation");
    expect(wrapper.text()).toContain("4:08");

    // Click primary Play button
    const buttons = wrapper.findAll("button");
    const playButton = buttons.find(
      (btn) => btn.text().trim() === "Play" || btn.text().trim() === "Lire",
    );
    expect(playButton).toBeDefined();
    await playButton?.trigger("click");

    expect(wrapper.emitted("playAlbum")?.[0]).toEqual([album, QueueOption.PLAY]);

    // Click second track row
    const trackTwoBtn = buttons.find((btn) => btn.text().includes("Tape Saturation"));
    await trackTwoBtn?.trigger("click");
    expect(wrapper.emitted("playTrack")?.[0]).toEqual([album, tracks[1]]);
  });
});
