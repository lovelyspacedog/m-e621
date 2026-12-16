import { afterEach, describe, expect, it, vi } from "vitest";

// Module imports localforage; jsdom has no IndexedDB — mock before import.
const idb = new Map<string, unknown>();
vi.mock("@/misc/util/saveLocal", () => ({
  savePostLocally: vi.fn(async () => undefined),
}));

vi.mock("localforage", () => ({
  default: {
    config: vi.fn(),
    getItem: vi.fn(async (key: string) => idb.get(key) ?? null),
    setItem: vi.fn(async (key: string, v: unknown) => {
      idb.set(key, v);
      return v;
    }),
    removeItem: vi.fn(async (key: string) => {
      idb.delete(key);
    }),
    ready: vi.fn(async () => undefined),
    INDEXEDDB: "asyncStorage",
    LOCALSTORAGE: "localStorageWrapper",
  },
}));

import { savePostLocally } from "@/misc/util/saveLocal";
import {
  enqueueOfflineSave,
  flushOfflineSaveQueue,
  isLikelyNetworkSaveError,
  loadOfflineSaveQueue,
  removeOfflineSave,
} from "./offlineSaveQueue";

describe("flushOfflineSaveQueue", () => {
  const post = {
    id: 7,
    __meta: { originMode: "e621" },
  } as import("@/worker/ApiService").EnhancedPost;

  afterEach(() => {
    idb.clear();
    vi.mocked(savePostLocally).mockClear();
  });

  it("keeps queue while offline and clears after successful flush", async () => {
    idb.clear();
    await enqueueOfflineSave(post);
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });
    const blocked = await flushOfflineSaveQueue();
    expect(blocked.remaining).toBe(1);
    expect(savePostLocally).not.toHaveBeenCalled();

    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    });
    const flushed = await flushOfflineSaveQueue();
    expect(flushed.saved).toBe(1);
    expect(flushed.remaining).toBe(0);
    expect(await loadOfflineSaveQueue()).toHaveLength(0);
    expect(savePostLocally).toHaveBeenCalledTimes(1);
  });
});

describe("isLikelyNetworkSaveError", () => {
  it("queues and removes offline saves", async () => {
    const post = {
      id: 42,
      __meta: { originMode: "e621" },
    } as import("@/worker/ApiService").EnhancedPost;
    await enqueueOfflineSave(post);
    expect(await loadOfflineSaveQueue()).toHaveLength(1);
    await removeOfflineSave("e621:42");
    expect(await loadOfflineSaveQueue()).toHaveLength(0);
  });

  it("treats TypeError and fetch failures as network", () => {
    expect(isLikelyNetworkSaveError(new TypeError("Failed to fetch"))).toBe(
      true,
    );
    expect(isLikelyNetworkSaveError(new Error("NetworkError when attempting"))).toBe(
      true,
    );
    expect(isLikelyNetworkSaveError(new Error("Download failed (404)"))).toBe(
      false,
    );
  });
});
