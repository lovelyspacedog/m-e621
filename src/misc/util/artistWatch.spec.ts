import { describe, expect, it } from "vitest";
import {
  artistWatchDelta,
  artistWatchE621Mode,
  artistWatchMenuVisible,
  artistWatchOriginForPost,
  artistWatchPostIds,
  artistWatchPostsQuery,
  artistWatchSearchTags,
  artistWatchModesWithNewer,
  artistWatchSearchTagsForMode,
  normalizeArtistWatchName,
  sumArtistWatchNewer,
} from "./artistWatch";
import type { ArtistWatchEntry } from "@/services/types";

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

  it("shows watch menu on FurAffinity / Inkbunny / Itaku artist chips", () => {
    expect(artistWatchMenuVisible("artist", "furaffinity", null)).toBe(true);
    expect(artistWatchMenuVisible("artist", "unified", "inkbunny")).toBe(true);
    expect(artistWatchMenuVisible("artist", "itaku", null)).toBe(true);
  });

  it("builds per-origin search tags", () => {
    expect(artistWatchSearchTagsForMode("furaffinity", "cool_artist")).toEqual([
      "artist:cool artist",
      "order:id_desc",
    ]);
    expect(artistWatchSearchTagsForMode("inkbunny", "cool_artist")).toEqual([
      "username:cool artist",
      "order:newest",
    ]);
    expect(artistWatchSearchTagsForMode("itaku", "cool_artist")[0]).toBe(
      "artist:cool artist",
    );
  });

  it("coerces string post ids from worker payloads", () => {
    expect(artistWatchPostIds([{ id: "42" }, { id: 7 }])).toEqual([42, 7]);
    expect(artistWatchDelta(["100", 99] as unknown as number[], null).newest).toBe(
      100,
    );
  });

  it("sums newer counts across e621-family modes", () => {
    const entry: ArtistWatchEntry = {
      name: "fox",
      byMode: {
        e621: { lastSeenPostId: 1, newestPostId: 5, newer: 2, checkedAt: 1 },
        blep: { lastSeenPostId: 1, newestPostId: 3, newer: 0, checkedAt: 1 },
        floofgens: {
          lastSeenPostId: 1,
          newestPostId: 9,
          newer: 1,
          checkedAt: 1,
        },
      },
    };
    expect(sumArtistWatchNewer(entry)).toBe(3);
    expect(artistWatchModesWithNewer(entry)).toEqual(["e621", "floofgens"]);
    entry.byMode.furaffinity = {
      lastSeenPostId: 1,
      newestPostId: 2,
      newer: 1,
      checkedAt: 1,
    };
    expect(sumArtistWatchNewer(entry)).toBe(4);
    expect(artistWatchModesWithNewer(entry)).toContain("furaffinity");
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
