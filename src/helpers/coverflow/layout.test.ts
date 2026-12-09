import { describe, expect, it } from "vitest";
import {
  computeCoverTransform,
  computeVisibleWindow,
  DEFAULT_LAYOUT_CONFIG,
} from "@/helpers/coverflow/layout";

describe("coverflow layout helper", () => {
  it("places the centered cover facing forward at full brightness and zero blur", () => {
    const center = computeCoverTransform(0);
    expect(center.x).toBe(0);
    expect(center.rotationY).toBeCloseTo(0);
    expect(center.z).toBeCloseTo(DEFAULT_LAYOUT_CONFIG.centerZ);
    expect(center.scale).toBeCloseTo(DEFAULT_LAYOUT_CONFIG.centerScale);
    expect(center.brightness).toBe(1);
    expect(center.blur).toBe(0);
    expect(center.visible).toBe(true);
  });

  it("tilts left and right neighbors symmetrically in opposite directions", () => {
    const right = computeCoverTransform(1);
    const left = computeCoverTransform(-1);

    expect(right.x).toBeCloseTo(-left.x);
    expect(right.rotationY).toBeCloseTo(-left.rotationY);
    expect(right.rotationY).toBeLessThan(0);
    expect(left.rotationY).toBeGreaterThan(0);
    expect(right.z).toBeLessThan(DEFAULT_LAYOUT_CONFIG.centerZ);
  });

  it("hides covers outside the visible radius", () => {
    const far = computeCoverTransform(DEFAULT_LAYOUT_CONFIG.visibleRadius + 3);
    expect(far.visible).toBe(false);
    expect(far.brightness).toBe(0);
  });

  it("dims brightness and applies optical blur to neighbors during inspect mode while keeping center sharp", () => {
    const centerInspect = computeCoverTransform(0, 1);
    const sideNormal = computeCoverTransform(2, 0);
    const sideInspect = computeCoverTransform(2, 1);

    expect(centerInspect.brightness).toBe(1);
    expect(centerInspect.blur).toBe(0);
    expect(sideInspect.brightness).toBeLessThan(sideNormal.brightness);
    expect(sideInspect.blur).toBeGreaterThan(sideNormal.blur);
    expect(sideInspect.z).toBeLessThan(sideNormal.z);
  });

  it("spotlights the hero cover and recedes, dims, and blurs neighbors deeply in standby mode", () => {
    const centerRest = computeCoverTransform(0, 0, 0);
    const centerStandby = computeCoverTransform(0, 0, 1);
    const sideRest = computeCoverTransform(1, 0, 0);
    const sideStandby = computeCoverTransform(1, 0, 1);

    expect(centerStandby.brightness).toBe(1);
    expect(centerStandby.blur).toBe(0);
    expect(centerStandby.scale).toBeGreaterThan(centerRest.scale);
    expect(sideStandby.x).toBeGreaterThan(sideRest.x + 0.8);
    expect(sideStandby.z).toBeLessThan(sideRest.z - 1.0);
    expect(sideStandby.brightness).toBeLessThan(sideRest.brightness * 0.25);
    expect(sideStandby.blur).toBeGreaterThan(sideRest.blur);
  });

  it("computes clamped visible windows for virtualized libraries", () => {
    expect(computeVisibleWindow(0, 0)).toEqual({ start: 0, end: -1 });
    expect(computeVisibleWindow(0, 50, 7)).toEqual({ start: 0, end: 7 });
    expect(computeVisibleWindow(25.2, 50, 7)).toEqual({ start: 18, end: 32 });
    expect(computeVisibleWindow(49, 50, 7)).toEqual({ start: 42, end: 49 });
  });
});
