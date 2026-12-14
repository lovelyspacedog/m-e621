import { computed } from "vue";
import type { PostTags } from "@/worker/api/returnTypes";

export const useSiteLabels = () => {
  const creatorLabel = computed(() => "Artist");
  const creatorLabelPlural = computed(() => "Artists");
  const creatorCategory = computed(() => "artist");
  const creatorPath = computed(() => "artists");
  return {
    creatorLabel,
    creatorLabelPlural,
    creatorCategory,
    creatorPath,
  };
};

export const getCreatorTags = (tags?: PostTags): string[] =>
  tags?.director?.length ? tags.director : tags?.artist || [];

export const isCreatorCategory = (category?: string) =>
  category === "artist" || category === "director";
