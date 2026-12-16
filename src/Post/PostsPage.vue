<template>
  <div>
    <portal to="toolbar">
      <div class="posts-toolbar">
        <tag-search v-view-transition-name="'tagsearch'" class="posts-toolbar-search" :tags="tags" @add-tag="addTag"
          @remove-tag="removeTag" @confirm-search="updateQuery(), onSearchClick()" label="Tags" />

        <!-- Wide: icon-only action buttons (labels live in title + ⋮ menu) -->
        <template v-if="!compactToolbarActions">
          <v-btn
            v-for="action in toolbarActions"
            :key="action.key"
            icon
            size="small"
            variant="text"
            :color="action.active ? (action.error ? 'error' : 'accent') : undefined"
            :loading="action.loading"
            :disabled="action.disabled"
            :title="action.title || action.label"
            :aria-label="action.label"
            @click="action.run"
          >
            <v-icon>{{ action.icon }}</v-icon>
          </v-btn>
        </template>

        <!-- Narrow / always-collapse: actions behind a ⋮ menu -->
        <v-menu v-else location="bottom end" transition="slide-y-transition">
          <template #activator="{ props: menuProps }">
            <v-btn v-bind="menuProps" icon size="small" title="Actions">
              <v-icon>mdi-dots-vertical</v-icon>
            </v-btn>
          </template>
          <v-list density="compact" min-width="180">
            <v-list-item
              v-for="action in toolbarActions"
              :key="action.key"
              :active="action.active"
              :disabled="action.disabled"
              :title="action.label"
              :subtitle="action.disabled ? action.title : undefined"
              @click="action.run"
            >
              <template #prepend>
                <v-icon :icon="action.icon" size="small" />
              </template>
              <template v-if="action.loading" #append>
                <v-progress-circular indeterminate size="16" width="2" />
              </template>
            </v-list-item>
          </v-list>
        </v-menu>

        <v-btn icon @click="updateQuery(), onSearchClick()" :loading="loading">
          <v-icon>mdi-magnify</v-icon>
        </v-btn>
        <v-menu location="bottom left" max-height="300" transition="slide-y-transition">
          <template #activator="{ props }">
            <v-btn v-bind="props" icon title="Search history">
              <v-icon>mdi-history</v-icon>
            </v-btn>
          </template>
          <v-card>
            <v-card-text>
              <history-list :entries="historyEntries" @delete-entry="removeHistoryEntry($event)"
                @click-entry="onHistoryEntryClick" />
            </v-card-text>
          </v-card>
        </v-menu>
      </div>
    </portal>
    <div v-if="siteMode.isLocal && !loading && !posts.length" class="pa-6 text-center">
      <p class="mb-4">{{ localEmptyMessage }}</p>
      <div class="d-inline-block text-left" style="max-width: 420px">
        <local-folder-picker @changed="reloadLocal" />
      </div>
    </div>
    <posts :posts="posts" :loading="loading" :has-previous="hasPrevious" @load-previous="loadPreviousPage()"
      @load-next="loadNextPage()" @open-post="openFullscreenPost" :fullscreen-post="fullscreenPost || undefined"
      @exit-fullscreen="fullscreenPost = null" @next-fullscreen-post="onNextFullscreenPost"
      @previous-fullscreen-post="openPreviousFullscreenPost()"
      :has-previous-fullscreen-post="hasPreviousFullscreenPost"
      :has-next-fullscreen-post="hasNextFullscreenPost"
      :audio-queue-active="audioQueueActive"
      :details-post="detailsPost || undefined" @open-post-details="openPostDetails"
      @close-details="detailsPost = null" @set-post-favorite="setPostFavorite($event)"
      @set-post-vote="setPostVote($event)"
      :resume-enabled="siteMode.isLocal"
      :restore-path="restorePath || undefined"
      :restore-folder-key="restoreFolderKey || undefined"
      :restore-video-time="restoreVideoTime"
      @restored="onRestored"
      @remuxed="reloadLocal"
      @open-duplicate-origin="openDuplicateOrigin"
      :feed-seen-key="feedSeenKey" />
    <portal to="sidebar-suggestions">
      <local-smart-folders-nav />
      <v-list v-if="siteMode.isUnified" class="pa-0 mt-1 mb-2 unified-sidebar" density="compact">
        <v-list-subheader class="text-overline unified-sidebar__label">
          Federated source
        </v-list-subheader>
        <v-list-item class="unified-sidebar__source py-2">
          <v-btn-toggle
            class="w-100"
            color="accent"
            density="compact"
            divided
            mandatory
            :model-value="siteMode.unifiedFeedSource"
            @update:model-value="onUnifiedFeedSource"
          >
            <v-btn class="flex-grow-1" value="search" size="small">Search</v-btn>
            <v-btn
              class="flex-grow-1"
              value="following"
              size="small"
              title="Tag search is ignored. Needs login on each site."
            >
              Following
            </v-btn>
          </v-btn-toggle>
        </v-list-item>
        <v-list-item
          class="py-2"
          title="Copy Federated link"
          subtitle="Tags, sites, layout — sign-in stays on this device"
          @click="copyFederatedShareLink"
        >
          <template #prepend>
            <v-icon>mdi-link-variant</v-icon>
          </template>
        </v-list-item>
        <v-list-item
          class="sidebar-section-header unified-sidebar__sites-header mt-2"
          @click="toggleUnifiedSitesOpen"
        >
          <template #prepend>
            <v-icon size="small">
              {{ unifiedSitesOpen ? "mdi-chevron-down" : "mdi-chevron-right" }}
            </v-icon>
          </template>
          <v-list-item-title class="text-overline">
            {{ siteMode.unifiedFeedSource === "following" ? "Sites in Following" : "Sites in this search" }}
          </v-list-item-title>
          <template #append>
            <span class="text-caption text-medium-emphasis mr-1">
              {{ unifiedSitesSummary }}
            </span>
          </template>
        </v-list-item>
        <template v-if="unifiedSitesOpen">
          <v-list-item
            v-if="siteMode.unifiedFeedSource === 'search'"
            class="unified-sidebar__presets px-3 py-1"
          >
            <div class="d-flex flex-wrap ga-1 justify-end" @click.stop>
              <v-btn
                size="x-small"
                :variant="siteMode.isUnifiedSitesPresetActive('default') ? 'flat' : 'tonal'"
                color="accent"
                :aria-pressed="siteMode.isUnifiedSitesPresetActive('default')"
                @click="siteMode.applyUnifiedSitesPreset('default')"
              >
                Defaults
              </v-btn>
              <v-btn
                size="x-small"
                :variant="siteMode.isUnifiedSitesPresetActive('authenticated') ? 'flat' : 'tonal'"
                color="accent"
                :aria-pressed="siteMode.isUnifiedSitesPresetActive('authenticated')"
                @click="siteMode.applyUnifiedSitesPreset('authenticated')"
              >
                Auth only
              </v-btn>
            </div>
          </v-list-item>
          <v-list-item
            v-for="child in unifiedSidebarChildren"
            :key="child"
          >
            <template #prepend>
              <v-icon>{{ unifiedChildIcon(child) }}</v-icon>
            </template>
            <v-list-item-title>{{ unifiedChildLabel(child) }}</v-list-item-title>
            <template #append>
              <v-switch
                class="ma-0"
                color="accent"
                density="compact"
                hide-details
                :model-value="siteMode.unifiedSites[child]"
                @update:model-value="siteMode.setUnifiedChild(child, !!$event)"
              />
            </template>
          </v-list-item>
        </template>
      </v-list>
      <v-list v-if="siteMode.isVideo" class="pa-0 mt-1 mb-2 unified-sidebar" density="compact">
        <v-list-item
          class="sidebar-section-header unified-sidebar__sites-header"
          @click="toggleVideoSitesOpen"
        >
          <template #prepend>
            <v-icon size="small">
              {{ videoSitesOpen ? "mdi-chevron-down" : "mdi-chevron-right" }}
            </v-icon>
          </template>
          <v-list-item-title class="text-overline">
            Sites in this search
          </v-list-item-title>
          <template #append>
            <span class="text-caption text-medium-emphasis mr-1">
              {{ videoSitesSummary }}
            </span>
          </template>
        </v-list-item>
        <template v-if="videoSitesOpen">
          <v-list-item
            v-for="child in videoSidebarChildren"
            :key="child"
          >
            <template #prepend>
              <v-icon>{{ unifiedChildIcon(child) }}</v-icon>
            </template>
            <v-list-item-title>{{ unifiedChildLabel(child) }}</v-list-item-title>
            <template #append>
              <v-switch
                class="ma-0"
                color="accent"
                density="compact"
                hide-details
                :model-value="siteMode.videoSites[child]"
                @update:model-value="siteMode.setVideoChild(child, !!$event)"
              />
            </template>
          </v-list-item>
        </template>
      </v-list>
      <feed-layout-menu />
      <v-chip
        v-if="hiddenPostCount > 0"
        class="ma-2"
        size="small"
        variant="tonal"
        color="warning"
      >
        {{ hiddenPostCount }} blacklisted hidden
      </v-chip>
      <template v-if="suggestedTags.length > 0">
        <v-divider class="sidebar-section-rule my-2 mx-3" />
        <v-list class="pa-0" density="compact">
          <v-list-item
            class="sidebar-section-header"
            @click="toggleTagsOpen"
          >
            <template #prepend>
              <v-icon size="small">
                {{ tagsOpen ? "mdi-chevron-down" : "mdi-chevron-right" }}
              </v-icon>
            </template>
            <v-list-item-title class="text-overline">Tags on this page</v-list-item-title>
            <template #append>
              <span class="text-caption text-medium-emphasis">{{ suggestedTags.length }}</span>
            </template>
          </v-list-item>
        </v-list>
        <suggestions v-if="tagsOpen" :tags="suggestedTags" />
      </template>
    </portal>

    <TipDialog
      :tip-id="TIP_IDS.federatedFollowing"
      title="Federated Following"
      v-model="followingTipOpen"
    >
      <p class="mb-3">
        Following merges watch/following feeds from sites that support it
        (Inkbunny, FurAffinity, Itaku, SoFurry, Weasyl). Tag search is ignored while
        Following is selected.
      </p>
      <p class="mb-0">
        Log in under Account for each site you want included. Use the site
        switches below to narrow which following feeds appear.
      </p>
    </TipDialog>
    <TipDialog
      :tip-id="TIP_IDS.localMode"
      title="Local library"
      v-model="localTipOpen"
    >
      <p class="mb-3">
        Local browses one or more folders on this device. Add folders to index
        images and videos; search uses fuzzy matching on filenames and sidecar
        tags. Use a <code>folder:Name</code> tag to limit the grid to one folder.
      </p>
      <p class="mb-0">
        Needs Chromium’s File System Access API (or the Tauri desktop build).
        You can remux unplayable files and save posts from other sites into this
        library.
      </p>
    </TipDialog>
    <TipDialog
      :tip-id="TIP_IDS.remuxLocal"
      title="Remux local media"
      v-model="remuxTipOpen"
    >
      <p class="mb-0">
        Remux converts awkward containers to a browser-friendly MP4. The first
        run downloads an ffmpeg core over the network and is not queued for
        offline. Use Remux on a single card or Remux unplayable in the toolbar.
      </p>
    </TipDialog>
    <woof-arf-dialog v-model="woofArfOpen" />
    <Teleport to="body">
      <v-btn
        v-show="goToTopVisible"
        class="posts-go-to-top"
        color="primary"
        elevation="6"
        :icon="goToTopNarrow"
        aria-label="Go to top"
        :style="goToTopStyle"
        @click="scrollPostsToTop"
      >
        <v-icon>mdi-arrow-up</v-icon>
        <span v-if="!goToTopNarrow" class="ml-1">Go to top</span>
      </v-btn>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";
