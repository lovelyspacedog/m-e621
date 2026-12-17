# PawDeck — full browser feature checklist (MCP agent)

Runnable end-to-end verification for a **browser automation agent** (Grok + MCP, Playwright-style tools, etc.) against a deployed PawDeck instance.

**Default base URL:** `https://pawdeck.tonypup.box.ca`  
(Hash router — URLs look like `BASE_URL/#/posts`, `/#/home`, `/#/saved`.)

**Related docs:** [GUEST-TEST-CHECKLIST.md](./GUEST-TEST-CHECKLIST.md) (guest-only slice), [NEXT-SLATE-BROWSER-TESTS.md](./NEXT-SLATE-BROWSER-TESTS.md) (targeted regression runs).

---

## How to run this checklist

1. Replace `BASE_URL` below with your target (production or `http://localhost:5173/#/` / `http://localhost:8080/#/` during dev).
2. Prefer **visible text**, **aria-label**, and **role** selectors over CSS classes.
3. Mark each checkbox `[x]` only when steps pass; on fail, leave `[ ]` and add a **one-line note** in your report.
4. After deploys, if behavior looks stale: DevTools → Application → Service Workers → **Unregister** → clear site data → hard reload (PWA may serve an old bundle).
5. Sections tagged **(auth)** need credentials in Settings → Account for that site. Sections tagged **(skip browser)** are desktop/Tauri or operator-only — document `SKIP` with reason.
6. **Video** tests: Post settings → **SFW only OFF**; enable **Video mode** before using Video hub / Murrtube / Badpups.

### Suggested profiles

| Profile | Use for |
| --- | --- |
| **Guest** | Incognito, empty Account — covers ~60% of UI |
| **Signed-in** | e621 API key + at least one of FA / IB / Federated children — Following, faves, push |
| **Local folder** | Chromium folder picker or Tauri desktop — Local library sections |

Run **Guest** first, then **Signed-in** for sections marked **(auth)**.

---

## 0 · Global setup

- [ ] Open `BASE_URL/#/` — `#app` mounts; no blocking console errors on first paint
- [ ] Record **build hash** (landing footer / Settings → Info) for the report
- [ ] Landing loads: site-mode chips, Browse posts, Scent Marks, Settings gear
- [ ] Hard refresh once — no infinite loading on landing
- [ ] Browser **back/forward** between two hash routes works
- [ ] Mobile/narrow: sidebar drawer opens/closes; navigating a link closes drawer

---

## 1 · Shell, navigation, command palette

- [ ] Site switcher: e621 → blep → Federated → News → Local (each changes mode context)
- [ ] **Home** `/#/home` — shortcuts match active mode (not empty/error)
- [ ] Header **Recent searches** menu (browse search history — not full route history)
- [ ] **SFW only** shield toggles; with SFW on, **Video** mode not offered / Video demotes to e621
- [ ] Settings gear: overlay on desktop width, full page on narrow viewport
- [ ] **Command palette** — `Ctrl+K` / `Meta+K` opens; search `posts`, `saved`, `pools`, `news`, a tool name, a settings row — selection navigates correctly
- [ ] Command palette: jump to a **saved search**, **collection**, or **Local smart folder** (if any exist)
- [ ] App bar **Downloads** (`aria-label="Downloads"` or visible “Downloads”) opens menu

---

## 2 · Landing & info

- [ ] Site-mode chips update selection; **Browse posts** opens `/#/posts` for selected mode
- [ ] **Scent Marks** → `/#/scent-marks`
- [ ] **Info** dialog: About, Changelog, TOS tabs scroll
- [ ] Tag Wiki snippet loads; **Another page** fetches a different tag
- [ ] Wiki tag click opens in-app e621 search
- [ ] Latest updates / **Show more** modal
- [ ] Footer AGPL / age copy present

---

## 3 · Settings (all modes)

- [ ] Settings **search** finds rows (try “hotkey”, “blacklist”, “layout”, “downloads”)
- [ ] **Appearance** `/#/settings/appearance`: theme, light/dark/system, density, route transitions
- [ ] **Post settings** `/#/settings/posts`: list/grid, compact cards, infinite scroll, toolbar ⋮ vs icons, catalog grid size
- [ ] **Post settings → Downloads**: path presets, token hints, Tauri tray interval **(skip browser** if web only)
- [ ] **Blacklist** `/#/settings/blacklist`: add line; feed hides/blurs per display mode
- [ ] **Blacklist push** **(auth)**: push to signed-in Federated children — snackbar success or per-child errors
- [ ] **History** `/#/settings/history`: browsing records local searches/opens
- [ ] **Backup** `/#/settings/restore`: download **sanitized** JSON — no `apiKey` / password strings in file
- [ ] Backup: preview restore dialog (cancel unless intentional test)
- [ ] **Encrypt host snapshot** **(auth, Expedition)**: toggle exists; push/pull still works or skip with “no host sync”
- [ ] **Host sync** push/pull **(skip** if not `serve.py` / Expedition)
- [ ] **Info**: commit hash visible; Debug toggle does not break app
- [ ] **Shortcuts** `/#/settings/shortcuts` lists hotkeys
- [ ] **Account** `/#/settings/account`: **(auth)** at least one verified login OR confirm empty guest state

