import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { api } from "@/plugins/api";
import {
  QueueOption,
  SortDirection,
  SortField,
  type Album,
  type Track,
} from "@/plugins/api/interfaces";
import { settings } from "@/plugins/settings";
import { activePlayer, store } from "@/plugins/store";

const ALBUMS_PAGE_LIMIT = 500;
const SEARCH_DEBOUNCE_MS = 220;

export function useCoverFlowLibrary() {
  const { t } = useI18n();

  const albums = ref<Album[]>([]);
  const totalCount = ref(0);
  const isLoading = ref(false);
  const sortField = ref<SortField>(settings.defaultSortField);
  const sortDirection = ref<SortDirection>(
    settings.defaultSortField === SortField.YEAR ||
      settings.defaultSortField === SortField.TIMESTAMP_ADDED
      ? SortDirection.DESC
      : SortDirection.ASC,
  );
  const favoritesOnly = ref(false);
  const searchQuery = ref("");
  const randomSeed = ref<number>(Math.floor(Math.random() * 100000));

  const tracksCache = ref<Record<string, Track[]>>({});
  const tracksLoadingUri = ref<string | null>(null);

  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  let loadRequestToken = 0;

  async function loadAlbums(): Promise<void> {
    if (store.mode === "disconnected") {
      await api.ensureInitialized();
    }

    const requestId = ++loadRequestToken;
    isLoading.value = true;

    try {
      const [items, count] = await Promise.all([
        api.getLibraryAlbums(
          favoritesOnly.value ? true : undefined,
          searchQuery.value.trim() || undefined,
          ALBUMS_PAGE_LIMIT,
          0,
          sortField.value,
          sortDirection.value,
          undefined,
          sortField.value === SortField.RANDOM ? randomSeed.value : undefined,
        ),
        api.getLibraryAlbumsCount(favoritesOnly.value),
      ]);

      if (requestId !== loadRequestToken) return;
      albums.value = items;
      totalCount.value = searchQuery.value.trim() ? items.length : Math.max(count, items.length);
    } catch (err) {
      if (requestId !== loadRequestToken) return;
      const message = err instanceof Error ? err.message : String(err);
      toast.error(t("coverflow.toasts.load_albums_failed", { error: message }));
    } finally {
      if (requestId === loadRequestToken) {
        isLoading.value = false;
      }
    }
  }

  async function loadAlbumTracks(album: Album): Promise<Track[]> {
    const cached = tracksCache.value[album.uri];
    if (cached) {
      return cached;
    }

    tracksLoadingUri.value = album.uri;
    try {
      const tracks = await api.getAlbumTracks(album.item_id, album.provider);
      tracksCache.value = {
        ...tracksCache.value,
        [album.uri]: tracks,
      };
      return tracks;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      toast.error(t("coverflow.toasts.load_tracks_failed", { error: message }));
      return [];
    } finally {
      if (tracksLoadingUri.value === album.uri) {
        tracksLoadingUri.value = null;
      }
    }
  }

  function setSort(field: SortField): void {
    if (field === SortField.RANDOM) {
      randomSeed.value = Math.floor(Math.random() * 100000);
      sortField.value = field;
      sortDirection.value = SortDirection.ASC;
      void loadAlbums();
      return;
    }

    if (sortField.value === field) {
      sortDirection.value =
        sortDirection.value === SortDirection.ASC ? SortDirection.DESC : SortDirection.ASC;
    } else {
      sortField.value = field;
      sortDirection.value =
        field === SortField.YEAR || field === SortField.TIMESTAMP_ADDED
          ? SortDirection.DESC
          : SortDirection.ASC;
    }
    void loadAlbums();
  }

  function toggleFavorites(): void {
    favoritesOnly.value = !favoritesOnly.value;
    void loadAlbums();
  }

  function resetFilters(): void {
    searchQuery.value = "";
    favoritesOnly.value = false;
    sortField.value = SortField.ARTIST_NAME;
    sortDirection.value = SortDirection.ASC;
    void loadAlbums();
  }

  async function playAlbum(
    album: Album,
    option: QueueOption = QueueOption.PLAY,
    startItemUri?: string,
  ): Promise<void> {
    try {
      await api.playMedia(album, option, { start_item: startItemUri });
      if (option === QueueOption.ADD) {
        toast.success(t("coverflow.toasts.queued_album", { name: album.name }));
      } else if (option === QueueOption.NEXT) {
        toast.success(t("coverflow.toasts.play_next_album", { name: album.name }));
      } else {
        toast.success(t("coverflow.toasts.playing_album", { name: album.name }));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      toast.error(t("coverflow.toasts.play_failed", { error: message }));
    }
  }

  async function shuffleAlbum(album: Album): Promise<void> {
    const queueId = activePlayer.value?.player_id;
    try {
      await api.playMedia(album, QueueOption.REPLACE);
      if (queueId) {
        await api.queueCommandShuffle(queueId, true);
      }
      toast.success(t("coverflow.toasts.playing_album", { name: album.name }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      toast.error(t("coverflow.toasts.play_failed", { error: message }));
    }
  }

  async function playTrack(album: Album, track: Track): Promise<void> {
    try {
      await api.playMedia(album, QueueOption.PLAY, { start_item: track.uri });
      toast.success(t("coverflow.toasts.playing_track", { name: track.name }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      toast.error(t("coverflow.toasts.play_failed", { error: message }));
    }
  }

  watch(searchQuery, () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      void loadAlbums();
    }, SEARCH_DEBOUNCE_MS);
  });

  function dispose(): void {
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
  }

  return {
    albums,
    totalCount,
    isLoading,
    sortField,
    sortDirection,
    favoritesOnly,
    searchQuery,
    tracksCache,
    tracksLoadingUri,
    loadAlbums,
    loadAlbumTracks,
    setSort,
    toggleFavorites,
    resetFilters,
    playAlbum,
    shuffleAlbum,
    playTrack,
    dispose,
  };
}
