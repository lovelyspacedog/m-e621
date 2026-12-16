<template>
  <v-container class="fill-height">
    <v-row align-center>
      <v-col class="text-center" cols="12" md="8" offset-md="2">
        <v-card>
          <v-card-title>Taste Diff</v-card-title>
          <v-card-text>
            <p class="text-body-2 text-medium-emphasis text-start mb-4">
              Compare top tags from two favorites samples — you vs another user,
              this site vs Local, or two Saved collections (e.g. refs vs read
              later).
            </p>
            <v-form @submit="submit">
              <v-radio-group
                v-if="canCompareCollections"
                v-model="compareKind"
                class="text-start mb-2"
                density="compact"
              >
                <v-radio
                  v-if="showUsername"
                  label="Two users’ favorites"
                  value="users"
                />
                <v-radio
                  v-if="!showUsername"
                  label="Favorites vs Local or larger self-sample"
                  value="profiles"
                />
                <v-radio label="Two Saved collections" value="collections" />
              </v-radio-group>

              <template v-if="compareKind === 'collections'">
                <v-select
                  v-model="leftColId"
                  :items="collectionItems"
                  item-title="title"
                  item-value="value"
                  label="Left collection"
                  class="mb-2"
                />
                <v-select
                  v-model="rightColId"
                  :items="collectionItems"
                  item-title="title"
                  item-value="value"
                  label="Right collection"
                  class="mb-2"
                />
                <p
                  v-if="leftColId && leftColId === rightColId"
                  class="text-error text-body-2 mb-2"
                >
                  Pick two different collections.
                </p>
              </template>

              <template v-else-if="showUsername">
                <v-text-field
                  v-model="leftName"
                  label="Left username (blank = you)"
                  class="mb-2"
                />
                <v-text-field
                  v-model="rightName"
                  label="Right username"
                  hint="Required — public favorites to compare against"
                  persistent-hint
                  class="mb-2"
                />
              </template>
              <template v-else-if="compareKind === 'profiles'">
                <div class="text-body-2 text-medium-emphasis mb-2 text-start">
                  Left: {{ ownFavoritesLabel }}
                </div>
                <v-radio-group v-model="rightSource" class="text-start mb-2">
                  <v-radio
                    v-if="siteMode.activeMode !== 'local'"
                    label="Local library favorites"
                    value="local"
                  />
                  <v-radio
                    label="Same site, larger sample (self check)"
                    value="self"
                  />
                </v-radio-group>
                <span v-if="!submitGate.ok" class="text-error text-body-2">
                  {{ submitGate.message }}
                </span>
              </template>
              <v-btn
                color="primary"
                class="mt-2"
                :disabled="!canSubmit"
                @click="submit"
              >
                Compare
              </v-btn>
            </v-form>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <TipDialog
      :tip-id="TIP_IDS.tasteDiff"
      title="Taste Diff"
      v-model="tipOpen"
    >
      <p class="mb-3">
        Samples two favorites profiles and shows tags you share, tags only on
        the left, and tags only on the right.
      </p>
      <p class="mb-0">
        On sites with public favorites, leave the left blank for yourself and
        enter another username on the right. Elsewhere, compare against Local
        library favorites when available. With two or more Saved collections, diff
        tag profiles between folders (refs vs read later, etc.).
      </p>
    </TipDialog>
  </v-container>
</template>

<script setup lang="ts">
import {
  useAccountStore,
  useSavedPostsStore,
  useSiteModeStore,
} from "@/services";
import {
  defaultCollectionCompareIds,
} from "@/misc/util/tasteDiffCollections";
import TipDialog from "@/misc/TipDialog.vue";
import { TIP_IDS } from "@/misc/tipIds";
import { useTipOpen } from "@/misc/useTipOpen";
import { modeSupportsOtherUserFavorites } from "@/misc/util/siteCapabilities";
import {
  favoriteToolSubmitGate,
  probeFaHostCookiesAvailable,
} from "@/misc/util/favoriteAuthGate";
import { useHead } from "@unhead/vue";
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";