---

## 4 · e621 family (e621, blep, Floofgens)

Repeat critical steps on **blep** and **Floofgens** after e621 (search + open post + pools entry).

### Posts feed

- [ ] `/#/posts` — thumbnails load
- [ ] Search bar query returns results; **saved search** from sidebar reruns same query
- [ ] Open post: tags, description, score/favs, notes if present
- [ ] Fullscreen viewer: prev/next; `o` opens source tab (if hotkeys testable)
- [ ] Comments rail shows comments; **(auth)** post comment if account present
- [ ] **(auth)** favorite heart toggles; guest: login prompt or noop (expected)
- [ ] Toolbar ⋮: random, score, media filters change results
- [ ] **Layout** menu: grid, full-width, compact, infinite scroll vs paging
- [ ] **Go to top** after scrolling feed
- [ ] **Why this post?** / taste chips on suggester-linked surfaces where visible

### Pools

- [ ] `/#/pools` — name search returns rows; covers load or placeholder
- [ ] Watch pool (eye); **Watched** section shows entry; +N after updates **(may need revisit)**
- [ ] `/#/pools/:id?origin=e621` — reader pagination, arrow keys, fullscreen cross-chunk
- [ ] `?post=<id>` focuses that page; bare URL does not auto-jump to resume unless Continue used
- [ ] **Save chunk** / browser download works
- [ ] **Home** — pool **Continue reading** row after reading partway **(auth/guest local state)**

### Starred & tools (e621-family)

- [ ] `/#/starred` (alias `/favorites`) — starred tags UI
- [ ] `/#/suggester` → run **(guest:** public username) → results `/#/suggester/result`
- [ ] `/#/analyzer` → sample favorites → `/#/analyzer/result`; export/copy
- [ ] `/#/dash` artist dashboard → `/#/dash/:name` heatmap/stats
- [ ] `/#/parser` DText debug page loads **(e621 only)**

---

## 5 · Federated (unified)

### Search feed

- [ ] Landing **Federated** multi-select chips; selection persists after leaving and returning
- [ ] **Defaults** / **Auth only** presets change enabled children
- [ ] `/#/posts` Search — merged cards by date; **origin badges**
- [ ] Click alternate-origin chip → correct child post
- [ ] Duplicate collapse: one card, other origins as chips (same md5 / heuristics)
- [ ] Disable one child; feed still loads; snackbar on child failure (not hang)
- [ ] **Copy Federated link** — URL has `fed=1`; open in new tab applies children/layout **(credentials stay local)**
- [ ] Open shared link `/#/posts?tags=...&fed=1&...` — children restored

### Following **(auth)**

- [ ] Sidebar **Following** — merged feed for enabled authed children
- [ ] `/#/home` **Federated following** — per-site chips, +N, **Check** updates counts

### Federated Pools

- [ ] `/#/pools` merged name browse; origin badges
- [ ] Open `/#/pools/:id?origin=e621` (or blep/floofgens/furbooru/inkbunny) — reader works
- [ ] Missing `?origin=` on pool reader redirects to pool list (no ID collision crash)
- [ ] **Sites in Pools** toggles including **Tailspace comics** — name search includes comic row
- [ ] Open Tailspace comic from Federated Pools — stays in Federated chrome; back → Pools
- [ ] **Watched Pools & Comics** aggregates +N

### Discovery (Federated-aware)

- [ ] `/#/tools/blacklist-coach` → result — **Federated push preview** per child
- [ ] `/#/tools/taste-diff` — compare collections or profiles → result
- [ ] `/#/tools/pools` Pool-Series Suggester — seeds include Tailspace/Inkbunny where enabled
- [ ] Post Suggester / Analyzer — Federated merges enabled children; snackbar names skipped children on partial failure

---

## 6 · Per-site modes (browse)

For each mode: switch site picker → `/#/posts` → search → open one post. Note Cloudflare / guest limits clearly in report.

