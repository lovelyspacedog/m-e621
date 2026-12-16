import type { LocalMediaEntry } from "@/misc/util/localMedia";
import type { LocalDuplicateStillGroup } from "@/misc/util/localDuplicateStills";

/** Skip hashing very large stills during an interactive health scan. */
export const LOCAL_STILL_SHA256_MAX_BYTES = 16 * 1024 * 1024;

export const sha256HexFromBlob = async (blob: Blob): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};

export const hashLocalStillEntry = async (
  entry: LocalMediaEntry,
): Promise<string | null> => {
  if (entry.kind !== "image" || !entry.handle) return null;
  if (entry.size > LOCAL_STILL_SHA256_MAX_BYTES) return null;
  try {
    return await sha256HexFromBlob(await entry.handle.getFile());
  } catch {
    return null;
  }
};

/** Groups images with identical bytes (different basenames allowed). */
export const groupSha256DuplicateStills = (
  entries: LocalMediaEntry[],
  shaByRelativePath: Map<string, string>,
): LocalDuplicateStillGroup[] => {
  const buckets = new Map<string, LocalMediaEntry[]>();
  for (const entry of entries) {
    if (entry.kind !== "image") continue;
    const sha = shaByRelativePath.get(entry.relativePath);
    if (!sha) continue;
    const key = `${entry.folderKey}\0${sha}`;
    const list = buckets.get(key) || [];
    list.push(entry);
    buckets.set(key, list);
  }
  const groups: LocalDuplicateStillGroup[] = [];
  for (const [, list] of buckets) {
    if (list.length < 2) continue;
    const first = list[0]!;
    const names = list.map((e) => e.name).sort((a, b) => a.localeCompare(b));
    const uniqueNames = new Set(names.map((n) => n.toLowerCase()));
    groups.push({
      folderKey: first.folderKey,
      folderLabel: first.folderLabel,
      signature:
        uniqueNames.size > 1
          ? `sha256 · ${shaByRelativePath.get(first.relativePath)?.slice(0, 12)}…`
          : `${first.size} · ${first.name}`,
      count: list.length,
      names,
      matchKind: "content",
    });
  }
  return groups.sort(
    (a, b) => b.count - a.count || a.folderLabel.localeCompare(b.folderLabel),
  );
};