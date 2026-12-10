import type { CoverFlowSettings } from "@/plugins/settings";

export interface CoverTransform {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale: number;
  /** Luminance multiplier (0..1). Covers stay fully opaque; depth/inspect/standby dims brightness instead of opacity. */
  brightness: number;
  /** Optical blur factor (0..1) applied in the WebGL fragment shader. */
  blur: number;
  reflectionOpacity: number;
  visible: boolean;
}

export interface CoverFlowLayoutConfig {
  /** Number of covers rendered on each side of the active cover */
  visibleRadius: number;
  /** Horizontal gap from center cover to first side cover */
  centerOffset: number;
  /** Horizontal spacing between consecutive side covers */
  sideSpacing: number;
  /** Z depth of side covers relative to 0 */
  sideDepth: number;
  /** Z protrusion of the active center cover */
  centerZ: number;
  /** Y rotation in radians for side covers */
  sideAngleRad: number;
  /** Scale of center cover vs side covers */
  centerScale: number;
  sideScale: number;
  /** Base floor reflection intensity (0..1) */
  reflectionStrength: number;
  /** Multiplier for optical side blur (0..1) */
  blurScale: number;
  /** Multiplier for side luminance dimming (0..1) */
  dimScale: number;
  /** Multiplier for standby cover recession/spread (0..1) */
  standbyRecessionScale: number;
}

export const DEFAULT_LAYOUT_CONFIG: CoverFlowLayoutConfig = {
  visibleRadius: 7,
  centerOffset: 1.5,
  sideSpacing: 0.71,
  sideDepth: -1.1,
  centerZ: 0.55,
  sideAngleRad: (60 * Math.PI) / 180,
  centerScale: 1.08,
  sideScale: 0.9,
  reflectionStrength: 0.2,
  blurScale: 1,
  dimScale: 1,
  standbyRecessionScale: 1,
};

