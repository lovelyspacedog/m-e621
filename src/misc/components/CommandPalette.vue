<template>
  <v-dialog
    v-model="open"
    max-width="560"
    :fullscreen="mobile"
    scrollable
    @after-leave="reset"
  >
    <v-card>
      <v-card-title class="text-subtitle-1 pb-0">Command palette</v-card-title>
      <v-card-text class="pt-2">
        <v-text-field
          ref="inputRef"
          v-model="query"
          density="compact"
          variant="outlined"
          hide-details
          autofocus
          placeholder="Search navigation, tools, settings, saved searches…"
          prepend-inner-icon="mdi-magnify"
          @keydown.down.prevent="moveHighlight(1)"
          @keydown.up.prevent="moveHighlight(-1)"
          @keydown.enter.prevent="activateHighlighted"
          @keydown.esc.prevent="open = false"
        />
        <v-list density="compact" class="mt-2" max-height="360">
          <v-list-item
            v-for="(item, index) in filtered"
            :key="item.id"
            :active="index === highlight"
            rounded="lg"
            @click="activate(item)"
            @mouseenter="highlight = index"
          >
            <v-list-item-title>{{ item.label }}</v-list-item-title>
            <v-list-item-subtitle>{{ item.group }}</v-list-item-subtitle>
          </v-list-item>
          <v-list-item v-if="!filtered.length">
            <v-list-item-title class="text-medium-emphasis">
              No matches
            </v-list-item-title>
          </v-list-item>
        </v-list>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { browsePostsRoute } from "@/misc/util/browsePostsRoute";
import {
  buildCommandPaletteItems,
  filterCommandPaletteItems,
  type CommandPaletteItem,
} from "@/misc/util/commandPalette";
import { pushRouteQueryPatch } from "@/misc/util/routeQueryNav";
import { modeSupportsDiscoveryTools } from "@/misc/util/siteCapabilities";
import { openSettings } from "@/Settings/settingsOverlay";
import { unifiedChildLabel } from "@/misc/util/postOrigin";
import {
  useLocalSmartFolderStore,
  useSavedPostsStore,
  useSavedSearchStore,
  useSiteModeStore,
} from "@/services";
import { commandPaletteBus } from "@/misc/util/commandPaletteBus";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter, type RouteLocationRaw } from "vue-router";
import { useDisplay } from "vuetify";

const open = ref(false);
const query = ref("");
const highlight = ref(0);
const inputRef = ref<{ focus: () => void } | null>(null);
const router = useRouter();
const siteMode = useSiteModeStore();
const savedSearch = useSavedSearchStore();
const savedPosts = useSavedPostsStore();
const localSmartFolders = useLocalSmartFolderStore();
const { mobile } = useDisplay();

const allItems = computed(() =>
  buildCommandPaletteItems({
    postsRoute: browsePostsRoute(siteMode.activeMode),
    siteModes: siteMode.siteModes,
    modeLabel: unifiedChildLabel,
    savedSearches: savedSearch.entries.map((e) => ({
      id: e.id,
      name: e.name,
      tags: e.tags,
    })),
    collections: savedPosts.collections.map((c) => ({
      id: c.id,
      name: c.name,
    })),
    localSmartFolders: localSmartFolders.entries.map((e) => ({
      id: e.id,
      name: e.name,
      tags: e.tags,
    })),
    includeTools: modeSupportsDiscoveryTools(siteMode.activeMode),
    includeSiteModes: true,
  }),
);

const filtered = computed(() =>
  filterCommandPaletteItems(allItems.value, query.value),
);

watch(filtered, () => {
  highlight.value = 0;
});

const reset = () => {
  query.value = "";
  highlight.value = 0;
};

const show = async () => {
  open.value = true;
  await nextTick();
  inputRef.value?.focus();
};

const activate = async (item: CommandPaletteItem) => {
  open.value = false;
  if (item.settingsPath) {
    openSettings(item.settingsPath);
    return;
  }
  if (item.siteMode) {
    siteMode.setMode(item.siteMode, { silent: true });
    await router.push(browsePostsRoute(item.siteMode));
    return;
  }
  if (item.to) {
    const dest = item.to as RouteLocationRaw;
    if (typeof dest === "object" && dest !== null && "query" in dest) {
      await pushRouteQueryPatch(router, {
        name: typeof dest.name === "string" ? dest.name : undefined,
        query: dest.query as Record<string, string | undefined>,
      });
      return;
    }
    await router.push(dest);
  }
};

const moveHighlight = (delta: number) => {
  const max = filtered.value.length;
  if (!max) return;
  highlight.value = (highlight.value + delta + max) % max;
};

const activateHighlighted = () => {
  const item = filtered.value[highlight.value];
  if (item) void activate(item);
};

onMounted(() => {
  commandPaletteBus.on("open", show);
});

onUnmounted(() => {
  commandPaletteBus.off("open", show);
});
</script>