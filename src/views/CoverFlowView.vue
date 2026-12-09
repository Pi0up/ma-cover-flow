<template>
  <main
    ref="rootRef"
    :class="
      cn(
        'relative flex h-full w-full flex-col overflow-hidden bg-[#050608] text-zinc-100 select-none',
        standby.isStandby.value && 'cursor-none',
      )
    "
    @pointermove="onPointerMove"
    @pointerdown="onUserInteraction"
  >
    <!-- Dynamic cinema ambient glow extracted from active album cover (respects settings + standby dim) -->
    <div
      class="pointer-events-none absolute inset-0 transition-opacity duration-1000 ease-out"
      :style="effectiveAmbientStyle"
    />

    <!-- Subtle floor horizon vignette -->
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#050608] via-[#050608]/75 to-transparent"
    />

    <!-- Fixed Top Minimal App Bar (navigation/tools fade in idle/standby while active album metadata remains legible) -->
    <CoverFlowHudTop
      ref="hudTopRef"
      :total-count="library.totalCount.value"
      :mode="store.mode"
      :sort-field="library.sortField.value"
      :sort-direction="library.sortDirection.value"
      :favorites-only="library.favoritesOnly.value"
      :search-query="library.searchQuery.value"
      :follow-playback="follow.enabled.value"
      :is-fullscreen="isFullscreen"
      :fullscreen-supported="isFullscreenSupported"
      :dimmed="settings.autoDimHud && hudDimmed && !isInspecting"
      :standby="standby.isStandby.value"
      :album="activeAlbum"
      :caption-hidden="isInspecting || !scene.webglAvailable.value"
      @back="navigateBack"
      @open-settings="navigateSettings"
      @select-sort="onSelectSort"
      @toggle-favorites="onToggleFavorites"
      @toggle-follow-playback="onToggleFollowPlayback"
      @toggle-fullscreen="onToggleFullscreen"
      @play-album="(album) => library.playAlbum(album)"
      @inspect-album="openInspect"
      @update:search-query="(val) => (library.searchQuery.value = val)"
      @update:interaction-open="(open) => (hudInteractionOpen = open)"
    />

    <!-- WebGL Cover Flow Stage (fills available height between top app bar and bottom of page) -->
    <div ref="stageRef" class="relative min-h-0 flex-1">
      <CoverFlowCanvas
        :webgl-available="scene.webglAvailable.value"
        :context-lost="scene.contextLost.value"
        :is-inspecting="isInspecting"
        :mount-scene="scene.mount"
        :unmount-scene="scene.unmount"
        :pick-cover-index="scene.pickCoverIndex"
        @start-drag="onStartDrag"
        @update-drag="(dx, dt) => physics.updateDrag(dx, dt)"
        @end-drag="physics.endDrag"
        @wheel="onWheel"
        @cover-clicked="onCoverClicked"
        @background-clicked="onBackgroundClicked"
        @return-to-albums="navigateBack"
      />

      <!-- Idle Standby Album Cartouche (centered halfway between hero cover bottom and screen bottom) -->
      <div
        v-if="activeAlbum"
        :style="{ bottom: `max(38px, ${standbyCaptionBottomPct.toFixed(2)}%)` }"
        :class="
          cn(
            'pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center px-6 text-center transition-all ease-out',
            standby.isStandby.value && !isInspecting && scene.webglAvailable.value
              ? 'translate-y-1/2 opacity-100 duration-1000'
              : 'translate-y-[calc(50%+10px)] opacity-0 duration-500',
          )
        "
      >
        <div
          v-if="settings.standbyShowPlayingTrack && activePlayer?.current_media?.title"
          class="mb-1 flex max-w-xl items-center justify-center gap-1.5"
        >
          <Music2
            :class="
              cn(
                'h-3.5 w-3.5 shrink-0 text-sky-400',
                activePlayer?.playback_state === PlaybackState.PLAYING && 'animate-pulse',
              )
            "
          />
          <p class="truncate text-xs font-medium tracking-wide text-zinc-200 sm:text-sm">
            {{ activePlayer.current_media.title }}
          </p>
        </div>
        <h1 class="max-w-xl truncate text-base font-semibold tracking-tight text-white sm:text-lg">
          {{ activeAlbum.name }}
        </h1>
        <p class="mt-0.5 max-w-lg truncate text-xs text-zinc-400 sm:text-sm">
          <span>{{ formatArtists(activeAlbum) }}</span>
          <span v-if="activeAlbum.year" class="text-zinc-500"> · {{ activeAlbum.year }}</span>
        </p>
      </div>

      <!-- Empty Filter State -->
      <div
        v-if="!library.isLoading.value && library.albums.value.length === 0"
        class="pointer-events-auto absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <p class="text-sm text-zinc-400">{{ t("coverflow.empty.no_results") }}</p>
        <button
          type="button"
          class="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium text-white transition hover:bg-white/20"
          @click="library.resetFilters"
        >
          {{ t("coverflow.empty.reset_filters") }}
        </button>
      </div>
    </div>

    <!-- Glassmorphism Tracklist Side Panel / Mobile Bottom Sheet -->
    <CoverFlowTrackPanel
      :open="isInspecting"
      :album="activeAlbum"
      :tracks="activeAlbumTracks"
      :loading="isActiveAlbumTracksLoading"
      :current-track-uri="activePlayer?.current_media?.uri ?? null"
      @close="closeInspect"
      @play-album="(album, opt) => library.playAlbum(album, opt)"
      @shuffle-album="(album) => library.shuffleAlbum(album)"
      @play-track="(album, track) => library.playTrack(album, track)"
    />

    <!-- Bottom Stack: Scrubber + Floating Now Playing Pill (both fade smoothly in standby) -->
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 pb-4 sm:pb-5"
    >
      <CoverFlowScrubber
        v-if="settings.showScrubber"
        :scroll-position="physics.scrollPosition.value"
        :active-index="physics.activeIndex.value"
        :total="library.albums.value.length"
        :marker="scrubberMarker"
        :hidden="isInspecting || standby.isStandby.value || !scene.webglAvailable.value"
        @scrub="onScrub"
        @scrub-end="physics.snapToNearest"
      />

      <CoverFlowNowPlayingPill
        v-if="settings.showNowPlayingPill"
        :hidden="standby.isStandby.value"
        @update:menu-open="(open) => (playerMenuOpen = open)"
      />
    </div>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useElementSize, useFullscreen, usePreferredReducedMotion } from "@vueuse/core";
