import { describe, expect, it } from "vitest";
import { rewriteMurrtubeM3u8 } from "./murrtubeM3u8Rewrite";

const ORIGIN = "https://pawdeck.example";
const PLAYLIST =
  "https://storage.murrtube.net/ca6/eb7e989c0a2db5f46c53d8efe6430f7c03ecc/index.m3u8";

describe("rewriteMurrtubeM3u8", () => {
  it("rewrites EXT-X-MAP init segment URIs", () => {
    const body = [
      "#EXTM3U",
      '#EXT-X-MAP:URI="low_c1d2d682-9bdb-4b5c-a949-625423af707b.m4s",BYTERANGE="1361@0"',
      "low_seg.m4s",
    ].join("\n");
    const out = rewriteMurrtubeM3u8(body, PLAYLIST, ORIGIN);
    expect(out).toContain(
      `URI="${ORIGIN}/api/murrtube/media?url=`,
    );
    expect(out).not.toContain('URI="low_c1d2d682');
    expect(out).toContain(
      encodeURIComponent(
        "https://storage.murrtube.net/ca6/eb7e989c0a2db5f46c53d8efe6430f7c03ecc/low_c1d2d682-9bdb-4b5c-a949-625423af707b.m4s",
      ),
    );
  });

  it("rewrites bare segment lines", () => {
    const body = "#EXTM3U\nlow_seg.m4s\n";
    const out = rewriteMurrtubeM3u8(body, PLAYLIST, ORIGIN);
    expect(out).toContain("/api/murrtube/media?url=");
  });
});