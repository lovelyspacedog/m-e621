<template>
  <div>
    <portal to="toolbar">
      <div class="saved-toolbar">
        <div class="text-subtitle-1 font-weight-medium">Saved posts</div>
        <v-spacer />
        <v-btn
          size="small"
          variant="text"
          :loading="loading"
          :disabled="loading"
          title="Refresh"
          @click="reload"
        >
          <v-icon start>mdi-refresh</v-icon>
          Refresh
        </v-btn>
      </div>
    </portal>

    <portal to="sidebar-suggestions">
      <feed-layout-menu />
      <v-list class="pa-0 mt-2" density="compact">
        <v-list-subheader class="text-overline">Collections</v-list-subheader>
        <v-list-item
          :active="activeCollectionId == null"
          rounded="lg"
          @click="selectCollection(null)"
        >
          <v-list-item-title>All saved</v-list-item-title>
          <template #append>
            <span class="text-caption text-medium-emphasis">{{ savedPosts.count }}</span>
          </template>
        </v-list-item>
        <v-list-item
          v-for="col in savedPosts.collections"
          :key="col.id"
          :active="activeCollectionId === col.id"
          rounded="lg"
          @click="selectCollection(col.id)"
        >
          <v-list-item-title>{{ col.name }}</v-list-item-title>
          <template #append>
            <span class="text-caption text-medium-emphasis mr-1">{{ col.postKeys.length }}</span>
            <v-menu location="bottom end">
              <template #activator="{ props: menuProps }">
                <v-btn
                  icon
                  size="x-small"
                  variant="text"
                  aria-label="Collection actions"
                  v-bind="menuProps"
                  @click.prevent.stop
                >
                  <v-icon size="small">mdi-dots-vertical</v-icon>
                </v-btn>
              </template>
              <v-list density="compact">
                <v-list-item @click="openEditMembership(col.id)">
                  <template #prepend>
                    <v-icon>mdi-playlist-edit</v-icon>
                  </template>
                  <v-list-item-title>Edit posts</v-list-item-title>
                </v-list-item>
                <v-list-item @click="promptRename(col.id, col.name)">
                  <template #prepend>
                    <v-icon>mdi-pencil</v-icon>
                  </template>
                  <v-list-item-title>Rename</v-list-item-title>
                </v-list-item>
                <v-list-item @click="confirmDelete(col.id, col.name)">
                  <template #prepend>
                    <v-icon>mdi-delete</v-icon>
                  </template>
                  <v-list-item-title>Delete</v-list-item-title>
                </v-list-item>
              </v-list>
            </v-menu>
          </template>
        </v-list-item>
        <v-list-item rounded="lg" @click="promptCreate">
          <template #prepend>
            <v-icon size="small">mdi-plus</v-icon>
          </template>
          <v-list-item-title class="text-medium-emphasis">New collection</v-list-item-title>
        </v-list-item>
      </v-list>
    </portal>

    <div
      v-if="siteMode.isU18chan && !loading && u18chanSaved.length"
      class="u18-saved-grid pa-4"
    >
      <div v-for="entry in u18chanSaved" :key="savedPosts.savedEntryFeedKey(entry)" class="u18-saved-card-wrap">
        <router-link
          class="u18-saved-card"
          :to="{
            name: 'U18chanThread',
            params: {
              board: entry.u18chanIndexBoard || 'ifur',
              id: String(entry.id),
            },
            query: { live: entry.u18chanLiveBoard || 'fur' },
          }"
        >
          <div class="u18-saved-thumb">
            <img
              v-if="entry.u18chanThumbUrl"
              :src="u18Media(entry.u18chanThumbUrl)"
              :alt="entry.u18chanSubject || 'Thread'"
              loading="lazy"
            />
            <v-icon v-else size="40" color="medium-emphasis">mdi-image-off</v-icon>
          </div>
          <div class="u18-saved-title">
            {{ entry.u18chanSubject || `Thread ${entry.id}` }}
          </div>
          <div class="text-caption text-medium-emphasis">
            /{{ entry.u18chanLiveBoard || "?" }}/
          </div>
        </router-link>
        <v-btn
          class="u18-saved-remove"
          icon
          size="x-small"
          variant="tonal"
          title="Remove bookmark"
          aria-label="Remove bookmark"
          @click.prevent="removeU18(entry)"
        >
          <v-icon size="18">mdi-bookmark-off</v-icon>
        </v-btn>
      </div>
    </div>

    <v-container
      v-else-if="siteMode.isU18chan && !loading && !u18chanSaved.length"
      class="text-center py-12"
    >
      <v-icon size="64" class="mb-4" color="medium-emphasis">mdi-bookmark-outline</v-icon>
      <div class="text-h6 mb-2">No saved threads</div>
      <div class="text-body-2 text-medium-emphasis mb-4">
        Bookmark threads from an index catalog or thread header. Saved threads stay
        in this browser across sessions.
      </div>
      <v-btn color="accent" variant="tonal" :to="{ name: 'U18chanCatalog' }">
        Browse indices
      </v-btn>
    </v-container>

    <v-container v-else-if="!siteMode.isU18chan && !loading && !posts.length" class="text-center py-12">
      <v-icon size="64" class="mb-4" color="medium-emphasis">mdi-bookmark-outline</v-icon>
      <div class="text-h6 mb-2">
        {{ activeCollectionId ? "Collection is empty" : "No saved posts" }}
      </div>
      <div class="text-body-2 text-medium-emphasis mb-4">
        <template v-if="activeCollectionId">
          Edit this collection to add bookmarked posts, or switch back to All saved.
        </template>
        <template v-else>
          Bookmark posts from any supported site to see them here. Optionally group
          them into collections (sidebar).
        </template>
      </div>
      <v-btn
        v-if="activeCollectionId"
        color="accent"
        variant="tonal"
        class="mr-2"
        @click="openEditMembership(activeCollectionId)"
      >
        Edit posts
      </v-btn>
      <v-btn
        v-else
        color="accent"
        variant="tonal"
        :to="{ name: 'Posts' }"
      >
        Go to Posts
      </v-btn>
    </v-container>

    <posts
      v-else-if="!siteMode.isU18chan"
      :posts="posts"
      :loading="loading"
      :fullscreen-post="fullscreenPost || undefined"
      :details-post="detailsPost || undefined"
      :has-previous="false"
      :has-previous-fullscreen-post="hasPreviousFullscreenPost"
      :has-next-fullscreen-post="hasNextFullscreenPost"
      :show-pagination="false"
      page-title="Saved posts"
      @load-next="noop"
      @load-previous="noop"
      @open-post="openFullscreenPost"
      @open-post-details="openPostDetails"
      @exit-fullscreen="exitFullscreen"
      @close-details="closeDetails"
      @next-fullscreen-post="openNextFullscreenPost"
      @previous-fullscreen-post="openPreviousFullscreenPost"
      @set-post-favorite="setPostFavorite"
      @set-post-vote="setPostVote"
    />

    <v-dialog v-model="editOpen" max-width="520">
      <v-card>
        <v-card-title>Edit collection posts</v-card-title>
        <v-card-text>
          <p class="text-body-2 text-medium-emphasis mb-3">
            A post can belong to more than one collection. Unchecked posts stay
            in All saved.
          </p>
          <v-alert
            v-if="!savedPosts.entries.length"
            type="info"
            density="compact"
            class="mb-0"
          >
            Bookmark some posts first.
          </v-alert>
          <v-list v-else density="compact" max-height="360" class="overflow-y-auto">
            <v-list-item v-for="entry in savedPosts.entries" :key="entryKey(entry)">
              <template #prepend>
                <v-checkbox
                  :model-value="editSelected.has(entryKey(entry))"
                  hide-details
                  density="compact"
                  @update:model-value="(v) => toggleEditKey(entryKey(entry), !!v)"
                />
              </template>
              <v-list-item-title>
                <template v-if="entry.originMode === 'u18chan'">
                  u18chan /{{ entry.u18chanLiveBoard }}/ {{ entry.u18chanSubject || entry.id }}
                </template>
                <template v-else>{{ entry.originMode }} #{{ entry.id }}</template>
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="editOpen = false">Cancel</v-btn>
          <v-btn color="primary" variant="text" :disabled="!editCollectionId" @click="saveEdit">
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <TipDialog
      :tip-id="TIP_IDS.savedPosts"
      title="Saved posts"
      v-model="savedPostsTipOpen"
    >
      <p class="mb-0">
        Saved posts are bookmarks kept across site modes — separate from each
        site’s own favorites. Group them into named collections from the sidebar
        (a post can sit in more than one). This list uses the same Layout controls
        as Posts.
      </p>
    </TipDialog>
  </div>
