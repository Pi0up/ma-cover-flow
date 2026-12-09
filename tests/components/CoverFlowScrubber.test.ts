import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import CoverFlowScrubber from "@components/coverflow/CoverFlowScrubber.vue";
import { i18n } from "@/plugins/i18n";

describe("CoverFlowScrubber", () => {
  it("renders minimal accessible slider with accurate aria values", () => {
    const wrapper = mount(CoverFlowScrubber, {
      props: {
        scrollPosition: 4,
        activeIndex: 4,
        total: 18,
        marker: "C",
        hidden: false,
      },
      global: {
        plugins: [i18n],
      },
    });

    const slider = wrapper.find('[role="slider"]');
    expect(slider.exists()).toBe(true);
    expect(slider.attributes("aria-valuemin")).toBe("1");
    expect(slider.attributes("aria-valuemax")).toBe("18");
    expect(slider.attributes("aria-valuenow")).toBe("5");
    expect(slider.attributes("aria-valuetext")).toBe("C");
  });
});
