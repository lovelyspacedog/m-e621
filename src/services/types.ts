import type { NewsSource } from "@/worker/news/ids";

export enum BlacklistMode {
  hide,
  blur,
  blackout,
}

export type ButtonType = "info" | "fullscreen" | "external" | "favorite" | "bookmark" | "save_local" | "fluffle";

export enum FullscreenZoomUiMode {
  alwaysHide,
  neverHide,
  hideWhileZoomed,
}

export enum DataSaverType {
  auto,
  highest,
  medium,
  lowest,
}

export type Action =
  | "fullscreen_add_favorite"
  | "fullscreen_remove_favorite"
  | "fullscreen_toggle_favorite"
  | "fullscreen_next_post"
  | "fullscreen_previous_post"
  | "fullscreen_exit"
  | "fullscreen_slideshow_toggle"
  | "fullscreen_open_source"
  | "go_to_posts"
  | "go_to_settings"
  | "navigate_back"
  | "navigate_forward"
  | "focus_search"
  | "open_command_palette";

export interface Shortcut {
  sequence: string;
  action: Action;
}

export interface SavedSearchGroup {
  id: string;
  name: string;
  collapsed: boolean;
  order: number;
}

/** Optional filters for saved-search wake +N (profile-wide). */
export interface SavedSearchWakeRules {
  /** Minimum `score.total` (or derived up−down) when present on posts. */
  minScore: number | null;
  /** Allowed ratings (`s`, `q`, `e`, `m`). Empty = any rating. */
  ratings: string[];
  /**
   * Minimum Suggester-style score from active profile favorite tags
   * (Taste Pack–style weights).
   */
  minTasteScore: number | null;
}

export interface LocalSmartFolderEntry {
  id: string;
  name: string;
  tags: string[];
  order: number;
}

export interface SavedSearchEntry {
  id: string;
  name: string;
  tags: string[];
  groupId: string;
  order: number;
  /**
   * News-only snapshot of feed query when the filter was saved
   * (`source` / `feed` / `view`). Omitted for gallery modes.
   */
  news?: {
    source?: string;
    feed?: string;
    view?: string;
  };
}

export const UNGROUPED_FAVORITE_GROUP_ID = "ungrouped";
export const UNGROUPED_SAVED_SEARCH_GROUP_ID = "ungrouped";

export type SiteMode = "e621" | "blep" | "floofgens" | "local" | "tailspace" | "u18chan" | "news" | "furbooru" | "inkbunny" | "furaffinity" | "weasyl" | "itaku" | "sofurry" | "murrtube" | "badpups" | "video" | "unified";

/** Child backends under Video mode (origin stamps / site filters). Not Federated children. */
export type VideoChildMode = "murrtube" | "badpups";

export type VideoSites = Record<VideoChildMode, boolean>;

export type UnifiedChildMode = "e621" | "blep" | "floofgens" | "furbooru" | "inkbunny" | "furaffinity" | "weasyl" | "itaku" | "sofurry";

export type SavedPostOrigin = UnifiedChildMode | VideoChildMode | "u18chan";

export interface SavedPostEntry {
  originMode: SavedPostOrigin;
  id: number;
  savedAt: number;
  /** u18chan thread bookmark: live board (e.g. fur). */
  u18chanLiveBoard?: string;
  u18chanIndexBoard?: string;
  u18chanSubject?: string;
  u18chanThumbUrl?: string | null;
  /** Murrtube / Badpups snapshot for Saved when listings age off. */
  videoTitle?: string;
  videoThumbUrl?: string | null;
  videoPageUrl?: string;
  videoUploader?: string;
  /** Murrtube `v/{code}` — needed to re-enrich HLS after reload (worker soft-id map is session-only). */
  videoMurrtubeShortCode?: string;
  /** Badpups slug for re-enrich. */
  videoBadpupsSlug?: string;
}

