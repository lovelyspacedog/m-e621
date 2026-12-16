import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { installTauriTrayBridge } from "./tauriTray";

vi.mock("@/misc/util/tauriLocalFs", () => ({
  isTauriShell: vi.fn(() => false),
}));

describe("installTauriTrayBridge", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("no-ops on web builds without Tauri", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", name: "Home", component: { template: "<div />" } }],
    });
    await expect(installTauriTrayBridge(router)).resolves.toBeUndefined();
  });
});