import type { SavedSearchWakeRules } from "@/services/types";

export const defaultSavedSearchWakeRules = (): SavedSearchWakeRules => ({
  minScore: null,
  ratings: [],
  minTasteScore: null,
});