<template>
  <div class="flex h-full w-full flex-col overflow-hidden bg-[#08090d] text-zinc-100">
    <!-- Top Header simulating Music Assistant Albums view toolbar -->
    <header
      class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-zinc-950/80 px-5 py-4 backdrop-blur-xl sm:px-8"
    >
      <div>
        <div class="flex items-center gap-2.5">
          <h1 class="text-xl font-semibold tracking-tight text-white">
            {{ t("albums.title") }}
          </h1>
          <span
            class="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-zinc-400"
          >
            {{ t("albums.count", { count: albums.length }) }}
          </span>
        </div>
        <p class="mt-0.5 text-xs text-zinc-400">
          <template v-if="store.mode === 'connected'">
            {{ t("albums.connected_to", { url: store.serverUrl }) }}
          </template>
          <template v-else> {{ t("albums.demo_mode") }} · {{ t("albums.subtitle") }} </template>
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          class="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-white/6 px-4 text-xs font-medium text-zinc-100 transition hover:bg-white/14"
          @click="connectDialogOpen = !connectDialogOpen"
        >
          <Server class="h-4 w-4 text-zinc-300" />
          <span>{{
            store.mode === "connected" ? t("albums.disconnect") : t("albums.connect_server")
          }}</span>
        </button>

        <RouterLink
          :to="{ name: 'settings' }"
          class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/6 text-zinc-200 transition hover:bg-white/14 hover:text-white"
          :aria-label="t('settings.title')"
          :title="t('settings.title')"
        >
          <Settings class="h-4 w-4" />
        </RouterLink>

        <RouterLink
          :to="{ name: 'coverflow' }"
          class="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-zinc-950 shadow-lg shadow-white/10 transition hover:bg-zinc-200"
        >
          <GalleryHorizontalEnd class="h-4 w-4" />
          <span>{{ t("albums.open_cover_flow") }}</span>
        </RouterLink>
      </div>
    </header>

    <!-- Server Connection Drawer -->
    <section
      v-if="connectDialogOpen"
      class="shrink-0 border-b border-white/10 bg-zinc-900/75 px-5 py-4 backdrop-blur-xl sm:px-8"
    >
      <form
        class="mx-auto flex max-w-4xl flex-col gap-3 md:flex-row md:items-end"
        @submit.prevent="handleConnect"
      >
        <label class="flex-1 space-y-1">
          <span class="block text-xs font-medium text-zinc-300">
            {{ t("albums.server_url_label") }}
          </span>
          <input
            v-model="serverUrlInput"
            type="url"
            required
            class="h-10 w-full rounded-xl border border-white/15 bg-zinc-950/90 px-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-sky-400"
            :placeholder="t('albums.server_url_placeholder')"
          />
        </label>

        <label class="flex-1 space-y-1">
          <span class="block text-xs font-medium text-zinc-300">
            {{ t("albums.token_label") }}
          </span>
          <input
            v-model="tokenInput"
            type="password"
            class="h-10 w-full rounded-xl border border-white/15 bg-zinc-950/90 px-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-sky-400"
            :placeholder="t('albums.token_placeholder')"
          />
        </label>

        <div class="flex items-center gap-2">
          <button
            type="submit"
            :disabled="isConnecting"
            class="inline-flex h-10 items-center gap-2 rounded-xl bg-sky-500 px-4 text-xs font-semibold text-zinc-950 transition hover:bg-sky-400 disabled:opacity-50"
          >
            {{ isConnecting ? t("albums.connecting") : t("albums.connect_action") }}
          </button>

          <button
            type="button"
            class="inline-flex h-10 items-center rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-medium text-zinc-200 transition hover:bg-white/12"
            @click="switchToDemo"
          >
            {{ t("albums.use_demo") }}
          </button>
        </div>
      </form>
    </section>

    <!-- Standard Albums Grid -->
    <div class="coverflow-scrollbar flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div
        v-if="albums.length === 0"
        class="flex h-64 items-center justify-center text-sm text-zinc-500"
      >
        {{ t("albums.empty_library") }}
      </div>

      <div
        v-else
        class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
      >
        <button
          v-for="album in albums"
          :key="album.uri"
          type="button"
          class="group flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-white/[0.03] p-2.5 text-left transition hover:border-white/20 hover:bg-white/[0.06]"
          @click="openInFlow"
        >
          <div class="relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-900">
            <img
              :src="getAlbumCoverUrl(album, api.baseUrl, 256)"
              :alt="album.name"
              loading="lazy"
              class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          </div>
          <p class="mt-2.5 truncate text-sm font-medium text-white">{{ album.name }}</p>
          <p class="truncate text-xs text-zinc-400">
            {{ formatArtists(album) }}
            <span v-if="album.year" class="text-zinc-600"> · {{ album.year }}</span>
          </p>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { GalleryHorizontalEnd, Server, Settings } from "@lucide/vue";
import { getAlbumCoverUrl } from "@/helpers/coverflow/imageUrl";
import { formatArtists } from "@/helpers/coverflow/scrubber";
import { api } from "@/plugins/api";
import type { Album } from "@/plugins/api/interfaces";
import { store } from "@/plugins/store";

const { t } = useI18n();
const router = useRouter();

const albums = ref<Album[]>([]);
const connectDialogOpen = ref(false);
const isConnecting = ref(false);
const serverUrlInput = ref(api.getSavedServerUrl() || "http://localhost:8095");
const tokenInput = ref(api.getSavedToken());

async function refreshAlbums(): Promise<void> {
  if (store.mode === "disconnected") {
    await api.ensureInitialized();
  }
  try {
    albums.value = await api.getLibraryAlbums(undefined, undefined, 200, 0);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.error(t("coverflow.toasts.load_albums_failed", { error: message }));
  }
}

async function handleConnect(): Promise<void> {
  isConnecting.value = true;
  try {
    await api.connect(serverUrlInput.value, tokenInput.value.trim() || undefined);
    connectDialogOpen.value = false;
    toast.success(t("coverflow.toasts.connected"));
    await refreshAlbums();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.error(t("coverflow.toasts.connection_failed", { error: message }));
  } finally {
    isConnecting.value = false;
  }
}

async function switchToDemo(): Promise<void> {
  await api.enableDemoMode();
  connectDialogOpen.value = false;
  void refreshAlbums();
}

function openInFlow(): void {
  void router.push({ name: "coverflow" });
}

onMounted(() => {
  void refreshAlbums();
});
</script>
