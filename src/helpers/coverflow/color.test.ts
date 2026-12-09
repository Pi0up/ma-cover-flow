import { describe, expect, it } from "vitest";
import {
  computeAmbientColorFromPixels,
  DEFAULT_AMBIENT_COLOR,
  lerpRgb,
  rgbToCss,
  rgbToHex,
} from "@/helpers/coverflow/color";

describe("coverflow color helper", () => {
  it("formats RGB to hex and rgba CSS strings", () => {
    expect(rgbToHex({ r: 15, g: 165, b: 255 })).toBe("#0fa5ff");
    expect(rgbToCss({ r: 15, g: 165, b: 255 }, 0.4)).toBe("rgba(15, 165, 255, 0.4)");
  });

  it("interpolates RGB colors cleanly", () => {
    const mid = lerpRgb({ r: 0, g: 100, b: 200 }, { r: 100, g: 200, b: 0 }, 0.5);
    expect(mid).toEqual({ r: 50, g: 150, b: 100 });
  });

  it("prefers vibrant mid-tone pixels over black background pixels", () => {
    const pixels = new Uint8ClampedArray([
      // 3 pure black pixels
      0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255,
      // 1 vibrant orange pixel
      230, 110, 30, 255,
    ]);
    const color = computeAmbientColorFromPixels(pixels);
    expect(color.r).toBeGreaterThan(200);
    expect(color.g).toBeGreaterThan(90);
    expect(color.b).toBeLessThan(50);
  });

  it("returns default ambient color when buffer is empty or fully transparent", () => {
    const empty = new Uint8ClampedArray([0, 0, 0, 0, 255, 255, 255, 0]);
    expect(computeAmbientColorFromPixels(empty)).toEqual(DEFAULT_AMBIENT_COLOR);
  });
});
