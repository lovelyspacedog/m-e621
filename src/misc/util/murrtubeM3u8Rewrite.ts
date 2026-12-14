/** Rewrite Murrtube HLS playlists for same-origin /api/murrtube/media proxy. */

export const murrtubeMediaHostAllowed = (url: string): boolean => {
  try {
    const u = new URL(url);
    const h = u.hostname.toLowerCase();
    return u.protocol === "https:" && (
      h === "storage.murrtube.net" || h.endsWith(".murrtube.net")
    );
  } catch {
    return false;
  }
};

const URI_ATTR = /URI="([^"]+)"/g;

export const murrtubeProxyMediaUrl = (
  absoluteUrl: string,
  proxyOrigin: string,
): string => {
  const origin = proxyOrigin.replace(/\/$/, "");
  return `${origin}/api/murrtube/media?url=${encodeURIComponent(absoluteUrl)}`;
};

const rewriteUriAttributes = (
  line: string,
  base: URL,
  proxyOrigin: string,
): string =>
  line.replace(URI_ATTR, (_match, uri: string) => {
    try {
      const abs = new URL(uri, base).href;
      if (!murrtubeMediaHostAllowed(abs)) return `URI="${uri}"`;
      return `URI="${murrtubeProxyMediaUrl(abs, proxyOrigin)}"`;
    } catch {
      return `URI="${uri}"`;
    }
  });

/** `playlistUrl` must be the upstream absolute m3u8 URL (storage.murrtube.net). */
export const rewriteMurrtubeM3u8 = (
  body: string,
  playlistUrl: string,
  proxyOrigin: string,
): string => {
  const base = new URL(playlistUrl);
  return body
    .split("\n")
    .map((line) => {
      if (line.includes('URI="')) {
        return rewriteUriAttributes(line, base, proxyOrigin);
      }
      const t = line.trim();
      if (!t || t.startsWith("#")) return line;
      try {
        const abs = new URL(t, base).href;
        if (!murrtubeMediaHostAllowed(abs)) return line;
        return murrtubeProxyMediaUrl(abs, proxyOrigin);
      } catch {
        return line;
      }
    })
    .join("\n");
};