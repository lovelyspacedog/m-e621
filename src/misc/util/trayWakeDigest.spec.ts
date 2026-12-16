import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useMainStore } from "@/services/state";
import { useSavedSearchStore } from "@/services/SavedSearchStore";
import { useArtistWatchStore } from "@/services/ArtistWatchStore";
import { readTrayWakeDigest } from "./trayWakeDigest";

describe("readTrayWakeDigest", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("sums saved-search wake badges", () => {
    const saved = useSavedSearchStore();
    const main = useMainStore();
    saved.addEntry(["artist:test"], "test");
    const entry = main.searches.entries.at(-1);
    if (!entry) throw new Error("expected saved search");
    main.discovery.savedSearchWake.byId[entry.id] = {
      lastOpenedAt: 1,
      lastHitCount: 3,
      checkedAt: Date.now(),
    };
    const digest = readTrayWakeDigest();
    expect(digest.total).toBe(3);
    expect(digest.text).toContain("Saved searches");
  });

  it("sums artist watch across all e621-family cursors", () => {
    const artistWatch = useArtistWatchStore();
    const entry = artistWatch.watch("fox");
    if (!entry) throw new Error("expected watch entry");
    artistWatch.applyCheck("fox", "e621", [10, 12, 15]);
    artistWatch.applyCheck("fox", "blep", [20, 25]);
    const cursor = artistWatch.cursorFor(entry, "e621");
    cursor.lastSeenPostId = 12;
    cursor.newer = 1;
    const blep = artistWatch.cursorFor(entry, "blep");
    blep.lastSeenPostId = 20;
    blep.newer = 1;
    const digest = readTrayWakeDigest();
    expect(digest.total).toBe(2);
    expect(digest.text).toContain("Artist watch: +2");
  });
});