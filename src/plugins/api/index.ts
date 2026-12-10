import {
  PlaybackState,
  QueueOption,
  SortDirection,
  SortField,
  type Album,
  type AlbumType,
  type PlayMediaOptions,
  type Player,
  type PlayerQueue,
  type ServerInfoMessage,
  type Track,
} from "@/plugins/api/interfaces";
import type * as DemoDataModule from "@/plugins/api/demoData";
import { fetchRuntimeConfig, resolveSameOriginBaseUrl } from "@/plugins/runtimeConfig";
import { activePlayer, setSelectedPlayerId, store } from "@/plugins/store";

interface PendingCommand {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timeoutId: ReturnType<typeof setTimeout>;
}

interface WsEventMessage {
  event: string;
  object_id?: string;
  data?: unknown;
}

interface WsResultMessage {
  message_id: string;
  result?: unknown;
  error_code?: number;
  details?: string;
}

const COMMAND_TIMEOUT_MS = 15000;
const STORAGE_SERVER_URL_KEY = "ma_coverflow_server_url";
const STORAGE_TOKEN_KEY = "ma_coverflow_token";

function toWebSocketUrl(httpUrl: string): string {
  const cleaned = httpUrl.trim().replace(/\/+$/, "");
  if (cleaned.startsWith("wss://") || cleaned.startsWith("ws://")) {
    return cleaned.endsWith("/ws") ? cleaned : `${cleaned}/ws`;
  }
  const wsProto = cleaned.startsWith("https://") ? "wss://" : "ws://";
  const withoutProto = cleaned.replace(/^https?:\/\//, "");
  return `${wsProto}${withoutProto}/ws`;
}

function normalizeHttpBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

export class MusicAssistantApi {
  public baseUrl = "";
  private ws: WebSocket | null = null;
  private messageCounter = 0;
  private pending = new Map<string, PendingCommand>();
  private bootstrapPromise: Promise<void> | null = null;
  private demoDataModule: typeof DemoDataModule | null = null;
  private demoQueueCursor: Record<string, { albumId: string; trackIndex: number }> = {
    "demo-living-room": { albumId: "demo-01", trackIndex: 0 },
  };

  private async loadDemoData(): Promise<typeof DemoDataModule> {
    if (!this.demoDataModule) {
      this.demoDataModule = await import("@/plugins/api/demoData");
    }
    return this.demoDataModule;
  }

  /**
   * Auto-connects on startup when running inside the Home Assistant Add-on / Docker proxy,
   * or reconnects to a previously saved server URL, falling back gracefully to Demo Mode.
   */
  public async ensureInitialized(): Promise<void> {
    if (store.mode === "connected" || store.mode === "demo") {
      return;
    }
    if (this.bootstrapPromise) {
      return this.bootstrapPromise;
    }

    this.bootstrapPromise = (async () => {
      try {
        const runtime = await fetchRuntimeConfig();
        if (runtime?.proxyEnabled && runtime.hasServerUrl && typeof window !== "undefined") {
          const sameOriginBase = resolveSameOriginBaseUrl(window.location.href);
          const token = this.getSavedToken() || runtime.defaultToken || undefined;
          if (sameOriginBase) {
            await this.connect(sameOriginBase, token);
            return;
          }
        }

        const savedUrl = this.getSavedServerUrl();
        if (savedUrl) {
          await this.connect(savedUrl, this.getSavedToken() || undefined);
          return;
        }
      } catch {
        // Fall back seamlessly to Demo Library if server is unreachable on boot
      }

      if (store.mode === "disconnected") {
        await this.enableDemoMode();
      }
    })();

    try {
      await this.bootstrapPromise;
    } finally {
      this.bootstrapPromise = null;
    }
  }

  public getSavedServerUrl(): string {
    if (typeof localStorage === "undefined") return "";
    return localStorage.getItem(STORAGE_SERVER_URL_KEY) ?? "";
  }

  public getSavedToken(): string {
    if (typeof localStorage === "undefined") return "";
    return localStorage.getItem(STORAGE_TOKEN_KEY) ?? "";
  }

  public async connect(rawUrl: string, token?: string): Promise<void> {
    this.disconnect();
    const baseUrl = normalizeHttpBaseUrl(rawUrl);
    if (!baseUrl) {
      throw new Error("Server URL is required");
    }

    this.baseUrl = baseUrl;
    store.serverUrl = baseUrl;
    store.mode = "connecting";
    store.lastError = null;

    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_SERVER_URL_KEY, baseUrl);
      if (token) {
        localStorage.setItem(STORAGE_TOKEN_KEY, token);
      } else {
        localStorage.removeItem(STORAGE_TOKEN_KEY);
      }
    }

    const wsUrl = toWebSocketUrl(baseUrl);
    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;
      let handshakeDone = false;

      const failHandshake = (err: Error) => {
        if (!handshakeDone) {
          handshakeDone = true;
          store.mode = "disconnected";
          store.lastError = err.message;
          reject(err);
        }
      };

      socket.onerror = () => {
        failHandshake(new Error(`Unable to open WebSocket at ${wsUrl}`));
      };

      socket.onclose = () => {
        this.rejectAllPending(new Error("WebSocket connection closed"));
        if (!handshakeDone) {
          failHandshake(new Error("Connection closed before server handshake"));
        } else if (store.mode === "connected") {
          store.mode = "disconnected";
        }
      };

      socket.onmessage = async (event: MessageEvent<string>) => {
        try {
          const parsed = JSON.parse(event.data) as
            ServerInfoMessage | WsResultMessage | WsEventMessage;

          if (!handshakeDone && "server_id" in parsed) {
            store.serverInfo = parsed;
            if (token) {
              await this.sendCommand("auth", { token });
            }
            await this.bootstrapState();
            handshakeDone = true;
            store.mode = "connected";
            resolve();
            return;
          }

          if ("message_id" in parsed) {
            this.handleResultMessage(parsed);
            return;
          }

          if ("event" in parsed) {
            this.handleEventMessage(parsed);
          }
        } catch (err) {
          if (!handshakeDone) {
            failHandshake(err instanceof Error ? err : new Error(String(err)));
          }
        }
      };
    });
  }

  public async enableDemoMode(): Promise<void> {
    this.disconnect();
    this.baseUrl = "";
    store.serverUrl = "";
    store.serverInfo = {
      server_id: "demo-server",
      server_version: "2.8.0-demo",
      schema_version: 28,
      min_supported_schema_version: 28,
      base_url: "",
    };
    const { createDemoPlayers } = await this.loadDemoData();
    const { players, queues } = createDemoPlayers();
    store.players = players;
    store.queues = queues;
    const savedPlayerId =
      typeof localStorage !== "undefined" ? localStorage.getItem("ma_coverflow_player_id") : null;
    store.selectedPlayerId =
      savedPlayerId && players[savedPlayerId] ? savedPlayerId : "demo-living-room";
    store.mode = "demo";
    store.lastError = null;
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
    this.rejectAllPending(new Error("Disconnected"));
    store.mode = "disconnected";
    store.serverInfo = null;
    store.players = {};
    store.queues = {};
  }

  public sendCommand<T = unknown>(command: string, args: Record<string, unknown> = {}): Promise<T> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error("Not connected to Music Assistant server"));
    }

    const messageId = `${Date.now()}-${++this.messageCounter}`;
    const cleanedArgs = Object.fromEntries(
      Object.entries(args).filter(([, value]) => value !== undefined),
    );

    return new Promise<T>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.pending.delete(messageId);
        reject(new Error(`Command "${command}" timed out`));
      }, COMMAND_TIMEOUT_MS);

      this.pending.set(messageId, {
        resolve: resolve as (value: unknown) => void,
        reject,
        timeoutId,
      });

      this.ws?.send(
        JSON.stringify({
          message_id: messageId,
          command,
          args: cleanedArgs,
        }),
      );
    });
  }

  public async getLibraryAlbumsCount(
    favoriteOnly = false,
    albumTypes?: Array<AlbumType | string>,
  ): Promise<number> {
    if (store.mode === "demo") {
      const { DEMO_ALBUMS } = await this.loadDemoData();
      return DEMO_ALBUMS.filter((album) => (!favoriteOnly ? true : album.favorite)).length;
    }
    return this.sendCommand<number>("music/albums/count", {
      favorite_only: favoriteOnly,
      album_types: albumTypes,
    });
  }

  public async getLibraryAlbums(
    favorite?: boolean,
    search?: string,
    limit = 500,
    offset = 0,
    sortField: SortField = SortField.ARTIST_NAME,
    sortDirection: SortDirection = SortDirection.ASC,
    albumTypes?: Array<AlbumType | string>,
    randomSeed?: number,
  ): Promise<Album[]> {
    if (store.mode === "demo") {
      const { DEMO_ALBUMS } = await this.loadDemoData();
      return this.queryDemoAlbums(
        DEMO_ALBUMS,
        favorite,
        search,
        limit,
        offset,
        sortField,
        sortDirection,
      );
    }
    return this.sendCommand<Album[]>("music/albums/library_items", {
      favorite,
      search: search || undefined,
      limit,
      offset,
      sort_field: sortField,
      sort_direction: sortDirection,
      album_types: albumTypes,
      random_seed: randomSeed,
    });
  }

  public async getAlbumTracks(
    itemId: string,
    providerInstanceIdOrDomain: string,
    inLibraryOnly = false,
  ): Promise<Track[]> {
    if (store.mode === "demo") {
      const { DEMO_TRACKS_BY_ALBUM } = await this.loadDemoData();
      return DEMO_TRACKS_BY_ALBUM[itemId] ?? [];
    }
    return this.sendCommand<Track[]>("music/albums/album_tracks", {
      item_id: itemId,
      provider_instance_id_or_domain: providerInstanceIdOrDomain,
      in_library_only: inLibraryOnly,
    });
  }

  public async playMedia(
    media: Album | Track | string | string[],
    option: QueueOption = QueueOption.PLAY,
    options: PlayMediaOptions = {},
  ): Promise<void> {
    const queueId = options.queue_id ?? activePlayer.value?.player_id;
    if (!queueId) {
      throw new Error("No active player selected");
    }

    if (store.mode === "demo") {
      await this.simulateDemoPlay(media, queueId, options.start_item);
      return;
    }

    const mediaArg = typeof media === "string" || Array.isArray(media) ? media : media.uri;
    await this.sendCommand("player_queues/play_media", {
      queue_id: queueId,
      media: mediaArg,
      option,
      start_item: options.start_item,
      radio_mode: options.radio_mode,
    });
  }

  public async queueCommandPlayPause(queueId: string): Promise<void> {
    if (store.mode === "demo") {
      const player = store.players[queueId];
      const queue = store.queues[queueId];
      if (!player || !queue) return;
      const nowSec = Date.now() / 1000;
      const isCurrentlyPlaying = player.playback_state === PlaybackState.PLAYING;
      if (isCurrentlyPlaying) {
        const lastUpdated = player.elapsed_time_last_updated ?? nowSec;
        const duration = player.current_media?.duration ?? Infinity;
        const nextElapsed = Math.min(
          duration,
          (player.elapsed_time ?? 0) + Math.max(0, nowSec - lastUpdated),
        );
        player.elapsed_time = nextElapsed;
        player.elapsed_time_last_updated = nowSec;
        queue.elapsed_time = nextElapsed;
        player.playback_state = PlaybackState.PAUSED;
        queue.state = PlaybackState.PAUSED;
      } else {
        player.elapsed_time_last_updated = nowSec;
        player.playback_state = PlaybackState.PLAYING;
        queue.state = PlaybackState.PLAYING;
      }
      return;
    }
    await this.sendCommand("player_queues/play_pause", { queue_id: queueId });
  }

  public async queueCommandNext(queueId: string): Promise<void> {
    if (store.mode === "demo") {
      const { DEMO_ALBUMS, DEMO_TRACKS_BY_ALBUM } = await this.loadDemoData();
      const cursor = this.demoQueueCursor[queueId] ?? {
        albumId: DEMO_ALBUMS[0].item_id,
        trackIndex: 0,
      };
      const tracks = DEMO_TRACKS_BY_ALBUM[cursor.albumId] ?? [];
      if (tracks.length === 0) return;
      const nextIndex = (cursor.trackIndex + 1) % tracks.length;
      const album = DEMO_ALBUMS.find((item) => item.item_id === cursor.albumId) ?? DEMO_ALBUMS[0];
      this.demoQueueCursor[queueId] = { albumId: album.item_id, trackIndex: nextIndex };
      this.applyDemoTrackToPlayer(queueId, album, tracks[nextIndex]);
      return;
    }
    await this.sendCommand("player_queues/next", { queue_id: queueId });
  }

  public async queueCommandShuffle(queueId: string, shuffleEnabled: boolean): Promise<void> {
    if (store.mode === "demo") {
      const queue = store.queues[queueId];
      if (queue) {
        queue.shuffle_enabled = shuffleEnabled;
      }
      return;
    }
    await this.sendCommand("player_queues/shuffle", {
      queue_id: queueId,
      shuffle_enabled: shuffleEnabled,
    });
  }

  public async playerCommandVolumeSet(playerId: string, volumeLevel: number): Promise<void> {
    const clamped = Math.max(0, Math.min(100, Math.round(volumeLevel)));
    if (store.mode === "demo") {
      const player = store.players[playerId];
      if (player) {
        player.volume_level = clamped;
        player.volume_muted = clamped === 0;
      }
      return;
    }
    await this.sendCommand("players/cmd/volume_set", {
      player_id: playerId,
      volume_level: clamped,
    });
  }

  public async playerCommandVolumeMute(playerId: string, muted: boolean): Promise<void> {
    if (store.mode === "demo") {
      const player = store.players[playerId];
      if (player) {
        player.volume_muted = muted;
      }
      return;
    }
    await this.sendCommand("players/cmd/volume_mute", {
      player_id: playerId,
      muted,
    });
  }

  private async bootstrapState(): Promise<void> {
    const [players, queues] = await Promise.all([
      this.sendCommand<Player[]>("players/all"),
      this.sendCommand<PlayerQueue[]>("player_queues/all"),
    ]);

    const playerMap: Record<string, Player> = {};
    for (const player of players) {
      playerMap[player.player_id] = player;
    }

    const queueMap: Record<string, PlayerQueue> = {};
    for (const queue of queues) {
      queueMap[queue.queue_id] = queue;
    }

    store.players = playerMap;
    store.queues = queueMap;

    const savedId =
      typeof localStorage !== "undefined" ? localStorage.getItem("ma_coverflow_player_id") : null;
    if (savedId && playerMap[savedId]) {
      setSelectedPlayerId(savedId);
    } else {
      const firstAvailable = players.find((p) => p.enabled && p.available);
      setSelectedPlayerId(firstAvailable?.player_id ?? null);
    }
  }

  private handleResultMessage(msg: WsResultMessage): void {
    const pending = this.pending.get(msg.message_id);
    if (!pending) return;
    clearTimeout(pending.timeoutId);
    this.pending.delete(msg.message_id);

    if (msg.error_code !== undefined) {
      pending.reject(new Error(msg.details ?? `Server error ${msg.error_code}`));
    } else {
      pending.resolve(msg.result);
    }
  }

  private handleEventMessage(msg: WsEventMessage): void {
    if (!msg.data) return;
    if (msg.event === "player_updated" || msg.event === "player_added") {
      const player = msg.data as Player;
      store.players[player.player_id] = player;
    } else if (msg.event === "player_removed" && msg.object_id) {
      delete store.players[msg.object_id];
    } else if (msg.event === "queue_updated" || msg.event === "queue_added") {
      const queue = msg.data as PlayerQueue;
      store.queues[queue.queue_id] = queue;
    }
  }

  private rejectAllPending(error: Error): void {
    for (const [, pending] of this.pending) {
      clearTimeout(pending.timeoutId);
      pending.reject(error);
    }
    this.pending.clear();
  }

  private queryDemoAlbums(
    demoAlbums: Album[],
    favorite: boolean | undefined,
    search: string | undefined,
    limit: number,
    offset: number,
    sortField: SortField,
    sortDirection: SortDirection,
  ): Album[] {
    let items = [...demoAlbums];
    if (favorite) {
      items = items.filter((album) => album.favorite);
    }
    if (search && search.trim()) {
      const term = search.trim().toLowerCase();
      items = items.filter(
        (album) =>
          album.name.toLowerCase().includes(term) ||
          album.artists.some((artist) => artist.name.toLowerCase().includes(term)),
      );
    }

    const dir = sortDirection === SortDirection.DESC ? -1 : 1;
    items.sort((a, b) => {
      switch (sortField) {
        case SortField.SORT_NAME:
        case SortField.NAME:
          return a.name.localeCompare(b.name) * dir;
        case SortField.YEAR:
          return ((a.year ?? 0) - (b.year ?? 0)) * dir;
        case SortField.TIMESTAMP_ADDED:
          return ((a.timestamp_added ?? 0) - (b.timestamp_added ?? 0)) * dir;
        case SortField.RANDOM:
          return a.item_id.localeCompare(b.item_id) * dir;
        case SortField.ARTIST_NAME:
        default: {
          const artistA = a.artists[0]?.name ?? "";
          const artistB = b.artists[0]?.name ?? "";
          const artistDiff = artistA.localeCompare(artistB);
          return (artistDiff !== 0 ? artistDiff : a.name.localeCompare(b.name)) * dir;
        }
      }
    });

    if (sortField === SortField.RANDOM) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = items[i];
        items[i] = items[j];
        items[j] = tmp;
      }
    }

    return items.slice(offset, offset + limit);
  }

  private async simulateDemoPlay(
    media: Album | Track | string | string[],
    queueId: string,
    startItemUri?: string,
  ): Promise<void> {
    const { DEMO_ALBUMS, DEMO_TRACKS_BY_ALBUM } = await this.loadDemoData();
    let album: Album | undefined;
    let track: Track | undefined;

    if (typeof media !== "string" && !Array.isArray(media)) {
      if ("duration" in media) {
        track = media;
        album = DEMO_ALBUMS.find((a) => a.item_id === media.album?.item_id);
      } else {
        album = media;
      }
    } else if (typeof media === "string") {
      album = DEMO_ALBUMS.find((a) => a.uri === media);
      if (!album) {
        for (const [albumId, tracks] of Object.entries(DEMO_TRACKS_BY_ALBUM)) {
          const found = tracks.find((t) => t.uri === media);
          if (found) {
            track = found;
            album = DEMO_ALBUMS.find((a) => a.item_id === albumId);
            break;
          }
        }
      }
    }

    if (!album) return;
    const albumTracks = DEMO_TRACKS_BY_ALBUM[album.item_id] ?? [];
    if (!track) {
      track = startItemUri
        ? (albumTracks.find((t) => t.uri === startItemUri) ?? albumTracks[0])
        : albumTracks[0];
    }
    if (!track) return;

    const trackIndex = Math.max(
      0,
      albumTracks.findIndex((t) => t.item_id === track?.item_id),
    );
    this.demoQueueCursor[queueId] = { albumId: album.item_id, trackIndex };
    this.applyDemoTrackToPlayer(queueId, album, track);
  }

  private applyDemoTrackToPlayer(queueId: string, album: Album, track: Track): void {
    const player = store.players[queueId];
    const queue = store.queues[queueId];
    if (!player || !queue) return;

    player.playback_state = PlaybackState.PLAYING;
    player.elapsed_time = 0;
    player.elapsed_time_last_updated = Date.now() / 1000;
    player.current_media = {
      uri: track.uri,
      media_type: track.media_type,
      title: track.name,
      artist: album.artists[0]?.name ?? "",
      album: album.name,
      image_url: album.image?.path ?? null,
      duration: track.duration,
    };

    queue.active = true;
    queue.state = PlaybackState.PLAYING;
    queue.elapsed_time = 0;
    queue.current_item = {
      queue_id: queueId,
      queue_item_id: `demo-${Date.now()}`,
      name: `${album.artists[0]?.name ?? ""} - ${track.name}`,
      duration: track.duration,
      sort_index: track.track_number - 1,
      media_item: track,
      image: album.image ?? null,
      available: true,
    };
  }
}

export const api = new MusicAssistantApi();
export default api;
