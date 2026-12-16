import { describe, expect, it } from "vitest";
import { groupSha256DuplicateStills } from "./localStillSha256";
import type { LocalMediaEntry } from "@/misc/util/localMedia";

const entry = (
  partial: Partial<LocalMediaEntry> & Pick<LocalMediaEntry, "name" | "relativePath">,
): LocalMediaEntry => ({
  ext: "png",
  size: 100,
  lastModified: 0,
  kind: "image",
  playable: true,
  tags: [],
  artistTags: [],
  generalTags: [],
  extraTags: [],
  folderKey: "k1",
  folderLabel: "Refs",
  ...partial,
});

describe("localStillSha256", () => {
  it("groups identical hashes in one folder", () => {
    const map = new Map<string, string>([
      ["a.png", "abc123"],
      ["copy/b.png", "abc123"],
      ["c.png", "def456"],
    ]);
    const groups = groupSha256DuplicateStills(
      [
        entry({ name: "a.png", relativePath: "a.png" }),
        entry({ name: "b.png", relativePath: "copy/b.png" }),
        entry({ name: "c.png", relativePath: "c.png" }),
      ],
      map,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.count).toBe(2);
    expect(groups[0]?.names).toEqual(["a.png", "b.png"]);
    expect(groups[0]?.matchKind).toBe("content");
  });
});