import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import clone from "clone";
import { defaultSettings } from "@/services/defaultSettings";
import { toPlain } from "@/services/PersistanceService";
import { TIP_IDS } from "@/misc/tipIds";

/** Run once: `npx vitest run scripts/generate-continue-fixture.spec.ts` */
describe("generate continue-reading e2e fixture", () => {
  it("writes e2e/fixtures/continue-reading-state.json", () => {
    const state = clone(defaultSettings);
    state.appearance.dismissedTips = {
      ...state.appearance.dismissedTips,
      [TIP_IDS.savedPosts]: true,
      [TIP_IDS.homeOverview]: true,
    };
    state.savedPosts = {
      entries: [
        {
          originMode: "murrtube",
          id: 42,
          savedAt: 1_700_000_000_000,
          videoTitle: "E2E Clip",
          videoThumbUrl: "https://example.com/thumb.jpg",
          videoPageUrl: "https://murrtube.net/v/e2eclip",
          videoMurrtubeShortCode: "e2eclip",
          videoUploader: "artist",
        },
      ],
      collections: [
        {
          id: "c_e2e_continue",
          name: "E2E Continue",
          order: 0,
          postKeys: ["murrtube:42"],
        },
      ],
      continueByCollectionId: {
        c_e2e_continue: { postKey: "murrtube:42", updatedAt: 1_700_000_000_100 },
      },
    };
    const out = join(
      process.cwd(),
      "e2e/fixtures/continue-reading-state.json",
    );
    writeFileSync(out, `${JSON.stringify(toPlain(state), null, 2)}\n`);
    expect(state.savedPosts.continueByCollectionId.c_e2e_continue).toBeTruthy();
  });
});