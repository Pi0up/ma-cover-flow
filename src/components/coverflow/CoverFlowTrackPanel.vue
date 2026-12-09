<template>
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="translate-y-8 opacity-0 md:translate-y-0 md:translate-x-10"
    enter-to-class="translate-x-0 translate-y-0 opacity-100"
    leave-active-class="transition duration-200 ease-in"
    leave-from-class="translate-x-0 translate-y-0 opacity-100"
    leave-to-class="translate-y-8 opacity-0 md:translate-y-0 md:translate-x-10"
  >
    <aside
      v-if="open && album"
      class="pointer-events-auto absolute inset-x-3 bottom-20 z-30 flex max-h-[56vh] flex-col overflow-hidden rounded-3xl border border-white/15 bg-zinc-950/80 shadow-2xl shadow-black/70 backdrop-blur-2xl md:inset-x-auto md:top-20 md:right-6 md:bottom-24 md:max-h-none md:w-[340px] lg:w-[420px] xl:w-[460px]"
      role="dialog"
      :aria-label="album.name"
    >
      <!-- Header -->
      <div class="flex items-start justify-between gap-4 border-b border-white/10 px-5 pt-5 pb-4">
        <div class="min-w-0">
          <h2 class="truncate text-lg font-semibold text-white">{{ album.name }}</h2>
          <p class="mt-0.5 truncate text-sm text-zinc-300">
            {{ artistLabel }}
            <span v-if="album.year" class="text-zinc-500"> · {{ album.year }}</span>
          </p>
          <p v-if="tracks.length > 0" class="mt-1 text-xs text-zinc-400">
            {{ t("coverflow.panel.track_count", { count: tracks.length }) }}
            <span class="text-zinc-600"> · </span>
            {{ totalDurationLabel }}
          </p>
        </div>

        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
          :aria-label="t('coverflow.actions.close_panel')"
          @click="emit('close')"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Primary Album Actions -->
      <div class="flex flex-wrap items-center gap-2 border-b border-white/10 px-5 py-3">
        <button
          type="button"
          class="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 active:scale-95"
          @click="emit('playAlbum', album, QueueOption.PLAY)"
        >
          <Play class="h-3.5 w-3.5 fill-current" />
          {{ t("coverflow.actions.play_now") }}
        </button>

        <button
          type="button"
          class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/14 bg-white/6 px-3.5 text-xs font-medium text-zinc-100 transition hover:bg-white/14"
          @click="emit('shuffleAlbum', album)"
        >
          <Shuffle class="h-3.5 w-3.5" />
          {{ t("coverflow.actions.shuffle_album") }}
        </button>

        <button
          type="button"
          class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/14 bg-white/6 px-3.5 text-xs font-medium text-zinc-100 transition hover:bg-white/14"
          @click="emit('playAlbum', album, QueueOption.NEXT)"
        >
          <ListStart class="h-3.5 w-3.5" />
          {{ t("coverflow.actions.play_next") }}
        </button>

        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/14 bg-white/6 text-zinc-200 transition hover:bg-white/14 hover:text-white"
          :aria-label="t('coverflow.actions.add_to_queue')"
          :title="t('coverflow.actions.add_to_queue')"
          @click="emit('playAlbum', album, QueueOption.ADD)"
        >
          <ListPlus class="h-4 w-4" />
        </button>
      </div>

      <!-- Scrollable Tracklist -->
      <div class="coverflow-scrollbar flex-1 overflow-y-auto px-2 py-2">
        <div
          v-if="loading"
          class="flex items-center justify-center gap-2 py-10 text-xs text-zinc-400"
        >
          <Loader2 class="h-4 w-4 animate-spin" />
          {{ t("coverflow.panel.tracks_loading") }}
        </div>

        <p v-else-if="tracks.length === 0" class="py-10 text-center text-xs text-zinc-400">
          {{ t("coverflow.panel.tracks_empty") }}
        </p>

        <ol v-else class="coverflow-tracklist m-0 list-none space-y-0.5 p-0">
          <li v-for="(track, index) in tracks" :key="track.uri" class="m-0 block list-none p-0">
            <div
              v-if="shouldShowDiscHeader(index)"
              class="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
            >
              {{ t("coverflow.panel.disc_label", { disc: track.disc_number }) }}
            </div>

            <button
              type="button"
              :class="
                cn(
                  'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition',
                  currentTrackUri === track.uri
                    ? 'bg-white/14 text-white'
                    : 'text-zinc-200 hover:bg-white/8 hover:text-white',
                )
              "
              @click="emit('playTrack', album, track)"
            >
              <span
                class="flex w-6 shrink-0 items-center justify-center text-xs tabular-nums text-zinc-500"
              >
                <Volume2 v-if="currentTrackUri === track.uri" class="h-3.5 w-3.5 text-sky-400" />
                <template v-else>
                  <span class="group-hover:hidden">{{ track.track_number || index + 1 }}</span>
                  <Play class="hidden h-3.5 w-3.5 fill-current text-white group-hover:block" />
                </template>
              </span>

              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{ track.name }}</span>
              </span>

              <span class="shrink-0 text-xs tabular-nums text-zinc-400">
                {{ formatDuration(track.duration) }}
              </span>
            </button>
          </li>
        </ol>
      </div>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { ListPlus, ListStart, Loader2, Play, Shuffle, Volume2, X } from "@lucide/vue";
import { formatArtists, formatDuration } from "@/helpers/coverflow/scrubber";
import { cn } from "@/lib/utils";
import { QueueOption, type Album, type Track } from "@/plugins/api/interfaces";

const props = defineProps<{
  open: boolean;
  album: Album | undefined;
  tracks: Track[];
  loading: boolean;
  currentTrackUri?: string | null;
}>();

const emit = defineEmits<{
  close: [];
  playAlbum: [album: Album, option: QueueOption];
  shuffleAlbum: [album: Album];
  playTrack: [album: Album, track: Track];
}>();

const { t } = useI18n();

const artistLabel = computed(() => (props.album ? formatArtists(props.album) : ""));

const hasMultipleDiscs = computed(() => {
  const discs = new Set(props.tracks.map((track) => track.disc_number));
  return discs.size > 1;
});

const totalDurationLabel = computed(() => {
  const seconds = props.tracks.reduce((sum, track) => sum + (track.duration || 0), 0);
  return formatDuration(seconds);
});

function shouldShowDiscHeader(index: number): boolean {
  if (!hasMultipleDiscs.value) return false;
  if (index === 0) return true;
  return props.tracks[index].disc_number !== props.tracks[index - 1].disc_number;
}
</script>

<style scoped>
.coverflow-tracklist,
.coverflow-tracklist li {
  margin: 0;
  padding: 0;
  list-style: none !important;
}

.coverflow-tracklist li {
  display: block !important;
}

.coverflow-tracklist li::marker {
  content: none !important;
  display: none !important;
}
</style>
