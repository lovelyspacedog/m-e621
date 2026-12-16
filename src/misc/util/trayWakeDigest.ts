import { sumArtistWatchNewer } from "@/misc/util/artistWatch";
import { runStaleSavedSearchWakeChecks } from "@/misc/util/runStaleSavedSearchWake";
import { refreshWatchedTrayBadges } from "@/misc/util/watchedTrayRefresh";
import {
  useArtistWatchStore,
  useDiscoveryStore,
  useMainStore,
  useSavedSearchStore,
} from "@/services";

export type TrayWakeDigest = {
  total: number;
  lines: string[];
  text: string;
};

/** Read badge totals already in Pinia (no network). */
export const readTrayWakeDigest = (): TrayWakeDigest => {
  const discovery = useDiscoveryStore();
  const savedSearches = useSavedSearchStore();
  const artistWatch = useArtistWatchStore();

  let savedWake = 0;
  for (const entry of savedSearches.entries) {
    if (entry.news) continue;
    savedWake += discovery.newCountFor(entry.id);
  }

  let artist = 0;
  for (const entry of artistWatch.entries) {
    artist += sumArtistWatchNewer(entry);
  }

  const lines: string[] = [];
  if (savedWake > 0) lines.push(`Saved searches: +${savedWake}`);
  if (artist > 0) lines.push(`Artist watch: +${artist}`);
  const main = useMainStore();
  const watched = main.discovery.watchedTray;
  const watchedNew =
    (watched?.poolsNew ?? 0) +
    (watched?.comicsNew ?? 0) +
    (watched?.u18New ?? 0);
  if (watchedNew > 0) {
    lines.push(`Watched pools/comics/threads: +${watchedNew}`);
  }
  const total = savedWake + artist + watchedNew;
  return {
    total,
    lines,
    text: lines.length ? lines.join("\n") : "No new updates",
  };
};

/** Tray “Check now”: refresh stale wake cursors, then summarize badges. */
export const runTrayWakeCheck = async (): Promise<TrayWakeDigest> => {
  await runStaleSavedSearchWakeChecks();
  await refreshWatchedTrayBadges();
  return readTrayWakeDigest();
};