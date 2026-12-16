import type { LocalMediaEntry } from "@/misc/util/localMedia";
import { duplicateStillCountsForFolder } from "@/misc/util/localDuplicateStills";

export type LocalFolderHealthRow = {
  folderKey: string;
  folderLabel: string;
  /** No `.me621-tags.json` at the browse root. */
  tagsSidecarMissing: boolean;
  /** IDB/extra tags exist but the on-disk sidecar file is absent. */
  tagsSidecarOutOfSync: boolean;
  orphanSidecarPathCount: number;
  orphanFavoritePathCount: number;
  remuxCandidateCount: number;
  untaggedStillCount: number;
  /** Groups of stills with identical size + basename in this folder. */
  duplicateStillGroupCount: number;
  duplicateStillFileCount: number;
};

export const buildFolderHealthRow = (args: {
  folderKey: string;
  folderLabel: string;
  entries: LocalMediaEntry[];
  extraTagsByPath: Record<string, string[]>;
  favoritePaths: Iterable<string>;
  tagsSidecarOnDisk: boolean;
}): LocalFolderHealthRow => {
  const paths = new Set(args.entries.map((e) => e.relativePath));
  let orphanSidecarPathCount = 0;
  for (const path of Object.keys(args.extraTagsByPath)) {
    if (!paths.has(path)) orphanSidecarPathCount += 1;
  }
  let orphanFavoritePathCount = 0;
  for (const path of args.favoritePaths) {
    if (!paths.has(path)) orphanFavoritePathCount += 1;
  }
  const remuxCandidateCount = args.entries.filter(
    (e) => e.kind === "video" && !e.playable,
  ).length;
  const untaggedStillCount = args.entries.filter(
    (e) => e.kind === "image" && e.extraTags.length === 0,
  ).length;
  const hasExtraTags = Object.keys(args.extraTagsByPath).length > 0;
  const dupes = duplicateStillCountsForFolder(args.entries);
  return {
    folderKey: args.folderKey,
    folderLabel: args.folderLabel,
    tagsSidecarMissing: !args.tagsSidecarOnDisk,
    tagsSidecarOutOfSync: hasExtraTags && !args.tagsSidecarOnDisk,
    orphanSidecarPathCount,
    orphanFavoritePathCount,
    remuxCandidateCount,
    untaggedStillCount,
    duplicateStillGroupCount: dupes.groupCount,
    duplicateStillFileCount: dupes.fileCount,
  };
};