import type {
  ArtistWatchE621Mode,
  ArtistWatchEntry,
  ArtistWatchModeCursor,
  ISettingsServiceState,
} from "./types";

type LegacyArtistWatchEntry = ArtistWatchEntry & {
  lastSeenPostId?: number | null;
  newestPostId?: number | null;
  newer?: number;
  checkedAt?: number | null;
};

const cursorFromLegacy = (raw: LegacyArtistWatchEntry): ArtistWatchModeCursor => ({
  lastSeenPostId: raw.lastSeenPostId ?? null,
  newestPostId: raw.newestPostId ?? null,
  newer: raw.newer ?? 0,
  checkedAt: raw.checkedAt ?? null,
});

const stripLegacy = (raw: LegacyArtistWatchEntry): void => {
  delete raw.lastSeenPostId;
  delete raw.newestPostId;
  delete raw.newer;
  delete raw.checkedAt;
};

/** configVersion 64 — per-host cursors (e621 / blep / floofgens ids are not comparable). */
export const migrateArtistWatchByMode = (state: ISettingsServiceState): void => {
  if (!state.artistWatchlist?.entries?.length) return;
  for (const entry of state.artistWatchlist.entries) {
    const raw = entry as LegacyArtistWatchEntry;
    if (!raw.byMode || typeof raw.byMode !== "object") {
      raw.byMode = {};
    }
    const byMode = raw.byMode as Partial<
      Record<ArtistWatchE621Mode, ArtistWatchModeCursor>
    >;
    const hadLegacy =
      raw.lastSeenPostId !== undefined ||
      raw.newestPostId !== undefined ||
      raw.newer !== undefined ||
      raw.checkedAt !== undefined;
    if (hadLegacy && !byMode.e621) {
      byMode.e621 = cursorFromLegacy(raw);
    }
    stripLegacy(raw);
  }
};