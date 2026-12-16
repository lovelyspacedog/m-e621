import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { custom } from "./index";

describe("e621 favorites routing", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls e621 favorites.json directly for e621 base URL", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    await custom.posts.favorite({
      postId: 42,
      auth: { login: "u", api_key: "k" },
      proxyUrl: "/api/",
      baseUrl: "https://e621.net/",
      mode: "e621",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("e621.net/favorites.json");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      Authorization: expect.stringContaining("Basic"),
    });
  });

  it("falls back to same-origin proxy when direct fetch throws", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    await custom.posts.favorite({
      postId: 7,
      auth: { login: "u", api_key: "k" },
      proxyUrl: "/api/",
      baseUrl: "https://e926.net/",
      mode: "e621",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]![0])).toMatch(/\/api\/favorites$/);
  });
});