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

  it("stores FurAffinity cursors separately from e621", () => {
    const store = useArtistWatchStore();
    const entry = store.watch("fox");
    if (!entry) throw new Error("expected entry");
    store.applyCheck("fox", "furaffinity", [5, 8]);
    const row = store.cursorFor(entry, "furaffinity");
    expect(row.lastSeenPostId).toBe(8);
    expect(store.newerFor(entry, "e621")).toBe(0);
  });
});