import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { toPlain } from "./PersistanceService";
import { useSavedPostsStore } from "./SavedPostsStore";
import { useMainStore } from "./state";

describe("SavedPostsStore collections", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("creates collections and membership without dropping All saved", () => {
    const saved = useSavedPostsStore();
    saved.add("e621", 10);
    saved.add("furbooru", 20);
    const col = saved.createCollection("Read later");
    expect(col?.name).toBe("Read later");
    saved.setInCollection(col!.id, "e621:10", true);
    expect(saved.isInCollection(col!.id, "e621:10")).toBe(true);
    expect(saved.entriesForCollection(col!.id)).toHaveLength(1);
    expect(saved.entriesForCollection(null)).toHaveLength(2);
  });

  it("remove from bookmarks also strips collection keys", () => {
    const saved = useSavedPostsStore();
    saved.add("e621", 1);
    const col = saved.createCollection("Refs")!;
    saved.setInCollection(col.id, "e621:1", true);
    saved.remove("e621", 1);
    expect(saved.isInCollection(col.id, "e621:1")).toBe(false);
    expect(useMainStore().savedPosts.collections[0]?.postKeys).toEqual([]);
  });

  it("replaceCollectionKeys bookmarks missing posts", () => {
    const saved = useSavedPostsStore();
    const col = saved.createCollection("Pack")!;
    saved.replaceCollectionKeys(col.id, ["e621:99", "itaku:3"]);
    expect(saved.count).toBe(2);
    expect(saved.isInCollection(col.id, "itaku:3")).toBe(true);
  });

  it("bookmarks murrtube and badpups video posts", () => {
    const saved = useSavedPostsStore();
    const mt = {
      id: 42,
      __meta: { originMode: "murrtube", murrtube: { id: "x", shortCode: "ab12" } },
      preview: { url: "https://example.com/thumb.jpg" },
      uploader_name: "artist",
      tags: { meta: ["title:Clip title"] },
    } as const;
    expect(saved.toggle(mt as never)).toBe(true);
    expect(saved.isSaved(mt as never)).toBe(true);
    const entry = saved.entries.find((e) => e.originMode === "murrtube");
    expect(entry?.videoTitle).toBeTruthy();
    const col = saved.createCollection("Clips")!;
    saved.setInCollection(col.id, "murrtube:42", true);
    expect(saved.entriesForCollection(col.id)).toHaveLength(1);
  });

  it("tracks and resumes collection continue reading", () => {
    const saved = useSavedPostsStore();
    saved.add("e621", 10);
    saved.add("e621", 11);
    const col = saved.createCollection("Queue")!;
    saved.setInCollection(col.id, "e621:10", true);
    saved.setInCollection(col.id, "e621:11", true);
    saved.setCollectionContinue(col.id, "e621:10");
    expect(saved.getCollectionContinue(col.id)?.postKey).toBe("e621:10");
    saved.setCollectionContinue(col.id, "e621:11");
    expect(saved.recentCollectionContinues(1)[0]?.postKey).toBe("e621:11");
    saved.remove("e621", 11);
    expect(saved.getCollectionContinue(col.id)).toBeNull();
    saved.setCollectionContinue(col.id, "e621:10");
    expect(saved.getCollectionContinue(col.id)?.postKey).toBe("e621:10");
    saved.deleteCollection(col.id);
    expect(saved.getCollectionContinue(col.id)).toBeNull();
  });

  it("collection continue survives JSON backup round-trip", () => {
    const saved = useSavedPostsStore();
    const main = useMainStore();
    saved.add("e621", 88);
    const col = saved.createCollection("Backup test")!;
    saved.setInCollection(col.id, "e621:88", true);
    saved.setCollectionContinue(col.id, "e621:88");
    const blob = JSON.parse(JSON.stringify(toPlain(main.$state)));
    setActivePinia(createPinia());
    const restored = useMainStore();
    Object.assign(restored.$state, blob);
    const saved2 = useSavedPostsStore();
    expect(saved2.getCollectionContinue(col.id)?.postKey).toBe("e621:88");
  });
});
