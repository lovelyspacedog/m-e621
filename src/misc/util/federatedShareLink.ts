import { modeSupportsFollowing } from "@/misc/util/siteCapabilities";
import { createEmptySiteProfile } from "@/services/siteProfiles";
import type { ISettingsServiceState } from "@/services/types";
import {
  UNIFIED_CHILD_MODES,
  defaultUnifiedSites,
  type UnifiedChildMode,
  type UnifiedFeedSource,
  type UnifiedSites,
} from "@/services/types";
import type { LocationQuery, LocationQueryRaw, Router } from "vue-router";

export const FEDERATED_SHARE_FLAG = "fed";

export type FederatedShareLayout = {
  feedLayout?: "list" | "grid";
  fullWidthFeed?: boolean;
  compactCards?: boolean;
};

export type FederatedSharePayload = {
  sites: UnifiedSites;
  feedSource: UnifiedFeedSource;
  includeTailspaceComics: boolean;
  layout: FederatedShareLayout;
};

const isShareFlag = (raw: unknown) => raw === "1" || raw === "true";

const queryString = (raw: unknown): string => {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw.map(String).join(",");
  return "";
};

export const enabledSitesList = (sites: UnifiedSites): UnifiedChildMode[] =>
  UNIFIED_CHILD_MODES.filter((mode) => sites[mode]);

export const parseEnabledSitesParam = (raw: unknown): UnifiedSites | null => {
  const text = queryString(raw).trim();
  if (!text) return { ...defaultUnifiedSites() };
  const enabled = new Set(
    text
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
  const sites = { ...defaultUnifiedSites() };
  for (const mode of UNIFIED_CHILD_MODES) sites[mode] = false;
  let any = false;
  for (const mode of UNIFIED_CHILD_MODES) {
    if (enabled.has(mode)) {
      sites[mode] = true;
      any = true;
    }
  }
  return any ? sites : null;
};

export const isFederatedShareQuery = (query: LocationQuery): boolean =>
  isShareFlag(query[FEDERATED_SHARE_FLAG]);

export const parseFederatedShareQuery = (
  query: LocationQuery,
): FederatedSharePayload | null => {
  if (!isFederatedShareQuery(query)) return null;
  const sites = parseEnabledSitesParam(query.sites);
  if (!sites) return null;
  const srcRaw = queryString(query.src).toLowerCase();
  let feedSource: UnifiedFeedSource = srcRaw === "following" ? "following" : "search";
  if (
    feedSource === "following" &&
    !Object.entries(sites).some(
      ([mode, on]) => on && modeSupportsFollowing(mode as UnifiedChildMode),
    )
  ) {
    feedSource = "search";
  }
  const layout: FederatedShareLayout = {};
  if (queryString(query.grid) === "1") layout.feedLayout = "grid";
  if (queryString(query.wide) === "1") layout.fullWidthFeed = true;
  if (queryString(query.compact) === "1") layout.compactCards = true;
  const tcRaw = queryString(query.tc);
  const includeTailspaceComics = tcRaw === "0" ? false : true;
  return { sites, feedSource, includeTailspaceComics, layout };
};

export const federatedShareQueryFromState = (args: {
  sites: UnifiedSites;
  feedSource: UnifiedFeedSource;
  includeTailspaceComics: boolean;
  layout: FederatedShareLayout;
  tagsQuery?: string;
  page?: number;
}): LocationQueryRaw => {
  const query: LocationQueryRaw = { [FEDERATED_SHARE_FLAG]: "1" };
  const enabled = enabledSitesList(args.sites);
  if (enabled.length && enabled.length < UNIFIED_CHILD_MODES.length) {
    query.sites = enabled.join(",");
  } else if (enabled.length === UNIFIED_CHILD_MODES.length) {
    query.sites = enabled.join(",");
  }
  if (args.feedSource === "following") query.src = "following";
  if (args.layout.feedLayout === "grid") query.grid = "1";
  if (args.layout.fullWidthFeed) query.wide = "1";
  if (args.layout.compactCards) query.compact = "1";
  if (!args.includeTailspaceComics) query.tc = "0";
  const tags = args.tagsQuery?.trim();
  if (tags) query.tags = tags;
  if (args.page && args.page > 1) query.page = String(args.page);
  return query;
};

export const buildFederatedShareHref = (
  router: Router,
  args: Parameters<typeof federatedShareQueryFromState>[0],
): string => {
  const resolved = router.resolve({
    name: "Posts",
    query: federatedShareQueryFromState(args),
  });
  if (typeof window === "undefined") return resolved.href;
  return `${window.location.origin}${window.location.pathname}${resolved.href}`;
};

/** Keys kept when a router replace would otherwise drop federated/settings state. */
export const PRESERVED_ROUTE_QUERY_KEYS = [
  "settings",
  FEDERATED_SHARE_FLAG,
  "sites",
  "src",
  "grid",
  "wide",
  "compact",
  "tc",
] as const;

export const locationQueryToRaw = (query: LocationQuery): LocationQueryRaw => {
  const out: LocationQueryRaw = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    out[key] = value as string | string[];
  }
  return out;
};

