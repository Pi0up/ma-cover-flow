<template>
  <header
    :class="
      cn(
        'pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-4 transition-all ease-out sm:px-6 sm:pt-5',
        standby
          ? '-translate-y-3 opacity-0 duration-1000'
          : dimmed && !searchOpen && !sortMenuOpen
            ? 'translate-y-0 opacity-40 duration-500 hover:opacity-100'
            : 'translate-y-0 opacity-100 duration-500',
      )
    "
  >
    <!-- Left: Back + subtle library context -->
    <div
      :class="
        cn('flex items-center gap-2.5', standby ? 'pointer-events-none' : 'pointer-events-auto')
      "
    >
      <button
        type="button"
        class="inline-flex h-10 items-center gap-2 rounded-full border border-white/12 bg-zinc-950/60 px-3.5 text-sm font-medium text-zinc-100 backdrop-blur-xl transition hover:border-white/25 hover:bg-zinc-900/80"
        :aria-label="t('coverflow.back_to_albums')"
        @click="emit('back')"
      >
        <ArrowLeft class="h-4 w-4" />
        <span class="hidden sm:inline">{{ t("albums.title") }}</span>
      </button>

      <div
        class="hidden items-center gap-2 rounded-full border border-white/10 bg-zinc-950/45 px-3 py-1.5 text-xs text-zinc-400 backdrop-blur-lg md:inline-flex"
      >
        <span
          :class="
            cn('h-1.5 w-1.5 rounded-full', mode === 'connected' ? 'bg-emerald-400' : 'bg-sky-400')
          "
        />
        <span>{{ mode === "connected" ? t("albums.title") : t("albums.demo_mode") }}</span>
        <span class="text-zinc-600">·</span>
        <span>{{ t("albums.count", { count: totalCount }) }}</span>
      </div>
    </div>

    <!-- Right: Search, Favorites, Sort, Follow Playback -->
    <div
      :class="
        cn('flex items-center gap-2', standby ? 'pointer-events-none' : 'pointer-events-auto')
      "
    >
      <!-- Expandable search input -->
      <div
        v-if="searchOpen"
        class="flex h-10 items-center gap-2 rounded-full border border-white/20 bg-zinc-950/80 px-3.5 backdrop-blur-xl"
      >
        <Search class="h-4 w-4 shrink-0 text-zinc-400" />
        <input
          ref="searchInput"
          :value="searchQuery"
          type="search"
          class="w-36 bg-transparent text-sm text-white placeholder-zinc-500 outline-none sm:w-52"
          :placeholder="t('coverflow.search_placeholder')"
          @input="emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
          @keydown.escape="closeSearch"
        />
        <button
          type="button"
          class="text-zinc-400 transition hover:text-white"
          :aria-label="t('coverflow.clear_search')"
          @click="closeSearch"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <button
        v-else
        type="button"
        class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-zinc-950/60 text-zinc-200 backdrop-blur-xl transition hover:border-white/25 hover:bg-zinc-900/80 hover:text-white"
        :aria-label="t('coverflow.search_toggle')"
        @click="openSearch"
      >
        <Search class="h-4 w-4" />
      </button>

      <!-- Favorites filter -->
      <button
        type="button"
        :class="
          cn(
            'inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-xl transition',
            favoritesOnly
              ? 'border-rose-400/50 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              : 'border-white/12 bg-zinc-950/60 text-zinc-200 hover:border-white/25 hover:bg-zinc-900/80 hover:text-white',
          )
        "
        :aria-label="t('coverflow.favorites_only')"
        :aria-pressed="favoritesOnly"
        @click="emit('toggleFavorites')"
      >
        <Heart :class="cn('h-4 w-4', favoritesOnly && 'fill-current')" />
      </button>

      <!-- Sort dropdown -->
      <div class="relative">
        <button
          type="button"
          class="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/12 bg-zinc-950/60 px-3.5 text-xs font-medium text-zinc-100 backdrop-blur-xl transition hover:border-white/25 hover:bg-zinc-900/80"
          :aria-label="t('coverflow.sort.label')"
          :aria-expanded="sortMenuOpen"
          @click="sortMenuOpen = !sortMenuOpen"
        >
          <ArrowUpDown class="h-3.5 w-3.5 text-zinc-400" />
          <span class="hidden sm:inline">{{ currentSortLabel }}</span>
        </button>

        <div
          v-if="sortMenuOpen"
          class="absolute right-0 mt-2 w-48 overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/92 p-1.5 shadow-2xl backdrop-blur-2xl"
        >
          <button
            v-for="option in sortOptions"
            :key="option.field"
            type="button"
            :class="
              cn(
                'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition',
                sortField === option.field
                  ? 'bg-white/12 text-white'
                  : 'text-zinc-300 hover:bg-white/8 hover:text-white',
              )
            "
            @click="selectSort(option.field)"
          >
            <span>{{ option.label }}</span>
            <span
              v-if="sortField === option.field && option.field !== SortField.RANDOM"
              class="text-[10px] uppercase tracking-wider text-zinc-400"
            >
              {{ sortDirection }}
            </span>
          </button>
        </div>
      </div>

      <!-- Follow playback toggle -->
      <button
        type="button"
        :class="
          cn(
            'inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-xl transition',
            followPlayback
              ? 'border-sky-400/50 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
              : 'border-white/12 bg-zinc-950/60 text-zinc-400 hover:border-white/25 hover:bg-zinc-900/80 hover:text-white',
          )
        "
        :aria-label="t('coverflow.follow_playback')"
        :aria-pressed="followPlayback"
        :title="t('coverflow.follow_playback')"
        @click="emit('toggleFollowPlayback')"
      >
        <Disc3 :class="cn('h-4 w-4', followPlayback && 'animate-spin [animation-duration:8s]')" />
      </button>

      <!-- Settings button -->
      <button
        type="button"
        class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-zinc-950/60 text-zinc-200 backdrop-blur-xl transition hover:border-white/25 hover:bg-zinc-900/80 hover:text-white"
        :aria-label="t('settings.title')"
        :title="t('settings.title')"
        @click="emit('openSettings')"
      >
        <Settings class="h-4 w-4" />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ArrowLeft, ArrowUpDown, Disc3, Heart, Search, Settings, X } from "@lucide/vue";
