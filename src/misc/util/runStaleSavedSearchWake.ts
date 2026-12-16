import { wakeCheckArgsFromMain } from "@/misc/util/savedSearchWakeContext";
import { checkSavedSearchWake, WAKE_SIDEBAR_CHECK_LIMIT, wakeCursorIsStale } from "@/misc/util/savedSearchWakeCheck";
import {
  useAccountStore,
  useDiscoveryStore,
  useMainStore,
  usePostsStore,
  useSavedSearchStore,
  useUrlStore,
} from "@/services";
import { useSiteModeStore } from "@/services/SiteModeStore";
import { BlacklistMode } from "@/services/types";
import { getApiService } from "@/worker/services";
import { toRaw } from "vue";

/** Background saved-search wake refresh (sidebar + tray). */
export const runStaleSavedSearchWakeChecks = async (opts?: {
  cancelled?: () => boolean;
}): Promise<number> => {
  const siteMode = useSiteModeStore();
  if (siteMode.isNews) return 0;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return 0;

  const savedSearches = useSavedSearchStore();
  const discovery = useDiscoveryStore();
  const account = useAccountStore();
  const urlStore = useUrlStore();
  const postsStore = usePostsStore();
  const main = useMainStore();

  const gallery = savedSearches.entries.filter((e) => !e.news);
  const stale = gallery
    .filter((e) => wakeCursorIsStale(discovery.getWakeCursor(e.id)))
    .slice(0, WAKE_SIDEBAR_CHECK_LIMIT);

  let checked = 0;
  for (const entry of stale) {
    if (opts?.cancelled?.()) return checked;
    try {
      const cursor = discovery.getWakeCursor(entry.id);
      const counted = await checkSavedSearchWake({
        mode: siteMode.activeMode,
        cursor,
        ...wakeCheckArgsFromMain(main.$state, siteMode.activeMode),
        fetchLocal:
          siteMode.activeMode === "local"
            ? async () => {
                const { getLocalPostsPage } = await import(
                  "@/misc/util/localMedia"
                );
                return getLocalPostsPage(1, 24, entry.tags);
              }
            : undefined,
        fetchRemote:
          siteMode.activeMode !== "local"
            ? async () => {
                const api = await getApiService();
                return api.getPosts({
                  blacklistMode: BlacklistMode.blur,
                  blacklist: [],
                  limit: 24,
                  tags: entry.tags,
                  baseUrl: urlStore.e621Url,
                  mode: siteMode.activeMode,
                  page: 1,
                  auth: toRaw(account.auth),
                  userId: account.userId,
                  sfwOnly: postsStore.sfwOnly,
                  ...(siteMode.activeMode === "unified"
                    ? {
                        unified: toRaw(
                          (
                            await import("@/misc/util/postOrigin")
                          ).buildUnifiedFetchArgs(main.$state),
                        ),
                      }
                    : {}),
                });
              }
            : undefined,
      });
      if (opts?.cancelled?.()) return checked;
      discovery.recordWakeCheck(entry.id, counted);
      checked += 1;
    } catch {
      /* per-entry failure */
    }
  }
  return checked;
};