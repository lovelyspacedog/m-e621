# PawDeck — next slate (felt improvement per diff)

Curated 2026-11-29; **progress synced 2026-12-14** (code + [AUDIT-2026-12-14.md](./AUDIT-2026-12-14.md)). Five builds on surfaces that already exist (Federated merge, Saved/collections, Home +N, Video hub, download/remux paths, Tauri). Ranked for **daily-use payoff vs implementation scope** — not for novelty or another site adapter.

**v1 shipped (manual QA still open):** #1–#4 core spikes are in the tree; treat **[Progress checklist](#progress-checklist)** and per-section **Status** as source of truth — section bodies below separate *shipped* vs *next*.

| # | Item | Build when… |
| --- | --- | --- |
| 1 | Continue reading | You want Saved/collections to behave like a reading list |
| 2 | Artist watchlist | Morning check is still per-site |
| 3 | Video → Saved | You bookmark gallery posts but not clips |
| 4 | Download manager | Save/remux/u18chan queues feel invisible |
| 5 | Tauri wake digest | Desktop app should nudge without a tab open |

Full checkbox backlog: [FEATURE-IDEAS.md](./FEATURE-IDEAS.md). Agent onboarding: [AI_CONTEXT.md](./AI_CONTEXT.md). User-facing capability list: [README-CONTINUED.md](./README-CONTINUED.md).

**Doc hygiene when shipping:** mark `[x]` in FEATURE-IDEAS, add a bullet in `src/Landing/changelog.ts`, update README-CONTINUED if behavior is user-visible, and set **Status** below to **done** with the ship date.

### How to use this doc

1. Pick one numbered item (avoid multi-item megadiffs).
2. Ship the **v1 spike** first (smallest slice that passes acceptance).
3. Run `npm run type-check`, `npm run test:unit`, and touch only paths listed under **Touch list**.
4. **Parallel agents:** if `git status` shows foreign edits on `changelog.ts`, `README.md`, `README-CONTINUED.md`, or `tosSummaries.ts`, stop and write survey notes under `PENDING_DOCS/` instead (see `PENDING_DOCS/README.md`).

### Size key

| Size | Rough scope |
| --- | --- |
| **S** | 1–3 Vue/TS files, types + store, no new proxy |
| **M** | Cross-cutting UI + store + worker touch |
| **L** | New persistence shape, Tauri/Rust, or rate-limited multi-origin polling |

---

## Quick index

