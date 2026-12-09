import { SortField, type Album } from "@/plugins/api/interfaces";

export function formatArtists(album: Album): string {
  if (!album.artists || album.artists.length === 0) {
    return "";
  }
  return album.artists.map((artist) => artist.name).join(", ");
}

export function extractLeadingBucket(text: string): string {
  const normalized = text
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const firstChar = normalized.charAt(0);
  if (firstChar >= "A" && firstChar <= "Z") {
    return firstChar;
  }
  return "#";
}

/**
 * Computes the compact floating scrubber marker label for the currently hovered/active album.
 */
export function getScrubberMarker(
  album: Album | undefined,
  sortField: SortField,
  index: number,
  total: number,
): string {
  if (!album) {
    return "";
  }

  switch (sortField) {
    case SortField.ARTIST_NAME:
      return extractLeadingBucket(album.artists[0]?.name ?? album.name);
    case SortField.SORT_NAME:
    case SortField.NAME:
      return extractLeadingBucket(album.sort_name || album.name);
    case SortField.YEAR:
      return album.year ? String(album.year) : "—";
    case SortField.TIMESTAMP_ADDED: {
      if (!album.timestamp_added) return `${index + 1}/${total}`;
      const date = new Date(album.timestamp_added * 1000);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    }
    case SortField.RANDOM:
    default:
      return `${index + 1} / ${total}`;
  }
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const rounded = Math.floor(seconds);
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
