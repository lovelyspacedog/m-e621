<template>
  <div class="ib-reader">
    <div class="ib-reader-toolbar">
      <v-btn variant="text" size="small" prepend-icon="mdi-arrow-left" @click="goBack">
        Back
      </v-btn>
      <h1 class="text-subtitle-1 font-weight-bold text-truncate flex-grow-1">
        {{ title }}
      </h1>
      <v-btn-toggle v-model="viewMode" mandatory density="compact" variant="outlined" divided>
        <v-btn value="gallery" size="small">
          <v-icon size="18">mdi-view-grid</v-icon>
        </v-btn>
        <v-btn value="scroll" size="small">
          <v-icon size="18">mdi-view-agenda</v-icon>
        </v-btn>
      </v-btn-toggle>
      <reader-theme-controls v-if="viewMode === 'scroll'" />
    </div>

    <v-alert v-if="error" type="error" class="ma-4">{{ error }}</v-alert>
    <v-progress-linear v-if="loading" indeterminate class="ma-4" />

    <div v-else-if="files.length" class="ib-reader-body">
      <div v-if="viewMode === 'gallery'" class="ib-reader-grid" :style="gridStyle">
        <button
          v-for="(file, i) in files"
          :key="file.file_id || i"
          type="button"
          class="ib-page-card"
          @click="openIndex(i)"
        >
          <img
            v-if="thumb(file)"
            class="ib-page-img"
            :src="thumb(file)"
            loading="lazy"
            :alt="`Page ${i + 1}`"
          />
          <span class="ib-page-num">{{ i + 1 }}</span>
        </button>
      </div>
      <div
        v-else
        class="ib-scroll"
        :class="[
          ...readerTheme.scrollBgClasses,
          { 'ib-scroll--full': fullWidth },
        ]"
      >
        <div
          v-for="(file, i) in files"
          :id="`ib-page-${i + 1}`"
          :key="file.file_id || i"
          class="ib-scroll-page"
        >
          <img
            class="ib-scroll-img"
            :src="fullUrl(file)"
            loading="lazy"
            :alt="`Page ${i + 1}`"
          />
          <div class="ib-scroll-caption">Page {{ i + 1 }} / {{ files.length }}</div>
        </div>
      </div>
    </div>

    <v-dialog v-model="fullscreenOpen" fullscreen>
      <div v-if="fullscreenIndex != null" class="ib-fs">
        <v-btn icon class="ib-fs-close" @click="fullscreenOpen = false">
          <v-icon>mdi-close</v-icon>
        </v-btn>
        <img
          class="ib-fs-img"
          :src="fullUrl(files[fullscreenIndex]!)"
          :alt="`Page ${fullscreenIndex + 1}`"
        />
      </div>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import ReaderThemeControls from "@/misc/components/ReaderThemeControls.vue";