import { useHistory } from "@/Post/historyManager";
import { usePostListManager } from "@/Post/postListManager";
import FeedLayoutMenu from "@/Post/FeedLayoutMenu.vue";
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- registered for <posts> in template
import Posts from "@/Post/Posts.vue";
import { useRouterTagManager } from "@/Post/routerTagManager";
import TipDialog from "@/misc/TipDialog.vue";
import { TIP_IDS } from "@/misc/tipIds";
import { useTipOpen } from "@/misc/useTipOpen";
import { useAccountStore, useBlacklistStore, useDownloadJobsStore, useMainStore, usePostsStore, useShortcutService, useSiteModeStore, useSnackbarStore, useTipQueueStore, useUrlStore } from "@/services";
import type { ITag } from "@/Tag/ITag";
import { debounce, isEqual } from "lodash";
import { computed, onBeforeUnmount, onMounted, provide, ref, toRaw, watch } from "vue";
import { prefersReducedMotion } from "@/misc/util/reducedMotion";
import { useRouterQueryHelpers } from "../misc/util/utilities";
import {
  buildTagQuery,
  tagQueryTruncationMessage,
} from "../misc/util/createTagQuery";
import {
  applySfwTagOverride,
  removeSfwTagOverride,
  stripConflictingRatingTags,
  tagsIncludeSfwSafeRating,
  type SfwTagMode,
} from "../misc/util/sfwMode";
import { orderSupport, type UnifiedOrderKind } from "../misc/util/orderSupport";
import {
  buildUnifiedFetchArgs,
  buildVideoFetchArgs,
  postFeedKey,
  unifiedChildIcon,
  unifiedChildLabel,
} from "../misc/util/postOrigin";
import { isAudioExt } from "@/misc/util/audioExts";
import {
  UNIFIED_CHILD_MODES,
  type SavedPostOrigin,
  type SiteMode,
  type UnifiedFeedSource,
} from "@/services/types";
import { VIDEO_CHILD_MODES } from "@/misc/util/videoMode";
import { modeSupportsFollowing } from "@/misc/util/siteCapabilities";
import { feedSeenKeyFor } from "@/misc/util/feedSeen";
import {
  findLocalPathTarget,
  findLocalResumeTarget,
  getLocalPostsPage,
  getLastScanDeniedLabels,
  invalidateLocalMediaIndex,
  localStatusMessage,
  remuxUnplayableLocal,
  revokeLocalBlobUrls,
  takePendingLocalFocusPath,
} from "../misc/util/localMedia";
import { tagUntaggedLocalViaFluffle } from "../misc/util/localFluffleTag";
import HistoryList from "../Tag/HistoryList.vue";
import TagSearch from "../Tag/TagSearch.vue";
import LocalFolderPicker from "../Settings/LocalFolderPicker.vue";
import { getAnalyzeService, getApiService } from "../worker/services";
import { savePostsLocally, saveSearchLocally } from "../misc/util/saveLocal";
import Suggestions from "./Suggestions.vue";
import {
  readSidebarSectionOpen,
  writeSidebarSectionOpen,
} from "@/misc/util/sidebarSections";
import { useDisplay } from "vuetify";
import WoofArfDialog from "./WoofArfDialog.vue";
import LocalSmartFoldersNav from "./LocalSmartFoldersNav.vue";
import { buildFederatedShareHref } from "@/misc/util/federatedShareLink";

