import { describe, expect, it } from "vitest";
import { buildFolderHealthRow } from "./localSidecarHealth";
import type { LocalMediaEntry } from "./localMedia";

const entry = (
  partial: Partial<LocalMediaEntry> & Pick<LocalMediaEntry, "relativePath">,
): LocalMediaEntry =>
  ({
    name: partial.relativePath.split("/").pop() || "x",
    ext: "jpg",
    size: 1,
    lastModified: 1,
    kind: "image",
    playable: true,
    tags: [],
    artistTags: [],
    generalTags: [],
    extraTags: [],
    folderKey: "k",
    folderLabel: "Art",
    ...partial,
  }) as LocalMediaEntry;

describe("buildFolderHealthRow", () => {
  it("counts orphans, remux candidates, and untagged stills", () => {
    const row = buildFolderHealthRow({
      folderKey: "k",
      folderLabel: "Art",
      entries: [
        entry({ relativePath: "a.jpg", kind: "image", extraTags: [] }),
        entry({
          relativePath: "b.mp4",
          kind: "video",
          playable: false,
          ext: "mp4",
        }),
        entry({ relativePath: "c.png", kind: "image", extraTags: ["wolf"] }),
      ],
      extraTagsByPath: { "gone.jpg": ["x"] },
      favoritePaths: ["a.jpg", "missing.jpg"],
      tagsSidecarOnDisk: false,
    });
    expect(row.orphanSidecarPathCount).toBe(1);
    expect(row.orphanFavoritePathCount).toBe(1);
    expect(row.remuxCandidateCount).toBe(1);
    expect(row.untaggedStillCount).toBe(1);
    expect(row.tagsSidecarOutOfSync).toBe(true);
  });
});