import { cn } from "@/lib/utils";
import { SortDirection, SortField } from "@/plugins/api/interfaces";
import type { ConnectionMode } from "@/plugins/store";

const props = defineProps<{
  totalCount: number;
  mode: ConnectionMode;
  sortField: SortField;
  sortDirection: SortDirection;
  favoritesOnly: boolean;
  searchQuery: string;
  followPlayback: boolean;
  dimmed: boolean;
  standby: boolean;
}>();

const emit = defineEmits<{
  back: [];
  openSettings: [];
  selectSort: [field: SortField];
  toggleFavorites: [];
  toggleFollowPlayback: [];
  "update:searchQuery": [value: string];
  "update:interactionOpen": [open: boolean];
}>();

const { t } = useI18n();
const searchOpen = ref(false);
const sortMenuOpen = ref(false);
const searchInput = ref<HTMLInputElement | null>(null);

const sortOptions = computed(() => [
  { field: SortField.ARTIST_NAME, label: t("coverflow.sort.artist_name") },
  { field: SortField.SORT_NAME, label: t("coverflow.sort.sort_name") },
  { field: SortField.YEAR, label: t("coverflow.sort.year") },
  { field: SortField.TIMESTAMP_ADDED, label: t("coverflow.sort.timestamp_added") },
  { field: SortField.RANDOM, label: t("coverflow.sort.random") },
]);

const currentSortLabel = computed(
  () => sortOptions.value.find((o) => o.field === props.sortField)?.label ?? "",
);

async function openSearch(): Promise<void> {
  searchOpen.value = true;
  sortMenuOpen.value = false;
  await nextTick();
  searchInput.value?.focus();
}

function closeSearch(): void {
  searchOpen.value = false;
  if (props.searchQuery) {
    emit("update:searchQuery", "");
  }
}

function selectSort(field: SortField): void {
  sortMenuOpen.value = false;
  emit("selectSort", field);
}

watch([searchOpen, sortMenuOpen], ([isSearch, isSort]) => {
  emit("update:interactionOpen", isSearch || isSort);
});

watch(
  () => props.standby,
  (inStandby) => {
    if (inStandby) {
      sortMenuOpen.value = false;
    }
  },
);

defineExpose({
  openSearch,
});
</script>
