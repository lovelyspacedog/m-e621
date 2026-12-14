import type { EnhancedPost } from "@/worker/ApiService";
import { getApiService } from "@/worker/services";
import { isPostBlacklisted } from "@/worker/blacklist";
import { computed, ref, toRaw, watch } from "vue";
import { useSnackbarStore, useUrlStore, useBlacklistStore, usePostsStore, useSiteModeStore, useUiStore, useMainStore } from "@/services";
import { BlacklistMode } from "@/services/types";
import { useRouter } from "vue-router";
import { setLocalFavorite } from "@/misc/util/localMedia";
import {
  findPostIndex,
  originAuthForPost,
  postFeedKey,
  unifiedChildLabel,
} from "@/misc/util/postOrigin";
import { isDocumentPost } from "@/misc/util/documentPost";
import { isAudioExt } from "@/misc/util/audioExts";
import { faUnavailableMeta, isFaNotFoundError } from "@/worker/furaffinity/api";
import { openSettings } from "@/Settings/settingsOverlay";

type PostPointer = number | { postId: number; originMode?: string };
export type FullscreenAdvanceOpts = {
  skipDocuments?: boolean;
  /** Prefer audio posts only (Audio queue mode). */
  audioOnly?: boolean;
};

const pointerOf = (target: PostPointer): { postId: number; originMode?: string } =>
  typeof target === "number" ? { postId: target } : target;

/** Hide mode: a page of only blacklisted posts should not stop the loader. */
export const isFullyHiddenPage = (
  mode: BlacklistMode,
  posts: { __meta?: { isBlacklisted?: boolean } }[],
): boolean =>
  mode === BlacklistMode.hide &&
  posts.length > 0 &&
  posts.every((post) => post.__meta?.isBlacklisted);

interface IUsePostListManagerArgs {
  loadPosts(page: number, direction: "next" | "previous"): Promise<EnhancedPost[]>;

  getSavedPageNumber(): number;
  savePageNumber(id: number | null): void;
  /** Pool reader shows blacklisted pages as blurred — allow fullscreen parity. */
  allowBlacklistedFullscreen?: boolean;
  /** Pool chunk loader: keep every fetched chunk in memory for fullscreen advance. */
  retainAllLoadedPages?: boolean;
}

