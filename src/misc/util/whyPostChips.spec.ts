import { describe, expect, it } from "vitest";
import {
  federatedCrosspostWhyChips,
  suggesterWhyChips,
} from "./whyPostChips";

describe("suggesterWhyChips", () => {
  it("ranks favorite-tag matches for display", () => {
    const chips = suggesterWhyChips(
      {
        tags: {
          artist: ["wolf"],
          general: ["solo"],
          character: [],
          copyright: [],
          species: [],
          meta: [],
          lore: [],
          invalid: [],
        },
      },
      {
        counts: {
          artist: { wolf: 10 },
          general: { solo: 2 },
        },
        favoriteKeys: [],
      },
      { artist: 3, general: 1, character: 0, copyright: 0, species: 0, meta: 0, lore: 0, invalid: 0 },
    );
    expect(chips[0]?.label).toContain("wolf");
    expect(chips.length).toBeLessThanOrEqual(3);
  });
});

describe("federatedCrosspostWhyChips", () => {
  it("labels duplicate origins", () => {
    const chips = federatedCrosspostWhyChips({
      id: 1,
      __meta: {
        duplicateOrigins: [{ originMode: "furaffinity", id: 9 }],
      },
    });
    expect(chips[0]?.kind).toBe("crosspost");
    expect(chips[0]?.label).toContain("FurAffinity");
  });
});