<template>
  <div
    v-if="album"
    :class="
      cn(
        'pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center px-6 text-center transition-all ease-out',
        hidden
          ? 'bottom-[7.25rem] translate-y-4 opacity-0 duration-300 sm:bottom-[7.5rem]'
          : standby
            ? 'bottom-10 translate-y-0 opacity-100 duration-1000 sm:bottom-12'
            : 'bottom-[7.25rem] translate-y-0 opacity-100 duration-500 sm:bottom-[7.5rem]',
      )
    "
  >
    <!-- Currently playing track title (smoothly revealed in ambient standby mode) -->
    <div
      :class="
        cn(
          'flex max-w-xl items-center justify-center gap-2 overflow-hidden transition-all ease-out',
          standby && playingTrackTitle
            ? 'mb-2 max-h-8 translate-y-0 opacity-100 duration-1000'
            : 'mb-0 max-h-0 -translate-y-1 opacity-0 duration-500',
        )
      "
    >
      <Music2 :class="cn('h-3.5 w-3.5 shrink-0 text-sky-400', isPlaying && 'animate-pulse')" />
      <p class="truncate text-sm font-medium tracking-wide text-zinc-200 sm:text-base">
        {{ playingTrackTitle }}
      </p>
    </div>

    <!-- Album Title -->
    <h1
      :class="
        cn(
          'max-w-xl truncate font-semibold tracking-tight text-white transition-all duration-1000 ease-out',
          standby ? 'text-xl sm:text-2xl' : 'text-lg sm:text-2xl',
        )
      "
    >
      {{ album.name }}
    </h1>

    <!-- Artist & Year -->
    <p class="mt-0.5 max-w-lg truncate text-sm text-zinc-300/85">
      <span>{{ artistLabel }}</span>
      <span v-if="album.year" class="text-zinc-500"> · {{ album.year }}</span>
    </p>

    <!-- Action Buttons (gently folded away during ambient standby) -->
    <div
      :class="
        cn(
          'flex items-center gap-2 overflow-hidden transition-all ease-out',
          hidden || standby
            ? 'pointer-events-none mt-0 max-h-0 translate-y-2 opacity-0 duration-1000'
            : 'pointer-events-auto mt-3.5 max-h-12 translate-y-0 opacity-100 duration-500',
        )
      "
    >
      <button
        type="button"
        class="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-zinc-950 shadow-lg shadow-black/40 transition hover:bg-zinc-200 active:scale-95"
        :aria-label="t('coverflow.actions.play_album')"
        @click="emit('play', album)"
      >
        <Play class="h-3.5 w-3.5 fill-current" />
        {{ t("coverflow.actions.play_now") }}
      </button>

      <button
        type="button"
        class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-zinc-950/60 px-3.5 text-xs font-medium text-zinc-100 backdrop-blur-xl transition hover:border-white/30 hover:bg-zinc-900/80"
        :aria-label="t('coverflow.actions.inspect_album')"
        @click="emit('inspect', album)"
      >
        <ListMusic class="h-3.5 w-3.5" />
        {{ t("coverflow.actions.inspect_album") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { ListMusic, Music2, Play } from "@lucide/vue";
import { formatArtists } from "@/helpers/coverflow/scrubber";
import { cn } from "@/lib/utils";
import type { Album } from "@/plugins/api/interfaces";

const props = defineProps<{
  album: Album | undefined;
  hidden: boolean;
  standby: boolean;
  playingTrackTitle?: string | null;
  isPlaying?: boolean;
}>();

const emit = defineEmits<{
  play: [album: Album];
  inspect: [album: Album];
}>();

const { t } = useI18n();
const artistLabel = computed(() => (props.album ? formatArtists(props.album) : ""));
</script>
