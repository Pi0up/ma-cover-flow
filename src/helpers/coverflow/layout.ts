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
  centerOffset: 1.55,
  sideSpacing: 0.62,
  sideDepth: -1.15,
  centerZ: 0.55,
  sideAngleRad: (58 * Math.PI) / 180,
  centerScale: 1.08,
  sideScale: 0.9,
  reflectionStrength: 0.48,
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

  // Smooth blend between center showcase (|delta| = 0) and side stack (|delta| >= 1)
  const sideFactor = smoothstep(0, 1, absDelta);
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

  const x =
    sign * (sideFactor * config.centerOffset + extraSteps * config.sideSpacing + spreadBoost);
  const z =
    config.centerZ * (1 - sideFactor) +
    config.sideDepth * sideFactor -
    extraSteps * 0.08 +
    depthPush;
  const rotationY = -sign * config.sideAngleRad * sideFactor;
  const standbyHeroLift = (1 - sideFactor) * standbyClamped * 0.06;
  const scale =
    config.centerScale * (1 - sideFactor) + config.sideScale * sideFactor + standbyHeroLift;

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
