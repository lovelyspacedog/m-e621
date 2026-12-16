import { describe, expect, it } from "vitest";
import {
  cookieByName,
  cookieHeader,
  normalizeDesktopToken,
  parseE621DesktopToken,
  parseInkbunnyDesktopToken,
} from "@/misc/util/desktopLogin";

describe("desktopLogin", () => {
  it("builds a cookie header from allowlisted pairs", () => {
    expect(
      cookieHeader([
        { name: "a", value: "ay" },
        { name: "b", value: "bee" },
      ]),
    ).toBe("a=ay; b=bee");
    expect(cookieByName([{ name: "A", value: "ay" }], "a")).toBe("ay");
    expect(cookieByName([], "a")).toBe("");
  });

  it("normalizes an Itaku token", () => {
    expect(normalizeDesktopToken('Token abc')).toBe("abc");
    expect(normalizeDesktopToken('"abc"')).toBe("abc");
    expect(normalizeDesktopToken("")).toBe("");
  });

  it("parses Inkbunny desktop status JSON", () => {
    expect(parseInkbunnyDesktopToken(JSON.stringify({ username: "artist" }))).toEqual({
      username: "artist",
    });
    expect(parseInkbunnyDesktopToken(JSON.stringify({ username: "guest" }))).toBeNull();
  });

  it("parses e621 desktop API credentials JSON", () => {
    const raw = JSON.stringify({ username: "artist", apiKey: "a".repeat(24) });
    expect(parseE621DesktopToken(raw)).toEqual({
      username: "artist",
      apiKey: "a".repeat(24),
    });
    expect(parseE621DesktopToken(JSON.stringify({ username: "x", apiKey: "short" }))).toBeNull();
  });
});
