import { poolSearchSeeds, type RankedTag } from "@/misc/util/discoveryTools";
import { POOL_LIST_ORIGINS } from "@/misc/util/poolOrigin";
import type {
  PoolBrowseOrigin,
  PoolOriginMode,
  WatchedComicEntry,
} from "@/services/types";
import type { Pool } from "@/worker/api";

export type PoolSeriesSuggesterRow = {
  key: string;
  id: number;
  name: string;
  origin: PoolBrowseOrigin;
  /** Tailspace slug for reader route. */
  comicName?: string;
  seed: string;
  postCount?: number;
  watched: boolean;
};

const WATCH_SEED_LABEL = "your watches";

const normalizeSeedName = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed;
};

/** Federated fan-out targets (sites with a pools list API). */
export const poolSeriesListOrigins = (): PoolOriginMode[] => [...POOL_LIST_ORIGINS];

/** Merge favorite-derived seeds with Tailspace comic slugs and watched pool titles. */
export const mergePoolSeriesSeeds = (args: {
  favoriteCounts: Parameters<typeof poolSearchSeeds>[0];
  favoriteLimit?: number;
  watchedComics: WatchedComicEntry[];
  watchedPoolTitles: string[];
  totalLimit?: number;
}): RankedTag[] => {
  const {
    favoriteCounts,
    favoriteLimit = 6,
    watchedComics,
    watchedPoolTitles,
    totalLimit = 8,
  } = args;

  const fromFavorites = poolSearchSeeds(favoriteCounts, favoriteLimit);
  const seen = new Set<string>();
  const out: RankedTag[] = [];

  const push = (name: string, category: string) => {
    const n = normalizeSeedName(name);
    if (!n) return;
    const key = n.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name: n, count: 1, category });
  };

  for (const row of fromFavorites) push(row.name, row.category);
  for (const comic of watchedComics) {
    push(comic.name.replace(/_/g, " "), "comic");
  }
  for (const title of watchedPoolTitles) push(title, "watch");

  return out.slice(0, totalLimit);
};

export const poolSeriesRowFromPool = (
  pool: Pool,
  origin: PoolOriginMode,
  seed: string,
  watched: boolean,
): PoolSeriesSuggesterRow => ({
  key: `${origin}:${pool.id}`,
  id: pool.id,
  name: pool.name || `Pool ${pool.id}`,
  origin,
  seed,
  postCount: pool.post_count,
  watched,
});

export const poolSeriesRowFromWatchedComic = (
  entry: WatchedComicEntry,
  detail?: { displayName?: string; pageCount?: number },
): PoolSeriesSuggesterRow => {
  const title =
    (detail?.displayName || "").trim() || entry.name.replace(/_/g, " ");
  return {
    key: `tailspace:${entry.id}`,
    id: entry.id,
    name: title,
    origin: "tailspace",
    comicName: entry.name,
    seed: WATCH_SEED_LABEL,
    postCount: detail?.pageCount,
    watched: true,
  };
};

export const watchSeedLabel = () => WATCH_SEED_LABEL;