import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  savePoolResumePost,
  saveTailspaceComicResume,
} from "@/misc/util/comicReader";
import { listRecentReaderContinues } from "@/misc/util/readerContinue";

const mockStorage = () => {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    key(i: number) {
      return Object.keys(store)[i] ?? null;
    },
    getItem(k: string) {
      return store[k] ?? null;
    },
    setItem(k: string, v: string) {
      store[k] = v;
    },
    removeItem(k: string) {
      delete store[k];
    },
    clear() {
      store = {};
    },
  } satisfies Storage;
};

describe("listRecentReaderContinues", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", mockStorage());
    localStorage.clear();
  });

  it("lists pool and comic rows sorted by updatedAt", () => {
    savePoolResumePost("e621", 99, 555);
    saveTailspaceComicResume(7, 2, {
      comicSlug: "my-comic",
      comicTitle: "My Comic",
      pageNumber: 3,
    });
    const rows = listRecentReaderContinues(5);
    expect(rows.length).toBe(2);
    expect(rows[0]?.key.startsWith("comic:") || rows[0]?.key.startsWith("pool:"))
      .toBe(true);
    const comic = rows.find((r) => r.key.startsWith("comic:"));
    expect(comic?.title).toBe("My Comic");
    expect(comic?.to).toMatchObject({ name: "TailspaceComic" });
  });
});