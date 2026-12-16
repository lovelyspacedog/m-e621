import { describe, expect, it } from "vitest";
import {
  artistWatchAliasesFromFluffle,
  artistWatchApplyE621FamilyDeduped,
  flufflePlatformToArtistWatchMode,
} from "./artistWatch";
import type { ArtistWatchEntry } from "@/services/types";
import type { FluffleResult } from "./fluffleSearch";

describe("artistWatchApplyE621FamilyDeduped", () => {
  it("counts duplicate md5 once across e621-family hosts", () => {
    const entry: ArtistWatchEntry = {
      name: "fox",
      byMode: {
        e621: {
          lastSeenPostId: 10,
          newestPostId: 10,
          newer: 0,
          checkedAt: 1,
        },
        blep: {
          lastSeenPostId: 20,
          newestPostId: 20,
          newer: 0,
          checkedAt: 1,
        },
        floofgens: {
          lastSeenPostId: 30,
          newestPostId: 30,
          newer: 0,
          checkedAt: 1,
        },
      },
    };
    const md5 = "a".repeat(32);
    artistWatchApplyE621FamilyDeduped(entry, {
      e621: [{ id: 11, file: { md5 }, __meta: { originMode: "e621" } }],
      blep: [{ id: 21, file: { md5 }, __meta: { originMode: "blep" } }],
      floofgens: [{ id: 31, file: { md5 }, __meta: { originMode: "floofgens" } }],
    });
    const total =
      (entry.byMode.e621?.newer ?? 0) +
      (entry.byMode.blep?.newer ?? 0) +
      (entry.byMode.floofgens?.newer ?? 0);
    expect(total).toBe(1);
  });
});

describe("artistWatchAliasesFromFluffle", () => {
  it("maps platform labels to search aliases", () => {
    expect(flufflePlatformToArtistWatchMode("e621")).toBe("e621");
    expect(flufflePlatformToArtistWatchMode("Fur Affinity")).toBe(
      "furaffinity",
    );
    const hits = [
      {
        platform: "InkBunny",
        authors: [{ id: "1", name: "Cool Artist" }],
      },
    ] as FluffleResult[];
    expect(artistWatchAliasesFromFluffle(hits).inkbunny).toBe("Cool Artist");
  });
});