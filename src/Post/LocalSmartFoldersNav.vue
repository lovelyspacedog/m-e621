<template>
  <div v-if="siteMode.isLocal">
    <v-list-item>
      <v-list-item-title class="text-overline">Smart folders</v-list-item-title>
      <template #append>
        <v-btn
          icon
          size="small"
          variant="text"
          aria-label="Add smart folder"
          @click="onAdd"
        >
          <v-icon>mdi-plus</v-icon>
        </v-btn>
      </template>
    </v-list-item>
    <v-list density="compact" class="pa-0 mb-2">
      <v-list-item
        v-for="row in folders.entries"
        :key="row.id"
        :title="row.name"
        :subtitle="row.tags.join(' ')"
        rounded="lg"
        @click="openFolder(row)"
      >
        <template #append>
          <v-btn
            icon
            size="x-small"
            variant="text"
            aria-label="Delete smart folder"
            @click.stop="onDelete(row.id, row.name)"
          >
            <v-icon size="small">mdi-delete-outline</v-icon>
          </v-btn>
        </template>
      </v-list-item>
      <v-list-item v-if="!folders.entries.length">
        <v-list-item-title class="text-caption text-medium-emphasis">
          Rule shortcuts: folder:, type:, tags — add below in Settings.
        </v-list-item-title>
      </v-list-item>
    </v-list>
  </div>
</template>

<script setup lang="ts">
import { openSettings } from "@/Settings/settingsOverlay";
import { useLocalSmartFolderStore, useSiteModeStore, useSnackbarStore } from "@/services";
import type { LocalSmartFolderEntry } from "@/services/types";
import { useRouter } from "vue-router";

const siteMode = useSiteModeStore();
const folders = useLocalSmartFolderStore();
const snackbar = useSnackbarStore();
const router = useRouter();

const openFolder = async (row: LocalSmartFolderEntry) => {
  const tags = row.tags.join(" ").trim();
  await router.push({
    name: "Posts",
    query: tags ? { tags } : undefined,
  });
};

const onAdd = () => {
  openSettings("/settings/posts#local-smart-folders");
};

const onDelete = (id: string, name: string) => {
  if (!window.confirm(`Delete smart folder “${name}”?`)) return;
  folders.deleteEntry(id);
  snackbar.addMessage("Smart folder deleted");
};
</script>