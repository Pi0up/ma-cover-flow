import { computed, getCurrentInstance, onBeforeUnmount, ref, watch, type Ref } from "vue";
import { DEFAULT_AMBIENT_COLOR, lerpRgb, rgbToCss, type RgbColor } from "@/helpers/coverflow/color";
import type { Album } from "@/plugins/api/interfaces";

/** Exponential damping rate (s^-1) for silky cinema ambient color crossfades (~1.6s settle). */
const AMBIENT_COLOR_BLEND_SPEED = 1.8;
const COLOR_SETTLE_EPSILON = 0.45;
const MAX_FRAME_DT_SECONDS = 0.05;
const MAX_PALETTE_CACHE = 256;

function colorDistanceMax(a: RgbColor, b: RgbColor): number {
  return Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
}

export function useCoverFlowAmbient(
  activeAlbum: Ref<Album | undefined>,
  reducedMotion?: Ref<boolean>,
) {
  const paletteCache = new Map<string, RgbColor>();
  const targetColor = ref<RgbColor>({ ...DEFAULT_AMBIENT_COLOR });
  const displayColor = ref<RgbColor>({ ...DEFAULT_AMBIENT_COLOR });

  let rafId: number | null = null;
  let lastFrameTime = 0;

  function stopAnimation(): void {
    if (rafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameTime = 0;
  }

  function stepAnimation(now: number): void {
    const dtSeconds = lastFrameTime
      ? Math.min(Math.max((now - lastFrameTime) / 1000, 0), MAX_FRAME_DT_SECONDS)
      : 1 / 60;
    lastFrameTime = now;

    const target = targetColor.value;
    if (reducedMotion?.value) {
      displayColor.value = { ...target };
      stopAnimation();
      return;
    }

    const blend = 1 - Math.exp(-AMBIENT_COLOR_BLEND_SPEED * dtSeconds);
    const next = lerpRgb(displayColor.value, target, blend);

    if (colorDistanceMax(next, target) <= COLOR_SETTLE_EPSILON) {
      displayColor.value = { ...target };
      stopAnimation();
      return;
    }

    displayColor.value = next;
    rafId = requestAnimationFrame(stepAnimation);
  }

  function ensureAnimating(): void {
    if (reducedMotion?.value || typeof requestAnimationFrame === "undefined") {
      displayColor.value = { ...targetColor.value };
      stopAnimation();
      return;
    }
    if (colorDistanceMax(displayColor.value, targetColor.value) <= COLOR_SETTLE_EPSILON) {
      displayColor.value = { ...targetColor.value };
      return;
    }
    if (rafId === null) {
      lastFrameTime = 0;
      rafId = requestAnimationFrame(stepAnimation);
    }
  }

  function syncTargetFromActiveAlbum(): void {
    const uri = activeAlbum.value?.uri;
    if (!uri) {
      targetColor.value = { ...DEFAULT_AMBIENT_COLOR };
      ensureAnimating();
      return;
    }
    // Hold the current ambient tone while a newly focused cover finishes loading
    // so the backdrop glides directly from album A to album B without flashing default blue.
    const cached = paletteCache.get(uri);
    if (cached) {
      targetColor.value = { ...cached };
      ensureAnimating();
    }
  }

  function registerAlbumColor(albumUri: string, color: RgbColor): void {
    if (paletteCache.has(albumUri)) return;
    if (paletteCache.size >= MAX_PALETTE_CACHE) {
      const oldestKey = paletteCache.keys().next().value;
      if (oldestKey !== undefined) {
        paletteCache.delete(oldestKey);
      }
    }
    paletteCache.set(albumUri, color);
    if (activeAlbum.value?.uri === albumUri) {
      targetColor.value = { ...color };
      ensureAnimating();
    }
  }

  watch(activeAlbum, () => syncTargetFromActiveAlbum(), { immediate: true });

  if (reducedMotion) {
    watch(reducedMotion, (reduced) => {
      if (reduced) {
        displayColor.value = { ...targetColor.value };
        stopAnimation();
      }
    });
  }

  if (getCurrentInstance()) {
    onBeforeUnmount(() => stopAnimation());
  }

  const activeColor = computed<RgbColor>(() => targetColor.value);

  const ambientBackdropStyle = computed<Record<string, string>>(() => {
    const color = displayColor.value;
    return {
      backgroundImage: [
        `radial-gradient(ellipse 68% 58% at 50% 42%, ${rgbToCss(color, 0.34)} 0%, ${rgbToCss(color, 0.12)} 45%, rgba(5, 6, 8, 0) 78%)`,
        `radial-gradient(ellipse 50% 40% at 50% 88%, ${rgbToCss(color, 0.16)} 0%, rgba(5, 6, 8, 0) 70%)`,
      ].join(", "),
    };
  });

  return {
    activeColor,
    displayColor,
    ambientBackdropStyle,
    registerAlbumColor,
    dispose: stopAnimation,
  };
}