export function buildLayoutConfigFromSettings(
  userSettings: CoverFlowSettings,
): CoverFlowLayoutConfig {
  let centerOffset = DEFAULT_LAYOUT_CONFIG.centerOffset;
  let sideSpacing = DEFAULT_LAYOUT_CONFIG.sideSpacing;

  if (userSettings.coverDensity === "compact") {
    centerOffset = 1.32;
    sideSpacing = 0.48;
  } else if (userSettings.coverDensity === "spacious") {
    centerOffset = 1.82;
    sideSpacing = 0.78;
  }

  return {
    ...DEFAULT_LAYOUT_CONFIG,
    centerOffset,
    sideSpacing,
    sideAngleRad: (userSettings.coverTiltDeg * Math.PI) / 180,
    reflectionStrength: userSettings.reflectionIntensity / 100,
    blurScale: userSettings.sideBlurStrength / 100,
    dimScale: userSettings.sideDimStrength / 100,
    standbyRecessionScale: userSettings.standbyRecessionStrength / 100,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Pure 3D spatial calculation for a cover at signed offset `delta = index - scrollPos`.
 * Covers always remain opaque; receding covers use optical blur and brightness dimming.
 * - `inspectProgress` (0..1) recedes, dims, and blurs neighboring covers while keeping the active cover sharp.
 * - `standbyProgress` (0..1) softly spotlights the hero cover while gently dimming and softening side covers.
 */
export function computeCoverTransform(
  delta: number,
  inspectProgress = 0,
  standbyProgress = 0,
  config: CoverFlowLayoutConfig = DEFAULT_LAYOUT_CONFIG,
  discPeek = 0,
): CoverTransform {
  const absDelta = Math.abs(delta);
  const sign = delta >= 0 ? 1 : -1;
  const maxVisible = config.visibleRadius + 1;

  if (absDelta > maxVisible) {
    return {
      x: sign * (config.centerOffset + config.sideSpacing * maxVisible),
      y: 0,
      z: config.sideDepth,
      rotationY: -sign * config.sideAngleRad,
      scale: config.sideScale,
      brightness: 0,
      blur: 1,
      reflectionOpacity: 0,
      visible: false,
    };
  }

  // Smooth C1 cubic Hermite X curve & ease-out rotation so adjacent sleeves glide tightly together
  // with continuous velocity across |delta| = 1 and zero 3D overlap (including 0.02 sleeve thickness)
  const sideFactor = smoothstep(0, 1, absDelta);
  const unitDelta = Math.min(1, absDelta);
  const rotFactor = 1 - Math.pow(1 - unitDelta, 2.8);
  const zFactor = sideFactor;
  const extraSteps = Math.max(0, absDelta - 1);

  const inspectClamped = clamp(inspectProgress, 0, 1);
  const standbyClamped = clamp(standbyProgress, 0, 1);
  const recessionScale = clamp(config.standbyRecessionScale, 0, 1);
  const rightDiscClearance = delta > 0 ? clamp(discPeek, 0, 1) * sideFactor * 0.46 : 0;

  const spreadBoost =
    inspectClamped * sideFactor * 0.48 +
    standbyClamped * sideFactor * 1.15 * recessionScale +
    rightDiscClearance;
  const depthPush =
    inspectClamped * sideFactor * -0.95 + standbyClamped * sideFactor * -1.45 * recessionScale;

  const rotationY = -sign * config.sideAngleRad * rotFactor;
  const standbyHeroLift = (1 - sideFactor) * standbyClamped * 0.06;
  const scale =
    config.centerScale * (1 - sideFactor) + config.sideScale * sideFactor + standbyHeroLift;

  const centerOff = config.centerOffset;
  const sideSpace = config.sideSpacing;
  const midRot = config.sideAngleRad * (1 - Math.pow(0.5, 2.8));
  const midScale = (config.centerScale + config.sideScale) * 0.5;
  const minMidX = (1.1 * Math.cos(midRot) + 0.01 * Math.sin(midRot)) * midScale + 0.03;
  const requiredV0 = sideSpace + 8 * Math.max(0, minMidX - 0.5 * centerOff);
  const v0 = clamp(
    Math.max(centerOff * 0.92, requiredV0),
    sideSpace,
    Math.max(sideSpace, 3 * centerOff - sideSpace),
  );
  const u2 = unitDelta * unitDelta;
  const u3 = u2 * unitDelta;
  const hermiteX =
    (u3 - 2 * u2 + unitDelta) * v0 + (-2 * u3 + 3 * u2) * centerOff + (u3 - u2) * sideSpace;

  const x = sign * (hermiteX + extraSteps * sideSpace + spreadBoost);
  const z =
    config.centerZ * (1 - zFactor) + config.sideDepth * zFactor - extraSteps * 0.08 + depthPush;

  // Luminance falloff along depth + stronger dimming during inspect or ambient standby
  const dimScale = clamp(config.dimScale, 0, 1);
  const depthFalloff = 1 - smoothstep(0.6, maxVisible, absDelta) * 0.88 * dimScale;
  const sideRestDim = 1 - sideFactor * 0.16 * dimScale;
  const inspectDim = 1 - inspectClamped * sideFactor * 0.62 * dimScale;
  const standbyDim = 1 - standbyClamped * sideFactor * 0.82 * dimScale;
  const brightness = clamp(depthFalloff * sideRestDim * inspectDim * standbyDim, 0.02, 1);

  // Subtle depth-of-field blur on far covers + pronounced optical blur during inspect/standby
  const blurScale = clamp(config.blurScale, 0, 1);
  const distanceBlur = smoothstep(1.2, maxVisible, absDelta) * 0.42;
  const inspectBlur = inspectClamped * sideFactor * 0.78;
  const standbyBlur = standbyClamped * sideFactor * 0.68;
  const blur = clamp((distanceBlur + Math.max(inspectBlur, standbyBlur)) * blurScale, 0, 1);

  const edgeFade = 1 - smoothstep(config.visibleRadius - 1.2, maxVisible, absDelta);
  const baseReflection = clamp(config.reflectionStrength, 0, 1);
  const reflectionOpacity = clamp(
    edgeFade * brightness * baseReflection * (1 - sideFactor * 0.25),
    0,
    1,
  );

  return {
    x,
    y: 0,
    z,
    rotationY,
    scale,
    brightness,
    blur,
    reflectionOpacity,
    visible: edgeFade > 0.01,
  };
}

/**
 * Returns the inclusive `[start, end]` album index range that should be mounted in the WebGL pool.
 */
export function computeVisibleWindow(
  scrollPos: number,
  totalItems: number,
  visibleRadius = DEFAULT_LAYOUT_CONFIG.visibleRadius,
): { start: number; end: number } {
  if (totalItems <= 0) {
    return { start: 0, end: -1 };
  }
  const center = Math.round(scrollPos);
  const start = clamp(center - visibleRadius, 0, totalItems - 1);
  const end = clamp(center + visibleRadius, 0, totalItems - 1);
  return { start, end };
}

export interface InspectCameraFramingParams {
  viewportWidth: number;
  aspect: number;
  fovDeg: number;
  baseZ: number;
  centerZ: number;
  centerScale: number;
  coverSize: number;
  discSize: number;
  discSlideX: number;
  isDiscVisible: boolean;
}

export interface InspectCameraFraming {
  cameraX: number;
  cameraZ: number;
}

/**
 * Computes the desktop inspect camera position so the active sleeve (or combined sleeve + protruding disc)
 * is optically centered inside the free left viewport region beside `CoverFlowTrackPanel`.
 */
export function computeInspectCameraFraming(
  params: InspectCameraFramingParams,
): InspectCameraFraming {
  const {
    viewportWidth,
    aspect,
    fovDeg,
    baseZ,
    centerZ,
    centerScale,
    coverSize,
    discSize,
    discSlideX,
    isDiscVisible,
  } = params;
  const safeWidth = Math.max(1, viewportWidth);
  const safeAspect = Math.max(0.5, aspect);
  // Matches CoverFlowTrackPanel desktop layout: right-6 (24px) + md:340 / lg:420 / xl:460
  const panelRightSpanPx = safeWidth >= 1280 ? 484 : safeWidth >= 1024 ? 444 : 364;
  const availFraction = clamp((safeWidth - panelRightSpanPx) / safeWidth, 0.35, 0.9);
  const targetNdcX = -panelRightSpanPx / safeWidth;

  const leftX = -centerScale * (coverSize / 2);
  const coverRightX = centerScale * (coverSize / 2);
  const discRightX = isDiscVisible ? centerScale * (discSlideX + discSize / 2) : coverRightX;
  const rightX = Math.max(coverRightX, discRightX);
  const subjectCenterX = (leftX + rightX) / 2;
  const subjectWidth = rightX - leftX;

  const tanHalfFov = Math.tan((fovDeg * Math.PI) / 360);
  const requiredHalfFrustumW = subjectWidth / 2 / (0.72 * availFraction);
  const minZForFit = centerZ + requiredHalfFrustumW / (tanHalfFov * safeAspect);
  const cameraZ = Math.max(baseZ - 0.35, minZForFit);

  const halfFrustumW = (cameraZ - centerZ) * tanHalfFov * safeAspect;
  const cameraX = subjectCenterX - targetNdcX * halfFrustumW;
  return { cameraX, cameraZ };
}

export interface ResponsiveCameraZParams {
  aspect: number;
  fovDeg: number;
  centerZ: number;
  centerScale: number;
  coverSize: number;
  standbyProgress?: number;
}

/**
 * Computes the base camera Z distance so the active hero cover scales proportionally to the
 * vertical stage height between the fixed top app bar and the bottom of the viewport,
 * while clamping gently on narrow portrait viewports so the sleeve never clips horizontally.
 */
export function computeResponsiveCameraZ(params: ResponsiveCameraZParams): number {
  const { aspect, fovDeg, centerZ, centerScale, coverSize, standbyProgress = 0 } = params;
  const safeAspect = Math.max(0.35, aspect);
  const standbyClamped = clamp(standbyProgress, 0, 1);
  const tanHalfFov = Math.tan((fovDeg * Math.PI) / 360);
  const heroHeight = coverSize * (centerScale + standbyClamped * 0.06);

  // Hero cover fills ~58% of the stage height in browsing mode, expanding smoothly to ~62% in standby
  const targetHeightFraction = 0.58 + standbyClamped * 0.04;
  const zForHeight = centerZ + heroHeight / (2 * tanHalfFov * targetHeightFraction);

  // On narrow/portrait viewports, keep the centered sleeve within <= 72% of stage width
  const maxWidthFraction = 0.72;
  const zForWidth = centerZ + heroHeight / (2 * tanHalfFov * safeAspect * maxWidthFraction);

  return Math.max(zForHeight, zForWidth);
}

export interface StageCameraYParams {
  cameraZ: number;
  centerZ: number;
  fovDeg: number;
  standbyProgress?: number;
}

/**
 * Offsets the camera Y position downward so the 3D cover row sits optically centered between the
 * fixed top app bar and the floating bottom player/scrubber stack (normal mode), and raised
 * slightly higher in Ambient Standby so the centered standby cartouche breathes cleanly below.
 */
export function computeStageCameraY(params: StageCameraYParams): number {
  const { cameraZ, centerZ, fovDeg, standbyProgress = 0 } = params;
  const standbyClamped = clamp(standbyProgress, 0, 1);
  const tanHalfFov = Math.tan((fovDeg * Math.PI) / 360);
  const frustumHeight = 2 * Math.max(1, cameraZ - centerZ) * tanHalfFov;
  const upwardShiftFraction = 0.055 * (1 - standbyClamped) + 0.072 * standbyClamped;
  return -(frustumHeight * upwardShiftFraction);
}

/**
 * Returns the vertical fraction of the WebGL stage below the bottom edge of the centered
 * hero cover (`0..0.5`), matching `computeResponsiveCameraZ` and `computeStageCameraY`.
 */
export function computeHeroBottomGapFraction(params: ResponsiveCameraZParams): number {
  const { centerZ, centerScale, coverSize, fovDeg, standbyProgress = 0 } = params;
  const standbyClamped = clamp(standbyProgress, 0, 1);
  const cameraZ = computeResponsiveCameraZ(params);
  const cameraY = computeStageCameraY({
    cameraZ,
    centerZ,
    fovDeg,
    standbyProgress: standbyClamped,
  });
  const heroHalfHeight = (coverSize / 2) * (centerScale + standbyClamped * 0.06);
  const halfFrustumHeight = Math.max(0.1, cameraZ - centerZ) * Math.tan((fovDeg * Math.PI) / 360);
  const ndcBottom = (-heroHalfHeight - cameraY) / halfFrustumHeight;
  return clamp((ndcBottom + 1) / 2, 0, 0.5);
}
