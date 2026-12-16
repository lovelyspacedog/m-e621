import type {
  ITagsListArgs,
  IPoolsArgs,
  Post,
  IPostsListArgs,
  IPostFavoriteArgs,
  IPostVoteArgs,
  IPostCommentArgs,
  IGetPoolArgs,
  ICommentsListArgs,
  INotesListArgs} from "./api";
import type { Tag } from "./api/returnTypes";
import {
  e621,
  custom
} from "./api";
import { categorizeE621PostsFlatTags } from "./api/e621CategorizeFlatTags";
import * as furbooru from "./furbooru/api";
import * as inkbunny from "./inkbunny/api";
import type { InkbunnyMeta } from "./inkbunny/api";
import * as furaffinity from "./furaffinity/api";
import type { FaMeta } from "./furaffinity/api";
import * as weasyl from "./weasyl/api";
import * as itaku from "./itaku/api";
import * as sofurry from "./sofurry/api";
import * as murrtube from "./murrtube/api";
import * as badpups from "./badpups/api";
import * as tailspace from "./tailspace/api";
import { isPostBlacklisted } from "./blacklist";
import { BlacklistMode, type SiteMode, type SavedPostEntry, type VideoChildMode } from "@/services/types";
import type { UnifiedChildMode } from "@/services/types";
import { createTagQuery } from "@/misc/util/createTagQuery";
import {
  applySfwTagOverride,
  isIdOnlyQuery,
  isSfwSafeRatingTag,
} from "@/misc/util/sfwMode";
import { debug } from "@/misc/util/debug";
import { shuffled } from "@/misc/util/shuffle";
import {
  type UnifiedChildFetchArgs,
  type UnifiedFetchArgs,
  type VideoChildFetchArgs,
  type VideoFetchArgs,
  unifiedChildLabel,
} from "@/misc/util/postOrigin";
import {
  badpupsSlugFromUrl,
  murrtubeShortCodeFromUrl,
  savedVideoStubFromEntry,
} from "@/misc/util/savedVideoPosts";
import {
  bufferedCount,
  initUnifiedMergeState,
  mergePageAction,
  resetUnifiedMergeState,
  seedUnifiedMergeAfterLegacy,
  takeMergedFromBuffers,
  type UnifiedMergeState,
} from "@/misc/util/unifiedMerge";
import {
  collapseFederatedDuplicates,
  filterPostsAgainstDupKeys,
} from "@/misc/util/federatedDuplicates";
import {
  formatUnifiedTagWarning,
  omitSfwInjectedRatingNoise,
  prepareUnifiedChildTags,
} from "@/misc/util/unifiedTags";
import { resolveApiBackend } from "./api/resolveApiBackend";

const assertNotTailspace = (
  baseUrl: string,
  method: string,
  mode?: SiteMode,
) => {
  if (resolveApiBackend(baseUrl, mode) === "tailspace") {
    throw new Error(
      `${method} is not available for Tailspace; use the Tailspace pages instead`,
    );
  }
};

const assertNotU18chan = (
  baseUrl: string,
  method: string,
  mode?: SiteMode,
) => {
  if (resolveApiBackend(baseUrl, mode) === "u18chan") {
    throw new Error(
      `${method} is not available for u18chan; use the u18chan pages instead`,
    );
  }
};

const assertNotNews = (
  baseUrl: string,
  method: string,
  mode?: SiteMode,
) => {
  if (resolveApiBackend(baseUrl, mode) === "news") {
    throw new Error(
      `${method} is not available for News; use the News pages instead`,
    );
  }
};

const assertNotDedicatedChrome = (
  baseUrl: string,
  method: string,
  mode?: SiteMode,
) => {
  assertNotTailspace(baseUrl, method, mode);
  assertNotU18chan(baseUrl, method, mode);
  assertNotNews(baseUrl, method, mode);
};

const originModeStamp = (mode?: SiteMode): UnifiedChildMode | undefined => {
  if (!mode) return undefined;
  if (
    mode === "e621" ||
    mode === "blep" ||
    mode === "floofgens" ||
    mode === "furbooru" ||
    mode === "inkbunny" ||
    mode === "furaffinity" ||
    mode === "weasyl" ||
    mode === "itaku" ||
    mode === "sofurry"
  ) {
    return mode;
  }
  return undefined;
};

// debug.disable();
// debug.enable("app:*");

const log = debug("app:ApiService");

export interface EnhancedPost extends Post {
  __meta: {
    isBlacklisted: boolean;
    isFavoriteLoading?: boolean;
    isVoteLoading?: boolean;
    pageNumber: number;
    localPath?: string;
    localFolderKey?: string;
    localFolderLabel?: string;
    localExtraTags?: string[];
    localPlayable?: boolean;
    localKind?: "image" | "video" | "audio";
    inkbunny?: InkbunnyMeta;
    furaffinity?: FaMeta;
    sofurry?: sofurry.SofurryMeta;
    murrtube?: murrtube.MurrtubeMeta & { detailsLoaded?: boolean };
    badpups?: badpups.BadpupsMeta & { detailsLoaded?: boolean };
    itaku?: itaku.ItakuMeta;
    weasyl?: weasyl.WeasylMeta;
    kind?: string;
    originMode?: UnifiedChildMode | VideoChildMode | "local";
    originBaseUrl?: string;
    /** Other Federated origins collapsed into this card. */
    duplicateOrigins?: Array<{
      originMode: UnifiedChildMode;
      id: number;
      score?: number;
    }>;
  };
}

export type GetPostsResult = {
  posts: EnhancedPost[];
  warnings?: string[];
};

const withRetry = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch {
    return await fn();
  }
};

const unifiedStateKey = (args: {
  page?: number;
  limit: number;
  tags: string[];
  blacklistMode: BlacklistMode;
  unified?: UnifiedFetchArgs;
}) =>
  JSON.stringify({
    tags: args.tags,
    limit: args.limit,
    blacklistMode: args.blacklistMode,
    feedSource: args.unified?.feedSource || "search",
    children: (args.unified?.children || []).map((c) => ({
      mode: c.mode,
      baseUrl: c.baseUrl,
      auth: Boolean(c.auth?.api_key),
      userId: c.userId ?? null,
    })),
  });

type MergeSession = {
  merge: UnifiedMergeState<EnhancedPost> | null;
  /** Bumped on reset / re-init so in-flight legacy seeds cannot clobber newer state. */
  epoch: number;
  /** Match keys already collapsed in this Federated scroll session. */
  dupKeys: Set<string>;
};

const emptyMergeSession = (): MergeSession => ({
  merge: null,
  epoch: 0,
  dupKeys: new Set(),
});

export class ApiService {
  /** Grid cursor. Save-search and other walks use `side` so they cannot reset it. */
  private unifiedFeed: MergeSession = emptyMergeSession();
  private unifiedSide: MergeSession = emptyMergeSession();
  private videoFeed: MergeSession = emptyMergeSession();
  private videoSide: MergeSession = emptyMergeSession();

  /** Drop sticky Unified leftovers (tags / children / feed-source / mode change). */
  async resetUnifiedMerge(): Promise<void> {
    this.unifiedFeed.epoch += 1;
    this.unifiedFeed.merge = resetUnifiedMergeState();
    this.unifiedFeed.dupKeys.clear();
  }

  async resetVideoMerge(): Promise<void> {
    this.videoFeed.epoch += 1;
    this.videoFeed.merge = resetUnifiedMergeState();
  }

  private applyFederatedDuplicateCollapse(
    posts: EnhancedPost[],
    dupKeys: Set<string>,
  ): EnhancedPost[] {
    const { posts: collapsed, newKeys } = collapseFederatedDuplicates(
      posts,
      dupKeys,
    );
    for (const k of newKeys) dupKeys.add(k);
    return collapsed;
  }