/** Named folder of Saved posts; a post key may appear in more than one. */
export interface SavedPostCollection {
  id: string;
  name: string;
  order: number;
  /** `postFeedKey` values (`${originMode}:${id}`). */
  postKeys: string[];
}

/** Last-opened bookmark inside a named Saved collection (Continue reading). */
export interface SavedCollectionContinue {
  postKey: string;
  updatedAt: number;
}

export type ArtistWatchE621Mode = "e621" | "blep" | "floofgens";

export type ArtistWatchCrossMode = "furaffinity" | "inkbunny" | "itaku";

/** Post tag menus: pool origins plus FA / Itaku (not Furbooru pool-only flows). */
export type TagMenuOriginMode = PoolOriginMode | ArtistWatchCrossMode;

/** Site modes with per-origin artist-watch cursors on Home. */
export type ArtistWatchMode = ArtistWatchE621Mode | ArtistWatchCrossMode;

export interface ArtistWatchModeCursor {
  lastSeenPostId: number | null;
  newestPostId: number | null;
  newer: number;
  checkedAt: number | null;
}

/** Cross-site artist watch; post ids are tracked per origin (ids are not comparable across sites). */
export interface ArtistWatchEntry {
  /** Tag body without the `artist:` prefix. */
  name: string;
  byMode: Partial<Record<ArtistWatchMode, ArtistWatchModeCursor>>;
  /** Optional per-origin search names (from Fluffle / Cross-post hints). */
  searchNames?: Partial<Record<ArtistWatchMode, string>>;
}

export interface NewsSavedArticle {
  /** Namespaced id: `flayrah:123` / `dogpatch:456` / `custom:c_…:hex`. */
  id: string;
  title: string;
  link: string;
  author: string;
  thumbUrl: string | null;
  savedAt: number;
  source?: string;
  /** Sanitized-ready HTML snapshot so Saved survives RSS window expiry. */
  descriptionHtml?: string;
  excerpt?: string;
  tags?: string[];
  publishedAt?: string;
  publishedMs?: number;
  customFeedId?: string;
}

export type NewsFeedLayout = "list" | "magazine";

/** Long-form reader text size (News, stories, document fullscreen). */
export type ReaderFontScale = "sm" | "md" | "lg";

/** Long-form reader column max-width. */
export type ReaderColumnWidth = "narrow" | "normal" | "wide";

/** Reader background preset for text / scroll surfaces. */
export type ReaderColorPreset = "default" | "sepia" | "oled";

export interface ReaderThemeState {
  fontScale: ReaderFontScale;
  columnWidth: ReaderColumnWidth;
  colorPreset: ReaderColorPreset;
}

/** @deprecated Use ReaderFontScale */
export type NewsReaderFontScale = ReaderFontScale;

/** @deprecated Use ReaderColumnWidth */
export type NewsReaderWidth = ReaderColumnWidth;

/** User-added RSS/Atom feed (browser-local). */
export interface NewsCustomFeed {
  id: string;
  url: string;
  label: string;
  /** When the feed was added (ms). */
  addedAt: number;
}

export interface NewsState {
  /** MRU namespaced article ids marked read (capped). */
  readIds: string[];
  saved: NewsSavedArticle[];
  layout: NewsFeedLayout;
  readerFontScale?: NewsReaderFontScale;
  readerWidth?: NewsReaderWidth;
  /** Local author watch list (display names; match is case-insensitive). */
  watchedAuthors?: string[];
  /**
   * Newest article `publishedMs` the user has "seen" on the feed.
   * Used for optional new-since-last-visit highlighting.
   */
  lastSeenPublishedMs?: number | null;
  /** When true, show New chips / counts for articles newer than lastSeen. */
  notifyNew?: boolean;
  /** User-pasted RSS/Atom feeds (max 8). */
  customFeeds?: NewsCustomFeed[];
}

