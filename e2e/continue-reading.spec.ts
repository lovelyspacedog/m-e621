import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { seedPersistedState } from "./seedPersistence";

const COLLECTION_ID = "c_e2e_continue";
const COLLECTION_NAME = "E2E Continue";

const continueReadingState = () => {
  const path = join(
    dirname(fileURLToPath(import.meta.url)),
    "fixtures/continue-reading-state.json",
  );
  return JSON.parse(readFileSync(path, "utf8"));
};

test.describe("Continue reading", () => {
  test.beforeEach(({ }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "seeded IDB smoke runs on chromium only",
    );
  });

  test("Home row opens Saved and resumes the saved post", async ({ page }) => {
    await seedPersistedState(page, continueReadingState());
    await page.goto("/#/home");

    const section = page.getByText("Continue reading", { exact: true });
    await expect(section).toBeVisible();

    const row = page.locator(
      `a[href*="collection=${COLLECTION_ID}"][href*="resume=1"]`,
    );
    await expect(row).toBeVisible();
    const href = await row.getAttribute("href");
    expect(href).toMatch(/resume=1/);
    expect(href).toContain(COLLECTION_ID);
    await page.goto(href!.startsWith("#") ? `/${href}` : href!);

    await expect(page.getByText("E2E Clip").first()).toBeVisible({
      timeout: 15_000,
    });
  });
});