/** Federated-only: exact tags woof + arf (any order, case-insensitive). */
const isWoofArfEasterEgg = (tags: readonly string[]): boolean => {
  if (tags.length !== 2) return false;
  const normalized = new Set(tags.map((t) => t.toLowerCase()));
  return normalized.size === 2 && normalized.has("woof") && normalized.has("arf");
};

const { mdAndDown } = useDisplay();

const account = useAccountStore();
const blacklist = useBlacklistStore();
const postsStore = usePostsStore();
const compactToolbarActions = computed(
  () => postsStore.alwaysCollapseToolbar || mdAndDown.value,
);
const siteMode = useSiteModeStore();
const snackbar = useSnackbarStore();
const downloads = useDownloadJobsStore();
const tipQueue = useTipQueueStore();
const main = useMainStore();
const unifiedSidebarChildren = computed(() =>
  siteMode.unifiedFeedSource === "following"
    ? UNIFIED_CHILD_MODES.filter((mode) => modeSupportsFollowing(mode))
    : UNIFIED_CHILD_MODES,
);
const unifiedSitesOpen = ref(readSidebarSectionOpen("unified-sites", false));
const tagsOpen = ref(readSidebarSectionOpen("tags-on-page", true));
const toggleUnifiedSitesOpen = () => {
  unifiedSitesOpen.value = !unifiedSitesOpen.value;
  writeSidebarSectionOpen("unified-sites", unifiedSitesOpen.value);
};
const toggleTagsOpen = () => {
  tagsOpen.value = !tagsOpen.value;
  writeSidebarSectionOpen("tags-on-page", tagsOpen.value);
};
const unifiedSitesSummary = computed(() => {
  const children = unifiedSidebarChildren.value;
  const enabled = children.filter((child) => siteMode.unifiedSites[child]).length;
  return `${enabled}/${children.length} sites`;
});
const videoSidebarChildren = VIDEO_CHILD_MODES;
const videoSitesOpen = ref(readSidebarSectionOpen("video-sites", true));
const toggleVideoSitesOpen = () => {
  videoSitesOpen.value = !videoSitesOpen.value;
  writeSidebarSectionOpen("video-sites", videoSitesOpen.value);
};
const videoSitesSummary = computed(() => {
  const enabled = videoSidebarChildren.filter((child) => siteMode.videoSites[child]).length;
  return `${enabled}/${videoSidebarChildren.length} sites`;
});
const onUnifiedFeedSource = (value: unknown) => {
  if (value === "search" || value === "following") {
    siteMode.setUnifiedFeedSource(value as UnifiedFeedSource);
  }
};

const copyFederatedShareLink = async () => {
  const raw = route.query.tags;
  const tagsQuery =
    typeof raw === "string"
      ? raw
      : Array.isArray(raw)
        ? raw.map(String).join(" ")
        : tags.value.join(" ");
  const page = Number(route.query.page) || 0;
  const url = buildFederatedShareHref(router, {
    sites: { ...siteMode.unifiedSites },
    feedSource: siteMode.unifiedFeedSource,
    includeTailspaceComics: siteMode.unifiedIncludeTailspaceComics,
    layout: {
      feedLayout: postsStore.feedLayout,
      fullWidthFeed: postsStore.fullWidthFeed,
      compactCards: postsStore.compactCards,
    },
    tagsQuery,
    page: page > 1 ? page : undefined,
  });
  try {
    await navigator.clipboard.writeText(url);
    snackbar.addMessage("Federated link copied");
  } catch {
    snackbar.addMessage("Could not copy link");
  }
};

const { open: followingTipOpen, tryOpenOnEdge: tryFollowingTip } = useTipOpen(
  TIP_IDS.federatedFollowing,
);
const { open: localTipOpen, tryOpenOnEdge: tryLocalTip } = useTipOpen(
  TIP_IDS.localMode,
);
const { open: remuxTipOpen, tryOpen: tryRemuxTip } = useTipOpen(
  TIP_IDS.remuxLocal,
);
provide("tryRemuxTip", tryRemuxTip);
const woofArfOpen = ref(false);

