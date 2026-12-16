import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useMainStore } from "./state";
import {
  flushOfflineSaveQueue,
  loadOfflineSaveQueue,
  onOfflineQueueChanged,
  removeOfflineSave,
  type QueuedOfflineSave,
} from "@/misc/util/offlineSaveQueue";

export type DownloadSessionRow = {
  id: string;
  label: string;
  state: "done" | "failed";
  at: number;
};

const MAX_DOWNLOAD_HISTORY = 20;

const pushHistory = (
  rows: DownloadSessionRow[],
  row: DownloadSessionRow,
): DownloadSessionRow[] => {
  const next = [row, ...rows].slice(0, MAX_DOWNLOAD_HISTORY);
  try {
    const main = useMainStore();
    main.downloadHistory.rows = next;
  } catch {
    /* pinia not ready */
  }
  return next;
};

const labelFor = (item: QueuedOfflineSave): string => {
  const origin = item.post.__meta?.originMode || "post";
  const name =
    item.post.file?.md5 ||
    item.post.tags?.artist?.[0] ||
    String(item.post.id);
  return `${origin} · ${name}`;
};

export const useDownloadJobsStore = defineStore("download-jobs", () => {
  const main = useMainStore();
  const offline = ref<QueuedOfflineSave[]>([]);
  const remuxActive = ref(false);
  const remuxLabel = ref("");
  const cbzActive = ref(false);
  const cbzLabel = ref("");
  const session = ref<DownloadSessionRow[]>(
  [...(main.downloadHistory?.rows || [])].slice(0, MAX_DOWNLOAD_HISTORY),
  );
  let remuxAbort: AbortController | null = null;
  let cbzAbort: AbortController | null = null;
  let unsub: (() => void) | null = null;

  const pendingCount = computed(
    () =>
      offline.value.length +
      (remuxActive.value ? 1 : 0) +
      (cbzActive.value ? 1 : 0),
  );

  const refreshOffline = async () => {
    offline.value = await loadOfflineSaveQueue();
  };

  const ensureListening = () => {
    if (unsub) return;
    unsub = onOfflineQueueChanged(() => {
      void refreshOffline();
    });
    void refreshOffline();
  };

  const dismissOffline = async (id: string) => {
    await removeOfflineSave(id);
  };

  const retryFlush = async () => {
    const result = await flushOfflineSaveQueue();
    const at = Date.now();
    if (result.saved) {
      session.value = pushHistory(session.value, {
        id: `flush-ok-${at}`,
        label: `${result.saved} saved locally`,
        state: "done",
        at,
      });
    }
    if (result.failed) {
      session.value = pushHistory(session.value, {
        id: `flush-fail-${at}`,
        label: `${result.failed} save${result.failed === 1 ? "" : "s"} failed`,
        state: "failed",
        at,
      });
    }
    await refreshOffline();
    return result;
  };

  const beginRemux = (label: string, abort: AbortController) => {
    remuxAbort = abort;
    remuxActive.value = true;
    remuxLabel.value = label;
  };

  const updateRemuxLabel = (label: string) => {
    if (remuxActive.value) remuxLabel.value = label;
  };

  const endRemux = (summary?: string) => {
    remuxActive.value = false;
    remuxLabel.value = "";
    remuxAbort = null;
    if (summary) {
      session.value = pushHistory(session.value, {
        id: `remux-${Date.now()}`,
        label: summary,
        state: "done",
        at: Date.now(),
      });
    }
  };

  const cancelRemux = () => {
    remuxAbort?.abort();
  };

  const beginCbz = (label: string, abort: AbortController) => {
    cbzAbort = abort;
    cbzActive.value = true;
    cbzLabel.value = label;
  };

  const updateCbzLabel = (label: string) => {
    if (cbzActive.value) cbzLabel.value = label;
  };

  const endCbz = (
    summary?: string,
    state: DownloadSessionRow["state"] = "done",
  ) => {
    cbzActive.value = false;
    cbzLabel.value = "";
    cbzAbort = null;
    if (summary) {
      session.value = pushHistory(session.value, {
        id: `cbz-${Date.now()}`,
        label: summary,
        state,
        at: Date.now(),
      });
    }
  };

  const cancelCbz = () => {
    cbzAbort?.abort();
  };

  const inFlightBusy = computed(
    () => remuxActive.value || cbzActive.value,
  );

  return {
    offline,
    remuxActive,
    remuxLabel,
    cbzActive,
    cbzLabel,
    inFlightBusy,
    session,
    pendingCount,
    ensureListening,
    refreshOffline,
    dismissOffline,
    retryFlush,
    beginRemux,
    updateRemuxLabel,
    endRemux,
    cancelRemux,
    beginCbz,
    updateCbzLabel,
    endCbz,
    cancelCbz,
    labelFor,
  };
});
