import { describe, expect, it } from "vitest";
import { looksLikeSwf, postIsSwf, urlLooksLikeSwf } from "./flashPost";

describe("flashPost", () => {
  it("detects ext, mime, filename, and FA type", () => {
    expect(looksLikeSwf({ ext: "swf" })).toBe(true);
    expect(looksLikeSwf({ mime: "application/x-shockwave-flash" })).toBe(true);
    expect(looksLikeSwf({ fileName: "clip.SWF" })).toBe(true);
    expect(looksLikeSwf({ faType: "flash" })).toBe(true);
    expect(looksLikeSwf({ ext: "jpg" })).toBe(false);
  });

  it("reads URL path for swf", () => {
    expect(urlLooksLikeSwf("https://cdn.example/foo/bar.swf?q=1")).toBe(true);
  });

  it("uses Inkbunny meta file hints on enhanced posts", () => {
    expect(
      postIsSwf({
        file: { ext: "", url: "https://inkbunny.net/file/1" },
        __meta: {
          inkbunny: {
            files: [{ mimetype: "application/x-shockwave-flash", file_name: "x.swf" }],
          },
        },
      }),
    ).toBe(true);
  });
});