watch(
  () => siteMode.unifiedFeedSource === "following",
  tryFollowingTip,
);
watch(() => siteMode.isLocal, tryLocalTip);
const localEmptyMessage = ref(localStatusMessage("no-folder"));
const restorePath = ref<string | null>(null);
const restoreFolderKey = ref<string | null>(null);
const restoreVideoTime = ref<number | undefined>(undefined);
const bulkSaving = ref(false);
const searchSaving = ref(false);
const bulkRemuxing = ref(false);
const bulkFluffleTagging = ref(false);
let searchSaveAbort: AbortController | null = null;
let remuxAbort: AbortController | null = null;
let fluffleTagAbort: AbortController | null = null;
const { tags, addTag, removeTag, updateQuery, query, setTags } =
  useRouterTagManager();
const feedSeenKey = computed(
  () =>
    feedSeenKeyFor({
      mode: siteMode.activeMode,
      tags: tags.value,
      unifiedFeedSource: siteMode.unifiedFeedSource,
    }) || "",
);
const urlStore = useUrlStore();
const route = useRoute();
const router = useRouter();

const { removeRouterQuery, updateRouterQuery } = useRouterQueryHelpers();

/** Dedupe 40-tag truncation snackbar — once per distinct search query. */
const lastTagTruncationKey = ref("");

const {
  loadPreviousPage,
  loadNextPage,
  visiblePosts: posts,
  clearPosts,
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
  hasPrevious,
  hasPreviousFullscreenPost,
  hasNextFullscreenPost,
  upsertPost,
} = usePostListManager({
  getSavedPageNumber() {
    return Number(route.query.page) || 0;
  },
  savePageNumber(page) {
    if (page === 1 || !page) {
      void removeRouterQuery(["page"]);
    } else {
      void updateRouterQuery({
        page: String(page),
      });
    }
  },
  async loadPosts(page) {
    if (siteMode.isLocal) {
      const result = await getLocalPostsPage(
        page,
        toRaw(postsStore.postListFetchLimit),
        toRaw(tags.value),
        page <= 1,
      );
      localEmptyMessage.value =
        localStatusMessage(result.status) || "No matching local files.";
      if (page <= 1) {
        const denied = getLastScanDeniedLabels();
        if (denied.length && result.status !== "denied") {
          snackbar.addMessage(
            `Skipped Local folder${denied.length > 1 ? "s" : ""} without access: ${denied.join(", ")}`,
          );
        }
      }
      return result.posts;
    }
    // e621/e6ai only — hide-mode blacklist is folded into the 40-tag API cap (M9).
    // Unified must NOT use this path: child queries are prepared separately and
    // origin blacklists are applied per child / stamped client-side (FEATURES 8.3).
    if (
      page <= 1 &&
      !siteMode.isFurbooru &&
      !siteMode.isInkbunny &&
      !siteMode.isFurAffinity &&
      !siteMode.isWeasyl &&
      !siteMode.isItaku &&
      !siteMode.isSofurry &&
      !siteMode.isVideo &&
      !siteMode.isTailspace &&
      !siteMode.isNews &&
      !siteMode.isUnified
    ) {
      const built = buildTagQuery(
        toRaw(blacklist.mode),
        toRaw(blacklist.tags),
        toRaw(tags.value),
      );
      if (built.truncated) {
        const key = `${built.total}:${toRaw(tags.value).join(" ")}`;
        if (key !== lastTagTruncationKey.value) {
          lastTagTruncationKey.value = key;
          snackbar.addMessage(
            tagQueryTruncationMessage(built.total, built.limit),
          );
        }
      }
    }
    const service = await getApiService();
    const result = await service.getPosts(toRaw({
      limit: toRaw(postsStore.postListFetchLimit),
      page,
      tags: toRaw(tags.value),
      blacklist: toRaw(blacklist.tags),
      blacklistMode: toRaw(blacklist.mode),
      auth: toRaw(account.auth),
      userId: toRaw(account.userId),
      baseUrl: toRaw(urlStore.e621Url),
      mode: toRaw(siteMode.activeMode),
      sfwOnly: toRaw(postsStore.sfwOnly),
      unified: siteMode.isUnified
        ? buildUnifiedFetchArgs(main.$state)
        : undefined,
      video: siteMode.isVideo
        ? buildVideoFetchArgs(main.$state)
        : undefined,
    }));
    for (const warning of result.warnings || []) {
      snackbar.addMessage(warning);
    }
    return result.posts;
  },
});

const shortcutService = useShortcutService();
const onNextFullscreenPost = async (opts?: {
  skipDocuments?: boolean;
  audioOnly?: boolean;
}) => {
  const moved = await openNextFullscreenPost(opts);
  // Slideshow asked to skip stories/PDFs but nothing else remained.
  if (opts?.skipDocuments && !moved) {
    shortcutService.emitter.emit("fullscreenSlideshowStop");
  }
};

const openDuplicateOrigin = async (dup: { originMode: string; id: number }) => {
  if (!siteMode.isUnified) return;
  try {
    const api = await getApiService();
    const unified = buildUnifiedFetchArgs(main.$state);
    const { posts: fetched, warnings } = await api.getPostsByIds({
      entries: [
        {
          originMode: dup.originMode as SavedPostOrigin,
          id: dup.id,
          savedAt: Date.now(),
        },
      ],
      children: unified.children,
      sharedBlacklist: unified.sharedBlacklist,
    });
    for (const w of warnings || []) snackbar.addMessage(w);
    const post = fetched[0];
    if (!post) {
      snackbar.addMessage(
        `Could not open ${unifiedChildLabel(dup.originMode as SiteMode)} #${dup.id}`,
      );
      return;
    }
    upsertPost(post);
    await openFullscreenPost({
      postId: post.id,
      originMode: post.__meta.originMode,
    });
  } catch (err: unknown) {
    snackbar.addMessage(err instanceof Error ? err.message : String(err));
  }
};

