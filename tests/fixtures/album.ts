import { AlbumType, ImageType, MediaType, type Album } from "@/plugins/api/interfaces";

export function makeAlbum(overrides: Partial<Album> = {}): Album {
  const id = overrides.item_id ?? "album-1";
  const name = overrides.name ?? "Midnight Analog";
  return {
    item_id: id,
    provider: "library",
    name,
    version: "",
    sort_name: name.toLowerCase(),
    uri: `library://album/${id}`,
    media_type: MediaType.ALBUM,
    available: true,
    favorite: false,
    year: 2024,
    album_type: AlbumType.ALBUM,
    timestamp_added: 1700000000,
    image: {
      type: ImageType.THUMB,
      path: "https://example.com/cover.jpg",
      provider: "builtin",
      remotely_accessible: true,
      proxy_id: "abc123",
    },
    metadata: {},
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
    ...overrides,
  };
}
