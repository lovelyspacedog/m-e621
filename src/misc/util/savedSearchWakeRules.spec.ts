import { describe, expect, it } from "vitest";
import { filterPostsForWakeRules } from "./savedSearchWakeRules";
import { defaultSavedSearchWakeRules } from "./defaultWakeRules";

describe("filterPostsForWakeRules", () => {
  const posts = [
    {
      id: 1,
      rating: "s",
      score: { total: 50 },
      tags: { artist: ["wolf"], general: [] },
      __meta: { originMode: "e621" },
    },
    {
      id: 2,
      rating: "e",
      score: { total: 5 },
      tags: { artist: ["bunny"], general: [] },
      __meta: { originMode: "e621" },
    },
  ] as unknown as import("./savedSearchWakeRules").WakeRulePost[];

  it("passes all posts when rules are default-off", () => {
    expect(
      filterPostsForWakeRules(posts, defaultSavedSearchWakeRules()),
    ).toHaveLength(2);
  });

  it("filters by minimum score and rating", () => {
    const rules = {
      minScore: 10,
      ratings: ["s"],
      minTasteScore: null,
    };
    const out = filterPostsForWakeRules(posts, rules);
    expect(out.map((p) => p.id)).toEqual([1]);
  });
});