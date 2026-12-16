/** Shared comic/pool reader primitives. Do not route Tailspace through `/pools`. */

import { getActivePinia } from "pinia";
import type { ISettingsServiceState } from "@/services/types";
import { useMainStore } from "@/services/state";
import {
  readPoolResumeFromState,
  readTailspaceComicResumeFromState,
  writePoolResumeToState,
  writeTailspaceComicResumeToState,
} from "@/misc/util/readerContinueState";

/** Thumbs are cheap — show more per chunk. */
export const GALLERY_CHUNK_SIZE = 24;
/** Full-res scroll images are heavy — smaller chunks. */
export const SCROLL_CHUNK_SIZE = 10;

export type ComicReaderViewMode = "gallery" | "scroll";

/** Ellipsis pager: `1 … cur-1 cur cur+1 … n`. */
export const buildChunkButtons = (
  chunkCount: number,
  currentChunk: number,
): (number | "...")[] => {
  const n = Math.max(1, chunkCount);
  const cur = Math.min(Math.max(1, currentChunk), n);
  const add = (pages: (number | "...")[], p: number) => {
    if (!pages.includes(p)) pages.push(p);
  };
  const pages: (number | "...")[] = [];
  add(pages, 1);
  if (cur > 3) pages.push("...");
  for (let p = Math.max(2, cur - 1); p <= Math.min(n - 1, cur + 1); p++) {
    add(pages, p);
  }
  if (cur < n - 2) pages.push("...");
  if (n > 1) add(pages, n);
  return pages;
};

export const loadComicViewMode = (
  storageKey: string,
  fallback: ComicReaderViewMode = "gallery",
): ComicReaderViewMode => {
  try {
    const v = localStorage.getItem(storageKey);
    if (v === "scroll" || v === "gallery") return v;
  } catch {
    /* ignore */
  }
  return fallback;
};

export const saveComicViewMode = (
  storageKey: string,
  mode: ComicReaderViewMode,
) => {
  try {
    localStorage.setItem(storageKey, mode);
  } catch {
    /* ignore */
  }
};

