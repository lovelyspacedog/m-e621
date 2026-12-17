# PawDeck — browser QA bugs (tracked)

From full MCP/Grok checklist run **2026-12-16** on `https://pawdeck.tonypup.box.ca` · pre-fix build **fff5c7b** · fix ship **`27bf6f6`**.  
**Grok re-verify:** [GROK-ACCEPTANCE-TESTS.md](./GROK-ACCEPTANCE-TESTS.md) — **ACCEPT run 5** on **`b95d28a`** (2026-12-16), A–F pass.  
Full run notes: agent report `pawdeck-full-checklist-status.md`. Triage excludes upstream (FA Cloudflare), agent env limits (no folder picker / offline DevTools), and checklist wording drift.

**Status:** `[ ]` open · `[~]` in progress · `[x]` fixed · `[?]` needs local repro

---

## Confirmed / high-confidence code defects

### 1. Saved-search Wake-up — Comlink `postMessage` clone error

- [x] **Repro:** Settings or e621 mode → `/#/tools/saved-wake` → add gallery saved searches if empty → **Check all** (or per-row Check).
- [x] **Symptom:** Row status / snackbar: `Failed to execute 'postMessage' on 'MessagePort': [object Object] could not be cloned.`
- [x] **Fix:** `SavedSearchWake.vue` — `getPosts(toRaw({ … }))`, `toRaw` on `userId` / `sfwOnly` / unified args (matches `runStaleSavedSearchWake.ts` + Home artist Check).
- [x] **Touch:** `src/Discovery/SavedSearchWake.vue`.
- [x] **Acceptance:** Grok A on `b95d28a` — caught up, no clone error.
- [x] **Evidence:** `run5-A-e621.png`, `run5-A-federated.png` (prior: `saved-wake-postmessage-clone-error.png`).

---

### 2. Duplicate CSS `view-transition-name: applogo`

- [x] **Repro:** Open `/#/` → hard reload → DevTools console on first paint.
- [x] **Symptom:** `Unexpected duplicate view-transition-name: applogo` (×2 on reload).
- [x] **Fix:** Landing hero keeps `applogo`; sidebar logo in `App.vue` no longer uses the same transition name (`viewTransition.ts`: landing owns `applogo`).
- [x] **Touch:** `src/App.vue`, `src/Landing/LandingPage.vue`.
- [x] **Acceptance:** Grok B on `b95d28a` — clean console (`run5-B-landing.png`).

---

## Suspected — reproduce locally before coding

### 3. Federated `fed=1` navigation drops `?settings=` overlay query

- [x] **Likely cause:** Command palette (and similar) `router.push({ query: { tags } })` replaced the whole query, dropping `settings` and `fed=1`.
- [x] **Fix:** `mergeRouteQueryPreserving` in `federatedShareLink.ts`; Command palette merges preserved keys when navigating with a partial `query`.
- [x] **Touch:** `src/misc/util/federatedShareLink.ts`, `src/misc/components/CommandPalette.vue`, `federatedShareLink.spec.ts`.
- [x] **Acceptance:** Grok C on `b95d28a` — `settings=posts`, palette with/without overlay (`run5-C2.png`, `run5-C3-*.png`).

---

### 4. Federated Post Suggester stuck loading (>40s)

- [x] **Mitigation:** `SuggesterResult.vue` — 120s timeout with error message; plain-object unified fetch args for worker (`JSON.parse(JSON.stringify(buildUnifiedFetchArgs))`).
- [x] **Repro:** Federated → Suggester → own favorites.
- [x] **Touch:** `src/Suggester/SuggesterResult.vue`.
- [x] **Acceptance:** Grok D on `b95d28a` — ~15s to result (`run5-D-result.png`).

---

### 5. Tailspace mode — `/#/suggester` shows Suggester instead of redirecting

- [x] **Router guard:** Already redirects `tailspace` + e621-shaped routes → `TailspacePosts`.
- [x] **Command palette:** Already omits tools when `!modeSupportsDiscoveryTools` (Tailspace/News/u18chan).
- [x] **Grok:** Tailspace → `/#/tailspace/posts`; palette omits Suggester (`b95d28a`, `run5-E-palette.png`).
- [x] **Evidence:** prior `tailspace-suggester-not-redirected.png` superseded by run 5.

---

### 6. Saved collections — sidebar select does not set `?collection=` URL

- [x] **Fix:** `selectCollection` in `SavedPostsPage.vue` calls `router.replace({ query })` with `collection` / `resume` when applicable.
- [x] **Touch:** `src/Post/SavedPostsPage.vue`.
- [x] **Acceptance:** Grok F on `b95d28a` — `?collection=` + sidebar All saved (`run5-F-collection.png`).

---

## Explicitly out of scope (not PawDeck bugs)

- [x] **FurAffinity 503** — Cloudflare / upstream; snackbar skip behavior is correct.
- [ ] **e621 favorites tools “0 favs” in Grok** — verify locally with same backup; may be automation/API blocking.
- [x] **Header “recent destinations”** — product has **Recent searches** only; `BROWSER-MCP-FEATURE-CHECKLIST.md` updated.
- [x] **Artist watch per-origin chips hidden** — by design until +N on multiple origins (`HomePage.vue`).

---

## Fix order (suggested)

1. ~~**#1** Wake-up Comlink~~ — shipped in tree (pending deploy verify).  
2. ~~**#2** `applogo` duplicate~~ — shipped.  
3. ~~**#3** query preserve + nav queue~~ — Grok C pass `b95d28a`.  
4. ~~**#4** Suggester~~ — Grok D pass.  
5. ~~**#5** Tailspace guard~~ — Grok E pass.  
6. ~~**#6** collection URL~~ — Grok F pass.

---

## Changelog

| Date | Change |
| --- | --- |
| 2026-12-16 | Initial list from Grok full checklist triage (build fff5c7b). |
| 2026-12-16 | Fixes: Wake-up `toRaw` getPosts; sidebar applogo VT; palette query preserve; Suggester timeout + plain unified; Saved collection URL sync. Shipped `27bf6f6`. |
| 2026-12-16 | Added `GROK-ACCEPTANCE-TESTS.md` for post-ship manual accept A–F. |
| 2026-12-16 | **Grok run 5 ACCEPT** on `b95d28a` — A–F pass; browser QA arc closed. |