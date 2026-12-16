import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { seedPersistedState } from "./seedPersistence";

const fixturePath = () =>
  join(dirname(fileURLToPath(import.meta.url)), "fixtures/continue-reading-state.json");

/** Baseline IDB state with Federated profile trimmed to e621 + blep for smoke. */
const federatedSeedState = () => {
  const state = JSON.parse(readFileSync(fixturePath(), "utf8"));
  state.activeMode = "e621";
  state.previousModeBeforeUnified = "e621";
  if (state.profiles?.unified?.unifiedSites) {
    const sites = state.profiles.unified.unifiedSites;
    for (const key of Object.keys(sites)) {
      sites[key] = key === "e621" || key === "blep";
    }
  }
  return state;
};

test.describe("Federated smoke", () => {
  test.beforeEach(({ }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "seeded IDB smoke runs on chromium only",
    );
  });

  test("fed=1 deep link opens Federated Posts chrome", async ({ page }) => {
    await seedPersistedState(page, federatedSeedState());
    // Let IDB hydration finish before the federated router guard runs.
    await page.goto("/#/home");
    await expect(page.getByText("Continue reading", { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await page.goto("/#/posts?tags=wolf&fed=1&sites=e621,blep");

    await expect(page.getByText("Federated source", { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByText("Copy Federated link", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Sites in this search")).toBeVisible();
  });

  test("unified mode shows federated site sidebar", async ({ page }) => {
    const state = federatedSeedState();
    state.activeMode = "unified";
    await seedPersistedState(page, state);
    await page.goto("/#/posts?tags=wolf");

    await expect(page.getByText("Sites in this search")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Copy Federated link", { exact: true })).toBeVisible();
  });
});