import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import SettingsView from "@views/SettingsView.vue";
import { i18n } from "@/plugins/i18n";
import { DEFAULT_SETTINGS, resetSettings, settings } from "@/plugins/settings";

describe("SettingsView", () => {
  it("renders settings sections, updates reactive settings, and resets to defaults", async () => {
    resetSettings();
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/flow", name: "coverflow", component: { template: "<div />" } },
        { path: "/settings", name: "settings", component: SettingsView },
      ],
    });
    await router.push("/settings");
    await router.isReady();

    const wrapper = mount(SettingsView, {
      global: {
        plugins: [i18n, router],
      },
    });

    // Toggle first switch (Ambient Standby)
    const switches = wrapper.findAll('[role="switch"]');
    expect(switches.length).toBeGreaterThanOrEqual(6);
    expect(settings.standbyEnabled).toBe(true);
    await switches[0].trigger("click");
    expect(settings.standbyEnabled).toBe(false);

    // Switch cover density to spacious
    const spaciousBtn = wrapper
      .findAll("button")
      .find((btn) => btn.text().trim() === "Spacious" || btn.text().trim() === "Aéré");
    expect(spaciousBtn).toBeDefined();
    await spaciousBtn?.trigger("click");
    expect(settings.coverDensity).toBe("spacious");

    // Click Reset defaults
    const resetBtn = wrapper
      .findAll("button")
      .find((btn) => btn.text().includes("Reset defaults") || btn.text().includes("Réinitialiser"));
    expect(resetBtn).toBeDefined();
    await resetBtn?.trigger("click");

    expect(settings.standbyEnabled).toBe(DEFAULT_SETTINGS.standbyEnabled);
    expect(settings.coverDensity).toBe(DEFAULT_SETTINGS.coverDensity);
  });
});
