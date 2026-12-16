import { describe, expect, it } from "vitest";
import { computeTagOccurrences } from "./tagOccurrences";
import type { PostTags } from "@/worker/api/returnTypes";

const tags = (partial: Partial<PostTags>): PostTags => ({
  general: [],
  species: [],
  character: [],
  copyright: [],
  artist: [],
  invalid: [],
  lore: [],
  meta: [],
  ...partial,
});

describe("computeTagOccurrences", () => {
  it("ranks by count and respects limit", () => {
    const rows = computeTagOccurrences(
      [
        tags({ general: ["wolf", "solo"] }),
        tags({ general: ["wolf"] }),
        tags({ artist: ["artist_a"] }),
      ],
      2,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]?.name).toBe("wolf");
    expect(rows[0]?.count).toBe(2);
  });
});