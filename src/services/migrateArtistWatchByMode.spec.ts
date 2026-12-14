import { describe, expect, it } from "vitest";
import { defaultSettings } from "./defaultSettings";
import { migrateArtistWatchByMode } from "./migrateArtistWatchByMode";

describe("migrateArtistWatchByMode", () => {
  it("moves flat v1 cursors into byMode.e621", () => {
    const state = structuredClone(defaultSettings);
    state.artistWatchlist.entries = [
      {
        name: "cool_artist",
        byMode: {},
        lastSeenPostId: 10,
        newestPostId: 12,
        newer: 2,
        checkedAt: 99,
      } as (typeof state.artistWatchlist.entries)[0] & {
        lastSeenPostId: number;
      },
    ];
    migrateArtistWatchByMode(state);
    const row = state.artistWatchlist.entries[0]!;
    expect(row.byMode.e621).toEqual({
      lastSeenPostId: 10,
      newestPostId: 12,
      newer: 2,
      checkedAt: 99,
    });
    expect(
      (row as { lastSeenPostId?: number }).lastSeenPostId,
    ).toBeUndefined();
  });
});