| # | Section | Size | v1 spike |
| --- | --- | --- | --- |
| 1 | [Continue reading](#1-continue-reading--collection-position) | M | Home row + collection position in `main` state |
| 2 | [Artist watchlist](#2-cross-site-artist-watchlist-on-home) | L | e621-only watch + Home +N |
| 3 | [Video → Saved](#3-video--saved--collections) | M | Bookmark murrtube/badpups + `/saved` in Video mode |
| 4 | [Download manager](#4-unified-download-manager) | M | Panel for offline queue + bulk remux only |
| 5 | [Tauri wake digest](#5-tauri-tray--wake-digest) | L | Tray + manual “check now” (no timer first) |

---

## Build order and dependencies

```mermaid
flowchart LR
  subgraph core [Core path]
    A["1 Continue reading"]
    B["2 Artist watchlist"]
    C["3 Video Saved"]
    D["4 Download manager"]
  end
  E["5 Tauri wake digest"]
  A --> B
  B --> E
  C --> E
```

- **#1** is independent; unblocks a richer Home row pattern used by #2.
- **#4** is independent (mostly UI aggregation).
- **#3** touches Saved types + router guards; do before #5 if clips should appear in digest totals.
- **#5** should reuse wake logic from `DiscoveryStore` / `savedSearchWakeCheck.ts`; artist watchlist (#2) extends digest later.

Suggested solo order: **1 → 3 → 4 → 2 → 5** if Saved workflow matters most; **4 → 1** if downloads are the pain point.

---

## Progress checklist {#progress-checklist}

Track overall slate progress here (edit checkboxes as you ship). Item **#1** has a finer-grained list under [Progress: #1](#progress-1-continue-reading).

### Slate (#1–#5)

- [x] **1** Continue reading — v1 shipped; [manual QA open](#progress-1-continue-reading)
- [x] **2** Cross-site artist watchlist — **v1 e621-only** shipped; FA/IB/Itaku + chips [open](#progress-2-artist-watchlist)
- [x] **3** Video → Saved — v1 shipped; [manual playback / sync QA](#progress-3-video--saved)
- [x] **4** Unified download manager — v1 app-bar panel shipped; [CBZ + manual QA](#progress-4-download-manager)
- [x] **5** Tauri tray + wake digest — v1 manual Check (tray menu); interval notifications deferred

### Honorable mentions

- [ ] Federated Following on Home
- [ ] Smart Saved search rules
- [ ] Offline Saved cache

### Process / ship

- [x] `NEXT-SLATE.md` committed to git
- [x] Slate v1 (#1–#4) code shipped (2026-11-30 changelog)
- [x] Deployed to Expedition / verified on Live (`bd8af60` on pawdeck.tonypup.box.ca, 2026-12-14 — Grok A–D per [browser tests](./NEXT-SLATE-BROWSER-TESTS.md#grok-verified-2026-12-14))
- [ ] FEATURE-IDEAS Continue reading marked `[x]` (keep `[~]` until manual QA + optional pool migrate accepted)

### Manual / follow-up

Agent-ready in-browser steps: **[NEXT-SLATE-BROWSER-TESTS.md](./NEXT-SLATE-BROWSER-TESTS.md)** (five sections, checkboxes, skip rules for Tauri / v2).

### Progress: #2 Artist watchlist {#progress-2-artist-watchlist}

- [x] e621 watch list on Home (Watch / Unwatch / Check)
- [x] First check seeds the cursor; later checks show +N
- [x] Opening a row switches to e621 and searches the artist tag name (e621 has no `artist:` metatag)
- [ ] Other origins (FA, Inkbunny, Itaku) on the same row
- [x] Watch from a post artist chip (tag menu on feed cards + post info, 2026-12-14)
- [x] **blep / Floofgens:** per-site `byMode` cursors; Check/open use active e621-family site (2026-12-14)

### Progress: #4 Download manager {#progress-4-download-manager}

- [x] App-bar Downloads menu (queued offline saves, remove, retry)
- [x] Bulk remux shows in the menu with Cancel
- [x] Session summary rows after flush / remux
- [x] u18chan / pool CBZ jobs in the same panel (progress + cancel, 2026-12-14)
- [ ] Manual: airplane mode queues a save and retry clears it

### Progress: #3 Video → Saved {#progress-3-video--saved}

- [x] `SavedPostOrigin` includes `murrtube` / `badpups` + snapshot fields on entry
- [x] `modeSupportsSavedPosts("video")` + bookmark on video cards
- [x] `getPostsByIds` enrich (fallback to snapshot stub)
- [x] Unit test: murrtube toggle + collection membership
- [x] Unit: saved video stub/snapshot for reopen (`savedVideoPosts.spec.ts`)
- [x] Manual: reopen saved clip with playback in browser (Grok `0d1378a` saved UI + `cbf8b72` feed/saved HLS)
- [ ] Manual: host sync includes video saved rows

### Progress: #1 Continue reading {#progress-1-continue-reading}

- [x] `continueByCollectionId` on `main.savedPosts` (`configVersion` 63 migration path; backup / host sync)
- [x] Home **Continue reading** (collections, up to 5 mixed with readers)
- [x] `/saved?collection=&resume=1` reopens fullscreen on last post
- [x] Saved **sidebar collection** reopens last post when continue exists
- [x] Tailspace comic resume (`comics-resume:tailspace:*`) + open on load
- [x] Pool continue timestamps (`pools-resume-at:*`) on Home
- [x] Unit tests (`SavedPostsStore`, `readerContinue.spec.ts`)
- [x] Unit: backup JSON + sanitized export preserve `continueByCollectionId` (2026-12-14)
- [x] Unit: pool `?post=` vs resume (`resolvePoolFocusPostId`, 2026-12-14)
- [ ] Optional Playwright e2e (Saved → Home → resume)
- [ ] Migrate pool resume fully into `main` state (optional; still localStorage)

---

## 1. Continue reading / collection position

**Status:** v1 shipped (2026-11-30); manual QA + optional pool migrate open (2026-12-14) · **FEATURE-IDEAS:** Collection playlists / Continue reading `[~]`

### User outcome

- Opening a **collection** on Saved resumes the last post (or fullscreen position) you had open in that collection.
- **Pool** readers resume post id (`pools-resume:…` in localStorage); **Tailspace comics** resume page index (`comics-resume:tailspace:{comicId}` in `comicReader.ts`).
- Home row **Continue reading** merges collection continues with recent pool/comic progress (up to **5** rows total, newest first).

### Already in the tree

| Piece | Location |
| --- | --- |
| Collection continue map | `main.savedPosts.continueByCollectionId` — `SavedPostsStore`, `savedCollectionContinue.ts`, `PersistanceService` |
| Pool / comic resume | `src/misc/util/comicReader.ts`, `src/misc/util/readerContinue.ts` |
| Pool reader wiring | `src/Pool/PoolPage.vue` |
| Tailspace comic resume | `src/Tailspace/TailspaceComicReader.vue` |
| Saved + collections UI | `src/Post/SavedPostsPage.vue` (`?resume=1`) |
| Home row | `src/Home/HomePage.vue` — `continueRows` |

### Touch list (shipped)

`types.ts`, `defaultSettings.ts`, `PersistanceService.ts`, `SavedPostsStore.ts`, `SavedPostsPage.vue`, `HomePage.vue`, `comicReader.ts`, `readerContinue.ts`, `TailspaceComicReader.vue`.

### Open decisions

| Question | Resolution |
| --- | --- |
| Store continue map on `main` vs localStorage? | **Shipped:** `main.savedPosts.continueByCollectionId`; pool/comic resume still localStorage (optional migrate). |
| Resume on collection open vs only via Home? | **Shipped:** Home row + Saved sidebar collection + `resume=1`. |
| Tailspace comic progress? | **Shipped:** `comics-resume:tailspace:*` keys. |

### v1 spike (shipped)

Home **Continue reading** up to five mixed rows (collections + pool/comic). Persist `collectionId → { postKey, updatedAt }` on `main.savedPosts`.

### Next (v1.1 / optional)

- Manual: backup → restore preserves continue map; pool `?post=` still wins over resume.
- Optional Playwright e2e; optional migrate pool resume into `main` state.

### Acceptance checks

- [x] Switch collection A → B → back to A opens last post in A (sidebar select + reload).
- [x] Pool/comic continue appears on Home when resume localStorage exists (even without collection).
- [ ] Backup → restore on another browser preserves continue map (if stored in main state).
- [ ] No regression: pool `?post=` deep links still win over resume (unchanged `PoolPage` — verify manually).

### Tests

- [x] Unit: store reducer for continue map (`SavedPostsStore`).
- [x] Unit: `readerContinue.spec.ts` for pool/comic Home rows.
- [ ] Optional e2e: open collection post → Home → Continue row → same post.

---

## 2. Cross-site artist watchlist on Home

**Status:** v1 e621-only shipped (2026-11-30); cross-site + chips open · **FEATURE-IDEAS:** Cross-site artist watchlist `[~]`

### User outcome

- **Watch artist** from post chips, Artist Radar, or Cross-post Finder (canonical name + known aliases per origin).
- **Home** lists watched artists with **+N** new posts since last check; origin chips on each row (v2).
- Distinct from **Artist Radar** (one-shot sample) and **Saved-search wake** (query-based).

### Already in the tree

| Piece | Location |
| --- | --- |
| Watch store | `src/services/ArtistWatchStore.ts` — `main.artistWatchlist.entries` (`ArtistWatchEntry`) |
| +N math | `src/misc/util/artistWatch.ts` (+ `artistWatch.spec.ts`) |
| Home UI | `src/Home/HomePage.vue` — Watch / Check / row open → `artist:` on **e621** |
| Artist Radar (seed later) | `src/Discovery/ArtistRadar.vue` |
| Cross-post (link hints later) | `src/Discovery/CrossPostFinder.vue` |
| Tauri detect (for #5) | `src/misc/util/tauriLocalFs.ts` — `isTauriShell()` |

### Touch list (shipped v1)

`types.ts`, `defaultSettings.ts`, `PersistanceService.ts`, `ArtistWatchStore.ts`, `artistWatch.ts`, `HomePage.vue`.

### Touch list (v2)

Artist chip on `Post.vue` / tag chips; per-origin cursors (FA/IB/Itaku); Radar/Cross-post seed actions; blep/Floofgens when not on e621 ([audit](./AUDIT-2026-12-14.md)).

### Open decisions

| Question | Resolution |
| --- | --- |
| v1 origins? | **Shipped:** Check uses active **e621 / blep / floofgens** (else e621); cursors stored per host in `byMode`. |
| Unified watch key? | **Shipped v1:** flat `name` per row; multi-origin array deferred to v2. |
| Background poll vs Home-only? | **Shipped:** manual **Check** on Home; no sidebar timer until #5. |

### v1 spike (shipped)

Home watch list + **Check** runs `artist:` search page 1 on e621; `lastSeenPostId` / `newer` on each `ArtistWatchEntry`.

### Next (cross-site v2)

- `origins: { mode, artistTag, lastSeenPostId? }[]` (or per-site cursors on blep/Floofgens).
- Watch from post artist chip; FA/IB rate limits documented.

### Acceptance checks

- [x] Watch from Home; Check seeds cursor and later runs show +N (e621).
- [x] Row opens e621 search for `{name}` (+ `order:id_desc`).
- [ ] Same artist on FA + e621 shares one watch row with two origin chips.
- [ ] Federated mode does not double-count the same physical post.
- [x] Blacklist + sfwOnly passed into `getPosts` during Check (code path).

### Tests

- [x] Unit: `artistWatch.spec.ts` (+N / seed).
- Contract: none required unless new proxy endpoints.

---

## 3. Video → Saved (+ collections)

**Status:** v1 shipped (2026-11-30); manual playback / host-sync QA open · **FEATURE-IDEAS:** Video Saved + collections `[~]`

### User outcome

- Bookmark Murrtube / Badpups items into **Saved** and **collections** like federated posts.
- Sidebar **Saved** available while **Video** mode is active.

### Already in the tree

| Piece | Location |
| --- | --- |
| Saved gating | `modeSupportsSavedPosts()` in `postOrigin.ts` — `video`, `murrtube`, `badpups`, unified children, `u18chan` |
| Router guard | `src/router/index.ts` |
| Saved types | `SavedPostOrigin` = `UnifiedChildMode \| VideoChildMode \| "u18chan"` in `types.ts` |
| Snapshots / enrich | `savedVideoPosts.ts`, `SavedPostsStore`, `ApiService` `getPostsByIds` fallback |
| Bookmark UI | `PostButton.vue` |
| Docs | `README-CONTINUED.md` Video + Saved bullets |

### Touch list (shipped)

`types.ts`, `postOrigin.ts`, `router/index.ts`, `SavedPostsStore.ts`, `SavedPostsPage.vue`, `savedVideoPosts.ts`, worker video refetch, `PostButton` / video cards.

### Open decisions

| Question | Resolution |
| --- | --- |
| Include `murrtube` / `badpups` in `SavedPostOrigin`? | **Shipped.** |
| Stable id when listing expires? | **Shipped:** snapshot fields on entry (`videoTitle`, thumb, etc.). |
| Fetch on Saved page? | **Shipped:** re-enrich with snapshot stub fallback. |

### v1 spike (shipped)

Bookmark murrtube/badpups, `/saved` in Video mode, collections via `murrtube:…` / `badpups:…` keys.

### Next

- Manual: reopen saved clip with playback; confirm Expedition host sync for video rows ([audit suspected](./AUDIT-2026-12-14.md)).

### Acceptance checks

- [x] Save clip → appears in Saved and assignable to collection (code path).
- [ ] Reopen from Saved plays or opens detail without broken thumb.
- [x] Host sync + sanitized backup include video saved rows (same `savedPosts` tree).
- [x] Video mode off: Saved list still shows video bookmarks (mode-independent Saved behavior).

### Tests

- [x] `SavedPostsStore.spec.ts`: murrtube/badpups bookmark + collection.
- [ ] Router spec: Video mode navigates to `/saved` (manual or add test).

---

## 4. Unified download manager

**Status:** v1 app-bar panel shipped (2026-11-30); CBZ jobs + manual QA open · **FEATURE-IDEAS:** Unified download manager `[~]`

### User outcome

- One panel: **in progress**, **queued**, **failed**, **completed** (session).
- Covers Save Locally **offline queue** + bulk **remux** in v1; u18chan/pool **CBZ** still separate actions (v1.1).

### Already in the tree

| Piece | Location |
| --- | --- |
| Job store | `src/services/DownloadJobsStore.ts` (+ spec) |
| App bar UI | `src/App/DownloadManagerButton.vue` (badge when `pendingCount > 0`) |
| Offline save queue | `src/misc/util/offlineSaveQueue.ts` |
| Save Locally | `src/misc/util/saveLocal.ts` |
| Flush on online | `src/App.vue` |
| Bulk remux | `src/Post/PostsPage.vue` → `DownloadJobsStore` |
| Remux impl | `src/misc/util/localMedia.ts` |
| Not in panel yet | u18chan/pool CBZ (`U18chanThreadPage.vue`, pool reader) |

### Touch list (shipped v1)

`DownloadJobsStore.ts`, `DownloadManagerButton.vue`, `offlineSaveQueue.ts`, `PostsPage.vue`, `App.vue`.

### Touch list (v1.1)

Register CBZ/batch jobs in store; optional Settings → Downloads entry (`settingsIndex.ts`).

### Open decisions

| Question | Resolution |
| --- | --- |
| App bar vs Settings? | **Shipped:** app bar **Downloads** menu with badge; Settings hash deferred. |
| Session vs persistent completed list? | **Shipped:** session summary rows; no cross-session history. |

### v1 spike (shipped)

List offline queue (retry/remove), active bulk remux with cancel, session rows after flush/remux.

### Next

- Wire u18chan / pool CBZ into the same job registry.
- Manual: airplane mode queue → online flush; verify remux cancel aborts ffmpeg.

### Acceptance checks

- [x] Queued offline saves visible in app bar menu; retry/remove actions (code path).
- [x] Bulk remux shows in menu with Cancel (`DownloadJobsStore`).
- [ ] Manual: item clears after successful flush; remux cancel stops job.
- [x] No Tauri-only APIs in v1 panel.

### Tests

- [x] Unit: `DownloadJobsStore.spec.ts` (remux registry).
- [ ] Manual: airplane mode → queue → online flush.

---

## 5. Tauri tray + wake digest

**Status:** v1 shipped (2026-12-14): tray Show / Check / Quit + wake digest; interval timer deferred · **FEATURE-IDEAS:** Tauri tray + wake digest `[~]`

### User outcome

- **Desktop only:** system tray icon; periodic or manual “check for updates”.
- Notification summary: saved-search wake totals, watched pool/comic +N, later artist watch (#2).
- Click notification focuses app and opens **Home** or the relevant tool.

### Already in the tree

| Piece | Location |
| --- | --- |
| Tauri shell | `src-tauri/src/main.rs`, `tauri.conf.json` — `system-tray` feature in `Cargo.toml`, **no `SystemTray` in `main.rs` yet** |
| Wake persistence | `main.discovery.savedSearchWake` in `types.ts`, `DiscoveryStore` |
| Watched stores | `WatchedPoolsStore`, `WatchedComicsStore`, `WatchedU18chanStore` |
| Background stale refresh | changelog: sidebar quietly refreshes stale wake checks |
| PWA | no tray — gate UI with `isTauriShell()` from `tauriLocalFs.ts` |
| Home digest inputs | `HomePage.vue` — `wakeCount`, watched rows, `DiscoveryStore` |
| Stale wake refresh | Sidebar / app bootstrap (see changelog on background wake) |

### Touch list (expected)

`src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/src/main.rs`, Rust tray + notification deps, frontend settings slice (`misc.trayWakeEnabled`, interval), bridge command to run wake summary in hidden/minimized webview.

### Open decisions

| Question | Default recommendation |
| --- | --- |
| Timer in Rust vs JS? | **JS inside webview** reusing `DiscoveryStore` — less duplicate wake logic. |
| First ship? | **Manual “Check now”** from tray menu before interval notifications. |
| Public web? | **Zero tray code paths** when `!isTauriShell()`. |

### v1 spike

Tray icon + menu (Show / Check now / Quit); notification when `sum(wakeCount) > 0` after manual check.

### Likely work

- Tauri: `SystemTray`, `Notification` plugin or `notify-rust`; config interval in settings (`misc.trayWakeIntervalMinutes`).
- Rust or frontend timer: invoke same TS wake functions as Home (may need `@tauri-apps/api` + lightweight window).
- **Do not** run heavy Federated merges in background without user consent (battery / API load).

### Acceptance checks

- [ ] Web build: no tray, no errors.
- [ ] Tauri: tray visible; digest fires on interval when enabled.
- [ ] Notification click raises window and navigates to Home.
- [ ] Respects Do Not Disturb / reduced motion prefs where OS allows.

### Tests

- Manual on Linux Tauri dev build.
- Unit: digest payload builder from mock `DiscoveryStore` state.

---

## Honorable mentions (daily-use tier)

| Idea | FEATURE-IDEAS | Note |
| --- | --- | --- |
| Federated Following on Home | Federated Following on Home | Merged following strip; reuse Federated worker following fetch |
| Smart Saved search rules | Smart Saved search groups | Filter wake/+N by score, rating, Taste Pack rules |
| Offline Saved cache | Offline Saved cache | IDB thumbs + metadata; mirrors News offline cache pattern |

---

## Explicitly lower priority (this ranking)

- **New site adapters** — see FEATURE-IDEAS intro.
- **Large UX glue** (command palette, Federated deep links, shared reading themes) — high value, wider scope.

---

## Changelog

| Date | Change |
| --- | --- |
| 2026-11-29 | Initial slate (five items + honorable mentions). |
| 2026-11-29 | Added code anchors, acceptance checks, build order, mermaid deps. |
| 2026-11-29 | v1 spikes, touch lists, size key, open decisions; fixed Tailspace comic resume gap. |
| 2026-11-30 | Progress checklist; #1 sidebar resume, pool/comic Home rows, Tailspace resume. |
| 2026-12-14 | Synced with tree + audit: v1 #1–#4 marked shipped; fixed stale §1/§3 anchors; blep/Floofgens watch gap; `configVersion` 63; download touch paths. |
| 2026-12-14 | Artist watch `byMode` cursors (config 64); audit item closed. |
| 2026-12-14 | Tauri tray v1 (Check → wake digest + Home); CBZ download panel; continue/video tests. |
| 2026-12-14 | [NEXT-SLATE-BROWSER-TESTS.md](./NEXT-SLATE-BROWSER-TESTS.md) for Grok / in-browser agents. |