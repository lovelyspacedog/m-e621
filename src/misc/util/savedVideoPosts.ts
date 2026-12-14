import type { SavedPostEntry } from "@/services/types";
import type { EnhancedPost } from "@/worker/ApiService";

export type SavedVideoSnapshot = Pick<
  SavedPostEntry,
  | "videoTitle"
  | "videoThumbUrl"
  | "videoPageUrl"
  | "videoUploader"
  | "videoMurrtubeShortCode"
  | "videoBadpupsSlug"
>;

export const murrtubeShortCodeFromUrl = (url?: string | null): string | null => {
  if (!url) return null;
  const m = url.match(/murrtube\.net\/v\/([^/?#]+)/i);
  return m?.[1]?.trim() || null;
};

/** Plain clone for worker Comlink — keeps video/u18chan snapshot fields. */
export const plainSavedEntryForWorker = (
  entry: SavedPostEntry,
): SavedPostEntry => ({
  originMode: entry.originMode,
  id: entry.id,
  savedAt: entry.savedAt,
  u18chanLiveBoard: entry.u18chanLiveBoard,
  u18chanIndexBoard: entry.u18chanIndexBoard,
  u18chanSubject: entry.u18chanSubject,
  u18chanThumbUrl: entry.u18chanThumbUrl,
  videoTitle: entry.videoTitle,
  videoThumbUrl: entry.videoThumbUrl,
  videoPageUrl: entry.videoPageUrl,
  videoUploader: entry.videoUploader,
  videoMurrtubeShortCode:
    entry.videoMurrtubeShortCode ||
    (entry.originMode === "murrtube"
      ? murrtubeShortCodeFromUrl(entry.videoPageUrl) || undefined
      : undefined),
  videoBadpupsSlug:
    entry.videoBadpupsSlug ||
    (entry.originMode === "badpups"
      ? badpupsSlugFromUrl(entry.videoPageUrl) || undefined
      : undefined),
});

export const badpupsSlugFromUrl = (url?: string | null): string | null => {
  if (!url) return null;
  try {
    const path = new URL(url).pathname.replace(/\/+$/, "");
    const parts = path.split("/").filter(Boolean);
    return parts[0] || null;
  } catch {
    return null;
  }
};

export const videoSnapshotFromPost = (
  post: EnhancedPost,
): SavedVideoSnapshot | undefined => {
  const mode = post.__meta?.originMode;
  if (mode !== "murrtube" && mode !== "badpups") return undefined;
  const title =
    post.__meta.murrtube?.title ||
    post.__meta.badpups?.slug ||
    post.tags?.meta?.find((t) => t.startsWith("title:"))?.slice(6) ||
    undefined;
  const thumb =
    post.preview?.url || post.sample?.url || post.file?.url || null;
  const pageUrl =
    mode === "badpups"
      ? post.__meta.badpups?.pageUrl ||
        (post.__meta.badpups?.slug
          ? `https://badpups.com/${post.__meta.badpups.slug}/`
          : undefined)
      : post.__meta.murrtube?.shortCode
        ? `https://murrtube.net/v/${post.__meta.murrtube.shortCode}`
        : undefined;
  return {
    videoTitle: title,
    videoThumbUrl: thumb,
    videoPageUrl: pageUrl,
    videoUploader: post.uploader_name || undefined,
    videoMurrtubeShortCode:
      mode === "murrtube"
        ? post.__meta.murrtube?.shortCode ||
          murrtubeShortCodeFromUrl(pageUrl) ||
          undefined
        : undefined,
    videoBadpupsSlug:
      mode === "badpups"
        ? post.__meta.badpups?.slug ||
          badpupsSlugFromUrl(pageUrl) ||
          undefined
        : undefined,
  };
};

/** Minimal card for Saved when live enrich fails. */
export const savedVideoStubFromEntry = (
  entry: SavedPostEntry,
): EnhancedPost | null => {
  if (entry.originMode !== "murrtube" && entry.originMode !== "badpups") {
    return null;
  }
  const title = entry.videoTitle || `Video #${entry.id}`;
  const murrtubeCode =
    entry.videoMurrtubeShortCode ||
    murrtubeShortCodeFromUrl(entry.videoPageUrl) ||
    "";
  const badpupsSlug =
    entry.videoBadpupsSlug ||
    badpupsSlugFromUrl(entry.videoPageUrl) ||
    "";
  return {
    id: entry.id,
    created_at: "",
    updated_at: "",
    uploader_id: 0,
    uploader_name: entry.videoUploader || "",
    file: {
      ext: entry.originMode === "murrtube" ? "m3u8" : "mp4",
      url: null,
      width: 0,
      height: 0,
      size: 0,
      md5: "",
    },
    preview: {
      width: 0,
      height: 0,
      url: entry.videoThumbUrl || null,
    },
    sample: {
      height: 0,
      width: 0,
      url: entry.videoThumbUrl || null,
    },
    tags: {
      general: [],
      species: [],
      character: [],
      copyright: [],
      artist: [],
      invalid: [],
      lore: [],
      meta: title ? [`title:${title}`] : [],
    },
    score: { up: 0, down: 0, total: 0 },
    fav_count: 0,
    is_favorited: false,
    locked_tags: [],
    change_seq: 0,
    flags: {
      pending: false,
      flagged: false,
      note_locked: false,
      status_locked: false,
      rating_locked: false,
      deleted: false,
    },
    rating: "e",
    sources: entry.videoPageUrl ? [entry.videoPageUrl] : [],
    pools: [],
    relationships: {
      has_children: false,
      has_active_children: false,
      children: [],
    },
    comment_count: 0,
    has_notes: false,
    description: entry.videoPageUrl || "",
    __meta: {
      isBlacklisted: false,
      pageNumber: 1,
      originMode: entry.originMode,
      originBaseUrl:
        entry.originMode === "murrtube"
          ? "https://murrtube.net/"
          : "https://badpups.com/",
      murrtube:
        entry.originMode === "murrtube"
          ? {
              id: murrtubeCode || String(entry.id),
              shortCode: murrtubeCode,
              title: entry.videoTitle,
            }
          : undefined,
      badpups:
        entry.originMode === "badpups"
          ? {
              slug: badpupsSlug,
              pageUrl: entry.videoPageUrl || "",
            }
          : undefined,
    },
  } as unknown as EnhancedPost;
};