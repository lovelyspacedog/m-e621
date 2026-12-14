import { describe, expect, it } from "vitest";
import {
  artistWatchDelta,
  artistWatchE621Mode,
  artistWatchMenuVisible,
  artistWatchOriginForPost,
  artistWatchPostIds,
  artistWatchPostsQuery,
  artistWatchSearchTags,
  normalizeArtistWatchName,
} from "./artistWatch";

describe("artistWatch", () => {
  it("normalizes artist tags", () => {
    expect(normalizeArtistWatchName(" Artist:Cool Name ")).toBe("cool_name");
  });

  it("builds e621-family search without artist: metatag", () => {
    expect(artistWatchSearchTags("zackary911")).toEqual([
      "zackary911",
      "order:id_desc",
    ]);
    expect(artistWatchPostsQuery("Artist:Fox")).toBe("fox order:id_desc");
  });

  it("maps active site to an e621-family watch mode", () => {
    expect(artistWatchE621Mode("blep")).toBe("blep");
    expect(artistWatchE621Mode("floofgens")).toBe("floofgens");
    expect(artistWatchE621Mode("unified")).toBe("e621");
    expect(artistWatchE621Mode("unified", "blep")).toBe("blep");
  });

  it("shows watch menu on artist tags for e621-family posts", () => {
    expect(artistWatchMenuVisible("artist", "unified", "floofgens")).toBe(true);
    expect(artistWatchMenuVisible("general", "e621", null)).toBe(false);
    expect(artistWatchOriginForPost("unified", "blep")).toBe("blep");
  });

  it("coerces string post ids from worker payloads", () => {
    expect(artistWatchPostIds([{ id: "42" }, { id: 7 }])).toEqual([42, 7]);
    expect(artistWatchDelta(["100", 99] as unknown as number[], null).newest).toBe(
      100,
    );
  });

  it("seeds on the first check and counts later ids", () => {
    const first = artistWatchDelta([10, 12], null);
    expect(first.seeded).toBe(true);
    expect(first.newer).toBe(0);
    const next = artistWatchDelta([12, 15, 16], first.newest);
    expect(next.newer).toBe(2);
    expect(next.newest).toBe(16);
  });
});