/** @deprecated Use NewsSavedArticle */
export type FlayrahSavedArticle = NewsSavedArticle;
/** @deprecated Use NewsFeedLayout */
export type FlayrahFeedLayout = NewsFeedLayout;
/** @deprecated Use NewsState */
export type FlayrahNewsState = NewsState;

/** Origins that can open `/pools/:id?origin=` (reader + watch). */
export type PoolOriginMode = "e621" | "blep" | "floofgens" | "inkbunny" | "furbooru";

/** Federated Pools browse / watched rows — Tailspace comics join when Include is on. */
export type PoolBrowseOrigin = PoolOriginMode | "tailspace";

export interface WatchedPoolEntry {
  originMode: PoolOriginMode;
  id: number;
  watchedAt: number;
  /** Post count when last opened (or when watch was added). Used for "new pages" badges. */
  lastSeenPostCount?: number;
  /** Pool `updated_at` ISO when last opened / watched. */
  lastSeenUpdatedAt?: string;
}

/** Local Tailspace comic watch (not Tailspace-server bookmarks). */
export interface WatchedComicEntry {
  id: number;
  /** Comic slug for `/tailspace/comic/:name` and `getComic`. */
  name: string;
  watchedAt: number;
  /** Page count when last opened (or when watch was added). Used for +N badges. */
  lastSeenPageCount?: number;
  /** Comic `updated` ISO when last opened / watched. */
  lastSeenUpdatedAt?: string;
}

/** Local u18chan thread watch (guest board; not a server-side bookmark). */
export interface WatchedU18chanEntry {
  /** Live board the topic lives on (e.g. `gc`). */
  liveBoard: string;
  topicId: number;
  /** Index catalog slug used when opening (e.g. `igc`). */
  indexBoard: string;
  subject: string;
  thumbUrl?: string | null;
  watchedAt: number;
  /** Reply+OP post count when last opened / watched. Used for +N badges. */
  lastSeenPostCount?: number;
  /** Optional ISO when last opened / watched. */
  lastSeenUpdatedAt?: string;
}

export const UNIFIED_CHILD_MODES: UnifiedChildMode[] = ["e621", "blep", "floofgens", "furbooru", "inkbunny", "furaffinity", "weasyl", "itaku", "sofurry"];

export type UnifiedSites = Record<UnifiedChildMode, boolean>;

/** Unified Posts feed: tag search vs following/watch merge. */
export type UnifiedFeedSource = "search" | "following";

export const defaultUnifiedSites = (): UnifiedSites => ({
  e621: true,
  blep: true,
  floofgens: true,
  furbooru: true,
  inkbunny: true,
  furaffinity: true,
  weasyl: true,
  itaku: true,
  sofurry: true,
});

export const SITE_MODE_URLS: Record<SiteMode, string> = {
  e621: "https://e621.net/",
  blep: "https://blep.art/",
  floofgens: "https://floofgens.net/",
  local: "",
  tailspace: "https://tailspace.com/",
  u18chan: "https://u18chan.com/",
  furbooru: "https://furbooru.org/",
  inkbunny: "https://inkbunny.net/",
  furaffinity: "https://www.furaffinity.net/",
  weasyl: "https://www.weasyl.com/",
  itaku: "https://itaku.ee/",
  sofurry: "https://www.sofurry.com/",
  murrtube: "https://murrtube.net/",
  badpups: "https://badpups.com/",
  video: "https://murrtube.net/",
  news: "",
  unified: "",
};

export interface FavoriteTagGroup {
  id: string;
  name: string;
  collapsed: boolean;
  order: number;
}

export interface FavoriteTagEntry {
  id: string;
  name: string;
  category: string;
  display?: string;
  groupId: string;
  order: number;
}

