import { describe, expect, it } from "vitest";
import {
  buildCommandPaletteItems,
  filterCommandPaletteItems,
} from "./commandPalette";

describe("commandPalette", () => {
  it("includes saved searches and collections", () => {
    const items = buildCommandPaletteItems({
      postsRoute: { name: "Posts" },
      savedSearches: [{ id: "s1", name: "Wolves", tags: ["wolf"] }],
      collections: [{ id: "c1", name: "Refs" }],
      includeTools: false,
    });
    expect(items.some((i) => i.id === "search:s1")).toBe(true);
    expect(items.some((i) => i.id === "collection:c1")).toBe(true);
  });

  it("filters by token match", () => {
    const items = buildCommandPaletteItems({
      postsRoute: { name: "Posts" },
      savedSearches: [],
      collections: [],
      includeTools: true,
    });
    const hits = filterCommandPaletteItems(items, "blacklist coach");
    expect(hits[0]?.id).toBe("tool:blacklist-coach");
  });
});