/** Merge `patch` onto the full current query (keeps `tags`, `page`, etc.). */
export const mergeLocationQuery = (
  current: LocationQuery,
  patch: LocationQueryRaw,
): LocationQueryRaw => {
  const merged: LocationQueryRaw = {
    ...locationQueryToRaw(current),
    ...patch,
  };
  for (const key of PRESERVED_ROUTE_QUERY_KEYS) {
    if (key in patch) continue;
    const raw = current[key];
    if (raw === undefined || raw === null) continue;
    merged[key] = raw as string | string[];
  }
  return merged;
};

/** @deprecated Use mergeLocationQuery */
export const mergeRouteQueryPreserving = mergeLocationQuery;

export const federatedSharePayloadFromMain = (
  main: ISettingsServiceState,
): FederatedSharePayload => {
  const unified = main.profiles.unified ?? createEmptySiteProfile("unified");
  return {
    sites: { ...(unified.unifiedSites || defaultUnifiedSites()) },
    feedSource: unified.unifiedFeedSource ?? "search",
    includeTailspaceComics: unified.unifiedIncludeTailspaceComics !== false,
    layout: {
      feedLayout: main.posts.feedLayout,
      fullWidthFeed: main.posts.fullWidthFeed,
      compactCards: main.posts.compactCards,
    },
  };
};

export const federatedSharePayloadEquals = (
  a: FederatedSharePayload,
  b: FederatedSharePayload,
): boolean => {
  if (a.feedSource !== b.feedSource) return false;
  if (a.includeTailspaceComics !== b.includeTailspaceComics) return false;
  for (const mode of UNIFIED_CHILD_MODES) {
    if (!!a.sites[mode] !== !!b.sites[mode]) return false;
  }
  return (
    a.layout.feedLayout === b.layout.feedLayout &&
    !!a.layout.fullWidthFeed === !!b.layout.fullWidthFeed &&
    !!a.layout.compactCards === !!b.layout.compactCards
  );
};

export const applyFederatedShareToMain = (
  main: ISettingsServiceState,
  payload: FederatedSharePayload,
): void => {
  if (!main.profiles.unified) {
    main.profiles.unified = createEmptySiteProfile("unified");
  }
  main.profiles.unified.unifiedSites = { ...payload.sites };
  main.profiles.unified.unifiedFeedSource = payload.feedSource;
  main.profiles.unified.unifiedIncludeTailspaceComics =
    payload.includeTailspaceComics;
  if (payload.layout.feedLayout) {
    main.posts.feedLayout = payload.layout.feedLayout;
  }
  if (payload.layout.fullWidthFeed !== undefined) {
    main.posts.fullWidthFeed = payload.layout.fullWidthFeed;
  }
  if (payload.layout.compactCards !== undefined) {
    main.posts.compactCards = payload.layout.compactCards;
  }
};