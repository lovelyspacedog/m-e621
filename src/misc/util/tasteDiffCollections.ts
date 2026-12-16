import { buildUnifiedFetchArgs } from "@/misc/util/postOrigin";
import { plainSavedEntryForWorker } from "@/misc/util/savedVideoPosts";
import {
  buildFavoriteTagsResult,
  type FavoriteTagsResult,
} from "@/misc/util/suggestionScoring";
import type {
  ISettingsServiceState,
  SavedPostCollection,
  SavedPostEntry,
} from "@/services/types";
import type { EnhancedPost } from "@/worker/ApiService";
import { getApiService } from "@/worker/services";

export const REFS_COLLECTION_NAME_HINTS = [
  "refs",
  "reference",
  "references",
] as const;

export const READ_LATER_COLLECTION_NAME_HINTS = [
  "read later",
  "read-later",
  "readlater",
  "queue",
  "later",
] as const;

const normName = (name: string) => name.trim().toLowerCase();

const nameMatchesHint = (name: string, hint: string) => {
  const n = normName(name);
  const h = normName(hint);
  if (!h) return false;
  if (n === h) return true;
  if (n.includes(h)) return true;
  return false;
};

export const findCollectionByNameHints = (
  collections: SavedPostCollection[],
  hints: readonly string[],
): SavedPostCollection | undefined =>
  collections.find((c) =>
    hints.some((hint) => nameMatchesHint(c.name, hint)),
  );

/** Prefer “refs” vs “read later” collections when both exist. */
export const defaultCollectionCompareIds = (
  collections: SavedPostCollection[],
): { leftId: string; rightId: string } | null => {
  const left = findCollectionByNameHints(collections, REFS_COLLECTION_NAME_HINTS);
  const right = findCollectionByNameHints(
    collections,
    READ_LATER_COLLECTION_NAME_HINTS,
  );
  if (left && right && left.id !== right.id) {
    return { leftId: left.id, rightId: right.id };
  }
  const sorted = [...collections].sort((a, b) => a.order - b.order);
  if (sorted.length < 2) return null;
  return { leftId: sorted[0]!.id, rightId: sorted[1]!.id };
};

export const collectionLabel = (
  collections: SavedPostCollection[],
  id: string,
): string => collections.find((c) => c.id === id)?.name || id;

export type SampleCollectionTasteArgs = {
  entries: SavedPostEntry[];
  settings: ISettingsServiceState;
  limit?: number;
  onWarning?: (msg: string) => void;
};

export type SampleCollectionTasteResult = {
  profile: FavoriteTagsResult;
  sampleSize: number;
  posts: EnhancedPost[];
};

/** Build a favorites-style tag profile from Saved collection bookmarks. */
export const sampleCollectionTasteProfile = async (
  args: SampleCollectionTasteArgs,
): Promise<SampleCollectionTasteResult> => {
  const { entries, settings, limit = 960, onWarning } = args;
  const tagged = entries.filter((e) => e.originMode !== "u18chan");
  const skippedU18 = entries.length - tagged.length;
  if (skippedU18 > 0) {
    onWarning?.(
      `Skipped ${skippedU18} u18chan bookmark(s) — no post tags to sample.`,
    );
  }
  if (!tagged.length) {
    return {
      profile: buildFavoriteTagsResult([]),
      sampleSize: 0,
      posts: [],
    };
  }

  const capped = tagged.slice(0, limit);
  if (tagged.length > capped.length) {
    onWarning?.(
      `Using newest ${capped.length} of ${tagged.length} saved posts in this collection.`,
    );
  }

  const service = await getApiService();
  const unified = buildUnifiedFetchArgs(settings, { includeDisabled: true });
  const plain = capped.map((e) => plainSavedEntryForWorker(e));
  const result = await service.getPostsByIds({
    entries: plain,
    children: unified.children,
    sharedBlacklist: unified.sharedBlacklist,
  });
  for (const warning of result.warnings || []) {
    onWarning?.(warning);
  }
  const posts = result.posts || [];
  return {
    profile: buildFavoriteTagsResult(posts),
    sampleSize: posts.length,
    posts,
  };
};