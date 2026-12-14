<template>
  <section class="mt-2 mb-2">
    <v-container>
      <v-row justify="center">
        <v-col cols="12" md="8" lg="6">
          <div class="landing-text-panel">
            <h2 class="text-h4 text-center mb-1">From the e621 Tag Wiki</h2>
            <p class="text-center text-medium-emphasis text-body-2 mb-4">
              A random tag definition each visit — first paragraph from
              <a
                class="text-primary text-decoration-underline"
                :href="homeUrl"
                target="_blank"
                rel="noopener"
                >e621.net/wiki_pages</a
              >
            </p>
            <div v-if="snippet" class="wiki-snippet text-center">
              <p class="text-h5 mb-2">
                <a
                  class="text-primary text-decoration-underline"
                  href="#"
                  @click.prevent="openE621Search"
                  >{{ displayTitle }}</a
                >
              </p>
              <p class="text-body-1 mb-3 wiki-paragraph">{{ snippet.paragraph }}</p>
              <div class="d-flex flex-wrap justify-center ga-2">
                <v-btn
                  color="primary"
                  variant="tonal"
                  :href="pageUrl"
                  target="_blank"
                  rel="noopener"
                >
                  Open wiki page
                </v-btn>
                <v-btn
                  color="primary"
                  variant="tonal"
                  :loading="loading"
                  :disabled="loading"
                  @click="refreshSnippet"
                >
                  <v-icon start>mdi-refresh</v-icon>
                  Another page
                </v-btn>
              </div>
            </div>
            <p
              v-else-if="loadError"
              class="text-body-2 text-medium-emphasis text-center mb-0"
            >
              {{ loadError }}
            </p>
            <div v-else class="text-center py-4">
              <v-progress-circular indeterminate color="primary" />
            </div>
          </div>
        </v-col>
      </v-row>
    </v-container>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useSiteModeStore } from "@/services/SiteModeStore";
import {
  displayWikiTitle,
  fetchRandomTagWikiSnippet,
  wikiHomeUrl,
  wikiPageUrl,
  type TagWikiSnippet,
} from "./tagWikiSnippetApi";

const router = useRouter();
const siteMode = useSiteModeStore();

const snippet = ref<TagWikiSnippet | null>(null);
const loading = ref(false);
const loadError = ref("");
const loadGeneration = ref(0);
const homeUrl = wikiHomeUrl();
const pageUrl = computed(() =>
  snippet.value ? wikiPageUrl(snippet.value.title) : homeUrl,
);
const displayTitle = computed(() =>
  snippet.value ? displayWikiTitle(snippet.value.title) : "",
);

async function openE621Search() {
  const tag = snippet.value?.title?.trim();
  if (!tag) return;
  if (siteMode.activeMode !== "e621") {
    siteMode.setMode("e621");
  }
  await router.push({
    name: "Posts",
    query: { tags: tag },
  });
}

async function loadSnippet(excludeTitle?: string) {
  if (loading.value) return;
  const gen = ++loadGeneration.value;
  loading.value = true;
  loadError.value = "";
  try {
    const next = await fetchRandomTagWikiSnippet(excludeTitle);
    if (gen !== loadGeneration.value) return;
    if (next) {
      snippet.value = next;
    } else if (!snippet.value) {
      loadError.value = "Could not load a tag wiki snippet. Try again.";
    }
  } catch {
    if (gen !== loadGeneration.value) return;
    if (!snippet.value) {
      loadError.value = "Could not load a tag wiki snippet. Try again.";
    }
  } finally {
    if (gen === loadGeneration.value) loading.value = false;
  }
}

function refreshSnippet() {
  void loadSnippet(snippet.value?.title);
}

onMounted(() => {
  void loadSnippet();
});
</script>

<style scoped>
.wiki-paragraph {
  max-width: 36rem;
  margin-inline: auto;
  line-height: 1.45;
}
</style>