<template>
  <div
    :class="
      cn(
        'relative flex items-center justify-center transition-all ease-out',
        hidden
          ? 'pointer-events-none translate-y-4 opacity-0 duration-1000'
          : 'pointer-events-auto translate-y-0 opacity-100 duration-500',
      )
    "
  >
    <!-- Player selector popover -->
    <div
      v-if="playerMenuOpen"
      class="absolute right-0 bottom-14 z-40 w-64 overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/94 p-1.5 shadow-2xl backdrop-blur-2xl sm:left-0 sm:right-auto"
    >
      <p class="px-3 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
        {{ t("coverflow.player.select_player") }}
      </p>
      <button
        v-for="player in players"
        :key="player.player_id"
        type="button"
        :class="
          cn(
            'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition',
            activePlayer?.player_id === player.player_id
              ? 'bg-white/14 text-white'
              : 'text-zinc-300 hover:bg-white/8 hover:text-white',
          )
        "
        @click="choosePlayer(player)"
      >
        <span class="flex min-w-0 items-center gap-2">
          <Speaker class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <span class="truncate">{{ player.name }}</span>
        </span>
        <Check
          v-if="activePlayer?.player_id === player.player_id"
          class="h-3.5 w-3.5 text-sky-400"
        />
      </button>
    </div>

    <!-- Floating Glassmorphism Pill with integrated discreet non-interactive track progress hairline -->
    <div
      class="relative flex h-12 max-w-[94vw] items-center gap-2.5 overflow-hidden rounded-full border border-white/14 bg-zinc-950/75 px-3 shadow-2xl shadow-black/60 backdrop-blur-2xl sm:gap-3.5 sm:px-4"
    >
      <!-- Active Player Selector Trigger -->
      <button
        type="button"
        class="inline-flex max-w-[135px] items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-1 text-xs font-medium text-zinc-100 transition hover:bg-white/15 sm:max-w-[175px]"
        :aria-label="t('coverflow.player.select_player')"
        :aria-expanded="playerMenuOpen"
        @click="playerMenuOpen = !playerMenuOpen"
      >
        <Speaker class="h-3.5 w-3.5 shrink-0 text-sky-400" />
        <span class="truncate">{{ activePlayer?.name ?? t("coverflow.player.no_player") }}</span>
      </button>

      <!-- Current Track Metadata + whisper-quiet elapsed / duration -->
      <div class="hidden min-w-0 max-w-[215px] sm:block md:max-w-[275px]">
        <p class="truncate text-xs font-medium text-white">
          {{ trackTitle }}
        </p>
        <p
          v-if="trackSubtitle"
          class="flex items-center gap-1.5 truncate text-[11px] text-zinc-400"
        >
          <span class="truncate">{{ trackSubtitle }}</span>
          <span
            v-if="progress.hasTrack && progress.durationSeconds > 0"
            class="shrink-0 tabular-nums text-zinc-500"
          >
            · {{ elapsedLabel }} / {{ durationLabel }}
          </span>
        </p>
      </div>

      <!-- Playback Controls -->
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-zinc-950 transition hover:bg-zinc-200 active:scale-95 disabled:opacity-40"
          :disabled="!activePlayer"
          :aria-label="t('coverflow.player.play_pause')"
          @click="handlePlayPause"
        >
          <Pause v-if="isPlaying" class="h-3.5 w-3.5 fill-current" />
          <Play v-else class="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
        </button>

        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-200 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          :disabled="!activePlayer"
          :aria-label="t('coverflow.player.next_track')"
          @click="handleNext"
        >
          <SkipForward class="h-4 w-4" />
        </button>
      </div>

      <!-- Volume Control (Desktop / Tablet) -->
      <div
        v-if="activePlayer"
        class="hidden items-center gap-2 border-l border-white/10 pl-3 md:flex"
      >
        <button
          type="button"
          class="inline-flex h-6 w-6 shrink-0 items-center justify-center text-zinc-300 transition hover:text-white"
          :aria-label="t('coverflow.player.mute')"
          @click="handleMuteToggle"
        >
          <VolumeX v-if="isMuted" class="h-4 w-4 text-zinc-500" />
          <Volume2 v-else class="h-4 w-4" />
        </button>
        <input
          type="range"
          min="0"
          max="100"
          :value="volumeLevel"
          class="m-0 block h-1 w-20 cursor-pointer self-center accent-white"
          :aria-label="t('coverflow.player.volume')"
          @input="handleVolumeInput"
        />
      </div>

      <!-- Audiophile non-interactive track progress hairline integrated along bottom edge -->
      <div
        v-if="progress.hasTrack && progress.durationSeconds > 0"
        class="pointer-events-none absolute inset-x-4 bottom-0 h-[2px] overflow-hidden rounded-full bg-white/8"
        role="progressbar"
        :aria-label="t('coverflow.player.progress_label')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(progress.progressPercent)"
      >
        <div
          class="h-full rounded-full bg-gradient-to-r from-sky-400/70 via-sky-200/80 to-white/90 transition-[width] duration-300 ease-linear"
          :style="{ width: `${progress.progressPercent}%` }"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { Check, Pause, Play, SkipForward, Speaker, Volume2, VolumeX } from "@lucide/vue";
