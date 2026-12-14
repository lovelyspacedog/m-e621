# PawDeck — next slate (felt improvement per diff)

Curated 2026-11-29. Five builds on surfaces that already exist (Federated merge, Saved/collections, Home +N, Video hub, download/remux paths, Tauri). Ranked for **daily-use payoff vs implementation scope** — not for novelty or another site adapter.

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

## Progress checklist

Track overall slate progress here (edit checkboxes as you ship). Item **#1** has a finer-grained list under [§1](#1-continue-reading--collection-position).

### Slate (#1–#5)

- [ ] **1** Continue reading — [details](#progress-1-continue-reading)
- [ ] **2** Cross-site artist watchlist on Home
- [ ] **3** Video → Saved (+ collections)
- [ ] **4** Unified download manager
- [ ] **5** Tauri tray + wake digest

### Honorable mentions

- [ ] Federated Following on Home
- [ ] Smart Saved search rules
- [ ] Offline Saved cache

### Process / ship

- [ ] `NEXT-SLATE.md` committed to git
- [ ] Continue reading work committed
- [ ] Deployed to Expedition / verified on Live
- [ ] FEATURE-IDEAS **#1** marked `[x]` (when pool/comic scope accepted)

### Progress: #2 Artist watchlist

- [x] e621 watch list on Home (Watch / Unwatch / Check)
- [x] First check seeds the cursor; later checks show +N
- [x] Opening a row switches to e621 and searches `artist:`
- [ ] Other origins (FA, Inkbunny, Itaku) on the same row
- [ ] Watch from a post artist chip

### Progress: #4 Download manager

- [x] App-bar Downloads menu (queued offline saves, remove, retry)
- [x] Bulk remux shows in the menu with Cancel
- [x] Session summary rows after flush / remux
- [ ] u18chan / pool CBZ jobs in the same panel
- [ ] Manual: airplane mode queues a save and retry clears it

### Progress: #3 Video → Saved

- [x] `SavedPostOrigin` includes `murrtube` / `badpups` + snapshot fields on entry
- [x] `modeSupportsSavedPosts("video")` + bookmark on video cards
- [x] `getPostsByIds` enrich (fallback to snapshot stub)
- [x] Unit test: murrtube toggle + collection membership
- [ ] Manual: reopen saved clip with playback
- [ ] Manual: host sync includes video saved rows

### Progress: #1 Continue reading

- [x] `continueByCollectionId` on `main.savedPosts` (config v61, backup / host sync)
- [x] Home **Continue reading** (collections, up to 5 mixed with readers)
- [x] `/saved?collection=&resume=1` reopens fullscreen on last post
- [x] Saved **sidebar collection** reopens last post when continue exists
- [x] Tailspace comic resume (`comics-resume:tailspace:*`) + open on load
- [x] Pool continue timestamps (`pools-resume-at:*`) on Home
- [x] Unit tests (`SavedPostsStore`, `readerContinue.spec.ts`)
- [ ] Manual: backup → restore preserves collection continue
- [ ] Manual: pool `?post=` still wins over resume (no regression)
- [ ] Optional Playwright e2e (Saved → Home → resume)
- [ ] Migrate pool resume fully into `main` state (optional; still localStorage)

---

## 1. Continue reading / collection position

**Status:** in progress (2026-11-30) · **FEATURE-IDEAS:** Collection playlists / Continue reading `[~]`

### User outcome

- Opening a **collection** on Saved resumes the last post (or fullscreen position) you had open in that collection.
- **Pool** readers already resume post id (`pools-resume:…` in localStorage). **Tailspace comics do not resume yet** — add the same pattern or store page index alongside pool resume.
- Home row **Continue reading** — collection name or pool/comic title, progress hint, origin chip.

### Already in the tree

| Piece | Location |
| --- | --- |
| Pool resume (per origin + pool id) | `src/misc/util/comicReader.ts` — `savePoolResumePost` / `loadPoolResumePost` (localStorage `pools-resume:…`) |
| Pool reader wiring | `src/Pool/PoolPage.vue` |
| Saved + collections | `src/services/SavedPostsStore.ts`, `src/Post/SavedPostsPage.vue`, `main.savedPosts` in `PersistanceService` / `types.ts` |
| Home shell | `src/Home/HomePage.vue` |
| Bookmark entry point | `src/Post/PostButton.vue` (`bookmark` → `SavedPostsStore.toggle`) |
| Pool resume keys | `poolResumeStorageKey()` in `src/misc/util/comicReader.ts` |

### Touch list (expected)

`src/services/types.ts`, `src/services/defaultSettings.ts`, `src/services/PersistanceService.ts`, `SavedPostsStore` or new `ContinueReadingStore`, `src/Post/SavedPostsPage.vue`, `src/Home/HomePage.vue`, optionally `TailspaceComicReader.vue` + `comicReader.ts`.

### Open decisions

| Question | Default recommendation |
| --- | --- |
| Store continue map on `main` vs localStorage? | **`main.savedPosts.continueByCollectionId`** (or sibling) so host sync picks it up — pool resume can stay localStorage until migrated. |
| Resume on collection open vs only via Home? | Both: Home advertises; Saved collection filter scrolls/focuses last post. |
| Tailspace comic progress? | Mirror pool: `comics-resume:tailspace:{comicId}` → page index in `comicReader.ts`. |

### v1 spike

Home section listing up to 3 recent **collection** continues only (no pool/comic until comic resume exists). Persist `collectionId → { postKey, updatedAt }`.

### Likely work

- New persisted map: `collectionId → { postKey, pageIndex?, updatedAt }` (and optionally merge pool/comic resume keys for Home).
- On Saved collection filter + post open: read/write position; deep link still uses existing post routes.
- Home: query recent continue entries (cap 3–5), link into Saved filtered collection or pool/comic URL.
- Include in **sanitized backup / host sync** if stored on `main` state (same as Saved).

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

**Status:** v1 in progress (2026-11-30) · **FEATURE-IDEAS:** Cross-site artist watchlist `[~]`

### User outcome

- **Watch artist** from post chips, Artist Radar, or Cross-post Finder (canonical name + known aliases per origin).
- **Home** lists watched artists with **+N** new posts since `lastCheckedAt` per origin; origin chips on each row.
- Distinct from **Artist Radar** (one-shot sample) and **Saved-search wake** (query-based).

### Already in the tree

| Piece | Location |
| --- | --- |
| Artist Radar | `src/Discovery/ArtistRadar.vue`, `ArtistRadarResult.vue` |
| Cross-post | `src/Discovery/CrossPostFinder.vue` |
| Wake / stale cursors | `src/services/DiscoveryStore.ts`, `src/misc/util/savedSearchWakeCheck.ts`, `src/misc/util/feedSeen.ts` |
| Home wake UI pattern | `src/Home/HomePage.vue` (saved-search wake rows) |
| Fluffle / artist tags | post cards, `ApiService` workers |
| Tauri detect (for later digest overlap) | `src/misc/util/tauriLocalFs.ts` — `isTauriShell()` |

### Touch list (expected)

`types.ts`, `defaultSettings.ts`, `PersistanceService.ts`, new store module, `HomePage.vue`, artist chip UI on `Post.vue` / tag chips, optional `ArtistRadar.vue` actions, worker search helpers per origin.

### Open decisions

| Question | Default recommendation |
| --- | --- |
| v1 origins? | **e621 (+ e6ai)** only; add FA/IB after rate-limit story is documented. |
| Unified watch key? | Normalized `artist:` tag string per origin row; manual “link origins” in v2. |
| Background poll vs Home-only? | **Home mount + Saved-wake-style stale refresh** — no sidebar timer until #5. |

### v1 spike

Single-origin watch list + Home rows with +N from `artist:tag` search page 1 vs `lastSeenPostId`.

### Likely work

- New `main.artistWatchlist.entries[]`: `{ key, displayName, origins: { mode, artistTag, lastSeenPostId? }[], lastCheckedAt }`.
- Background or Home-mount check: lightweight “newer than” query per origin (respect auth + rate limits; FA scrape delay).
- Actions: watch / unwatch on artist chip menu; seed from Radar/Cross-post.

### Acceptance checks

- [ ] Watch from e621 post; +N increments when artist uploads before next Home visit.
- [ ] Same artist on FA + e621 can share one watch row with two origin chips (manual link or Cross-post hint).
- [ ] Federated mode does not double-count the same physical post (reuse dedupe keys where possible).
- [ ] SFW-only and blacklist apply to preview fetches.

### Tests

- Unit: cursor merge, +N math with mocked post lists.
- Contract: none required unless new proxy endpoints.

---

## 3. Video → Saved (+ collections)

**Status:** v1 in progress (2026-11-30) · **FEATURE-IDEAS:** Video Saved + collections `[~]`

### User outcome

- Bookmark Murrtube / Badpups items into **Saved** and **collections** like federated posts.
- Sidebar **Saved** available while **Video** mode is active (today it is gated off).

### Already in the tree

| Piece | Location |
| --- | --- |
| Saved gating | `modeSupportsSavedPosts()` in `src/misc/util/postOrigin.ts` — includes unified children, **not** `video` / `murrtube` / `badpups` |
| Router guard | `src/router/index.ts` (`SavedPosts` + `modeSupportsSavedPosts`) |
| Saved types | `SavedPostOrigin` = `UnifiedChildMode \| "u18chan"` in `src/services/types.ts` |
| Video children | `VideoChildMode` = `murrtube` \| `badpups`; posts carry `__meta.originMode` |
| Bookmark UI | `src/Post/PostButton.vue` — `resolveOrigin()` must return a mode for video posts |
| Saved fetch | `src/worker/ApiService.ts` — video post shape / `__meta.murrtube` / `__meta.badpups` |

### Touch list (expected)

`types.ts` (`SavedPostOrigin`, optional metadata fields), `postOrigin.ts`, `router/index.ts`, `SavedPostsStore.ts`, `SavedPostsPage.vue`, video post cards / `PostButton`, worker refetch for saved video keys, `PersistanceService` migration for new fields.

### Open decisions

| Question | Default recommendation |
| --- | --- |
| Include `murrtube` / `badpups` in `SavedPostOrigin`? | **Yes** — same pattern as u18chan extras (optional title/thumb/url on entry). |
| Stable id when listing expires? | Store **slug or canonical URL + thumb** on save; numeric id if the worker already guarantees one. |
| Fetch on Saved page? | Lightweight re-enrich per entry (like News saved body snapshots), not full feed merge. |

### v1 spike

`modeSupportsSavedPosts("video")`, extend `toggle`/`isSaved` for murrtube/badpups ids, show entries in Saved without perfect re-enrich (title from snapshot).

### Likely work

- Extend `SavedPostOrigin` (or parallel video entries with stable `feedKey` like `murrtube:slug` / id).
- Persist minimal metadata (title, thumb, uploader, canonical URL) on `SavedPostEntry` for reopen when listing ages off.
- Enable `modeSupportsSavedPosts("video")` (and/or per-child) + bookmark control on video cards / fullscreen.
- `SavedPostsStore.add` / fetch path for video origins in worker or dedicated video refetch.
- Collections: reuse `postKeys` naming convention (`murrtube:…`, `badpups:…`).

### Acceptance checks

- [x] Save clip → appears in Saved and assignable to collection (code path).
- [ ] Reopen from Saved plays or opens detail without broken thumb.
- [x] Host sync + sanitized backup include video saved rows (same `savedPosts` tree).
- [x] Video mode off: Saved list still shows video bookmarks (mode-independent Saved behavior).

### Tests

- `SavedPostsStore.spec.ts`: add video key, collection membership.
- Router: Video mode can navigate to `/saved`.

---

## 4. Unified download manager

**Status:** v1 in progress (2026-11-30) · **FEATURE-IDEAS:** Unified download manager `[~]`

### User outcome

- One panel (app bar or Settings → Downloads): **in progress**, **queued**, **failed**, **completed** (session).
- Covers Save Locally, **offline save queue**, bulk/single **remux**, u18chan dump / CBZ, pool CBZ if not already unified.

### Already in the tree

| Piece | Location |
| --- | --- |
| Offline save queue | `src/misc/util/offlineSaveQueue.ts` (localforage `offline_save_queue_v1`) |
| Save Locally | `src/misc/util/saveLocal.ts` (`enqueueOfflineSave`, network errors) |
| Flush on online | `src/App.vue` — `installOfflineSaveQueueListeners`, `flushOfflineSaveQueue` |
| Bulk remux | `src/Post/PostsPage.vue` — `remuxUnplayableLocal`, `bulkRemuxing`, `remuxAbort` |
| Pool cover queue | `src/Pool/PoolCollection.vue` (internal cover download queue — not user-facing) |
| u18chan / CBZ | `U18chanThreadPage.vue`, pool CBZ actions in pool reader |
| Remux implementation | `src/misc/util/localMedia.ts` (`remuxUnplayableLocal`) |

### Touch list (expected)

New `src/misc/util/downloadJobs.ts` + optional `DownloadJobsStore`, `DownloadManagerPanel.vue`, wire from `offlineSaveQueue.ts`, `PostsPage.vue`, `saveLocal.ts`, Settings `settingsIndex.ts` entry.

### Open decisions

| Question | Default recommendation |
| --- | --- |
| App bar vs Settings? | **Settings → Downloads** first; app bar icon only when queue non-empty. |
| Session vs persistent completed list? | **Session-only** completed rows (v1 non-goal already). |

### v1 spike

Read-only panel: list offline queue items + show `bulkRemuxing` state from shared store; cancel remux only.

### Likely work

- Thin **DownloadJob** registry (Pinia or module): `{ id, kind, label, state, progress?, cancel? }`.
- Adapters: subscribe offline queue length/events; wrap remux with abort; optional u18chan batch jobs.
- UI: `DownloadManagerDialog.vue` or Settings hash `#downloads`; snackbars optionally link “View queue”.
- **Non-goals for v1:** persist completed history across sessions; pause pool cover prefetch.

### Acceptance checks

- [ ] Offline save shows queued item; goes away after flush success.
- [ ] Cancel bulk remux aborts in-flight ffmpeg job.
- [ ] Failed save shows retry or remove.
- [ ] Works in PWA and Tauri (no Tauri-only APIs required for v1).

### Tests

- Unit: job registry add/update/cancel.
- Manual: airplane mode → queue → online flush.

---

## 5. Tauri tray + wake digest

**Status:** open · **FEATURE-IDEAS:** Tauri tray + wake digest

### User outcome

- **Desktop only:** system tray icon; periodic or manual “check for updates”.
- Notification summary: saved-search wake totals, watched pool/comic +N, later artist watch (#2).
- Click notification focuses app and opens **Home** or the relevant tool.

### Already in the tree

| Piece | Location |
| --- | --- |
| Tauri shell | `src-tauri/src/main.rs`, `tauri.conf.json` (no tray today) |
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