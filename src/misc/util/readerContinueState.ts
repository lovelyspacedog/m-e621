import type { ISettingsServiceState, PoolOriginMode } from "@/services/types";
import {
  poolResumeStorageKey,
  type TailspaceComicResume,
} from "@/misc/util/comicReader";

const POOL_META_PREFIX = "pools-resume-at:";

export const poolReaderContinueKey = (
  originMode: string,
  poolId: number,
): string => `${originMode}:${poolId}`;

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

export const ensureReaderContinue = (state: ISettingsServiceState): void => {
  if (!state.readerContinue || typeof state.readerContinue !== "object") {
    state.readerContinue = { pools: {}, tailspaceComics: {} };
  }
  if (!state.readerContinue.pools) state.readerContinue.pools = {};
  if (!state.readerContinue.tailspaceComics) {
    state.readerContinue.tailspaceComics = {};
  }
};

export const readPoolResumeFromState = (
  state: ISettingsServiceState,
  originMode: string,
  poolId: number,
): number => {
  ensureReaderContinue(state);
  const row = state.readerContinue!.pools[poolReaderContinueKey(originMode, poolId)];
  const id = row?.postId;
  return typeof id === "number" && id > 0 ? id : 0;
};

export const writePoolResumeToState = (
  state: ISettingsServiceState,
  originMode: string,
  poolId: number,
  postId: number,
): void => {
  if (!poolId || !postId) return;
  ensureReaderContinue(state);
  state.readerContinue!.pools[poolReaderContinueKey(originMode, poolId)] = {
    postId,
    updatedAt: Date.now(),
  };
};

export const readTailspaceComicResumeFromState = (
  state: ISettingsServiceState,
  comicId: number,
): TailspaceComicResume | null => {
  ensureReaderContinue(state);
  const row = state.readerContinue!.tailspaceComics[String(comicId)];
  if (!row) return null;
  const pageIndex = Number(row.pageIndex);
  const updatedAt = Number(row.updatedAt);
  if (!Number.isFinite(pageIndex) || pageIndex < 0) return null;
  if (!Number.isFinite(updatedAt)) return null;
  return { ...row, pageIndex: Math.floor(pageIndex), updatedAt };
};

export const writeTailspaceComicResumeToState = (
  state: ISettingsServiceState,
  comicId: number,
  resume: TailspaceComicResume,
): void => {
  if (!comicId) return;
  ensureReaderContinue(state);
  state.readerContinue!.tailspaceComics[String(comicId)] = {
    ...resume,
    updatedAt: resume.updatedAt || Date.now(),
  };
};

/** Import browser-local pool/comic resume keys into `main.readerContinue` once. */
export const migrateReaderContinueFromLocalStorage = (
  state: ISettingsServiceState,
): void => {
  if (typeof localStorage === "undefined") return;
  ensureReaderContinue(state);
  const pools = state.readerContinue!.pools;
  const comics = state.readerContinue!.tailspaceComics;

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(POOL_META_PREFIX)) continue;
    const parsed = parsePoolMetaKey(key);
    if (!parsed) continue;
    const continueKey = poolReaderContinueKey(parsed.origin, parsed.poolId);
    if (pools[continueKey]) continue;
    const updatedAt = Number(localStorage.getItem(key));
    const postId = Number(
      localStorage.getItem(
        poolResumeStorageKey(parsed.origin, parsed.poolId),
      ),
    );
    if (!Number.isFinite(postId) || postId <= 0) continue;
    pools[continueKey] = {
      postId,
      updatedAt: Number.isFinite(updatedAt) ? updatedAt : Date.now(),
    };
  }

  const comicPrefix = "comics-resume:tailspace:";
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(comicPrefix)) continue;
    const comicId = Number(key.slice(comicPrefix.length));
    if (!Number.isFinite(comicId) || comicId <= 0) continue;
    const idKey = String(comicId);
    if (comics[idKey]) continue;
    try {
      const raw = localStorage.getItem(`${comicPrefix}${comicId}`);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<TailspaceComicResume>;
      const pageIndex = Number(parsed.pageIndex);
      const updatedAt = Number(parsed.updatedAt);
      if (!Number.isFinite(pageIndex) || pageIndex < 0) continue;
      if (!Number.isFinite(updatedAt)) continue;
      const comicSlug =
        typeof parsed.comicSlug === "string" ? parsed.comicSlug.trim() : "";
      if (!comicSlug) continue;
      comics[idKey] = {
        pageIndex: Math.floor(pageIndex),
        pageNumber:
          parsed.pageNumber != null && parsed.pageNumber > 0
            ? Math.floor(parsed.pageNumber)
            : undefined,
        comicSlug,
        comicTitle:
          typeof parsed.comicTitle === "string" ? parsed.comicTitle : undefined,
        updatedAt,
      };
    } catch {
      /* skip bad JSON */
    }
  }
};