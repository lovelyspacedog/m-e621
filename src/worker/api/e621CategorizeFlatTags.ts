import type { Post, PostTags } from "./returnTypes";
import { getGitInfo } from "@/misc/util/git";

/** e621 `tags[].category` → Material {@link PostTags} key. */
const E621_CATEGORY_TO_KEY: Record<number, keyof PostTags> = {
  0: "general",
  1: "artist",
  3: "copyright",
  4: "character",
  5: "species",
  6: "invalid",
  7: "meta",
  8: "lore",
};

const TAG_LOOKUP_CHUNK = 80;
const tagCategoryCache = new Map<string, keyof PostTags>();

const version = getGitInfo()[0]?.hash?.substring(0, 7) ?? "0.0.0";
const clientHeader = `PawDeck/${version} (fork of Material e621)`;

const tagFetchHeaders = (
  auth?: { login: string; api_key: string },
): Record<string, string> => ({
  Accept: "application/json",
  "User-Agent": `${clientHeader} (+https://github.com/lovelyspacedog/m-e621)`,
  ...(auth
    ? { Authorization: `Basic ${btoa(`${auth.login}:${auth.api_key}`)}` }
    : {}),
});

export function postNeedsFlatTagCategorization(tags: PostTags): boolean {
  const other = [
    ...tags.species,
    ...tags.character,
    ...tags.copyright,
    ...tags.artist,
    ...tags.invalid,
    ...tags.lore,
    ...tags.meta,
    ...(tags.director || []),
    ...(tags.franchise || []),
    ...(tags.contributor || []),
  ];
  return tags.general.length > 0 && other.length === 0;
}

function emptyPostTags(): PostTags {
  return {
    general: [],
    species: [],
    character: [],
    copyright: [],
    artist: [],
    invalid: [],
    lore: [],
    meta: [],
  };
}

function partitionFlatTags(
  flat: string[],
  categoryByName: Map<string, keyof PostTags>,
): PostTags {
  const out = emptyPostTags();
  for (const raw of flat) {
    const name = String(raw || "").trim();
    if (!name) continue;
    const bucket = categoryByName.get(name) || "general";
    const list = out[bucket];
    if (list) list.push(name);
  }
  return out;
}

async function fetchTagCategories(
  names: string[],
  baseUrl: string,
  auth?: { login: string; api_key: string },
): Promise<Map<string, keyof PostTags>> {
  const out = new Map<string, keyof PostTags>();
  const pending = names.filter((n) => n && !tagCategoryCache.has(n));
  const uniquePending = [...new Set(pending)];

  for (let i = 0; i < uniquePending.length; i += TAG_LOOKUP_CHUNK) {
    const chunk = uniquePending.slice(i, i + TAG_LOOKUP_CHUNK);
    const url = new URL(`${baseUrl.replace(/\/?$/, "/")}tags.json`);
    url.searchParams.set("limit", String(chunk.length));
    url.searchParams.set("search[name]", chunk.join(","));
    const res = await fetch(url.toString(), {
      headers: tagFetchHeaders(auth),
    });
    if (!res.ok) continue;
    const rows = (await res.json()) as Array<{ name?: string; category?: number }>;
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      const name = typeof row.name === "string" ? row.name : "";
      if (!name) continue;
      const key = E621_CATEGORY_TO_KEY[row.category ?? 0] || "general";
      tagCategoryCache.set(name, key);
      out.set(name, key);
    }
  }

  for (const name of names) {
    const cached = tagCategoryCache.get(name);
    if (cached) out.set(name, cached);
  }
  return out;
}

/** Resolve flat e621 post tags into categorized {@link PostTags} via tags.json. */
export async function categorizeE621FlatPostTags(
  tags: PostTags,
  baseUrl: string,
  auth?: { login: string; api_key: string },
): Promise<PostTags> {
  if (!postNeedsFlatTagCategorization(tags)) return tags;
  const flat = [...tags.general];
  const categoryByName = await fetchTagCategories(flat, baseUrl, auth);
  return partitionFlatTags(flat, categoryByName);
}

/** Batch-categorize flat-tag e621 posts (new posts.json rows). */
export async function categorizeE621PostsFlatTags(
  posts: Post[],
  baseUrl: string,
  auth?: { login: string; api_key: string },
): Promise<Post[]> {
  const needs = posts.filter((p) => postNeedsFlatTagCategorization(p.tags));
  if (!needs.length) return posts;
  const allNames = [...new Set(needs.flatMap((p) => p.tags.general))];
  const categoryByName = await fetchTagCategories(allNames, baseUrl, auth);
  return posts.map((post) =>
    postNeedsFlatTagCategorization(post.tags)
      ? { ...post, tags: partitionFlatTags(post.tags.general, categoryByName) }
      : post,
  );
}