import { isCreatorCategory } from "@/misc/util/siteLabels";
import { isE621FamilyMode } from "@/misc/util/siteCapabilities";
import {
  collapseFederatedDuplicates,
  type DupCollapsePost,
} from "@/misc/util/federatedDuplicates";
import type { FluffleResult } from "@/misc/util/fluffleSearch";
import type {
  ArtistWatchCrossMode,
  ArtistWatchE621Mode,
  ArtistWatchEntry,
  ArtistWatchMode,
  SiteMode,
} from "@/services/types";

/** Every host with independent artist-watch cursors. */
export const ARTIST_WATCH_E621_MODES: readonly ArtistWatchE621Mode[] = [
  "e621",
  "blep",
  "floofgens",
];

export const ARTIST_WATCH_CROSS_MODES: readonly ArtistWatchCrossMode[] = [
  "furaffinity",
  "inkbunny",
  "itaku",
];

export const ARTIST_WATCH_MODES: readonly ArtistWatchMode[] = [
  ...ARTIST_WATCH_E621_MODES,
  ...ARTIST_WATCH_CROSS_MODES,
];

const CROSS_SITE_MODES = new Set<string>(ARTIST_WATCH_CROSS_MODES);

/** Tag menu: artist/director chips on supported gallery posts (incl. Federated child origin). */
export const artistWatchMenuVisible = (
  category: string | undefined,
  activeMode: SiteMode,
  postOrigin?: SiteMode | null,
): boolean => {
  if (!isCreatorCategory(category)) return false;
  if (isE621FamilyMode(activeMode)) return true;
  if (postOrigin && isE621FamilyMode(postOrigin)) return true;
  const origin = postOrigin ?? activeMode;
  return CROSS_SITE_MODES.has(origin);
};

