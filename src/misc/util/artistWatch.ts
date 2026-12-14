import type { ArtistWatchE621Mode, SiteMode } from "@/services/types";

export const artistWatchE621Mode = (active: SiteMode): ArtistWatchE621Mode => {
  if (active === "blep" || active === "floofgens" || active === "e621") {
    return active;
  }
  return "e621";
};

/** e621-family artist watch: first check seeds the cursor; later checks count higher ids. */
export const artistWatchDelta = (
  postIds: number[],
  lastSeenPostId: number | null,
): { newer: number; newest: number; seeded: boolean } => {
  const ids = postIds.filter((id) => Number.isFinite(id) && id > 0);
  const newest = ids.length ? Math.max(...ids) : lastSeenPostId || 0;
  if (lastSeenPostId == null || lastSeenPostId <= 0) {
    return { newer: 0, newest, seeded: true };
  }
  return {
    newer: ids.filter((id) => id > lastSeenPostId).length,
    newest,
    seeded: false,
  };
};

export const normalizeArtistWatchName = (raw: string): string =>
  raw
    .trim()
    .replace(/^artist:/i, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
