import { artistWatchE621Mode } from "@/misc/util/artistWatch";
import { runStaleSavedSearchWakeChecks } from "@/misc/util/runStaleSavedSearchWake";
import {
  useArtistWatchStore,
  useDiscoveryStore,
  useSavedSearchStore,
} from "@/services";
import { useSiteModeStore } from "@/services/SiteModeStore";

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
  const siteMode = useSiteModeStore();
  const watchMode = artistWatchE621Mode(siteMode.activeMode, null);

  let savedWake = 0;
  for (const entry of savedSearches.entries) {
    if (entry.news) continue;
    savedWake += discovery.newCountFor(entry.id);
  }

  let artist = 0;
  for (const entry of artistWatch.entries) {
    artist += artistWatch.newerFor(entry, watchMode);
  }

  const lines: string[] = [];
  if (savedWake > 0) lines.push(`Saved searches: +${savedWake}`);
  if (artist > 0) lines.push(`Artist watch: +${artist}`);
  const total = savedWake + artist;
  return {
    total,
    lines,
    text: lines.length ? lines.join("\n") : "No new updates",
  };
};

/** Tray “Check now”: refresh stale wake cursors, then summarize badges. */
export const runTrayWakeCheck = async (): Promise<TrayWakeDigest> => {
  await runStaleSavedSearchWakeChecks();
  return readTrayWakeDigest();
};