import { describe, expect, it } from "vitest";
import {
  defaultCollectionCompareIds,
  findCollectionByNameHints,
  REFS_COLLECTION_NAME_HINTS,
  READ_LATER_COLLECTION_NAME_HINTS,
} from "./tasteDiffCollections";
import type { SavedPostCollection } from "@/services/types";

const col = (
  id: string,
  name: string,
  order: number,
): SavedPostCollection => ({
  id,
  name,
  order,
  postKeys: [],
});

describe("tasteDiffCollections", () => {
  it("finds collections by hint names", () => {
    const list = [
      col("a", "My Refs", 0),
      col("b", "Read Later", 1),
    ];
    expect(
      findCollectionByNameHints(list, REFS_COLLECTION_NAME_HINTS)?.id,
    ).toBe("a");
    expect(
      findCollectionByNameHints(list, READ_LATER_COLLECTION_NAME_HINTS)?.id,
    ).toBe("b");
  });

  it("defaults to refs vs read-later when named", () => {
    const ids = defaultCollectionCompareIds([
      col("x", "queue", 2),
      col("y", "References", 0),
      col("z", "other", 1),
    ]);
    expect(ids).toEqual({ leftId: "y", rightId: "x" });
  });

  it("falls back to first two collections by order", () => {
    const ids = defaultCollectionCompareIds([
      col("one", "Alpha", 0),
      col("two", "Beta", 1),
    ]);
    expect(ids).toEqual({ leftId: "one", rightId: "two" });
  });
});