import { ImageType, type Album, type MediaItemImage, type Track } from "@/plugins/api/interfaces";

/**
 * Allowed sizes accepted by Music Assistant's `/imageproxy` endpoint.
 */
const IMAGEPROXY_ALLOWED_SIZES = [80, 160, 256, 512, 1024] as const;

export function normalizeImageProxySize(size?: number): number {
  if (!size || size <= 0) return 0;
  for (const allowed of IMAGEPROXY_ALLOWED_SIZES) {
    if (size <= allowed) return allowed;
  }
  return IMAGEPROXY_ALLOWED_SIZES[IMAGEPROXY_ALLOWED_SIZES.length - 1];
}

export function getMediaItemImageUrl(
  img: MediaItemImage | null | undefined,
  baseUrl: string,
  size = 512,
): string {
  if (!img || !img.path) return "";
  if (img.path.startsWith("data:image")) return img.path;

  const cleanBase = baseUrl.replace(/\/+$/, "");
  const normalizedSize = normalizeImageProxySize(size);

  if (img.proxy_id && cleanBase) {
    return normalizedSize > 0
      ? `${cleanBase}/imageproxy/${img.proxy_id}?size=${normalizedSize}&fmt=jpg`
      : `${cleanBase}/imageproxy/${img.proxy_id}`;
  }

  if (!img.remotely_accessible && cleanBase) {
    const params = new URLSearchParams({
      path: img.path,
      provider: img.provider,
    });
    if (normalizedSize > 0) {
      params.set("size", String(normalizedSize));
    }
    return `${cleanBase}/imageproxy?${params.toString()}`;
  }

  return img.path;
}

export function getAlbumCoverUrl(album: Album, baseUrl: string, size = 512): string {
  if (album.image) {
    return getMediaItemImageUrl(album.image, baseUrl, size);
  }
  const thumb = album.metadata?.images?.find((item) => item.type === ImageType.THUMB);
  if (thumb) {
    return getMediaItemImageUrl(thumb, baseUrl, size);
  }
  const first = album.metadata?.images?.[0];
  return getMediaItemImageUrl(first, baseUrl, size);
}

/**
 * Resolves a Music Assistant DISCART image from the active track or album metadata.
 * Returns an empty string when no DISCART entry exists.
 */
export function getAlbumDiscArtUrl(
  album: Album | undefined,
  track: Track | null | undefined,
  baseUrl: string,
  size = 512,
): string {
  const trackDisc = track?.metadata?.images?.find((img) => img.type === ImageType.DISCART);
  if (trackDisc) {
    return getMediaItemImageUrl(trackDisc, baseUrl, size);
  }
  const albumDisc = album?.metadata?.images?.find((img) => img.type === ImageType.DISCART);
  if (albumDisc) {
    return getMediaItemImageUrl(albumDisc, baseUrl, size);
  }
  return "";
}
