import { describe, expect, it } from "vitest";
import {
  computeCoverTransform,
  computeVisibleWindow,
  DEFAULT_LAYOUT_CONFIG,
} from "@/helpers/coverflow/layout";

describe("coverflow layout helper", () => {
  it("places the centered cover facing forward with full opacity", () => {
    const center = computeCoverTransform(0);
    expect(center.x).toBe(0);
    expect(center.rotationY).toBeCloseTo(0);
    expect(center.z).toBeCloseTo(DEFAULT_LAYOUT_CONFIG.centerZ);
    expect(center.scale).toBeCloseTo(DEFAULT_LAYOUT_CONFIG.centerScale);
    expect(center.opacity).toBe(1);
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
    expect(far.opacity).toBe(0);
  });

  it("dims and pushes back neighboring covers during inspect mode while keeping center crisp", () => {
    const centerInspect = computeCoverTransform(0, 1);
    const sideNormal = computeCoverTransform(2, 0);
    const sideInspect = computeCoverTransform(2, 1);

    expect(centerInspect.opacity).toBe(1);
    expect(sideInspect.opacity).toBeLessThan(sideNormal.opacity);
    expect(sideInspect.z).toBeLessThan(sideNormal.z);
  });

  it("computes clamped visible windows for virtualized libraries", () => {
    expect(computeVisibleWindow(0, 0)).toEqual({ start: 0, end: -1 });
    expect(computeVisibleWindow(0, 50, 7)).toEqual({ start: 0, end: 7 });
    expect(computeVisibleWindow(25.2, 50, 7)).toEqual({ start: 18, end: 32 });
    expect(computeVisibleWindow(49, 50, 7)).toEqual({ start: 42, end: 49 });
  });
});
