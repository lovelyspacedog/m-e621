import { describe, expect, it, vi, beforeEach } from "vitest";

const store = new Map<string, unknown>();

vi.mock("@/misc/util/materialIdb", () => ({
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: unknown) => {
      store.set(key, value);
      return value;
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  },
  materialIdbGetItem: vi.fn(async (key: string) => store.get(key) ?? null),
  materialIdbSetItem: vi.fn(async (key: string, value: unknown) => {
    store.set(key, value);
    return value;
  }),
  materialIdbRemoveItem: vi.fn(async (key: string) => {
    store.delete(key);
  }),
}));

import {
  cacheSavedPostsOffline,
  loadCachedSavedPosts,
} from "./savedPostsOfflineCache";
import type { EnhancedPost } from "@/worker/ApiService";

const stubPost = (id: number): EnhancedPost =>
  ({
    id,
    __meta: { originMode: "e621", isBlacklisted: false, pageNumber: 1 },
    preview: { url: "/api/download?url=x", width: 0, height: 0 },
    file: { url: null, ext: "jpg", width: 0, height: 0, size: 0, md5: "" },
    tags: {
      general: [],
      species: [],
      character: [],
      copyright: [],
      artist: [],
      invalid: [],
      lore: [],
      meta: [],
    },
  }) as unknown as EnhancedPost;

describe("savedPostsOfflineCache", () => {
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Blob(["x"]))));
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal(
      "URL",
      Object.assign(globalThis.URL, {
        createObjectURL: vi.fn(() => "blob:offline"),
        revokeObjectURL: vi.fn(),
      }),
    );
  });

  it("round-trips cached posts by feed key", async () => {
    await cacheSavedPostsOffline([stubPost(42)]);
    const hit = await loadCachedSavedPosts(["e621:42"]);
    expect(hit.get("e621:42")?.id).toBe(42);
    expect(hit.get("e621:42")?.preview?.url).toBe("blob:offline");
  });
});