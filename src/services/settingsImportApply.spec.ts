import { describe, expect, it, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import clone from "clone";
import { defaultSettings } from "./defaultSettings";
import { useMainStore } from "./state";
import { usePersistanceService } from "./PersistanceService";

describe("settings import via PersistanceService", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("replaces stale in-memory profile fields from a full JSON import", async () => {
    const main = useMainStore();
    main.profiles.inkbunny.account.username = "stale-tab-user";
    main.profiles.weasyl.account.apiKey = "stale-key";
    main.activeMode = "weasyl";

    const incoming = clone(defaultSettings);
    incoming.activeMode = "e621";
    incoming.configVersion = defaultSettings.configVersion;
    incoming.profiles.inkbunny.account.username = null;
    incoming.profiles.weasyl.account.apiKey = null;

    const body = JSON.stringify(incoming);
    const file = {
      text: async () => body,
    } as unknown as File;
    await usePersistanceService().loadStateFromFile(file);

    expect(main.activeMode).toBe("e621");
    expect(main.profiles.inkbunny.account.username).toBeNull();
    expect(main.profiles.weasyl.account.apiKey).toBeNull();
  });
});