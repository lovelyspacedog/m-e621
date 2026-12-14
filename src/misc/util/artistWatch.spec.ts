import { describe, expect, it } from "vitest";
import { artistWatchDelta, normalizeArtistWatchName } from "./artistWatch";

describe("artistWatch", () => {
  it("normalizes artist tags", () => {
    expect(normalizeArtistWatchName(" Artist:Cool Name ")).toBe("cool_name");
  });

  it("seeds on the first check and counts later ids", () => {
    const first = artistWatchDelta([10, 12], null);
    expect(first.seeded).toBe(true);
    expect(first.newer).toBe(0);
    const next = artistWatchDelta([12, 15, 16], first.newest);
    expect(next.newer).toBe(2);
    expect(next.newest).toBe(16);
  });
});
