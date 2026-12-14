<template>
  <div class="history-nav d-flex flex-nowrap align-center">
    <v-btn
      icon
      size="small"
      title="Back"
      :disabled="!canGoBack"
      @click="goBack"
    >
      <v-icon>mdi-arrow-left</v-icon>
    </v-btn>
    <v-btn
      icon
      size="small"
      title="Forward"
      :disabled="!canGoForward"
      @click="goForward"
    >
      <v-icon>mdi-arrow-right</v-icon>
    </v-btn>
    <v-menu location="bottom" :close-on-content-click="true">
      <template #activator="{ props: menuProps }">
        <v-btn
          v-bind="menuProps"
          icon
          size="small"
          title="Recent searches"
          :disabled="!historyEntries.length"
        >
          <v-icon>mdi-history</v-icon>
        </v-btn>
      </template>
      <v-card min-width="280" max-width="360">
        <v-card-title class="text-subtitle-2 py-2">Recent searches</v-card-title>
        <v-divider />
        <history-list
          :entries="historyEntries"
          @delete-entry="removeHistoryEntry($event)"
          @click-entry="openHistoryEntry"
        />
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import HistoryList from "@/Tag/HistoryList.vue";
import { useHistory } from "@/Post/historyManager";

type VueHistoryState = {
  back?: unknown | null;
  forward?: unknown | null;
};

const router = useRouter();
const { historyEntries, removeHistoryEntry } = useHistory();
const canGoBack = ref(false);
const canGoForward = ref(false);

const update = () => {
  const state = window.history.state as VueHistoryState | null;
  canGoBack.value = state?.back != null;
  canGoForward.value = state?.forward != null;
};

const goBack = () => {
  if (!canGoBack.value) return;
  router.back();
};

const goForward = () => {
  if (!canGoForward.value) return;
  router.forward();
};

const openHistoryEntry = (tags: readonly string[]) => {
  void router.push({
    name: "Posts",
    query: { tags: [...tags].join(" ") },
  });
};

const stopAfterEach = router.afterEach(() => {
  nextTick(update);
});

onMounted(() => {
  update();
  window.addEventListener("popstate", update);
});

onUnmounted(() => {
  stopAfterEach();
  window.removeEventListener("popstate", update);
});
</script>