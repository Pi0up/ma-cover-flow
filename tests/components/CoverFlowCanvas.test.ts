import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import CoverFlowCanvas from "@components/coverflow/CoverFlowCanvas.vue";
import { i18n } from "@/plugins/i18n";

describe("CoverFlowCanvas", () => {
  it("closes inspect cleanly on click in the cover area without prematurely starting drag", async () => {
    const pickCoverIndex = vi.fn(() => 0);
    const wrapper = mount(CoverFlowCanvas, {
      props: {
        webglAvailable: true,
        contextLost: false,
        isInspecting: true,
        mountScene: vi.fn(),
        unmountScene: vi.fn(),
        pickCoverIndex,
      },
      global: {
        plugins: [i18n],
      },
    });

    const stage = wrapper.get('[role="region"]');
    await stage.trigger("pointerdown", {
      pointerId: 1,
      button: 0,
      pointerType: "mouse",
      clientX: 200,
      clientY: 200,
    });
    await stage.trigger("pointermove", {
      pointerId: 1,
      clientX: 202,
      clientY: 201,
    });
    await stage.trigger("pointerup", {
      pointerId: 1,
      clientX: 202,
      clientY: 201,
    });

    expect(wrapper.emitted("startDrag")).toBeUndefined();
    expect(wrapper.emitted("endDrag")).toBeUndefined();
    expect(wrapper.emitted("coverClicked")).toBeUndefined();
    expect(wrapper.emitted("backgroundClicked")).toHaveLength(1);
    expect(pickCoverIndex).not.toHaveBeenCalled();
  });

  it("initiates drag when dragging past threshold while inspecting", async () => {
    const wrapper = mount(CoverFlowCanvas, {
      props: {
        webglAvailable: true,
        contextLost: false,
        isInspecting: true,
        mountScene: vi.fn(),
        unmountScene: vi.fn(),
        pickCoverIndex: vi.fn(() => 0),
      },
      global: {
        plugins: [i18n],
      },
    });

    const stage = wrapper.get('[role="region"]');
    await stage.trigger("pointerdown", {
      pointerId: 2,
      button: 0,
      pointerType: "mouse",
      clientX: 200,
      clientY: 200,
    });
    await stage.trigger("pointermove", {
      pointerId: 2,
      clientX: 225,
      clientY: 200,
    });
    await stage.trigger("pointerup", {
      pointerId: 2,
      clientX: 225,
      clientY: 200,
    });

    expect(wrapper.emitted("startDrag")).toHaveLength(1);
    expect(wrapper.emitted("updateDrag")).toHaveLength(1);
    expect(wrapper.emitted("endDrag")).toHaveLength(1);
    expect(wrapper.emitted("backgroundClicked")).toBeUndefined();
  });
});
