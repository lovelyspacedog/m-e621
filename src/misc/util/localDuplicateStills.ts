import type { LocalMediaEntry } from "@/misc/util/localMedia";

export type LocalDuplicateStillGroup = {
  folderKey: string;
  folderLabel: string;
  /** Same folder, file size, and basename (case-insensitive). */
  signature: string;
  count: number;
  names: string[];
  /** `content` = identical SHA-256 bytes; `perceptual` = similar dHash. */
  matchKind?: "basename" | "content" | "perceptual";
};

const stillDuplicateKey = (entry: LocalMediaEntry) =>
  `${entry.folderKey}\0${entry.size}\0${entry.name.toLowerCase()}`;

export const groupDuplicateStills = (
  entries: LocalMediaEntry[],
): LocalDuplicateStillGroup[] => {
  const buckets = new Map<string, LocalMediaEntry[]>();
  for (const entry of entries) {
    if (entry.kind !== "image") continue;
    const key = stillDuplicateKey(entry);
    const row = buckets.get(key) || [];
    row.push(entry);
    buckets.set(key, row);
  }
  const groups: LocalDuplicateStillGroup[] = [];
  for (const [, list] of buckets) {
    if (list.length < 2) continue;
    const first = list[0]!;
    groups.push({
      folderKey: first.folderKey,
      folderLabel: first.folderLabel,
      signature: `${first.size} · ${first.name}`,
      count: list.length,
      names: list.map((e) => e.name).sort((a, b) => a.localeCompare(b)),
      matchKind: "basename",
    });
  }
  return groups.sort(
    (a, b) => b.count - a.count || a.folderLabel.localeCompare(b.folderLabel),
  );
};

export const duplicateStillCountsForFolder = (
  entries: LocalMediaEntry[],
): { groupCount: number; fileCount: number } => {
  const groups = groupDuplicateStills(entries);
  let fileCount = 0;
  for (const g of groups) fileCount += g.count;
  return { groupCount: groups.length, fileCount };
};