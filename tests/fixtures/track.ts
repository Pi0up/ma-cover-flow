import { MediaType, type Track } from "@/plugins/api/interfaces";

export function makeTrack(overrides: Partial<Track> = {}): Track {
  const id = overrides.item_id ?? "track-1";
  const name = overrides.name ?? "Signal in Blue";
  return {
    item_id: id,
    provider: "library",
    name,
    version: "",
    sort_name: name.toLowerCase(),
    uri: `library://track/${id}`,
    media_type: MediaType.TRACK,
    available: true,
    favorite: false,
    duration: 245,
    disc_number: 1,
    track_number: 1,
    artists: [
      {
        item_id: "artist-1",
        provider: "library",
        name: "Clara Voss",
        version: "",
        sort_name: "clara voss",
        uri: "library://artist/artist-1",
        media_type: MediaType.ARTIST,
        available: true,
      },
    ],
    metadata: {},
    ...overrides,
  };
}
