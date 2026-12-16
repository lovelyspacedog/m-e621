import { describe, expect, it } from "vitest";
import {
  mergePoolSeriesSeeds,
  poolSeriesRowFromWatchedComic,
  poolSeriesListOrigins,
} from "./poolSeriesSuggesterFederated";

describe("poolSeriesSuggesterFederated", () => {
  it("lists federated pool-list origins", () => {
    expect(poolSeriesListOrigins()).toEqual([
      "e621",
      "blep",
      "floofgens",
      "furbooru",
    ]);
  });

  it("merges favorites with comic and watch titles without dupes", () => {
    const seeds = mergePoolSeriesSeeds({
      favoriteCounts: { artist: { fluffy: 5 }, character: {} },
      favoriteLimit: 4,
      watchedComics: [{ id: 1, name: "artist_comic", watchedAt: 1 }],
      watchedPoolTitles: ["Fluffy Saga", "fluffy"],
      totalLimit: 8,
    });
    const names = seeds.map((s) => s.name.toLowerCase());
    expect(names).toContain("fluffy");
    expect(names).toContain("artist comic");
    expect(names).toContain("fluffy saga");
    expect(new Set(names).size).toBe(names.length);
  });

  it("maps watched comic to tailspace row", () => {
    const row = poolSeriesRowFromWatchedComic(
      { id: 9, name: "my_comic", watchedAt: 2 },
      { displayName: "My Comic", pageCount: 42 },
    );
    expect(row.origin).toBe("tailspace");
    expect(row.comicName).toBe("my_comic");
    expect(row.postCount).toBe(42);
    expect(row.watched).toBe(true);
  });
});