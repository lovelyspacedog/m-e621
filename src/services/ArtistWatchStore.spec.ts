import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useArtistWatchStore } from "./ArtistWatchStore";
import { useMainStore } from "./state";

describe("ArtistWatchStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("applyCheck seeds byMode cursors from post ids", () => {
    const main = useMainStore();
    const store = useArtistWatchStore();
    store.watch("zackary911");
    store.applyCheck("zackary911", "e621", [12, 99, 45]);
    const row = main.artistWatchlist.entries[0]!;
    expect(row.byMode.e621?.lastSeenPostId).toBe(99);
    expect(row.byMode.e621?.newestPostId).toBe(99);
    expect(row.byMode.e621?.checkedAt).toBeTypeOf("number");
  });
});