export interface SiteProfile {
  baseUrl: string;
  account: {
    username: string | null;
    /** FurAffinity stores cookies as `a=…;b=…`. Other sites store API key / session. */
    apiKey: string | null;
    /** Inkbunny member user_id (not used on other sites). */
    userId?: number | null;
    /**
     * Optional browser session cookies (Weasyl comment POST).
     * Kept separate from apiKey so Weasyl browse can keep using the API key.
     */
    cookies?: string | null;
  };
  favorites: {
    groups: FavoriteTagGroup[];
    tags: FavoriteTagEntry[];
  };
  blacklist: {
    mode: BlacklistMode;
    tags: string[][];
    hideServerSideBlacklisted: boolean;
  };
  searches: {
    groups: SavedSearchGroup[];
    entries: SavedSearchEntry[];
  };
  history: {
    entries: string[][];
    maxLength: number;
  };
  /** Which backends Unified mode queries. Only used on the unified profile. */
  unifiedSites?: UnifiedSites;
  /** Unified Posts source: tag search (default) or following/watch merge. */
  unifiedFeedSource?: UnifiedFeedSource;
  /**
   * Federated Pools name browse: also merge Tailspace comics.
   * Independent of Defaults / Auth-only presets. Default true.
   */
  unifiedIncludeTailspaceComics?: boolean;
  /**
   * u18chan: show Gore Index in the sidebar. Default false.
   * Cub Index is never available.
   */
  u18chanIncludeGore?: boolean;
  /** Which Video-mode children to merge. Only used on the video profile. */
  videoSites?: VideoSites;
}

// export interface FavoritedSearch {
//   tags: string[];
//   firstPost?: number;
// }

export type PlaybackMediaKind = "video" | "audio";

export type PlaybackPrefSlice = {
  volume?: number;
  muted?: boolean;
  playbackRate?: number;
};

/** Optional HTML5 playback overrides. SWF/Ruffle not covered. */
export type PlaybackPrefs = {
  byKind?: Partial<Record<PlaybackMediaKind, PlaybackPrefSlice>>;
  byOrigin?: Partial<Record<SiteMode, PlaybackPrefSlice>>;
};