const startAudioQueue = async () => {
  const list = posts.value;
  const currentKey = fullscreenPost.value
    ? postFeedKey(fullscreenPost.value)
    : null;
  const startIdx = currentKey
    ? list.findIndex((p) => postFeedKey(p) === currentKey)
    : -1;
  const from = startIdx >= 0 ? startIdx : 0;
  const isPlayableAudio = (p: (typeof list)[number]) =>
    !!p.file.url && isAudioExt(p.file.ext) && !p.__meta.isBlacklisted;
  let target =
    list.slice(from).find(isPlayableAudio) || list.find(isPlayableAudio);
  if (!target) {
    snackbar.addMessage("No audio in the current results");
    return;
  }
  setAudioQueueActive(true);
  if (
    fullscreenPost.value &&
    postFeedKey(fullscreenPost.value) === postFeedKey(target)
  ) {
    snackbar.addMessage("Audio queue on — next track when this ends");
    return;
  }
  await openFullscreenPost({
    postId: target.id,
    originMode: target.__meta.originMode,
  });
  setAudioQueueActive(true);
  snackbar.addMessage("Audio queue on");
};

const reloadLocal = () => {
  invalidateLocalMediaIndex();
  revokeLocalBlobUrls();
  restorePath.value = null;
  restoreFolderKey.value = null;
  restoreVideoTime.value = undefined;
  clearPosts();
  loadNextPage();
};

const onRestored = () => {
  restorePath.value = null;
  restoreFolderKey.value = null;
  restoreVideoTime.value = undefined;
};

const bulkSaveVisible = async () => {
  if (siteMode.isLocal || bulkSaving.value || searchSaving.value) return;
  bulkSaving.value = true;
  try {
    await savePostsLocally(posts.value, { concurrency: 2 });
  } finally {
    bulkSaving.value = false;
  }
};

const toggleBulkRemux = async () => {
  if (!siteMode.isLocal) return;
  if (bulkRemuxing.value) {
    remuxAbort?.abort();
    return;
  }
  tryRemuxTip();
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    snackbar.addMessage(
      "Remux needs a network connection the first time (ffmpeg core). Remux jobs are not added to the offline save queue.",
    );
    return;
  }
  bulkRemuxing.value = true;
  remuxAbort = new AbortController();
  downloads.beginRemux("Remuxing unplayable local files…", remuxAbort);
  let lastLabel = "";
  try {
    const result = await remuxUnplayableLocal({
      tags: toRaw(tags.value),
      signal: remuxAbort.signal,
      onProgress: (p) => {
        const name = p.path.split("/").pop() || p.path;
        const label = `Remux ${p.index + 1}/${p.total}: ${name}`;
        downloads.updateRemuxLabel(label);
        if (label !== lastLabel) {
          lastLabel = label;
          snackbar.addMessage(label);
        }
      },
    });
    if (!result.done && !result.failed && !result.aborted) {
      snackbar.addMessage("No unplayable videos in this Local filter");
      downloads.endRemux();
    } else {
      const parts = [`${result.done} remuxed`];
      if (result.failed) parts.push(`${result.failed} failed`);
      if (result.aborted) parts.push("cancelled");
      const summary = parts.join(", ");
      snackbar.addMessage(summary);
      downloads.endRemux(summary);
      if (result.done) reloadLocal();
    }
  } catch (err) {
    snackbar.addMessage(
      err instanceof Error ? err.message : "Bulk remux failed",
    );
    downloads.endRemux();
  } finally {
    bulkRemuxing.value = false;
    remuxAbort = null;
  }
};

const toggleBulkFluffleTags = async () => {
  if (!siteMode.isLocal) return;
  if (bulkFluffleTagging.value) {
    fluffleTagAbort?.abort();
    return;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    snackbar.addMessage("Fluffle tag needs a network connection");
    return;
  }
  bulkFluffleTagging.value = true;
  fluffleTagAbort = new AbortController();
  let lastLabel = "";
  try {
    const result = await tagUntaggedLocalViaFluffle({
      posts: posts.value,
      signal: fluffleTagAbort.signal,
      onProgress: (p) => {
        const name = p.path.split("/").pop() || p.path;
        const label = `Fluffle tag ${p.index}/${p.total}: ${name}`;
        if (label !== lastLabel) {
          lastLabel = label;
          snackbar.addMessage(label);
        }
      },
    });
    if (
      !result.tagged &&
      !result.failed &&
      !result.skipped &&
      !result.aborted
    ) {
      snackbar.addMessage("No untagged stills in this Local page");
    } else {
      const parts: string[] = [];
      if (result.tagged) parts.push(`${result.tagged} tagged`);
      if (result.skipped) parts.push(`${result.skipped} no match`);
      if (result.failed) parts.push(`${result.failed} failed`);
      if (result.aborted) parts.push("cancelled");
      snackbar.addMessage(parts.join(", ") || "Done");
      if (result.tagged) reloadLocal();
    }
  } catch (err) {
    snackbar.addMessage(
      err instanceof Error ? err.message : "Fluffle tag failed",
    );
  } finally {
    bulkFluffleTagging.value = false;
    fluffleTagAbort = null;
  }
};

const toggleSaveSearch = async () => {
  if (siteMode.isLocal || bulkSaving.value) return;
  if (searchSaving.value) {
    searchSaveAbort?.abort();
    return;
  }
  searchSaving.value = true;
  searchSaveAbort = new AbortController();
  const signal = searchSaveAbort.signal;
  const tagsSnapshot = toRaw(tags.value);
  try {
    await saveSearchLocally(
      async (page) => {
        const service = await getApiService();
        const { posts } = await service.getPosts(
          toRaw({
            limit: toRaw(postsStore.postListFetchLimit),
            page,
            tags: tagsSnapshot,
            blacklist: toRaw(blacklist.tags),
            blacklistMode: toRaw(blacklist.mode),
            auth: toRaw(account.auth),
            userId: toRaw(account.userId),
            baseUrl: toRaw(urlStore.e621Url),
            mode: toRaw(siteMode.activeMode),
            sfwOnly: toRaw(postsStore.sfwOnly),
            unified: siteMode.isUnified
              ? buildUnifiedFetchArgs(main.$state)
              : undefined,
            video: siteMode.isVideo
              ? buildVideoFetchArgs(main.$state)
              : undefined,
            mergeSlot: "side",
          }),
        );
        return posts;
      },
      { concurrency: 2, signal },
    );
  } finally {
    searchSaving.value = false;
    searchSaveAbort = null;
  }
};

