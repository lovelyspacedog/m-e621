import { describe, expect, it } from "vitest";
import {
  groupPerceptualSimilarStills,
  hammingHex64,
} from "./localImageDhash";
import type { LocalMediaEntry } from "@/misc/util/localMedia";

const entry = (name: string, path: string): LocalMediaEntry => ({
  name,
  relativePath: path,
  ext: "jpg",
  size: 1,
  lastModified: 0,
  kind: "image",
  playable: true,
  tags: [],
  artistTags: [],
  generalTags: [],
  extraTags: [],
  folderKey: "k1",
  folderLabel: "Refs",
});

describe("localImageDhash", () => {
  it("counts hamming distance on 64-bit hex hashes", () => {
    expect(hammingHex64("0000000000000000", "0000000000000000")).toBe(0);
    expect(hammingHex64("0000000000000000", "0000000000000001")).toBe(1);
    expect(hammingHex64("ffffffffffffffff", "0000000000000000")).toBe(64);
  });

  it("clusters entries within hamming threshold", () => {
    const map = new Map<string, string>([
      ["a.jpg", "0000000000000000"],
      ["b.jpg", "0000000000000001"],
      ["c.jpg", "ffffffffffffffff"],
    ]);
    const groups = groupPerceptualSimilarStills(
      [entry("a.jpg", "a.jpg"), entry("b.jpg", "b.jpg"), entry("c.jpg", "c.jpg")],
      map,
      2,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.names).toEqual(["a.jpg", "b.jpg"]);
    expect(groups[0]?.matchKind).toBe("perceptual");
  });
});