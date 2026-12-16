import materialIdb from "@/misc/util/materialIdb";
import type { EnhancedPost } from "@/worker/ApiService";

const STORE_KEY = "saved-posts-offline-v1";
const CAP = 96;

export type SavedPostOfflineEntry = {
  post: EnhancedPost;
  accessedAt: number;
  thumbBlobKey?: string;
};

type SavedPostOfflineStore = Record<string, SavedPostOfflineEntry>;

const thumbKeyFor = (feedKey: string) => `saved-post-thumb:${feedKey}`;

const plainPost = (post: EnhancedPost): EnhancedPost =>
  JSON.parse(JSON.stringify(post)) as EnhancedPost;

const readStore = async (): Promise<SavedPostOfflineStore> => {
  const raw = await materialIdb.getItem<SavedPostOfflineStore>(STORE_KEY);
  if (!raw || typeof raw !== "object") return {};
  return raw;
};

const writeStore = async (store: SavedPostOfflineStore): Promise<void> => {
  const ids = Object.keys(store);
  if (ids.length <= CAP) {
    await materialIdb.setItem(STORE_KEY, store);
    return;
  }
  const sorted = ids
    .map((id) => ({ id, at: store[id]?.accessedAt || 0 }))
    .sort((a, b) => b.at - a.at)
    .slice(0, CAP);
  const trimmed: SavedPostOfflineStore = {};
  for (const { id } of sorted) {
    const hit = store[id];
    if (hit) trimmed[id] = hit;
  }
  const dropped = ids.filter((id) => !trimmed[id]);
  for (const id of dropped) {
    const thumbKey = store[id]?.thumbBlobKey;
    if (thumbKey) void materialIdb.removeItem(thumbKey);
  }
  await materialIdb.setItem(STORE_KEY, trimmed);
};

const fetchThumbBlob = async (url: string | null | undefined): Promise<Blob | null> => {
  if (!url || url.startsWith("blob:") || url.startsWith("data:")) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.size || blob.size > 4 * 1024 * 1024) return null;
    return blob;
  } catch {
    return null;
  }
};

export const cacheSavedPostsOffline = async (
  posts: EnhancedPost[],
): Promise<void> => {
  if (!posts.length) return;
  const store = await readStore();
  const now = Date.now();
  for (const post of posts) {
    const mode = post.__meta?.originMode;
    if (!mode || String(mode) === "u18chan") continue;
    const feedKey = `${mode}:${post.id}`;
    const thumbUrl =
      post.preview?.url || post.sample?.url || post.file?.url || null;
    let thumbBlobKey: string | undefined = store[feedKey]?.thumbBlobKey;
    const prevThumbKey = thumbBlobKey;
    if (thumbUrl && typeof navigator !== "undefined" && navigator.onLine) {
      const blob = await fetchThumbBlob(thumbUrl);
      if (blob) {
        thumbBlobKey = thumbKeyFor(feedKey);
        await materialIdb.setItem(thumbBlobKey, blob);
        if (prevThumbKey && prevThumbKey !== thumbBlobKey) {
          void materialIdb.removeItem(prevThumbKey);
        }
      }
    }
    store[feedKey] = {
      post: plainPost(post),
      accessedAt: now,
      thumbBlobKey,
    };
  }
  await writeStore(store);
};

const attachThumbUrl = async (
  entry: SavedPostOfflineEntry,
  feedKey: string,
): Promise<EnhancedPost> => {
  const post = plainPost(entry.post);
  if (!entry.thumbBlobKey) return post;
  try {
    const blob = await materialIdb.getItem<Blob>(entry.thumbBlobKey);
    if (!blob) return post;
    const url = URL.createObjectURL(blob);
    if (post.preview) post.preview.url = url;
    else post.preview = { url, width: 0, height: 0 };
    if (post.sample) post.sample.url = url;
    void feedKey;
  } catch {
    // keep post without thumb
  }
  return post;
};

export const loadCachedSavedPosts = async (
  feedKeys: string[],
): Promise<Map<string, EnhancedPost>> => {
  const store = await readStore();
  const out = new Map<string, EnhancedPost>();
  const now = Date.now();
  let touched = false;
  for (const key of feedKeys) {
    const entry = store[key];
    if (!entry) continue;
    entry.accessedAt = now;
    touched = true;
    out.set(key, await attachThumbUrl(entry, key));
  }
  if (touched) await writeStore(store);
  return out;
};

export const revokeSavedOfflineThumbUrls = (posts: EnhancedPost[]) => {
  for (const post of posts) {
    const url = post.preview?.url;
    if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    const sample = post.sample?.url;
    if (sample?.startsWith("blob:") && sample !== url) {
      URL.revokeObjectURL(sample);
    }
  }
};