/**
 * Detect Shockwave / SWF posts consistently across feed, fullscreen, and Inkbunny viewer.
 */

type FlashHints = {
  ext?: string | null;
  url?: string | null;
  mime?: string | null;
  fileName?: string | null;
  faType?: string | null;
};

export function urlLooksLikeSwf(url?: string | null): boolean {
  if (!url) return false;
  try {
    const path = new URL(url, "https://local.invalid").pathname.toLowerCase();
    return path.endsWith(".swf");
  } catch {
    return url.toLowerCase().includes(".swf");
  }
}

export function mimeLooksLikeFlash(mime?: string | null): boolean {
  const m = (mime || "").toLowerCase();
  return m.includes("flash") || m.includes("shockwave");
}

/** Shared detector for Ruffle-backed posts (e621, FA, Inkbunny, proxied Local). */
export function looksLikeSwf(hints: FlashHints): boolean {
  const ext = (hints.ext || "").toLowerCase();
  if (ext === "swf") return true;
  if (mimeLooksLikeFlash(hints.mime)) return true;
  const name = (hints.fileName || "").toLowerCase();
  if (name.endsWith(".swf")) return true;
  if (urlLooksLikeSwf(hints.url)) return true;
  const fa = (hints.faType || "").toLowerCase();
  return fa === "flash";
}

type SwfCapablePost = {
  file?: { ext?: string; url?: string | null } | null;
  __meta?: {
    furaffinity?: { faType?: string } | null;
    inkbunny?: {
      files?: Array<{ mimetype?: string; file_name?: string }> | null;
    } | null;
  } | null;
};

export function postIsSwf(post: SwfCapablePost | null | undefined): boolean {
  if (!post) return false;
  const ibFile = post.__meta?.inkbunny?.files?.[0];
  return looksLikeSwf({
    ext: post.file?.ext,
    url: post.file?.url,
    faType: post.__meta?.furaffinity?.faType,
    mime: ibFile?.mimetype,
    fileName: ibFile?.file_name,
  });
}