import { computeTrackProgress } from "@/helpers/coverflow/progress";
import { formatDuration } from "@/helpers/coverflow/scrubber";
import { cn } from "@/lib/utils";
import { api } from "@/plugins/api";
import { PlaybackState, type Player } from "@/plugins/api/interfaces";
import {
  activePlayer,
  activePlayerQueue,
  availablePlayers,
  setSelectedPlayerId,
} from "@/plugins/store";

const PROGRESS_TICK_MS = 300;

const props = defineProps<{
  hidden?: boolean;
}>();

const emit = defineEmits<{
  "update:menuOpen": [open: boolean];
}>();

const { t } = useI18n();
const playerMenuOpen = ref(false);
const nowMs = ref(Date.now());
let tickTimer: ReturnType<typeof setInterval> | null = null;

watch(playerMenuOpen, (open) => {
  emit("update:menuOpen", open);
});

watch(
  () => props.hidden,
  (isHidden) => {
    if (isHidden) {
      playerMenuOpen.value = false;
    }
  },
);

const players = availablePlayers;

const isPlaying = computed(() => activePlayer.value?.playback_state === PlaybackState.PLAYING);
const isMuted = computed(
  () => Boolean(activePlayer.value?.volume_muted) || activePlayer.value?.volume_level === 0,
);
const volumeLevel = computed(() => activePlayer.value?.volume_level ?? 50);

const trackTitle = computed(
  () => activePlayer.value?.current_media?.title || t("coverflow.player.idle"),
);
const trackSubtitle = computed(() => activePlayer.value?.current_media?.artist || "");

const progress = computed(() =>
  computeTrackProgress(activePlayer.value, activePlayerQueue.value, nowMs.value),
);
const elapsedLabel = computed(() => formatDuration(progress.value.elapsedSeconds));
const durationLabel = computed(() => formatDuration(progress.value.durationSeconds));

function stopTicker(): void {
  if (tickTimer !== null) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
}

watch(
  [isPlaying, () => activePlayer.value?.current_media?.uri],
  ([playing]) => {
    stopTicker();
    nowMs.value = Date.now();
    if (playing) {
      tickTimer = setInterval(() => {
        nowMs.value = Date.now();
      }, PROGRESS_TICK_MS);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  stopTicker();
});

function choosePlayer(player: Player): void {
  setSelectedPlayerId(player.player_id);
  playerMenuOpen.value = false;
  toast.success(t("coverflow.player.switched", { name: player.name }));
}

async function handlePlayPause(): Promise<void> {
  const player = activePlayer.value;
  if (!player) return;
  try {
    await api.queueCommandPlayPause(player.active_source ?? player.player_id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.error(t("coverflow.toasts.player_error", { error: message }));
  }
}

async function handleNext(): Promise<void> {
  const player = activePlayer.value;
  if (!player) return;
  try {
    await api.queueCommandNext(player.active_source ?? player.player_id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.error(t("coverflow.toasts.player_error", { error: message }));
  }
}

async function handleMuteToggle(): Promise<void> {
  const player = activePlayer.value;
  if (!player) return;
  try {
    await api.playerCommandVolumeMute(player.player_id, !isMuted.value);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.error(t("coverflow.toasts.player_error", { error: message }));
  }
}

async function handleVolumeInput(event: Event): Promise<void> {
  const player = activePlayer.value;
  if (!player) return;
  const value = Number((event.target as HTMLInputElement).value);
  try {
    await api.playerCommandVolumeSet(player.player_id, value);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.error(t("coverflow.toasts.player_error", { error: message }));
  }
}
</script>
