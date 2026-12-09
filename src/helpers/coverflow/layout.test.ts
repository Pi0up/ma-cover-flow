import { describe, expect, it } from "vitest";
import {
  buildLayoutConfigFromSettings,
  computeCoverTransform,
  computeHeroBottomGapFraction,
  computeInspectCameraFraming,
  computeResponsiveCameraZ,
  computeStageCameraY,
  computeVisibleWindow,
  DEFAULT_LAYOUT_CONFIG,
} from "@/helpers/coverflow/layout";
import { DEFAULT_SETTINGS, type CoverDensity } from "@/plugins/settings";

interface Point2D {
  x: number;
  z: number;
}

function getCoverSegmentXZ(delta: number, config = DEFAULT_LAYOUT_CONFIG): [Point2D, Point2D] {
  const t = computeCoverTransform(delta, 0, 0, config);
  const halfW = 1.1 * t.scale;
  const dx = halfW * Math.cos(t.rotationY);
  const dz = -halfW * Math.sin(t.rotationY);
  return [
    { x: t.x - dx, z: t.z - dz },
    { x: t.x + dx, z: t.z + dz },
  ];
}

function orient2d(a: Point2D, b: Point2D, c: Point2D): number {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

function segmentsIntersectXZ(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): boolean {
  const eps = 1e-6;
  const o1 = orient2d(a1, a2, b1);
  const o2 = orient2d(a1, a2, b2);
  const o3 = orient2d(b1, b2, a1);
  const o4 = orient2d(b1, b2, a2);
  if (o1 * o2 <= eps && o3 * o4 <= eps) {
    const aMinX = Math.min(a1.x, a2.x) - eps;
    const aMaxX = Math.max(a1.x, a2.x) + eps;
    const bMinX = Math.min(b1.x, b2.x) - eps;
    const bMaxX = Math.max(b1.x, b2.x) + eps;
    const aMinZ = Math.min(a1.z, a2.z) - eps;
    const aMaxZ = Math.max(a1.z, a2.z) + eps;
    const bMinZ = Math.min(b1.z, b2.z) - eps;
    const bMaxZ = Math.max(b1.z, b2.z) + eps;
    return aMaxX >= bMinX && bMaxX >= aMinX && aMaxZ >= bMinZ && bMaxZ >= aMinZ;
  }
  return false;
}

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

  it("prevents adjacent covers from intersecting across slow transitions in all density and tilt presets", () => {
    const densities: CoverDensity[] = ["compact", "balanced", "spacious"];
    const tilts = [30, 58, 75];

    for (const coverDensity of densities) {
      for (const coverTiltDeg of tilts) {
        const config = buildLayoutConfigFromSettings({
          ...DEFAULT_SETTINGS,
          coverDensity,
          coverTiltDeg,
        });
        for (let step = 0; step <= 50; step++) {
          const t = step / 50;
          const [a1, a2] = getCoverSegmentXZ(t - 1, config);
          const [b1, b2] = getCoverSegmentXZ(t, config);
          expect(
            segmentsIntersectXZ(a1, a2, b1, b2),
            `intersection at density=${coverDensity}, tilt=${coverTiltDeg}, t=${t}`,
          ).toBe(false);
        }
      }
    }

    // Also keep mid-transition spacing tight and smoothly monotonic in default balanced mode
    const mid = computeCoverTransform(0.5);
    expect(mid.x).toBeGreaterThan(0.75);
    expect(mid.x).toBeLessThan(0.96);
  });

  it("centers cover (or combined cover and protruding disc) in the available left inspect area", () => {
    const baseParams = {
      viewportWidth: 1440,
      aspect: 1440 / 900,
      fovDeg: 40,
      baseZ: 6.5,
      centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
      centerScale: DEFAULT_LAYOUT_CONFIG.centerScale,
      coverSize: 2.2,
      discSize: 2.2 * 0.95,
      discSlideX: 0.28 * 2.2,
    };

    const coverOnly = computeInspectCameraFraming({
      ...baseParams,
      isDiscVisible: false,
    });
    const withDisc = computeInspectCameraFraming({
      ...baseParams,
      isDiscVisible: true,
    });

    const tanHalfFov = Math.tan((baseParams.fovDeg * Math.PI) / 360);
    const panelRightSpanPx = 484; // xl >= 1280px
    const expectedCenterNdcX = -panelRightSpanPx / baseParams.viewportWidth;

    // Cover center at x = 0 projects onto expectedCenterNdcX
    const halfFrustumCoverOnly =
      (coverOnly.cameraZ - baseParams.centerZ) * tanHalfFov * baseParams.aspect;
    const projectedCoverCenterNdc = (0 - coverOnly.cameraX) / halfFrustumCoverOnly;
    expect(projectedCoverCenterNdc).toBeCloseTo(expectedCenterNdcX, 5);

    // Combined sleeve + protruding disc midpoint projects onto expectedCenterNdcX
    const leftX = -baseParams.centerScale * (baseParams.coverSize / 2);
    const rightX = baseParams.centerScale * (baseParams.discSlideX + baseParams.discSize / 2);
    const subjectCenterX = (leftX + rightX) / 2;
    const halfFrustumWithDisc =
      (withDisc.cameraZ - baseParams.centerZ) * tanHalfFov * baseParams.aspect;
    const projectedSubjectNdc = (subjectCenterX - withDisc.cameraX) / halfFrustumWithDisc;
    expect(projectedSubjectNdc).toBeCloseTo(expectedCenterNdcX, 5);
    expect(withDisc.cameraX).toBeGreaterThan(coverOnly.cameraX);
  });

  it("scales cover height proportionally to stage height while clamping narrow portrait viewports", () => {
    const fovDeg = 40;
    const coverSize = 2.2;
    const tanHalfFov = Math.tan((fovDeg * Math.PI) / 360);

    // Wide landscape stage (1440 x 836)
    const landscapeZ = computeResponsiveCameraZ({
      aspect: 1440 / 836,
      fovDeg,
      centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
      centerScale: DEFAULT_LAYOUT_CONFIG.centerScale,
      coverSize,
      standbyProgress: 0,
    });
    const frustumHeightNormal = 2 * (landscapeZ - DEFAULT_LAYOUT_CONFIG.centerZ) * tanHalfFov;
    const heroHeightNormal = coverSize * DEFAULT_LAYOUT_CONFIG.centerScale;
    expect(heroHeightNormal / frustumHeightNormal).toBeCloseTo(0.58, 4);

    // Standby expands hero cover slightly to ~62% of stage height
    const standbyZ = computeResponsiveCameraZ({
      aspect: 1280 / 664,
      fovDeg,
      centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
      centerScale: DEFAULT_LAYOUT_CONFIG.centerScale,
      coverSize,
      standbyProgress: 1,
    });
    const frustumHeightStandby = 2 * (standbyZ - DEFAULT_LAYOUT_CONFIG.centerZ) * tanHalfFov;
    const heroHeightStandby = coverSize * (DEFAULT_LAYOUT_CONFIG.centerScale + 0.06);
    expect(heroHeightStandby / frustumHeightStandby).toBeCloseTo(0.62, 4);

    // Portrait mobile viewport clamps horizontal sleeve coverage to <= 72%
    const portraitAspect = 390 / 788;
    const portraitZ = computeResponsiveCameraZ({
      aspect: portraitAspect,
      fovDeg,
      centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
      centerScale: DEFAULT_LAYOUT_CONFIG.centerScale,
      coverSize,
      standbyProgress: 0,
    });
    const frustumWidthPortrait =
      2 * (portraitZ - DEFAULT_LAYOUT_CONFIG.centerZ) * tanHalfFov * portraitAspect;
    expect(heroHeightNormal / frustumWidthPortrait).toBeLessThanOrEqual(0.7201);
  });

  it("offsets camera Y downward to lift and optically center the cover line above the floating player", () => {
    const camZ = 6.2;
    const centerZ = DEFAULT_LAYOUT_CONFIG.centerZ;
    const yNormal = computeStageCameraY({
      cameraZ: camZ,
      centerZ,
      fovDeg: 40,
      standbyProgress: 0,
    });
    const yStandby = computeStageCameraY({
      cameraZ: camZ,
      centerZ,
      fovDeg: 40,
      standbyProgress: 1,
    });

    expect(yNormal).toBeLessThan(0);
    expect(yStandby).toBeLessThan(0);
    expect(Math.abs(yNormal)).toBeGreaterThan(Math.abs(yStandby));
  });

  it("computes the stage fraction below the hero cover edge cleanly across landscape and portrait", () => {
    const landscapeGap = computeHeroBottomGapFraction({
      aspect: 16 / 9,
      fovDeg: 40,
      centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
      centerScale: DEFAULT_LAYOUT_CONFIG.centerScale,
      coverSize: 2.2,
      standbyProgress: 1,
    });
    const portraitGap = computeHeroBottomGapFraction({
      aspect: 0.5,
      fovDeg: 40,
      centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
      centerScale: DEFAULT_LAYOUT_CONFIG.centerScale,
      coverSize: 2.2,
      standbyProgress: 1,
    });

    // At 62% target height and +3.2% upward stage shift: (1 - 0.62) / 2 + 0.032 = 0.222
    expect(landscapeGap).toBeCloseTo(0.222, 2);
    expect(portraitGap).toBeGreaterThan(landscapeGap);
    expect(portraitGap).toBeLessThan(0.5);
  });
});