export const usePostListManager = ({
  loadPosts,
  getSavedPageNumber,
  savePageNumber,
  allowBlacklistedFullscreen = false,
  retainAllLoadedPages = false,
}: IUsePostListManagerArgs) => {
  const snackbar = useSnackbarStore();
  const posts = ref<EnhancedPost[]>([]);
  /**
   * Highest page already requested when that page was entirely duplicates.
   * Keeps the next scroll from asking for the same page again.
   */
  const duplicatePageFloor = ref(0);
  const fullscreenPost = ref<EnhancedPost | null>(null);
  const detailsPost = ref<EnhancedPost | null>(null);
  const loading = ref(false);
  const reachedEnd = ref(false);
  // Bumped by clearPosts() so in-flight page fetches are discarded after a
  // search/pool change, instead of being applied to the new query.
  const generation = ref(0);
  /** When next/prev is requested during an in-flight page load, retry once (M23). */
  let pendingFullscreenAdvance: -1 | 1 | null = null;
  let pendingFullscreenAdvanceOpts: FullscreenAdvanceOpts | null = null;
  /** Session flag: next/prev and @ended skip non-audio until fullscreen closes. */
  const audioQueueActive = ref(false);
  let flushPendingFullscreenAdvance = () => {
    /* assigned after _openFullscreenPost exists */
  };
  // FA search only ships CDN thumbs; pull real file_url for feed cards (capped).
  const FA_FEED_ENRICH_LIMIT = 3;
  const faEnrichPending = new Set<string>();
  let faEnrichActive = 0;
  // Murrtube home cards omit tags; enrich detail pages for feed chips (capped).
  const VIDEO_FEED_ENRICH_LIMIT = 2;
  const videoEnrichPending = new Set<string>();
  let videoEnrichActive = 0;
  const urlStore = useUrlStore();
  const blacklistStore = useBlacklistStore();
  const postsStore = usePostsStore();
  const siteMode = useSiteModeStore();
  const main = useMainStore();
  const router = useRouter()

  const handleError = (error: unknown) => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    snackbar.addMessage(errorMessage);
    console.log(error);
  };

  const indexOfPost = (target: PostPointer) =>
    findPostIndex(posts.value, pointerOf(target));

  const needsFaFeedEnrich = (post: EnhancedPost) => {
    const meta = post.__meta?.furaffinity;
    if (!meta || meta.detailsLoaded || meta.unavailable) return false;
    if (meta.kind === "journal") return false;
    // Covers are enough for text/story/flash cards; music needs file_url for <audio>.
    if (/^(text|story|poetry|flash)$/i.test(meta.faType || "")) return false;
    return true;
  };

  const pumpFaFeedEnrich = () => {
    const gen = generation.value;
    while (faEnrichActive < FA_FEED_ENRICH_LIMIT && faEnrichPending.size) {
      const key = faEnrichPending.values().next().value as string;
      faEnrichPending.delete(key);
      const post = posts.value.find((p) => postFeedKey(p) === key);
      if (!post || !needsFaFeedEnrich(post)) continue;
      faEnrichActive += 1;
      void enrichRemote(post, { silent: true }).finally(() => {
        faEnrichActive -= 1;
        if (gen === generation.value) pumpFaFeedEnrich();
      });
    }
  };

  /** Upgrade FA listing thumbs to full file_url for feed preview cards. */
  const scheduleFaFeedEnrich = (batch: EnhancedPost[]) => {
    for (const post of batch) {
      if (!needsFaFeedEnrich(post)) continue;
      faEnrichPending.add(postFeedKey(post));
    }
    pumpFaFeedEnrich();
  };

  const needsMurrtubeFeedEnrich = (post: EnhancedPost) => {
    const meta = post.__meta?.murrtube;
    if (!meta || meta.detailsLoaded) return false;
    // Home cards omit tags; enrich once so general chips appear.
    return !(post.tags?.general?.length);
  };

  const pumpVideoFeedEnrich = () => {
    const gen = generation.value;
    while (videoEnrichActive < VIDEO_FEED_ENRICH_LIMIT && videoEnrichPending.size) {
      const key = videoEnrichPending.values().next().value as string;
      videoEnrichPending.delete(key);
      const post = posts.value.find((p) => postFeedKey(p) === key);
      if (!post || !needsMurrtubeFeedEnrich(post)) continue;
      videoEnrichActive += 1;
      void enrichRemote(post, { silent: true }).finally(() => {
        videoEnrichActive -= 1;
        if (gen === generation.value) pumpVideoFeedEnrich();
      });
    }
  };

  /** Fetch Murrtube detail pages so Video cards get tags (list omit tags). */
  const scheduleVideoFeedEnrich = (batch: EnhancedPost[]) => {
    for (const post of batch) {
      if (!needsMurrtubeFeedEnrich(post)) continue;
      videoEnrichPending.add(postFeedKey(post));
    }
    pumpVideoFeedEnrich();
  };

  const applyEnrichedPost = (updated: EnhancedPost, gen: number) => {
    // Drop stale enrich after tag/children/mode reset (generation bump).
    if (gen !== generation.value) return false;
    const key = postFeedKey(updated);
    const idx = posts.value.findIndex((p) => postFeedKey(p) === key);
    if (idx >= 0) posts.value[idx] = updated;
    if (detailsPost.value && postFeedKey(detailsPost.value) === key) {
      detailsPost.value = updated;
    }
    if (fullscreenPost.value && postFeedKey(fullscreenPost.value) === key) {
      fullscreenPost.value = updated;
    }
    return true;
  };

  const enrichRemote = async (
    post: EnhancedPost,
    opts?: { silent?: boolean },
  ) => {
    const gen = generation.value;
    const originInkbunny =
      post.__meta.originMode === "inkbunny" || siteMode.isInkbunny;
    const originFa =
      post.__meta.originMode === "furaffinity" || siteMode.isFurAffinity;
    const originSofurry =
      post.__meta.originMode === "sofurry" || siteMode.isSofurry;
    const originMurrtube =
      post.__meta.originMode === "murrtube" || siteMode.activeMode === "murrtube";
    const originBadpups =
      post.__meta.originMode === "badpups" || siteMode.activeMode === "badpups";
    const originWeasyl =
      post.__meta.originMode === "weasyl" || siteMode.isWeasyl;
    const originItaku =
      post.__meta.originMode === "itaku" || siteMode.isItaku;
    if (originInkbunny) {
      if (post.__meta.inkbunny?.detailsLoaded) return post;
    } else if (originFa) {
      if (post.__meta.furaffinity?.detailsLoaded) return post;
    } else if (originSofurry) {
      if (post.__meta.sofurry?.detailsLoaded) return post;
    } else if (originMurrtube) {
      if (post.__meta.murrtube?.detailsLoaded && post.file?.url) return post;
    } else if (originBadpups) {
      if (post.__meta.badpups?.detailsLoaded && post.file?.url) return post;
    } else if (originWeasyl) {
      if (post.__meta.weasyl?.detailsLoaded) return post;
    } else if (originItaku) {
      if (post.__meta.itaku?.detailsLoaded) return post;
    } else {
      return post;
    }
    try {
      const origin = originAuthForPost(post, main.$state, siteMode.activeMode);
      const service = await getApiService();
      let updated: EnhancedPost;
      if (originInkbunny) {
        updated = await service.enrichInkbunnyPost(toRaw(post), {
          sid: origin.auth?.api_key ?? null,
          blacklist: toRaw(origin.blacklist),
        });
      } else if (originFa) {
        updated = await service.enrichFurAffinityPost(toRaw(post), {
          cookies: origin.auth?.api_key ?? null,
          blacklist: toRaw(origin.blacklist),
        });
      } else if (originSofurry) {
        updated = await service.enrichSofurryPost(toRaw(post), {
          cookies: origin.auth?.api_key ?? null,
          blacklist: toRaw(origin.blacklist),
        });
      } else if (originMurrtube) {
        updated = await service.enrichMurrtubePost(toRaw(post), {
          blacklist: toRaw(origin.blacklist),
        });
      } else if (originBadpups) {
        updated = await service.enrichBadpupsPost(toRaw(post), {
          blacklist: toRaw(origin.blacklist),
        });
      } else if (originItaku) {
        updated = await service.enrichItakuPost(toRaw(post), {
          apiKey: origin.auth?.api_key ?? null,
          blacklist: toRaw(origin.blacklist),
        });
      } else {
        updated = await service.enrichWeasylPost(toRaw(post), {
          apiKey: origin.auth?.api_key ?? null,
          blacklist: toRaw(origin.blacklist),
        });
      }
      if (!applyEnrichedPost(updated, gen)) return post;
      return updated;
    } catch (error) {
      if (originFa && isFaNotFoundError(error)) {
        const updated = {
          ...post,
          file: { ...post.file, url: null },
          preview: { ...post.preview, url: "" },
          sample: { ...post.sample, has: false, url: "" },
          __meta: {
            ...post.__meta,
            furaffinity: faUnavailableMeta(post.__meta.furaffinity),
          },
        } satisfies EnhancedPost;
        if (!applyEnrichedPost(updated, gen)) return post;
        return updated;
      }
      if (opts?.silent) {
        console.log(error);
      } else {
        handleError(error);
      }
      return post;
    }
  };

  const setPostFavorite = async (args: {
    postId: number;
    favorited: boolean;
    originMode?: string;
  }) => {
    const idx = indexOfPost({ postId: args.postId, originMode: args.originMode });
    const post = idx >= 0 ? posts.value[idx] : undefined;
    if (!post) {
      return;
    }

    if (siteMode.isLocal) {
      const localPath = post.__meta?.localPath;
      if (!localPath) return;
      try {
        post.__meta.isFavoriteLoading = true;
        await setLocalFavorite(
          localPath,
          args.favorited,
          post.__meta?.localFolderKey,
        );
        post.is_favorited = args.favorited;
        post.fav_count = args.favorited ? 1 : 0;
        const meta = post.tags.meta || [];
        if (args.favorited) {
          if (!meta.includes("type:favorited")) {
            post.tags.meta = [...meta, "type:favorited"];
          }
        } else {
          post.tags.meta = meta.filter((tag) => tag !== "type:favorited");
        }
      } catch (error: unknown) {
        handleError(error);
      } finally {
        post.__meta.isFavoriteLoading = false;
      }
      return;
    }

    const origin = originAuthForPost(post, main.$state, siteMode.activeMode);
    if (!origin.auth) {
      snackbar.addMessage(`Not logged in to ${unifiedChildLabel(origin.mode)}`);
      openSettings({ name: "AccountSettings" });
      return;
    }
    const service = await getApiService();
    const serviceArgs = {
      postId: post.id,
      auth: origin.auth,
      proxyUrl: urlStore.proxyUrl,
      baseUrl: origin.baseUrl,
      mode: origin.mode,
      softId: post.__meta.sofurry?.id || null,
    };
    try {
      post.__meta.isFavoriteLoading = true;
      const ok = args.favorited
        ? await service.favoritePost(serviceArgs)
        : await service.unfavoritePost(serviceArgs);
      if (!ok) {
        snackbar.addMessage(
          `Couldn't update favorite on ${unifiedChildLabel(origin.mode)}`,
        );
        return;
      }
      post.is_favorited = args.favorited;
      post.fav_count = Math.max(0, (post.fav_count || 0) + (args.favorited ? 1 : -1));
    } catch (error: unknown) {
      handleError(error);
    } finally {
      post.__meta.isFavoriteLoading = false;
    }
  };

  const setPostVote = async (args: {
    postId: number;
    score: 1 | -1 | 0;
    originMode?: string;
  }) => {
    if (siteMode.isLocal) return;
    const idx = indexOfPost({ postId: args.postId, originMode: args.originMode });
    const post = idx >= 0 ? posts.value[idx] : undefined;
    if (!post) return;
    const origin = originAuthForPost(post, main.$state, siteMode.activeMode);
    if (!origin.auth) {
      snackbar.addMessage(`Not logged in to ${unifiedChildLabel(origin.mode)}`);
      openSettings({ name: "AccountSettings" });
      return;
    }
    const service = await getApiService();
    try {
      post.__meta.isVoteLoading = true;
      const result = await service.votePost({
        postId: post.id,
        score: args.score,
        auth: origin.auth,
        proxyUrl: urlStore.proxyUrl,
        baseUrl: origin.baseUrl,
        mode: origin.mode,
      });
      if (result && typeof result.score === "number") {
        post.score.total = result.score;
        if (typeof result.up === "number") post.score.up = result.up;
        if (typeof result.down === "number") post.score.down = Math.abs(result.down);
      }
    } catch (error: unknown) {
      handleError(error);
    } finally {
      post.__meta.isVoteLoading = false;
    }
  };

  const getPostCountToRemove = () =>
    retainAllLoadedPages
      ? 0
      : posts.value.length - postsStore.postListFetchLimit;

  const firstPageNumber = computed(() =>
    posts.value.length ? posts.value[0].__meta.pageNumber : getSavedPageNumber(),
  );

  const lastPageNumber = computed(() => {
    const fromPosts = posts.value.length
      ? posts.value[posts.value.length - 1].__meta.pageNumber
      : getSavedPageNumber();
    return Math.max(fromPosts, duplicatePageFloor.value);
  });

  const loadPreviousPage = async () => {
    if (loading.value) {
      return console.log("loadPreviousPage called, but already loading");
    }
    if (firstPageNumber.value <= 1) {
      return;
    }
    const thisGen = generation.value;
    try {
      loading.value = true;
      let page = firstPageNumber.value - 1;
      let skips = 0;
      while (page >= 1 && skips < 5) {
        const newPosts = await loadPosts(page, "previous");
        if (thisGen !== generation.value) return;
        const newPostsFiltered = newPosts.filter(
          (newP) =>
            !posts.value.find(
              (existing) => postFeedKey(existing) === postFeedKey(newP),
            ),
        );
        if (
          !newPostsFiltered.length ||
          isFullyHiddenPage(blacklistStore.mode, newPostsFiltered)
        ) {
          skips += 1;
          page -= 1;
          continue;
        }
        const postCountToRemove = getPostCountToRemove();
        posts.value.unshift(...newPostsFiltered);
        posts.value.splice(
          posts.value.length - postCountToRemove,
          postCountToRemove,
        );
        scheduleFaFeedEnrich(newPostsFiltered);
        scheduleVideoFeedEnrich(newPostsFiltered);
        return;
      }
    } catch (error) {
      if (thisGen === generation.value) handleError(error);
    } finally {
      if (thisGen === generation.value) loading.value = false;
      if (thisGen === generation.value) flushPendingFullscreenAdvance();
    }
  };
  const loadNextPage = async () => {
    if (loading.value) {
      return console.log("loadNextPage called, but already loading");
    }
    const thisGen = generation.value;
    try {
      loading.value = true;
      // When the list is empty, load the saved page directly (not saved+1).
      // e.g. refresh on ?page=2 should reload page 2, not page 3.
      let page = posts.value.length
        ? lastPageNumber.value + 1
        : Math.max(1, getSavedPageNumber());
      let skips = 0;
      while (skips < 5) {
        const newPosts = await loadPosts(page, "next");
        if (thisGen !== generation.value) return;
        if (!newPosts.length) {
          reachedEnd.value = true;
          return;
        }
        reachedEnd.value = false;
        const newPostsFiltered = newPosts.filter(
          (newP) =>
            !posts.value.find(
              (existing) => postFeedKey(existing) === postFeedKey(newP),
            ),
        );
        if (
          !newPostsFiltered.length ||
          isFullyHiddenPage(blacklistStore.mode, newPostsFiltered)
        ) {
          duplicatePageFloor.value = page;
          skips += 1;
          page += 1;
          continue;
        }
        duplicatePageFloor.value = 0;
        const postCountToRemove = getPostCountToRemove();
        posts.value.push(...newPostsFiltered);
        posts.value.splice(0, postCountToRemove);
        scheduleFaFeedEnrich(newPostsFiltered);
        scheduleVideoFeedEnrich(newPostsFiltered);
        return;
      }
    } catch (error) {
      if (thisGen === generation.value) handleError(error);
    } finally {
      if (thisGen === generation.value) loading.value = false;
      if (thisGen === generation.value) flushPendingFullscreenAdvance();
    }
  };

  watch(
    posts,
    () => {
      savePageNumber(posts.value[0]?.__meta.pageNumber || null);
    },
    { deep: true },
  );

  // Recompute blacklist flags when the user edits the blacklist (M18).
  // Unified: origin profile tags + live Unified tags (shared).
  watch(
    () =>
      siteMode.isUnified
        ? JSON.stringify({
            live: blacklistStore.tags,
            profiles: Object.fromEntries(
              Object.entries(main.$state.profiles || {}).map(([mode, profile]) => [
                mode,
                profile?.blacklist?.tags || [],
              ]),
            ),
          })
        : JSON.stringify(blacklistStore.tags),
    () => {
      for (const post of posts.value) {
        if (siteMode.isUnified) {
          const origin = originAuthForPost(post, main.$state, siteMode.activeMode);
          post.__meta.isBlacklisted = isPostBlacklisted(post, origin.blacklist);
        } else {
          post.__meta.isBlacklisted = isPostBlacklisted(
            post,
            toRaw(blacklistStore.tags),
          );
        }
      }
    },
  );

  const openPostDetails = async (target: PostPointer) => {
    const idx = indexOfPost(target);
    const found = idx >= 0 ? posts.value[idx] : null;
    detailsPost.value = found ? await enrichRemote(found) : null;
  };
  const isValidNextPost = (
    post: EnhancedPost,
    opts?: FullscreenAdvanceOpts,
  ) => {
    if (!post.file.url) return false;
    if (!allowBlacklistedFullscreen && post.__meta.isBlacklisted) return false;
    if (opts?.skipDocuments && isDocumentPost(post)) return false;
    const audioOnly = opts?.audioOnly ?? audioQueueActive.value;
    if (audioOnly && !isAudioExt(post.file.ext)) return false;
    return true;
  };
  const _openFullscreenPost =
    (offset: number, opts?: FullscreenAdvanceOpts) =>
      async (target: PostPointer, depth: number): Promise<boolean> => {
        // returns whether post has been opened successfully
        const idx = indexOfPost(target);
        let nextPostIdx = idx;
        do {
          nextPostIdx += offset;
        } while (
          posts.value[nextPostIdx] &&
          !isValidNextPost(posts.value[nextPostIdx], opts) &&
          offset
        );
        const nextPost = posts.value[nextPostIdx];
        if (nextPost) {
          fullscreenPost.value = await enrichRemote(nextPost);
          return true;
        } else {
          if (loading.value) {
            // Queue one pending advance for when the in-flight page load finishes (M23).
            if (offset) pendingFullscreenAdvance = offset > 0 ? 1 : -1;
            pendingFullscreenAdvanceOpts = opts ?? null;
            return false;
          }
          if (offset > 0) {
            await loadNextPage();
          } else if (offset < 0) {
            await loadPreviousPage();
          }
          if (depth <= 0) {
            const success = await _openFullscreenPost(offset, opts)(target, depth + 1);
            // Keep current fullscreen post on failed advance (end of results) (H5).
            return success;
          } else {
            return false;
          }
        }
      };

  const openFullscreenPost = (target: PostPointer) =>
    _openFullscreenPost(0)(target, 0);
  const fullscreenPointer = (): PostPointer | null =>
    fullscreenPost.value
      ? {
          postId: fullscreenPost.value.id,
          originMode: fullscreenPost.value.__meta.originMode,
        }
      : null;
  const openNextFullscreenPost = async (opts?: FullscreenAdvanceOpts) => {
    const pointer = fullscreenPointer();
    if (!pointer) return false;
    const merged: FullscreenAdvanceOpts = { ...opts };
    if (merged.audioOnly == null && audioQueueActive.value) {
      merged.audioOnly = true;
    }
    return _openFullscreenPost(1, merged)(pointer, 0);
  };
  const openPreviousFullscreenPost = (opts?: FullscreenAdvanceOpts) => {
    const pointer = fullscreenPointer();
    if (!pointer) return;
    const merged: FullscreenAdvanceOpts = { ...opts };
    if (merged.audioOnly == null && audioQueueActive.value) {
      merged.audioOnly = true;
    }
    void _openFullscreenPost(-1, merged)(pointer, 0);
  };

  const setAudioQueueActive = (active: boolean) => {
    audioQueueActive.value = active;
  };

  watch(fullscreenPost, (post) => {
    if (!post) audioQueueActive.value = false;
  });

  flushPendingFullscreenAdvance = () => {
    if (!pendingFullscreenAdvance) return;
    const dir = pendingFullscreenAdvance;
    const opts = pendingFullscreenAdvanceOpts ?? undefined;
    pendingFullscreenAdvance = null;
    pendingFullscreenAdvanceOpts = null;
    const pointer = fullscreenPointer();
    if (pointer) void _openFullscreenPost(dir, opts)(pointer, 0);
  };

  const visiblePosts = computed(() => {
    let list =
      blacklistStore.mode === BlacklistMode.hide
        ? posts.value.filter((p) => !p.__meta.isBlacklisted)
        : [...posts.value];
    if (blacklistStore.hideServerSideBlacklisted) {
      list = list.filter((p) => !!p.file.url);
    }
    if (postsStore.sfwOnly) {
      list = list.filter((p) => p.rating === "s");
    }
    return list;
  });
  const hiddenPostCount = computed(() => posts.value.length - visiblePosts.value.length);
  const clearPosts = () => {
    generation.value += 1;
    faEnrichPending.clear();
    videoEnrichPending.clear();
    posts.value = [];
    duplicatePageFloor.value = 0;
    reachedEnd.value = false;
    loading.value = false;
    pendingFullscreenAdvance = null;
    pendingFullscreenAdvanceOpts = null;
    audioQueueActive.value = false;
    // Search/mode/pool reloads must not leave overlays on stale posts (H3).
    fullscreenPost.value = null;
    detailsPost.value = null;
    useUiStore().fullscreenOpen = false;
    if (siteMode.isUnified) {
      void getApiService().then((api) => {
        void api.resetUnifiedMerge();
        void api.resetVideoMerge();
      });
    }
  };

  /** Replace the in-memory list without page-window trimming (Saved posts). */
  const replacePosts = (
    next: EnhancedPost[],
    opts?: { reachedEnd?: boolean },
  ) => {
    // Keep overlays open when the same post is still in the replacement list
    // (pool chunk reload). Clearing always forced fullscreen close → reopen.
    const prevFs = fullscreenPost.value;
    const prevDetails = detailsPost.value;
    const nextFs = prevFs
      ? next.find((p) => postFeedKey(p) === postFeedKey(prevFs)) || null
      : null;
    const nextDetails = prevDetails
      ? next.find((p) => postFeedKey(p) === postFeedKey(prevDetails)) || null
      : null;
    generation.value += 1;
    faEnrichPending.clear();
    videoEnrichPending.clear();
    posts.value = next;
    reachedEnd.value = opts?.reachedEnd ?? true;
    loading.value = false;
    pendingFullscreenAdvance = null;
    pendingFullscreenAdvanceOpts = null;
    fullscreenPost.value = nextFs;
    detailsPost.value = nextDetails;
    if (!nextFs) useUiStore().fullscreenOpen = false;
    scheduleFaFeedEnrich(next);
    scheduleVideoFeedEnrich(next);
  };

  const hasPrevious = computed(() => posts.value.length !== 0 && posts.value[0].__meta.pageNumber > 1);

  const hasValidPostBefore = (index: number) => {
    for (let i = index - 1; i >= 0; i--) {
      if (isValidNextPost(posts.value[i])) return true;
    }
    return false;
  };

  const hasValidPostAfter = (index: number) => {
    for (let i = index + 1; i < posts.value.length; i++) {
      if (isValidNextPost(posts.value[i])) return true;
    }
    return false;
  };

  const hasPreviousFullscreenPost = computed(() => {
    const current = fullscreenPost.value;
    if (!current) return false;
    const idx = posts.value.findIndex((p) => postFeedKey(p) === postFeedKey(current));
    if (idx < 0) return false;
    return hasValidPostBefore(idx) || hasPrevious.value;
  });

  const hasNextFullscreenPost = computed(() => {
    const current = fullscreenPost.value;
    if (!current) return false;
    const idx = posts.value.findIndex((p) => postFeedKey(p) === postFeedKey(current));
    if (idx < 0) {
      if (retainAllLoadedPages) return !reachedEnd.value;
      return false;
    }
    if (hasValidPostAfter(idx)) return true;
    return !reachedEnd.value;
  });

  const upsertPost = (post: EnhancedPost) => {
    const key = postFeedKey(post);
    const idx = posts.value.findIndex((p) => postFeedKey(p) === key);
    if (idx >= 0) posts.value[idx] = post;
    else posts.value.push(post);
    reachedEnd.value = false;
  };

  return {
    loadPreviousPage,
    loadNextPage,
    posts,
    visiblePosts,
    hiddenPostCount,
    fullscreenPost,
    detailsPost,
    loading,
    openPostDetails,
    openFullscreenPost,
    openNextFullscreenPost,
    openPreviousFullscreenPost,
    setAudioQueueActive,
    audioQueueActive,
    setPostFavorite,
    setPostVote,
    clearPosts,
    replacePosts,
    hasPrevious,
    hasPreviousFullscreenPost,
    hasNextFullscreenPost,
    upsertPost,
  };
};
