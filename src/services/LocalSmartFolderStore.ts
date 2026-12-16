import { defineStore } from "pinia";
import { computed } from "vue";
import { useMainStore } from "./state";
import type { LocalSmartFolderEntry } from "./types";

const makeId = () =>
  `local-folder-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const parseLocalSmartFolderTags = (raw: string) =>
  raw
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

export const useLocalSmartFolderStore = defineStore("local-smart-folders", () => {
  const main = useMainStore();

  const ensureShape = () => {
    if (!main.localSmartFolders) {
      main.localSmartFolders = { entries: [] };
    }
    if (!Array.isArray(main.localSmartFolders.entries)) {
      main.localSmartFolders.entries = [];
    }
    main.localSmartFolders.entries.forEach((e, i) => {
      if (!e.id) e.id = makeId();
      if (typeof e.order !== "number") e.order = i;
      if (!Array.isArray(e.tags)) e.tags = [];
      if (typeof e.name !== "string") e.name = e.tags.join(" ") || "Folder";
    });
  };

  ensureShape();

  const entries = computed(() =>
    [...main.localSmartFolders.entries].sort((a, b) => a.order - b.order),
  );

  const addEntry = (name: string, tags: string[]) => {
    ensureShape();
    const maxOrder = main.localSmartFolders.entries.length
      ? Math.max(...main.localSmartFolders.entries.map((e) => e.order))
      : -1;
    const entry: LocalSmartFolderEntry = {
      id: makeId(),
      name: name.trim() || "Smart folder",
      tags: [...tags],
      order: maxOrder + 1,
    };
    main.localSmartFolders.entries.push(entry);
    return entry.id;
  };

  const updateEntry = (id: string, patch: Partial<Pick<LocalSmartFolderEntry, "name" | "tags">>) => {
    ensureShape();
    const row = main.localSmartFolders.entries.find((e) => e.id === id);
    if (!row) return;
    if (patch.name !== undefined) row.name = patch.name.trim() || row.name;
    if (patch.tags !== undefined) row.tags = [...patch.tags];
  };

  const deleteEntry = (id: string) => {
    ensureShape();
    main.localSmartFolders.entries = main.localSmartFolders.entries.filter(
      (e) => e.id !== id,
    );
  };

  return { entries, addEntry, updateEntry, deleteEntry };
});