useHead({ title: "Taste Diff" });

const account = useAccountStore();
const siteMode = useSiteModeStore();
const savedPosts = useSavedPostsStore();
const compareKind = ref<"users" | "profiles" | "collections">(
  "profiles",
);
const leftColId = ref<string | null>(null);
const rightColId = ref<string | null>(null);
const leftName = ref(account.username || "");
const rightName = ref("");
const rightSource = ref<"local" | "self">(
  siteMode.activeMode === "local" ? "self" : "local",
);
const hostFaCookiesAvailable = ref(false);
const router = useRouter();
const { open: tipOpen, tryOpen } = useTipOpen(TIP_IDS.tasteDiff);

const refreshFaHostCookies = async () => {
  if (siteMode.activeMode !== "furaffinity") {
    hostFaCookiesAvailable.value = false;
    return;
  }
  hostFaCookiesAvailable.value = await probeFaHostCookiesAvailable();
};

watch(
  () => siteMode.activeMode,
  () => {
    void refreshFaHostCookies();
    if (siteMode.activeMode === "local") rightSource.value = "self";
  },
);

const showUsername = computed(() =>
  modeSupportsOtherUserFavorites(siteMode.activeMode),
);

watch(
  showUsername,
  (on) => {
    compareKind.value = on ? "users" : "profiles";
  },
  { immediate: true },
);

const canCompareCollections = computed(
  () =>
    siteMode.supportsSavedPosts && savedPosts.collections.length >= 2,
);

const collectionItems = computed(() =>
  savedPosts.collections.map((c) => ({
    title: `${c.name} (${c.postKeys.length})`,
    value: c.id,
  })),
);

const syncDefaultCollections = () => {
  if (!canCompareCollections.value) return;
  const pair = defaultCollectionCompareIds(savedPosts.collections);
  if (!pair) return;
  if (!leftColId.value) leftColId.value = pair.leftId;
  if (!rightColId.value) rightColId.value = pair.rightId;
};

onMounted(() => {
  tryOpen();
  void refreshFaHostCookies();
  syncDefaultCollections();
});

watch(
  () => savedPosts.collections.map((c) => c.id).join(","),
  () => syncDefaultCollections(),
);

const submitGate = computed(() =>
  favoriteToolSubmitGate({
    mode: siteMode.activeMode,
    username: leftName.value,
    apiKey: account.auth?.api_key,
    hostFaCookiesAvailable: hostFaCookiesAvailable.value,
  }),
);

const ownFavoritesLabel = computed(() => {
  if (siteMode.activeMode === "local") return "Library favorites";
  if (siteMode.activeMode === "unified") {
    return "Federated favorites (enabled children)";
  }
  return "Logged-in favorites";
});

const canSubmit = computed(() => {
  if (compareKind.value === "collections") {
    return (
      !!leftColId.value &&
      !!rightColId.value &&
      leftColId.value !== rightColId.value
    );
  }
  if (!submitGate.value.ok) return false;
  if (showUsername.value) return !!rightName.value.trim();
  return true;
});

const submit = (event?: SubmitEvent | MouseEvent) => {
  event?.preventDefault?.();
  if (!canSubmit.value) return;
  if (compareKind.value === "collections") {
    router.push({
      name: "TasteDiffResult",
      query: {
        compare: "collections",
        leftCol: leftColId.value!,
        rightCol: rightColId.value!,
      },
    });
    return;
  }
  if (showUsername.value) {
    router.push({
      name: "TasteDiffResult",
      query: {
        compare: "users",
        ...(leftName.value.trim() ? { left: leftName.value.trim() } : {}),
        right: rightName.value.trim(),
      },
    });
    return;
  }
  router.push({
    name: "TasteDiffResult",
    query: { compare: "profiles", rightMode: rightSource.value },
  });
};
</script>
