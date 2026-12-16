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
                <div class="d-flex flex-wrap justify-end ga-1">
                  <v-btn
                    v-if="row.duplicateStillGroupCount"
                    size="x-small"
                    variant="text"
                    @click="openDupes(row)"
                  >
                    Review dupes
                  </v-btn>
                  <v-btn
                    v-if="row.remuxCandidateCount"
                    size="x-small"
                    variant="text"
                    :to="remuxRoute(row.folderLabel)"
                  >
                    Open remux filter
                  </v-btn>
                </div>
              </td>
            </tr>
          </tbody>
        </v-table>

        <p v-else-if="!loading" class="text-body-2 text-medium-emphasis">
          No browse folders indexed yet.
        </p>

        <v-dialog v-model="dupDialog" max-width="560" scrollable>
          <v-card v-if="dupDialogFolder">
            <v-card-title class="text-subtitle-1">
              Duplicate stills — {{ dupDialogFolder.folderLabel }}
            </v-card-title>
            <v-card-text>
              <p class="text-body-2 text-medium-emphasis mb-3">
                <strong>Basename</strong> — same size and filename.
                <strong>Identical bytes</strong> — SHA-256 match (renamed copies).
                Perceptual / near-duplicate detection is still out of scope.
              </p>
              <v-btn
                size="small"
                variant="tonal"
                class="mb-3"
                :loading="contentDupesLoading"
                :disabled="contentDupesLoading"
                @click="scanContentDupes"
              >
                Scan identical content (SHA-256)
              </v-btn>
              <p
                v-if="contentDupesSkipped"
                class="text-caption text-medium-emphasis mb-2"
              >
                Skipped {{ contentDupesSkipped }} image(s) over 16&nbsp;MiB or without file handles.
              </p>
              <v-list density="compact">
                <v-list-item
                  v-for="(group, index) in dupDialogGroups"
                  :key="`${group.signature}-${index}`"
                >
                  <v-list-item-title>
                    <v-chip
                      v-if="group.matchKind === 'content'"
                      size="x-small"
                      class="mr-1"
                      color="info"
                    >
                      bytes
                    </v-chip>
                    {{ group.count }}× {{ group.names[0] }}
                  </v-list-item-title>
                  <v-list-item-subtitle class="text-wrap">
                    {{ group.names.join(" · ") }}
                  </v-list-item-subtitle>
                  <template #append>
                    <v-btn
                      size="x-small"
                      variant="tonal"
                      @click="copyDupGroup(group.names)"
                    >
                      Copy names
                    </v-btn>
                  </template>
                </v-list-item>
              </v-list>
            </v-card-text>
            <v-card-actions>
              <v-spacer />
              <v-btn variant="text" @click="dupDialog = false">Close</v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  groupDuplicateStills,
  type LocalDuplicateStillGroup,
} from "@/misc/util/localDuplicateStills";
import {
  auditLocalSidecarHealth,
  localStatusMessage,
  scanLocalMedia,
  type LocalFolderHealthRow,
  type LocalMediaEntry,
} from "@/misc/util/localMedia";
import { useSnackbarStore } from "@/services";

const loading = ref(false);
const rows = ref<LocalFolderHealthRow[]>([]);
const entries = ref<LocalMediaEntry[]>([]);
const scanStatus = ref<string | null>(null);
const dupDialog = ref(false);
const dupDialogFolder = ref<LocalFolderHealthRow | null>(null);
const snackbar = useSnackbarStore();

const statusMessage = computed(() => {
  if (scanStatus.value && scanStatus.value !== "ok" && scanStatus.value !== "empty") {
    return localStatusMessage(scanStatus.value as import("@/misc/util/localMedia").LocalMediaStatus);
  }
  return "";
});

const contentDupesLoading = ref(false);
const contentDupGroups = ref<LocalDuplicateStillGroup[]>([]);
const contentDupesSkipped = ref(0);

const folderEntries = (folderKey: string) =>
  entries.value.filter((e) => e.folderKey === folderKey);

const dupDialogGroups = computed(() => {
  const folder = dupDialogFolder.value;
  if (!folder) return [] as LocalDuplicateStillGroup[];
  const basename = groupDuplicateStills(folderEntries(folder.folderKey));
  const content = contentDupGroups.value.filter((g) => g.folderKey === folder.folderKey);
  return [...basename, ...content];
});

const openDupes = (row: LocalFolderHealthRow) => {
  dupDialogFolder.value = row;
  contentDupGroups.value = [];
  contentDupesSkipped.value = 0;
  dupDialog.value = true;
};

const scanContentDupes = async () => {
  const folder = dupDialogFolder.value;
  if (!folder) return;
  contentDupesLoading.value = true;
  contentDupesSkipped.value = 0;
  try {
    const shaByPath = new Map<string, string>();
    const images = folderEntries(folder.folderKey).filter((e) => e.kind === "image");
    for (const entry of images) {
      const { hashLocalStillEntry } = await import("@/misc/util/localStillSha256");
      const sha = await hashLocalStillEntry(entry);
      if (sha) shaByPath.set(entry.relativePath, sha);
      else contentDupesSkipped.value += 1;
    }
    const { groupSha256DuplicateStills } = await import("@/misc/util/localStillSha256");
    contentDupGroups.value = groupSha256DuplicateStills(images, shaByPath);
    if (!contentDupGroups.value.length) {
      snackbar.addMessage("No identical-byte groups found");
    }
  } catch {
    snackbar.addMessage("Content scan failed");
  } finally {
    contentDupesLoading.value = false;
  }
};

const copyDupGroup = async (names: string[]) => {
  try {
    await navigator.clipboard.writeText(names.join("\n"));
    snackbar.addMessage("Copied filenames");
  } catch {
    snackbar.addMessage("Could not copy");
  }
};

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
    entries.value =
      scanned.status === "ok" || scanned.status === "empty" ? scanned.entries : [];
    rows.value = await auditLocalSidecarHealth();
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  void refresh();
});
</script>