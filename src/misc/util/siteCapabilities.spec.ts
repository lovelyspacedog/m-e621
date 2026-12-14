import { describe, expect, it } from "vitest";
import {
  isDedicatedChromeMode,
  isE621FamilyMode,
  modeSupportsComments,
  modeSupportsDiscoveryTools,
  modeSupportsFavoriteAnalyzer,
  modeSupportsFavoriteToggle,
  modeSupportsOtherUserFavorites,
  modeSupportsPools,
  modeSupportsSuggester,
  postSupportsComments,
} from "./siteCapabilities";
import type { SiteMode } from "@/services/types";

describe("modeSupportsFavoriteToggle", () => {
  it("includes Local and hides Inkbunny/Weasyl", () => {
    expect(modeSupportsFavoriteToggle("local")).toBe(true);
    expect(modeSupportsFavoriteToggle("e621")).toBe(true);
    expect(modeSupportsFavoriteToggle("inkbunny")).toBe(false);
    expect(modeSupportsFavoriteToggle("weasyl")).toBe(false);
  });
});

describe("modeSupportsPools", () => {
  it("matches e621-family, Furbooru, Inkbunny, and Federated", () => {
    expect(modeSupportsPools("e621")).toBe(true);
    expect(modeSupportsPools("blep")).toBe(true);
    expect(modeSupportsPools("floofgens")).toBe(true);
    expect(modeSupportsPools("furbooru")).toBe(true);
    expect(modeSupportsPools("inkbunny")).toBe(true);
    expect(modeSupportsPools("unified")).toBe(true);
    expect(isE621FamilyMode("unified")).toBe(false);
    expect(isE621FamilyMode("inkbunny")).toBe(false);
    expect(isE621FamilyMode("furbooru")).toBe(false);
    const blocked: SiteMode[] = [
      "furaffinity",
      "weasyl",
      "itaku",
      "sofurry",
      "local",
      "tailspace",
      "news",
    ];
    for (const mode of blocked) {
      expect(modeSupportsPools(mode)).toBe(false);
      expect(isE621FamilyMode(mode)).toBe(false);
    }
  });
});

describe("modeSupportsSuggester", () => {
  it("allows all modes except dedicated chrome", () => {
    const modes: SiteMode[] = [
      "e621",
      "blep",
      "floofgens",
      "furbooru",
      "inkbunny",
      "furaffinity",
      "weasyl",
      "itaku",
      "sofurry",
      "local",
      "unified",
    ];
    for (const mode of modes) {
      expect(modeSupportsSuggester(mode)).toBe(true);
      expect(modeSupportsFavoriteAnalyzer(mode)).toBe(true);
      expect(modeSupportsDiscoveryTools(mode)).toBe(true);
    }
    expect(modeSupportsSuggester("tailspace")).toBe(false);
    expect(modeSupportsFavoriteAnalyzer("tailspace")).toBe(false);
    expect(modeSupportsDiscoveryTools("tailspace")).toBe(false);
    expect(modeSupportsSuggester("news")).toBe(false);
    expect(modeSupportsFavoriteAnalyzer("news")).toBe(false);
    expect(modeSupportsDiscoveryTools("news")).toBe(false);
    expect(isDedicatedChromeMode("tailspace")).toBe(true);
    expect(isDedicatedChromeMode("news")).toBe(true);
    expect(isDedicatedChromeMode("e621")).toBe(false);
  });
});

describe("modeSupportsOtherUserFavorites", () => {
  it("is true only for public-fav modes", () => {
    expect(modeSupportsOtherUserFavorites("e621")).toBe(true);
    expect(modeSupportsOtherUserFavorites("blep")).toBe(true);
    expect(modeSupportsOtherUserFavorites("floofgens")).toBe(true);
    expect(modeSupportsOtherUserFavorites("furaffinity")).toBe(true);
    expect(modeSupportsOtherUserFavorites("sofurry")).toBe(true);
    expect(modeSupportsOtherUserFavorites("furbooru")).toBe(false);
    expect(modeSupportsOtherUserFavorites("unified")).toBe(false);
    expect(modeSupportsOtherUserFavorites("local")).toBe(false);
  });
});

describe("modeSupportsComments / postSupportsComments", () => {
  it("includes SoFurry and Weasyl modes", () => {
    expect(modeSupportsComments("sofurry")).toBe(true);
    expect(modeSupportsComments("weasyl")).toBe(true);
    expect(modeSupportsComments("furaffinity")).toBe(true);
    expect(modeSupportsComments("inkbunny")).toBe(false);
  });

  it("allows FA journals and SoFurry artwork only", () => {
    expect(
      postSupportsComments(
        { __meta: { originMode: "furaffinity", furaffinity: { kind: "journal" } } },
        "furaffinity",
      ),
    ).toBe(true);
    expect(
      postSupportsComments(
        { __meta: { originMode: "sofurry", sofurry: { type: "drawing" } } },
        "sofurry",
      ),
    ).toBe(true);
    expect(
      postSupportsComments(
        { __meta: { originMode: "sofurry", kind: "story", sofurry: { type: "shortstory" } } },
        "sofurry",
      ),
    ).toBe(false);
    expect(
      postSupportsComments(
        {
          __meta: { originMode: "sofurry", sofurry: { type: "music" } },
          tags: { meta: ["type:audio"] },
        },
        "sofurry",
      ),
    ).toBe(false);
  });
});
