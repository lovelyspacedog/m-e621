import { describe, expect, it } from "vitest";
import { modeSupportsSavedPosts } from "@/misc/util/postOrigin";

/** Mirrors `router/index.ts` SavedPosts guard (`modeSupportsSavedPosts`). */
describe("SavedPosts route access", () => {
  it("allows Video hub and video children", () => {
    expect(modeSupportsSavedPosts("video")).toBe(true);
    expect(modeSupportsSavedPosts("murrtube")).toBe(true);
    expect(modeSupportsSavedPosts("badpups")).toBe(true);
  });

  it("allows federated gallery children and u18chan", () => {
    expect(modeSupportsSavedPosts("unified")).toBe(true);
    expect(modeSupportsSavedPosts("e621")).toBe(true);
    expect(modeSupportsSavedPosts("u18chan")).toBe(true);
  });

  it("blocks dedicated chrome without Saved bookmarks", () => {
    expect(modeSupportsSavedPosts("news")).toBe(false);
    expect(modeSupportsSavedPosts("tailspace")).toBe(false);
    expect(modeSupportsSavedPosts("local")).toBe(false);
  });
});