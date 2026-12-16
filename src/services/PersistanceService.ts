import { useMainStore } from "./state";
import localforage from "localforage";
// TODO: remove localforage and implement persistance ourselves
import type { FavoriteTagEntry, FavoriteTagGroup, ISettingsServiceState, NewsState, SiteMode } from "./types";
import { DataSaverType, SITE_MODE_URLS, UNGROUPED_FAVORITE_GROUP_ID } from "./types";
import type { SiteProfile } from "./types";
import clone from "clone";
import { nextTick, reactive, toRaw } from "vue";
import { commandPaletteShortcut, defaultSettings, focusSearchShortcut, fullscreenFavoriteShortcuts, fullscreenSlideshowShortcut, historyNavigationShortcuts } from "./defaultSettings";
import { debug, setDebugLoggingEnabled } from "@/misc/util/debug";
import { applyActiveProfileToMirrors, createEmptySiteProfile, profileFromMirrors, syncMirrorsToActiveProfile } from "./siteProfiles";
import { normalizeSavedSearches } from "./savedSearchNormalize";
import { supportsLocalBrowse } from "@/misc/util/tauriLocalFs";
import { clampDedicatedGridMinPx } from "@/misc/util/dedicatedGridMin";
import { migrateArtistWatchByMode } from "@/services/migrateArtistWatchByMode";
import { migrateE6aiToBlepFloofgens } from "@/services/migrateBlepFloofgens";
import { clampHistoryMaxLength, clampPostLimits } from "./wholeNumber";
import { migrateReaderContinueFromLocalStorage } from "@/misc/util/readerContinueState";

localforage.config({
  description: "",
  driver: [localforage.INDEXEDDB, localforage.LOCALSTORAGE],
  name: "material-e621",
  storeName: "material_e621",
});

const log = debug("app:PersistanceService");

/** Plain clone for localforage. Must not run inside deep `$subscribe` (freezes tab). */
export const toPlain = (value: unknown): unknown => {
  const raw = toRaw(value);
  if (Array.isArray(raw)) return raw.map(toPlain);
  if (raw && typeof raw === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(raw as object)) {
      out[key] = toPlain((raw as Record<string, unknown>)[key]);
    }
    return out;
  }
  return raw;
};

export type SettingsImportPreview = {
  configVersion: number | undefined;
  activeMode: string;
  credentialSiteCount: number;
  blacklistEntries: number;
  historyEntries: number;
  savedSearchEntries: number;
  savedPosts: number;
  newsSaved: number;
  watchedPools: number;
  watchedComics: number;
  watchedU18chan: number;
};

export type SettingsResetSlice =
  | "posts"
  | "appearance"
  | "shortcuts"
  | "blacklist"
  | "history"
  | "searches"
  | "favorites"
  | "savedPosts"
  | "news"
  | "watchedPools"
  | "watchedComics"
  | "watchedU18chan";

const clearAccountSecrets = (account: {
  username?: string | null;
  apiKey?: string | null;
  userId?: number | null;
  cookies?: string | null;
} | null | undefined) => {
  if (!account) return;
  account.apiKey = null;
  account.userId = null;
  account.cookies = null;
  // Keep usernames — useful for restore without re-typing; secrets are gone.
};

/** Strip API keys / session cookies from a settings snapshot (mutates). */
export const stripSettingsCredentials = (state: ISettingsServiceState) => {
  clearAccountSecrets(state.account);
  if (state.profiles) {
    for (const profile of Object.values(state.profiles)) {
      clearAccountSecrets(profile?.account);
    }
  }
};

export const summarizeSettingsImport = (
  settings: ISettingsServiceState,
): SettingsImportPreview => {
  const profiles = settings.profiles || {};
  let credentialSiteCount = 0;
  for (const profile of Object.values(profiles)) {
    if (profile?.account?.apiKey || profile?.account?.cookies) credentialSiteCount += 1;
  }
  if (settings.account?.apiKey) credentialSiteCount += 1;
  return {
    configVersion: settings.configVersion,
    activeMode: String(settings.activeMode || "e621"),
    credentialSiteCount,
    blacklistEntries: settings.blacklist?.tags?.length ?? 0,
    historyEntries: settings.history?.entries?.length ?? 0,
    savedSearchEntries: settings.searches?.entries?.length ?? 0,
    savedPosts: settings.savedPosts?.entries?.length ?? 0,
    newsSaved: settings.news?.saved?.length ?? 0,
    watchedPools: settings.watchedPools?.entries?.length ?? 0,
    watchedComics: settings.watchedComics?.entries?.length ?? 0,
    watchedU18chan: settings.watchedU18chan?.entries?.length ?? 0,
  };
};

