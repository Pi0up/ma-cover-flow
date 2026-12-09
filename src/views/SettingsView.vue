<template>
  <div class="flex h-full w-full flex-col overflow-hidden bg-[#06070a] text-zinc-100">
    <!-- Sticky Top Header -->
    <header
      class="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-zinc-950/85 px-4 py-4 backdrop-blur-xl sm:px-8"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="inline-flex h-10 items-center gap-2 rounded-full border border-white/14 bg-white/6 px-4 text-xs font-medium text-zinc-100 transition hover:bg-white/14"
          :aria-label="t('settings.back_to_flow')"
          @click="goBackToFlow"
        >
          <ArrowLeft class="h-4 w-4" />
          <span class="hidden sm:inline">{{ t("settings.back_to_flow") }}</span>
        </button>

        <div>
          <h1 class="text-lg font-semibold tracking-tight text-white sm:text-xl">
            {{ t("settings.title") }}
          </h1>
          <p class="text-xs text-zinc-400">{{ t("settings.subtitle") }}</p>
        </div>
      </div>

      <button
        type="button"
        class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/14 bg-white/6 px-3.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/14 hover:text-white"
        @click="handleReset"
      >
        <RotateCcw class="h-3.5 w-3.5" />
        <span>{{ t("settings.reset_defaults") }}</span>
      </button>
    </header>

    <!-- Scrollable Settings Content -->
    <div class="coverflow-scrollbar flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
      <div class="mx-auto max-w-3xl space-y-6 pb-12">
        <!-- Section 1: Ambient Standby Mode -->
        <section class="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          <div class="mb-3 flex items-center gap-2.5">
            <div
              class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-sky-400"
            >
              <Moon class="h-4 w-4" />
            </div>
            <div>
              <h2 class="text-base font-semibold text-white">
                {{ t("settings.sections.standby.title") }}
              </h2>
              <p class="text-xs text-zinc-400">
                {{ t("settings.sections.standby.subtitle") }}
              </p>
            </div>
          </div>

          <div class="divide-y divide-white/8">
            <SettingsSwitchRow
              v-model="settings.standbyEnabled"
              :label="t('settings.standby.enabled')"
              :description="t('settings.standby.enabled_desc')"
            />

            <SettingsSliderRow
              v-model="settings.standbyDelaySeconds"
              :label="t('settings.standby.delay')"
              :description="t('settings.standby.delay_desc')"
              :min="5"
              :max="120"
              :step="5"
              unit="s"
              :disabled="!settings.standbyEnabled"
            />

            <SettingsSwitchRow
              v-model="settings.followPlayback"
              :label="t('settings.standby.follow_playback')"
              :description="t('settings.standby.follow_playback_desc')"
            />

            <SettingsSwitchRow
              v-model="settings.standbyShowPlayingTrack"
              :label="t('settings.standby.show_track')"
              :description="t('settings.standby.show_track_desc')"
              :disabled="!settings.standbyEnabled"
            />

            <SettingsSliderRow
              v-model="settings.standbyRecessionStrength"
              :label="t('settings.standby.recession')"
              :description="t('settings.standby.recession_desc')"
              :min="0"
              :max="100"
              :step="5"
              unit="%"
              :disabled="!settings.standbyEnabled"
            />

            <SettingsSliderRow
              v-model="settings.standbyAmbientOpacity"
              :label="t('settings.standby.ambient_level')"
              :description="t('settings.standby.ambient_level_desc')"
              :min="0"
              :max="100"
              :step="5"
              unit="%"
              :disabled="!settings.standbyEnabled || !settings.ambientGlowEnabled"
            />
          </div>
        </section>

        <!-- Section 2: 3D Stage & Visuals -->
        <section class="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          <div class="mb-3 flex items-center gap-2.5">
            <div
              class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-sky-400"
            >
              <Sparkles class="h-4 w-4" />
            </div>
            <div>
              <h2 class="text-base font-semibold text-white">
                {{ t("settings.sections.visuals.title") }}
              </h2>
              <p class="text-xs text-zinc-400">
                {{ t("settings.sections.visuals.subtitle") }}
              </p>
            </div>
          </div>

          <div class="divide-y divide-white/8">
            <SettingsSwitchRow
              v-model="discEnabled"
              :label="t('settings.visuals.show_disc')"
              :description="t('settings.visuals.show_disc_desc')"
            />

            <!-- Disc Format (Auto / Vinyl / CD) -->
            <div
              :class="
                cn(
                  'flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between',
                  !discEnabled && 'pointer-events-none opacity-45',
                )
              "
            >
              <div>
                <p class="text-sm font-medium text-zinc-100">
                  {{ t("settings.visuals.disc_mode") }}
                </p>
                <p class="mt-0.5 text-xs text-zinc-400">
                  {{ t("settings.visuals.disc_mode_desc") }}
                </p>
              </div>
              <div class="inline-flex rounded-full border border-white/12 bg-zinc-950/80 p-1">
                <button
                  v-for="option in discModeOptions"
                  :key="option.value"
                  type="button"
                  :disabled="!discEnabled"
                  :class="
                    cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-medium transition',
                      settings.discMode === option.value
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-300 hover:text-white',
                    )
                  "
                  @click="settings.discMode = option.value"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>

            <!-- Disc Rotation Style (Calm / Realistic) -->
            <div
              :class="
                cn(
                  'flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between',
                  !discEnabled && 'pointer-events-none opacity-45',
                )
              "
            >
              <div>
                <p class="text-sm font-medium text-zinc-100">
                  {{ t("settings.visuals.disc_spin_style") }}
                </p>
                <p class="mt-0.5 text-xs text-zinc-400">
                  {{ t("settings.visuals.disc_spin_style_desc") }}
                </p>
              </div>
              <div class="inline-flex rounded-full border border-white/12 bg-zinc-950/80 p-1">
                <button
                  v-for="option in discSpinStyleOptions"
                  :key="option.value"
                  type="button"
                  :disabled="!discEnabled"
                  :class="
                    cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-medium transition',
                      settings.discSpinStyle === option.value
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-300 hover:text-white',
                    )
                  "
                  @click="settings.discSpinStyle = option.value"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>

            <SettingsSwitchRow
              v-model="settings.useDiscArt"
              :label="t('settings.visuals.use_discart')"
              :description="t('settings.visuals.use_discart_desc')"
              :disabled="!discEnabled"
            />

            <!-- Cover Spacing Density Segmented Control -->
            <div class="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p class="text-sm font-medium text-zinc-100">
                  {{ t("settings.visuals.density") }}
                </p>
                <p class="mt-0.5 text-xs text-zinc-400">
                  {{ t("settings.visuals.density_desc") }}
                </p>
              </div>
              <div class="inline-flex rounded-full border border-white/12 bg-zinc-950/80 p-1">
                <button
                  v-for="option in densityOptions"
                  :key="option.value"
                  type="button"
                  :class="
                    cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-medium transition',
                      settings.coverDensity === option.value
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-300 hover:text-white',
                    )
                  "
                  @click="settings.coverDensity = option.value"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>

            <SettingsSliderRow
              v-model="settings.coverTiltDeg"
              :label="t('settings.visuals.tilt')"
              :description="t('settings.visuals.tilt_desc')"
              :min="30"
              :max="70"
              :step="2"
              unit="°"
            />

            <SettingsSliderRow
              v-model="settings.reflectionIntensity"
              :label="t('settings.visuals.reflection')"
              :description="t('settings.visuals.reflection_desc')"
              :min="0"
              :max="100"
              :step="4"
              unit="%"
            />

            <SettingsSwitchRow
              v-model="settings.ambientGlowEnabled"
              :label="t('settings.visuals.ambient_glow')"
              :description="t('settings.visuals.ambient_glow_desc')"
            />

            <SettingsSliderRow
              v-model="settings.ambientGlowIntensity"
              :label="t('settings.visuals.ambient_intensity')"
              :description="t('settings.visuals.ambient_intensity_desc')"
              :min="0"
              :max="100"
              :step="5"
              unit="%"
              :disabled="!settings.ambientGlowEnabled"
            />

            <SettingsSliderRow
              v-model="settings.sideBlurStrength"
              :label="t('settings.visuals.side_blur')"
              :description="t('settings.visuals.side_blur_desc')"
              :min="0"
              :max="100"
              :step="5"
              unit="%"
            />

            <SettingsSliderRow
              v-model="settings.sideDimStrength"
              :label="t('settings.visuals.side_dim')"
              :description="t('settings.visuals.side_dim_desc')"
              :min="0"
              :max="100"
              :step="5"
              unit="%"
            />
          </div>
        </section>

        <!-- Section 3: Interface & Controls -->
        <section class="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          <div class="mb-3 flex items-center gap-2.5">
            <div
              class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-sky-400"
            >
              <SlidersHorizontal class="h-4 w-4" />
            </div>
            <div>
              <h2 class="text-base font-semibold text-white">
                {{ t("settings.sections.interface.title") }}
              </h2>
              <p class="text-xs text-zinc-400">
                {{ t("settings.sections.interface.subtitle") }}
              </p>
            </div>
          </div>

          <div class="divide-y divide-white/8">
            <SettingsSwitchRow
              v-model="settings.autoDimHud"
              :label="t('settings.interface.auto_dim_hud')"
              :description="t('settings.interface.auto_dim_hud_desc')"
            />

            <SettingsSwitchRow
              v-model="settings.showScrubber"
              :label="t('settings.interface.show_scrubber')"
              :description="t('settings.interface.show_scrubber_desc')"
            />

            <SettingsSwitchRow
              v-model="settings.showNowPlayingPill"
              :label="t('settings.interface.show_now_playing')"
              :description="t('settings.interface.show_now_playing_desc')"
            />

            <!-- Default Sort Order -->
            <div class="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p class="text-sm font-medium text-zinc-100">
                  {{ t("settings.interface.default_sort") }}
                </p>
                <p class="mt-0.5 text-xs text-zinc-400">
                  {{ t("settings.interface.default_sort_desc") }}
                </p>
              </div>
              <div class="relative inline-flex items-center">
                <select
                  v-model="settings.defaultSortField"
                  :aria-label="t('settings.interface.default_sort')"
                  class="h-10 appearance-none rounded-full border border-white/15 bg-zinc-950/90 py-0 pr-9 pl-4 text-xs font-medium leading-10 text-zinc-100 outline-none transition hover:border-white/25 focus:border-sky-400"
                >
                  <option v-for="option in sortOptions" :key="option.field" :value="option.field">
                    {{ option.label }}
                  </option>
                </select>
                <ChevronDown
                  class="pointer-events-none absolute right-3 h-3.5 w-3.5 text-zinc-400"
                />
              </div>
            </div>

            <!-- Language selector -->
            <div class="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p class="text-sm font-medium text-zinc-100">
                  {{ t("settings.interface.language") }}
                </p>
                <p class="mt-0.5 text-xs text-zinc-400">
                  {{ t("settings.interface.language_desc") }}
                </p>
              </div>
              <div class="inline-flex rounded-full border border-white/12 bg-zinc-950/80 p-1">
                <button
                  v-for="lang in languageOptions"
                  :key="lang.value"
                  type="button"
                  :class="
                    cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-medium transition',
                      settings.language === lang.value
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-300 hover:text-white',
                    )
                  "
                  @click="settings.language = lang.value"
                >
                  {{ lang.label }}
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- Section 4: Music Assistant Server -->
        <SettingsConnectionCard />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { ArrowLeft, ChevronDown, Moon, RotateCcw, SlidersHorizontal, Sparkles } from "@lucide/vue";
