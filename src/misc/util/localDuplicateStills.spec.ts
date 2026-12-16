import { describe, expect, it } from "vitest";
import { groupDuplicateStills } from "./localDuplicateStills";
import type { LocalMediaEntry } from "@/misc/util/localMedia";

const entry = (
  partial: Partial<LocalMediaEntry> & Pick<LocalMediaEntry, "name" | "size">,
): LocalMediaEntry => ({
  relativePath: partial.relativePath || partial.name,
  ext: "png",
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

describe("localDuplicateStills", () => {
  it("groups same size and basename", () => {
    const groups = groupDuplicateStills([
      entry({ name: "a.png", size: 100, relativePath: "x/a.png" }),
      entry({ name: "a.png", size: 100, relativePath: "y/a.png" }),
      entry({ name: "b.png", size: 100, relativePath: "z/b.png" }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.count).toBe(2);
  });
});