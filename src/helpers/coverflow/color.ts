export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export const DEFAULT_AMBIENT_COLOR: RgbColor = { r: 30, g: 58, b: 138 };

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function rgbToHex(color: RgbColor): string {
  const r = clampChannel(color.r).toString(16).padStart(2, "0");
  const g = clampChannel(color.g).toString(16).padStart(2, "0");
  const b = clampChannel(color.b).toString(16).padStart(2, "0");
  return `#${r}${g}${b}`;
}

export function rgbToCss(color: RgbColor, alpha = 1): string {
  return `rgba(${clampChannel(color.r)}, ${clampChannel(color.g)}, ${clampChannel(color.b)}, ${alpha})`;
}

export function lerpRgb(from: RgbColor, to: RgbColor, t: number): RgbColor {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    r: from.r + (to.r - from.r) * clamped,
    g: from.g + (to.g - from.g) * clamped,
    b: from.b + (to.b - from.b) * clamped,
  };
}

/**
 * Calibrates a cover-extracted RGB color for a solid silkscreened CD surface:
 * preserves hue and saturation faithfully while keeping very dark covers legible
 * against the dark stage and preventing near-white covers from clipping specular sheen.
 */
export function deriveDiscSurfaceColor(color: RgbColor): RgbColor {
  const r = clampChannel(color.r);
  const g = clampChannel(color.g);
  const b = clampChannel(color.b);
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  const MIN_LUMA = 0.16;
  const MAX_LUMA = 0.84;

  if (luma < MIN_LUMA) {
    const lift = (MIN_LUMA - luma) * 255;
    return {
      r: clampChannel(r + lift),
      g: clampChannel(g + lift),
      b: clampChannel(b + lift),
    };
  }

  if (luma > MAX_LUMA) {
    const scale = MAX_LUMA / luma;
    return {
      r: clampChannel(r * scale),
      g: clampChannel(g * scale),
      b: clampChannel(b * scale),
    };
  }

  return { r, g, b };
}

/**
 * Computes a tasteful cinema ambient glow color from an RGBA pixel buffer.
 * Favors vibrant mid-tone pixels over pure black/white so dark backdrops stay rich and legible.
 */
export function computeAmbientColorFromPixels(pixels: Uint8ClampedArray): RgbColor {
  let weightedR = 0;
  let weightedG = 0;
  let weightedB = 0;
  let totalWeight = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if (a < 128) continue;

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const luminance = (max + min) / 510;
    const saturation = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));

    // Down-weight near-black and near-white pixels; boost colorful mid-tones
    const lumaWeight = 1 - Math.abs(luminance - 0.5) * 1.75;
    if (lumaWeight <= 0.05) continue;

    const weight = lumaWeight * (0.25 + saturation * 2.2);
    weightedR += r * weight;
    weightedG += g * weight;
    weightedB += b * weight;
    totalWeight += weight;
  }

  if (totalWeight <= 0.001) {
    return DEFAULT_AMBIENT_COLOR;
  }

  return {
    r: clampChannel(weightedR / totalWeight),
    g: clampChannel(weightedG / totalWeight),
    b: clampChannel(weightedB / totalWeight),
  };
}

/**
 * Samples a small offscreen canvas from a loaded image element to extract its ambient color.
 */
export function extractAmbientColorFromImage(image: HTMLImageElement): RgbColor {
  if (typeof document === "undefined") {
    return DEFAULT_AMBIENT_COLOR;
  }

  const sampleSize = 24;
  const canvas = document.createElement("canvas");
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return DEFAULT_AMBIENT_COLOR;
  }

  try {
    ctx.drawImage(image, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
    return computeAmbientColorFromPixels(data);
  } catch {
    // Tainted canvas (missing CORS header on remote image) falls back cleanly
    return DEFAULT_AMBIENT_COLOR;
  }
}
