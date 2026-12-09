import { describe, expect, it } from "vitest";
import { SortField } from "@/plugins/api/interfaces";
import {
  extractLeadingBucket,
  formatArtists,
  formatDuration,
  getScrubberMarker,
} from "@/helpers/coverflow/scrubber";
import { makeAlbum } from "../../../tests/fixtures/album";

describe("coverflow scrubber helper", () => {
  it("normalizes accented letters and groups non-letters under #", () => {
    expect(extractLeadingBucket("Élodie")).toBe("E");
    expect(extractLeadingBucket("404 Beats")).toBe("#");
    expect(extractLeadingBucket("  velvet")).toBe("V");
  });

  it("computes markers according to active sort field", () => {
    const album = makeAlbum({ name: "Solaris", year: 2023 });
    expect(getScrubberMarker(album, SortField.ARTIST_NAME, 0, 10)).toBe("C");
    expect(getScrubberMarker(album, SortField.SORT_NAME, 0, 10)).toBe("S");
    expect(getScrubberMarker(album, SortField.YEAR, 0, 10)).toBe("2023");
    expect(getScrubberMarker(album, SortField.RANDOM, 3, 10)).toBe("4 / 10");
  });

  it("formats durations cleanly", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3661)).toBe("1:01:01");
    expect(formatDuration(null)).toBe("0:00");
  });

  it("joins album artist names cleanly", () => {
    const album = makeAlbum();
    expect(formatArtists(album)).toBe("Clara Voss");
  });
});
