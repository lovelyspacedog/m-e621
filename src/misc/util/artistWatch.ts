import { isCreatorCategory } from "@/misc/util/siteLabels";
import { isE621FamilyMode } from "@/misc/util/siteCapabilities";
import type { ArtistWatchE621Mode, SiteMode } from "@/services/types";

/** Tag menu: artist/director chips on e621-family posts (incl. Federated child origin). */
export const artistWatchMenuVisible = (
  category: string | undefined,
  activeMode: SiteMode,
  postOrigin?: SiteMode | null,
): boolean => {
  if (!isCreatorCategory(category)) return false;
  if (isE621FamilyMode(activeMode)) return true;
  if (postOrigin && isE621FamilyMode(postOrigin)) return true;
  return false;
};

const asArtistWatchE621Mode = (
  mode: SiteMode,
): ArtistWatchE621Mode | null => {
  if (mode === "e621" || mode === "blep" || mode === "floofgens") return mode;
  return null;
};

export const artistWatchE621Mode = (
  active: SiteMode,
  postOrigin?: SiteMode | null,
): ArtistWatchE621Mode => {
  const fromPost = postOrigin ? asArtistWatchE621Mode(postOrigin) : null;
  if (fromPost) return fromPost;
  return asArtistWatchE621Mode(active) ?? "e621";
};

export const artistWatchOriginForPost = (
  activeMode: SiteMode,
  postOrigin?: SiteMode | null,
): ArtistWatchE621Mode | null => {
  const fromPost = postOrigin ? asArtistWatchE621Mode(postOrigin) : null;
  if (fromPost) return fromPost;
  return asArtistWatchE621Mode(activeMode);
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