</template>

<script setup lang="ts">
import FeedLayoutMenu from "@/Post/FeedLayoutMenu.vue";
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- registered for <posts> in template
import Posts from "@/Post/Posts.vue";
import { usePostListManager } from "@/Post/postListManager";
import TipDialog from "@/misc/TipDialog.vue";
import { TIP_IDS } from "@/misc/tipIds";
import { useTipOpen } from "@/misc/useTipOpen";
import {
  buildUnifiedFetchArgs,
  modeSupportsSavedPosts,
  postFeedKey,
} from "@/misc/util/postOrigin";
import type { EnhancedPost } from "@/worker/ApiService";
import { blockedToolRedirectName } from "@/misc/util/blockedToolRedirect";
import { plainSavedEntryForWorker } from "@/misc/util/savedVideoPosts";
import {
  cacheSavedPostsOffline,
  loadCachedSavedPosts,
  revokeSavedOfflineThumbUrls,
} from "@/misc/util/savedPostsOfflineCache";
import {
  useMainStore,
  useSavedPostsStore,
  useSiteModeStore,
  useSnackbarStore,
} from "@/services";
import type { SavedPostEntry } from "@/services/types";
import { getApiService } from "@/worker/services";
import { onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useHead } from "@unhead/vue";
import { u18chanMediaUrl } from "@/worker/u18chan/api";

