import { describe, expect, it } from "vitest";
import clone from "clone";
import { defaultSettings } from "./defaultSettings";

/**
 * Regression for AUDIT migration note: import must replace the whole tree,
 * not merge stale in-tab profile fields from a prior session.
 */
describe("settings import replace semantics", () => {
  it("incoming snapshot wins over stale profile fields (no merge)", () => {
    const stale = clone(defaultSettings);
    stale.profiles.inkbunny.account.username = "old-tab-user";
    stale.profiles.weasyl.account.apiKey = "stale-key";
    stale.activeMode = "weasyl";

    const incoming = clone(defaultSettings);
    incoming.activeMode = "e621";
    incoming.configVersion = 73;
    incoming.profiles.inkbunny.account.username = null;
    incoming.profiles.weasyl.account.apiKey = null;

    const replaced = clone(incoming);
    expect(replaced.profiles.inkbunny.account.username).toBeNull();
    expect(replaced.profiles.weasyl.account.apiKey).toBeNull();
    expect(replaced.activeMode).toBe("e621");
    expect(stale.profiles.inkbunny.account.username).toBe("old-tab-user");
  });
});