export const asArtistWatchMode = (mode: SiteMode): ArtistWatchMode | null => {
  if (mode === "e621" || mode === "blep" || mode === "floofgens") return mode;
  if (mode === "furaffinity" || mode === "inkbunny" || mode === "itaku") {
    return mode;
  }
  return null;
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

/** Preferred site when opening a watch row from Home or a post chip. */
export const artistWatchOpenMode = (
  active: SiteMode,
  postOrigin?: SiteMode | null,
): ArtistWatchMode => {
  const fromPost = postOrigin ? asArtistWatchMode(postOrigin) : null;
  if (fromPost) return fromPost;
  return asArtistWatchMode(active) ?? "e621";
};

export const artistWatchOriginForPost = (
  activeMode: SiteMode,
  postOrigin?: SiteMode | null,
): ArtistWatchMode | null => {
  const fromPost = postOrigin ? asArtistWatchMode(postOrigin) : null;
  if (fromPost) return fromPost;
  return asArtistWatchMode(activeMode);
};

export const artistWatchModeLabel = (mode: ArtistWatchMode): string => {
  switch (mode) {
    case "furaffinity":
      return "FA";
    case "inkbunny":
      return "IB";
    case "itaku":
      return "Itaku";
    default:
      return mode;
  }
};

const coercePostId = (raw: unknown): number | null => {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

/** Normalize id list from worker / Comlink (numbers or numeric strings). */
export const artistWatchPostIds = (
  posts: readonly { id?: unknown }[],
): number[] =>
  posts
    .map((p) => coercePostId(p?.id))
    .filter((id): id is number => id != null && id > 0);

/** Per-origin artist watch: first check seeds the cursor; later checks count higher ids. */
export const artistWatchDelta = (
  postIds: number[],
  lastSeenPostId: number | null,
): { newer: number; newest: number; seeded: boolean } => {
  const ids = postIds
    .map((id) => coercePostId(id))
    .filter((id): id is number => id != null && id > 0);
  const newest = ids.length ? Math.max(...ids) : lastSeenPostId ?? 0;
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
    .replace(/^user(?:name)?:/i, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

/** Spaces for FA / Inkbunny username metatags. */
export const artistWatchUsernameQuery = (normalized: string): string =>
  normalized.replace(/_/g, " ").trim();

/**
 * e621 / blep / Floofgens search tags for an artist (category tag name only —
 * no `artist:` metatag; Booru APIs treat that prefix as a literal tag).
 */
export const artistWatchSearchTags = (rawName: string): string[] => {
  const name = normalizeArtistWatchName(rawName);
  return name ? [name, "order:id_desc"] : ["order:id_desc"];
};

export const artistWatchSearchRawNameForMode = (
  entry: ArtistWatchEntry,
  mode: ArtistWatchMode,
): string => entry.searchNames?.[mode] || entry.name;

export const mergeArtistWatchSearchNames = (
  entry: ArtistWatchEntry,
  aliases: Partial<Record<ArtistWatchMode, string>>,
): void => {
  if (!Object.keys(aliases).length) return;
  if (!entry.searchNames || typeof entry.searchNames !== "object") {
    entry.searchNames = {};
  }
  for (const mode of ARTIST_WATCH_MODES) {
    const raw = aliases[mode];
    if (!raw) continue;
    const key = normalizeArtistWatchName(raw);
    if (key && key !== entry.name) {
      entry.searchNames[mode] = key;
    }
  }
};

/** Map Fluffle platform labels to artist-watch origins. */
export const flufflePlatformToArtistWatchMode = (
  platform: string,
): ArtistWatchMode | null => {
  const p = String(platform || "").toLowerCase();
  if (p.includes("e621")) return "e621";
  if (p.includes("blep")) return "blep";
  if (p.includes("floofgens") || p.includes("e6ai")) return "floofgens";
  if (p.includes("fur affinity") || p === "fa" || p.includes("furaffinity")) {
    return "furaffinity";
  }
  if (p.includes("inkbunny")) return "inkbunny";
  if (p.includes("itaku")) return "itaku";
  return null;
};

export const artistWatchAliasesFromFluffle = (
  hits: readonly FluffleResult[],
): Partial<Record<ArtistWatchMode, string>> => {
  const out: Partial<Record<ArtistWatchMode, string>> = {};
  for (const hit of hits) {
    const mode = flufflePlatformToArtistWatchMode(hit.platform);
    if (!mode) continue;
    const author = hit.authors?.[0]?.name?.trim();
    if (author) out[mode] = author;
  }
  return out;
};

export const artistWatchSearchTagsForMode = (
  mode: ArtistWatchMode,
  rawName: string,
): string[] => {
  const name = normalizeArtistWatchName(rawName);
  if (isE621FamilyMode(mode)) {
    return artistWatchSearchTags(rawName);
  }
  const user = artistWatchUsernameQuery(name);
  switch (mode) {
    case "furaffinity":
      return user ? [`artist:${user}`, "order:id_desc"] : ["order:id_desc"];
    case "inkbunny":
      return user ? [`username:${user}`, "order:newest"] : ["order:newest"];
    case "itaku":
      return user ? [`artist:${user}`, "order:newest"] : ["order:newest"];
    default:
      return artistWatchSearchTags(rawName);
  }
};

/** Route query value for Posts → artist feed on a given origin. */
export const artistWatchPostsQuery = (rawName: string): string =>
  artistWatchSearchTags(rawName).join(" ");

export const artistWatchPostsQueryForMode = (
  mode: ArtistWatchMode,
  rawName: string,
): string => artistWatchSearchTagsForMode(mode, rawName).join(" ");

export const artistWatchNewerForMode = (
  entry: ArtistWatchEntry,
  mode: ArtistWatchMode,
): number => Math.max(0, entry.byMode?.[mode]?.newer ?? 0);

export const sumArtistWatchNewer = (entry: ArtistWatchEntry): number =>
  ARTIST_WATCH_MODES.reduce(
    (total, mode) => total + artistWatchNewerForMode(entry, mode),
    0,
  );

export const artistWatchModesWithNewer = (
  entry: ArtistWatchEntry,
): ArtistWatchMode[] =>
  ARTIST_WATCH_MODES.filter((mode) => artistWatchNewerForMode(entry, mode) > 0);

const emptyArtistWatchCursor = (): import("@/services/types").ArtistWatchModeCursor => ({
  lastSeenPostId: null,
  newestPostId: null,
  newer: 0,
  checkedAt: null,
});

/**
 * Apply e621-family checks with Federated-style duplicate collapse so the same
 * md5 across blep/e621/floofgens only increments +N on the winning origin.
 */
export const artistWatchApplyE621FamilyDeduped = (
  entry: ArtistWatchEntry,
  postsByMode: Partial<Record<ArtistWatchE621Mode, DupCollapsePost[]>>,
): void => {
  if (!entry.byMode || typeof entry.byMode !== "object") {
    entry.byMode = {};
  }
  const snapshots: Record<ArtistWatchE621Mode, number | null> = {
    e621: entry.byMode.e621?.lastSeenPostId ?? null,
    blep: entry.byMode.blep?.lastSeenPostId ?? null,
    floofgens: entry.byMode.floofgens?.lastSeenPostId ?? null,
  };

  for (const mode of ARTIST_WATCH_E621_MODES) {
    const posts = postsByMode[mode] || [];
    const ids = artistWatchPostIds(posts);
    const before = snapshots[mode];
    const delta = artistWatchDelta(ids, before);
    const cursor =
      entry.byMode[mode] ?? (entry.byMode[mode] = emptyArtistWatchCursor());
    if (delta.seeded && delta.newest > 0) {
      cursor.lastSeenPostId = delta.newest;
    }
    if (delta.newest > 0) cursor.newestPostId = delta.newest;
    cursor.checkedAt = Date.now();
    cursor.newer = 0;
  }

  const newPosts: DupCollapsePost[] = [];
  for (const mode of ARTIST_WATCH_E621_MODES) {
    const last = snapshots[mode];
    if (last == null || last <= 0) continue;
    for (const post of postsByMode[mode] || []) {
      if (post.id > last) {
        newPosts.push({
          ...post,
          __meta: { ...post.__meta, originMode: mode },
        });
      }
    }
  }
  if (!newPosts.length) return;

  const { posts: collapsed } = collapseFederatedDuplicates(newPosts);
  const newerByMode: Record<ArtistWatchE621Mode, number> = {
    e621: 0,
    blep: 0,
    floofgens: 0,
  };
  for (const post of collapsed) {
    const mode = post.__meta?.originMode as ArtistWatchE621Mode | undefined;
    if (mode && (ARTIST_WATCH_E621_MODES as readonly string[]).includes(mode)) {
      newerByMode[mode] += 1;
    }
  }
  for (const mode of ARTIST_WATCH_E621_MODES) {
    const before = snapshots[mode];
    const cursor = entry.byMode[mode];
    if (!cursor || before == null || before <= 0) continue;
    cursor.newer = newerByMode[mode];
  }
};