useHead({ title: "Saved posts" });

const u18Media = (url: string) => u18chanMediaUrl(url);

const router = useRouter();
const route = useRoute();
const siteMode = useSiteModeStore();
const savedPosts = useSavedPostsStore();
const snackbar = useSnackbarStore();
const main = useMainStore();
const { open: savedPostsTipOpen, tryOpen: trySavedPostsTip } = useTipOpen(
  TIP_IDS.savedPosts,
);
onMounted(() => trySavedPostsTip());

const activeCollectionId = ref<string | null>(null);
const resumeAfterLoad = ref(false);

const recordCollectionContinue = (post: { id: number; __meta?: { originMode?: string } } | null) => {
  if (!post || !activeCollectionId.value) return;
  savedPosts.setCollectionContinue(
    activeCollectionId.value,
    postFeedKey(post),
  );
};

const tryOpenCollectionContinue = () => {
  const collectionId = activeCollectionId.value;
  if (!collectionId || !resumeAfterLoad.value) return;
  resumeAfterLoad.value = false;
  const cont = savedPosts.getCollectionContinue(collectionId);
  if (!cont) return;
  const idx = posts.value.findIndex(
    (p) => postFeedKey(p) === cont.postKey,
  );
  if (idx < 0) return;
  const target = posts.value[idx];
  openFullscreenPost({
    postId: target.id,
    originMode: target.__meta?.originMode,
  });
};

const syncRouteCollection = () => {
  const raw = route.query.collection;
  const id = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : null;
  if (!id) return;
  const exists = savedPosts.collections.some((c) => c.id === id);
  if (!exists) return;
  activeCollectionId.value = id;
  const resume =
    route.query.resume === "1" || route.query.resume === "true";
  resumeAfterLoad.value = resume;
};
const editOpen = ref(false);
const editCollectionId = ref<string | null>(null);
const editSelected = ref(new Set<string>());

const noop = () => {
  /* Saved list is not paginated */
};

const u18chanSaved = ref<SavedPostEntry[]>([]);

