# Upstream fold checklist (Material e621 → PawDeck)

**Context:** PawDeck (`lovelyspacedog/m-e621`) and [avoonix/material-e621](https://github.com/avoonix/material-e621) do not share a Git merge-base in this checkout. Cherry-picks from upstream fail; port **behaviors**, not commits.

**Reference range:** after upstream `75b10f8` (*add sitemap*) through:

| Commit | Summary |
|--------|---------|
| [7c87327](https://github.com/avoonix/material-e621/commit/7c87327a41c0a64d43acb4ea1ec0fb72a7eb4399) | SVG favicon, cleanup |
| [ad9e1d1](https://github.com/avoonix/material-e621/commit/ad9e1d1c23122475116517b9ad36f03fb05a33ac) | e621 API v2, deps, tag search, auto-load, remove Tauri |
| [22d643e](https://github.com/avoonix/material-e621/commit/22d643e4caaf33a8c636ca2e900ea02b856b1aa4) | Favorites direct API, auth, limits, tag combobox |
| [a4854c3](https://github.com/avoonix/material-e621/commit/a4854c303913e3d13a8ce53d1ceb1d23c5693044) | MP4 playback |

**Last reviewed against:** upstream `master` @ `a4854c3`, PawDeck `master` @ time of writing.

**Implementation log:** 2026-12-15 — Priority 1 + Priority 2 (limits, `mode=extended`, README); manual Live verify still open.

---

## Priority 1 — Port (user-visible, bounded diff)

### Tag search combobox (`ad9e1d1` + `22d643e4`)

**File:** `src/Tag/TagSearch.vue`

- [x] Add `:hide-no-data="false"` and an empty `<template #no-data />` on the `v-combobox` (fixes suggestions not showing immediately).
- [x] Update slot props: `#selection` and `#item` use `internalItem` (Vuetify 3.7+), not bare `item`. _(Deferred on PawDeck: Vuetify **3.8** types/runtime still use `item`; revisit with Vuetify 4 upgrade.)_
- [x] Replace post-count class `text-caption` → `text-body-small` if matching upstream styling.
- [x] Rewrite the `model` **setter** to diff `selected` vs `props.tags` with `differenceBy` (emit `remove-tag` / `addTag` per added/removed item), instead of only handling a single new string entry — fixes tags not accepted on home search.

**Verify**

- [ ] Home: type a novel tag, pick from autocomplete, press Enter — tag appears and search runs.
- [ ] Remove chips via close control; bulk edits in combobox sync with tag list.
- [ ] Loaded tag suggestions appear on first keystroke without needing extra focus tricks.

---

### e621 favorites without legacy Vercel proxy (`22d643e4`)

**Files (likely):** `src/worker/api/index.ts`, `src/Post/postListManager.ts`, `src/Settings/AccountSettingsPage.vue`, `src/services/UrlStore.ts`, optionally `serve.py` docs only.

- [x] For **e621 / e6ai-only** paths: favorite/unfavorite via `buildUrl(baseUrl, "favorites.json")` and `favorites/:id.json` with `Authorization` header (mirror upstream `custom.posts.favorite` / `unfavorite`).
- [x] Stop requiring `proxyUrl` for e621 favorite toggle when direct API + CORS work from the deployed origin (direct first; `TypeError` / failed fetch → same-origin proxy).
- [x] Keep **same-origin** `/api/favorites` in `serve.py` as fallback for Expedition / hosts that still rely on proxy (do not delete server path until direct path is proven on production).
- [x] Keep proxy for **votes** and **comments** (upstream removed vote proxy; PawDeck still uses it and multi-site vote backends).
- [x] After direct path works: remove or hide “Favorites API” / `proxyUrl` UI for pure e621 users; document default behavior in README-CONTINUED if settings change. _(Account settings + README-CONTINUED self-hosting section.)_

**Verify**

- [ ] Logged in on `https://pawdeck.tonypup.box.ca` (or current Live host): favorite and unfavorite an e621 post.
- [ ] Repeat on `npm run dev` localhost if that is a supported workflow.
- [ ] Federated / FA / Furbooru / etc. favorite flows unchanged.
- [ ] Confirm browser network tab: e621 favorites hit `*.e621.net` (direct) or same-origin `/api/favorites` (fallback), not `material-e621-proxy.vercel.app`.

---

## Priority 2 — Optional parity (UX / hygiene)

### Numeric limits as whole numbers (`22d643e4`)

**Files (upstream pattern):** new `src/services/wholeNumber.ts`, `PostsStore.ts`, `HistoryStore.ts`, `PersistanceService.ts`, `defaultSettings.ts`, `PostSettingsPage.vue`, `HistorySettingsPage.vue`.

- [x] Add `wholeNumber()` + shared min/max ranges for post list, tag fetch, sidebar suggestions, history length.
- [x] Replace limit `v-slider` controls with `v-number-input` + range bindings (or keep sliders but clamp on save — pick one UX). _(Clamping in stores + `PersistanceService`; Post settings use `v-text-field` type=number — no `v-number-input` on Vuetify 3.8.)_

**Verify**

- [ ] Limits persist as integers; no `320.7`-style values in IndexedDB export.

---

### `posts.json` query parity (`ad9e1d1`)

**File:** `src/worker/api/index.ts`

- [x] Add `mode: "extended"` to e621 `posts.list` query params (PawDeck already adapts v2 rows via `e621AdaptPost`; this matches upstream requests).

**Verify**

- [ ] Live smoke / manual search still returns posts; blacklist and auth headers unchanged.

---

### Analyzer cache key includes auth (`22d643e4`)

**File:** `src/worker/AnalyzeService.ts` (only if touching analyzer fetch paths)

- [x] Ensure `fetchPostsCached` cache keys include `auth?.login` (and base URL) so private `fav:` lists do not leak across accounts on shared profiles. _(Already in `AnalyzeService` JSON cache key.)_

**Verify**

- [ ] Two accounts on same browser profile (switch user): analyzer results do not reuse wrong cache.

---

## Already equivalent — no fold required

- [x] **e621 posts.json v2 JSON shape** — `e621AdaptPost` + `normalizeE621PostsPayload` (Material `Post` internally; upstream migrated whole app to `files` / `stats`).
- [x] **Do not load previous page before page 1** — `postListManager.ts` guards `firstPageNumber <= 1`.
- [x] **MP4 (and more) in viewer** — `PostPreview` / `FullscreenDialog` beyond upstream’s `webm`+`mp4` only ([a4854c3](https://github.com/avoonix/material-e621/commit/a4854c303913e3d13a8ce53d1ceb1d23c5693044)).
- [x] **Favorite analyzer auth** — `FavoritesAnalyzerResult` / `SuggesterResult` pass `account.auth` (plus PawDeck multi-site / unified paths).

**Tests added:** `src/worker/api/e621FavoritesRouting.spec.ts`, `src/services/wholeNumber.spec.ts`.

**Manual verify still open:** checkboxes under Priority 1 *Verify* sections (home tag UX, Live favorite toggle).

---

## Explicitly do not fold

- [ ] ~~Migrate entire codebase to upstream v2 `Post` model (`file` → `files`, `stats`, …)~~ — conflicts with multi-site adapter architecture.
- [ ] ~~Remove `src-tauri` / desktop app~~ — PawDeck actively extends Tauri (tray, desktop login, etc.).
- [ ] ~~Blind merge upstream dependency stack~~ (Vuetify 4, Vite 8, TS 6) — separate upgrade; steal only TagSearch-sized pieces on current Vuetify 3.8 unless planning full toolchain bump.
- [ ] ~~Drop vote/comment proxy~~ — upstream removed voting; PawDeck keeps e621 + Furbooru vote flows.
- [ ] ~~Port [7c87327](https://github.com/avoonix/material-e621/commit/7c87327a41c0a64d43acb4ea1ec0fb72a7eb4399) Vercel/svg favicon/.vscode wholesale~~ — PawDeck branding, `serve.py`, GHCR/Expedition deploy differ.

---

## Suggested implementation order

1. Tag search (Priority 1) — smallest risk, clears upstream issues #35-adjacent tag UX.
2. e621 favorites direct API (Priority 1) — closes spirit of upstream #25; keep `serve.py` fallback.
3. Optional whole-number limits and `mode: extended` when convenient.

---

## Maintenance

When upstream `master` moves again:

```bash
cd ~/Scripts/me621   # or your checkout
git fetch upstream
git log --oneline <last-upstream-sha>..upstream/master
```

Diff touched paths against this checklist; extend sections rather than replacing history.