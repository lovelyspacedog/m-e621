import { describe, expect, it, vi, afterEach } from "vitest";
import {
  categorizeE621PostsFlatTags,
  postNeedsFlatTagCategorization,
} from "./e621CategorizeFlatTags";
import type { Post } from "./returnTypes";

const flatPost = (): Post => ({
  id: 1,
  created_at: "",
  updated_at: "",
  change_seq: 0,
  file: {
    width: 1,
    height: 1,
    ext: "jpg",
    size: 1,
    md5: "x",
    url: "https://example.test/a.jpg",
  },
  preview: { width: 1, height: 1, url: "" },
  sample: { has: false, width: 1, height: 1, url: "" },
  score: { up: 0, down: 0, total: 0 },
  tags: {
    general: ["fox", "killabl00dzer0"],
    species: [],
    character: [],
    copyright: [],
    artist: [],
    invalid: [],
    lore: [],
    meta: [],
  },
  locked_tags: [],
  flags: {
    pending: false,
    flagged: false,
    note_locked: false,
    status_locked: false,
    rating_locked: false,
    deleted: false,
  },
  rating: "s",
  fav_count: 0,
  sources: [],
  pools: [],
  relationships: { has_children: false, has_active_children: false, children: [] },
  uploader_id: 1,
  description: "",
  comment_count: 0,
  is_favorited: false,
  has_notes: false,
});

describe("e621 flat tag categorization", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("detects general-only flat rows", () => {
    expect(postNeedsFlatTagCategorization(flatPost().tags)).toBe(true);
  });

  it("maps tag categories from tags.json", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { name: "fox", category: 5 },
          { name: "killabl00dzer0", category: 1 },
        ],
      }),
    );
    const [out] = await categorizeE621PostsFlatTags(
      [flatPost()],
      "https://e621.net/",
    );
    expect(out.tags.species).toContain("fox");
    expect(out.tags.artist).toContain("killabl00dzer0");
    expect(out.tags.general).toEqual([]);
  });
});