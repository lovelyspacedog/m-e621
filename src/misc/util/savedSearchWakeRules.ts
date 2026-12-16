import type { PostTags } from "@/worker/api";
import {
  defaultSuggesterWeights,
  type SuggesterWeights,
} from "@/misc/util/favoriteQuery";
import {
  type FavoriteTagsResult,
  scorePosts,
} from "@/misc/util/suggestionScoring";
import type { PostCursorLike } from "@/misc/util/discoveryTools";
import type { FavoriteTagEntry, SavedSearchWakeRules, SiteMode } from "@/services/types";

export type WakeRulePost = PostCursorLike & {
  score?: { up?: number; down?: number; total?: number };
  rating?: string;
  tags?: PostTags;
};

export const wakeRulesActive = (rules: SavedSearchWakeRules | undefined): boolean =>
  Boolean(
    rules &&
      ((rules.minScore != null && rules.minScore > 0) ||
        rules.ratings.length > 0 ||
        (rules.minTasteScore != null && rules.minTasteScore > 0)),
  );

const favoriteCountsFromTags = (
  tags: FavoriteTagEntry[],
): FavoriteTagsResult["counts"] => {
  const counts: FavoriteTagsResult["counts"] = {};
  for (const entry of tags) {
    const cat = entry.category || "general";
    const name = entry.name?.trim().toLowerCase();
    if (!name) continue;
    counts[cat] = counts[cat] || {};
    counts[cat]![name] = (counts[cat]![name] || 0) + 1;
  }
  return counts;
};

const postScoreTotal = (post: WakeRulePost): number | null => {
  const score = post.score;
  if (!score) return null;
  if (typeof score.total === "number" && Number.isFinite(score.total)) {
    return score.total;
  }
  if (typeof score.up === "number" && Number.isFinite(score.up)) {
    return score.up - (score.down ?? 0);
  }
  return null;
};

export const filterPostsForWakeRules = (
  posts: WakeRulePost[],
  rules: SavedSearchWakeRules | undefined,
  ctx?: {
    mode: SiteMode;
    favoriteTags: FavoriteTagEntry[];
    weights?: Partial<SuggesterWeights>;
  },
): WakeRulePost[] => {
  if (!wakeRulesActive(rules) || !rules) return posts;

  let tasteByKey: Map<string, number> | null = null;
  if (
    rules.minTasteScore != null &&
    rules.minTasteScore > 0 &&
    ctx?.favoriteTags?.length
  ) {
    const weights = {
      ...defaultSuggesterWeights(ctx.mode),
      ...ctx.weights,
    };
    const tasteTags: FavoriteTagsResult = {
      counts: favoriteCountsFromTags(ctx.favoriteTags),
      favoriteKeys: [],
    };
    const scored = scorePosts(
      tasteTags,
      weights,
      posts as import("@/worker/ApiService").EnhancedPost[],
    );
    tasteByKey = new Map(
      scored.map((p) => [postKey(p), p.__score] as const),
    );
  }

  return posts.filter((post) => {
    if (rules.minScore != null && rules.minScore > 0) {
      const total = postScoreTotal(post);
      if (total == null || total < rules.minScore) return false;
    }
    if (rules.ratings.length > 0) {
      const rating = (post.rating || "").toLowerCase().slice(0, 1);
      if (!rating || !rules.ratings.includes(rating)) return false;
    }
    if (rules.minTasteScore != null && rules.minTasteScore > 0 && tasteByKey) {
      const key = postKey(post);
      const taste = tasteByKey.get(key) ?? 0;
      if (taste < rules.minTasteScore) return false;
    }
    return true;
  });
};

const postKey = (post: PostCursorLike): string => {
  const origin = post.__meta?.originMode || "";
  return `${origin}:${post.id}`;
};