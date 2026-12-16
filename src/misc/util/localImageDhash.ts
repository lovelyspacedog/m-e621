import type { LocalMediaEntry } from "@/misc/util/localMedia";
import type { LocalDuplicateStillGroup } from "@/misc/util/localDuplicateStills";
import { LOCAL_STILL_SHA256_MAX_BYTES } from "@/misc/util/localStillSha256";

export const LOCAL_DHASH_MAX_IMAGES = 80;
export const LOCAL_DHASH_DEFAULT_MAX_HAMMING = 8;

const DHASH_W = 9;
const DHASH_H = 8;

export const hammingHex64 = (a: string, b: string): number => {
  if (a.length !== 16 || b.length !== 16) return 64;
  let dist = 0;
  for (let i = 0; i < 16; i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    while (x > 0) {
      dist += x & 1;
      x >>= 1;
    }
  }
  return dist;
};

/** Difference hash (64-bit) from 9×8 grayscale thumbnail. */
export const dHashHexFromImageBitmap = (bitmap: ImageBitmap): string => {
  const canvas =
    typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(DHASH_W, DHASH_H)
      : document.createElement("canvas");
  canvas.width = DHASH_W;
  canvas.height = DHASH_H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2d unavailable");
  ctx.drawImage(bitmap, 0, 0, DHASH_W, DHASH_H);
  const data = ctx.getImageData(0, 0, DHASH_W, DHASH_H).data;
  const gray: number[] = [];
  for (let y = 0; y < DHASH_H; y++) {
    for (let x = 0; x < DHASH_W; x++) {
      const i = (y * DHASH_W + x) * 4;
      gray.push(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!);
    }
  }
  let bits = "";
  for (let y = 0; y < DHASH_H; y++) {
    for (let x = 0; x < DHASH_W - 1; x++) {
      bits += gray[y * DHASH_W + x]! > gray[y * DHASH_W + x + 1]! ? "1" : "0";
    }
  }
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
};

export const dHashHexFromBlob = async (blob: Blob): Promise<string> => {
  const bitmap = await createImageBitmap(blob);
  try {
    return dHashHexFromImageBitmap(bitmap);
  } finally {
    bitmap.close();
  }
};

export const dhashLocalStillEntry = async (
  entry: LocalMediaEntry,
): Promise<string | null> => {
  if (entry.kind !== "image" || !entry.handle) return null;
  if (entry.size > LOCAL_STILL_SHA256_MAX_BYTES) return null;
  try {
    return await dHashHexFromBlob(await entry.handle.getFile());
  } catch {
    return null;
  }
};

/** Cluster stills whose dHash is within `maxHamming` (same folder, transitive). */
export const groupPerceptualSimilarStills = (
  entries: LocalMediaEntry[],
  dhashByRelativePath: Map<string, string>,
  maxHamming = LOCAL_DHASH_DEFAULT_MAX_HAMMING,
): LocalDuplicateStillGroup[] => {
  const nodes: LocalMediaEntry[] = entries.filter(
    (e) => e.kind === "image" && dhashByRelativePath.has(e.relativePath),
  );
  if (nodes.length < 2) return [];

  const parent = new Map<string, string>();
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cur = id;
    while (cur !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const node of nodes) parent.set(node.relativePath, node.relativePath);

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]!;
    const ha = dhashByRelativePath.get(a.relativePath)!;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]!;
      if (a.folderKey !== b.folderKey) continue;
      const hb = dhashByRelativePath.get(b.relativePath)!;
      if (hammingHex64(ha, hb) <= maxHamming) {
        union(a.relativePath, b.relativePath);
      }
    }
  }

  const buckets = new Map<string, LocalMediaEntry[]>();
  for (const node of nodes) {
    const root = find(node.relativePath);
    const list = buckets.get(root) || [];
    list.push(node);
    buckets.set(root, list);
  }

  const groups: LocalDuplicateStillGroup[] = [];
  for (const cluster of buckets.values()) {
    if (cluster.length < 2) continue;
    const first = cluster[0]!;
    groups.push({
      folderKey: first.folderKey,
      folderLabel: first.folderLabel,
      signature: `dHash ≤${maxHamming}`,
      count: cluster.length,
      names: cluster.map((e) => e.name).sort((a, b) => a.localeCompare(b)),
      matchKind: "perceptual",
    });
  }
  return groups.sort(
    (a, b) => b.count - a.count || a.folderLabel.localeCompare(b.folderLabel),
  );
};