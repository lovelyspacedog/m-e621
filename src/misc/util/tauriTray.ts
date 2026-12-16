import { APP_NAME } from "@/misc/util/brand";
import { isTauriShell } from "@/misc/util/tauriLocalFs";
import { runTrayWakeCheck } from "@/misc/util/trayWakeDigest";
import { useMainStore, useSnackbarStore } from "@/services";
import type { Router } from "vue-router";
import { watch } from "vue";

type TauriGlobal = {
  invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  event?: {
    listen: (
      event: string,
      handler: (payload: { payload?: unknown }) => void,
    ) => Promise<() => void>;
  };
};

const tauri = (): TauriGlobal | null => {
  if (typeof window === "undefined") return null;
  const w = window as Window & { __TAURI__?: TauriGlobal };
  return w.__TAURI__ ?? null;
};

let periodicTimer: ReturnType<typeof setInterval> | null = null;

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

const maybeDesktopNotify = async (
  title: string,
  body: string,
  onClick?: () => void,
) => {
  if (typeof Notification === "undefined") return;
  if (reducedMotion()) return;
  try {
    if (Notification.permission === "default") {
      await Notification.requestPermission();
    }
    if (Notification.permission === "granted") {
      const n = new Notification(title, { body });
      if (onClick) {
        n.onclick = () => {
          onClick();
          n.close();
          window.focus();
        };
      }
    }
  } catch {
    /* webview may deny */
  }
};

const runTrayDigest = async (
  router: Router,
  opts: { navigateHome: boolean; snackbarSummary: boolean },
) => {
  const digest = await runTrayWakeCheck();
  const snackbar = useSnackbarStore();
  if (digest.total > 0) {
    if (opts.snackbarSummary) {
      snackbar.addMessage(digest.lines.join(" · "));
    }
    await maybeDesktopNotify(APP_NAME, digest.text, () => {
      void router.push({ name: "Home" });
    });
  } else if (opts.snackbarSummary) {
    snackbar.addMessage("No new updates");
  }
  if (opts.navigateHome) {
    void router.push({ name: "Home" });
  }
};

const reschedulePeriodicWake = (router: Router) => {
  if (periodicTimer) {
    clearInterval(periodicTimer);
    periodicTimer = null;
  }
  if (!isTauriShell()) return;
  const main = useMainStore();
  const enabled = !!main.misc.trayWakePeriodicEnabled;
  const minutes = Math.max(0, Math.floor(main.misc.trayWakeIntervalMinutes ?? 0));
  if (!enabled || minutes < 1) return;
  periodicTimer = setInterval(
    () => {
      void runTrayDigest(router, { navigateHome: false, snackbarSummary: false });
    },
    minutes * 60_000,
  );
};

/** Desktop only — listens for tray menu events from src-tauri. */
export const installTauriTrayBridge = async (router: Router): Promise<void> => {
  if (!isTauriShell()) return;
  const api = tauri();
  if (!api?.event?.listen) return;

  const main = useMainStore();
  watch(
    () => [main.misc.trayWakePeriodicEnabled, main.misc.trayWakeIntervalMinutes],
    () => reschedulePeriodicWake(router),
    { immediate: true },
  );

  await api.event.listen("tray-wake-check", async () => {
    await runTrayDigest(router, { navigateHome: true, snackbarSummary: true });
  });
};