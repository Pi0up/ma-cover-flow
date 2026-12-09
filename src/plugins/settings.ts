import { reactive, watch } from "vue";
import { SortField } from "@/plugins/api/interfaces";

export type CoverDensity = "compact" | "balanced" | "spacious";
export type LanguagePreference = "auto" | "en" | "fr";
export type DiscMode = "auto" | "vinyl" | "cd" | "off";
export type DiscSpinStyle = "calm" | "realistic";

export interface CoverFlowSettings {
  // Standby Mode
  standbyEnabled: boolean;
  standbyDelaySeconds: number;
  followPlayback: boolean;
  standbyShowPlayingTrack: boolean;
  standbyRecessionStrength: number; // 0..100
  standbyAmbientOpacity: number; // 0..100

  // 3D Stage & Visuals
  showDisc: boolean;
  discMode: DiscMode;
  discSpinStyle: DiscSpinStyle;
  useDiscArt: boolean;
  reflectionIntensity: number; // 0..100
  ambientGlowEnabled: boolean;
  ambientGlowIntensity: number; // 0..100
  sideBlurStrength: number; // 0..100
  sideDimStrength: number; // 0..100
  coverDensity: CoverDensity;
  coverTiltDeg: number; // 30..70

  // Interface & Controls
  autoDimHud: boolean;
  showScrubber: boolean;
  showNowPlayingPill: boolean;
  defaultSortField: SortField;
  language: LanguagePreference;
}

export const SETTINGS_STORAGE_KEY = "ma_coverflow_settings_v1";

export const DEFAULT_SETTINGS: CoverFlowSettings = {
  standbyEnabled: true,
  standbyDelaySeconds: 15,
  followPlayback: true,
  standbyShowPlayingTrack: true,
  standbyRecessionStrength: 100,
  standbyAmbientOpacity: 40,

  showDisc: true,
  discMode: "auto",
  discSpinStyle: "realistic",
  useDiscArt: true,
  reflectionIntensity: 20,
  ambientGlowEnabled: true,
  ambientGlowIntensity: 100,
  sideBlurStrength: 100,
  sideDimStrength: 100,
  coverDensity: "balanced",
  coverTiltDeg: 60,

  autoDimHud: true,
  showScrubber: true,
  showNowPlayingPill: true,
  defaultSortField: SortField.ARTIST_NAME,
  language: "auto",
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function isCoverDensity(value: unknown): value is CoverDensity {
  return value === "compact" || value === "balanced" || value === "spacious";
}

function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === "auto" || value === "en" || value === "fr";
}

function isDiscMode(value: unknown): value is DiscMode {
  return value === "auto" || value === "vinyl" || value === "cd" || value === "off";
}

function isDiscSpinStyle(value: unknown): value is DiscSpinStyle {
  return value === "calm" || value === "realistic";
}

function isSortField(value: unknown): value is SortField {
  return (
    value === SortField.ARTIST_NAME ||
    value === SortField.SORT_NAME ||
    value === SortField.YEAR ||
    value === SortField.TIMESTAMP_ADDED ||
    value === SortField.RANDOM
  );
}

/**
 * Pure sanitization helper ensuring persisted or imported settings are always within safe bounds.
 */
export function sanitizeSettings(
  raw: Partial<Record<keyof CoverFlowSettings, unknown>>,
): CoverFlowSettings {
  const num = (
    key: keyof CoverFlowSettings,
    min: number,
    max: number,
    fallback: number,
  ): number => {
    const val = raw[key];
    return typeof val === "number" && Number.isFinite(val) ? clamp(val, min, max) : fallback;
  };
  const bool = (key: keyof CoverFlowSettings, fallback: boolean): boolean => {
    const val = raw[key];
    return typeof val === "boolean" ? val : fallback;
  };

  const legacyDiscOff = raw.showDisc === undefined && raw.discMode === "off";

  return {
    standbyEnabled: bool("standbyEnabled", DEFAULT_SETTINGS.standbyEnabled),
    standbyDelaySeconds: num("standbyDelaySeconds", 5, 180, DEFAULT_SETTINGS.standbyDelaySeconds),
    followPlayback: bool("followPlayback", DEFAULT_SETTINGS.followPlayback),
    standbyShowPlayingTrack: bool(
      "standbyShowPlayingTrack",
      DEFAULT_SETTINGS.standbyShowPlayingTrack,
    ),
    standbyRecessionStrength: num(
      "standbyRecessionStrength",
      0,
      100,
      DEFAULT_SETTINGS.standbyRecessionStrength,
    ),
    standbyAmbientOpacity: num(
      "standbyAmbientOpacity",
      0,
      100,
      DEFAULT_SETTINGS.standbyAmbientOpacity,
    ),

    showDisc: legacyDiscOff ? false : bool("showDisc", DEFAULT_SETTINGS.showDisc),
    discMode: isDiscMode(raw.discMode) ? raw.discMode : DEFAULT_SETTINGS.discMode,
    discSpinStyle: isDiscSpinStyle(raw.discSpinStyle)
      ? raw.discSpinStyle
      : DEFAULT_SETTINGS.discSpinStyle,
    useDiscArt: bool("useDiscArt", DEFAULT_SETTINGS.useDiscArt),
    reflectionIntensity: num("reflectionIntensity", 0, 100, DEFAULT_SETTINGS.reflectionIntensity),
    ambientGlowEnabled: bool("ambientGlowEnabled", DEFAULT_SETTINGS.ambientGlowEnabled),
    ambientGlowIntensity: num(
      "ambientGlowIntensity",
      0,
      100,
      DEFAULT_SETTINGS.ambientGlowIntensity,
    ),
    sideBlurStrength: num("sideBlurStrength", 0, 100, DEFAULT_SETTINGS.sideBlurStrength),
    sideDimStrength: num("sideDimStrength", 0, 100, DEFAULT_SETTINGS.sideDimStrength),
    coverDensity: isCoverDensity(raw.coverDensity)
      ? raw.coverDensity
      : DEFAULT_SETTINGS.coverDensity,
    coverTiltDeg: num("coverTiltDeg", 30, 70, DEFAULT_SETTINGS.coverTiltDeg),

    autoDimHud: bool("autoDimHud", DEFAULT_SETTINGS.autoDimHud),
    showScrubber: bool("showScrubber", DEFAULT_SETTINGS.showScrubber),
    showNowPlayingPill: bool("showNowPlayingPill", DEFAULT_SETTINGS.showNowPlayingPill),
    defaultSortField: isSortField(raw.defaultSortField)
      ? raw.defaultSortField
      : DEFAULT_SETTINGS.defaultSortField,
    language: isLanguagePreference(raw.language) ? raw.language : DEFAULT_SETTINGS.language,
  };
}

function loadInitialSettings(): CoverFlowSettings {
  if (typeof localStorage === "undefined") {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!stored) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(stored) as Partial<Record<keyof CoverFlowSettings, unknown>>;
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export const settings = reactive<CoverFlowSettings>(loadInitialSettings());

watch(
  settings,
  (next) => {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / private browsing errors
    }
  },
  { deep: true },
);

export function resetSettings(): void {
  Object.assign(settings, DEFAULT_SETTINGS);
}
