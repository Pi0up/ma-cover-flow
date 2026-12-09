<template>
  <div
    v-if="album"
    :class="
      cn(
        'pointer-events-none absolute inset-x-0 bottom-[7.25rem] z-20 flex flex-col items-center px-6 text-center transition-all duration-300 sm:bottom-[7.5rem]',
        hidden ? 'translate-y-4 opacity-0' : 'translate-y-0 opacity-100',
      )
    "
  >
    <h1 class="max-w-xl truncate text-lg font-semibold tracking-tight text-white sm:text-2xl">
      {{ album.name }}
    </h1>
    <p class="mt-0.5 max-w-lg truncate text-sm text-zinc-300/85">
      <span>{{ artistLabel }}</span>
      <span v-if="album.year" class="text-zinc-500"> · {{ album.year }}</span>
    </p>

    <div
      :class="
        cn('mt-3.5 flex items-center gap-2', hidden ? 'pointer-events-none' : 'pointer-events-auto')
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
import { ListMusic, Play } from "@lucide/vue";
import { formatArtists } from "@/helpers/coverflow/scrubber";
import { cn } from "@/lib/utils";
import type { Album } from "@/plugins/api/interfaces";

const props = defineProps<{
  album: Album | undefined;
  hidden: boolean;
}>();

const emit = defineEmits<{
  play: [album: Album];
  inspect: [album: Album];
}>();

const { t } = useI18n();
const artistLabel = computed(() => (props.album ? formatArtists(props.album) : ""));
</script>
