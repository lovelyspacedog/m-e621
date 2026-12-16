# PawDeck — feature recommendations (checklist)

Curated from codebase review **2026-12-16**. Supplements [FEATURE-IDEAS.md](./FEATURE-IDEAS.md) (original idea list) and [NEXT-SLATE.md](./NEXT-SLATE.md) (shipped v1 spikes + acceptance). Ranked for **daily-use payoff** vs scope — not for new site adapters.

**Status:** `[ ]` open · `[~]` in progress / v1 shipped, follow-ups remain · `[x]` done

**Agent context:** [AI_CONTEXT.md](./AI_CONTEXT.md) · **Capability truth:** [README-CONTINUED.md](./README-CONTINUED.md)

---

## Tier 1 — Extend shipped v1 (high ROI)

Finish or v2 the NEXT-SLATE items and honorable mentions.

### Cross-site artist watch (v2)

- [x] **Artist watch — e621-family v1** — Home Watch / Check / +N; `byMode` cursors; watch from chips; Check all three hosts + per-site +N chips (2026-12-16).
- [x] **Artist watch — FA / Inkbunny / Itaku on same row** — `ArtistWatchMode` cursors; FA/IB/Itaku chips on Home (`configVersion` 68).
- [x] **Artist watch — Cross-post / Fluffle alias hints** — `searchNames` per origin; Cross-post Finder Watch merges Fluffle author aliases (`configVersion` 69).
- [x] **Artist watch — Federated dedupe** — e621-family Check batches posts through `collapseFederatedDuplicates` so shared md5 does not double +N.

**Touch:** `ArtistWatchStore.ts`, `artistWatch.ts`, `HomePage.vue`, `CrossPostFinder.vue`.

### Continue reading

- [x] **Collection continue in `main` state** — `continueByCollectionId`, Home row, Saved `?resume=1`, backup / host sync.
- [x] **Pool / Tailspace comic resume on Home** — `readerContinue` in main (+ localStorage mirror); Home merges both sources.
- [x] **Backup → restore continue map** — unit test (`PersistanceService.spec.ts` + `readerContinueState.spec.ts` export round-trip).
- [x] **Pool `?post=` wins over resume** — unit test (`comicReader.spec.ts` · `resolvePoolFocusPostId`).
- [x] **Optional Playwright e2e** — `e2e/continue-reading.spec.ts` (seeded IDB → Home → Saved `resume=1` → clip title).
- [x] **Migrate pool/comic resume into `main` state** — `configVersion` 67 + one-time localStorage import on upgrade.

**Touch:** `SavedPostsStore.ts`, `readerContinue.ts`, `comicReader.ts`, `PoolPage.vue`.

### Video → Saved

- [x] **Bookmark murrtube / badpups** — `SavedPostOrigin`, snapshots, enrich on reopen, Saved in Video mode nav (`SavedPostsStore` + `savedVideoPosts.spec.ts`).
- [x] **Sanitized export includes video saved rows** — unit test (`PersistanceService.spec.ts` murrtube bookmark).
- [x] **Host sync includes video saved rows** — sanitized snapshot round-trip (`PersistanceService.spec.ts` host sync video + continue).
- [x] **Router unit test** — `modeSupportsSavedPosts` / Video mode (`savedPostsRoute.spec.ts`).

**Touch:** `savedVideoPosts.ts`, `postOrigin.ts`, `SavedPostsStore.ts`.

### Unified download manager

- [x] **App-bar Downloads menu** — offline queue retry/remove, bulk remux cancel, session summary rows (`DownloadManagerButton.vue`).
- [x] **CBZ jobs in same panel** — pool + u18chan progress + cancel (`DownloadJobsStore`).
- [x] **Offline queue flush** — queue while offline, flush on online (`offlineSaveQueue.spec.ts`).
- [x] **Remux cancel aborts job** — unit test (`DownloadJobsStore.spec.ts`).
- [x] **Settings → Downloads** entry (`settingsIndex.ts` + Post settings anchor `downloads`).
- [x] **Persistent completed / failed history** — `main.downloadHistory.rows` (cap 20, `configVersion` 67).

**Touch:** `DownloadJobsStore.ts`, `DownloadManagerButton.vue`, `offlineSaveQueue.ts`.

### Tauri wake digest

- [x] **Tray v1** — Show / Check / Quit; manual Check; opens Home.
- [x] **Interval notifications** — `misc.trayWakeIntervalMinutes` + `trayWakePeriodicEnabled` (Post settings → Downloads, Tauri only).
- [x] **Digest payload** — artist +N (all e621-family cursors) + watched pools/comics/threads +N via `refreshWatchedTrayBadges` on tray Check.
- [x] **Notification click** — desktop notification opens Home (`tauriTray.ts`).
- [x] **Reduced motion** — skips desktop notification when `prefers-reduced-motion: reduce`.
- [x] **Web build has no tray** — `installTauriTrayBridge` no-ops when `!isTauriShell()` (`tauriTray.spec.ts`).

