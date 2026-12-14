import { APP_NAME } from "@/misc/util/brand";
import { isTauriShell } from "@/misc/util/tauriLocalFs";
import { runTrayWakeCheck } from "@/misc/util/trayWakeDigest";
import { useSnackbarStore } from "@/services";
import type { Router } from "vue-router";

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

/** Desktop only — listens for tray menu events from src-tauri. */
export const installTauriTrayBridge = async (router: Router): Promise<void> => {
  if (!isTauriShell()) return;
  const api = tauri();
  if (!api?.event?.listen) return;

  await api.event.listen("tray-wake-check", async () => {
    const digest = await runTrayWakeCheck();
    const snackbar = useSnackbarStore();
    if (digest.total > 0) {
      snackbar.addMessage(digest.lines.join(" · "));
      await maybeDesktopNotify(APP_NAME, digest.text);
    } else {
      snackbar.addMessage("No new updates");
    }
    void router.push({ name: "Home" });
  });
};

const maybeDesktopNotify = async (title: string, body: string) => {
  if (typeof Notification === "undefined") return;
  try {
    if (Notification.permission === "default") {
      await Notification.requestPermission();
    }
    if (Notification.permission === "granted") {
      new Notification(title, { body });
    }
  } catch {
    /* webview may deny */
  }
};