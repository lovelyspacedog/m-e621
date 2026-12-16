import { defineStore } from "pinia";
import { computed } from "vue";
import {
  normalizeReaderColorPreset,
  normalizeReaderColumnWidth,
  normalizeReaderFontScale,
  normalizeReaderTheme,
} from "@/misc/util/readerTheme";
import type {
  ReaderColorPreset,
  ReaderColumnWidth,
  ReaderFontScale,
  ReaderThemeState,
} from "./types";
import { useMainStore } from "./state";

const syncNewsMirror = (
  main: ReturnType<typeof useMainStore>,
  theme: ReaderThemeState,
) => {
  if (!main.news) return;
  main.news.readerFontScale = theme.fontScale;
  main.news.readerWidth = theme.columnWidth;
};

export const ensureReaderTheme = (
  main: ReturnType<typeof useMainStore>,
): ReaderThemeState => {
  if (!main.reader) {
    main.reader = normalizeReaderTheme({
      fontScale: main.news?.readerFontScale,
      columnWidth: main.news?.readerWidth,
      colorPreset: "default",
    });
  }
  main.reader = normalizeReaderTheme(main.reader);
  syncNewsMirror(main, main.reader);
  return main.reader;
};

export const useReaderThemeStore = defineStore("reader-theme", () => {
  const main = useMainStore();

  const theme = computed(() => ensureReaderTheme(main));

  const fontScale = computed({
    get: (): ReaderFontScale =>
      normalizeReaderFontScale(theme.value.fontScale),
    set: (value: ReaderFontScale) => {
      theme.value.fontScale = normalizeReaderFontScale(value);
      syncNewsMirror(main, theme.value);
    },
  });

  const columnWidth = computed({
    get: (): ReaderColumnWidth =>
      normalizeReaderColumnWidth(theme.value.columnWidth),
    set: (value: ReaderColumnWidth) => {
      theme.value.columnWidth = normalizeReaderColumnWidth(value);
      syncNewsMirror(main, theme.value);
    },
  });

  const colorPreset = computed({
    get: (): ReaderColorPreset =>
      normalizeReaderColorPreset(theme.value.colorPreset),
    set: (value: ReaderColorPreset) => {
      theme.value.colorPreset = normalizeReaderColorPreset(value);
    },
  });

  const classNames = computed(() => {
    const t = theme.value;
    return [
      "shared-reader-root",
      `shared-reader--font-${t.fontScale}`,
      `shared-reader--width-${t.columnWidth}`,
      `shared-reader--preset-${t.colorPreset}`,
    ];
  });

  const scrollBgClasses = computed(() => [
    "shared-reader-scroll-bg",
    `shared-reader--preset-${colorPreset.value}`,
  ]);

  return {
    fontScale,
    columnWidth,
    colorPreset,
    classNames,
    scrollBgClasses,
    theme,
  };
});