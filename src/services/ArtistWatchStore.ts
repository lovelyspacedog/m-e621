import { defineStore } from "pinia";
import { computed } from "vue";
import {
  artistWatchDelta,
  normalizeArtistWatchName,
} from "@/misc/util/artistWatch";
import { useMainStore } from "./state";
import type { ArtistWatchEntry } from "./types";

const ensure = (main: ReturnType<typeof useMainStore>) => {
  if (!main.artistWatchlist || !Array.isArray(main.artistWatchlist.entries)) {
    main.artistWatchlist = { entries: [] };
  }
};

export const useArtistWatchStore = defineStore("artist-watch", () => {
  const main = useMainStore();

  const entries = computed(() => main.artistWatchlist?.entries || []);

  const watch = (rawName: string): ArtistWatchEntry | null => {
    const name = normalizeArtistWatchName(rawName);
    if (!name) return null;
    ensure(main);
    const existing = main.artistWatchlist.entries.find((e) => e.name === name);
    if (existing) return existing;
    const entry: ArtistWatchEntry = {
      name,
      lastSeenPostId: null,
      newestPostId: null,
      newer: 0,
      checkedAt: null,
    };
    main.artistWatchlist.entries.push(entry);
    return entry;
  };

  const unwatch = (name: string) => {
    ensure(main);
    const key = normalizeArtistWatchName(name);
    main.artistWatchlist.entries = main.artistWatchlist.entries.filter(
      (e) => e.name !== key,
    );
  };

  const isWatched = (rawName: string) => {
    const name = normalizeArtistWatchName(rawName);
    return entries.value.some((e) => e.name === name);
  };

  const applyCheck = (name: string, postIds: number[]) => {
    ensure(main);
    const key = normalizeArtistWatchName(name);
    const entry = main.artistWatchlist.entries.find((e) => e.name === key);
    if (!entry) return;
    const delta = artistWatchDelta(postIds, entry.lastSeenPostId);
    if (delta.seeded) entry.lastSeenPostId = delta.newest || null;
    entry.newestPostId = delta.newest || null;
    entry.newer = delta.newer;
    entry.checkedAt = Date.now();
  };

  const markSeen = (name: string) => {
    ensure(main);
    const key = normalizeArtistWatchName(name);
    const entry = main.artistWatchlist.entries.find((e) => e.name === key);
    if (!entry) return;
    if (entry.newestPostId && entry.newestPostId > 0) {
      entry.lastSeenPostId = entry.newestPostId;
    }
    entry.newer = 0;
  };

  return {
    entries,
    watch,
    unwatch,
    isWatched,
    applyCheck,
    markSeen,
  };
});
