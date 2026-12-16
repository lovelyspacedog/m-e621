<template>
  <v-container>
    <v-row>
      <v-col cols="12" md="10" offset-md="1">
        <div class="d-flex flex-wrap align-center ga-2 mb-4">
          <h1 class="text-h5 mb-0">Local sidecar health</h1>
          <v-spacer />
          <v-btn size="small" variant="tonal" :loading="loading" @click="refresh">
            Scan
          </v-btn>
        </div>

        <p class="text-body-2 text-medium-emphasis mb-4">
          Quick audit of browse folders: missing <code>.me621-tags.json</code>,
          orphan sidecar/favorite paths, remux candidates, exact duplicate stills
          (same size + basename), and stills without extra sidecar tags.
        </p>

        <v-alert v-if="statusMessage" type="warning" density="compact" class="mb-4">
          {{ statusMessage }}
        </v-alert>

        <v-table v-if="rows.length" density="compact">
          <thead>
            <tr>
              <th>Folder</th>
              <th class="text-end">Dup stills</th>
              <th class="text-end">Untagged stills</th>
              <th class="text-end">Remux</th>
              <th class="text-end">Orphan favs</th>
              <th class="text-end">Orphan tags</th>
              <th>Sidecar</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.folderKey">
              <td>{{ row.folderLabel }}</td>
              <td class="text-end">
                <span v-if="row.duplicateStillGroupCount">
                  {{ row.duplicateStillFileCount }}
                  <span class="text-caption text-medium-emphasis">
                    ({{ row.duplicateStillGroupCount }} groups)
                  </span>
                </span>
                <span v-else>0</span>
              </td>
              <td class="text-end">{{ row.untaggedStillCount }}</td>
              <td class="text-end">{{ row.remuxCandidateCount }}</td>
              <td class="text-end">{{ row.orphanFavoritePathCount }}</td>
              <td class="text-end">{{ row.orphanSidecarPathCount }}</td>
              <td>
                <v-chip
                  v-if="row.tagsSidecarOutOfSync"
                  size="x-small"
                  color="warning"
                >
                  IDB only
                </v-chip>
                <v-chip
                  v-else-if="row.tagsSidecarMissing"
                  size="x-small"
                  variant="tonal"
                >
                  missing file
                </v-chip>
                <span v-else class="text-caption text-medium-emphasis">OK</span>
              </td>
              <td class="text-right">
                <v-btn
                  v-if="row.remuxCandidateCount"
                  size="x-small"
                  variant="text"
                  :to="remuxRoute(row.folderLabel)"
                >
                  Open remux filter
                </v-btn>
              </td>
            </tr>
          </tbody>
        </v-table>

        <p v-else-if="!loading" class="text-body-2 text-medium-emphasis">
          No browse folders indexed yet.
        </p>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  auditLocalSidecarHealth,
  localStatusMessage,
  scanLocalMedia,
  type LocalFolderHealthRow,
} from "@/misc/util/localMedia";

const loading = ref(false);
const rows = ref<LocalFolderHealthRow[]>([]);
const scanStatus = ref<string | null>(null);

const statusMessage = computed(() => {
  if (scanStatus.value && scanStatus.value !== "ok" && scanStatus.value !== "empty") {
    return localStatusMessage(scanStatus.value as import("@/misc/util/localMedia").LocalMediaStatus);
  }
  return "";
});

const remuxRoute = (folderLabel: string) => ({
  name: "Posts" as const,
  query: {
    tags: `folder:${folderLabel} type:unplayable`,
  },
});

const refresh = async () => {
  loading.value = true;
  try {
    const scanned = await scanLocalMedia(true);
    scanStatus.value = scanned.status;
    rows.value = await auditLocalSidecarHealth();
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  void refresh();
});
</script>