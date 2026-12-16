import {
  SETTINGS_INDEX,
  type SettingsIndexEntry,
  settingsHref,
} from "@/Settings/settingsIndex";
import type { SiteMode } from "@/services/types";
import type { RouteLocationRaw } from "vue-router";

export type CommandPaletteItem = {
  id: string;
  label: string;
  group: string;
  keywords: string[];
  to?: RouteLocationRaw;
  settingsPath?: string;
  siteMode?: SiteMode;
};

const NAV_ITEMS: CommandPaletteItem[] = [
  {
    id: "nav:home",
    label: "Home",
    group: "Navigate",
    keywords: ["home", "dashboard", "morning"],
    to: { name: "Home" },
  },
  {
    id: "nav:saved",
    label: "Saved posts",
    group: "Navigate",
    keywords: ["saved", "bookmarks", "collection"],
    to: { name: "SavedPosts" },
  },
  {
    id: "nav:settings",
    label: "Settings",
    group: "Navigate",
    keywords: ["settings", "preferences", "config"],
    to: { name: "Settings" },
  },
];

const TOOL_ITEMS: CommandPaletteItem[] = [
  { id: "tool:suggester", label: "Post Suggester", group: "Tools", keywords: ["suggester", "discover", "taste"], to: { name: "Suggester" } },
  { id: "tool:analyzer", label: "Favorite Analyzer", group: "Tools", keywords: ["analyzer", "favorites", "tags"], to: { name: "FavoritesAnalyzer" } },
  { id: "tool:radar", label: "Artist Radar", group: "Tools", keywords: ["radar", "artist", "watch"], to: { name: "ArtistRadar" } },
  { id: "tool:taste-diff", label: "Taste Diff", group: "Tools", keywords: ["taste", "diff", "compare"], to: { name: "TasteDiff" } },
  { id: "tool:history", label: "History Insights", group: "Tools", keywords: ["history", "insights"], to: { name: "HistoryInsights" } },
  { id: "tool:blacklist-coach", label: "Blacklist Coach", group: "Tools", keywords: ["blacklist", "coach"], to: { name: "BlacklistCoach" } },
  { id: "tool:wake", label: "Saved-search Wake-up", group: "Tools", keywords: ["wake", "saved search", "stale"], to: { name: "SavedSearchWake" } },
  { id: "tool:cross-post", label: "Cross-post Finder", group: "Tools", keywords: ["cross", "post", "fluffle"], to: { name: "CrossPostFinder" } },
  { id: "tool:similar", label: "Similar Artists", group: "Tools", keywords: ["similar", "artists"], to: { name: "SimilarArtists" } },
  { id: "tool:pools", label: "Pool / Series Suggester", group: "Tools", keywords: ["pool", "series", "comic"], to: { name: "PoolSeriesSuggester" } },
  { id: "tool:activity", label: "Activity heatmap", group: "Tools", keywords: ["activity", "heatmap", "calendar"], to: { name: "ActivityHeatmap" } },
  { id: "tool:local-health", label: "Local sidecar health", group: "Tools", keywords: ["local", "sidecar", "health", "remux"], to: { name: "LocalSidecarHealth" } },
];

const settingsItem = (entry: SettingsIndexEntry, index: number): CommandPaletteItem => ({
  id: `settings:${index}:${entry.section}:${entry.hash || ""}`,
  label: entry.label,
  group: "Settings",
  keywords: [...entry.keywords, entry.section, entry.hash || ""].filter(Boolean),
  settingsPath: settingsHref(entry),
});

const modeKeywords = (mode: SiteMode, label: string) =>
  [mode, label.toLowerCase(), "mode", "site", "switch"];

export const buildCommandPaletteItems = (args: {
  postsRoute: RouteLocationRaw;
  siteModes: SiteMode[];
  modeLabel: (mode: SiteMode) => string;
  savedSearches: Array<{ id: string; name: string; tags: string[] }>;
  collections: Array<{ id: string; name: string }>;
  localSmartFolders: Array<{ id: string; name: string; tags: string[] }>;
  includeTools: boolean;
  includeSiteModes: boolean;
}): CommandPaletteItem[] => {
  const items: CommandPaletteItem[] = [
    { ...NAV_ITEMS[0]! },
    {
      id: "nav:posts",
      label: "Browse posts",
      group: "Navigate",
      keywords: ["posts", "browse", "feed", "search"],
      to: args.postsRoute,
    },
    ...NAV_ITEMS.slice(1),
  ];
  if (args.includeTools) items.push(...TOOL_ITEMS);
  if (args.includeSiteModes) {
    for (const mode of args.siteModes) {
      if (mode === "murrtube" || mode === "badpups") continue;
      const label = args.modeLabel(mode);
      items.push({
        id: `mode:${mode}`,
        label: `Switch to ${label}`,
        group: "Site mode",
        keywords: modeKeywords(mode, label),
        siteMode: mode,
      });
    }
  }
  items.push(...SETTINGS_INDEX.map(settingsItem));
  for (const search of args.savedSearches) {
    const tags = search.tags.join(" ").trim();
    items.push({
      id: `search:${search.id}`,
      label: `Saved search: ${search.name}`,
      group: "Saved searches",
      keywords: ["saved search", search.name, ...search.tags],
      to: { name: "Posts", query: tags ? { tags } : undefined },
    });
  }
  for (const col of args.collections) {
    items.push({
      id: `collection:${col.id}`,
      label: `Collection: ${col.name}`,
      group: "Saved collections",
      keywords: ["collection", col.name, "saved"],
      to: { name: "SavedPosts", query: { collection: col.id } },
    });
  }
  for (const folder of args.localSmartFolders) {
    const tags = folder.tags.join(" ").trim();
    items.push({
      id: `local-folder:${folder.id}`,
      label: `Local folder: ${folder.name}`,
      group: "Local smart folders",
      keywords: ["local", "smart folder", folder.name, ...folder.tags],
      to: { name: "Posts", query: tags ? { tags } : undefined },
    });
  }
  return items;
};

const haystack = (item: CommandPaletteItem) =>
  [item.label, item.group, ...item.keywords].join(" ").toLowerCase();

export const filterCommandPaletteItems = (
  items: CommandPaletteItem[],
  query: string,
  limit = 20,
): CommandPaletteItem[] => {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice(0, limit);
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = items
    .map((item) => {
      const hay = haystack(item);
      const ok = tokens.every((t) => hay.includes(t));
      if (!ok) return null;
      const rank = tokens.reduce(
        (sum, t) => sum + (item.label.toLowerCase().startsWith(t) ? 2 : 1),
        0,
      );
      return { item, rank };
    })
    .filter((row): row is { item: CommandPaletteItem; rank: number } => !!row)
    .sort((a, b) => b.rank - a.rank || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit).map((row) => row.item);
};