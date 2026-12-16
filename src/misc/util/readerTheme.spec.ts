import { describe, expect, it } from "vitest";
import {
  normalizeReaderTheme,
  readerThemeClasses,
} from "./readerTheme";

describe("readerTheme", () => {
  it("normalizes partial theme", () => {
    expect(normalizeReaderTheme({ fontScale: "lg" })).toEqual({
      fontScale: "lg",
      columnWidth: "normal",
      colorPreset: "default",
    });
  });

  it("builds CSS class list", () => {
    expect(
      readerThemeClasses(
        normalizeReaderTheme({
          fontScale: "sm",
          columnWidth: "wide",
          colorPreset: "sepia",
        }),
      ),
    ).toEqual([
      "shared-reader-root",
      "shared-reader--font-sm",
      "shared-reader--width-wide",
      "shared-reader--preset-sepia",
    ]);
  });
});