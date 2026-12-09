import { computed, onBeforeUnmount, watch, type Ref } from "vue";
import { PlaybackState, type Album } from "@/plugins/api/interfaces";
import { settings } from "@/plugins/settings";
import { activePlayer, activePlayerQueue } from "@/plugins/store";

const IDLE_FOLLOW_DELAY_MS = 12000;

export interface FollowPlaybackOptions {
  albums: Ref<Album[]>;
  isInspecting: Ref<boolean>;
  onFocusAlbumIndex: (index: number) => void;
}

export function useFollowPlayback(options: FollowPlaybackOptions) {
  const enabled = computed<boolean>({
    get: () => settings.followPlayback,
    set: (value) => {
      settings.followPlayback = value;
    },
  });
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let lastAutoFocusedKey = "";

  function clearIdleTimer(): void {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  function findPlayingAlbumIndex(): number {
    const player = activePlayer.value;
    const queue = activePlayerQueue.value;
    if (!player || player.playback_state !== PlaybackState.PLAYING) {
      return -1;
    }

    const currentTrackAlbum = queue?.current_item?.media_item?.album;
    const mediaAlbumTitle = player.current_media?.album?.toLowerCase().trim();
    const mediaArtist = player.current_media?.artist?.toLowerCase().trim();

    if (currentTrackAlbum?.uri) {
      const byUri = options.albums.value.findIndex((album) => album.uri === currentTrackAlbum.uri);
      if (byUri >= 0) return byUri;
    }

    if (currentTrackAlbum?.item_id) {
      const byId = options.albums.value.findIndex(
        (album) => album.item_id === currentTrackAlbum.item_id,
      );
      if (byId >= 0) return byId;
    }

    if (mediaAlbumTitle) {
      const byTitle = options.albums.value.findIndex((album) => {
        const titleMatches = album.name.toLowerCase().trim() === mediaAlbumTitle;
        if (!titleMatches) return false;
        if (!mediaArtist) return true;
        return album.artists.some((artist) => artist.name.toLowerCase().trim() === mediaArtist);
      });
      if (byTitle >= 0) return byTitle;
    }

    return -1;
  }

  function tryFocusPlayingAlbum(force = false): void {
    if (!enabled.value || options.isInspecting.value) return;
    const idx = findPlayingAlbumIndex();
    if (idx < 0) return;

    const album = options.albums.value[idx];
    const key = `${album.uri}:${activePlayer.value?.current_media?.uri ?? ""}`;
    if (!force && key === lastAutoFocusedKey) return;

    lastAutoFocusedKey = key;
    options.onFocusAlbumIndex(idx);
  }

  function scheduleIdleFollow(): void {
    clearIdleTimer();
    if (!enabled.value) return;
    idleTimer = setTimeout(() => {
      tryFocusPlayingAlbum(true);
    }, IDLE_FOLLOW_DELAY_MS);
  }

  function notifyUserActivity(): void {
    scheduleIdleFollow();
  }

  function toggle(): boolean {
    enabled.value = !enabled.value;
    if (enabled.value) {
      tryFocusPlayingAlbum(true);
      scheduleIdleFollow();
    } else {
      clearIdleTimer();
    }
    return enabled.value;
  }

  watch(
    () => activePlayer.value?.current_media?.uri,
    () => {
      if (enabled.value && !options.isInspecting.value) {
        scheduleIdleFollow();
      }
    },
  );

  onBeforeUnmount(() => {
    clearIdleTimer();
  });

  return {
    enabled,
    toggle,
    notifyUserActivity,
    tryFocusPlayingAlbum,
  };
}
