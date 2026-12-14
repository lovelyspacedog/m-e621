import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useMainStore } from "@/services/state";
import { useSavedSearchStore } from "@/services/SavedSearchStore";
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
});