| Mode | Checklist |
| --- | --- |
| **FurAffinity** | Search/open submission; **(auth)** following `following:me`; **Journal watch** / `following:journals` **(auth)**; music queue if audio post |
| **Weasyl** | Guest SFW results; **(auth)** API key, **Following** `following:me`; hearts on `favs:me` listed posts (no remote fav toggle) |
| **Furbooru** | Browse/search **(auth** API key for NSFW); pools `?origin=furbooru` |
| **Inkbunny** | Search/open; multi-file **Open as reader** `/inkbunny/gallery/:id`; **(auth)** following; no favorite toggle (expected) |
| **Itaku** | Galleries, following **(auth)** |
| **SoFurry** | Art/music/stories; story fullscreen reader **(auth)** likes/following |
| **Fluffle** | Reverse-image on still ≤4 MiB from post or Local — results or clear error |

---

## 7 · Video hub (Murrtube / Badpups)

- [ ] Post settings: **Video mode ON**, **SFW OFF**
- [ ] Video appears in site picker; `/#/posts` loads video cards (aspect-sized thumbs)
- [ ] Site filter chips (Murrtube/Badpups); date merge
- [ ] Open clip — overview/detail; playback via proxy (`/api/murrtube/*` or `/api/badpups/*`)
- [ ] Layout → **Autoplay video** (Video-only)
- [ ] Bookmark clip → `/#/saved` in Video mode — row shows origin `murrtube` / `badpups`
- [ ] Open saved clip — Refresh if needed; title + thumb; play — HLS/MP4 loads (not immediate error toast)
- [ ] Sanitized backup contains `savedPosts.entries` with video origin fields

---

## 8 · News

- [ ] News mode → `/#/news` — day-grouped articles
- [ ] Source filter chips (Flayrah, Dogpatch, etc.)
- [ ] Open article `/#/news/:source/:id` — reader; images enlarge; text size / column width
- [ ] Mark read/saved; filters `author:` / `tag:` / `source:`
- [ ] **Load older** on paged source
- [ ] Add custom `https` RSS URL (stored locally); chip on feed; page-1 merge
- [ ] Offline or blocked source: others still show; cache message if applicable
- [ ] Legacy `/#/flayrah` redirects to News

---

## 9 · Tailspace

- [ ] `/#/tailspace/posts` — browse
- [ ] `/#/tailspace/comics` — list; open `/#/tailspace/comic/:name`
- [ ] Comic reader: Gallery/Scroll; **Download CBZ**
- [ ] Watch comic; +N on Watched; **Home** continue shortcut after partial read
- [ ] `/#/tailspace/following` **(auth)**
- [ ] Navigating to `/#/suggester` in Tailspace mode redirects to Tailspace posts (not blank)

---

## 10 · u18chan

- [ ] Pick catalog index (not Gore unless enabled in settings)
- [ ] `/#/u18chan/:board` — cards; magazine/grid slider
- [ ] Open thread `/#/u18chan/:board/thread/:id` — OP + replies
- [ ] **Thread / Gallery / Scroll** modes
- [ ] Watch thread; `/#/u18chan/watched`; +N **(may need revisit)**
- [ ] Saved thread bookmark; appears in Saved **(u18chan mode)**
- [ ] Download image; **Download CBZ** from reader
- [ ] Guest reply compose fields present; submit shows site success/error (no PawDeck login)

---

## 11 · Local library

- [ ] Switch to **Local**; grant folder access (Chromium) or Tauri browse roots **(skip** if no folder)
- [ ] Grid lists media; fuzzy search; `folder:` tag filter
- [ ] Heart favorite; filter `type:favorited`
- [ ] Playback resume on reopen (sidecar)
- [ ] **Remux** one file or cancel bulk remux
- [ ] **Fluffle tag** on untagged still ≤4 MiB — `.me621-tags.json` update when permitted
- [ ] **Smart folders** in sidebar — rule filter applies
- [ ] `/#/tools/local-health` — scan folder; orphan/missing sidecar counts; **Review dupes** (basename / SHA-256 / dHash UI)
- [ ] `type:unplayable` or remux deep link from health tool
- [ ] Post Suggester in Local mode using `type:favorited`

---

## 12 · Saved posts & collections

- [ ] `/#/saved` — bookmark from e621 post; remove bookmark
- [ ] Named **collections**: create, assign posts, filter sidebar by collection
- [ ] Open post A then B in collection — **Continue reading** on `/#/home` → `/#/saved?collection=…&resume=1` reopens B
- [ ] Sanitized JSON includes `savedPosts.continueByCollectionId`
- [ ] **Offline Saved cache**: DevTools offline → Saved still shows cached thumb/metadata for prior loads
- [ ] Same **Layout** menu as Posts applies on Saved

---

## 13 · Home hub