export const loadComicFullWidthScroll = (storageKey: string): boolean => {
  try {
    return localStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
};

export const saveComicFullWidthScroll = (storageKey: string, on: boolean) => {
  try {
    localStorage.setItem(storageKey, on ? "1" : "0");
  } catch {
    /* ignore */
  }
};

/** 1-based chunk that contains a 0-based index into `post_ids`. */
export const chunkForIndex = (index: number, chunkSize: number): number => {
  const size = Math.max(1, chunkSize);
  return Math.floor(Math.max(0, index) / size) + 1;
};

export const parsePositiveIntQuery = (raw: unknown): number => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = typeof value === "string" || typeof value === "number" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

export const poolResumeStorageKey = (originMode: string, poolId: number) =>
  `pools-resume:${originMode}:${poolId}`;

export type PoolFocusResolution = {
  postId: number;
  fromQuery: boolean;
};

/** ?post= deep links win over resume; stale/invalid ?post= blocks resume. */
export const resolvePoolFocusPostId = (args: {
  postIds: number[];
  queryPostId: number;
  hasPostQueryParam: boolean;
  resumePostId: number;
}): PoolFocusResolution => {
  const { postIds, queryPostId, hasPostQueryParam, resumePostId } = args;
  if (queryPostId && postIds.includes(queryPostId)) {
    return { postId: queryPostId, fromQuery: true };
  }
  if (hasPostQueryParam) {
    return { postId: 0, fromQuery: false };
  }
  if (resumePostId && postIds.includes(resumePostId)) {
    return { postId: resumePostId, fromQuery: false };
  }
  return { postId: 0, fromQuery: false };
};

const mainStateOrNull = (): ISettingsServiceState | null => {
  try {
    if (!getActivePinia()) return null;
    return useMainStore().$state;
  } catch {
    return null;
  }
};

export const loadPoolResumePost = (
  originMode: string,
  poolId: number,
): number => {
  const state = mainStateOrNull();
  if (state) {
    const fromMain = readPoolResumeFromState(state, originMode, poolId);
    if (fromMain > 0) return fromMain;
  }
  try {
    const raw = localStorage.getItem(poolResumeStorageKey(originMode, poolId));
    return parsePositiveIntQuery(raw);
  } catch {
    return 0;
  }
};

const poolResumeMetaKey = (originMode: string, poolId: number) =>
  `pools-resume-at:${originMode}:${poolId}`;

export const savePoolResumePost = (
  originMode: string,
  poolId: number,
  postId: number,
) => {
  if (!poolId || !postId) return;
  const state = mainStateOrNull();
  if (state) {
    writePoolResumeToState(state, originMode, poolId, postId);
  }
  try {
    localStorage.setItem(
      poolResumeStorageKey(originMode, poolId),
      String(postId),
    );
    localStorage.setItem(poolResumeMetaKey(originMode, poolId), String(Date.now()));
  } catch {
    /* ignore */
  }
};

export const tailspaceComicResumeStorageKey = (comicId: number) =>
  `comics-resume:tailspace:${comicId}`;

export type TailspaceComicResume = {
  /** 0-based index into `comic.pages`. */
  pageIndex: number;
  /** Comic page number (Tailspace `pageNumber` field). */
  pageNumber?: number;
  /** Route param (`/tailspace/comic/:name`). */
  comicSlug?: string;
  /** Human title for Home continue rows. */
  comicTitle?: string;
  updatedAt: number;
};

export const loadTailspaceComicResume = (
  comicId: number,
): TailspaceComicResume | null => {
  if (!comicId) return null;
  const state = mainStateOrNull();
  if (state) {
    const fromMain = readTailspaceComicResumeFromState(state, comicId);
    if (fromMain) return fromMain;
  }
  try {
    const raw = localStorage.getItem(tailspaceComicResumeStorageKey(comicId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TailspaceComicResume>;
    const pageIndex = Number(parsed.pageIndex);
    const updatedAt = Number(parsed.updatedAt);
    if (!Number.isFinite(pageIndex) || pageIndex < 0) return null;
    if (!Number.isFinite(updatedAt)) return null;
    const pageNumber = Number(parsed.pageNumber);
    return {
      pageIndex: Math.floor(pageIndex),
      pageNumber: Number.isFinite(pageNumber) && pageNumber > 0
        ? Math.floor(pageNumber)
        : undefined,
      comicSlug:
        typeof parsed.comicSlug === "string"
          ? parsed.comicSlug
          : typeof (parsed as { comicName?: string }).comicName === "string"
            ? (parsed as { comicName?: string }).comicName
            : undefined,
      comicTitle:
        typeof parsed.comicTitle === "string" ? parsed.comicTitle : undefined,
      updatedAt,
    };
  } catch {
    return null;
  }
};

export const saveTailspaceComicResume = (
  comicId: number,
  pageIndex: number,
  meta?: { comicSlug?: string; comicTitle?: string; pageNumber?: number },
) => {
  if (!comicId || pageIndex < 0) return;
  const payload: TailspaceComicResume = {
    pageIndex: Math.floor(pageIndex),
    pageNumber:
      meta?.pageNumber != null && meta.pageNumber > 0
        ? Math.floor(meta.pageNumber)
        : undefined,
    comicSlug: meta?.comicSlug?.trim() || undefined,
    comicTitle: meta?.comicTitle?.trim() || undefined,
    updatedAt: Date.now(),
  };
  const state = mainStateOrNull();
  if (state) {
    writeTailspaceComicResumeToState(state, comicId, payload);
  }
  try {
    localStorage.setItem(
      tailspaceComicResumeStorageKey(comicId),
      JSON.stringify(payload),
    );
  } catch {
    /* ignore */
  }
};

/** True when keyboard events should not drive comic/pool navigation. */
export const isComicTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    !!target.isContentEditable
  );
};

/**
 * Chunk step from keys shared by Pool / Tailspace readers.
 * Returns -1 / +1 / 0.
 */
export const comicChunkKeyDelta = (key: string): -1 | 0 | 1 => {
  if (key === "ArrowLeft" || key === "[") return -1;
  if (key === "ArrowRight" || key === "]") return 1;
  return 0;
};
