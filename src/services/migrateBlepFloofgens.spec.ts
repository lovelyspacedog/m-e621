import { describe, expect, it } from "vitest";
import clone from "clone";
import { defaultSettings } from "./defaultSettings";
import type { ISettingsServiceState } from "./types";
import { createEmptySiteProfile } from "./siteProfiles";
import { migrateE6aiToBlepFloofgens } from "./migrateBlepFloofgens";

describe("migrateE6aiToBlepFloofgens", () => {
  it("moves e6ai profile and bookmarks to floofgens", () => {
    const state = clone(defaultSettings) as ISettingsServiceState;
    const legacy = createEmptySiteProfile("e6ai" as never);
    legacy.account = { username: "legacy", apiKey: "key", userId: null };
    (state.profiles as Record<string, unknown>).e6ai = legacy;
    state.activeMode = "e6ai" as never;
    state.savedPosts = {
      entries: [{ originMode: "e6ai" as never, id: 99, savedAt: 1 }],
      collections: [{ id: "c1", name: "c", order: 0, postKeys: ["e6ai:99"] }],
      continueByCollectionId: {},
    };
    state.watchedPools = {
      entries: [{ originMode: "e6ai" as never, id: 5, watchedAt: 2 }],
    };

    migrateE6aiToBlepFloofgens(state);

    expect(state.activeMode).toBe("floofgens");
    expect((state.profiles as Record<string, unknown>).e6ai).toBeUndefined();
    expect(state.profiles.floofgens.account.username).toBe("legacy");
    expect(state.savedPosts.entries[0]?.originMode).toBe("floofgens");
    expect(state.savedPosts.collections[0]?.postKeys).toEqual(["floofgens:99"]);
    expect(state.watchedPools.entries[0]?.originMode).toBe("floofgens");
  });
});