export interface ISettingsServiceState {
  configVersion:
    | undefined
    | 1
    | 2
    | 3
    | 4
    | 5
    | 6
    | 7
    | 8
    | 9
    | 10
    | 11
    | 12
    | 13
    | 14
    | 15
    | 16
    | 17
    | 18
    | 19
    | 20
    | 21
    | 22
    | 23
    | 24
    | 25
    | 26
    | 27
    | 28
    | 29
    | 30
    | 31
    | 32
    | 33
    | 34
    | 35
    | 36
    | 37
    | 38
    | 39
    | 40
    | 41
    | 42
    | 43
    | 44
    | 45
    | 46
    | 47
    | 48
    | 49
    | 50
    | 51
    | 52
    | 53
    | 54
    | 55
    | 56
    | 57
    | 58
    | 59
    | 60
    | 61
    | 62
    | 63
    | 64
    | 65
    | 66
    | 67
    | 68
    | 69
    | 70
    | 71
    | 72
    | 73
    | 74;
  activeMode: SiteMode;
  /** Mode before entering Federated; restored when leaving or demoting on landing. */
  previousModeBeforeUnified: SiteMode | null;
  profiles: Record<SiteMode, SiteProfile>;
  shortcuts: Shortcut[];
  blacklist: {
    mode: BlacklistMode;
    tags: string[][];
    hideServerSideBlacklisted: boolean;
  };
  appearance: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    sidebar: string;
    toolbar: string;
    dark: boolean;
    /**
     * When `"system"`, follow `prefers-color-scheme` and keep `dark` in sync.
     * Theme presets set `"dark"` / `"light"`.
     */
    colorScheme: "system" | "dark" | "light";
    transition: {
      route: string;
      fullscreen: string;
    };
    coloredRatingStripe: boolean;
    navigationType: "sidebar" | "toolbar" | "floating";
    logoStyle: "face" | "text";
    hideInstallPrompt: boolean;
    hideGithubInfo: boolean;
    hideMigrationInfo: boolean;
    /**
     * Tip dialog ids the user chose “Don't show this again” for.
     * Cleared by Appearance → Reset tooltips.
     */
    dismissedTips: Record<string, boolean>;
    pawCursor: boolean;
  };
  history: {
    entries: string[][];
    maxLength: number;
  };
  searches: {
    groups: SavedSearchGroup[];
    entries: SavedSearchEntry[];
  };
  snackbar: string | null;
  posts: {
    buttons: ButtonType[];
    fullscreenButtons: ButtonType[];
    detailsButtons: ButtonType[];
    fullscreenZoomUiMode: FullscreenZoomUiMode;
    sidebarSuggestionLimit: number;
    postListFetchLimit: number;
    tagFetchLimit: number;
    goFullscreen: boolean;
    dataSaver: DataSaverType;
    lazyLoadImages: boolean;
    autoLoadNext: boolean;
    fullWidthFeed: boolean;
    feedLayout: "list" | "grid";
    /**
     * Reference min column width (px) for dedicated catalog/magazine grids
     * (u18chan, Tailspace, News magazine, pool/comic pickers). Default 140.
     */
    dedicatedGridMinPx?: number;
    slideshowIntervalMs: number;
    cardAutoNext: boolean;
    cardAutoNextIntervalMs: number;
    compactCards: boolean;
    /** Collapse posts toolbar actions into a ⋮ menu on all widths (not only mdAndDown). */
    alwaysCollapseToolbar: boolean;
    videoVolume: number;
    videoMuted: boolean;
    videoPlaybackRate: number;
    /**
     * Optional HTML5 playback overrides by media kind and/or origin.
     * Missing keys fall back to videoVolume / videoMuted / videoPlaybackRate.
     * SWF/Ruffle is not covered (TODO).
     */
    playbackPrefs: PlaybackPrefs;
    /** Load full GIF file.url in feed so previews animate (sample/preview are still). */
    animateFeedGifs: boolean;
    /**
     * Attach file.url on feed video cards (inline video). Off = preview/sample
     * stills only; open the post to play. Independent of autoplay.
     */
    loadFeedVideoPreviews: boolean;
    /** Autoplay looped video while the feed card is on screen. */
    autoplayFeedVideo: boolean;
    /** Force mute during feed autoplay (helps browser autoplay policies). */
    autoplayFeedVideoSilent: boolean;
    /**
     * Video-mode-only: autoplay / buffer videos while scrolling the Video hub.
     * Independent of `autoplayFeedVideo` (global Media setting).
     */
    videoModeAutoplayFeedVideo: boolean;
    /**
     * Global SFW-only: force safe rating on fetches where supported and hide
     * non-safe posts in list feeds. Not under site profiles.
     */
    sfwOnly: boolean;
    saveLocal: {
      pathTemplate: string;
      directoryName: string | null;
      /** After a folder save, jump to Local mode on that file. */
      openInLocalAfterSave: boolean;
    };
    /** Display labels for Local browse folders (order matches picker list). */
    localDirectoryNames: string[];
  };
  /** Mode-independent local bookmarks (federated child modes + Unified). Not under profiles. */
  savedPosts: {
    entries: SavedPostEntry[];
    collections: SavedPostCollection[];
    /** Collection id → last viewed post (`savedEntryFeedKey` / `postFeedKey`). */
    continueByCollectionId: Record<string, SavedCollectionContinue>;
  };
  /** Shared long-form reader theme (News, stories, scroll readers). */
  reader: ReaderThemeState;
  /** News (Flayrah + Dogpatch) read-state, saved articles, and feed layout. Not under profiles. */
  news: NewsState;
  /** Mode-independent registry; views filter entries by their origin site. */
  watchedPools: {
    entries: WatchedPoolEntry[];
  };
  /** Local Tailspace comic watches with new-page badges. Not under profiles. */
  watchedComics: {
    entries: WatchedComicEntry[];
  };
  /** Local u18chan thread watches with new-reply badges. Not under profiles. */
  watchedU18chan: {
    entries: WatchedU18chanEntry[];
  };
  /** e621-family artist watches (+N per host cursor). Not under profiles. */
  artistWatchlist: {
    entries: ArtistWatchEntry[];
  };
  /** Recently viewed e621-family artist dashboard tags (MRU). */
  artistDashboard: {
    recentArtists: string[];
  };
  /**
   * Discovery tools (Artist Radar cursors, Saved-search Wake-up).
   * Not under profiles — mode is encoded in cursor keys.
   */
  discovery: {
    artistRadar: {
      cursors: Record<
        string,
        { newestKey: string; createdMs?: number; checkedAt: number }
      >;
    };
    savedSearchWake: {
      byId: Record<
        string,
        {
          lastOpenedAt: number;
          newestKey?: string;
          createdMs?: number;
          lastHitCount?: number;
          /** Last background / Wake-up check time (ms). */
          checkedAt?: number;
        }
      >;
      /** Filters applied before counting wake +N (all gallery saved searches). */
      rules: SavedSearchWakeRules;
    };
    /**
     * Default Posts browse and Following scroll watermarks.
     * Key is `${mode}:posts` or `${mode}:following` (Federated uses `unified`).
     */
    feedSeen: {
      byKey: Record<
        string,
        {
          createdMs?: number;
          newestKey?: string;
          lastHitCount?: number;
          checkedAt?: number;
          /** Newest created_at from the last page-1 check. */
          checkedNewestMs?: number;
        }
      >;
    };
    /** Last tray wake refresh totals for watched pools/comics/threads (+N). */
    watchedTray?: {
      poolsNew: number;
      comicsNew: number;
      u18New: number;
      checkedAt?: number;
    };
  };
  /** Pool / Tailspace comic continue (syncs with settings backup; localStorage mirrored). */
  readerContinue: {
    pools: Record<string, { postId: number; updatedAt: number }>;
    tailspaceComics: Record<
      string,
      {
        pageIndex: number;
        pageNumber?: number;
        comicSlug?: string;
        comicTitle?: string;
        updatedAt: number;
      }
    >;
  };
  /** Local mode smart folders (tag rules → Posts search). */
  localSmartFolders: {
    entries: LocalSmartFolderEntry[];
  };
  /** Recent Download manager session rows (cap enforced in store). */
  downloadHistory: {
    rows: Array<{
      id: string;
      label: string;
      state: "done" | "failed";
      at: number;
    }>;
  };
  favorites: {
    groups: FavoriteTagGroup[];
    tags: FavoriteTagEntry[];
  };
  account: {
    username: string | null;
    apiKey: string | null;
    userId?: number | null;
    cookies?: string | null;
  };
  misc: {
    urls: {
      proxy: string;
      e621: string;
    };
    /**
     * When false, silences main-thread `debug()` console logs in production.
     * Synced to localStorage; workers keep previous logging behavior.
     */
    debugLogging: boolean;
    /**
     * When true, Video mode appears in the site picker (Murrtube + Badpups hub;
     * blocked while SFW only is on). Optional for older snapshots; treat missing as false.
     */
    videoModeEnabled?: boolean;
    /** @deprecated Migrated to videoModeEnabled (configVersion 54). */
    xtraModeEnabled?: boolean;
    /**
     * Tauri only: periodic tray wake check interval in minutes (0 = manual tray
     * “Check for updates” only).
     */
    trayWakeIntervalMinutes?: number;
    /** Tauri only: run tray wake digest on `trayWakeIntervalMinutes`. */
    trayWakePeriodicEnabled?: boolean;
    /**
     * When true, host settings sync push prompts for a passphrase and stores an
     * encrypted envelope on the host (passphrase is not saved in settings).
     */
    hostSnapshotEncrypt?: boolean;
  };
}
