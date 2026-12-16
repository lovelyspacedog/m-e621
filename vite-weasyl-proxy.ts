/**
 * Vite-dev Weasyl proxy matching serve.py /api/weasyl/*.
 * Production uses serve.py's Python proxy with html.parser scraping;
 * this handles the same routes for `npm run dev`.
 * HTML parsers live in src/worker/weasyl/htmlParse.ts (contract-tested).
 */
import type { Plugin } from "vite";
import type { ServerResponse } from "node:http";
import {
  parseWeasylCommentsHtml,
  parseWeasylSearchHtml,
} from "./src/worker/weasyl/htmlParse";

const WEASYL_API_BASE = "https://www.weasyl.com";
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/124.0.0.0 Safari/537.36 me621-weasyl-proxy/1.0";

function readBody(req: { on: Function }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

// ---------------------------------------------------------------------------
// Proxy helpers
// ---------------------------------------------------------------------------

function weasylHostOk(url: URL): boolean {
  return (
    url.protocol === "https:" &&
    (url.hostname === "weasyl.com" || url.hostname === "www.weasyl.com")
  );
}

async function fetchWeasyl(url: string, init: RequestInit, hops = 0): Promise<Response> {
  if (hops > 5) throw new Error("too many redirects");
  const parsed = new URL(url);
  if (!weasylHostOk(parsed)) throw new Error("redirect target not allowed");
  const resp = await fetch(url, { ...init, redirect: "manual" });
  if ([301, 302, 303, 307, 308].includes(resp.status)) {
    const loc = resp.headers.get("location");
    if (!loc) throw new Error("redirect without Location");
    const next = new URL(loc, url);
    if (!weasylHostOk(next)) throw new Error("redirect target not allowed");
    const keepBody = resp.status === 307 || resp.status === 308;
    return fetchWeasyl(
      next.toString(),
      {
        ...init,
        method: keepBody ? init.method : "GET",
        body: keepBody ? init.body : undefined,
      },
      hops + 1,
    );
  }
  return resp;
}

async function weasylApiRequest(
  url: string,
  apiKey?: string | null,
): Promise<{ body: Buffer; status: number; contentType: string }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": UA,
  };
  if (apiKey) headers["X-Weasyl-API-Key"] = apiKey;

  try {
    const resp = await fetchWeasyl(url, { headers });
    const body = Buffer.from(await resp.arrayBuffer());
    const contentType = resp.headers.get("content-type") || "application/json";
    return { body, status: resp.status, contentType };
  } catch (err) {
    const body = Buffer.from(JSON.stringify({ error: { name: String(err) } }));
    return { body, status: 502, contentType: "application/json" };
  }
}

function sendJson(
  res: ServerResponse,
  status: number,
  data: unknown,
): void {
  const body = Buffer.from(JSON.stringify(data));
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.end(body);
}

function sendBuffer(
  res: ServerResponse,
  status: number,
  body: Buffer,
  _contentType: string,
): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.end(body);
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

