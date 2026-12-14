import clone from "clone";
import type { ISettingsServiceState, SiteProfile, UnifiedSites } from "./types";
import { SITE_MODE_URLS } from "./types";
import { createEmptySiteProfile } from "./siteProfiles";

const floofgensProfileEmpty = (profile: SiteProfile | undefined): boolean => {
  if (!profile) return true;
  const hasAuth =
    (profile.account?.username || "").trim() ||
    (profile.account?.apiKey || "").trim();
  const hasFaves = (profile.favorites?.tags?.length ?? 0) > 0;
  const hasSearches = (profile.searches?.entries?.length ?? 0) > 0;
  const hasBlacklist = (profile.blacklist?.tags?.length ?? 0) > 0;
  return !hasAuth && !hasFaves && !hasSearches && !hasBlacklist;
};

const remapOriginToken = (token: string): string =>
  token.startsWith("e6ai:") ? `floofgens:${token.slice("e6ai:".length)}` : token;

/** configVersion 63 — replace defunct e6ai with blep + floofgens. */
export const migrateE6aiToBlepFloofgens = (state: ISettingsServiceState): void => {
  const profiles = state.profiles as Record<string, SiteProfile | undefined>;
  const legacyE6ai = profiles.e6ai;

  if (!state.profiles.blep) {
    state.profiles.blep = createEmptySiteProfile("blep");
  }
  if (!state.profiles.floofgens) {
    state.profiles.floofgens = createEmptySiteProfile("floofgens");
  }

  if (legacyE6ai) {
    if (floofgensProfileEmpty(state.profiles.floofgens)) {
      state.profiles.floofgens = {
        ...clone(legacyE6ai),
        baseUrl: SITE_MODE_URLS.floofgens,
      };
    } else if (
      !(state.profiles.floofgens.account?.username || "").trim() &&
      (legacyE6ai.account?.username || "").trim()
    ) {
      state.profiles.floofgens.account = clone(legacyE6ai.account);
    }
    delete profiles.e6ai;
  }

  state.profiles.floofgens.baseUrl = SITE_MODE_URLS.floofgens;
  state.profiles.blep.baseUrl =
    state.profiles.blep.baseUrl || SITE_MODE_URLS.blep;

  const unified = state.profiles.unified;
  if (unified) {
    const sites = {
      ...(unified.unifiedSites as Record<string, boolean | undefined> | undefined),
    };
    const e6aiWasEnabled = sites.e6ai !== false;
    delete sites.e6ai;
    if (sites.blep === undefined) sites.blep = true;
    if (sites.floofgens === undefined) {
      sites.floofgens = e6aiWasEnabled;
    }
    unified.unifiedSites = sites as UnifiedSites;
  }

  if (state.activeMode === ("e6ai" as never)) {
    state.activeMode = "floofgens";
  }
  if (state.previousModeBeforeUnified === ("e6ai" as never)) {
    state.previousModeBeforeUnified = "floofgens";
  }

  if (state.savedPosts?.entries) {
    for (const entry of state.savedPosts.entries) {
      if ((entry.originMode as string) === "e6ai") {
        entry.originMode = "floofgens";
      }
    }
  }
  if (state.savedPosts?.collections) {
    for (const col of state.savedPosts.collections) {
      col.postKeys = col.postKeys.map(remapOriginToken);
    }
  }

  if (state.watchedPools?.entries) {
    for (const entry of state.watchedPools.entries) {
      if ((entry.originMode as string) === "e6ai") {
        entry.originMode = "floofgens";
      }
    }
  }

  const byOrigin = state.posts?.playbackPrefs?.byOrigin as
    | Record<string, unknown>
    | undefined;
  if (byOrigin?.e6ai) {
    byOrigin.floofgens = byOrigin.floofgens ?? byOrigin.e6ai;
    delete byOrigin.e6ai;
  }
};