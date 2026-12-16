import { describe, expect, it } from "vitest";
import {
  describeDownloadProxyFailure,
  feedMediaUrl,
  isE621FamilyCdnUrl,
} from "./mediaProxy";

describe("feedMediaUrl", () => {
  it("keeps e621 static CDN direct", () => {
    const u = "https://static1.e621.net/data/sample/00/00/abc.jpg";
    expect(isE621FamilyCdnUrl(u)).toBe(true);
    expect(feedMediaUrl(u)).toBe(u);
  });

  it("proxies other origins", () => {
    const u = "https://d3sqhmchaby01.cloudfront.net/123-thumbnail.jpg";
    expect(feedMediaUrl(u)).toContain("/api/download?url=");
  });

  it("unwraps proxied e621 URLs to direct CDN", () => {
    const direct = "https://static1.e621.net/data/preview/x.jpg";
    const proxied = `/api/download?url=${encodeURIComponent(direct)}`;
    expect(feedMediaUrl(proxied)).toBe(direct);
  });
});

describe("describeDownloadProxyFailure", () => {
  it("maps allowlist rejections to blocked", () => {
    expect(
      describeDownloadProxyFailure(400, JSON.stringify({ ok: false, message: "url not allowed" })),
    ).toMatchObject({
      kind: "blocked",
      message: "Media proxy blocked host (not allowlisted)",
    });
    expect(describeDownloadProxyFailure(400, "host not allowed").kind).toBe(
      "blocked",
    );
  });

  it("maps 5xx to network", () => {
    expect(
      describeDownloadProxyFailure(502, JSON.stringify({ ok: false, message: "too many redirects" })),
    ).toMatchObject({
      kind: "network",
      message: "Media proxy network error: too many redirects",
    });
  });
});
