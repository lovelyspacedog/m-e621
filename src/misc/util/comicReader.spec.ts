import { describe, expect, it } from "vitest";
import {
  buildChunkButtons,
  chunkForIndex,
  GALLERY_CHUNK_SIZE,
  parsePositiveIntQuery,
  resolvePoolFocusPostId,
  SCROLL_CHUNK_SIZE,
  comicChunkKeyDelta,
  isComicTypingTarget,
} from "./comicReader";

describe("buildChunkButtons", () => {
  it("returns [1] for single chunk", () => {
    expect(buildChunkButtons(1, 1)).toEqual([1]);
  });

  it("ellipsis around current", () => {
    expect(buildChunkButtons(10, 5)).toEqual([1, "...", 4, 5, 6, "...", 10]);
  });

  it("keeps gallery/scroll sizes stable", () => {
    expect(GALLERY_CHUNK_SIZE).toBe(24);
    expect(SCROLL_CHUNK_SIZE).toBe(10);
  });
});

describe("chunkForIndex", () => {
  it("maps indices into 1-based chunks", () => {
    expect(chunkForIndex(0, 10)).toBe(1);
    expect(chunkForIndex(9, 10)).toBe(1);
    expect(chunkForIndex(10, 10)).toBe(2);
  });
});

describe("resolvePoolFocusPostId", () => {
  const ids = [100, 200, 300];

  it("prefers a valid ?post= over resume", () => {
    expect(
      resolvePoolFocusPostId({
        postIds: ids,
        queryPostId: 200,
        hasPostQueryParam: true,
        resumePostId: 300,
      }),
    ).toEqual({ postId: 200, fromQuery: true });
  });

  it("uses resume when ?post= is absent", () => {
    expect(
      resolvePoolFocusPostId({
        postIds: ids,
        queryPostId: 0,
        hasPostQueryParam: false,
        resumePostId: 300,
      }),
    ).toEqual({ postId: 300, fromQuery: false });
  });

  it("does not resume when ?post= is present but invalid", () => {
    expect(
      resolvePoolFocusPostId({
        postIds: ids,
        queryPostId: 999,
        hasPostQueryParam: true,
        resumePostId: 300,
      }),
    ).toEqual({ postId: 0, fromQuery: false });
  });

  it("allows resume with ?chunk= only (no post param)", () => {
    expect(
      resolvePoolFocusPostId({
        postIds: ids,
        queryPostId: 0,
        hasPostQueryParam: false,
        resumePostId: 100,
      }),
    ).toEqual({ postId: 100, fromQuery: false });
  });
});

describe("parsePositiveIntQuery", () => {
  it("accepts positive ints only", () => {
    expect(parsePositiveIntQuery("42")).toBe(42);
    expect(parsePositiveIntQuery(["7"])).toBe(7);
    expect(parsePositiveIntQuery("0")).toBe(0);
    expect(parsePositiveIntQuery("nope")).toBe(0);
  });
});

describe("comic keyboard helpers", () => {
  it("maps chunk keys", () => {
    expect(comicChunkKeyDelta("ArrowLeft")).toBe(-1);
    expect(comicChunkKeyDelta("]")).toBe(1);
    expect(comicChunkKeyDelta("x")).toBe(0);
  });

  it("detects typing targets", () => {
    const input = document.createElement("input");
    expect(isComicTypingTarget(input)).toBe(true);
    expect(isComicTypingTarget(document.createElement("div"))).toBe(false);
  });
});