  async getPosts(args: {
    page: number;
    limit: number;
    tags: string[];
    blacklist?: string[][];
    blacklistMode: BlacklistMode;
    auth?: IPostsListArgs["auth"];
    baseUrl: string;
    mode?: SiteMode;
    userId?: number | null;
    unified?: UnifiedFetchArgs;
    video?: VideoFetchArgs;
    /** Global SFW-only: inject safe constraints at adapters (skip for id:-only). */
    sfwOnly?: boolean;
    /**
     * `side` walks pages without touching the grid cursor (Save search).
     * Default is the on-screen feed.
     */
    mergeSlot?: "feed" | "side";
  }): Promise<GetPostsResult> {
    // Never log auth / unified child credentials (prod debug used to dump api_key).
    log({
      mode: args.mode,
      page: args.page,
      limit: args.limit,
      tags: args.tags,
      baseUrl: args.baseUrl,
      hasAuth: Boolean(args.auth?.api_key),
      unifiedChildren: args.unified?.children?.map((c) => c.mode),
      videoChildren: args.video?.children?.map((c) => c.mode),
      sfwOnly: args.sfwOnly,
    });
    const mergeSlot = args.mergeSlot === "side" ? "side" : "feed";
    if (args.mode === "unified") {
      return this.getUnifiedPosts(args, mergeSlot);
    }
    if (args.mode === "video") {
      return this.getVideoPosts(args, mergeSlot);
    }
    const posts = await this.getPostsFromBackend(args);
    return { posts };
  }

  private stampUnifiedPosts(
    posts: EnhancedPost[],
    child: UnifiedChildFetchArgs,
    shared: string[][],
    pageNumber: number,
  ): EnhancedPost[] {
    // Origin profile + Unified shared tags (not Unified-only live slice).
    const originAndShared = [...(child.blacklist || []), ...shared];
    return posts.map((post) => ({
      ...post,
      __meta: {
        ...post.__meta,
        originMode: child.mode,
        originBaseUrl: child.baseUrl,
        isBlacklisted:
          post.__meta.isBlacklisted ||
          isPostBlacklisted(post, originAndShared),
        pageNumber,
      },
    }));
  }

  private async getVideoPosts(
    args: {
      page: number;
      limit: number;
      tags: string[];
      blacklist?: string[][];
      blacklistMode: BlacklistMode;
      video?: VideoFetchArgs;
      sfwOnly?: boolean;
    },
    mergeSlot: "feed" | "side" = "feed",
  ): Promise<GetPostsResult> {
    if (args.sfwOnly) {
      return {
        posts: [],
        warnings: ["Video search is unavailable while SFW only is on"],
      };
    }
    const session = mergeSlot === "side" ? this.videoSide : this.videoFeed;
    const children = args.video?.children || [];
    if (!children.length) {
      throw new Error("No Video sites enabled (turn on Murrtube and/or Badpups)");
    }

    const stamp = (
      posts: EnhancedPost[],
      child: VideoChildFetchArgs,
      pageNumber: number,
    ): EnhancedPost[] =>
      posts.map((post) => ({
        ...post,
        __meta: {
          ...post.__meta,
          originMode: child.mode,
          originBaseUrl: child.baseUrl,
          pageNumber,
        },
      }));

    if (children.length === 1) {
      const child = children[0];
      const posts = await this.getPostsFromBackend({
        page: args.page,
        limit: args.limit,
        tags: args.tags,
        blacklist: args.blacklist,
        blacklistMode: args.blacklistMode,
        baseUrl: child.baseUrl,
        mode: child.mode,
      });
      return { posts: stamp(posts, child, args.page) };
    }

    const key = JSON.stringify({
      tags: args.tags,
      limit: args.limit,
      children: children.map((c) => c.mode),
    });
    const action = mergePageAction(
      args.page,
      session.merge && session.merge.key === key
        ? session.merge.lastEmittedPage
        : null,
      !!session.merge && session.merge.key === key,
    );

    const legacyVideoPage = async () => {
      const groups = await Promise.all(
        children.map(async (child) => {
          try {
            const posts = await this.getPostsFromBackend({
              page: args.page,
              limit: args.limit,
              tags: args.tags,
              blacklist: args.blacklist,
              blacklistMode: args.blacklistMode,
              baseUrl: child.baseUrl,
              mode: child.mode,
            });
            return stamp(posts, child, args.page);
          } catch {
            return [] as EnhancedPost[];
          }
        }),
      );
      const { taken } = takeMergedFromBuffers(groups, args.limit);
      return taken;
    };

    if (action === "peek") {
      return { posts: await legacyVideoPage() };
    }
    if (action === "reseed") {
      const epoch = session.epoch;
      const taken = await legacyVideoPage();
      if (epoch === session.epoch) {
        session.merge = seedUnifiedMergeAfterLegacy(
          key,
          children.map((c) => c.mode),
          args.page,
        );
      }
      return { posts: taken };
    }
    if (action === "reset") {
      session.epoch += 1;
      session.merge = initUnifiedMergeState(
        key,
        children.map((c) => c.mode),
      );
    }

    const state = session.merge!;
    const childByMode = new Map(children.map((c) => [c.mode, c]));
    let guard = 0;
    while (bufferedCount(state) < args.limit && guard < 20) {
      guard += 1;
      const active = state.children.filter((c) => !c.exhausted);
      if (!active.length) break;
      const empty = active.filter((c) => c.buffer.length === 0);
      const toFill = empty.length ? empty : active.slice(0, 1);
      await Promise.all(
        toFill.map(async (slot) => {
          const child = childByMode.get(slot.mode as VideoChildMode);
          if (!child) {
            slot.exhausted = true;
            return;
          }
          try {
            const posts = await this.getPostsFromBackend({
              page: slot.nextPage,
              limit: args.limit,
              tags: args.tags,
              blacklist: args.blacklist,
              blacklistMode: args.blacklistMode,
              baseUrl: child.baseUrl,
              mode: child.mode,
            });
            slot.nextPage += 1;
            if (!posts.length) {
              slot.exhausted = true;
              return;
            }
            slot.buffer.push(...stamp(posts, child, args.page));
          } catch {
            slot.exhausted = true;
          }
        }),
      );
    }

    const { taken, remaining } = takeMergedFromBuffers(
      state.children.map((c) => c.buffer),
      args.limit,
    );
    state.children.forEach((c, i) => {
      c.buffer = remaining[i] || [];
    });
    state.lastEmittedPage = args.page;
    return { posts: taken };
  }

  private prepareUnifiedTagsByChild(
    children: UnifiedChildFetchArgs[],
    tags: string[],
    sfwOnly?: boolean,
  ): { tagsByMode: Map<UnifiedChildMode, string[]>; warnings: string[] } {
    const warnings: string[] = [];
    const tagsByMode = new Map<UnifiedChildMode, string[]>();
    for (const child of children) {
      const prepared = prepareUnifiedChildTags(child.mode, tags);
      tagsByMode.set(child.mode, prepared.tags);
      const forWarning = sfwOnly
        ? omitSfwInjectedRatingNoise(prepared, isSfwSafeRatingTag)
        : prepared;
      const warning = formatUnifiedTagWarning(
        unifiedChildLabel(child.mode),
        forWarning,
      );
      if (warning) warnings.push(warning);
    }
    return { tagsByMode, warnings };
  }

  /** Legacy: same page index on every child, truncate after merge (no leftovers). */
  private async getUnifiedPostsLegacy(args: {
    page: number;
    limit: number;
    tags: string[];
    blacklist?: string[][];
    blacklistMode: BlacklistMode;
    unified?: UnifiedFetchArgs;
    sfwOnly?: boolean;
    /** When set, collapse against this session instead of a throwaway set. */
    dupKeys?: Set<string>;
  }): Promise<GetPostsResult> {
    const children = args.unified?.children || [];
    const shared = args.unified?.sharedBlacklist || args.blacklist || [];
    const { tagsByMode, warnings: tagWarnings } = this.prepareUnifiedTagsByChild(
      children,
      args.tags,
      args.sfwOnly,
    );
    const warnings = [...tagWarnings];
    const groups = await Promise.all(
      children.map(async (child) => {
        try {
          const posts = await withRetry(() =>
            this.getPostsFromBackend({
              page: args.page,
              limit: args.limit,
              tags: tagsByMode.get(child.mode) || [],
              blacklist: child.blacklist,
              blacklistMode: args.blacklistMode,
              auth: child.auth,
              baseUrl: child.baseUrl,
              mode: child.mode,
              userId: child.userId,
              sfwOnly: args.sfwOnly,
            }),
          );
          return this.stampUnifiedPosts(posts, child, shared, args.page);
        } catch (error: unknown) {
          warnings.push(
            `${unifiedChildLabel(child.mode)} skipped: ${error instanceof Error ? error.message : String(error)}`,
          );
          return [] as EnhancedPost[];
        }
      }),
    );
    const { taken } = takeMergedFromBuffers(groups, args.limit);
    const posts = this.applyFederatedDuplicateCollapse(
      taken,
      args.dupKeys ?? new Set(),
    );
    const hardFailures = warnings.filter(
      (w) =>
        !/: (dropped|remapped|ignored) /.test(w) &&
        !/; remapped /.test(w),
    );
    if (!posts.length && hardFailures.length === children.length) {
      throw new Error(hardFailures.join(" · "));
    }
    return warnings.length ? { posts, warnings } : { posts };
  }