import SettingsConnectionCard from "@components/settings/SettingsConnectionCard.vue";
import SettingsSliderRow from "@components/settings/SettingsSliderRow.vue";
import SettingsSwitchRow from "@components/settings/SettingsSwitchRow.vue";
import { cn } from "@/lib/utils";
import { SortField } from "@/plugins/api/interfaces";
import {
  resetSettings,
  settings,
  type CoverDensity,
  type DiscMode,
  type DiscSpinStyle,
  type LanguagePreference,
} from "@/plugins/settings";

const router = useRouter();
const { t } = useI18n();

const discEnabled = computed<boolean>({
  get: () => settings.showDisc && settings.discMode !== "off",
  set: (enabled) => {
    settings.showDisc = enabled;
    if (enabled && settings.discMode === "off") {
      settings.discMode = "auto";
    }
  },
});

const discModeOptions = computed<Array<{ value: DiscMode; label: string }>>(() => [
  { value: "auto", label: t("settings.visuals.disc_mode_auto") },
  { value: "vinyl", label: t("settings.visuals.disc_mode_vinyl") },
  { value: "cd", label: t("settings.visuals.disc_mode_cd") },
]);

const discSpinStyleOptions = computed<Array<{ value: DiscSpinStyle; label: string }>>(() => [
  { value: "calm", label: t("settings.visuals.disc_spin_calm") },
  { value: "realistic", label: t("settings.visuals.disc_spin_realistic") },
]);

const densityOptions = computed<Array<{ value: CoverDensity; label: string }>>(() => [
  { value: "compact", label: t("settings.visuals.density_compact") },
  { value: "balanced", label: t("settings.visuals.density_balanced") },
  { value: "spacious", label: t("settings.visuals.density_spacious") },
]);

const sortOptions = computed(() => [
  { field: SortField.ARTIST_NAME, label: t("coverflow.sort.artist_name") },
  { field: SortField.SORT_NAME, label: t("coverflow.sort.sort_name") },
  { field: SortField.YEAR, label: t("coverflow.sort.year") },
  { field: SortField.TIMESTAMP_ADDED, label: t("coverflow.sort.timestamp_added") },
  { field: SortField.RANDOM, label: t("coverflow.sort.random") },
]);

const languageOptions = computed<Array<{ value: LanguagePreference; label: string }>>(() => [
  { value: "auto", label: t("settings.interface.language_auto") },
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
]);

function goBackToFlow(): void {
  void router.push({ name: "coverflow" });
}

async function handleReset(): Promise<void> {
  resetSettings();
  await nextTick();
  toast.success(t("settings.toasts.reset_done"));
}
</script>
