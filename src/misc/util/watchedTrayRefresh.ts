import { authFromAccount } from "@/misc/util/postOrigin";
import { ensureSiteProfile } from "@/services/siteProfiles";
import { useMainStore } from "@/services/state";
import { newPostCountFor } from "@/services/WatchedPoolsStore";
import { SITE_MODE_URLS, type PoolOriginMode } from "@/services/types";
import { getThread } from "@/worker/u18chan/api";
import * as tailspace from "@/worker/tailspace/api";
import { getApiService } from "@/worker/services";
import { toRaw } from "vue";

const POOL_ORIGINS: PoolOriginMode[] = [
  "e621",
  "blep",
  "floofgens",
  "furbooru",
  "inkbunny",
];

const WATCHED_POOL_LIMIT = 6;
const WATCHED_COMIC_LIMIT = 4;
const WATCHED_U18_LIMIT = 4;

/** Refresh `discovery.watchedTray` +N totals for tray digest (best-effort network). */
export const refreshWatchedTrayBadges = async (): Promise<void> => {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  const main = useMainStore();
  if (!main.discovery.watchedTray) {
    main.discovery.watchedTray = { poolsNew: 0, comicsNew: 0, u18New: 0 };
  }
  let poolsNew = 0;
  let comicsNew = 0;
  let u18New = 0;

  const poolEntries = (main.watchedPools?.entries || []).slice(
    0,
    WATCHED_POOL_LIMIT,
  );
  const comicEntries = (main.watchedComics?.entries || []).slice(
    0,
    WATCHED_COMIC_LIMIT,
  );
  const u18Entries = (main.watchedU18chan?.entries || []).slice(
    0,
    WATCHED_U18_LIMIT,
  );

  const api = await getApiService();

  for (const entry of poolEntries) {
    if (!POOL_ORIGINS.includes(entry.originMode)) continue;
    try {
      const profile = ensureSiteProfile(main.$state, entry.originMode);
      const pool = await api.getPool(
        toRaw({
          id: entry.id,
          mode: entry.originMode,
          baseUrl: profile.baseUrl || SITE_MODE_URLS[entry.originMode],
          auth: toRaw(authFromAccount(entry.originMode, profile.account)),
        }),
      );
      const postCount = Number(
        (pool as { post_count?: number })?.post_count ??
          (pool as { posts?: unknown[] })?.posts?.length ??
          0,
      );
      const updatedAt = (pool as { updated_at?: Date | string })?.updated_at;
      poolsNew += newPostCountFor(entry, postCount, updatedAt ?? null);
    } catch {
      /* per pool */
    }
  }

  for (const entry of comicEntries) {
    try {
      const comic = await tailspace.getComic(entry.name);
      const pageCount = comic.numberOfPages ?? comic.pages?.length ?? 0;
      comicsNew += newPostCountFor(
        entry.lastSeenPageCount != null
          ? {
              lastSeenPostCount: entry.lastSeenPageCount,
              lastSeenUpdatedAt: entry.lastSeenUpdatedAt,
            }
          : undefined,
        pageCount,
        null,
      );
    } catch {
      /* per comic */
    }
  }

  for (const entry of u18Entries) {
    if (entry.lastSeenPostCount == null) continue;
    try {
      const thread = await getThread(
        entry.liveBoard,
        entry.topicId,
        entry.indexBoard,
      );
      u18New += newPostCountFor(entry, thread.posts.length);
    } catch {
      /* per thread */
    }
  }

  main.discovery.watchedTray = {
    poolsNew,
    comicsNew,
    u18New,
    checkedAt: Date.now(),
  };
};