import { useDedicatedGridStyle } from "@/misc/util/dedicatedGridMin";
import {
  inkbunnyFileUrl,
  postInkbunnyGalleryFiles,
} from "@/misc/util/inkbunnyGallery";
import {
  loadComicFullWidthScroll,
  loadComicViewMode,
  saveComicFullWidthScroll,
  saveComicViewMode,
  type ComicReaderViewMode,
} from "@/misc/util/comicReader";
import {
  useMainStore,
  useReaderThemeStore,
  useSiteModeStore,
  useSnackbarStore,
} from "@/services";
import { buildUnifiedFetchArgs } from "@/misc/util/postOrigin";
import type { EnhancedPost } from "@/worker/ApiService";
import { getApiService } from "@/worker/services";
import { computed, onMounted, ref, toRaw, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { InkbunnyFile } from "@/worker/inkbunny/api";

const VIEW_KEY = "inkbunny-gallery-view-mode";
const FULL_KEY = "inkbunny-gallery-scroll-full";

const route = useRoute();
const router = useRouter();
const main = useMainStore();
const siteMode = useSiteModeStore();
const snackbar = useSnackbarStore();
const readerTheme = useReaderThemeStore();
const gridStyle = useDedicatedGridStyle(140);

const loading = ref(true);
const error = ref<string | null>(null);
const post = ref<EnhancedPost | null>(null);
const viewMode = ref<ComicReaderViewMode>(loadComicViewMode(VIEW_KEY));
const fullWidth = ref(loadComicFullWidthScroll(FULL_KEY));
const fullscreenOpen = ref(false);
const fullscreenIndex = ref<number | null>(null);

const submissionId = computed(() => {
  const n = Number(route.params.id);
  return Number.isFinite(n) && n > 0 ? n : 0;
});

const files = computed((): InkbunnyFile[] =>
  post.value ? postInkbunnyGalleryFiles(post.value) : [],
);

const title = computed(() => {
  const p = post.value;
  if (!p) return `Submission ${submissionId.value}`;
  const desc = (p.description || "").trim().split(/\n/)[0];
  return desc?.slice(0, 80) || `Submission ${p.id}`;
});

const thumb = (file: InkbunnyFile) =>
  file.file_url_preview || file.file_url_screen || "";
const fullUrl = (file: InkbunnyFile) => inkbunnyFileUrl(file);

watch(viewMode, (v) => saveComicViewMode(VIEW_KEY, v));
watch(fullWidth, (v) => saveComicFullWidthScroll(FULL_KEY, v));

const goBack = () => {
  if (window.history.length > 1) router.back();
  else router.push({ name: "Posts" });
};

const openIndex = (i: number) => {
  fullscreenIndex.value = i;
  fullscreenOpen.value = true;
};

const load = async () => {
  if (!submissionId.value) {
    error.value = "Invalid submission id.";
    return;
  }
  loading.value = true;
  error.value = null;
  post.value = null;
  try {
    const service = await getApiService();
    const unified = buildUnifiedFetchArgs(main.$state, { includeDisabled: true });
    const result = await service.getPostsByIds({
      entries: [
        { originMode: "inkbunny", id: submissionId.value, savedAt: 0 },
      ],
      children: unified.children,
      sharedBlacklist: unified.sharedBlacklist,
    });
    const loaded = result.posts?.[0] || null;
    if (!loaded || !postInkbunnyGalleryFiles(loaded).length) {
      error.value = "No multi-file gallery for this submission.";
      return;
    }
    post.value = loaded;
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : String(err);
    snackbar.addMessage(error.value);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  if (siteMode.activeMode !== "inkbunny" && siteMode.activeMode !== "unified") {
    router.replace({ name: "Posts" });
    return;
  }
  void load();
});

watch(() => route.params.id, () => void load());
</script>

<style scoped>
.ib-reader-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  position: sticky;
  top: 0;
  z-index: 2;
  background: rgb(var(--v-theme-surface));
}
.ib-reader-grid {
  display: grid;
  gap: 8px;
  padding: 12px;
}
.ib-page-card {
  position: relative;
  border: none;
  padding: 0;
  background: transparent;
  cursor: pointer;
}
.ib-page-img {
  width: 100%;
  aspect-ratio: 3/4;
  object-fit: cover;
  border-radius: 4px;
}
.ib-page-num {
  position: absolute;
  bottom: 4px;
  right: 6px;
  font-size: 0.75rem;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  padding: 2px 6px;
  border-radius: 4px;
}
.ib-scroll {
  padding: 12px 0;
}
.ib-scroll--full .ib-scroll-img {
  width: 100%;
}
.ib-scroll-page {
  max-width: 48rem;
  margin: 0 auto 1.5rem;
  padding: 0 12px;
}
.ib-scroll-img {
  max-width: 100%;
  height: auto;
  display: block;
  margin: 0 auto;
}
.ib-scroll-caption {
  text-align: center;
  font-size: 0.8rem;
  opacity: 0.7;
  margin-top: 0.35rem;
}
.ib-fs {
  min-height: 100%;
  background: #111;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ib-fs-close {
  position: fixed;
  top: 8px;
  right: 8px;
  z-index: 2;
}
.ib-fs-img {
  max-width: 100%;
  max-height: 100vh;
  object-fit: contain;
}
</style>