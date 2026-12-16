import type { ReaderThemeState } from "@/services/types";

export const normalizeReaderFontScale = (
  raw: unknown,
): ReaderThemeState["fontScale"] =>
  raw === "sm" || raw === "lg" ? raw : "md";

export const normalizeReaderColumnWidth = (
  raw: unknown,
): ReaderThemeState["columnWidth"] =>
  raw === "narrow" || raw === "wide" ? raw : "normal";

export const normalizeReaderColorPreset = (
  raw: unknown,
): ReaderThemeState["colorPreset"] =>
  raw === "sepia" || raw === "oled" ? raw : "default";

export const normalizeReaderTheme = (
  raw: Partial<ReaderThemeState> | undefined,
): ReaderThemeState => ({
  fontScale: normalizeReaderFontScale(raw?.fontScale),
  columnWidth: normalizeReaderColumnWidth(raw?.columnWidth),
  colorPreset: normalizeReaderColorPreset(raw?.colorPreset),
});

/** CSS class list for long-form / scroll readers (News, stories, scroll mode). */
export const readerThemeClasses = (
  theme: ReaderThemeState,
): string[] => [
  "shared-reader-root",
  `shared-reader--font-${theme.fontScale}`,
  `shared-reader--width-${theme.columnWidth}`,
  `shared-reader--preset-${theme.colorPreset}`,
];