- [ ] `/#/home` — Browse posts / Following shortcuts with +N where applicable
- [ ] Saved-search wake +N rows (sidebar + Home)
- [ ] Watched pools/comics links with live +N on source pages
- [ ] **Artist watch**: add artist **Watch**; **Check** on e621 — snackbar; network Booru `posts.json`; cursors under `byMode.e621` (not legacy flat only)
- [ ] Artist row: **blep / floofgens / FA / Inkbunny / Itaku** chips — per-site Check and +N
- [ ] Artist row click → posts search for that artist
- [ ] Cross-post Finder **Watch artist on Home** merges aliases where implemented
- [ ] Teasers to History Insights / Activity heatmap navigate correctly

---

## 14 · Discovery tools (e621-shaped modes)

Blocked in Tailspace / News / u18chan — confirm redirect, not blank page.

- [ ] `/#/tools/radar` → result — artist ranks, mark seen
- [ ] `/#/tools/history` — tag frequency from local history
- [ ] `/#/tools/saved-wake` — check saved searches; +N badges; **wake rules** (score/rating/taste)
- [ ] `/#/tools/cross-post` — Fluffle + heuristic chips; optional Watch artist
- [ ] `/#/tools/similar-artists` → result
- [ ] `/#/tools/taste-pack` — export JSON; import preview (cancel)
- [ ] `/#/tools/activity` — heatmap calendar

---

## 15 · Downloads & offline queue

- [ ] Online: **Save locally** on a post (e621 or Federated) — succeeds or prompts folder
- [ ] DevTools **Offline** → Save locally on another post — queue/snackbar, not silent hang
- [ ] Downloads menu — **Queued saves** with row; **Retry queued** after back online
- [ ] Pool or u18chan **Download CBZ** — **In progress** in Downloads; **Cancel** ends job
- [ ] Download history — completed/failed rows (cap ~20)
- [ ] Settings ↔ Downloads menu **Change destination…** opens Post settings anchor

---

## 16 · Scent Marks

- [ ] `/#/scent-marks` — trail lists marks; pinned first
- [ ] Submit short mark — appears or **Blocked: …** for blocklist
- [ ] Guest cannot pin/delete others’ marks **(admin is VPS operator only)**

---

## 17 · Media, accessibility, PWA

- [ ] Feed GIF animate / video autoplay settings respected
- [ ] Fullscreen slideshow; reduced-motion pauses timing **(if testable)**
- [ ] SWF / Flash post — Ruffle player or chip where applicable
- [ ] Story/PDF/DOCX preview on suitable post type
- [ ] **Queue** toolbar on music-capable mode — audio chain in fullscreen
- [ ] PWA: install prompt or standalone safe-area **(optional)**
- [ ] PWA update banner after deploy **(optional, timing-dependent)**

---

## 18 · Resilience

- [ ] DevTools **Offline**: Local + News usable; remote modes disabled or clear message
- [ ] Failed download → offline queue message; online retry
- [ ] Federated child failure → snackbar; other children still render
- [ ] Invalid hash route → error page, not white screen

---

## 19 · Desktop-only **(skip browser)**

Document **SKIP (Tauri)** in report:

- [ ] System tray Show / Check / Quit
- [ ] Tray periodic notifications + click opens Home
- [ ] Linux desktop sign-in windows for site credentials
- [ ] Tauri Local FS write without Chromium picker

---

## Report template

Paste back after the run:

```markdown
Base URL:
Build hash:
Date:
Profile: guest | signed-in | both

| Section | Result | Notes |
| --- | --- | --- |
| 0 Setup | pass / fail | |
| 1 Shell / palette | pass / fail | |
| 2 Landing | pass / fail | |
| 3 Settings | pass / fail / partial | |
| 4 e621 family | pass / fail | |
| 5 Federated | pass / fail / partial | |
| 6 Per-site | pass / fail | |
| 7 Video | pass / fail / skip | |
| 8 News | pass / fail | |
| 9 Tailspace | pass / fail | |
| 10 u18chan | pass / fail | |
| 11 Local | pass / fail / skip | |
| 12 Saved | pass / fail | |
| 13 Home | pass / fail | |
| 14 Discovery | pass / fail | |
| 15 Downloads | pass / fail | |
| 16 Scent Marks | pass / fail | |
| 17 Media/PWA | pass / fail / partial | |
| 18 Resilience | pass / fail | |
| 19 Desktop | skip | |

Failures (file/screenshot/URL):
-
```

---

## Quick smoke (15 min)

If full run is too long, minimum ship-confidence path:

1. **0** Setup + build hash  
2. **4** e621 posts + one pool page  
3. **5** Federated search + `fed=1` link round-trip  
4. **12** Saved bookmark + collection continue from Home  
5. **13** Artist Check (e621) + snackbar  
6. **7** Video saved play **or** skip with reason  
7. **15** Offline queue retry  
8. **1** Command palette → Saved  

---

*Generated for PawDeck feature set as of 2026-12-16. Update when new routes or modes ship.*