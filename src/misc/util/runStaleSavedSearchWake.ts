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
import { authFromAccount, buildUnifiedFetchArgs } from "@/misc/util/postOrigin";
import { ensureSiteProfile } from "@/services/siteProfiles";
import { plainWorkerArgs } from "@/misc/util/workerTransfer";
import { getApiService } from "@/worker/services";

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
                const mode = siteMode.activeMode;
                const profile = ensureSiteProfile(main.$state, mode);
                return api.getPosts(
                  plainWorkerArgs({
                    page: 1,
                    limit: 24,
                    tags: [...entry.tags],
                    blacklist: profile.blacklist?.tags || [],
                    blacklistMode: profile.blacklist?.mode || BlacklistMode.blur,
                    auth: authFromAccount(mode, profile.account),
                    userId: account.userId ?? null,
                    baseUrl: profile.baseUrl || urlStore.e621Url,
                    mode,
                    sfwOnly: postsStore.sfwOnly,
                    mergeSlot: "side" as const,
                    ...(mode === "unified"
                      ? { unified: buildUnifiedFetchArgs(main.$state) }
                      : {}),
                  }),
                );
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