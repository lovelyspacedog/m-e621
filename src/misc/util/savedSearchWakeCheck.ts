import {
  countNewerThanCursor,
  type PostCursorLike,
} from "@/misc/util/discoveryTools";
import {
  filterPostsForWakeRules,
  type WakeRulePost,
} from "@/misc/util/savedSearchWakeRules";
import type { SavedSearchWakeCursor } from "@/services/DiscoveryStore";
import type {
  FavoriteTagEntry,
  SavedSearchWakeRules,
  SiteMode,
} from "@/services/types";

export type SavedSearchWakeCheckResult = {
  newer: number;
  newestKey: string | null;
  newestCreatedMs: number | null;
};

export type SavedSearchWakeCheckArgs = {
  mode: SiteMode;
  cursor: SavedSearchWakeCursor | undefined;
  /** Remote gallery modes. */
  fetchRemote?: () => Promise<{ posts: PostCursorLike[] }>;
  /** Local mode page fetch. */
  fetchLocal?: () => Promise<{ posts: PostCursorLike[] }>;
  rules?: SavedSearchWakeRules;
  favoriteTags?: FavoriteTagEntry[];
};

/**
 * Fetch page 1 for a saved search and count posts newer than the wake cursor.
 */
export const checkSavedSearchWake = async (
  args: SavedSearchWakeCheckArgs,
): Promise<SavedSearchWakeCheckResult> => {
  const raw =
    args.mode === "local"
      ? ((await args.fetchLocal?.())?.posts ?? [])
      : ((await args.fetchRemote?.())?.posts ?? []);
  const posts = filterPostsForWakeRules(raw as WakeRulePost[], args.rules, {
    mode: args.mode,
    favoriteTags: args.favoriteTags || [],
  });
  return countNewerThanCursor(posts, args.cursor);
};

/** Stale if never checked or older than this. */
export const WAKE_CHECK_STALE_MS = 15 * 60 * 1000;

/** Cap background sidebar sweeps so we do not hammer adapters. */
export const WAKE_SIDEBAR_CHECK_LIMIT = 12;

/** Shared stale check for saved-search wake and feed-seen cursors. */
export type WakeStaleCursor = {
  checkedAt?: number;
  lastOpenedAt?: number;
};

export const wakeCursorIsStale = (
  cursor: WakeStaleCursor | undefined,
  now = Date.now(),
): boolean => {
  if (!cursor?.checkedAt) return true;
  return now - cursor.checkedAt >= WAKE_CHECK_STALE_MS;
};
