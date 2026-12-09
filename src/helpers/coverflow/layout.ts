export interface CoverTransform {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale: number;
  opacity: number;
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
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Pure 3D spatial calculation for a cover at signed offset `delta = index - scrollPos`.
 * `inspectProgress` (0..1) gently recedes neighboring covers while keeping the active cover prominent.
 */
export function computeCoverTransform(
  delta: number,
  inspectProgress = 0,
  config: CoverFlowLayoutConfig = DEFAULT_LAYOUT_CONFIG,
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
      opacity: 0,
      reflectionOpacity: 0,
      visible: false,
    };
  }

  // Smooth blend between center showcase (|delta| = 0) and side stack (|delta| >= 1)
  const sideFactor = smoothstep(0, 1, absDelta);
  const extraSteps = Math.max(0, absDelta - 1);

  const inspectClamped = clamp(inspectProgress, 0, 1);
  const inspectSpreadBoost = inspectClamped * sideFactor * 0.45;
  const inspectDepthPush = inspectClamped * sideFactor * -0.9;

  const x =
    sign *
    (sideFactor * config.centerOffset + extraSteps * config.sideSpacing + inspectSpreadBoost);
  const z =
    config.centerZ * (1 - sideFactor) +
    config.sideDepth * sideFactor -
    extraSteps * 0.08 +
    inspectDepthPush;
  const rotationY = -sign * config.sideAngleRad * sideFactor;
  const scale = config.centerScale * (1 - sideFactor) + config.sideScale * sideFactor;

  const edgeFade = 1 - smoothstep(config.visibleRadius - 1.5, maxVisible, absDelta);
  const inspectDim = 1 - inspectClamped * sideFactor * 0.58;
  const opacity = clamp(edgeFade * inspectDim, 0, 1);
  const reflectionOpacity = clamp(opacity * (0.48 - sideFactor * 0.14), 0, 1);

  return {
    x,
    y: 0,
    z,
    rotationY,
    scale,
    opacity,
    reflectionOpacity,
    visible: opacity > 0.01,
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
