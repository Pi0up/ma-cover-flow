import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { useCoverFlowAmbient } from "@/composables/coverflow/useCoverFlowAmbient";
import type { Album } from "@/plugins/api/interfaces";
import { makeAlbum } from "../../../tests/fixtures/album";

describe("useCoverFlowAmbient", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("smoothly interpolates backdrop ambient color instead of snapping abruptly", async () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      callbacks.push(cb);
      return callbacks.length;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const albumA = makeAlbum({ item_id: "a", uri: "library://album/a", name: "Blue" });
    const albumB = makeAlbum({ item_id: "b", uri: "library://album/b", name: "Crimson" });
    const activeAlbum = ref<Album | undefined>(albumA);
    const reducedMotion = ref(false);

    const ambient = useCoverFlowAmbient(activeAlbum, reducedMotion);
    ambient.registerAlbumColor(albumA.uri, { r: 20, g: 80, b: 220 });
    ambient.registerAlbumColor(albumB.uri, { r: 220, g: 30, b: 40 });

    // Settle onto album A
    let now = 0;
    while (callbacks.length > 0 && now < 5000) {
      const cb = callbacks.shift()!;
      now += 16;
      cb(now);
    }
    expect(ambient.displayColor.value).toEqual({ r: 20, g: 80, b: 220 });

    // Switch to album B: first few frames should be intermediate, not an abrupt jump
    activeAlbum.value = albumB;
    await nextTick();

    expect(callbacks.length).toBeGreaterThan(0);
    const firstCb = callbacks.shift()!;
    firstCb(now + 16);
    const secondCb = callbacks.shift()!;
    secondCb(now + 66);

    expect(ambient.displayColor.value.r).toBeGreaterThan(20);
    expect(ambient.displayColor.value.r).toBeLessThan(120);
    expect(ambient.displayColor.value.b).toBeLessThan(220);
    expect(ambient.displayColor.value.b).toBeGreaterThan(140);

    // Continue stepping until settled cleanly on album B
    let t = now + 66;
    while (callbacks.length > 0 && t < 10000) {
      const cb = callbacks.shift()!;
      t += 32;
      cb(t);
    }
    expect(ambient.displayColor.value).toEqual({ r: 220, g: 30, b: 40 });
    ambient.dispose();
  });

  it("holds the previous ambient color while a newly selected cover is still loading and snaps when reducedMotion is active", async () => {
    const albumA = makeAlbum({ item_id: "a", uri: "library://album/a", name: "Crimson" });
    const albumB = makeAlbum({ item_id: "b", uri: "library://album/b", name: "Emerald" });
    const activeAlbum = ref<Album | undefined>(albumA);
    const reducedMotion = ref(true);

    const ambient = useCoverFlowAmbient(activeAlbum, reducedMotion);
    ambient.registerAlbumColor(albumA.uri, { r: 200, g: 40, b: 50 });
    expect(ambient.displayColor.value).toEqual({ r: 200, g: 40, b: 50 });

    // Switch to album B before its cover color is extracted: stays on album A instead of flashing default blue
    activeAlbum.value = albumB;
    await nextTick();
    expect(ambient.displayColor.value).toEqual({ r: 200, g: 40, b: 50 });

    // Once album B color arrives, snaps immediately because reducedMotion is true
    ambient.registerAlbumColor(albumB.uri, { r: 16, g: 160, b: 100 });
    expect(ambient.displayColor.value).toEqual({ r: 16, g: 160, b: 100 });
    ambient.dispose();
  });
});
