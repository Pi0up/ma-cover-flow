/**
 * Music Assistant API interfaces aligned with `music-assistant/frontend/src/plugins/api/interfaces.ts`.
 * Kept strictly typed (no `any`) so Cover Flow modules can be upstreamed cleanly.
 */

export enum MediaType {
  ARTIST = "artist",
  ALBUM = "album",
  TRACK = "track",
  PLAYLIST = "playlist",
  RADIO = "radio",
  AUDIOBOOK = "audiobook",
  PODCAST = "podcast",
  UNKNOWN = "unknown",
}

export enum ImageType {
  THUMB = "thumb",
  LANDSCAPE = "landscape",
  FANART = "fanart",
  LOGO = "logo",
  CLEARART = "clearart",
  BANNER = "banner",
  CUTOUT = "cutout",
  BACK = "back",
  DISCART = "discart",
  OTHER = "other",
}

export enum AlbumType {
  ALBUM = "album",
  SINGLE = "single",
  COMPILATION = "compilation",
  EP = "ep",
  LIVE = "live",
  SOUNDTRACK = "soundtrack",
  UNKNOWN = "unknown",
}

export enum QueueOption {
  PLAY = "play",
  REPLACE = "replace",
  NEXT = "next",
  REPLACE_NEXT = "replace_next",
  ADD = "add",
}

export enum PlaybackState {
  IDLE = "idle",
  PAUSED = "paused",
  PLAYING = "playing",
}

export enum SortField {
  NAME = "name",
  SORT_NAME = "sort_name",
  TIMESTAMP_ADDED = "timestamp_added",
  YEAR = "year",
  ARTIST_NAME = "artist_name",
  RANDOM = "random",
}

export enum SortDirection {
  ASC = "asc",
  DESC = "desc",
}

export enum PlayerFeature {
  POWER = "power",
  VOLUME_SET = "volume_set",
  VOLUME_MUTE = "volume_mute",
  PAUSE = "pause",
  SEEK = "seek",
  NEXT_PREVIOUS = "next_previous",
  ENQUEUE = "enqueue",
}

export interface MediaItemImage {
  type: ImageType;
  path: string;
  provider: string;
  remotely_accessible: boolean;
  proxy_id?: string | null;
}

export interface ProviderMapping {
  item_id: string;
  provider_domain: string;
  provider_instance: string;
  available: boolean;
  details?: string | null;
  url?: string | null;
}

export interface MediaItemMetadata {
  description?: string | null;
  genres?: string[] | null;
  label?: string | null;
  release_date?: string | null;
  images?: MediaItemImage[] | null;
}

export interface ItemMapping {
  item_id: string;
  provider: string;
  name: string;
  version: string;
  sort_name?: string | null;
  uri: string;
  media_type: MediaType;
  available: boolean;
  image?: MediaItemImage | null;
}

export interface MediaItem extends ItemMapping {
  favorite: boolean;
  metadata: MediaItemMetadata;
  provider_mappings?: ProviderMapping[];
  timestamp_added?: number;
}

export interface Artist extends MediaItem {
  media_type: MediaType.ARTIST;
}

export interface Album extends MediaItem {
  media_type: MediaType.ALBUM;
  year?: number | null;
  artists: Array<ItemMapping | Artist>;
  album_type: AlbumType;
}

export interface Track extends MediaItem {
  media_type: MediaType.TRACK;
  duration: number;
  artists: Array<ItemMapping | Artist>;
  album?: ItemMapping | Album | null;
  disc_number: number;
  disc_subtitle?: string | null;
  track_number: number;
}

export interface QueueItem {
  queue_id: string;
  queue_item_id: string;
  name: string;
  duration: number | null;
  sort_index: number;
  media_item: Track | null;
  image: MediaItemImage | null;
  available: boolean;
}

export interface PlayerMedia {
  uri: string;
  media_type: MediaType;
  title?: string | null;
  artist?: string | null;
  album?: string | null;
  image_url?: string | null;
  duration?: number | null;
}

export interface Player {
  player_id: string;
  provider: string;
  name: string;
  available: boolean;
  enabled: boolean;
  supported_features: PlayerFeature[];
  elapsed_time: number | null;
  elapsed_time_last_updated?: number | null;
  current_media: PlayerMedia | null;
  playback_state: PlaybackState;
  powered: boolean | null;
  volume_level: number | null;
  volume_muted: boolean | null;
  active_source: string | null;
}

export interface PlayerQueue {
  queue_id: string;
  active: boolean;
  display_name: string;
  available: boolean;
  items: number;
  shuffle_enabled: boolean;
  current_item?: QueueItem | null;
  state: PlaybackState;
  elapsed_time: number;
}

export interface ServerInfoMessage {
  server_id: string;
  server_version: string;
  schema_version: number;
  min_supported_schema_version: number;
  base_url: string;
}

export interface PlayMediaOptions {
  queue_id?: string;
  start_item?: string;
  radio_mode?: boolean;
}

export interface LetterIndexEntry {
  letter: string;
  offset: number;
}
