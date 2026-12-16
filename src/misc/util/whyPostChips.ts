import type { PostTags } from "@/worker/api";
import type { SuggesterWeights } from "@/misc/util/favoriteQuery";
import type { FavoriteTagsResult } from "@/misc/util/suggestionScoring";
import {
  type DuplicateOriginRef,
  type DupCollapsePost,
} from "@/misc/util/federatedDuplicates";
import { unifiedChildLabel } from "@/misc/util/postOrigin";
import type { EnhancedPost } from "@/worker/ApiService";

export type WhyPostChip = {
  key: string;
  label: string;
  kind: "artist" | "tag" | "crosspost";
};

export type ScoredPostLike = EnhancedPost & { __score: number };
export type ScoredPostWithWhy = ScoredPostLike & { __whyChips?: WhyPostChip[] };

const tagIterator = function* (tags: PostTags) {
  for (const [category, arr] of Object.entries(tags)) {
    for (const tag of arr || []) {
      if (tag) yield { category, tag };
    }
  }
};

/** Top favorite-tag matches that drove the Suggester score. */
export const suggesterWhyChips = (
  post: { tags: PostTags },
  tags: FavoriteTagsResult,
  weights: Partial<SuggesterWeights>,
  limit = 3,
): WhyPostChip[] => {
  const hits: { key: string; label: string; kind: WhyPostChip["kind"]; contrib: number }[] =
    [];
  for (const { category, tag } of tagIterator(post.tags)) {
    const weight = Number((weights as Record<string, number>)[category] || 0);
    if (!weight) continue;
    const count = tags.counts[category]?.[tag];
    if (!count) continue;
    const kind: WhyPostChip["kind"] =
      category === "artist" || category === "copyright" ? "artist" : "tag";
    const prefix = kind === "artist" ? "Artist" : "Tag";
    hits.push({
      key: `${category}:${tag}`,
      label: `${prefix} · ${tag}`,
      kind,
      contrib: count * weight,
    });
  }
  return hits
    .sort((a, b) => b.contrib - a.contrib || a.label.localeCompare(b.label))
    .slice(0, limit)
    .map(({ key, label, kind }) => ({ key, label, kind }));
};

export const attachSuggesterWhyChips = (
  post: ScoredPostLike,
  tags: FavoriteTagsResult,
  weights: Partial<SuggesterWeights>,
): ScoredPostWithWhy => ({
  ...post,
  __whyChips: suggesterWhyChips(post, tags, weights),
});

export const attachSuggesterWhyChipsToPool = (
  pool: ScoredPostLike[],
  tags: FavoriteTagsResult,
  weights: Partial<SuggesterWeights>,
): ScoredPostWithWhy[] =>
  pool.map((post) => attachSuggesterWhyChips(post, tags, weights));

export const federatedCrosspostWhyChips = (
  post: DupCollapsePost | EnhancedPost,
  limit = 2,
): WhyPostChip[] => {
  const dups: DuplicateOriginRef[] =
    post.__meta?.duplicateOrigins?.filter(
      (d): d is DuplicateOriginRef =>
        Boolean(d?.originMode && typeof d.id === "number"),
    ) || [];
  return dups.slice(0, limit).map((dup) => ({
    key: `dup:${dup.originMode}:${dup.id}`,
    label: `Cross-post · ${unifiedChildLabel(dup.originMode)}`,
    kind: "crosspost",
  }));
};

export const whyChipsForPost = (
  post: ScoredPostWithWhy | EnhancedPost,
): WhyPostChip[] => {
  const scored = post as ScoredPostWithWhy;
  if (scored.__whyChips?.length) return scored.__whyChips;
  const cross = federatedCrosspostWhyChips(post);
  return cross;
};