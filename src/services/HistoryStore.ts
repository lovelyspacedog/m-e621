import { isEqual } from "lodash";
import { defineStore } from "pinia";
import { computed } from "vue";
import { defaultSettings } from "./defaultSettings";
import { useMainStore } from "./state";
import { historyLengthRange, toWholeNumber } from "./wholeNumber";

export { historyLengthRange };

export const useHistoryStore = defineStore("history", () => {
  const main = useMainStore();
  const maxLength = computed<number>({
    get() {
      return toWholeNumber(
        main.history.maxLength,
        historyLengthRange,
        defaultSettings.history.maxLength,
      );
    },
    set(value) {
      const clamped = toWholeNumber(value, historyLengthRange, maxLength.value);
      main.history.maxLength = clamped;
      // Trim immediately so the stored list never exceeds the new limit
      if (main.history.entries.length > clamped) {
        main.history.entries.splice(clamped, main.history.entries.length);
      }
    },
  });
  const entries = computed(() => main.history.entries);
  const deleteEntry = (index: number) => {
    if (index < 0 || index >= main.history.entries.length) return;
    main.history.entries.splice(index, 1);
  };
  const addEntry = (tags: string[]) => {
    if (!tags.length) return;
    if (isEqual(tags, main.history.entries[0])) {
      return;
    }
    main.history.entries.unshift([...tags]);

    if (main.history.entries.length > maxLength.value) {
      main.history.entries.splice(maxLength.value, main.history.entries.length);
    }
  };

  return {
    maxLength,
    entries,
    deleteEntry,
    addEntry,
  };
});