export function weasylProxy(): Plugin {
  return {
    name: "weasyl-proxy",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || "").split("?")[0];
        if (!urlPath.startsWith("/api/weasyl/")) {
          next();
          return;
        }

        const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
        const params = new URLSearchParams(qs);
        const apiKey =
          (typeof req.headers["x-weasyl-api-key"] === "string" &&
            req.headers["x-weasyl-api-key"]) ||
          params.get("key") ||
          undefined;

        try {
          // ── GET /api/weasyl/frontpage ────────────────────────────────────
          if (urlPath === "/api/weasyl/frontpage") {
            const fwd = new URLSearchParams();
            for (const key of ["count", "since"]) {
              const v = params.get(key);
              if (v !== null) fwd.set(key, v);
            }
            const { body, status, contentType } = await weasylApiRequest(
              `${WEASYL_API_BASE}/api/submissions/frontpage?${fwd}`,
              apiKey,
            );
            sendBuffer(res, status, body, contentType);
            return;
          }

          // ── GET /api/weasyl/whoami ───────────────────────────────────────
          if (urlPath === "/api/weasyl/whoami") {
            if (!apiKey) {
              sendJson(res, 401, { error: { name: "Unauthorized" } });
              return;
            }
            const { body, status, contentType } = await weasylApiRequest(
              `${WEASYL_API_BASE}/api/whoami`,
              apiKey,
            );
            sendBuffer(res, status, body, contentType);
            return;
          }

          // ── GET /api/weasyl/submission/<id> ─────────────────────────────
          const subMatch = /^\/api\/weasyl\/submission\/(\d+)$/.exec(urlPath);
          if (subMatch) {
            const { body, status, contentType } = await weasylApiRequest(
              `${WEASYL_API_BASE}/api/submissions/${subMatch[1]}/view?anyway=1`,
              apiKey,
            );
            sendBuffer(res, status, body, contentType);
            return;
          }

          // ── GET /api/weasyl/gallery/<login> ─────────────────────────────
          const galleryMatch = /^\/api\/weasyl\/gallery\/([^/]+)$/.exec(urlPath);
          if (galleryMatch) {
            const fwd = new URLSearchParams();
            for (const key of ["count", "nextid", "backid", "folderid", "since"]) {
              const v = params.get(key);
              if (v !== null) fwd.set(key, v);
            }
            const { body, status, contentType } = await weasylApiRequest(
              `${WEASYL_API_BASE}/api/users/${galleryMatch[1]}/gallery?${fwd}`,
              apiKey,
            );
            sendBuffer(res, status, body, contentType);
            return;
          }

          // ── GET /api/weasyl/messages/submissions ────────────────────────
          if (urlPath === "/api/weasyl/messages/submissions") {
            const fwd = new URLSearchParams();
            for (const key of ["count", "backtime", "nexttime"]) {
              const v = params.get(key);
              if (v !== null) fwd.set(key, v);
            }
            const { body, status, contentType } = await weasylApiRequest(
              `${WEASYL_API_BASE}/api/messages/submissions?${fwd}`,
              apiKey,
            );
            sendBuffer(res, status, body, contentType);
            return;
          }

          // ── GET /api/weasyl/favorites/<login> ───────────────────────────
          const favesMatch = /^\/api\/weasyl\/favorites\/([^/]+)$/.exec(urlPath);
          if (favesMatch) {
            const fwd = new URLSearchParams();
            for (const key of ["count", "nextid", "backid"]) {
              const v = params.get(key);
              if (v !== null) fwd.set(key, v);
            }
            let { body, status, contentType } = await weasylApiRequest(
              `${WEASYL_API_BASE}/api/users/${favesMatch[1]}/favorites?${fwd}`,
              apiKey,
            );
            if (status === 404 || status === 405) {
              ({ body, status, contentType } = await weasylApiRequest(
                `${WEASYL_API_BASE}/api/users/${favesMatch[1]}/gallery?${fwd}`,
                apiKey,
              ));
            }
            sendBuffer(res, status, body, contentType);
            return;
          }

          // ── GET /api/weasyl/user/<login> ─────────────────────────────────
          const userMatch = /^\/api\/weasyl\/user\/([^/]+)$/.exec(urlPath);
          if (userMatch) {
            const { body, status, contentType } = await weasylApiRequest(
              `${WEASYL_API_BASE}/api/users/${userMatch[1]}/view`,
              apiKey,
            );
            sendBuffer(res, status, body, contentType);
            return;
          }

          // ── GET/POST /api/weasyl/submission/<id>/comments ───────────────
          const commentsMatch = /^\/api\/weasyl\/submission\/(\d+)\/comments$/.exec(urlPath);
          if (commentsMatch) {
            const submitid = commentsMatch[1];
            const cookies =
              (req.headers["x-weasyl-cookies"] as string | undefined) ||
              params.get("cookies") ||
              "";
            const owner = params.get("owner") || "";

            if (req.method === "POST") {
              if (!cookies.trim()) {
                sendJson(res, 401, {
                  ok: false,
                  message: "Log in with Weasyl session cookies to comment",
                });
                return;
              }
              const raw = await readBody(req);
              let content = "";
              try {
                const parsed = JSON.parse(raw.toString("utf8")) as {
                  content?: string;
                  body?: string;
                  owner?: string;
                };
                content = String(parsed.content || parsed.body || "").trim();
                if (!owner && parsed.owner) {
                  // prefer query owner; body owner as fallback via local
                }
              } catch {
                content = "";
              }
              if (!content) {
                sendJson(res, 400, { ok: false, message: "content required" });
                return;
              }
              // Resolve owner for form page when missing
              let ownerLogin = owner;
              if (!ownerLogin) {
                const view = await weasylApiRequest(
                  `${WEASYL_API_BASE}/api/submissions/${submitid}/view?anyway=1`,
                  apiKey,
                );
                try {
                  const j = JSON.parse(view.body.toString("utf8")) as {
                    owner_login?: string;
                  };
                  ownerLogin = j.owner_login || "";
                } catch {
                  ownerLogin = "";
                }
              }
              const pagePath = ownerLogin
                ? `/~${encodeURIComponent(ownerLogin)}/submissions/${submitid}`
                : `/submission/${submitid}`;
              const pageHeaders: Record<string, string> = {
                Accept: "text/html,application/xhtml+xml,*/*",
                "User-Agent": UA,
                Cookie: cookies,
                Origin: WEASYL_API_BASE,
                Referer: `${WEASYL_API_BASE}${pagePath}`,
              };
              if (apiKey) pageHeaders["X-Weasyl-API-Key"] = apiKey;
              const pageResp = await fetchWeasyl(`${WEASYL_API_BASE}${pagePath}`, {
                headers: pageHeaders,
              });
              const pageHtml = await pageResp.text();
              if (!/class="comment-form"|name="content"/i.test(pageHtml)) {
                sendJson(res, 502, {
                  ok: false,
                  message:
                    "Could not find Weasyl comment form (login/cookies required?)",
                });
                return;
              }
              const formData = new URLSearchParams();
              formData.set("submitid", submitid);
              formData.set("parentid", "");
              formData.set("content", content);
              const postResp = await fetchWeasyl(`${WEASYL_API_BASE}/submit/comment`, {
                method: "POST",
                headers: {
                  ...pageHeaders,
                  "Content-Type": "application/x-www-form-urlencoded",
                },
                body: formData.toString(),
                redirect: "manual",
              });
              if (postResp.status >= 400 && postResp.status < 500) {
                sendJson(res, postResp.status, {
                  ok: false,
                  message: `Weasyl comment rejected (${postResp.status})`,
                });
                return;
              }
              if (postResp.status >= 500) {
                sendJson(res, 502, {
                  ok: false,
                  message: `Weasyl comment failed (${postResp.status})`,
                });
                return;
              }
              sendJson(res, 200, { ok: true });
              return;
            }

            // GET — scrape comments from submission HTML
            let ownerLogin = owner;
            if (!ownerLogin) {
              const view = await weasylApiRequest(
                `${WEASYL_API_BASE}/api/submissions/${submitid}/view?anyway=1`,
                apiKey,
              );
              try {
                const j = JSON.parse(view.body.toString("utf8")) as {
                  owner_login?: string;
                };
                ownerLogin = j.owner_login || "";
              } catch {
                ownerLogin = "";
              }
            }
            const pagePath = ownerLogin
              ? `/~${encodeURIComponent(ownerLogin)}/submissions/${submitid}`
              : `/submission/${submitid}`;
            const headers: Record<string, string> = {
              Accept: "text/html,application/xhtml+xml,*/*",
              "User-Agent": UA,
              Referer: WEASYL_API_BASE + "/",
            };
            if (apiKey) headers["X-Weasyl-API-Key"] = apiKey;
            if (cookies) headers.Cookie = cookies;
            const resp = await fetchWeasyl(`${WEASYL_API_BASE}${pagePath}`, { headers });
            if (!resp.ok) {
              sendJson(res, resp.status, {
                ok: false,
                message: `Weasyl page returned ${resp.status}`,
              });
              return;
            }
            const html = await resp.text();
            const comments = parseWeasylCommentsHtml(html, Number(submitid));
            sendJson(res, 200, { comments });
            return;
          }

          // ── GET /api/weasyl/search ───────────────────────────────────────
          if (urlPath === "/api/weasyl/search") {
            const q = params.get("q") || "";
            if (!q) {
              // Redirect to frontpage when no query
              const fwd = new URLSearchParams();
              const count = params.get("count");
              if (count) fwd.set("count", count);
              const { body, status, contentType } = await weasylApiRequest(
                `${WEASYL_API_BASE}/api/submissions/frontpage?${fwd}`,
                apiKey,
              );
              sendBuffer(res, status, body, contentType);
              return;
            }

            const scrapeParams = new URLSearchParams({ q, find: "submit" });
            const nextid = params.get("nextid");
            if (nextid) scrapeParams.set("nextid", nextid);
            const orderby = params.get("orderby");
            if (orderby === "popular") scrapeParams.set("orderby", "faves");

            const scrapeUrl = `${WEASYL_API_BASE}/search?${scrapeParams}`;
            const headers: Record<string, string> = {
              Accept: "text/html,application/xhtml+xml,*/*",
              "Accept-Language": "en-US,en;q=0.9",
              "User-Agent": UA,
            };
            if (apiKey) headers["X-Weasyl-API-Key"] = apiKey;

            const resp = await fetchWeasyl(scrapeUrl, { headers });
            if (!resp.ok) {
              sendJson(res, resp.status, { ok: false, message: `Weasyl search returned ${resp.status}` });
              return;
            }
            const html = await resp.text();
            const result = parseWeasylSearchHtml(html);
            sendJson(res, 200, result);
            return;
          }

          // Unknown /api/weasyl/* path
          sendJson(res, 404, { ok: false, message: "not found" });
        } catch (err) {
          sendJson(res, 502, { ok: false, message: String(err) });
        }
      });
    },
  };
}
