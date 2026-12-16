<template>
  <div class="reader-theme-controls d-flex flex-wrap align-center ga-1">
    <v-btn-toggle
      :model-value="reader.fontScale"
      density="compact"
      variant="outlined"
      divided
      mandatory
      @update:model-value="onFont"
    >
      <v-btn value="sm" size="small" aria-label="Smaller text">A−</v-btn>
      <v-btn value="md" size="small" aria-label="Default text">A</v-btn>
      <v-btn value="lg" size="small" aria-label="Larger text">A+</v-btn>
    </v-btn-toggle>
    <v-btn-toggle
      :model-value="reader.columnWidth"
      density="compact"
      variant="outlined"
      divided
      mandatory
      @update:model-value="onWidth"
    >
      <v-btn value="narrow" size="small" aria-label="Narrow column" icon>
        <v-icon size="small">mdi-arrow-collapse-horizontal</v-icon>
      </v-btn>
      <v-btn value="normal" size="small" aria-label="Normal column" icon>
        <v-icon size="small">mdi-arrow-expand-horizontal</v-icon>
      </v-btn>
      <v-btn value="wide" size="small" aria-label="Wide column" icon>
        <v-icon size="small">mdi-arrow-left-right</v-icon>
      </v-btn>
    </v-btn-toggle>
    <v-btn-toggle
      :model-value="reader.colorPreset"
      density="compact"
      variant="outlined"
      divided
      mandatory
      @update:model-value="onPreset"
    >
      <v-btn value="default" size="small">Default</v-btn>
      <v-btn value="sepia" size="small">Sepia</v-btn>
      <v-btn value="oled" size="small">OLED</v-btn>
    </v-btn-toggle>
  </div>
</template>

<script setup lang="ts">
import { useReaderThemeStore } from "@/services/ReaderThemeStore";
import type {
  ReaderColorPreset,
  ReaderFontScale,
  ReaderColumnWidth,
} from "@/services/types";

const reader = useReaderThemeStore();

const onFont = (value: unknown) => {
  if (value === "sm" || value === "md" || value === "lg") {
    reader.fontScale = value as ReaderFontScale;
  }
};

const onWidth = (value: unknown) => {
  if (value === "narrow" || value === "normal" || value === "wide") {
    reader.columnWidth = value as ReaderColumnWidth;
  }
};

const onPreset = (value: unknown) => {
  if (value === "default" || value === "sepia" || value === "oled") {
    reader.colorPreset = value as ReaderColorPreset;
  }
};
</script>

<style scoped>
.reader-theme-controls {
  flex: 0 0 auto;
}
</style>