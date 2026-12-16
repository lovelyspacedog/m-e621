import { describe, expect, it } from "vitest";
import {
  DEFAULT_SAVE_LOCAL_PATH_TEMPLATE,
  formatSaveLocalDestinationSummary,
} from "./saveLocalPathPresets";

describe("saveLocalPathPresets", () => {
  it("summarizes folder and template", () => {
    expect(
      formatSaveLocalDestinationSummary(DEFAULT_SAVE_LOCAL_PATH_TEMPLATE, "Refs"),
    ).toContain("Refs");
    expect(formatSaveLocalDestinationSummary("%id%.%ext%", null)).toContain(
      "Browser download",
    );
  });
});