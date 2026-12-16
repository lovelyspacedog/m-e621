import { describe, expect, it } from "vitest";
import type { SavedPostEntry } from "@/services/types";
import {
  plainSavedEntryForWorker,
  savedVideoStubFromEntry,
  videoSnapshotFromPost,
} from "./savedVideoPosts";
import type { EnhancedPost } from "@/worker/ApiService";

describe("savedVideoPosts", () => {
  it("snapshots murrtube metadata on save shape", () => {
    const post = {
      id: 9,
      uploader_name: "uploader",
      preview: { url: "https://cdn/thumb.jpg", width: 0, height: 0 },
      tags: { meta: ["title:Clip"], general: [], species: [], character: [], copyright: [], artist: [], invalid: [], lore: [] },
      __meta: {
        originMode: "murrtube",
        murrtube: { id: "x", shortCode: "ab12", title: "Clip" },
      },
    } as unknown as EnhancedPost;
    expect(videoSnapshotFromPost(post)?.videoTitle).toBe("Clip");
  });

  it("plainSavedEntryForWorker keeps video snapshot for reload", () => {
    const entry: SavedPostEntry = {
      id: 9,
      originMode: "murrtube",
      savedAt: 1,
      videoTitle: "Clip",
      videoThumbUrl: "https://cdn/thumb.jpg",
      videoPageUrl: "https://murrtube.net/v/ab12cd",
    };
    const plain = plainSavedEntryForWorker(entry);
    expect(plain.videoMurrtubeShortCode).toBe("ab12cd");
    expect(plain.videoTitle).toBe("Clip");
  });

  it("murrtube stub keeps shortCode for enrichMurrtubePost", () => {
    const entry: SavedPostEntry = {
      id: 9,
      originMode: "murrtube",
      savedAt: 1,
      videoPageUrl: "https://murrtube.net/v/ab12cd",
      videoTitle: "Clip",
    };
    const stub = savedVideoStubFromEntry(entry);
    expect(stub?.__meta?.murrtube?.shortCode).toBe("ab12cd");
    expect(stub?.file?.ext).toBe("m3u8");
    expect(stub?.sources?.[0]).toContain("murrtube.net/v/ab12cd");
  });

  it("stub keeps thumb and origin for Saved reopen", () => {
    const entry: SavedPostEntry = {
      id: 9,
      originMode: "badpups",
      videoTitle: "Pup clip",
      videoThumbUrl: "https://cdn/thumb.jpg",
      videoPageUrl: "https://badpups.com/slug/",
      savedAt: 1,
    };
    const stub = savedVideoStubFromEntry(entry);
    expect(stub?.__meta?.originMode).toBe("badpups");
    expect(stub?.preview?.url).toBe("https://cdn/thumb.jpg");
    expect(stub?.description).toContain("badpups.com");
  });
});