const loadLocalWithResume = async () => {
  const pendingFocus = takePendingLocalFocusPath();
  const target = pendingFocus
    ? await findLocalPathTarget(
        pendingFocus,
        toRaw(tags.value),
        toRaw(postsStore.postListFetchLimit),
      )
    : await findLocalResumeTarget(
        toRaw(tags.value),
        toRaw(postsStore.postListFetchLimit),
      );
  const matchesTarget = (post: { __meta?: { localPath?: string; localFolderKey?: string } }) =>
    !!target &&
    post.__meta?.localPath === target.path &&
    (!("folderKey" in target) ||
      !target.folderKey ||
      post.__meta?.localFolderKey === target.folderKey);
  const pagesToLoad = target ? Math.max(target.page, 1) : 1;
  for (let i = 0; i < pagesToLoad; i++) {
    await loadNextPage();
    if (target && posts.value.some(matchesTarget)) {
      break;
    }
  }
  if (target && posts.value.some(matchesTarget)) {
    restorePath.value = target.path;
    restoreFolderKey.value =
      "folderKey" in target ? target.folderKey || null : null;
    restoreVideoTime.value =
      pendingFocus || !("videoTime" in target)
        ? undefined
        : (target as { videoTime?: number }).videoTime;
  }
};

const GO_TO_TOP_SHOW_PX = 200;
const GO_TO_TOP_PAD = 12;
const goToTopVisible = ref(false);
const goToTopNarrow = ref(false);
/** Visual-viewport insets (layout CSS px) so the FAB stays in the visible area. */
const goToTopInsets = ref({ bottom: 0, right: 0 });

const documentScrollTop = () =>
  document.scrollingElement?.scrollTop ?? window.scrollY ?? 0;

const updateGoToTopVisibility = () => {
  const overlayOpen = !!fullscreenPost.value || !!detailsPost.value;
  goToTopVisible.value =
    !overlayOpen && documentScrollTop() > GO_TO_TOP_SHOW_PX;
};

const syncGoToTopViewport = () => {
  const vv = window.visualViewport;
  if (!vv) {
    goToTopInsets.value = { bottom: 0, right: 0 };
    goToTopNarrow.value = window.innerWidth < 600;
    return;
  }
  goToTopInsets.value = {
    bottom: Math.max(0, window.innerHeight - vv.offsetTop - vv.height),
    right: Math.max(0, window.innerWidth - vv.offsetLeft - vv.width),
  };
  goToTopNarrow.value = vv.width < 600;
};

const goToTopStyle = computed(() => {
  const tipClear = tipQueue.hasActive ? tipQueue.activeHeight : 0;
  return {
    bottom: `calc(${goToTopInsets.value.bottom}px + max(${GO_TO_TOP_PAD}px, env(safe-area-inset-bottom, 0px)) + ${tipClear}px)`,
    // Bottom-right: floating sidebar overlays the left edge, so left anchoring
    // put the control on top of Sites in this search.
    right: `calc(${goToTopInsets.value.right}px + max(${GO_TO_TOP_PAD}px, env(safe-area-inset-right, 0px)))`,
  };
});

const scrollPostsToTop = () => {
  const behavior = prefersReducedMotion() ? "auto" : "smooth";
  const el = document.scrollingElement;
  if (el && typeof el.scrollTo === "function") {
    el.scrollTo({ top: 0, behavior });
  } else {
    window.scrollTo({ top: 0, behavior });
  }
};

const attachGoToTopListeners = () => {
  window.addEventListener("scroll", updateGoToTopVisibility, { passive: true });
  window.addEventListener("resize", syncGoToTopViewport);
  window.addEventListener("orientationchange", syncGoToTopViewport);
  window.visualViewport?.addEventListener("resize", syncGoToTopViewport);
  window.visualViewport?.addEventListener("scroll", syncGoToTopViewport);
  syncGoToTopViewport();
  updateGoToTopVisibility();
};

const detachGoToTopListeners = () => {
  window.removeEventListener("scroll", updateGoToTopVisibility);
  window.removeEventListener("resize", syncGoToTopViewport);
  window.removeEventListener("orientationchange", syncGoToTopViewport);
  window.visualViewport?.removeEventListener("resize", syncGoToTopViewport);
  window.visualViewport?.removeEventListener("scroll", syncGoToTopViewport);
};

watch([fullscreenPost, detailsPost], updateGoToTopVisibility);

onMounted(() => {
  attachGoToTopListeners();
  if (siteMode.isLocal) {
    void loadLocalWithResume();
  } else {
    loadNextPage();
  }
});

const { historyEntries, addHistoryEntry, removeHistoryEntry } =
  useHistory();

const suggestedTags = ref<ITag[]>([]);
const suggestTags = async () => {
  const settingsSuggestedTagsCount = postsStore.sidebarSuggestionLimit;
  if (!posts.value.length) {
    suggestedTags.value = [];
    return;
  }
  if (siteMode.isLocal) {
    const counts = new Map<string, ITag>();
    for (const post of posts.value) {
      for (const [category, names] of Object.entries(post.tags)) {
        if (!Array.isArray(names)) continue;
        for (const name of names) {
          const key = `${category}:${name}`;
          const prev = counts.get(key);
          if (prev) {
            prev.post_count = (prev.post_count || 0) + 1;
          } else {
            counts.set(key, { name, category, post_count: 1 });
          }
        }
      }
    }
    suggestedTags.value = [...counts.values()]
      .sort((a, b) => (b.post_count || 0) - (a.post_count || 0))
      .slice(0, settingsSuggestedTagsCount);
    return;
  }
  const service = await getAnalyzeService();
  const occurences = await service.getTagOccurrences(JSON.parse(JSON.stringify(posts.value))); // TODO: no json
  // TODO: handle slicing and mapping in worker
  suggestedTags.value = occurences.sorted
    .slice(0, settingsSuggestedTagsCount)
    .map(
      (t) =>
      ({
        name: t.name,
        category: t.category,
        post_count: t.count,
      } as ITag),
    );
};

const onSearchClick = debounce(async () => {
  // Federated-only easter egg: exact tags woof + arf → YouTube, no search.
  if (siteMode.isUnified && isWoofArfEasterEgg(tags.value)) {
    setTags([]);
    updateQuery();
    clearPosts();
    await removeRouterQuery(["page"]);
    woofArfOpen.value = true;
    return;
  }
  // Clear before awaiting router so an in-flight page load cannot keep
  // appending the previous query's posts across the yield.
  if (siteMode.isLocal) {
    invalidateLocalMediaIndex();
    revokeLocalBlobUrls();
    restorePath.value = null;
    restoreFolderKey.value = null;
    restoreVideoTime.value = undefined;
  }
  clearPosts();
  await removeRouterQuery(["page"]);
  loadNextPage();
}, 50);

