<template>
  <v-card
    :id="'post_' + feedKey"
    color="secondary"
    class="post-card"
    :class="{ compact: compactCards, expanded: forceExpanded }"
    tabindex="0"
    @click="onCardActivate"
  >
    <div :class="[blacklistClasses]" class="post-preview-wrap">
      <v-chip
        v-if="originIcon"
        class="origin-badge"
        size="x-small"
        color="secondary"
        variant="flat"
        :aria-label="originChipLabel"
        :title="originChipLabel"
      >
        <v-icon size="16" :icon="originIcon" />
        <span v-if="originBadgeText" class="origin-badge__title">{{ originBadgeText }}</span>
      </v-chip>
      <div
        v-if="duplicateOrigins.length"
        class="dup-origins"
        :class="{ 'dup-origins--end': !!originBadgeText }"
        :title="duplicateTitle"
      >
        <v-chip
          v-for="dup in duplicateOrigins"
          :key="dup.originMode + ':' + dup.id"
          class="dup-origin-chip"
          size="x-small"
          color="secondary"
          variant="tonal"
          :title="dupLabel(dup)"
          :aria-label="dupLabel(dup)"
          role="button"
          tabindex="0"
          @click.stop="openDuplicate(dup)"
          @keydown.enter.prevent.stop="openDuplicate(dup)"
          @keydown.space.prevent.stop="openDuplicate(dup)"
        >
          <v-icon size="14" :icon="unifiedChildIcon(dup.originMode)" />
        </v-chip>
      </div>
      <post-preview
        :file="post.file"
        :preview="post.preview"
        :sample="post.sample"
        :description="post.description || ''"
        :document-kind="documentKind"
        :title="documentTitle"
        :unplayable="isUnplayable"
        :unavailable="isUnavailable"
        :local-path="post.__meta?.localPath || ''"
        :local-folder-key="post.__meta?.localFolderKey || ''"
        :origin-mode="post.__meta?.originMode || ''"
        :compact-touch-expand="compactTouchExpand"
        @open-post="setClicked"
        @expand-chrome="forceExpanded = true"
        @remuxed="$emit('remuxed')"
      />
    </div>
    <v-card-text class="post-card-chrome">
      <post-text :post="post" />
    </v-card-text>
    <v-card-actions class="post-card-chrome">
      <v-spacer />
      <post-buttons
        :buttons="buttons"
        :post="post"
        @open-post-details="$emit('open-post-details', $event)"
        @open-post-fullscreen="setClicked"
        @set-post-favorite="$emit('set-post-favorite', $event)"
        @open-fluffle-search="$emit('open-fluffle-search', $event)"
      />
    </v-card-actions>
    <div class="post-card-footer">
      <div
        v-if="showAutoNextProgress"
        class="auto-next-progress"
        :class="{ paused: autoNext.paused.value }"
      >
        <div class="auto-next-progress__bar" :style="{ width: autoNext.progress.value + '%' }" />
      </div>
      <div :class="stripeColor" :style="{ height: '5px' }" />
    </div>
  </v-card>
</template>

<script lang="ts">
import { useBlacklistClasses } from "@/misc/util/blacklist";
import {
  postFeedKey,
  unifiedChildIcon,
  unifiedChildLabel,
} from "@/misc/util/postOrigin";
import { useBlacklistStore, usePostsStore, useSiteModeStore } from "@/services";
import type { SiteMode } from "@/services/types";
import type { EnhancedPost } from "@/worker/ApiService";
import { INKBUNNY_SUBMISSION_TYPE_WRITING } from "@/worker/inkbunny/api";
import type { PropType, Ref } from "vue";
import { computed, defineComponent, inject, ref } from "vue";
import PostButtons from "./PostButtons.vue";
import PostPreview from "./PostPreview.vue";
import PostText from "./PostText.vue";
import { useStripeColor } from "./stripeColor";