**Touch:** `src-tauri/src/main.rs`, `DiscoveryStore`, `HomePage.vue`, `tauriLocalFs.ts`.

---

## Tier 2 — Morning check & reading workflows

### Home as hub

- [x] **Federated Following on Home** — per-site Following chips with +N; Check uses merged Federated following fetch + per-child cursors (`federatedFollowingHome.ts`, `HomePage.vue`).
- [x] **Smart Saved-search wake rules** — profile-wide min score, rating allowlist, and min taste score on Wake-up tool (`savedSearchWake.rules`, `configVersion` 70).

**Touch:** `HomePage.vue`, `SavedSearchWake.vue`, `DiscoveryStore`, saved-search groups in profiles.

### Discovery / taste

- [x] **“Why this post?” chips** — Suggester scores show top favorite-tag matches; Federated list cards show cross-post chips on `PostText` (`whyPostChips.ts`).
- [x] **Taste Diff vs collections** — diff refs vs read-later (or Local favs vs e621 favs); collections as taste axes.
- [x] **Pool Series Suggester → Federated** — seeds include Tailspace watched comics + Inkbunny watches, not only e621-family / Furbooru.
- [x] **Blacklist Coach → Federated push preview** — per-child collateral before applying remapped blacklist lines.

**Touch:** `Suggester/`, `Discovery/`, `BlacklistCoach*.vue`, `PoolSeriesSuggester.vue`.

### Readers

- [x] **Shared reading themes** — font, width, sepia, OLED presets across SoFurry stories, News, Tailspace comics, u18chan Scroll.
- [x] **Inkbunny multi-file “Open as reader”** — shared pool/comic chrome (u18chan Gallery pattern).

**Touch:** story/comic/scroll reader components, appearance or shared reader settings slice.

---

## Tier 3 — Site parity

From capability table + `siteCapabilities.ts`.

- [~] **Inkbunny favorite toggle** — no public add-favorite API (read `favorite` on submissions only); keep heart hidden until IB documents one.
- [x] **Weasyl Following** — `following:me` → `/api/messages/submissions`; `modeSupportsFollowing` includes Weasyl; Federated Following merge (2026-12-16).
- [x] **FA journals lane** — `following:journals` / `watch:journals` → `/msg/journals/` watchstream; Home **Journal watch** shortcut on FurAffinity (2026-12-16).
- [~] **Weasyl fav toggle** — no JSON fav API; proxy tries `/users/{login}/favorites` then gallery; `favs:me` marks hearts on listed posts.
- [x] **Video Saved — playback regression guard** — murrtube stub shortCode + m3u8 ext for Saved enrich path (`savedVideoPosts.spec.ts`).

**Touch:** `src/worker/` adapters, `siteCapabilities.ts`, FA / Weasyl / Inkbunny backends.

---

## Tier 4 — Local library

- [x] **Local smart folders / collections** — `localSmartFolders` settings + Local Posts sidebar; tag rules (`folder:`, `type:`, …) (2026-12-16).
- [x] **Duplicate / similar stills** — health **Review dupes**: basename, SHA-256 identical bytes, optional dHash visual clusters (Fluffle tag flow stays on Local Posts toolbar) (2026-12-16).
- [x] **Sidecar sync health dashboard** — `/tools/local-health` scan per folder; remux deep link (`type:unplayable`); orphan/still counts (2026-12-16).
- [x] **Offline Saved cache** — `savedPostsOfflineCache.ts`: LRU post snapshots + thumb blobs; Saved reload offline / partial fallback (2026-12-16).

**Touch:** `localMedia.ts`, `saveLocal.ts`, Local browse stores, News IDB cache as reference.

---

## Tier 5 — UX glue

- [x] **Keyboard command palette** — `mod+k` jumps to navigation, site modes, tools (when enabled), settings index entries, saved searches, collections, and Local smart folders (`commandPalette.ts`, `CommandPalette.vue`).
- [x] **Shareable Federated deep links** — `fed=1` on Posts encodes enabled children, feed source, layout; sidebar **Copy Federated link**; router applies on open (auth stays local) (2026-12-16).
- [x] **Download destination defaults** — path presets + token hints under Downloads; app-bar Download manager shows destination + **Change destination…** (2026-12-16).

---

## Tier 6 — Polish, debt, upstream

### Performance / architecture

- [x] **Replace localforage with slimmer IDB layer** — `materialIdb.ts` (same `material-e621` / `material_e621`); PersistanceService + Local/News/Saved offline caches (2026-12-16).
- [x] **Tag occurrences in worker** — `computeTagOccurrences` + worker accepts tag sets only; limit applied in worker (2026-12-16).

### Product polish

