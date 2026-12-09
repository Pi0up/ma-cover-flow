import { computed, ref, type Ref } from "vue";
import {
  DEFAULT_AMBIENT_COLOR,
  rgbToCss,
  type RgbColor,
} from "@/helpers/coverflow/color";
import type { Album } from "@/plugins/api/interfaces";

export function useCoverFlowAmbient(activeAlbum: Ref<Album | undefined>) {
  const paletteCache = ref<Record<string, RgbColor>>({});

  function registerAlbumColor(albumUri: string, color: RgbColor): void {
    if (paletteCache.value[albumUri]) return;
    paletteCache.value = {
      ...paletteCache.value,
      [albumUri]: color,
    };
  }

  const activeColor = computed<RgbColor>(() => {
    const uri = activeAlbum.value?.uri;
    if (!uri) return DEFAULT_AMBIENT_COLOR;
    return paletteCache.value[uri] ?? DEFAULT_AMBIENT_COLOR;
  });

  const ambientBackdropStyle = computed<Record<string, string>>(() => {
    const color = activeColor.value;
    return {
      backgroundImage: [
        `radial-gradient(ellipse 68% 58% at 50% 42%, ${rgbToCss(color, 0.34)} 0%, ${rgbToCss(color, 0.12)} 45%, rgba(5, 6, 8, 0) 78%)`,
        `radial-gradient(ellipse 50% 40% at 50% 88%, ${rgbToCss(color, 0.16)} 0%, rgba(5, 6, 8, 0) 70%)`,
      ].join(", "),
    };
  });

  return {
    activeColor,
    ambientBackdropStyle,
    registerAlbumColor,
  };
}