export type CardAutoNextInject = {
  activeId: Ref<number | null>;
  progress: Ref<number>;
  paused: Ref<boolean>;
};

const fallbackAutoNext: CardAutoNextInject = {
  activeId: ref(null),
  progress: ref(0),
  paused: ref(false),
};

export default defineComponent({
  components: {
    PostButtons,
    PostPreview,
    PostText,
  },
  props: {
    post: {
      type: Object as PropType<EnhancedPost>,
      required: true,
    },
  },
  emits: [
    "open-post",
    "open-post-details",
    "set-post-favorite",
    "open-fluffle-search",
    "open-duplicate-origin",
    "remuxed",
  ],
  setup(props, context) {
    const blacklist = useBlacklistStore();
    const posts = usePostsStore();
    const siteMode = useSiteModeStore();
    const forceExpanded = ref(false);
    const postIsBlacklisted = computed(
      () => Boolean(props.post?.__meta.isBlacklisted), // TODO: types
    );
    const { classes: blacklistClasses } = useBlacklistClasses({
      mode: blacklist.mode,
      postIsBlacklisted,
    });
    const { stripeColor } = useStripeColor(props);

    const openDuplicate = (dup: {
      originMode: string;
      id: number;
    }) => {
      context.emit("open-duplicate-origin", dup);
    };
    const setClicked = () => {
      // Compact + touch: first activate expands chrome; second opens fullscreen.
      if (compactTouchExpand.value) {
        forceExpanded.value = true;
        return;
      }
      context.emit("open-post", {
        postId: props.post.id,
        originMode: props.post.__meta?.originMode,
      });
    };
    const buttons = computed(() =>
      siteMode.filterButtonsForPost(posts.buttons, props.post),
    );
    const originMode = computed(() => props.post.__meta?.originMode || "");
    const originLabel = computed(() =>
      originMode.value ? unifiedChildLabel(originMode.value) : "",
    );
    const originIcon = computed(() =>
      originMode.value ? unifiedChildIcon(originMode.value) : "",
    );
    const originArtist = computed(() => {
      if (originMode.value !== "murrtube" && originMode.value !== "badpups") {
        return "";
      }
      const fromUploader = (props.post.uploader_name || "").trim();
      if (fromUploader) return fromUploader.replace(/\s+/g, " ");
      const artist = (props.post.tags?.artist || []).find(
        (name) => name && name.toLowerCase() !== "unknown",
      );
      return artist ? artist.replace(/_/g, " ") : "";
    });
    const originTitle = computed(() => {
      const meta = props.post.__meta as {
        murrtube?: { title?: string };
        badpups?: { title?: string };
      } | undefined;
      const fromMeta =
        meta?.murrtube?.title ||
        meta?.badpups?.title ||
        "";
      if (fromMeta.trim()) return fromMeta.trim();
      // Video children historically put the title in description.
      if (originMode.value === "murrtube" || originMode.value === "badpups") {
        const desc = (props.post.description || "").replace(/\s+/g, " ").trim();
        return desc;
      }
      return "";
    });
    /** Compact cards hide chrome — bake artist into the always-visible badge. */
    const originBadgeText = computed(() => {
      const artist = originArtist.value;
      const title = originTitle.value;
      if (artist && title) return `${artist} · ${title}`;
      return artist || title;
    });
    const originChipLabel = computed(() => {
      if (originBadgeText.value && originLabel.value) {
        return `${originLabel.value}: ${originBadgeText.value}`;
      }
      return originBadgeText.value || originLabel.value;
    });
    const duplicateOrigins = computed(
      () => props.post.__meta?.duplicateOrigins || [],
    );
    const dupLabel = (dup: {
      originMode: string;
      id: number;
      score?: number;
    }) => {
      const score =
        typeof dup.score === "number" ? ` · score ${dup.score}` : "";
      return `Also on ${unifiedChildLabel(dup.originMode as SiteMode)} #${dup.id}${score}`;
    };
    const duplicateTitle = computed(() =>
      duplicateOrigins.value.map(dupLabel).join("\n"),
    );
    const feedKey = computed(() =>
      postFeedKey(props.post).replace(":", "-"),
    );
    const isUnplayable = computed(
      () => siteMode.isLocal && props.post.__meta?.localPlayable === false,
    );
    const isUnavailable = computed(
      () => Boolean(props.post.__meta?.furaffinity?.unavailable),
    );
    const documentKind = computed<"journal" | "story" | "">(() => {
      if (isUnavailable.value) return "";
      if (props.post.__meta?.furaffinity?.kind === "journal") return "journal";
      if (props.post.__meta?.inkbunny?.typeId === INKBUNNY_SUBMISSION_TYPE_WRITING) return "story";
      if (props.post.__meta?.kind === "story") return "story";
      const ext = props.post.file?.ext || "";
      if (ext === "txt") return "story";
      return "";
    });
    const documentTitle = computed(
      () =>
        props.post.__meta?.sofurry?.title ||
        props.post.__meta?.furaffinity?.title ||
        props.post.__meta?.inkbunny?.title ||
        "",
    );
    const compactCards = computed(() => posts.compactCards);
    const compactTouchExpand = computed(() => {
      if (!compactCards.value || forceExpanded.value) return false;
      return (
        typeof window !== "undefined" &&
        window.matchMedia("(hover: none)").matches
      );
    });

    const onCardActivate = (event: MouseEvent) => {
      if (!compactCards.value) return;
      if ((event.target as HTMLElement | null)?.closest("button, a, video, input")) {
        return;
      }
      if (!window.matchMedia("(hover: none)").matches) return;
      // Media tap expands via expand-chrome; ignore bubble so we don't toggle twice.
      if ((event.target as HTMLElement | null)?.closest(".post-preview-wrap")) {
        return;
      }
      forceExpanded.value = !forceExpanded.value;
    };

    const autoNext = inject<CardAutoNextInject>("cardAutoNext", fallbackAutoNext);
    const showAutoNextProgress = computed(
      () =>
        posts.cardAutoNext &&
        autoNext.activeId.value === props.post.id &&
        autoNext.progress.value > 0,
    );

    return {
      blacklistClasses,
      stripeColor,
      setClicked,
      buttons,
      isUnplayable,
      isUnavailable,
      documentKind,
      documentTitle,
      autoNext,
      showAutoNextProgress,
      compactCards,
      forceExpanded,
      compactTouchExpand,
      onCardActivate,
      originLabel,
      originIcon,
      originTitle,
      originBadgeText,
      originChipLabel,
      duplicateOrigins,
      duplicateTitle,
      dupLabel,
      openDuplicate,
      unifiedChildIcon,
      feedKey,
    };
  },
});
</script>

<style scoped>
.post-card-footer {
  position: relative;
}
.auto-next-progress {
  position: absolute;
  left: 0;
  right: 0;
  top: -3px;
  height: 3px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
.auto-next-progress.paused .auto-next-progress__bar {
  opacity: 0.45;
}
.auto-next-progress__bar {
  height: 100%;
  background: rgb(var(--v-theme-accent));
  transition: width 80ms linear;
}
.post-card.compact:not(:hover):not(:focus-within):not(.expanded) .post-card-chrome {
  display: none;
}
.post-preview-wrap {
  position: relative;
}
.origin-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 2;
  padding: 0 6px 0 4px;
  min-width: 0;
  max-width: calc(100% - 16px);
  display: inline-flex;
  align-items: center;
}
.origin-badge__title {
  margin-left: 4px;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}
.dup-origins {
  position: absolute;
  top: 8px;
  left: 40px;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  max-width: calc(100% - 48px);
}
.dup-origins--end {
  left: auto;
  right: 8px;
  max-width: 40%;
}
.dup-origin-chip {
  padding: 0 2px;
  min-width: 0;
}
</style>
