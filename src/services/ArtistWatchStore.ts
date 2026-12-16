import { defineStore } from "pinia";
import { computed } from "vue";
import {
  artistWatchApplyE621FamilyDeduped,
  artistWatchDelta,
  mergeArtistWatchSearchNames,
  normalizeArtistWatchName,
} from "@/misc/util/artistWatch";
import type { DupCollapsePost } from "@/misc/util/federatedDuplicates";
import { useMainStore } from "./state";
import type {
  ArtistWatchE621Mode,
  ArtistWatchEntry,
  ArtistWatchMode,
  ArtistWatchModeCursor,
} from "./types";

const emptyCursor = (): ArtistWatchModeCursor => ({
  lastSeenPostId: null,
  newestPostId: null,
  newer: 0,
  checkedAt: null,
});

const ensure = (main: ReturnType<typeof useMainStore>) => {
  if (!main.artistWatchlist || !Array.isArray(main.artistWatchlist.entries)) {
    main.artistWatchlist = { entries: [] };
  }
};

const ensureByMode = (entry: ArtistWatchEntry): void => {
  if (!entry.byMode || typeof entry.byMode !== "object") {
    entry.byMode = {};
  }
};

export const cursorFor = (
  entry: ArtistWatchEntry,
  mode: ArtistWatchMode,
): ArtistWatchModeCursor => {
  ensureByMode(entry);
  if (!entry.byMode[mode]) {
    entry.byMode[mode] = emptyCursor();
  }
  return entry.byMode[mode]!;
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
      byMode: {},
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

  const applyCheck = (
    name: string,
    mode: ArtistWatchMode,
    postIds: number[],
  ) => {
    ensure(main);
    const key = normalizeArtistWatchName(name);
    const entry = main.artistWatchlist.entries.find((e) => e.name === key);
    if (!entry) return;
    const state = cursorFor(entry, mode);
    const delta = artistWatchDelta(postIds, state.lastSeenPostId);
    const newestId = delta.newest > 0 ? delta.newest : null;
    if (delta.seeded && newestId != null) state.lastSeenPostId = newestId;
    if (newestId != null) state.newestPostId = newestId;
    state.newer = delta.newer;
    state.checkedAt = Date.now();
  };

  const markSeen = (name: string, mode: ArtistWatchMode) => {
    ensure(main);
    const key = normalizeArtistWatchName(name);
    const entry = main.artistWatchlist.entries.find((e) => e.name === key);
    if (!entry) return;
    const state = cursorFor(entry, mode);
    if (state.newestPostId && state.newestPostId > 0) {
      state.lastSeenPostId = state.newestPostId;
    }
    state.newer = 0;
  };

  const newerFor = (entry: ArtistWatchEntry, mode: ArtistWatchMode) =>
    cursorFor(entry, mode).newer;

  const mergeSearchNames = (
    entry: ArtistWatchEntry,
    aliases: Partial<Record<ArtistWatchMode, string>>,
  ) => mergeArtistWatchSearchNames(entry, aliases);

  const applyE621FamilyDeduped = (
    name: string,
    postsByMode: Partial<Record<ArtistWatchE621Mode, DupCollapsePost[]>>,
  ) => {
    ensure(main);
    const key = normalizeArtistWatchName(name);
    const entry = main.artistWatchlist.entries.find((e) => e.name === key);
    if (!entry) return;
    artistWatchApplyE621FamilyDeduped(entry, postsByMode);
  };

  return {
    entries,
    watch,
    unwatch,
    isWatched,
    applyCheck,
    markSeen,
    newerFor,
    cursorFor,
    mergeSearchNames,
    applyE621FamilyDeduped,
  };
});