  private async refillUnifiedChild(
    cursor: UnifiedMergeState<EnhancedPost>["children"][number],
    child: UnifiedChildFetchArgs,
    args: {
      limit: number;
      tags: string[];
      blacklistMode: BlacklistMode;
      sfwOnly?: boolean;
    },
    shared: string[][],
    warnings: string[],
  ) {
    if (cursor.exhausted) return;
    try {
      const posts = await withRetry(() =>
        this.getPostsFromBackend({
          page: cursor.nextPage,
          limit: args.limit,
          tags: args.tags,
          blacklist: child.blacklist,
          blacklistMode: args.blacklistMode,
          auth: child.auth,
          baseUrl: child.baseUrl,
          mode: child.mode,
          userId: child.userId,
          sfwOnly: args.sfwOnly,
        }),
      );
      cursor.nextPage += 1;
      if (!posts.length) {
        cursor.exhausted = true;
        return;
      }
      // pageNumber stamped later when emitted into a Unified page
      cursor.buffer.push(
        ...this.stampUnifiedPosts(posts, child, shared, cursor.nextPage - 1),
      );
    } catch (error: unknown) {
      // Isolate this refill only — do not mark exhausted (transient 5xx/timeout
      // must not drop the child for the rest of infinite scroll).
      cursor.buffer = [];
      warnings.push(
        `${unifiedChildLabel(child.mode)} skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async getUnifiedPosts(
    args: {
      page: number;
      limit: number;
      tags: string[];
      blacklist?: string[][];
      blacklistMode: BlacklistMode;
      unified?: UnifiedFetchArgs;
      sfwOnly?: boolean;
    },
    mergeSlot: "feed" | "side" = "feed",
  ): Promise<GetPostsResult> {
    const session = mergeSlot === "side" ? this.unifiedSide : this.unifiedFeed;
    const children = args.unified?.children || [];
    const shared = args.unified?.sharedBlacklist || args.blacklist || [];
    const feedSource = args.unified?.feedSource || "search";
    const effectiveTags =
      feedSource === "following" ? ["following:me"] : args.tags;
    if (!children.length) {
      throw new Error(
        feedSource === "following"
          ? "No following-capable sites enabled (Inkbunny, FurAffinity, Itaku, SoFurry, Weasyl)"
          : "No sites enabled for Federated search",
      );
    }

    const key = unifiedStateKey({ ...args, tags: effectiveTags });
    const sameQuery = !!session.merge && session.merge.key === key;
    const action = mergePageAction(
      args.page,
      sameQuery ? session.merge!.lastEmittedPage : null,
      sameQuery,
    );

    // reset: new query — drop leftovers and fill from child page 1.
    // reseed: jump forward — legacy page, then cursors sit after it.
    // peek: scroll-up — legacy page, leave the forward cursor alone.
    // Never init+sequential-fill for page > 1 — that would serve child page 1 labeled as N.
    if (action === "peek") {
      return this.getUnifiedPostsLegacy({
        ...args,
        tags: effectiveTags,
        dupKeys: session.dupKeys,
      });
    }
    if (action === "reseed") {
      const epoch = session.epoch;
      const legacy = await this.getUnifiedPostsLegacy({
        ...args,
        tags: effectiveTags,
        dupKeys: session.dupKeys,
      });
      if (epoch === session.epoch) {
        session.merge = seedUnifiedMergeAfterLegacy(
          key,
          children.map((c) => c.mode),
          args.page,
        );
      }
      return legacy;
    }
    if (action === "reset") {
      session.epoch += 1;
      session.dupKeys.clear();
      session.merge = initUnifiedMergeState(
        key,
        children.map((c) => c.mode),
      );
    }

    const state = session.merge!;
    const { tagsByMode, warnings: tagWarnings } = this.prepareUnifiedTagsByChild(
      children,
      effectiveTags,
      args.sfwOnly,
    );
    const warnings = args.page <= 1 ? [...tagWarnings] : [];
    if (feedSource === "following" && args.page <= 1) {
      warnings.unshift(
        "Federated Following: merging watch feeds (search tags ignored)",
      );
    }
    const childByMode = new Map(children.map((c) => [c.mode, c]));

    // Fill until we can emit `limit` posts or every child is exhausted.
    let guard = 0;
    while (bufferedCount(state) < args.limit && guard < 20) {
      guard += 1;
      const active = state.children.filter((c) => !c.exhausted);
      if (!active.length) break;
      const empty = active.filter((c) => c.buffer.length === 0);
      const targets = empty.length ? empty : active;
      await Promise.all(
        targets.map((cursor) => {
          const child = childByMode.get(cursor.mode as UnifiedChildMode);
          if (!child) {
            cursor.exhausted = true;
            return Promise.resolve();
          }
          return this.refillUnifiedChild(
            cursor,
            child,
            {
              limit: args.limit,
              tags: tagsByMode.get(child.mode) || [],
              blacklistMode: args.blacklistMode,
              sfwOnly: args.sfwOnly,
            },
            shared,
            warnings,
          );
        }),
      );
    }

    const { taken, remaining } = takeMergedFromBuffers(
      state.children.map((c) =>
        filterPostsAgainstDupKeys(c.buffer, session.dupKeys),
      ),
      args.limit,
    );
    state.children.forEach((c, i) => {
      // Keep non-taken leftovers, still filtered against known dup keys.
      const rem = remaining[i] || [];
      c.buffer = filterPostsAgainstDupKeys(rem, session.dupKeys);
    });
    const collapsed = this.applyFederatedDuplicateCollapse(
      taken.map((post) => ({
        ...post,
        __meta: {
          ...post.__meta,
          pageNumber: args.page,
        },
      })),
      session.dupKeys,
    );
    // After collapse, strip newly-known dups from leftovers.
    state.children.forEach((c) => {
      c.buffer = filterPostsAgainstDupKeys(c.buffer, session.dupKeys);
    });
    const posts = collapsed;
    state.lastEmittedPage = args.page;

    const hardFailures = warnings.filter(
      (w) =>
        !/: (dropped|remapped|ignored) /.test(w) &&
        !/; remapped /.test(w) &&
        !w.startsWith("Federated Following:"),
    );
    if (!posts.length && hardFailures.length === children.length) {
      throw new Error(hardFailures.join(" · "));
    }
    return warnings.length ? { posts, warnings } : { posts };
  }

  /**
   * Live-fetch saved bookmarks by origin+id. Soft-fails per id;
   * order follows `entries` (caller should pass savedAt-desc).
   */
  async getPostsByIds(args: {
    entries: SavedPostEntry[];
    children: UnifiedChildFetchArgs[];
    sharedBlacklist?: string[][];
  }): Promise<GetPostsResult> {
    const childrenByMode = new Map(
      args.children.map((c) => [c.mode, c] as const),
    );
    const shared = args.sharedBlacklist || [];
    const warnings: string[] = [];
    const byKey = new Map<string, EnhancedPost>();

    const groups = new Map<UnifiedChildMode, number[]>();
    for (const entry of args.entries) {
      if (entry.originMode === "u18chan") continue;
      if (entry.originMode === "murrtube" || entry.originMode === "badpups") {
        continue;
      }
      const mode = entry.originMode;
      const list = groups.get(mode) || [];
      list.push(entry.id);
      groups.set(mode, list);
    }

    await Promise.all(
      [...groups.entries()].map(async ([mode, ids]) => {
        const child = childrenByMode.get(mode);
        if (!child) {
          warnings.push(
            `${unifiedChildLabel(mode)}: site not available (enable in Account settings)`,
          );
          return;
        }
        try {
          const fetched = await this.fetchPostsByIdsForChild(child, ids, shared);
          for (const post of fetched) {
            byKey.set(`${mode}:${post.id}`, post);
          }
        } catch (error: unknown) {
          warnings.push(
            `${unifiedChildLabel(mode)}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }),
    );

    await Promise.all(
      args.entries
        .filter(
          (e) => e.originMode === "murrtube" || e.originMode === "badpups",
        )
        .map(async (entry) => {
          const key = `${entry.originMode}:${entry.id}`;
          if (byKey.has(key)) return;
          const stub = savedVideoStubFromEntry(entry);
          if (!stub) return;
          try {
            const enriched =
              entry.originMode === "murrtube"
                ? await this.enrichMurrtubePost(stub, {
                    blacklist: shared,
                  })
                : await this.enrichBadpupsPost(stub, { blacklist: shared });
            byKey.set(key, enriched);
          } catch (error: unknown) {
            warnings.push(
              `${unifiedChildLabel(entry.originMode)}: ${error instanceof Error ? error.message : String(error)}`,
            );
            byKey.set(key, stub);
          }
        }),
    );