import { Music2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import CoverFlowCanvas from "@components/coverflow/CoverFlowCanvas.vue";
import CoverFlowHudTop from "@components/coverflow/CoverFlowHudTop.vue";
import CoverFlowNowPlayingPill from "@components/coverflow/CoverFlowNowPlayingPill.vue";
import CoverFlowScrubber from "@components/coverflow/CoverFlowScrubber.vue";
import CoverFlowTrackPanel from "@components/coverflow/CoverFlowTrackPanel.vue";
import { useCoverFlowAmbient } from "@/composables/coverflow/useCoverFlowAmbient";
import { useCoverFlowLibrary } from "@/composables/coverflow/useCoverFlowLibrary";
import { useCoverFlowPhysics } from "@/composables/coverflow/useCoverFlowPhysics";
import { useCoverFlowScene } from "@/composables/coverflow/useCoverFlowScene";
import { useFollowPlayback } from "@/composables/coverflow/useFollowPlayback";
import { useIdleStandby } from "@/composables/coverflow/useIdleStandby";
import {
  buildLayoutConfigFromSettings,
  computeHeroBottomGapFraction,
} from "@/helpers/coverflow/layout";
import { formatArtists, getScrubberMarker } from "@/helpers/coverflow/scrubber";
import { cn } from "@/lib/utils";
import { PlaybackState, type Album, type SortField } from "@/plugins/api/interfaces";
import { settings } from "@/plugins/settings";
import { activePlayer, store } from "@/plugins/store";

const HUD_IDLE_DIM_MS = 4500;
const POINTER_WAKE_THRESHOLD_PX = 6;

const router = useRouter();
const { t } = useI18n();

const reducedMotionPref = usePreferredReducedMotion();
const reducedMotion = computed(() => reducedMotionPref.value === "reduce");
const isMobile = computed(() => store.mobileLayout);

const library = useCoverFlowLibrary();
const rootRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const { width: stageWidth, height: stageHeight } = useElementSize(stageRef);
const stageAspect = computed(() =>
  stageWidth.value > 0 && stageHeight.value > 0 ? stageWidth.value / stageHeight.value : 16 / 9,
);
const standbyCaptionBottomPct = computed(() => {
  const layout = buildLayoutConfigFromSettings(settings);
  return (
    computeHeroBottomGapFraction({
      aspect: stageAspect.value,
      fovDeg: 40,
      centerZ: layout.centerZ,
      centerScale: layout.centerScale,
      coverSize: 2.2,
      standbyProgress: 1,
    }) * 50
  );
});
const {
  isFullscreen,
  isSupported: isFullscreenSupported,
  toggle: toggleFullscreen,
} = useFullscreen(rootRef);
const isInspecting = ref(false);
const hudDimmed = ref(false);
const hudInteractionOpen = ref(false);
const playerMenuOpen = ref(false);
const hudTopRef = ref<InstanceType<typeof CoverFlowHudTop> | null>(null);
let hudDimTimer: ReturnType<typeof setTimeout> | null = null;
let lastPointerX = 0;
let lastPointerY = 0;

const albumCount = computed(() => library.albums.value.length);

const physics = useCoverFlowPhysics({
  itemCount: albumCount,
  reducedMotion,
  onUserActivity: () => onUserInteraction(),
});

const activeAlbum = computed<Album | undefined>(
  () => library.albums.value[physics.activeIndex.value],
);

const ambient = useCoverFlowAmbient(activeAlbum, reducedMotion);
const ambientBackdropStyle = ambient.ambientBackdropStyle;

const follow = useFollowPlayback({
  albums: library.albums,
  isInspecting,
  onFocusAlbumIndex: (index) => physics.scrollToIndex(index),
});

const standbyBlocked = computed(
  () =>
    !settings.standbyEnabled ||
    isInspecting.value ||
    hudInteractionOpen.value ||
    playerMenuOpen.value ||
    library.searchQuery.value.trim().length > 0 ||
    library.albums.value.length === 0,
);

const standbyDelayMs = computed(() => settings.standbyDelaySeconds * 1000);

const standby = useIdleStandby({
  blocked: standbyBlocked,
  delayMs: standbyDelayMs,
  onEnterStandby: () => {
    if (follow.enabled.value) {
      follow.tryFocusPlayingAlbum(true);
    }
  },
});

const effectiveAmbientStyle = computed<Record<string, string>>(() => {
  const baseOpacity = settings.ambientGlowEnabled ? settings.ambientGlowIntensity / 100 : 0;
  const standbyFactor = standby.isStandby.value ? settings.standbyAmbientOpacity / 100 : 1;
  return {
    ...ambientBackdropStyle.value,
    opacity: String(Math.max(0, Math.min(1, baseOpacity * standbyFactor))),
  };
});

const scene = useCoverFlowScene({
  albums: library.albums,
  tracksCache: library.tracksCache,
  scrollPosition: physics.scrollPosition,
  isInspecting,
  isStandby: standby.isStandby,
  isMobile,
  reducedMotion,
  ambientColor: ambient.activeColor,
  stepPhysics: physics.step,
  onColorExtracted: ambient.registerAlbumColor,
});

const activeAlbumTracks = computed(() => {
  const uri = activeAlbum.value?.uri;
  return uri ? (library.tracksCache.value[uri] ?? []) : [];
});

const isActiveAlbumTracksLoading = computed(() =>
  Boolean(activeAlbum.value && library.tracksLoadingUri.value === activeAlbum.value.uri),
);

const scrubberMarker = computed(() =>
  getScrubberMarker(
    activeAlbum.value,
    library.sortField.value,
    physics.activeIndex.value,
    library.albums.value.length,
  ),
);

function wakeHud(): void {
  hudDimmed.value = false;
  if (hudDimTimer) clearTimeout(hudDimTimer);
  hudDimTimer = setTimeout(() => {
    hudDimmed.value = true;
  }, HUD_IDLE_DIM_MS);
}

function onUserInteraction(): void {
  wakeHud();
  follow.notifyUserActivity();
  standby.notifyActivity();
}

function onPointerMove(event: PointerEvent): void {
  const moved = Math.hypot(event.clientX - lastPointerX, event.clientY - lastPointerY);
  if (moved < POINTER_WAKE_THRESHOLD_PX) return;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
  onUserInteraction();
}

function navigateBack(): void {
  void router.push({ name: "albums" });
}

function navigateSettings(): void {
  void router.push({ name: "settings" });
}

function openInspect(album?: Album): void {
  const target = album ?? activeAlbum.value;
  if (!target) return;
  isInspecting.value = true;
  void library.loadAlbumTracks(target);
}

function closeInspect(): void {
  isInspecting.value = false;
}

function onStartDrag(): void {
  onUserInteraction();
  if (isInspecting.value) {
    closeInspect();
  }
  physics.startDrag();
}

function onWheel(deltaX: number, deltaY: number): void {
  onUserInteraction();
  if (isInspecting.value) return;
  physics.handleWheel(deltaX, deltaY);
}

function onScrub(normalized: number): void {
  onUserInteraction();
  if (isInspecting.value) closeInspect();
  physics.scrubTo(normalized);
}

function onBackgroundClicked(): void {
  onUserInteraction();
  closeInspect();
}

function onCoverClicked(index: number): void {
  onUserInteraction();
  if (isInspecting.value) {
    closeInspect();
    return;
  }
  if (index === physics.activeIndex.value) {
    openInspect();
    return;
  }
  physics.scrollToIndex(index);
}

function onSelectSort(field: SortField): void {
  onUserInteraction();
  closeInspect();
  physics.scrollToIndex(0, true);
  library.setSort(field);
}

function onToggleFavorites(): void {
  onUserInteraction();
  closeInspect();
  physics.scrollToIndex(0, true);
  library.toggleFavorites();
}

function onToggleFollowPlayback(): void {
  onUserInteraction();
  const enabled = follow.toggle();
  toast.success(enabled ? t("coverflow.follow_playback_on") : t("coverflow.follow_playback_off"));
}

async function onToggleFullscreen(): Promise<void> {
  onUserInteraction();
  try {
    await toggleFullscreen();
  } catch {
    toast.error(t("coverflow.fullscreen_failed"));
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function onKeyDown(event: KeyboardEvent): void {
  if (isEditableElement(event.target)) return;

  if (event.key.toLowerCase() === "s" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    if (standby.isStandby.value) {
      onUserInteraction();
    } else {
      standby.enterStandbyNow();
    }
    return;
  }

  if (
    event.key.toLowerCase() === "f" &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    isFullscreenSupported.value
  ) {
    event.preventDefault();
    void onToggleFullscreen();
    return;
  }

  onUserInteraction();

  if (event.key === "/") {
    event.preventDefault();
    void hudTopRef.value?.openSearch();
    return;
  }

  if (event.key === "Escape" && isInspecting.value) {
    event.preventDefault();
    closeInspect();
    return;
  }

  if (event.key === "ArrowRight") {
    event.preventDefault();
    closeInspect();
    physics.stepBy(1);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    closeInspect();
    physics.stepBy(-1);
  } else if (event.key === "Home") {
    event.preventDefault();
    closeInspect();
    physics.scrollToIndex(0);
  } else if (event.key === "End") {
    event.preventDefault();
    closeInspect();
    physics.scrollToIndex(Math.max(0, library.albums.value.length - 1));
  } else if (event.key === "Enter" && activeAlbum.value) {
    event.preventDefault();
    if (isInspecting.value) {
      closeInspect();
    } else {
      openInspect(activeAlbum.value);
    }
  }
}

watch(activeAlbum, (album) => {
  if (album && isInspecting.value) {
    void library.loadAlbumTracks(album);
  }
});

onMounted(async () => {
  window.addEventListener("keydown", onKeyDown);
  wakeHud();
  await library.loadAlbums();
  follow.tryFocusPlayingAlbum();
  standby.start();
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeyDown);
  if (hudDimTimer) clearTimeout(hudDimTimer);
  library.dispose();
});
</script>