class PersistanceService {
  private applying = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private main: ReturnType<typeof useMainStore>) {}

  /** Queue a save after the current Pinia/Vue flush. Never walk reactive state
   *  inside $subscribe — JSON.stringify of proxies re-triggers the deep watcher
   *  and freezes the tab (Chrome "Page Unresponsive"). */
  private scheduleSave() {
    if (this.applying || this.saveTimer != null) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.saveState();
    }, 0);
  }

  private saveInFlight = false;
  private savePending = false;

  public async saveState() {
    if (this.applying) {
      // Defer until setState finishes so imports/migrations are not dropped (H17).
      this.savePending = true;
      return;
    }
    // Serialize writes: if a save is already in flight, queue exactly one
    // follow-up so we always persist the latest state without races.
    if (this.saveInFlight) {
      this.savePending = true;
      return;
    }
    this.saveInFlight = true;
    try {
      // Sync live mirrors into profiles BEFORE snapshotting. Syncing only the
      // detached copy left profiles[activeMode] stale until mode switch (C4).
      syncMirrorsToActiveProfile(this.main.$state);
      const snapshot = JSON.parse(JSON.stringify(toPlain(this.main.$state))) as ISettingsServiceState;
      // Snackbar is transient UI — never persist (L3).
      snapshot.snackbar = null;
      await this.saveToLocalStorage("state", snapshot);
      log("saved state");
    } finally {
      this.saveInFlight = false;
      if (this.savePending) {
        this.savePending = false;
        void this.saveState();
      }
    }
  }
  public async loadState() {
    const savedState = await this.getFromLocalStorage<ISettingsServiceState>("state");
    if (savedState?.snackbar) {
      savedState.snackbar = null;
    }
    if (savedState) {
      this.setState(savedState);
    }
  }
  public async stateToFile(opts?: { sanitizeCredentials?: boolean }) {
    // Flush mirrors + durable save so the download matches what localforage holds.
    await this.saveState();
    const snapshot = JSON.parse(JSON.stringify(toPlain(this.getState()))) as ISettingsServiceState;
    snapshot.snackbar = null;
    if (opts?.sanitizeCredentials) {
      stripSettingsCredentials(snapshot);
    }
    const name = opts?.sanitizeCredentials
      ? "material-e621-settings-sanitized.json"
      : "material-e621-settings.json";
    return new File([JSON.stringify(snapshot, null, 2)], name, {
      type: "application/json",
    });
  }

  /** Parse a settings JSON file without applying it (for restore preview). */
  public async peekStateFromFile(file: File): Promise<SettingsImportPreview> {
    const settings = this.parseSettingsObject(await file.text());
    const clone = JSON.parse(JSON.stringify(settings)) as ISettingsServiceState;
    this.applyMigrationsAndReplace(clone, false);
    return summarizeSettingsImport(clone);
  }

  public async loadStateFromFile(file: File) {
    const settings = this.parseSettingsObject(await file.text());
    settings.snackbar = null;
    this.setState(settings);
  }

  private parseSettingsObject(text: string): ISettingsServiceState {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("Settings file is not valid JSON");
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Settings file must be a JSON object");
    }
    return parsed as ISettingsServiceState;
  }

  public async persist() {
    await this.loadState();
    this.main.$subscribe(() => {
      this.scheduleSave();
    });
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", () => {
        if (this.saveTimer != null) {
          clearTimeout(this.saveTimer);
          this.saveTimer = null;
        }
        void this.saveState();
      });
    }
  }

  public resetStateToDefault() {
    this.setState(clone(defaultSettings));
  }

  /**
   * Reset one settings slice to defaults. Profile-mirrored slices sync into the
   * active profile; credentials / accounts are never touched here.
   */
  public resetStateSlice(slice: SettingsResetSlice) {
    const d = defaultSettings;
    syncMirrorsToActiveProfile(this.main.$state);
    switch (slice) {
      case "posts":
        this.main.posts = clone(d.posts);
        break;
      case "appearance":
        this.main.appearance = clone(d.appearance);
        break;
      case "shortcuts":
        this.main.shortcuts = clone(d.shortcuts);
        break;
      case "blacklist":
        this.main.blacklist = clone(d.blacklist);
        break;
      case "history":
        this.main.history = clone(d.history);
        break;
      case "searches":
        this.main.searches = clone(d.searches);
        break;
      case "favorites":
        this.main.favorites = clone(d.favorites);
        break;
      case "savedPosts":
        this.main.savedPosts = {
          entries: [],
          collections: [],
          continueByCollectionId: {},
        };
        break;
      case "news":
        this.main.news = {
          readIds: [],
          saved: [],
          layout: "list",
          readerFontScale: "md",
          readerWidth: "normal",
        };
        break;
      case "watchedPools":
        this.main.watchedPools = { entries: [] };
        break;
      case "watchedComics":
        this.main.watchedComics = { entries: [] };
        break;
      case "watchedU18chan":
        this.main.watchedU18chan = { entries: [] };
        break;
      default:
        return;
    }
    if (
      slice === "blacklist" ||
      slice === "history" ||
      slice === "searches" ||
      slice === "favorites"
    ) {
      syncMirrorsToActiveProfile(this.main.$state);
    }
    void this.saveState();
  }

  private serializeState() {
    return JSON.stringify(toPlain(this.main.$state));
  }

  public getState() {
    // Keep profiles[activeMode] current for migration/export consumers (C4).
    syncMirrorsToActiveProfile(this.main.$state);
    return toRaw(this.main.$state);
  }

  public setState(newState: ISettingsServiceState) {
    this.applying = true;
    this.applyMigrationsAndReplace(newState, true);
    // Pinia $subscribe is async (flush: pre). Keep the gate up until watchers run.
    nextTick(() => {
      this.applying = false;
      // Always persist after apply — scheduleSave is suppressed while applying (H17/M1).
      void this.saveState();
    });
  }

  private applyMigrationsAndReplace(
    newState: ISettingsServiceState,
    assignLive = true,
  ) {
    // Schema defaults so partial/corrupt imports do not crash mid-migration (M4).
    if (!newState.posts) newState.posts = reactive(clone(defaultSettings.posts));
    if (!newState.appearance) newState.appearance = reactive(clone(defaultSettings.appearance));
    if (!newState.blacklist) newState.blacklist = reactive(clone(defaultSettings.blacklist));
    if (!Array.isArray(newState.shortcuts)) newState.shortcuts = reactive(clone(defaultSettings.shortcuts));
    if (!newState.favorites) newState.favorites = reactive(clone(defaultSettings.favorites));
    if (!newState.history) newState.history = reactive(clone(defaultSettings.history));
    if (!newState.searches) newState.searches = reactive(clone(defaultSettings.searches));
    if (!newState.misc) newState.misc = reactive(clone(defaultSettings.misc));
    if (!newState.account) newState.account = reactive(clone(defaultSettings.account));

    // migrations
    if (!newState.configVersion) {
      newState.configVersion = 1;
      newState.configVersion = 1; // to satisfy ts
    }
    if (newState.configVersion < 2) {
      newState.shortcuts = reactive(clone(defaultSettings.shortcuts));
      newState.configVersion = 2;
    }
    if (newState.configVersion < 3) {
      newState.favorites = reactive(clone(defaultSettings.favorites));
      newState.configVersion = 3;
    }
    if (newState.configVersion < 4) {
      newState.posts.lazyLoadImages = defaultSettings.posts.lazyLoadImages;
      newState.configVersion = 4;
    }
    if (newState.configVersion < 5) {
      if (!newState.shortcuts.some((s) => s.action === focusSearchShortcut.action && s.sequence === focusSearchShortcut.sequence)) {
        newState.shortcuts.push(focusSearchShortcut);
      }
      newState.configVersion = 5;
    }
    if (newState.configVersion < 6) {
      // remove need for fallbacks in stores
      if (!newState.appearance.toolbar) {
        newState.appearance.toolbar = defaultSettings.appearance.toolbar;
      }
      if (typeof newState.posts.fullscreenZoomUiMode !== "number") {
        newState.posts.fullscreenZoomUiMode = defaultSettings.posts.fullscreenZoomUiMode;
      }
      if (!newState.posts.dataSaver) {
        newState.posts.dataSaver = DataSaverType.auto;
      }
      newState.configVersion = 6;
    }
    if (newState.configVersion < 7) {
      for (const shortcut of fullscreenFavoriteShortcuts) {
        if (!newState.shortcuts.some((s) => s.action === shortcut.action && s.sequence === shortcut.sequence)) {
          newState.shortcuts.push(shortcut);
        }
      }
      newState.configVersion = 7;
    }
    if (newState.configVersion < 8) {
      newState.posts.autoLoadNext = defaultSettings.posts.autoLoadNext;
      newState.configVersion = 8;
    }
    if (newState.configVersion < 9) {
      newState.misc = reactive(clone(defaultSettings.misc));
      newState.configVersion = 9;
    }
    if (newState.configVersion < 10) {
      newState.searches = reactive(clone(defaultSettings.searches));
      newState.configVersion = 10;
    }
    if (newState.configVersion < 11) {
      const raw = newState.blacklist?.tags as unknown;
      if (Array.isArray(raw)) {
        const alreadyNested = raw.every((row) => Array.isArray(row));
        if (!alreadyNested) {
          newState.blacklist.tags = reactive((raw as string[]).map((tag) => [String(tag)]));
        } else {
          newState.blacklist.tags = reactive((raw as string[][]).map((row) => (Array.isArray(row) ? row.map((t) => String(t)) : [String(row)])));
        }
      } else {
        newState.blacklist = reactive({
          ...newState.blacklist,
          tags: [],
          mode: newState.blacklist?.mode ?? defaultSettings.blacklist.mode,
          hideServerSideBlacklisted: newState.blacklist?.hideServerSideBlacklisted ?? defaultSettings.blacklist.hideServerSideBlacklisted,
        });
      }
      if (!newState.appearance) {
        newState.appearance = reactive(clone(defaultSettings.appearance));
      }
      newState.appearance.hideGithubInfo = defaultSettings.appearance.hideGithubInfo;
      if (newState.blacklist) {
        newState.blacklist.hideServerSideBlacklisted = newState.blacklist.hideServerSideBlacklisted ?? defaultSettings.blacklist.hideServerSideBlacklisted;
      }
      newState.configVersion = 11;
    }
    if (newState.configVersion < 12) {
      newState.appearance.hideMigrationInfo = defaultSettings.appearance.hideMigrationInfo;
      newState.configVersion = 12;
    }
    if (newState.configVersion < 13) {
      newState.posts.fullWidthFeed = defaultSettings.posts.fullWidthFeed;
      newState.posts.slideshowIntervalMs = defaultSettings.posts.slideshowIntervalMs;
      if (!newState.shortcuts.some((s) => s.action === "fullscreen_slideshow_toggle")) {
        newState.shortcuts.push(clone(fullscreenSlideshowShortcut));
      }

      const fav = newState.favorites as {
        groups?: FavoriteTagGroup[];
        tags: FavoriteTagEntry[] | { [category: string]: { [tag: string]: true | string } };
      };
      if (!Array.isArray(fav.groups) || !Array.isArray(fav.tags)) {
        const oldMap = fav.tags && !Array.isArray(fav.tags) ? (fav.tags as { [category: string]: { [tag: string]: true | string } }) : {};
        const groups: FavoriteTagGroup[] = [
          {
            id: UNGROUPED_FAVORITE_GROUP_ID,
            name: "Ungrouped",
            collapsed: false,
            order: 0,
          },
        ];
        const tags: FavoriteTagEntry[] = [];
        let groupOrder = 1;
        for (const [category, tagMap] of Object.entries(oldMap)) {
          const groupId = `migrated-${category}`;
          groups.push({
            id: groupId,
            name: category,
            collapsed: false,
            order: groupOrder++,
          });
          let tagOrder = 0;
          for (const [name, display] of Object.entries(tagMap || {})) {
            tags.push({
              id: `tag-${category}-${encodeURIComponent(name)}`,
              name,
              category,
              display: typeof display === "string" ? display : undefined,
              groupId,
              order: tagOrder++,
            });
          }
        }
        newState.favorites = reactive({ groups, tags });
      }
      newState.configVersion = 13;
    }
    if (newState.configVersion < 14) {
      newState.posts.saveLocal = reactive(clone(defaultSettings.posts.saveLocal));
      const ensureButton = (list: typeof newState.posts.buttons) => {
        if (!list.includes("save_local")) list.push("save_local");
      };
      ensureButton(newState.posts.fullscreenButtons);
      ensureButton(newState.posts.detailsButtons);
      newState.configVersion = 14;
    }
    if (newState.configVersion < 15) {
      if (!newState.posts.buttons.includes("save_local")) {
        newState.posts.buttons.push("save_local");
      }
      newState.configVersion = 15;
    }
    if (newState.configVersion < 16) {
      const url = newState.misc?.urls?.e621 || "";
      const legacyAi =
        url.includes("e6ai") || url.includes("e926");
      const mode = legacyAi ? ("floofgens" as const) : ("e621" as const);
      newState.activeMode = mode;
      newState.profiles = {
        e621: createEmptySiteProfile("e621"),
        blep: createEmptySiteProfile("blep"),
        floofgens: createEmptySiteProfile("floofgens"),
        local: createEmptySiteProfile("local"),
        tailspace: createEmptySiteProfile("tailspace"),
        u18chan: createEmptySiteProfile("u18chan"),
        news: createEmptySiteProfile("news"),
        furbooru: createEmptySiteProfile("furbooru"),
        inkbunny: createEmptySiteProfile("inkbunny"),
        furaffinity: createEmptySiteProfile("furaffinity"),
        weasyl: createEmptySiteProfile("weasyl"),
        itaku: createEmptySiteProfile("itaku"),
        sofurry: createEmptySiteProfile("sofurry"),
        murrtube: createEmptySiteProfile("murrtube"),
        badpups: createEmptySiteProfile("badpups"),
        video: createEmptySiteProfile("video"),
        unified: createEmptySiteProfile("unified"),
      };
      // Current flat fields become the active mode's profile (usually e621).
      newState.profiles[mode] = profileFromMirrors({
        ...newState,
        activeMode: mode,
        profiles: newState.profiles,
      } as ISettingsServiceState);
      if (mode === "e621") {
        newState.profiles.floofgens = createEmptySiteProfile("floofgens");
      } else {
        newState.profiles.e621 = createEmptySiteProfile("e621");
        // Keep default Hot/Popular on e621 for when user switches back.
        newState.profiles.e621.searches = clone(defaultSettings.profiles.e621.searches);
      }
      newState.configVersion = 16;
    }
    if (newState.configVersion < 17) {
      if (!newState.profiles) {
        newState.profiles = {
          e621: createEmptySiteProfile("e621"),
          blep: createEmptySiteProfile("blep"),
          floofgens: createEmptySiteProfile("floofgens"),
          local: createEmptySiteProfile("local"),
          tailspace: createEmptySiteProfile("tailspace"),
          u18chan: createEmptySiteProfile("u18chan"),
          news: createEmptySiteProfile("news"),
          furbooru: createEmptySiteProfile("furbooru"),
          inkbunny: createEmptySiteProfile("inkbunny"),
          furaffinity: createEmptySiteProfile("furaffinity"),
          weasyl: createEmptySiteProfile("weasyl"),
          itaku: createEmptySiteProfile("itaku"),
          sofurry: createEmptySiteProfile("sofurry"),
          murrtube: createEmptySiteProfile("murrtube"),
          badpups: createEmptySiteProfile("badpups"),
          video: createEmptySiteProfile("video"),
          unified: createEmptySiteProfile("unified"),
        };
      } else {
        newState.profiles.local = newState.profiles.local || createEmptySiteProfile("local");
      }
      newState.configVersion = 17;
    }
    if (newState.configVersion < 18) {
      (newState.posts as { localDirectoryName?: string | null }).localDirectoryName =
        null;
      newState.configVersion = 18;
    }
    if (newState.configVersion < 19) {
      newState.posts.cardAutoNext = false;
      newState.posts.cardAutoNextIntervalMs = newState.posts.slideshowIntervalMs || 15000;
      newState.configVersion = 19;
    }
    if (newState.configVersion < 20) {
      newState.posts.compactCards = false;
      newState.posts.videoVolume = 1;
      newState.posts.videoMuted = true;
      newState.posts.videoPlaybackRate = 1;
      newState.configVersion = 20;
    }
    if (newState.configVersion < 21) {
      // Old vim triad: j=exit, h=prev, l=next → match feed j=next, k=prev.
      const shortcuts = [...(newState.shortcuts || [])];
      const isOldExitJ = (s: { action: string; sequence: string }) => s.sequence === "j" && s.action === "fullscreen_exit";
      const isOldPrevH = (s: { action: string; sequence: string }) => s.sequence === "h" && s.action === "fullscreen_previous_post";
      const isOldNextL = (s: { action: string; sequence: string }) => s.sequence === "l" && s.action === "fullscreen_next_post";
      const hadOldTriad = shortcuts.some((s) => isOldExitJ(s) || isOldPrevH(s) || isOldNextL(s));
      let next = shortcuts.filter((s) => !isOldExitJ(s) && !isOldPrevH(s) && !isOldNextL(s));
      if (hadOldTriad) {
        next = next.filter((s) => s.sequence !== "j" && s.sequence !== "k");
        next.push({ action: "fullscreen_next_post", sequence: "j" }, { action: "fullscreen_previous_post", sequence: "k" });
      }
      newState.shortcuts = reactive(next);
      newState.configVersion = 21;
    }
    if (newState.configVersion < 22) {
      newState.posts.feedLayout = "list";
      newState.configVersion = 22;
    }
    if (newState.configVersion < 23) {
      if (newState.profiles && !newState.profiles.furbooru) {
        newState.profiles.furbooru = createEmptySiteProfile("furbooru");
      }
      newState.configVersion = 23;
    }
    if (newState.configVersion < 24) {
      if (newState.profiles && !newState.profiles.inkbunny) {
        newState.profiles.inkbunny = createEmptySiteProfile("inkbunny");
      }
      newState.configVersion = 24;
    }
    if (newState.configVersion < 25) {
      // Saved searches gain collapsible groups (ids + groupId + order).
      newState.searches = reactive(normalizeSavedSearches(newState.searches)) as ISettingsServiceState["searches"];
      if (newState.profiles) {
        for (const mode of Object.keys(newState.profiles) as Array<keyof typeof newState.profiles>) {
          const profile = newState.profiles[mode];
          if (!profile) continue;
          profile.searches = normalizeSavedSearches(profile.searches);
        }
      }
      newState.configVersion = 25;
    }
    if (newState.configVersion < 26) {
      if (newState.profiles && !newState.profiles.unified) {
        newState.profiles.unified = createEmptySiteProfile("unified");
      }
      newState.configVersion = 26;
    }
    if (newState.configVersion < 27) {
      if (newState.profiles && !newState.profiles.furaffinity) {
        newState.profiles.furaffinity = createEmptySiteProfile("furaffinity");
      }
      if (newState.profiles?.unified?.unifiedSites) {
        if (newState.profiles.unified.unifiedSites.furaffinity === undefined) {
          newState.profiles.unified.unifiedSites.furaffinity = true;
        }
      }
      newState.configVersion = 27;
    }
    if (newState.configVersion < 28) {
      if (!newState.savedPosts) {
        newState.savedPosts = {
        entries: [],
        collections: [],
        continueByCollectionId: {},
      };
      } else if (!Array.isArray(newState.savedPosts.entries)) {
        newState.savedPosts.entries = [];
      }
      const ensureBookmark = (list: typeof newState.posts.buttons) => {
        if (!list.includes("bookmark")) list.push("bookmark");
      };
      ensureBookmark(newState.posts.buttons);
      ensureBookmark(newState.posts.fullscreenButtons);
      ensureBookmark(newState.posts.detailsButtons);
      newState.configVersion = 28;
    }
    if (newState.configVersion < 29) {
      newState.posts.alwaysCollapseToolbar = false;
      newState.configVersion = 29;
    }
    if (newState.configVersion < 30) {
      newState.posts.animateFeedGifs = true;
      newState.posts.autoplayFeedVideo = true;
      newState.posts.autoplayFeedVideoSilent = true;
      newState.configVersion = 30;
    }
    if (newState.configVersion < 31) {
      for (const shortcut of historyNavigationShortcuts) {
        if (!newState.shortcuts.some((s) => s.action === shortcut.action && s.sequence === shortcut.sequence)) {
          newState.shortcuts.push(shortcut);
        }
      }
      newState.configVersion = 31;
    }
    if (newState.configVersion < 32) {
      newState.appearance.pawCursor = defaultSettings.appearance.pawCursor;
      newState.configVersion = 32;
    }
    if (newState.configVersion < 33) {
      newState.watchedPools = { entries: [] };
      newState.configVersion = 33;
    }
    if (newState.configVersion < 34) {
      if (newState.profiles?.unified) {
        if (
          newState.profiles.unified.unifiedFeedSource !== "search" &&
          newState.profiles.unified.unifiedFeedSource !== "following"
        ) {
          newState.profiles.unified.unifiedFeedSource = "search";
        }
      }
      newState.configVersion = 34;
    }
    if (newState.configVersion < 35) {
      if (!newState.posts.playbackPrefs) {
        newState.posts.playbackPrefs = {};
      }
      newState.configVersion = 35;
    }
    if (newState.configVersion < 36) {
      // Sidebar declutter: shorter default tag suggestion list.
      if (
        newState.posts.sidebarSuggestionLimit === 40 ||
        newState.posts.sidebarSuggestionLimit == null
      ) {
        newState.posts.sidebarSuggestionLimit = 12;
      }
      newState.configVersion = 36;
    }
    if (newState.configVersion < 37) {
      // Weasyl / Itaku join the other Unified children as on-by-default.
      // Only fill missing keys — do not wipe intentional disables.
      if (newState.profiles?.unified?.unifiedSites) {
        if (newState.profiles.unified.unifiedSites.weasyl === undefined) {
          newState.profiles.unified.unifiedSites.weasyl = true;
        }
        if (newState.profiles.unified.unifiedSites.itaku === undefined) {
          newState.profiles.unified.unifiedSites.itaku = true;
        }
      }
      newState.configVersion = 37;
    }
    if (newState.configVersion < 38) {
      if (!newState.artistDashboard) {
        newState.artistDashboard = { recentArtists: [] };
      } else if (!Array.isArray(newState.artistDashboard.recentArtists)) {
        newState.artistDashboard.recentArtists = [];
      }
      newState.configVersion = 38;
    }
    if (newState.configVersion < 39) {
      // Watched pools gain optional last-seen snapshot fields (filled on open/hydrate).
      newState.configVersion = 39;
    }
    if (newState.configVersion < 40) {
      if (!newState.appearance.colorScheme) {
        newState.appearance.colorScheme = newState.appearance.dark ? "dark" : "light";
      }
      newState.configVersion = 40;
    }
    if (newState.configVersion < 41) {
      if (!newState.misc) {
        newState.misc = { urls: { e621: "https://e621.net/", proxy: "/api/" }, debugLogging: true };
      } else if (newState.misc.debugLogging === undefined) {
        newState.misc.debugLogging = true;
      }
      newState.configVersion = 41;
    }
    if (newState.configVersion < 42) {
      if (!newState.profiles) {
        newState.profiles = {
          e621: createEmptySiteProfile("e621"),
          blep: createEmptySiteProfile("blep"),
          floofgens: createEmptySiteProfile("floofgens"),
          local: createEmptySiteProfile("local"),
          tailspace: createEmptySiteProfile("tailspace"),
          u18chan: createEmptySiteProfile("u18chan"),
          news: createEmptySiteProfile("news"),
          furbooru: createEmptySiteProfile("furbooru"),
          inkbunny: createEmptySiteProfile("inkbunny"),
          furaffinity: createEmptySiteProfile("furaffinity"),
          weasyl: createEmptySiteProfile("weasyl"),
          itaku: createEmptySiteProfile("itaku"),
          sofurry: createEmptySiteProfile("sofurry"),
          murrtube: createEmptySiteProfile("murrtube"),
          badpups: createEmptySiteProfile("badpups"),
          video: createEmptySiteProfile("video"),
          unified: createEmptySiteProfile("unified"),
        };
      } else if (!newState.profiles.news) {
        newState.profiles.news = createEmptySiteProfile("news");
      }
      newState.configVersion = 42;
    }
    if (newState.configVersion < 43) {
      if (!newState.news) {
        newState.news = {
          readIds: [],
          saved: [],
          layout: "list",
          readerFontScale: "md",
          readerWidth: "normal",
        };
      } else {
        if (!Array.isArray(newState.news.readIds)) {
          newState.news.readIds = [];
        }
        if (!Array.isArray(newState.news.saved)) {
          newState.news.saved = [];
        }
        if (
          newState.news.layout !== "list" &&
          newState.news.layout !== "magazine"
        ) {
          newState.news.layout = "list";
        }
      }
      newState.configVersion = 43;
    }
    if (newState.configVersion < 44) {
      if (!newState.profiles?.unified) {
        newState.profiles = newState.profiles || ({} as Record<SiteMode, SiteProfile>);
        newState.profiles.unified = createEmptySiteProfile("unified");
      }
      if (newState.profiles.unified.unifiedIncludeTailspaceComics === undefined) {
        newState.profiles.unified.unifiedIncludeTailspaceComics = true;
      }
      newState.configVersion = 44;
    }
    if (newState.configVersion < 45) {
      if (!newState.appearance) {
        newState.appearance = reactive(clone(defaultSettings.appearance));
      }
      if (
        !newState.appearance.dismissedTips ||
        typeof newState.appearance.dismissedTips !== "object"
      ) {
        newState.appearance.dismissedTips = {};
      }
      newState.configVersion = 45;
    }
    if (newState.configVersion < 46) {
      newState.watchedComics = { entries: [] };
      newState.configVersion = 46;
    }
    if (newState.configVersion < 47) {
      newState.previousModeBeforeUnified = null;
      newState.configVersion = 47;
    }
    if (newState.configVersion < 48) {
      if (newState.posts) newState.posts.sfwOnly = false;
      newState.configVersion = 48;
    }
    if (newState.configVersion < 49) {
      const raw = newState as ISettingsServiceState & {
        flayrahNews?: {
          readIds?: unknown[];
          saved?: Array<Record<string, unknown>>;
          layout?: string;
        };
        profiles?: Record<string, SiteProfile | undefined> & {
          flayrah?: SiteProfile;
        };
      };
      if (raw.profiles?.flayrah && !raw.profiles.news) {
        const legacyProfile = raw.profiles.flayrah;
        raw.profiles.news = {
          ...createEmptySiteProfile("news"),
          ...legacyProfile,
          // Keep empty base — News home is source-specific.
          baseUrl: "",
        };
      }
      if (raw.profiles && "flayrah" in raw.profiles) {
        delete (raw.profiles as { flayrah?: SiteProfile }).flayrah;
      }
      const legacyNews = raw.flayrahNews || raw.news;
      const readIds: string[] = [];
      const seenRead = new Set<string>();
      for (const id of legacyNews?.readIds || []) {
        let next: string | null = null;
        if (typeof id === "string" && /^(flayrah|dogpatch|infurnation|fwg):\d+$/i.test(id)) {
          const m = id.match(/^(flayrah|dogpatch|infurnation|fwg):(\d+)$/i);
          if (m) next = `${m[1].toLowerCase()}:${m[2]}`;
        } else if (typeof id === "number" && Number.isFinite(id) && id > 0) {
          next = `flayrah:${Math.floor(id)}`;
        } else if (typeof id === "string") {
          const n = parseInt(id, 10);
          if (Number.isFinite(n) && n > 0 && String(n) === id.trim()) {
            next = `flayrah:${n}`;
          }
        }
        if (next && !seenRead.has(next)) {
          seenRead.add(next);
          readIds.push(next);
        }
      }
      const saved: NewsState["saved"] = [];
      const seenSaved = new Set<string>();
      for (const entry of legacyNews?.saved || []) {
        if (!entry || typeof entry !== "object") continue;
        const rawId = entry.id;
        let id: string | null = null;
        if (typeof rawId === "string" && /^(flayrah|dogpatch|infurnation|fwg):\d+$/i.test(rawId)) {
          const m = rawId.match(/^(flayrah|dogpatch|infurnation|fwg):(\d+)$/i);
          if (m) id = `${m[1].toLowerCase()}:${m[2]}`;
        } else if (typeof rawId === "number" && rawId > 0) {
          id = `flayrah:${Math.floor(rawId)}`;
        } else if (typeof rawId === "string") {
          const n = parseInt(rawId, 10);
          if (Number.isFinite(n) && n > 0 && String(n) === rawId.trim()) {
            id = `flayrah:${n}`;
          }
        }
        if (!id || seenSaved.has(id)) continue;
        seenSaved.add(id);
        const source =
          id.startsWith("dogpatch:")
            ? ("dogpatch" as const)
            : id.startsWith("infurnation:")
              ? ("infurnation" as const)
              : id.startsWith("fwg:")
                ? ("fwg" as const)
                : ("flayrah" as const);
        saved.push({
          id,
          title: typeof entry.title === "string" ? entry.title : "",
          link: typeof entry.link === "string" ? entry.link : "",
          author: typeof entry.author === "string" ? entry.author : "",
          thumbUrl:
            typeof entry.thumbUrl === "string" || entry.thumbUrl === null
              ? (entry.thumbUrl as string | null)
              : null,
          savedAt:
            typeof entry.savedAt === "number" && Number.isFinite(entry.savedAt)
              ? entry.savedAt
              : Date.now(),
          source,
        });
      }
      raw.news = {
        readIds,
        saved,
        layout: legacyNews?.layout === "magazine" ? "magazine" : "list",
      };
      delete raw.flayrahNews;
      if ((raw.activeMode as string) === "flayrah") {
        raw.activeMode = "news";
      }
      if ((raw.previousModeBeforeUnified as string | null) === "flayrah") {
        raw.previousModeBeforeUnified = "news";
      }
      newState.configVersion = 49;
    }
    if (newState.configVersion < 50) {
      newState.discovery = {
        artistRadar: { cursors: {} },
        savedSearchWake: {
          byId: {},
          rules: { minScore: null, ratings: [], minTasteScore: null },
        },
        feedSeen: { byKey: {} },
      };
      newState.configVersion = 50;
    }
    if (newState.configVersion < 51) {
      const posts = newState.posts as {
        localDirectoryName?: string | null;
        localDirectoryNames?: string[];
      };
      if (Array.isArray(posts.localDirectoryNames)) {
        // already migrated
      } else if (typeof posts.localDirectoryName === "string" && posts.localDirectoryName) {
        posts.localDirectoryNames = [posts.localDirectoryName];
      } else {
        posts.localDirectoryNames = [];
      }
      delete posts.localDirectoryName;
      newState.configVersion = 51;
    }
    if (newState.configVersion < 52) {
      if (!newState.savedPosts) {
        newState.savedPosts = {
        entries: [],
        collections: [],
        continueByCollectionId: {},
      };
      } else if (!Array.isArray(newState.savedPosts.collections)) {
        newState.savedPosts.collections = [];
      }
      newState.configVersion = 52;
    }
    if (newState.configVersion < 53) {
      if (!newState.misc) {
        newState.misc = {
          urls: { e621: "https://e621.net/", proxy: "/api/" },
          debugLogging: true,
          xtraModeEnabled: false,
        };
      } else if (newState.misc.xtraModeEnabled === undefined) {
        newState.misc.xtraModeEnabled = false;
      }
      if (!newState.profiles?.murrtube) {
        if (!newState.profiles) {
          newState.profiles = {} as ISettingsServiceState["profiles"];
        }
        newState.profiles.murrtube = createEmptySiteProfile("murrtube");
      }
      if (!newState.profiles?.badpups) {
        newState.profiles.badpups = createEmptySiteProfile("badpups");
      }
      newState.configVersion = 53;
    }
    if (newState.configVersion < 54) {
      if (!newState.misc) {
        newState.misc = {
          urls: { e621: "https://e621.net/", proxy: "/api/" },
          debugLogging: true,
          videoModeEnabled: false,
        };
      } else {
        const misc = newState.misc as {
          videoModeEnabled?: boolean;
          xtraModeEnabled?: boolean;
        };
        if (misc.videoModeEnabled === undefined) {
          misc.videoModeEnabled = !!misc.xtraModeEnabled;
        }
        delete misc.xtraModeEnabled;
      }
      if (!newState.profiles) {
        newState.profiles = {} as ISettingsServiceState["profiles"];
      }
      if (!newState.profiles.video) {
        newState.profiles.video = createEmptySiteProfile("video");
      }
      const sites = {
        murrtube: true,
        badpups: true,
        ...newState.profiles.video.videoSites,
      };
      if (newState.activeMode === "murrtube" || newState.activeMode === "badpups") {
        const child = newState.activeMode;
        sites.murrtube = child === "murrtube" ? true : sites.murrtube !== false;
        sites.badpups = child === "badpups" ? true : sites.badpups !== false;
        sites[child] = true;
        syncMirrorsToActiveProfile(newState);
        newState.activeMode = "video";
      }
      newState.profiles.video.videoSites = {
        murrtube: sites.murrtube !== false,
        badpups: sites.badpups !== false,
      };
      newState.configVersion = 54;
    }
    if (newState.configVersion < 55) {
      if (newState.posts.videoModeAutoplayFeedVideo === undefined) {
        // Default on (same as global autoplay); independent thereafter.
        newState.posts.videoModeAutoplayFeedVideo = true;
      }
      newState.configVersion = 55;
    }
    if (newState.configVersion < 56) {
      newState.watchedU18chan = { entries: [] };
      newState.configVersion = 56;
    }
    if (newState.configVersion < 57) {
      // Prefer tags search space: collapse Score/Favs/… behind ⋮ by default.
      // Opt out in Post settings → Always collapse toolbar actions.
      newState.posts.alwaysCollapseToolbar = true;
      newState.configVersion = 57;
    }
    if (newState.configVersion < 58) {
      if (!newState.discovery) {
        newState.discovery = {
          artistRadar: { cursors: {} },
          savedSearchWake: {
            byId: {},
            rules: { minScore: null, ratings: [], minTasteScore: null },
          },
          feedSeen: { byKey: {} },
        };
      } else if (!newState.discovery.feedSeen) {
        newState.discovery.feedSeen = { byKey: {} };
      }
      newState.configVersion = 58;
    }
    if (newState.configVersion < 59) {
      if (newState.posts.dedicatedGridMinPx === undefined) {
        newState.posts.dedicatedGridMinPx = 140;
      }
      newState.configVersion = 59;
    }
    if (newState.configVersion < 60) {
      const legacyE6ai = (newState.profiles as Record<string, SiteProfile | undefined>)
        ?.e6ai;
      if (legacyE6ai?.baseUrl) {
        const raw = legacyE6ai.baseUrl.trim();
        try {
          const host = new URL(raw).hostname.toLowerCase();
          if (host === "e6ai.net" || host === "www.e6ai.net") {
            legacyE6ai.baseUrl = "https://e926.net/";
          }
        } catch {
          legacyE6ai.baseUrl = "https://e926.net/";
        }
      }
      newState.configVersion = 60;
    }
    if (newState.configVersion < 61) {
      if (!newState.savedPosts) {
        newState.savedPosts = {
        entries: [],
        collections: [],
        continueByCollectionId: {},
      };
      }
      if (
        !newState.savedPosts.continueByCollectionId ||
        typeof newState.savedPosts.continueByCollectionId !== "object"
      ) {
        newState.savedPosts.continueByCollectionId = {};
      }
      newState.configVersion = 61;
    }
    if (newState.configVersion < 62) {
      if (
        !newState.artistWatchlist ||
        !Array.isArray(newState.artistWatchlist.entries)
      ) {
        newState.artistWatchlist = { entries: [] };
      }
      newState.configVersion = 62;
    }
    if (newState.configVersion < 63) {
      migrateE6aiToBlepFloofgens(newState);
      newState.configVersion = 63;
    }
    if (newState.configVersion < 64) {
      migrateArtistWatchByMode(newState);
      newState.configVersion = 64;
    }
    if (newState.configVersion < 65) {
      if (newState.posts.loadFeedVideoPreviews === undefined) {
        newState.posts.loadFeedVideoPreviews = true;
      }
      newState.configVersion = 65;
    }
    if (newState.configVersion < 66) {
      if (!newState.misc) {
        newState.misc = { urls: { e621: "https://e621.net/", proxy: "/api/" }, debugLogging: true };
      }
      if (newState.misc.trayWakeIntervalMinutes === undefined) {
        newState.misc.trayWakeIntervalMinutes = 0;
      }
      if (newState.misc.trayWakePeriodicEnabled === undefined) {
        newState.misc.trayWakePeriodicEnabled = false;
      }
      newState.configVersion = 66;
    }
    if (newState.configVersion < 67) {
      if (!newState.readerContinue) {
        newState.readerContinue = { pools: {}, tailspaceComics: {} };
      }
      if (!newState.downloadHistory?.rows) {
        newState.downloadHistory = { rows: [] };
      }
      if (!newState.discovery.watchedTray) {
        newState.discovery.watchedTray = {
          poolsNew: 0,
          comicsNew: 0,
          u18New: 0,
        };
      }
      migrateReaderContinueFromLocalStorage(newState);
      newState.configVersion = 67;
    }
    if (newState.configVersion < 68) {
      newState.configVersion = 68;
    }
    if (newState.configVersion < 69) {
      for (const entry of newState.artistWatchlist?.entries || []) {
        if (entry.searchNames && typeof entry.searchNames !== "object") {
          delete entry.searchNames;
        }
      }
      newState.configVersion = 69;
    }
    if (newState.configVersion < 70) {
      if (!newState.discovery) {
        newState.discovery = {
          artistRadar: { cursors: {} },
          savedSearchWake: {
            byId: {},
            rules: { minScore: null, ratings: [], minTasteScore: null },
          },
          feedSeen: { byKey: {} },
        };
      } else if (!newState.discovery.savedSearchWake?.rules) {
        newState.discovery.savedSearchWake = {
          ...newState.discovery.savedSearchWake,
          byId: newState.discovery.savedSearchWake?.byId || {},
          rules: { minScore: null, ratings: [], minTasteScore: null },
        };
      }
      newState.configVersion = 70;
    }
    if (newState.configVersion < 71) {
      const font =
        newState.news?.readerFontScale === "sm" ||
        newState.news?.readerFontScale === "lg"
          ? newState.news.readerFontScale
          : "md";
      const width =
        newState.news?.readerWidth === "narrow" ||
        newState.news?.readerWidth === "wide"
          ? newState.news.readerWidth
          : "normal";
      if (!newState.reader) {
        newState.reader = {
          fontScale: font,
          columnWidth: width,
          colorPreset: "default",
        };
      }
      if (!newState.news) {
        newState.news = reactive(clone(defaultSettings.news));
      }
      newState.news.readerFontScale = newState.reader.fontScale;
      newState.news.readerWidth = newState.reader.columnWidth;
      newState.configVersion = 71;
    }
    if (newState.configVersion < 72) {
      if (
        !newState.shortcuts.some(
          (s) =>
            s.action === commandPaletteShortcut.action &&
            s.sequence === commandPaletteShortcut.sequence,
        )
      ) {
        newState.shortcuts.push(clone(commandPaletteShortcut));
      }
      newState.configVersion = 72;
    }
    if (newState.configVersion < 73) {
      if (!newState.localSmartFolders?.entries) {
        newState.localSmartFolders = reactive(
          clone(defaultSettings.localSmartFolders),
        );
      }
      newState.configVersion = 73;
    }
    if (newState.configVersion < 74) {
      if (newState.misc && newState.misc.hostSnapshotEncrypt === undefined) {
        newState.misc.hostSnapshotEncrypt = false;
      }
      newState.configVersion = 74;
    }
    if (
      newState.previousModeBeforeUnified !== null &&
      newState.previousModeBeforeUnified !== undefined &&
      typeof newState.previousModeBeforeUnified !== "string"
    ) {
      newState.previousModeBeforeUnified = null;
    }
    if (newState.previousModeBeforeUnified === undefined) {
      newState.previousModeBeforeUnified = null;
    }

    if (!newState.localSmartFolders?.entries) {
      newState.localSmartFolders = reactive(clone(defaultSettings.localSmartFolders));
    }
    if (!newState.watchedPools || !Array.isArray(newState.watchedPools.entries)) {
      newState.watchedPools = { entries: [] };
    }
    if (!newState.watchedComics || !Array.isArray(newState.watchedComics.entries)) {
      newState.watchedComics = { entries: [] };
    }
    if (!newState.watchedU18chan || !Array.isArray(newState.watchedU18chan.entries)) {
      newState.watchedU18chan = { entries: [] };
    }
    if (!newState.savedPosts || !Array.isArray(newState.savedPosts.entries)) {
      newState.savedPosts = {
        entries: [],
        collections: [],
        continueByCollectionId: {},
      };
    } else {
      if (!Array.isArray(newState.savedPosts.collections)) {
        newState.savedPosts.collections = [];
      }
      if (
        !newState.savedPosts.continueByCollectionId ||
        typeof newState.savedPosts.continueByCollectionId !== "object"
      ) {
        newState.savedPosts.continueByCollectionId = {};
      }
    }
    if (!newState.news) {
      newState.news = {
        readIds: [],
        saved: [],
        layout: "list",
        readerFontScale: "md",
        readerWidth: "normal",
      };
    } else {
      if (!Array.isArray(newState.news.readIds)) {
        newState.news.readIds = [];
      }
      if (!Array.isArray(newState.news.saved)) {
        newState.news.saved = [];
      }
      if (!Array.isArray(newState.news.customFeeds)) {
        newState.news.customFeeds = [];
      }
      if (
        newState.news.layout !== "list" &&
        newState.news.layout !== "magazine"
      ) {
        newState.news.layout = "list";
      }
      if (
        newState.news.readerFontScale !== "sm" &&
        newState.news.readerFontScale !== "md" &&
        newState.news.readerFontScale !== "lg"
      ) {
        newState.news.readerFontScale = "md";
      }
      if (
        newState.news.readerWidth !== "narrow" &&
        newState.news.readerWidth !== "normal" &&
        newState.news.readerWidth !== "wide"
      ) {
        newState.news.readerWidth = "normal";
      }
    }
    if (!newState.artistDashboard || !Array.isArray(newState.artistDashboard.recentArtists)) {
      newState.artistDashboard = { recentArtists: [] };
    }
    if (newState.appearance) {
      if (newState.appearance.pawCursor === undefined) {
        newState.appearance.pawCursor = true;
      }
      if (
        !newState.appearance.dismissedTips ||
        typeof newState.appearance.dismissedTips !== "object"
      ) {
        newState.appearance.dismissedTips = {};
      }
      if (
        newState.appearance.colorScheme !== "system" &&
        newState.appearance.colorScheme !== "dark" &&
        newState.appearance.colorScheme !== "light"
      ) {
        newState.appearance.colorScheme = newState.appearance.dark ? "dark" : "light";
      }
      if (!newState.appearance.transition) {
        newState.appearance.transition = { fullscreen: "slide", route: "fade" };
      } else if (!newState.appearance.transition.route) {
        newState.appearance.transition.route = "fade";
      }
    }
    if (newState.posts.sidebarSuggestionLimit == null) {
      newState.posts.sidebarSuggestionLimit = 12;
    }
    clampPostLimits(newState.posts, defaultSettings.posts);
    clampHistoryMaxLength(newState.history, defaultSettings.history.maxLength);

    // Ensure profiles exist even if a partial export skipped them.
    if (!newState.profiles) {
      newState.profiles = {
        e621: createEmptySiteProfile("e621"),
        blep: createEmptySiteProfile("blep"),
        floofgens: createEmptySiteProfile("floofgens"),
        local: createEmptySiteProfile("local"),
        tailspace: createEmptySiteProfile("tailspace"),
        u18chan: createEmptySiteProfile("u18chan"),
        news: createEmptySiteProfile("news"),
        furbooru: createEmptySiteProfile("furbooru"),
        inkbunny: createEmptySiteProfile("inkbunny"),
        furaffinity: createEmptySiteProfile("furaffinity"),
        weasyl: createEmptySiteProfile("weasyl"),
        itaku: createEmptySiteProfile("itaku"),
        sofurry: createEmptySiteProfile("sofurry"),
        murrtube: createEmptySiteProfile("murrtube"),
        badpups: createEmptySiteProfile("badpups"),
        video: createEmptySiteProfile("video"),
        unified: createEmptySiteProfile("unified"),
      };
    }
    newState.profiles.e621 = newState.profiles.e621 || createEmptySiteProfile("e621");
    newState.profiles.blep = newState.profiles.blep || createEmptySiteProfile("blep");
    newState.profiles.floofgens =
      newState.profiles.floofgens || createEmptySiteProfile("floofgens");
    newState.profiles.local = newState.profiles.local || createEmptySiteProfile("local");
    newState.profiles.tailspace = newState.profiles.tailspace || createEmptySiteProfile("tailspace");
    newState.profiles.u18chan = newState.profiles.u18chan || createEmptySiteProfile("u18chan");
    newState.profiles.news = newState.profiles.news || createEmptySiteProfile("news");
    newState.profiles.furbooru = newState.profiles.furbooru || createEmptySiteProfile("furbooru");
    newState.profiles.inkbunny = newState.profiles.inkbunny || createEmptySiteProfile("inkbunny");
    newState.profiles.furaffinity = newState.profiles.furaffinity || createEmptySiteProfile("furaffinity");
    newState.profiles.weasyl = newState.profiles.weasyl || createEmptySiteProfile("weasyl");
    newState.profiles.itaku = newState.profiles.itaku || createEmptySiteProfile("itaku");
    newState.profiles.sofurry = newState.profiles.sofurry || createEmptySiteProfile("sofurry");
    newState.profiles.murrtube = newState.profiles.murrtube || createEmptySiteProfile("murrtube");
    newState.profiles.badpups = newState.profiles.badpups || createEmptySiteProfile("badpups");
    newState.profiles.video = newState.profiles.video || createEmptySiteProfile("video");
    newState.profiles.unified = newState.profiles.unified || createEmptySiteProfile("unified");
    if (!newState.profiles.video.videoSites) {
      newState.profiles.video.videoSites = { murrtube: true, badpups: true };
    } else {
      newState.profiles.video.videoSites = {
        murrtube: newState.profiles.video.videoSites.murrtube !== false,
        badpups: newState.profiles.video.videoSites.badpups !== false,
      };
    }
    if (!newState.profiles.unified.unifiedSites) {
      newState.profiles.unified.unifiedSites = {
        e621: true,
        blep: true,
        floofgens: true,
        furbooru: true,
        inkbunny: true,
        furaffinity: true,
        weasyl: true,
        itaku: true,
        sofurry: true,
      };
    } else if (newState.profiles.unified.unifiedSites.furaffinity === undefined) {
      newState.profiles.unified.unifiedSites.furaffinity = true;
    }
    if (newState.profiles.unified.unifiedSites.weasyl === undefined) {
      newState.profiles.unified.unifiedSites.weasyl = true;
    }
    if (newState.profiles.unified.unifiedSites.itaku === undefined) {
      newState.profiles.unified.unifiedSites.itaku = true;
    }
    if (newState.profiles.unified.unifiedSites.sofurry === undefined) {
      newState.profiles.unified.unifiedSites.sofurry = true;
    }
    if (
      newState.profiles.unified.unifiedFeedSource !== "search" &&
      newState.profiles.unified.unifiedFeedSource !== "following"
    ) {
      newState.profiles.unified.unifiedFeedSource = "search";
    }
    if (newState.profiles.unified.unifiedIncludeTailspaceComics === undefined) {
      newState.profiles.unified.unifiedIncludeTailspaceComics = true;
    }
    if (!newState.profiles.e621.account) {
      // Do NOT copy active-mode mirrors here: account/blacklist/etc. may
      // reflect a different site (e.g. e6ai at export time).  Merge any
      // partial e621 profile over a clean default instead.
      newState.profiles.e621 = {
        ...createEmptySiteProfile("e621"),
        ...newState.profiles.e621,
      };
    }
    // Local mode needs FSA (Chromium) or Tauri. Fall back quietly otherwise.
    // Sync live mirrors into the Local profile first (same as SiteModeStore).
    if (newState.activeMode === "local" && !supportsLocalBrowse()) {
      syncMirrorsToActiveProfile(newState);
      newState.activeMode = "e621";
    }
    if (
      newState.activeMode !== "e621" &&
      newState.activeMode !== "blep" &&
      newState.activeMode !== "floofgens" &&
      newState.activeMode !== "local" &&
      newState.activeMode !== "tailspace" &&
      newState.activeMode !== "furbooru" &&
      newState.activeMode !== "inkbunny" &&
      newState.activeMode !== "furaffinity" &&
      newState.activeMode !== "weasyl" &&
      newState.activeMode !== "itaku" &&
      newState.activeMode !== "sofurry" &&
      newState.activeMode !== "murrtube" &&
      newState.activeMode !== "badpups" &&
      newState.activeMode !== "video" &&
      newState.activeMode !== "news" &&
      newState.activeMode !== "u18chan" &&
      newState.activeMode !== "unified"
    ) {
      newState.activeMode = "e621";
    }
    // Legacy top-level XTRA modes → Video hub.
    if (newState.activeMode === "murrtube" || newState.activeMode === "badpups") {
      const child = newState.activeMode;
      if (!newState.profiles.video) {
        newState.profiles.video = createEmptySiteProfile("video");
      }
      newState.profiles.video.videoSites = {
        murrtube: child === "murrtube" || newState.profiles.video.videoSites?.murrtube !== false,
        badpups: child === "badpups" || newState.profiles.video.videoSites?.badpups !== false,
      };
      newState.profiles.video.videoSites[child] = true;
      syncMirrorsToActiveProfile(newState);
      newState.activeMode = "video";
    }
    // Video mode requires the setting and is blocked while SFW only is on.
    if (
      newState.activeMode === "video" &&
      (!newState.misc?.videoModeEnabled || newState.posts?.sfwOnly)
    ) {
      syncMirrorsToActiveProfile(newState);
      newState.activeMode = "e621";
    }
    // Normalize base URLs
    newState.profiles.e621.baseUrl = newState.profiles.e621.baseUrl || SITE_MODE_URLS.e621;
    newState.profiles.blep.baseUrl =
      newState.profiles.blep.baseUrl || SITE_MODE_URLS.blep;
    newState.profiles.floofgens.baseUrl =
      newState.profiles.floofgens.baseUrl || SITE_MODE_URLS.floofgens;
    newState.profiles.furbooru.baseUrl = newState.profiles.furbooru.baseUrl || SITE_MODE_URLS.furbooru;
    newState.profiles.inkbunny.baseUrl = newState.profiles.inkbunny.baseUrl || SITE_MODE_URLS.inkbunny;
    newState.profiles.furaffinity.baseUrl = newState.profiles.furaffinity.baseUrl || SITE_MODE_URLS.furaffinity;
    if (!newState.profiles.weasyl) {
      newState.profiles.weasyl = createEmptySiteProfile("weasyl");
    }
    newState.profiles.weasyl.baseUrl = newState.profiles.weasyl.baseUrl || SITE_MODE_URLS.weasyl;
    if (!newState.profiles.itaku) {
      newState.profiles.itaku = createEmptySiteProfile("itaku");
    }
    newState.profiles.itaku.baseUrl = newState.profiles.itaku.baseUrl || SITE_MODE_URLS.itaku;
    if (!newState.profiles.sofurry) {
      newState.profiles.sofurry = createEmptySiteProfile("sofurry");
    }
    newState.profiles.sofurry.baseUrl = newState.profiles.sofurry.baseUrl || SITE_MODE_URLS.sofurry;
    if (!newState.profiles.murrtube) {
      newState.profiles.murrtube = createEmptySiteProfile("murrtube");
    }
    newState.profiles.murrtube.baseUrl = newState.profiles.murrtube.baseUrl || SITE_MODE_URLS.murrtube;
    if (!newState.profiles.badpups) {
      newState.profiles.badpups = createEmptySiteProfile("badpups");
    }
    newState.profiles.badpups.baseUrl = newState.profiles.badpups.baseUrl || SITE_MODE_URLS.badpups;
    if (!newState.profiles.video) {
      newState.profiles.video = createEmptySiteProfile("video");
    }
    newState.profiles.video.baseUrl = newState.profiles.video.baseUrl || SITE_MODE_URLS.video;
    if (!newState.profiles.video.videoSites) {
      newState.profiles.video.videoSites = { murrtube: true, badpups: true };
    }
    if (!newState.profiles.tailspace) {
      newState.profiles.tailspace = createEmptySiteProfile("tailspace");
    }
    newState.profiles.tailspace.baseUrl = newState.profiles.tailspace.baseUrl || SITE_MODE_URLS.tailspace;
    if (!newState.profiles.u18chan) {
      newState.profiles.u18chan = createEmptySiteProfile("u18chan");
    }
    newState.profiles.u18chan.baseUrl =
      newState.profiles.u18chan.baseUrl || SITE_MODE_URLS.u18chan;
    if (newState.profiles.u18chan.u18chanIncludeGore === undefined) {
      newState.profiles.u18chan.u18chanIncludeGore = false;
    }
    if (!newState.profiles.news) {
      newState.profiles.news = createEmptySiteProfile("news");
    }
    newState.profiles.news.baseUrl = newState.profiles.news.baseUrl || SITE_MODE_URLS.news;

    if (!Array.isArray(newState.posts.localDirectoryNames)) {
      newState.posts.localDirectoryNames = [];
    }
    if (newState.posts.cardAutoNext === undefined) {
      newState.posts.cardAutoNext = false;
    }
    if (newState.posts.cardAutoNextIntervalMs == null) {
      newState.posts.cardAutoNextIntervalMs = newState.posts.slideshowIntervalMs || 15000;
    }
    if (newState.posts.compactCards === undefined) {
      newState.posts.compactCards = false;
    }
    if (newState.posts.alwaysCollapseToolbar === undefined) {
      newState.posts.alwaysCollapseToolbar = true;
    }
    if (newState.posts.feedLayout !== "list" && newState.posts.feedLayout !== "grid") {
      newState.posts.feedLayout = "list";
    }
    if (newState.posts.dedicatedGridMinPx === undefined) {
      newState.posts.dedicatedGridMinPx = 140;
    } else {
      newState.posts.dedicatedGridMinPx = clampDedicatedGridMinPx(
        newState.posts.dedicatedGridMinPx,
      );
    }
    if (newState.posts.videoVolume === undefined) {
      newState.posts.videoVolume = 1;
    }
    if (newState.posts.videoMuted === undefined) {
      newState.posts.videoMuted = true;
    }
    if (newState.posts.videoPlaybackRate == null) {
      newState.posts.videoPlaybackRate = 1;
    }
    if (!newState.posts.playbackPrefs) {
      newState.posts.playbackPrefs = {};
    }
    if (newState.posts.animateFeedGifs === undefined) {
      newState.posts.animateFeedGifs = true;
    }
    if (newState.posts.loadFeedVideoPreviews === undefined) {
      newState.posts.loadFeedVideoPreviews = true;
    }
    if (newState.posts.autoplayFeedVideo === undefined) {
      newState.posts.autoplayFeedVideo = true;
    }
    if (newState.posts.autoplayFeedVideoSilent === undefined) {
      newState.posts.autoplayFeedVideoSilent = true;
    }
    if (newState.posts.videoModeAutoplayFeedVideo === undefined) {
      newState.posts.videoModeAutoplayFeedVideo = true;
    }
    if (newState.posts.sfwOnly === undefined) {
      newState.posts.sfwOnly = false;
    }
    if (newState.posts.saveLocal && newState.posts.saveLocal.openInLocalAfterSave === undefined) {
      newState.posts.saveLocal.openInLocalAfterSave = false;
    }
    if (
      !newState.discovery ||
      !newState.discovery.artistRadar ||
      !newState.discovery.savedSearchWake
    ) {
      newState.discovery = {
        artistRadar: newState.discovery?.artistRadar || { cursors: {} },
        savedSearchWake: newState.discovery?.savedSearchWake || {
          byId: {},
          rules: { minScore: null, ratings: [], minTasteScore: null },
        },
        feedSeen: newState.discovery?.feedSeen || { byKey: {} },
      };
    }
    if (!newState.discovery.savedSearchWake.rules) {
      newState.discovery.savedSearchWake.rules = {
        minScore: null,
        ratings: [],
        minTasteScore: null,
      };
    }
    if (!newState.discovery.feedSeen) {
      newState.discovery.feedSeen = { byKey: {} };
    }
    applyActiveProfileToMirrors(newState);
    if (!newState.misc) {
      newState.misc = {
        urls: { e621: "https://e621.net/", proxy: "/api/" },
        debugLogging: true,
      };
    }
    // Official Vercel proxy only allows avoonix origins; use same-origin /api/.
    if (!newState.misc?.urls?.proxy || newState.misc.urls.proxy.includes("material-e621-proxy.vercel.app")) {
      newState.misc.urls.proxy = "/api/";
    }
    if (newState.misc.debugLogging === undefined) {
      newState.misc.debugLogging = true;
    }
    if (newState.misc.videoModeEnabled === undefined) {
      newState.misc.videoModeEnabled = !!(newState.misc as { xtraModeEnabled?: boolean }).xtraModeEnabled;
    }
    delete (newState.misc as { xtraModeEnabled?: boolean }).xtraModeEnabled;
    if (assignLive) {
      setDebugLoggingEnabled(!!newState.misc.debugLogging);
      this.main.$state = newState;
    }
  }

  private saveToLocalStorage<T>(key: string, value: T): Promise<T> {
    return localforage.setItem<T>(key, value);
  }
  private getFromLocalStorage<T>(key: string): Promise<T | null> {
    return localforage.getItem<T>(key);
  }
  private deleteFromLocalStorage(key: string): Promise<void> {
    return localforage.removeItem(key);
  }
}

let persistanceService: PersistanceService | null = null;

export const usePersistanceService = () => {
  if (!persistanceService) persistanceService = new PersistanceService(useMainStore());
  return persistanceService;
};