const entryKey = (entry: SavedPostEntry) => savedPosts.savedEntryFeedKey(entry);

const removeU18 = (entry: SavedPostEntry) => {
  if (entry.originMode !== "u18chan" || !entry.u18chanLiveBoard) return;
  savedPosts.removeU18chan(entry.u18chanLiveBoard, entry.id);
  void reload();
};

const {
  visiblePosts: posts,
  clearPosts,
  replacePosts,
  fullscreenPost,
  detailsPost,
  loading,
  openPostDetails,
  openFullscreenPost,
  openNextFullscreenPost,
  openPreviousFullscreenPost,
  setPostFavorite,
  setPostVote,
  hasPreviousFullscreenPost,
  hasNextFullscreenPost,
} = usePostListManager({
  getSavedPageNumber() {
    return 0;
  },
  savePageNumber() {
    /* no page query for saved */
  },
  async loadPosts() {
    return [];
  },
});

const exitFullscreen = () => {
  fullscreenPost.value = null;
};
const closeDetails = () => {
  detailsPost.value = null;
};

const selectCollection = (id: string | null) => {
  activeCollectionId.value = id;
  resumeAfterLoad.value =
    id != null && savedPosts.getCollectionContinue(id) != null;
  const query = { ...route.query };
  if (id) {
    query.collection = id;
    if (resumeAfterLoad.value) query.resume = "1";
    else delete query.resume;
  } else {
    delete query.collection;
    delete query.resume;
  }
  void router.replace({ query });
  void reload();
};

const promptCreate = () => {
  const name = window.prompt("New collection name");
  if (name == null) return;
  const col = savedPosts.createCollection(name);
  if (!col) {
    snackbar.addMessage("Name required");
    return;
  }
  activeCollectionId.value = col.id;
  openEditMembership(col.id);
};

const promptRename = (id: string, current: string) => {
  const name = window.prompt("Rename collection", current);
  if (name == null) return;
  savedPosts.renameCollection(id, name);
};

const confirmDelete = (id: string, name: string) => {
  const ok = window.confirm(`Delete collection “${name}”? Posts stay in All saved.`);
  if (!ok) return;
  savedPosts.deleteCollection(id);
  if (activeCollectionId.value === id) {
    activeCollectionId.value = null;
    void reload();
  }
};

const openEditMembership = (id: string) => {
  const col = savedPosts.collections.find((c) => c.id === id);
  editCollectionId.value = id;
  editSelected.value = new Set(col?.postKeys || []);
  editOpen.value = true;
};

const toggleEditKey = (key: string, present: boolean) => {
  const next = new Set(editSelected.value);
  if (present) next.add(key);
  else next.delete(key);
  editSelected.value = next;
};

const saveEdit = () => {
  if (!editCollectionId.value) return;
  savedPosts.replaceCollectionKeys(editCollectionId.value, [
    ...editSelected.value,
  ]);
  editOpen.value = false;
  void reload();
};

const mergePostsWithOfflineCache = async (
  entries: SavedPostEntry[],
  live: EnhancedPost[],
): Promise<EnhancedPost[]> => {
  const order = entries.map((e) => savedPosts.savedEntryFeedKey(e));
  const byKey = new Map(live.map((p) => [postFeedKey(p), p]));
  const missing = order.filter((k) => !byKey.has(k));
  if (missing.length) {
    const cached = await loadCachedSavedPosts(missing);
    for (const [key, post] of cached) byKey.set(key, post);
  }
  const merged: EnhancedPost[] = [];
  for (const key of order) {
    const post = byKey.get(key);
    if (post) merged.push(post);
  }
  return merged;
};

