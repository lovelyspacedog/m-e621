import type { PostCursorLike } from "@/misc/util/discoveryTools";
import type { useDiscoveryStore } from "@/services/DiscoveryStore";
import { modeSupportsFollowing } from "@/misc/util/siteCapabilities";
import type { UnifiedChildMode } from "@/services/types";
import { UNIFIED_CHILD_MODES } from "@/services/types";

export const feedSeenFollowingKey = (mode: UnifiedChildMode): string =>
  `${mode}:following`;

/** Group merged Federated posts by child origin (newest-first per group preserved). */
export const splitPostsByUnifiedChild = (
  posts: PostCursorLike[],
): Partial<Record<UnifiedChildMode, PostCursorLike[]>> => {
  const out: Partial<Record<UnifiedChildMode, PostCursorLike[]>> = {};
  for (const post of posts) {
    const mode = post.__meta?.originMode as UnifiedChildMode | undefined;
    if (!mode || !UNIFIED_CHILD_MODES.includes(mode)) continue;
    (out[mode] ||= []).push(post);
  }
  return out;
};

type DiscoveryFeedSeen = Pick<
  ReturnType<typeof useDiscoveryStore>,
  "recordFeedSeenCheck"
>;

/** After a merged Federated Following fetch, refresh per-child +N cursors. */
export const recordFederatedFollowingByChild = (
  discovery: DiscoveryFeedSeen,
  posts: PostCursorLike[],
  modes: UnifiedChildMode[],
) => {
  const byMode = splitPostsByUnifiedChild(posts);
  for (const mode of modes) {
    if (!modeSupportsFollowing(mode)) continue;
    discovery.recordFeedSeenCheck(
      feedSeenFollowingKey(mode),
      byMode[mode] ?? [],
    );
  }
};

export const unifiedFollowingChildModes = (
  unifiedSites: Partial<Record<UnifiedChildMode, boolean>>,
): UnifiedChildMode[] =>
  UNIFIED_CHILD_MODES.filter(
    (mode) => modeSupportsFollowing(mode) && unifiedSites[mode],
  );