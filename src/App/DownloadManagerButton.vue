<template>
  <v-menu
    v-model="open"
    location="bottom end"
    :close-on-content-click="false"
    width="360"
  >
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        icon
        variant="text"
        aria-label="Downloads"
        :color="jobs.pendingCount ? 'primary' : undefined"
      >
        <v-badge
          :model-value="jobs.pendingCount > 0"
          :content="jobs.pendingCount > 9 ? '9+' : jobs.pendingCount"
          color="primary"
        >
          <v-icon>mdi-download</v-icon>
        </v-badge>
      </v-btn>
    </template>
    <v-card>
      <v-card-title class="text-subtitle-1 d-flex align-center">
        Downloads
        <v-spacer />
        <v-btn
          size="small"
          variant="text"
          :loading="flushing"
          @click="onRetry"
        >
          Retry queued
        </v-btn>
      </v-card-title>
      <v-card-text class="pt-0">
        <div class="mb-3">
          <div class="text-caption text-medium-emphasis mb-1">
            Save Locally destination
          </div>
          <p class="text-body-2 mb-2">{{ destinationSummary }}</p>
          <v-btn size="small" variant="tonal" color="accent" @click="openDestinationSettings">
            Change destination…
          </v-btn>
        </div>
        <div v-if="jobs.inFlightBusy" class="mb-3">
          <div class="text-caption text-medium-emphasis mb-1">In progress</div>
          <div class="d-flex align-center ga-2">
            <span class="text-body-2 flex-grow-1">{{
              jobs.remuxActive ? jobs.remuxLabel : jobs.cbzLabel
            }}</span>
            <v-btn
              size="small"
              variant="tonal"
              @click="jobs.remuxActive ? jobs.cancelRemux() : jobs.cancelCbz()"
            >
              Cancel
            </v-btn>
          </div>
        </div>
        <div class="text-caption text-medium-emphasis mb-1">Queued saves</div>
        <v-alert
          v-if="!jobs.offline.length"
          type="info"
          density="compact"
          variant="tonal"
          class="mb-3"
        >
          No offline Save Locally jobs.
        </v-alert>
        <v-list v-else density="compact" class="mb-2">
          <v-list-item
            v-for="item in jobs.offline"
            :key="item.id"
            :title="jobs.labelFor(item)"
          >
            <template #append>
              <v-btn
                icon
                size="x-small"
                variant="text"
                aria-label="Remove from queue"
                @click="jobs.dismissOffline(item.id)"
              >
                <v-icon size="small">mdi-close</v-icon>
              </v-btn>
            </template>
          </v-list-item>
        </v-list>
        <div v-if="jobs.session.length" class="text-caption text-medium-emphasis mb-1">
          This session
        </div>
        <v-list v-if="jobs.session.length" density="compact">
          <v-list-item
            v-for="row in jobs.session"
            :key="row.id"
            :title="row.label"
            :subtitle="row.state"
          />
        </v-list>
      </v-card-text>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { formatSaveLocalDestinationSummary } from "@/misc/util/saveLocalPathPresets";
import { openSettings } from "@/Settings/settingsOverlay";
import { useDownloadJobsStore, usePostsStore } from "@/services";
import { computed, onMounted, ref } from "vue";

const jobs = useDownloadJobsStore();
const posts = usePostsStore();
const open = ref(false);
const flushing = ref(false);

const destinationSummary = computed(() =>
  formatSaveLocalDestinationSummary(
    posts.saveLocalPathTemplate,
    posts.saveLocalDirectoryName,
  ),
);

const openDestinationSettings = () => {
  open.value = false;
  openSettings("/settings/posts#save-destination");
};

onMounted(() => {
  jobs.ensureListening();
});

const onRetry = async () => {
  flushing.value = true;
  try {
    await jobs.retryFlush();
  } finally {
    flushing.value = false;
  }
};
</script>