const reload = async () => {
  if (!siteMode.supportsSavedPosts) return;
  revokeSavedOfflineThumbUrls(posts.value);
  clearPosts();
  u18chanSaved.value = [];
  loading.value = true;
  try {
    if (siteMode.isU18chan) {
      u18chanSaved.value = savedPosts.u18chanEntriesForCollection(
        activeCollectionId.value,
      );
      return;
    }
    const source = savedPosts.entriesForCollection(activeCollectionId.value).filter(
      (e) => e.originMode !== "u18chan",
    );
    // Plain clones only — Pinia Proxies in entries break Comlink postMessage.
    const entries = source.map((e) => plainSavedEntryForWorker(e));
    if (!entries.length) {
      replacePosts([]);
      return;
    }
    const feedKeys = source.map((e) => savedPosts.savedEntryFeedKey(e));
    const offline =
      typeof navigator !== "undefined" && navigator.onLine === false;
    if (offline) {
      const cached = await loadCachedSavedPosts(feedKeys);
      const ordered = feedKeys
        .map((k) => cached.get(k))
        .filter((p): p is NonNullable<typeof p> => !!p);
      replacePosts(ordered);
      if (ordered.length) {
        snackbar.addMessage(
          `Offline — showing ${ordered.length} cached saved post${ordered.length === 1 ? "" : "s"}`,
        );
      }
      tryOpenCollectionContinue();
      return;
    }
    const service = await getApiService();
    const unified = buildUnifiedFetchArgs(main.$state, { includeDisabled: true });
    const result = await service.getPostsByIds({
      entries,
      children: unified.children,
      sharedBlacklist: unified.sharedBlacklist,
    });
    for (const warning of result.warnings || []) {
      snackbar.addMessage(warning);
    }
  void cacheSavedPostsOffline(result.posts);
    const merged = await mergePostsWithOfflineCache(source, result.posts);
    if (merged.length < entries.length && merged.length) {
      snackbar.addMessage(
        `Some bookmarks loaded from offline cache (${merged.length}/${entries.length})`,
      );
    }
    replacePosts(merged);
    tryOpenCollectionContinue();
  } catch (error: unknown) {
    const source = savedPosts.entriesForCollection(activeCollectionId.value).filter(
      (e) => e.originMode !== "u18chan",
    );
    const keys = source.map((e) => savedPosts.savedEntryFeedKey(e));
    const cached = keys.length ? await loadCachedSavedPosts(keys) : new Map();
    if (cached.size) {
      const ordered = keys
        .map((k) => cached.get(k))
        .filter((p): p is NonNullable<typeof p> => !!p);
      replacePosts(ordered);
      snackbar.addMessage(
        `Network error — showing ${ordered.length} cached saved post${ordered.length === 1 ? "" : "s"}`,
      );
      tryOpenCollectionContinue();
    } else {
      snackbar.addMessage(error instanceof Error ? error.message : String(error));
      replacePosts([]);
    }
  } finally {
    loading.value = false;
  }
};

const ensureSavedPostsMode = () => {
  if (!modeSupportsSavedPosts(siteMode.activeMode)) {
    router.replace({ name: blockedToolRedirectName(siteMode.activeMode) });
    return false;
  }
  return true;
};

watch(fullscreenPost, (post) => {
  recordCollectionContinue(post);
});

watch(detailsPost, (post) => {
  recordCollectionContinue(post);
});

onMounted(() => {
  if (!ensureSavedPostsMode()) return;
  syncRouteCollection();
  reload();
});

watch(
  () => route.query.collection,
  () => {
    syncRouteCollection();
    void reload();
  },
);

watch(
  () => siteMode.activeMode,
  () => {
    if (!ensureSavedPostsMode()) return;
  },
);

watch(
  () => savedPosts.count,
  () => {
    if (!siteMode.supportsSavedPosts) return;
    void reload();
  },
);
</script>

<style scoped>
.saved-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}
.u18-saved-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(var(--dgrid-min, 140px), 1fr));
  gap: 12px;
  max-width: 1200px;
  margin: 0 auto;
}
.u18-saved-card-wrap {
  position: relative;
}
.u18-saved-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: inherit;
  text-decoration: none;
}
.u18-saved-thumb {
  aspect-ratio: 1;
  border-radius: 8px;
  overflow: hidden;
  background: rgba(128, 128, 128, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
}
.u18-saved-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.u18-saved-title {
  font-size: 0.8rem;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.u18-saved-remove {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
}
</style>
