import { describe, expect, it } from "vitest";
import { mapSearchTags } from "./api";

describe("mapSearchTags (Weasyl)", () => {
  it("maps following:me to inbox feed", () => {
    expect(mapSearchTags(["following:me"]).followingMe).toBe(true);
    expect(mapSearchTags(["watch:me"]).followingMe).toBe(true);
  });

  it("maps favs:me without following", () => {
    const mapped = mapSearchTags(["favs:me"]);
    expect(mapped.favsMe).toBe(true);
    expect(mapped.followingMe).toBe(false);
  });
});