import type { PostTags } from "@/worker/api/returnTypes";

type CountCategory =
  | "artist"
  | "character"
  | "copyright"
  | "general"
  | "invalid"
  | "lore"
  | "meta"
  | "species";

export type TagOccurrenceRow = {
  category: string;
  name: string;
  count: number;
};

const categoryLists = (tag: PostTags, category: CountCategory): string[] => {
  if (category === "artist") {
    return tag.artist?.length ? tag.artist : tag.director || [];
  }
  if (category === "copyright") {
    return tag.copyright?.length ? tag.copyright : tag.franchise || [];
  }
  return tag[category] || [];
};

/** Count tag frequency across a page of posts; return top `limit` by count. */
export const computeTagOccurrences = (
  tagSets: PostTags[],
  limit: number,
): TagOccurrenceRow[] => {
  const counts: Record<CountCategory, Record<string, number>> = {
    artist: {},
    character: {},
    copyright: {},
    general: {},
    invalid: {},
    lore: {},
    meta: {},
    species: {},
  };
  for (const tag of tagSets) {
    for (const category of Object.keys(counts) as CountCategory[]) {
      for (const name of categoryLists(tag, category)) {
        counts[category][name] = (counts[category][name] || 0) + 1;
      }
    }
  }
  const list: TagOccurrenceRow[] = [];
  for (const [category, bucket] of Object.entries(counts)) {
    for (const [name, count] of Object.entries(bucket)) {
      list.push({ category, name, count });
    }
  }
  const cap = Math.max(0, limit);
  return list
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, cap);
};