    const posts: EnhancedPost[] = [];
    const missing: string[] = [];
    for (const entry of args.entries) {
      if (entry.originMode === "u18chan") continue;
      const post = byKey.get(`${entry.originMode}:${entry.id}`);
      if (post) posts.push(post);
      else missing.push(`${unifiedChildLabel(entry.originMode)} #${entry.id}`);
    }
    if (missing.length && missing.length <= 5) {
      warnings.push(`Could not load: ${missing.join(", ")}`);
    } else if (missing.length > 5) {
      warnings.push(`Could not load ${missing.length} saved posts`);
    }
    return warnings.length ? { posts, warnings } : { posts };
  }

  private async fetchPostsByIdsForChild(
    child: UnifiedChildFetchArgs,
    ids: number[],
    sharedBlacklist: string[][],
  ): Promise<EnhancedPost[]> {
    const uniqueIds = [...new Set(ids)];
    const stamp = (post: EnhancedPost): EnhancedPost => ({
      ...post,
      __meta: {
        ...post.__meta,
        originMode: child.mode,
        originBaseUrl: child.baseUrl,
        isBlacklisted:
          post.__meta.isBlacklisted ||
          isPostBlacklisted(post, sharedBlacklist),
      },
    });

    if (child.mode === "inkbunny") {
      const subs = await inkbunny.getSubmissions({
        ids: uniqueIds,
        sid: child.auth?.api_key ?? null,
      });
      return subs.map((sub) => {
        const adapted = inkbunny.adaptDetails(sub, child.auth?.api_key ?? null);
        return stamp({
          ...adapted,
          score: {
            ...adapted.score,
            down: Math.abs(adapted.score.down),
          },
          __meta: {
            isBlacklisted: isPostBlacklisted(adapted, child.blacklist),
            pageNumber: 1,
            inkbunny: inkbunny.inkbunnyMetaFromHit(
              sub,
              child.auth?.api_key ?? null,
              true,
            ),
          },
        });
      });
    }

    if (child.mode === "furaffinity") {
      const results = await Promise.all(
        uniqueIds.map(async (id) => {
          try {
            const sub = await furaffinity.getSubmission(
              id,
              child.auth?.api_key ?? null,
            );
            const adapted = furaffinity.adaptPartial(
              sub,
              child.auth?.api_key ?? null,
            );
            return stamp({
              ...adapted,
              score: {
                ...adapted.score,
                down: Math.abs(adapted.score.down),
              },
              __meta: {
                isBlacklisted: isPostBlacklisted(adapted, child.blacklist),
                pageNumber: 1,
                furaffinity: furaffinity.faMetaFrom(sub, true),
              },
            });
          } catch (error) {
            // Deleted / never-published: keep a bookmarkable unavailable card
            // (same UX as enrich), instead of dropping the id from Saved Posts.
            if (furaffinity.isFaNotFoundError(error)) {
              const adapted = furaffinity.unavailableSubmissionPost(id);
              return stamp({
                ...adapted,
                score: {
                  ...adapted.score,
                  down: Math.abs(adapted.score.down),
                },
                __meta: {
                  isBlacklisted: false,
                  pageNumber: 1,
                  furaffinity: furaffinity.faUnavailableMeta(),
                },
              });
            }
            return null;
          }
        }),
      );
      return results.filter((p): p is EnhancedPost => !!p);
    }

    if (child.mode === "furbooru") {
      const results = await Promise.all(
        uniqueIds.map(async (id) => {
          const post = await furbooru.getImage({
            id,
            apiKey: child.auth?.api_key ?? null,
          });
          if (!post) return null;
          return stamp({
            ...post,
            score: {
              ...post.score,
              down: Math.abs(post.score.down),
            },
            __meta: {
              isBlacklisted: isPostBlacklisted(post, child.blacklist),
              pageNumber: 1,
            },
          });
        }),
      );
      return results.filter((p): p is EnhancedPost => !!p);
    }

    if (child.mode === "weasyl") {
      const results = await Promise.all(
        uniqueIds.map(async (id) => {
          try {
            const post = await weasyl.fetchSubmission({
              id,
              apiKey: child.auth?.api_key ?? null,
            });
            return stamp({
              ...post,
              __meta: {
                isBlacklisted: isPostBlacklisted(post, child.blacklist),
                pageNumber: 1,
                weasyl: weasyl.weasylMeta(true),
              },
            });
          } catch {
            return null;
          }
        }),
      );
      return results.filter((p): p is EnhancedPost => !!p);
    }

    if (child.mode === "itaku") {
      const results = await Promise.all(
        uniqueIds.map(async (id) => {
          try {
            const post = await itaku.fetchImage({
              id,
              apiKey: child.auth?.api_key ?? null,
            });
            return stamp({
              ...post,
              __meta: {
                isBlacklisted: isPostBlacklisted(post, child.blacklist),
                pageNumber: 1,
                itaku: itaku.itakuMeta(true),
              },
            });
          } catch {
            return null;
          }
        }),
      );
      return results.filter((p): p is EnhancedPost => !!p);
    }

    if (child.mode === "sofurry") {
      if (child.auth?.api_key) {
        sofurry.setActiveSofurryCookies(child.auth.api_key);
      }
      const results = await Promise.all(
        uniqueIds.map(async (id) => {
          try {
            const softId = sofurry.softIdForNumeric(id);
            if (!softId) return null;
            const post = await sofurry.fetchSubmission({ id: softId });
            if (!post) return null;
            return stamp({
              ...post,
              __meta: {
                ...(post as EnhancedPost).__meta,
                isBlacklisted: isPostBlacklisted(post, child.blacklist),
                pageNumber: 1,
              },
            });
          } catch {
            return null;
          }
        }),
      );
      return results.filter((p): p is EnhancedPost => !!p);
    }

    // e621 / e6ai
    const results = await Promise.all(
      uniqueIds.map(async (id) => {
        try {
          const data = await e621.posts.list({
            page: 1,
            limit: 1,
            tags: `id:${id}`,
            auth: child.auth,
            baseUrl: child.baseUrl,
          });
          const post = data.posts?.[0];
          if (!post) return null;
          return stamp({
            ...post,
            score: {
              ...post.score,
              down: Math.abs(post.score.down),
            },
            __meta: {
              isBlacklisted: isPostBlacklisted(post, child.blacklist),
              pageNumber: 1,
            },
          });
        } catch {
          return null;
        }
      }),
    );
    return results.filter((p): p is EnhancedPost => !!p);
  }

  private async getPostsFromBackend(args: {
    page: number;
    limit: number;
    tags: string[];
    blacklist?: string[][];
    blacklistMode: BlacklistMode;
    auth?: IPostsListArgs["auth"];
    baseUrl: string;
    mode?: SiteMode;
    userId?: number | null;
    sfwOnly?: boolean;
  }): Promise<EnhancedPost[]> {
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    assertNotDedicatedChrome(args.baseUrl, "getPosts", args.mode);

    const applySfw =
      !!args.sfwOnly && !isIdOnlyQuery(args.tags.filter(Boolean));
    let workingTags = args.tags.filter(Boolean);
    if (applySfw) {
      if (backend === "furbooru") {
        workingTags = applySfwTagOverride(workingTags, "furbooru");
      } else if (backend === "furaffinity") {
        workingTags = applySfwTagOverride(workingTags, "furaffinity");
      } else if (backend === "e621") {
        workingTags = applySfwTagOverride(workingTags, "e621");
      } else {
        workingTags = applySfwTagOverride(workingTags, "none");
      }
    }

    if (backend === "furbooru") {
      // Furbooru: strip e621 order:* tags → Philomena sf/sd; join rest as query
      const { sort, tags: searchTags } = furbooru.mapOrderTags(workingTags);
      const hideNegations =
        args.blacklistMode === BlacklistMode.hide
          ? (args.blacklist || [])
              .filter((line) => line.length === 1 && line[0] && !line[0].startsWith("~"))
              .map((line) => {
                const term = line[0];
                if (/^(score|width|height|id|favcount):/i.test(term)) return null;
                return term.startsWith("-") ? term : `-${term}`;
              })
              .filter((t): t is string => !!t)
          : [];
      const query =
        [...searchTags, ...hideNegations].join(", ") || "*";
      const result = await furbooru.searchImages({
        query,
        page: args.page,
        limit: args.limit,
        apiKey: args.auth?.api_key ?? null,
        sort,
      });
      return result.posts.map<EnhancedPost>((post) => ({
        ...post,
        __meta: {
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: originModeStamp(args.mode),
        },
      }));
    }

    if (backend === "inkbunny") {
      const idList = inkbunny.parseSubmissionIdsFromTags(args.tags.filter(Boolean));
      if (idList?.length) {
        const subs = await inkbunny.getSubmissions({
          ids: idList,
          sid: args.auth?.api_key ?? null,
        });
        const byId = new Map(
          subs.map((sub) => [Number(sub.submission_id), sub] as const),
        );
        const sid = args.auth?.api_key ?? null;
        const out: EnhancedPost[] = [];
        for (const id of idList) {
          const sub = byId.get(id);
          if (!sub) continue;
          const adapted = inkbunny.adaptDetails(sub, sid);
          out.push({
            ...adapted,
            __meta: {
              isBlacklisted: isPostBlacklisted(adapted, args.blacklist || []),
              pageNumber: args.page,
              originMode: originModeStamp(args.mode),
              inkbunny: inkbunny.inkbunnyMetaFromHit(sub, sid, true),
            },
          });
        }
        return out;
      }
      {
        const sid = await inkbunny.ensureSid(args.auth?.api_key ?? null);
        await inkbunny.syncSessionRatings(sid, applySfw);
      }
      const hideNegations =
        args.blacklistMode === BlacklistMode.hide
          ? (args.blacklist || [])
              .filter((line) => line.length === 1 && line[0] && !line[0].startsWith("~") && !line[0].startsWith("-"))
              .map((line) => `-${line[0]}`)
          : [];
      const result = await inkbunny.searchSubmissions({
        tags: [...workingTags, ...hideNegations],
        page: args.page,
        limit: args.limit,
        sid: args.auth?.api_key ?? null,
        userId: args.userId ?? null,
      });
      return result.posts.map<EnhancedPost>((post, index) => ({
        ...post,
        __meta: {
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: originModeStamp(args.mode),
          inkbunny: inkbunny.inkbunnyMetaFromHit(result.hits[index] || {}, result.sid),
        },
      }));
    }

    if (backend === "furaffinity") {
      const hideNegations =
        args.blacklistMode === BlacklistMode.hide
          ? (args.blacklist || [])
              .filter((line) => line.length === 1 && line[0] && !line[0].startsWith("~") && !line[0].startsWith("-"))
              .map((line) => `-${line[0]}`)
          : [];
      const result = await furaffinity.searchSubmissions({
        tags: [...workingTags, ...hideNegations],
        page: args.page,
        limit: args.limit,
        cookies: args.auth?.api_key ?? null,
        username: args.auth?.login ?? null,
      });
      return result.posts.map<EnhancedPost>((post, index) => ({
        ...post,
        __meta: {
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: originModeStamp(args.mode),
          furaffinity: furaffinity.faMetaFrom(result.hits[index] || {}),
        },
      }));
    }

    if (backend === "weasyl") {
      const hideNegations =
        args.blacklistMode === BlacklistMode.hide
          ? (args.blacklist || [])
              .filter((line) => line.length === 1 && line[0] && !line[0].startsWith("~") && !line[0].startsWith("-"))
              .map((line) => `-${line[0]}`)
          : [];
      const result = await weasyl.searchSubmissions({
        tags: [...workingTags, ...hideNegations],
        page: args.page,
        limit: args.limit,
        apiKey: args.auth?.api_key ?? null,
        username: args.auth?.login ?? null,
      });
      return result.posts.map<EnhancedPost>((post) => ({
        ...post,
        __meta: {
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: originModeStamp(args.mode),
          weasyl: weasyl.weasylMeta(false),
        },
      }));
    }

    if (backend === "itaku") {
      const hideNegations =
        args.blacklistMode === BlacklistMode.hide
          ? (args.blacklist || [])
              .filter((line) => line.length === 1 && line[0] && !line[0].startsWith("~") && !line[0].startsWith("-"))
              .map((line) => `-${line[0]}`)
          : [];
      const result = await itaku.searchImages({
        tags: [...workingTags, ...hideNegations],
        page: args.page,
        limit: args.limit,
        apiKey: args.auth?.api_key ?? null,
        userId: args.userId ?? null,
        maturityRating: applySfw ? ["SFW"] : undefined,
      });
      return result.posts.map<EnhancedPost>((post) => ({
        ...post,
        __meta: {
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: originModeStamp(args.mode),
          itaku: itaku.itakuMeta(false),
        },
      }));
    }

    if (backend === "sofurry") {
      if (args.auth?.api_key) {
        sofurry.setActiveSofurryCookies(args.auth.api_key);
      }
      const tags = workingTags;
      const favIdx = tags.findIndex((t) => /^fav(s|orites)?:me$/i.test(t));
      const followingIdx = tags.findIndex((t) =>
        /^(following|watch):me$/i.test(t),
      );
      const userTag = tags.find((t) => /^user:/i.test(t));
      const favorites = favIdx >= 0;
      const user = userTag ? userTag.replace(/^user:/i, "").trim() : undefined;
      const wantsRandom = tags.some((t) => t.toLowerCase() === "order:random");
      const queryTags = tags
        .filter(
          (t) =>
            !/^fav(s|orites)?:me$/i.test(t) &&
            !/^(following|watch):me$/i.test(t) &&
            !/^user:/i.test(t) &&
            !t.toLowerCase().startsWith("order:"),
        )
        .join(" ");
      if (followingIdx >= 0) {
        const result = await sofurry.fetchFeed({
          page: args.page,
          limit: args.limit,
        });
        let feedPosts = result.posts;
        if (wantsRandom) {
          feedPosts = shuffled(feedPosts);
        }
        return feedPosts.map((post: Post): EnhancedPost => ({
          ...post,
          __meta: {
            ...(post as EnhancedPost).__meta,
            isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
            pageNumber: args.page,
            originMode: originModeStamp(args.mode),
          },
        }));
      }
      const result = await sofurry.searchBrowse({
        tags: queryTags,
        page: args.page,
        limit: args.limit,
        user,
        favorites,
      });
      let browsePosts = result.posts;
      if (wantsRandom) {
        browsePosts = shuffled(browsePosts);
      }
      return browsePosts.map((post: Post): EnhancedPost => ({
        ...post,
        __meta: {
          ...(post as EnhancedPost).__meta,
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: originModeStamp(args.mode),
        },
      }));
    }

    if (backend === "murrtube") {
      const tags = workingTags.filter(
        (t) => !t.toLowerCase().startsWith("order:") && !t.toLowerCase().startsWith("rating:"),
      );
      const result = await murrtube.searchBrowse({
        tags: tags.join(" "),
        page: args.page,
        limit: args.limit,
      });
      let browsePosts = result.posts;
      if (workingTags.some((t) => t.toLowerCase() === "order:random")) {
        browsePosts = shuffled(browsePosts);
      }
      return browsePosts.map((post: Post): EnhancedPost => ({
        ...post,
        __meta: {
          ...(post as EnhancedPost).__meta,
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: "murrtube",
          murrtube: (post as EnhancedPost).__meta?.murrtube,
        },
      }));
    }

    if (backend === "badpups") {
      const tags = workingTags.filter(
        (t) => !t.toLowerCase().startsWith("order:") && !t.toLowerCase().startsWith("rating:"),
      );
      const result = await badpups.searchBrowse({
        tags: tags.join(" "),
        page: args.page,
        limit: args.limit,
      });
      let browsePosts = result.posts;
      if (workingTags.some((t) => t.toLowerCase() === "order:random")) {
        browsePosts = shuffled(browsePosts);
      }
      return browsePosts.map((post: Post): EnhancedPost => ({
        ...post,
        __meta: {
          ...(post as EnhancedPost).__meta,
          isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
          pageNumber: args.page,
          originMode: "badpups",
          badpups: (post as EnhancedPost).__meta?.badpups,
        },
      }));
    }

    let posts = (
      await e621.posts.list({
        ...args,
        tags: createTagQuery(
          args.blacklistMode,
          args.blacklist || [],
          workingTags,
        ),
        baseUrl: args.baseUrl
      })
    ).posts;
    posts = await categorizeE621PostsFlatTags(posts, args.baseUrl, args.auth);

    return posts.map<EnhancedPost>((post) => ({
      ...post,
      score: {
        ...post.score,
        down: Math.abs(post.score.down), // shouldn't be negative imo
      },
      __meta: {
        isBlacklisted: isPostBlacklisted(post, args.blacklist || []),
        pageNumber: args.page,
        originMode: originModeStamp(args.mode),
      },
    }));
  }

  async getTags(args: ITagsListArgs) {
    // Federated / Local must not fall through to e621 autocomplete.
    if (args.mode === "unified" || args.mode === "local") {
      return [] as Tag[];
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    assertNotDedicatedChrome(args.baseUrl, "getTags", args.mode);
    if (backend === "furbooru") {
      return furbooru.searchTags({
        query: args.query ?? args.name,
        limit: args.limit,
        apiKey: args.auth?.api_key ?? null,
      });
    }
    if (backend === "inkbunny") {
      return inkbunny.searchKeywords({
        query: args.query ?? args.name ?? "",
        sid: null,
      });
    }
    if (backend === "furaffinity") {
      return furaffinity.searchKeywords(args.query ?? args.name ?? "");
    }
    if (backend === "weasyl") {
      // Weasyl has no public JSON tag autocomplete API
      return [] as Tag[];
    }
    if (backend === "itaku") {
      return itaku.searchTags({
        query: args.query ?? args.name,
        limit: args.limit,
        apiKey: args.auth?.api_key ?? null,
      });
    }
    if (backend === "sofurry") {
      return sofurry.searchTags({
        query: args.query ?? args.name ?? "",
        limit: args.limit,
      });
    }
    if (backend === "murrtube") {
      return murrtube.searchTags({
        tags: args.query ?? args.name ?? "",
        limit: args.limit,
      });
    }
    if (backend === "badpups") {
      return badpups.searchTags({
        tags: args.query ?? args.name ?? "",
        limit: args.limit,
      });
    }
    const data = await e621.tags.list(args);
    if (Array.isArray(data)) {
      return data;
    } else {
      return data.tags;
    }
  }

  async getPools(args: IPoolsArgs) {
    // Federated / Local must not fall through to e621 pools autocomplete.
    if (args.mode === "unified" || args.mode === "local") {
      return [];
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    assertNotDedicatedChrome(args.baseUrl, "getPools", args.mode);
    if (backend === "furbooru") {
      const query = furbooru.mapPoolListQuery({
        query: args.query,
        descriptionMatches: args.descriptionMatches,
        postTagsMatch: args.postTagsMatch,
        creatorName: args.creatorName,
        ids: args.ids,
      });
      // No gallery↔post-tag search; category/active are e621-only.
      if (query == null) return [];
      const result = await withRetry(() =>
        furbooru.searchGalleries({
          query,
          page: args.page ?? 1,
          limit: args.limit,
          apiKey: args.auth?.api_key ?? null,
        }),
      );
      return result.pools;
    }
    // Inkbunny has no pools-list API — name/tags browse stays empty; use getPool(ids).
    if (
      backend === "inkbunny" ||
      backend === "furaffinity" ||
      backend === "weasyl" ||
      backend === "itaku" ||
      backend === "sofurry" ||
      backend === "murrtube" ||
      backend === "badpups"
    ) {
      return [];
    }
    // Retry: concurrent e621/e6ai fetches under COEP often throw "Failed to fetch".
    return withRetry(() => e621.pools.list(args));
  }

  async getPool(args: IGetPoolArgs) {
    // Federated / Local must not fall through to e621 pool fetch.
    if (args.mode === "unified" || args.mode === "local") {
      throw new Error("Pools are not available in this mode");
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    assertNotDedicatedChrome(args.baseUrl, "getPool", args.mode);
    if (backend === "inkbunny") {
      const result = await withRetry(() =>
        inkbunny.getPool({
          id: args.id,
          sid: args.auth?.api_key ?? null,
        }),
      );
      return result.pool;
    }
    if (backend === "furbooru") {
      const result = await withRetry(() =>
        furbooru.getPool({
          id: args.id,
          apiKey: args.auth?.api_key ?? null,
        }),
      );
      return result.pool;
    }
    if (
      backend === "furaffinity" ||
      backend === "weasyl" ||
      backend === "itaku" ||
      backend === "sofurry" ||
      backend === "murrtube" ||
      backend === "badpups"
    ) {
      throw new Error("Pools are not supported on this site");
    }
    return withRetry(() => e621.pools.get(args));
  }

  async getComments(args: ICommentsListArgs) {
    assertNotDedicatedChrome(args.baseUrl, "getComments", args.mode);
    if (args.mode === "local" || args.mode === "unified") {
      return [];
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    if (
      backend === "inkbunny" ||
      backend === "murrtube" ||
      backend === "badpups"
    ) {
      return [];
    }
    if (backend === "sofurry") {
      if (args.auth?.api_key) sofurry.setActiveSofurryCookies(args.auth.api_key);
      const softId =
        args.softId ||
        sofurry.softIdForNumeric(args.postId) ||
        String(args.postId);
      return sofurry.getComments({ id: softId });
    }
    if (backend === "weasyl") {
      return weasyl.getComments({
        id: args.postId,
        apiKey: args.auth?.api_key ?? null,
        cookies: args.cookies ?? null,
        ownerLogin: args.ownerLogin ?? null,
      });
    }
    if (backend === "itaku") {
      return itaku.getComments({
        postId: args.postId,
        limit: args.limit ?? 100,
        apiKey: args.auth?.api_key ?? null,
      });
    }
    if (backend === "furaffinity") {
      return furaffinity.getComments(
        args.postId,
        args.auth?.api_key ?? null,
        args.kind === "journal" ? "journal" : "submission",
      );
    }
    if (backend === "furbooru") {
      return furbooru.getComments({
        imageId: args.postId,
        limit: args.limit ?? 100,
        apiKey: args.auth?.api_key ?? null,
      });
    }
    return e621.comments.list(args);
  }

  async getNotes(args: INotesListArgs) {
    assertNotDedicatedChrome(args.baseUrl, "getNotes", args.mode);
    // Local / Federated must never fall through to the e621 notes client.
    if (args.mode === "local" || args.mode === "unified") {
      return [];
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    if (
      backend === "furbooru" ||
      backend === "inkbunny" ||
      backend === "furaffinity" ||
      backend === "weasyl" ||
      backend === "itaku" ||
      backend === "sofurry" ||
      backend === "murrtube" ||
      backend === "badpups"
    ) {
      return [];
    }
    return e621.notes.list(args);
  }

  async favoritePost(args: IPostFavoriteArgs) {
    assertNotDedicatedChrome(args.baseUrl, "favoritePost", args.mode);
    if (args.mode === "local" || args.mode === "unified") {
      return false;
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    if (
      backend === "inkbunny" ||
      backend === "weasyl" ||
      backend === "murrtube" ||
      backend === "badpups"
    ) {
      return false;
    }
    if (backend === "itaku") {
      await itaku.favoriteImage({
        postId: args.postId,
        apiKey: args.auth.api_key,
      });
      return true;
    }
    if (backend === "sofurry") {
      if (args.auth?.api_key) sofurry.setActiveSofurryCookies(args.auth.api_key);
      const softId =
        args.softId ||
        sofurry.softIdForNumeric(args.postId) ||
        String(args.postId);
      return sofurry.favoriteSubmission({ id: softId, like: true });
    }
    if (backend === "furaffinity") {
      await furaffinity.favoriteSubmission(args.postId, args.auth?.api_key ?? null);
      return true;
    }
    if (backend === "furbooru") {
      await furbooru.favoriteImage({
        postId: args.postId,
        apiKey: args.auth.api_key,
      });
      return true;
    }
    try {
      await custom.posts.favorite(args);
      return true;
    } catch (error: unknown) {
      const e = error as { response?: { data?: { message?: string } }; message?: string } | null;
      const message = e?.response?.data?.message || e?.message;
      if (message && message !== e?.message) {
        throw new Error(message);
      }
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  async unfavoritePost(args: IPostFavoriteArgs) {
    assertNotDedicatedChrome(args.baseUrl, "unfavoritePost", args.mode);
    if (args.mode === "local" || args.mode === "unified") {
      return false;
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    if (
      backend === "inkbunny" ||
      backend === "weasyl" ||
      backend === "murrtube" ||
      backend === "badpups"
    ) {
      return false;
    }
    if (backend === "itaku") {
      await itaku.unfavoriteImage({
        postId: args.postId,
        apiKey: args.auth.api_key,
      });
      return true;
    }
    if (backend === "sofurry") {
      if (args.auth?.api_key) sofurry.setActiveSofurryCookies(args.auth.api_key);
      const softId =
        args.softId ||
        sofurry.softIdForNumeric(args.postId) ||
        String(args.postId);
      return sofurry.favoriteSubmission({ id: softId, like: false });
    }
    if (backend === "furaffinity") {
      await furaffinity.unfavoriteSubmission(args.postId, args.auth?.api_key ?? null);
      return true;
    }
    if (backend === "furbooru") {
      await furbooru.unfavoriteImage({
        postId: args.postId,
        apiKey: args.auth.api_key,
      });
      return true;
    }
    try {
      await custom.posts.unfavorite(args);
      return true;
    } catch (error: unknown) {
      const e = error as { response?: { data?: { message?: string } }; message?: string } | null;
      const message = e?.response?.data?.message || e?.message;
      if (message && message !== e?.message) {
        throw new Error(message);
      }
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  async votePost(args: IPostVoteArgs) {
    assertNotDedicatedChrome(args.baseUrl, "votePost", args.mode);
    if (args.mode === "local" || args.mode === "unified") {
      return { score: 0, up: 0, down: 0 };
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    if (
      backend === "inkbunny" ||
      backend === "furaffinity" ||
      backend === "weasyl" ||
      backend === "itaku" ||
      backend === "sofurry" ||
      backend === "murrtube" ||
      backend === "badpups"
    ) {
      return { score: 0, up: 0, down: 0 };
    }
    if (backend === "furbooru") {
      if (args.score === 0) {
        return furbooru.clearVoteImage({
          postId: args.postId,
          apiKey: args.auth.api_key,
        });
      }
      const value = args.score > 0 ? "up" : "down";
      return furbooru.voteImage({
        postId: args.postId,
        apiKey: args.auth.api_key,
        value,
      });
    }
    try {
      return await custom.posts.vote(args);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;
      if (message) {
        throw new Error(message);
      }
      throw error;
    }
  }

  async createComment(args: IPostCommentArgs) {
    assertNotDedicatedChrome(args.baseUrl, "createComment", args.mode);
    if (args.mode === "local" || args.mode === "unified") {
      throw new Error("Posting comments is not available in this mode");
    }
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    if (backend === "inkbunny") {
      throw new Error("Inkbunny does not support posting comments via API");
    }
    if (backend === "weasyl") {
      return weasyl.createComment({
        id: args.postId,
        body: args.body,
        apiKey: args.auth?.api_key ?? null,
        cookies: args.cookies ?? null,
        ownerLogin: args.ownerLogin ?? null,
      });
    }
    if (backend === "itaku") {
      return itaku.createComment({
        postId: args.postId,
        apiKey: args.auth.api_key,
        body: args.body,
      });
    }
    if (backend === "sofurry") {
      if (args.auth?.api_key) sofurry.setActiveSofurryCookies(args.auth.api_key);
      const softId =
        args.softId ||
        sofurry.softIdForNumeric(args.postId) ||
        String(args.postId);
      return sofurry.createComment({ id: softId, body: args.body });
    }
    if (backend === "furaffinity") {
      await furaffinity.createComment(
        args.postId,
        args.body,
        args.auth?.api_key ?? null,
        args.kind === "journal" ? "journal" : "submission",
      );
      return {
        id: Date.now(),
        created_at: new Date().toISOString(),
        post_id: args.postId,
        creator_id: 0,
        body: args.body,
        score: 0,
        updated_at: new Date().toISOString(),
        updater_id: 0,
        do_not_bump_post: false,
        is_hidden: false,
        is_sticky: false,
        creator_name: args.auth?.login || "",
        updater_name: args.auth?.login || "",
      };
    }
    if (backend === "furbooru") {
      return furbooru.createComment({
        postId: args.postId,
        apiKey: args.auth.api_key,
        body: args.body,
      });
    }
    try {
      return await custom.posts.createComment(args);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;
      if (message) {
        throw new Error(message);
      }
      throw error;
    }
  }

  async verifyAccount(args: {
    username: string;
    apiKey: string;
    baseUrl: string;
    mode?: SiteMode;
  }): Promise<boolean | { username: string; userId: number }> {
    const backend = resolveApiBackend(args.baseUrl, args.mode);
    if (backend === "inkbunny") {
      const { userId } = await inkbunny.verifySidForUsername(
        args.apiKey,
        args.username,
      );
      // Persist resolved user id for favs:me when AccountSettings stores it.
      if (userId > 0) {
        // Caller (AccountSettings) already has username; return ok.
      }
      return true;
    }
    if (backend === "furaffinity") {
      await furaffinity.me(args.apiKey || null);
      return true;
    }
    if (backend === "furbooru") {
      // Furbooru uses API key only — no username needed
      await furbooru.verifyApiKey({ apiKey: args.apiKey });
      return true;
    }
    if (backend === "weasyl") {
      // Use whoami to validate key — confirms the key is valid for the given login
      const result = await weasyl.whoami(args.apiKey);
      const expectedLogin = args.username.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (expectedLogin && result.login && result.login !== expectedLogin) {
        throw new Error(`Weasyl API key belongs to '${result.login}', not '${args.username}'`);
      }
      return true;
    }
    if (backend === "itaku") {
      return itaku.whoami(args.apiKey);
    }
    if (backend === "sofurry") {
      sofurry.setActiveSofurryCookies(args.apiKey);
      const me = await sofurry.whoami(args.apiKey);
      if (!me?.name) throw new Error("SoFurry session invalid");
      if (
        args.username &&
        me.name.toLowerCase() !== args.username.toLowerCase()
      ) {
        throw new Error(
          `SoFurry session belongs to '${me.name}', not '${args.username}'`,
        );
      }
      return true;
    }
    const auth = { login: args.username, api_key: args.apiKey };
    // favorites.json requires valid Basic auth; users.json rejects bad auth headers.
    await e621.favorites.list({
      baseUrl: args.baseUrl,
      auth,
      limit: 1,
    });
    const user = await e621.users.get({
      baseUrl: args.baseUrl,
      name: args.username,
    });
    if (!user?.name || user.name.toLowerCase() !== args.username.toLowerCase()) {
      throw new Error("Username does not match the authenticated account");
    }
    return true;
  }

  async loginInkbunny(args: { username: string; password?: string }) {
    return inkbunny.login(args.username, args.password);
  }

  async logoutInkbunny(args: { sid: string }) {
    await inkbunny.logout(args.sid);
    await inkbunny.login("guest");
  }

  async getInkbunnyWatchlist(args: { sid: string }) {
    return inkbunny.getWatchlist(args.sid);
  }

  async loginFurAffinity(args: { username: string; password: string }) {
    return furaffinity.login(args.username, args.password);
  }

  async loginFurAffinityCookies(args: { cookieA: string; cookieB: string }) {
    return furaffinity.loginWithCookies(args.cookieA, args.cookieB);
  }

  async logoutFurAffinity() {
    await furaffinity.logoutLocal();
  }

  async loginTailspace(args: { username: string; password: string }) {
    return tailspace.login(args.username, args.password);
  }

  async loginTailspaceCookies(args: { cookies: string }) {
    return tailspace.loginWithCookies(args.cookies);
  }

  async logoutTailspace(args?: { cookies?: string | null }) {
    await tailspace.logoutLocal(args?.cookies);
  }

  async loginSofurry(args: { email: string; password: string }) {
    return sofurry.loginSofurry(args);
  }

  async loginSofurryCookies(args: { cookies: string }) {
    return sofurry.loginSofurryCookies(args);
  }

  async logoutSofurry() {
    sofurry.setActiveSofurryCookies(null);
  }

  async getSofurryFollowing() {
    return sofurry.listFollowing();
  }

  async getFurAffinityWatchlist(args: { cookies?: string | null; username?: string | null }) {
    return furaffinity.getWatchlist(args.cookies ?? null, args.username ?? null);
  }

  async enrichFurAffinityPost(
    post: EnhancedPost,
    args: { cookies?: string | null; blacklist?: string[][] },
  ) {
    const meta = post.__meta.furaffinity;
    if (meta?.kind === "journal") {
      const journal = await furaffinity.getJournal(post.id, args.cookies ?? null);
      const adapted = furaffinity.adaptPartial(journal, args.cookies ?? null);
      const merged = { ...post, ...adapted };
      return {
        ...merged,
        __meta: {
          ...post.__meta,
          isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
          furaffinity: furaffinity.faMetaFrom(journal, true),
        },
      } satisfies EnhancedPost;
    }
    const sub = await furaffinity.getSubmission(post.id, args.cookies ?? null);
    const adapted = furaffinity.adaptPartial(sub, args.cookies ?? null);
    const merged = {
      ...post,
      ...adapted,
      file: {
        ...adapted.file,
        width: adapted.file.width || post.file.width,
        height: adapted.file.height || post.file.height,
        size: adapted.file.size || post.file.size,
      },
      preview: {
        ...adapted.preview,
        width: adapted.preview.width || post.preview.width,
        height: adapted.preview.height || post.preview.height,
      },
      sample: {
        ...adapted.sample,
        width: adapted.sample.width || post.sample.width,
        height: adapted.sample.height || post.sample.height,
      },
    };
    return {
      ...merged,
      __meta: {
        ...post.__meta,
        isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
        furaffinity: furaffinity.faMetaFrom(sub, true),
      },
    } satisfies EnhancedPost;
  }

  async enrichInkbunnyPost(
    post: EnhancedPost,
    args: { sid?: string | null; blacklist?: string[][] },
  ) {
    const subs = await inkbunny.getSubmissions({
      ids: [post.id],
      sid: args.sid ?? null,
    });
    const sub = subs[0];
    if (!sub) return post;
    const sid = args.sid ?? null;
    const adapted = inkbunny.adaptDetails(sub, sid);
    const merged = {
      ...post,
      ...adapted,
    };
    return {
      ...merged,
      __meta: {
        ...post.__meta,
        // Recompute after keywords load — search hits lack tags (H10).
        isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
        inkbunny: inkbunny.inkbunnyMetaFromHit(sub, sid, true),
      },
    } satisfies EnhancedPost;
  }

  async enrichMurrtubePost(
    post: EnhancedPost,
    args: { blacklist?: string[][] },
  ) {
    if (post.__meta.murrtube?.detailsLoaded && post.file?.url) return post;
    const code =
      post.__meta.murrtube?.shortCode ||
      murrtubeShortCodeFromUrl(post.sources?.[0]) ||
      murrtubeShortCodeFromUrl(post.description) ||
      murrtube.softIdForNumeric(post.id) ||
      null;
    if (!code) return post;
    const adapted = await murrtube.fetchMedium(code);
    if (!adapted) return post;
    const adaptedMeta = (adapted as EnhancedPost).__meta || {};
    const prevMt = post.__meta.murrtube;
    const nextMt = adaptedMeta.murrtube;
    const merged = {
      ...post,
      ...adapted,
      file: adapted.file,
      sample: adapted.sample,
      preview: adapted.preview?.url ? adapted.preview : post.preview,
      description: adapted.description || post.description,
      tags: adapted.tags,
      uploader_name: adapted.uploader_name || post.uploader_name,
    };
    return {
      ...merged,
      __meta: {
        ...post.__meta,
        ...adaptedMeta,
        isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
        pageNumber: post.__meta.pageNumber,
        murrtube: {
          ...(prevMt || { id: code, shortCode: code }),
          ...nextMt,
          viewsCount: nextMt?.viewsCount ?? prevMt?.viewsCount,
          title: nextMt?.title || prevMt?.title,
          detailsLoaded: true,
        },
      },
    } satisfies EnhancedPost;
  }

  async enrichBadpupsPost(
    post: EnhancedPost,
    args: { blacklist?: string[][] },
  ) {
    if (post.__meta.badpups?.detailsLoaded && post.file?.url) return post;
    const slug =
      post.__meta.badpups?.slug ||
      badpupsSlugFromUrl(post.sources?.[0]) ||
      badpupsSlugFromUrl(post.description) ||
      badpups.slugForNumeric(post.id) ||
      null;
    if (!slug) return post;
    const adapted = await badpups.fetchDetail(slug);
    if (!adapted) return post;
    const adaptedMeta = (adapted as EnhancedPost).__meta || {};
    const merged = {
      ...post,
      ...adapted,
      file: adapted.file?.url ? adapted.file : post.file,
      sample: adapted.sample,
      preview: adapted.preview?.url ? adapted.preview : post.preview,
      description: adapted.description || post.description,
      tags: adapted.tags,
    };
    return {
      ...merged,
      __meta: {
        ...post.__meta,
        ...adaptedMeta,
        isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
        pageNumber: post.__meta.pageNumber,
        badpups: {
          ...(adaptedMeta.badpups || post.__meta.badpups || {
            slug,
            pageUrl: `https://badpups.com/${slug}/`,
          }),
          detailsLoaded: true,
        },
      },
    } satisfies EnhancedPost;
  }

  async enrichSofurryPost(
    post: EnhancedPost,
    args: { cookies?: string | null; blacklist?: string[][] },
  ) {
    if (args.cookies) sofurry.setActiveSofurryCookies(args.cookies);
    const softId =
      post.__meta.sofurry?.id ||
      sofurry.softIdForNumeric(post.id) ||
      post.file?.md5 ||
      null;
    if (!softId) return post;
    const adapted = await sofurry.fetchSubmission({ id: softId });
    if (!adapted) return post;
    const adaptedMeta = (adapted as EnhancedPost).__meta || {};
    const merged = {
      ...post,
      ...adapted,
      file: adapted.file,
      sample: adapted.sample,
      preview: adapted.preview?.url ? adapted.preview : post.preview,
      description: adapted.description || post.description,
      tags: adapted.tags,
      fav_count: adapted.fav_count ?? post.fav_count,
      score: adapted.score || post.score,
      is_favorited: adapted.is_favorited,
    };
    return {
      ...merged,
      __meta: {
        ...post.__meta,
        ...adaptedMeta,
        isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
        pageNumber: post.__meta.pageNumber,
        originMode: post.__meta.originMode,
        originBaseUrl: post.__meta.originBaseUrl,
        sofurry: {
          ...(adaptedMeta.sofurry || post.__meta.sofurry || {
            id: softId,
            type: "artwork",
            author: "unknown",
          }),
          detailsLoaded: true,
        },
      },
    } satisfies EnhancedPost;
  }

  async enrichItakuPost(
    post: EnhancedPost,
    args: { apiKey?: string | null; blacklist?: string[][] },
  ) {
    const adapted = await itaku.fetchImage({
      id: post.id,
      apiKey: args.apiKey ?? null,
    });
    const merged = {
      ...post,
      ...adapted,
      file: {
        ...adapted.file,
        // Keep any prior probe dims if detail still lacks them.
        width: adapted.file.width || post.file.width,
        height: adapted.file.height || post.file.height,
        size: adapted.file.size || post.file.size,
      },
      sample: adapted.sample,
      preview: adapted.preview?.url ? adapted.preview : post.preview,
      description: adapted.description || post.description,
      tags: adapted.tags,
      fav_count: adapted.fav_count ?? post.fav_count,
      comment_count: adapted.comment_count ?? post.comment_count,
      score: adapted.score || post.score,
      is_favorited: adapted.is_favorited,
    };
    return {
      ...merged,
      __meta: {
        ...post.__meta,
        isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
        pageNumber: post.__meta.pageNumber,
        originMode: post.__meta.originMode,
        originBaseUrl: post.__meta.originBaseUrl,
        itaku: itaku.itakuMeta(true),
      },
    } satisfies EnhancedPost;
  }

  async enrichWeasylPost(
    post: EnhancedPost,
    args: { apiKey?: string | null; blacklist?: string[][] },
  ) {
    const adapted = await weasyl.fetchSubmission({
      id: post.id,
      apiKey: args.apiKey ?? null,
    });
    const merged = {
      ...post,
      ...adapted,
      file: adapted.file,
      sample: adapted.sample,
      preview: adapted.preview?.url ? adapted.preview : post.preview,
      description: adapted.description || post.description,
      tags: adapted.tags,
      fav_count: adapted.fav_count || post.fav_count,
      comment_count: adapted.comment_count || post.comment_count,
      is_favorited: adapted.is_favorited,
    };
    return {
      ...merged,
      __meta: {
        ...post.__meta,
        isBlacklisted: isPostBlacklisted(merged, args.blacklist || []),
        pageNumber: post.__meta.pageNumber,
        originMode: post.__meta.originMode,
        originBaseUrl: post.__meta.originBaseUrl,
        weasyl: weasyl.weasylMeta(true),
      },
    } satisfies EnhancedPost;
  }
}
