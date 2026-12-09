import { describe, expect, it } from "vitest";
import { SortField } from "@/plugins/api/interfaces";
import { DEFAULT_SETTINGS, resetSettings, sanitizeSettings, settings } from "@/plugins/settings";

describe("settings store", () => {
  it("sanitizes out-of-range and invalid setting values safely", () => {
    const sanitized = sanitizeSettings({
      standbyDelaySeconds: 9999,
      coverTiltDeg: 5,
      reflectionIntensity: -20,
      coverDensity: "invalid" as unknown as "balanced",
      language: "de" as unknown as "en",
      defaultSortField: "unknown" as unknown as SortField,
      standbyEnabled: "yes" as unknown as boolean,
    });

    expect(sanitized.standbyDelaySeconds).toBe(180);
    expect(sanitized.coverTiltDeg).toBe(30);
    expect(sanitized.reflectionIntensity).toBe(0);
    expect(sanitized.coverDensity).toBe(DEFAULT_SETTINGS.coverDensity);
    expect(sanitized.language).toBe(DEFAULT_SETTINGS.language);
    expect(sanitized.defaultSortField).toBe(DEFAULT_SETTINGS.defaultSortField);
    expect(sanitized.standbyEnabled).toBe(DEFAULT_SETTINGS.standbyEnabled);
  });

  it("preserves valid custom values and resets cleanly to defaults", () => {
    const custom = sanitizeSettings({
      standbyDelaySeconds: 45,
      coverDensity: "spacious",
      coverTiltDeg: 44,
      language: "fr",
      defaultSortField: SortField.YEAR,
    });

    expect(custom.standbyDelaySeconds).toBe(45);
    expect(custom.coverDensity).toBe("spacious");
    expect(custom.coverTiltDeg).toBe(44);
    expect(custom.language).toBe("fr");
    expect(custom.defaultSortField).toBe(SortField.YEAR);

    settings.coverTiltDeg = 42;
    settings.showScrubber = false;
    settings.showDisc = false;
    resetSettings();
    expect(settings.coverTiltDeg).toBe(DEFAULT_SETTINGS.coverTiltDeg);
    expect(settings.showScrubber).toBe(DEFAULT_SETTINGS.showScrubber);
    expect(settings.showDisc).toBe(true);
    expect(DEFAULT_SETTINGS.discSpinStyle).toBe("realistic");
  });

  it("maps legacy discMode='off' to showDisc=false when showDisc is absent", () => {
    const legacyOff = sanitizeSettings({ discMode: "off" });
    expect(legacyOff.showDisc).toBe(false);
    const explicitOn = sanitizeSettings({ discMode: "off", showDisc: true });
    expect(explicitOn.showDisc).toBe(true);
  });
});