- [x] **PWA icon / manifest generator** — `@vite-pwa/assets-generator` + `vite.config` manifest icons (`postinstall` / `npm run generate-pwa-assets`) (2026-12-16).
- [x] **SWF / Ruffle consistency** — shared `flashPost.ts` detection; fullscreen SWF outside zoom-pan + proxied fetch; feed Flash chip + Inkbunny viewer (2026-12-16).
- [x] **Playwright e2e** — `e2e/continue-reading.spec.ts` + `e2e/federated-smoke.spec.ts` (chromium + seeded IDB; not in CI gate) (2026-12-16).

### Desktop / host

- [x] **Linux sign-in for more sites** — desktop site window for e621-family API keys, Furbooru, Inkbunny (web login + username capture, then one API password prompt), FA / SoFurry / Tailspace / Weasyl / Itaku (2026-12-16).
- [x] **Encrypted host snapshot passphrase** — optional **Encrypt host snapshot** on Backup → Host sync (AES-GCM envelope on disk; passphrase not stored) (2026-12-16).

### Upstream / ops

- [ ] **Upstream fold hygiene** — track avoonix Material e621 fixes ([UPSTREAM-FOLD-CHECKLIST.md](./UPSTREAM-FOLD-CHECKLIST.md)).
- [ ] **News article CSP / link hardening** — arbitrary https in reader (audit: deferred).
- [ ] **PWA “Later” stale precache** — until Reload (audit: deferred).
- [~] **Migration late duplicate import retest** — `settingsImportReplace.spec.ts` + `settingsImportApply.spec.ts` (PersistanceService); full multi-tab manual retest still open (audit).

---

## Explicitly lower priority

- [ ] **New site adapters** — deepen existing modes first (FEATURE-IDEAS + NEXT-SLATE policy).
- [ ] **Net-new discovery tools** — extend Radar, Taste Diff, Wake-up, Cross-post before adding siblings.

---

## Suggested build lanes

Pick one lane per sprint; avoid multi-item megadiffs (NEXT-SLATE rule).

### Hub-first (morning dashboard)

- [x] Federated Following on Home
- [x] Smart saved-search wake rules
- [x] Artist watch v2 (cross-site)

### Reader-first

- [x] Shared reading themes
- [x] Inkbunny mini-pool reader
- [x] Optional pool resume → `main` state

### Local-first

- [x] Local smart folders
- [x] Sidecar health dashboard
- [x] Duplicate / similar stills (health dashboard: basename, SHA-256, dHash)
- [x] Offline Saved cache (device IDB; not host snapshot)

### Desktop-first

- [x] Tauri interval + notification deep links
- [x] Digest includes artist + pool/comic +N
- [x] Encrypted host snapshot passphrase

```mermaid
flowchart TD
  A[Federated Following on Home] --> B[Smart saved-search wake rules]
  C[Artist watch v2] --> D[Tauri interval digest]
  E[Command palette] --> F[Shareable Federated links]
  G[Local smart folders] --> H[Offline Saved cache (shipped)]
```

---

## Cross-reference — FEATURE-IDEAS.md

| FEATURE-IDEAS item | This doc |
| --- | --- |
| Collection / Continue reading | Tier 1 — Continue reading |
| Federated Following on Home | Tier 2 — Home as hub |
| Smart Saved search groups | Tier 2 — Smart wake rules |
| Offline Saved cache | Tier 4 |
| Unified download manager | Tier 1 — Download manager |
| Why this post? | Tier 2 — Discovery |
| Cross-site artist watchlist | Tier 1 — Artist watch v2 |
| Blacklist Coach preview | Tier 2 |
| Taste Diff vs collections | Tier 2 |
| Pool Series → Federated | Tier 2 |
| Video Saved | Tier 1 — Video → Saved |
| Inkbunny fav / Weasyl Following / FA journals / IB reader | Tier 3 |
| Local smart folders / dupes / sidecar health | Tier 4 |
| Tauri tray / sign-in / encrypted snapshot | Tier 1 + Tier 6 |
| Command palette / Federated links / reading themes | Tier 2 + Tier 5 |

---

## Changelog

| Date | Change |
| --- | --- |
| 2026-12-16 | Initial checklist from codebase review + NEXT-SLATE / FEATURE-IDEAS sync. |
| 2026-12-16 | Tier 1 code pass: multi-host artist check, tray interval, downloads settings, tests. |
| 2026-12-16 | Tier 1 pass 2: `readerContinue` in main, watched tray +N refresh, download history persist, checklist sync. |
| 2026-12-16 | Artist watch v2: FA, Inkbunny, Itaku origins + Home chip navigation. |
| 2026-12-16 | Tier 2 complete in checklist; build-lane sync. |
| 2026-12-16 | Tier 3: FA journal watchstream (`journalwatch`), video Saved enrich regression tests; Inkbunny fav marked blocked. |
| 2026-12-16 | Tier 3: Weasyl Following inbox proxy; favs:me heart state + favorites API fallback. |
| 2026-12-16 | Tier 4 v1: Local sidecar health tool (`localSidecarHealth.ts`, `LocalSidecarHealthPage.vue`). |
| 2026-12-16 | Tier 4: Offline Saved IDB cache + Saved page fallback. |