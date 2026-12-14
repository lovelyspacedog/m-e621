import type { RouteLocationRaw } from "vue-router";
import {
  loadPoolResumePost,
  loadTailspaceComicResume,
} from "@/misc/util/comicReader";
import { poolRouteQuery } from "@/misc/util/poolOrigin";
import { unifiedChildLabel } from "@/misc/util/postOrigin";
import type { PoolOriginMode } from "@/services/types";

export type ReaderContinueRow = {
  key: string;
  title: string;
  subtitle: string;
  updatedAt: number;
  to: RouteLocationRaw;
};

const POOL_META_PREFIX = "pools-resume-at:";
const TAILSPACE_COMIC_PREFIX = "comics-resume:tailspace:";

const parsePoolMetaKey = (
  key: string,
): { origin: PoolOriginMode; poolId: number } | null => {
  if (!key.startsWith(POOL_META_PREFIX)) return null;
  const rest = key.slice(POOL_META_PREFIX.length);
  const colon = rest.indexOf(":");
  if (colon <= 0) return null;
  const origin = rest.slice(0, colon) as PoolOriginMode;
  const poolId = Number(rest.slice(colon + 1));
  if (!Number.isFinite(poolId) || poolId <= 0) return null;
  if (
    origin !== "e621" &&
    origin !== "blep" &&
    origin !== "floofgens" &&
    origin !== "inkbunny" &&
    origin !== "furbooru"
  ) {
    return null;
  }
  return { origin, poolId };
};

/** Recent pool / Tailspace comic resumes from localStorage (browser-local). */
export const listRecentReaderContinues = (
  limit = 3,
): ReaderContinueRow[] => {
  if (typeof localStorage === "undefined") return [];
  const rows: ReaderContinueRow[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(POOL_META_PREFIX)) continue;
    const parsed = parsePoolMetaKey(key);
    if (!parsed) continue;
    const updatedAt = Number(localStorage.getItem(key));
    if (!Number.isFinite(updatedAt)) continue;
    const postId = loadPoolResumePost(parsed.origin, parsed.poolId);
    if (!postId) continue;
    const originLabel = unifiedChildLabel(parsed.origin);
    rows.push({
      key: `pool:${parsed.origin}:${parsed.poolId}`,
      title: `Pool ${parsed.poolId}`,
      subtitle: `${originLabel} · page post #${postId}`,
      updatedAt,
      to: {
        name: "Pool",
        params: { id: String(parsed.poolId) },
        query: poolRouteQuery(parsed.origin, { post: String(postId) }),
      },
    });
  }

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(TAILSPACE_COMIC_PREFIX)) continue;
    const comicId = Number(key.slice(TAILSPACE_COMIC_PREFIX.length));
    if (!Number.isFinite(comicId) || comicId <= 0) continue;
    const resume = loadTailspaceComicResume(comicId);
    if (!resume) continue;
    const pageNumber = resume.pageNumber ?? resume.pageIndex + 1;
    const title = resume.comicTitle?.trim() || `Comic ${comicId}`;
    const slug = resume.comicSlug?.trim();
    if (!slug) continue;
    rows.push({
      key: `comic:tailspace:${comicId}`,
      title,
      subtitle: `Tailspace · page ${pageNumber}`,
      updatedAt: resume.updatedAt,
      to: {
        name: "TailspaceComic",
        params: { name: slug },
        query: { page: String(pageNumber) },
      },
    });
  }

  rows.sort((a, b) => b.updatedAt - a.updatedAt);
  return rows.slice(0, Math.max(0, limit));
};