import { previewBlacklistHitCount } from "@/misc/util/discoveryTools";
import { remapBlacklistLineForChild } from "@/services/profileListSync";
import {
  ensureSiteProfile,
  profileHasAuthMaterial,
} from "@/services/siteProfiles";
import type {
  ISettingsServiceState,
  UnifiedChildMode,
} from "@/services/types";
import { UNIFIED_CHILD_MODES } from "@/services/types";
import type { EnhancedPost } from "@/worker/ApiService";

export type FederatedCoachChildPreview = {
  mode: UnifiedChildMode;
  /** Line merged on push; null when remap drops the tag entirely. */
  remappedLine: string[] | null;
  collateral: { hits: number; total: number };
};

/** Signed-in Federated children that receive blacklist push (excludes active mode). */
export const signedInFederatedPushTargets = (
  state: ISettingsServiceState,
): UnifiedChildMode[] => {
  const out: UnifiedChildMode[] = [];
  for (const mode of UNIFIED_CHILD_MODES) {
    if (mode === state.activeMode) continue;
    const profile = ensureSiteProfile(state, mode);
    if (!profileHasAuthMaterial(mode, profile.account)) continue;
    out.push(mode);
  }
  return out;
};

export const postsForUnifiedChild = (
  posts: EnhancedPost[],
  mode: UnifiedChildMode,
): EnhancedPost[] =>
  posts.filter((p) => p.__meta?.originMode === mode);

export const previewCoachTagForChild = (
  state: ISettingsServiceState,
  mode: UnifiedChildMode,
  tag: string,
  posts: EnhancedPost[],
): FederatedCoachChildPreview => {
  const remappedLine = remapBlacklistLineForChild(mode, [tag]);
  const subset = postsForUnifiedChild(posts, mode);
  const childBl = ensureSiteProfile(state, mode).blacklist.tags;
  if (!remappedLine) {
    return {
      mode,
      remappedLine: null,
      collateral: { hits: 0, total: subset.length },
    };
  }
  return {
    mode,
    remappedLine,
    collateral: previewBlacklistHitCount(subset, childBl, remappedLine),
  };
};

export const buildFederatedCoachPreviews = (
  state: ISettingsServiceState,
  posts: EnhancedPost[],
  tags: string[],
): Record<string, FederatedCoachChildPreview[]> => {
  const targets = signedInFederatedPushTargets(state);
  const out: Record<string, FederatedCoachChildPreview[]> = {};
  if (!targets.length) return out;
  for (const tag of tags) {
    out[tag] = targets.map((mode) =>
      previewCoachTagForChild(state, mode, tag, posts),
    );
  }
  return out;
};