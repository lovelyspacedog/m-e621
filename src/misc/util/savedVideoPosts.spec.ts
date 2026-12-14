import { describe, expect, it } from "vitest";
import type { SavedPostEntry } from "@/services/types";
import {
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