onBeforeUnmount(() => {
  detachGoToTopListeners();
  onSearchClick.cancel();
  searchSaveAbort?.abort();
  remuxAbort?.abort();
  revokeLocalBlobUrls();
});

watch(
  query,
  (cur, prev) => {
    if (!isEqual(cur, prev)) {
      onSearchClick();
    }
  },
  { immediate: false },
);

const sfwTagMode = (): SfwTagMode => {
  if (siteMode.isFurbooru) return "furbooru";
  if (siteMode.isFurAffinity) return "furaffinity";
  if (
    siteMode.isInkbunny ||
    siteMode.isWeasyl ||
    siteMode.isItaku ||
    siteMode.isSofurry ||
    siteMode.isVideo ||
    siteMode.isLocal ||
    siteMode.isTailspace ||
    siteMode.isU18chan ||
    siteMode.isNews
  ) {
    return "none";
  }
  // e621 / e6ai / Federated (rating:safe remaps per child in worker)
  return "e621";
};

watch(
  () => postsStore.sfwOnly,
  (on) => {
    if (!on) {
      // Turning off: drop injected safe markers and reload (Layer B stops injecting).
      const next = removeSfwTagOverride([...tags.value], sfwTagMode());
      if (!isEqual(next, [...tags.value])) {
        setTags(next);
        updateQuery();
      } else {
        onSearchClick();
      }
      return;
    }
    const next =
      sfwTagMode() === "none"
        ? stripConflictingRatingTags([...tags.value])
        : applySfwTagOverride([...tags.value], sfwTagMode());
    if (!isEqual(next, [...tags.value])) {
      setTags(next);
      updateQuery();
    } else {
      onSearchClick();
    }
  },
);

// Manual rating:safe / rating:s trips SFW (e621 / e6ai / Furbooru / FA / Federated).
// Removing the tag does not turn SFW off. Turning SFW off strips the injected
// markers so the trip watcher does not immediately re-enable.
watch(
  tags,
  (next, prev) => {
    if (postsStore.sfwOnly) return;
    if (sfwTagMode() === "none") return;
    if (!tagsIncludeSfwSafeRating(next)) return;
    if (prev && tagsIncludeSfwSafeRating(prev)) return;
    // First run mirrors route query on load — don't override persisted SFW off.
    if (!prev) return;
    postsStore.sfwOnly = true;
  },
  { immediate: true },
);

// Browser back/forward (or typed ?page=) must reload — tags-only watch misses this.
// Skip when the URL page already sits inside the in-memory window (own savePageNumber).
watch(
  () => Number(route.query.page) || 0,
  (rawPage) => {
    const target = rawPage > 0 ? rawPage : 1;
    if (posts.value.length) {
      const first = posts.value[0].__meta.pageNumber;
      const last = posts.value[posts.value.length - 1].__meta.pageNumber;
      if (target >= first && target <= last) return;
    }
    onSearchClick.cancel();
    if (siteMode.isLocal) {
      invalidateLocalMediaIndex();
      revokeLocalBlobUrls();
      restorePath.value = null;
      restoreFolderKey.value = null;
      restoreVideoTime.value = undefined;
    }
    clearPosts();
    void loadNextPage();
  },
);

// When the user switches site mode from the nav drawer, router.push to the
// same blank /posts route is a no-op.  Watch the store signal so we always
// reload posts after a mode change regardless of route state.
// Skip Tailspace / Flayrah: dedicated chrome, not this page (C3).
// Do not go through onSearchClick's debounce — clear immediately so the
// previous site's feed cannot linger across the 50ms wait / router await.
watch(
  () => siteMode.modeChangeCount,
  async (count) => {
    if (siteMode.isTailspace || siteMode.isU18chan || siteMode.isNews) return;
    onSearchClick.cancel();
    if (siteMode.isLocal) {
      invalidateLocalMediaIndex();
      revokeLocalBlobUrls();
      restorePath.value = null;
      restoreFolderKey.value = null;
      restoreVideoTime.value = undefined;
    }
    clearPosts();
    await removeRouterQuery(["page"]);
    if (siteMode.isTailspace || siteMode.isU18chan || siteMode.isNews) return;
    if (count !== siteMode.modeChangeCount) return;
    if (siteMode.isLocal) {
      await loadLocalWithResume();
    } else {
      loadNextPage();
    }
  },
);

const activeOrder = computed(
  () => tags.value.find((tag) => tag.startsWith("order:")) || null,
);

const applyOrder = (orderTag: string) => {
  const withoutOrder = tags.value.filter((tag) => !tag.startsWith("order:"));
  if (orderTag === "order:newest") {
    setTags(withoutOrder);
  } else {
    setTags(
      activeOrder.value === orderTag ? withoutOrder : [...withoutOrder, orderTag],
    );
  }
  updateQuery();
};

const hasTypeTag = (typeTag: string) =>
  tags.value.some((tag) => tag.toLowerCase() === typeTag);

const toggleTypeTag = (typeTag: string) => {
  if (typeTag === "type:favorited") {
    const without = tags.value.filter(
      (tag) => tag.toLowerCase() !== "type:favorited",
    );
    setTags(hasTypeTag(typeTag) ? without : [...without, typeTag]);
  } else {
    const withoutMedia = tags.value.filter(
      (tag) =>
        tag.toLowerCase() !== "type:video" &&
        tag.toLowerCase() !== "type:still" &&
        tag.toLowerCase() !== "type:audio",
    );
    setTags(hasTypeTag(typeTag) ? withoutMedia : [...withoutMedia, typeTag]);
  }
  updateQuery();
};

type ToolbarAction = {
  key: string;
  label: string;
  icon: string;
  active?: boolean;
  error?: boolean;
  loading?: boolean;
  disabled?: boolean;
  title?: string;
  run: () => void;
};

