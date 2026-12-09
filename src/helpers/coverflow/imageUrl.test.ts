import { describe, expect, it } from "vitest";
import {
  getAlbumCoverUrl,
  getAlbumDiscArtUrl,
  getMediaItemImageUrl,
  normalizeImageProxySize,
} from "@/helpers/coverflow/imageUrl";
import { ImageType } from "@/plugins/api/interfaces";
import { makeAlbum } from "../../../tests/fixtures/album";

describe("coverflow imageUrl helper", () => {
  it("rounds sizes up to allowed Music Assistant imageproxy buckets", () => {
    expect(normalizeImageProxySize(0)).toBe(0);
    expect(normalizeImageProxySize(64)).toBe(80);
    expect(normalizeImageProxySize(300)).toBe(512);
    expect(normalizeImageProxySize(512)).toBe(512);
    expect(normalizeImageProxySize(2048)).toBe(1024);
  });

  it("builds canonical proxy_id imageproxy URLs when connected to a server", () => {
    const album = makeAlbum();
    const url = getAlbumCoverUrl(album, "http://ma.local:8095/", 512);
    expect(url).toBe("http://ma.local:8095/imageproxy/abc123?size=512&fmt=jpg");
  });

  it("preserves data URLs unchanged", () => {
    const dataUrl = "data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E";
    const resolved = getMediaItemImageUrl(
      {
        type: ImageType.THUMB,
        path: dataUrl,
        provider: "builtin",
        remotely_accessible: true,
        proxy_id: "ignored",
      },
      "http://ma.local:8095",
      512,
    );
    expect(resolved).toBe(dataUrl);
  });

  it("extracts DISCART image URL from album metadata when present", () => {
    const albumWithDisc = makeAlbum({
      metadata: {
        images: [
          {
            type: ImageType.DISCART,
            path: "https://example.com/disc.png",
            provider: "fanart",
            remotely_accessible: true,
            proxy_id: "disc999",
          },
        ],
      },
    });
    expect(getAlbumDiscArtUrl(albumWithDisc, null, "http://ma.local:8095", 512)).toBe(
      "http://ma.local:8095/imageproxy/disc999?size=512&fmt=jpg",
    );

    const albumWithoutDisc = makeAlbum({ metadata: { images: [] } });
    expect(getAlbumDiscArtUrl(albumWithoutDisc, null, "http://ma.local:8095", 512)).toBe("");
  });
});