const toolbarActions = computed((): ToolbarAction[] => {
  const unified = (
    kind: UnifiedOrderKind,
    orderTag: string,
    label: string,
    icon: string,
  ): ToolbarAction => {
    const support = orderSupport(siteMode.activeMode, kind, tags.value);
    return {
      key: kind,
      label,
      icon,
      active: support.supported && activeOrder.value === orderTag,
      disabled: !support.supported,
      title: support.reason || label,
      run: support.supported ? () => applyOrder(orderTag) : () => {},
    };
  };

  const actions: ToolbarAction[] = [
    unified("score", "order:score", "Score", "mdi-arrow-up-bold"),
    unified("favs", "order:favcount", "Favs", "mdi-heart"),
    unified("random", "order:random", "Random", "mdi-dice-multiple"),
  ];
  if (siteMode.isInkbunny || siteMode.isFurAffinity) {
    actions.push({
      key: "newest",
      label: "Newest",
      icon: "mdi-clock-outline",
      active: activeOrder.value === "order:newest",
      title: "Newest",
      run: () => applyOrder("order:newest"),
    });
  }
  const musicCapable =
    siteMode.isLocal ||
    siteMode.isFurAffinity ||
    siteMode.isInkbunny ||
    siteMode.isWeasyl ||
    siteMode.isSofurry ||
    siteMode.isUnified;
  if (siteMode.isLocal) {
    actions.push(
      {
        key: "newest",
        label: "Newest",
        icon: "mdi-clock-outline",
        active: !activeOrder.value || activeOrder.value === "order:newest",
        title: "Newest",
        run: () => applyOrder("order:newest"),
      },
      {
        key: "name",
        label: "Name",
        icon: "mdi-sort-alphabetical-ascending",
        active: activeOrder.value === "order:name",
        title: "Name",
        run: () => applyOrder("order:name"),
      },
      {
        key: "size",
        label: "Size",
        icon: "mdi-file-outline",
        active: activeOrder.value === "order:filesize",
        title: "Size",
        run: () => applyOrder("order:filesize"),
      },
      {
        key: "video",
        label: "Video",
        icon: "mdi-video",
        active: hasTypeTag("type:video"),
        title: "Video",
        run: () => toggleTypeTag("type:video"),
      },
      {
        key: "stills",
        label: "Stills",
        icon: "mdi-image",
        active: hasTypeTag("type:still"),
        title: "Stills",
        run: () => toggleTypeTag("type:still"),
      },
      {
        key: "audio",
        label: "Audio",
        icon: "mdi-music",
        active: hasTypeTag("type:audio"),
        title: "Audio",
        run: () => toggleTypeTag("type:audio"),
      },
      {
        key: "audio-queue",
        label: audioQueueActive.value ? "Queue on" : "Queue",
        icon: "mdi-playlist-play",
        active: audioQueueActive.value,
        title:
          "Play audio hits in order — skips non-audio in fullscreen until you close it",
        run: () => {
          void startAudioQueue();
        },
      },
      {
        key: "duration",
        label: "Duration",
        icon: "mdi-timer-outline",
        active: activeOrder.value === "order:duration",
        title: "Duration",
        run: () => applyOrder("order:duration"),
      },
      {
        key: "local-favs",
        label: "Favorited",
        icon: "mdi-star",
        active: hasTypeTag("type:favorited"),
        title: "Favorited",
        run: () => toggleTypeTag("type:favorited"),
      },
      {
        key: "remux-unplayable",
        label: bulkRemuxing.value ? "Cancel remux" : "Remux unplayable",
        icon: "mdi-cog-transfer",
        loading: bulkRemuxing.value,
        active: bulkRemuxing.value,
        error: bulkRemuxing.value,
        title:
          "Remux unplayable videos in the current Local filter to MP4 (not queued offline; ffmpeg may need network on first use)",
        run: () => {
          void toggleBulkRemux();
        },
      },
      {
        key: "fluffle-tag",
        label: bulkFluffleTagging.value ? "Cancel Fluffle tag" : "Fluffle tag",
        icon: "mdi-tag-multiple",
        loading: bulkFluffleTagging.value,
        active: bulkFluffleTagging.value,
        error: bulkFluffleTagging.value,
        title:
          "Match untagged stills on this Local page via Fluffle and write tags into .me621-tags.json (e621/e6ai when exact; else artist names; ≤4 MiB)",
        run: () => {
          void toggleBulkFluffleTags();
        },
      },
    );
  } else if (musicCapable) {
    actions.push(
      {
        key: "audio",
        label: "Audio",
        icon: "mdi-music",
        active: hasTypeTag("type:audio"),
        title: "Audio",
        run: () => toggleTypeTag("type:audio"),
      },
      {
        key: "audio-queue",
        label: audioQueueActive.value ? "Queue on" : "Queue",
        icon: "mdi-playlist-play",
        active: audioQueueActive.value,
        title:
          "Play audio hits in order — skips non-audio in fullscreen until you close it",
        run: () => {
          void startAudioQueue();
        },
      },
    );
  }
  if (!siteMode.isLocal) {
    actions.push(
      {
        key: "save-visible",
        label: "Save visible",
        icon: "mdi-download-multiple",
        loading: bulkSaving.value,
        disabled: !posts.value.length || bulkSaving.value || searchSaving.value,
        title: "Save visible",
        run: () => {
          void bulkSaveVisible();
        },
      },
      {
        key: "save-search",
        label: searchSaving.value ? "Cancel save" : "Save search",
        icon: "mdi-cloud-download",
        active: searchSaving.value,
        error: searchSaving.value,
        disabled: bulkSaving.value,
        title: searchSaving.value ? "Cancel save" : "Save search",
        run: () => {
          void toggleSaveSearch();
        },
      },
    );
  }
  return actions;
});

const onHistoryEntryClick = (entry: string[]) => {
  setTags(entry);
  updateQuery();
};

watch(
  () => posts.value.map((p) => p.id).join(","),
  () => {
    console.log("posts changed", posts.value.length);
    addHistoryEntry(tags.value);
    suggestTags();
  },
);

</script>

<style scoped>
.posts-toolbar {
  display: flex;
  align-items: center;
  flex-grow: 999;
  min-width: 0;
  gap: 2px;
}
.posts-toolbar-search {
  flex: 1 1 auto;
  min-width: 0;
}
.sidebar-section-header {
  cursor: pointer;
  user-select: none;
}
.unified-sidebar__label {
  margin-bottom: 4px;
  min-height: auto;
}
.unified-sidebar__source {
  min-height: auto;
}
.unified-sidebar__sites-header {
  margin-top: 8px;
}
.unified-sidebar__presets {
  min-height: auto;
}
.unified-sidebar__presets :deep(.v-list-item__content) {
  overflow: visible;
}
.posts-go-to-top {
  position: fixed;
  z-index: 2300;
  min-width: 44px;
  min-height: 44px;
}
</style>
