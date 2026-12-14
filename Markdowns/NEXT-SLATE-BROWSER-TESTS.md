# NEXT-SLATE — in-browser verification (agent checklist)

Runnable checklist for **Grok / browser automation** against a deployed PawDeck instance. Tied to [NEXT-SLATE.md](./NEXT-SLATE.md) manual follow-up items.

**Default base URL:** `https://pawdeck.tonypup.box.ca` (or `http://localhost:8080/#/` during `npm run dev`).

**App routing:** hash router — paths look like `/#/posts`, `/#/saved`, `/#/home`.

**Agent notes:**

- Prefer **aria-label** / visible button text over brittle CSS classes.
- Turn **SFW only** off in the app bar before Video tests.
- Enable **Video mode** under Post settings if Murrtube/Badpups feeds are empty.
- Host sync tests need **Settings → Backup / restore** and a host with `settings_sync.json` (Expedition / `serve.py`), not Vite alone.
- Mark each section `[x]` only when steps pass; leave `[ ]` with a one-line failure note in your report.

---

## Setup (run once)

- [ ] Open `BASE_URL/#/` — `#app` visible, no console errors on load.
- [ ] Note build hash on landing (compare to expected deploy if given).
- [ ] If build hash looks stale vs deploy: DevTools → Application → Service Workers → **Unregister**; clear site data/cache; hard reload (PWA can serve an old bundle until then).
- [ ] Post settings: confirm **SFW only** matches what you want for the run (hard reload no longer auto-enables SFW from URL tags on first paint; adding `rating:safe` while browsing still trips SFW on).

---

## 1 · #3 Video → Saved

**Automatable:** yes (browser). **Needs:** Video mode on, SFW off, network to Murrtube/Badpups proxies.

### 1a — Bookmark and reopen clip

- [ ] Post settings: enable **Video mode**; switch site mode to **Video** (or Murrtube/Badpups child).
- [ ] Open `/#/posts` — at least one video card loads (thumbnail visible).
- [ ] On a card: bookmark (save) the post — control should succeed without errors.
- [ ] Open `/#/saved` while still in Video mode — sidebar **Saved** reachable.
- [ ] Saved list shows the clip (title or origin chip `murrtube` / `badpups`).
- [ ] Open the saved entry — detail/fullscreen or inline player appears; **thumb not broken** (not empty grey unless source dead).
- [ ] Start playback if controls exist — video or HLS loads without immediate error toast.

### 1b — Host sanitized sync (video rows)

**Skip with reason** if not on Expedition/host sync (`serve.py`).

- [ ] Settings → **Backup** → download **sanitized** JSON — file contains `savedPosts.entries` with `originMode` `murrtube` or `badpups` for the bookmark from 1a.
- [ ] Settings → host sync **Push** sanitized (if available) — succeeds, no credential leak in exported JSON (no `apiKey` strings).
- [ ] Fresh incognito window → same origin → **Pull** sanitized — saved video row still present in `/#/saved`.

**Pass:** 1a checkboxes done; 1b done or explicitly skipped with host limitation.

---

## 2 · #4 Download manager (offline queue)

**Automatable:** partial — use DevTools **Network → Offline** (or OS offline), not real airplane mode.

- [ ] e621 (or any mode): open a post with **Save locally** (or bulk save) while **online** once to confirm feature exists.
- [ ] DevTools → **Offline**; trigger **Save locally** on another post — expect queue/retry behavior (snackbar or Downloads menu), not a silent hang.
- [ ] App bar **Downloads** (`aria-label="Downloads"`) — menu lists **Queued saves** with at least one row.
- [ ] DevTools → **Online**; Downloads menu → **Retry queued** — queue empties or session row shows success; failed rows offer remove.
- [ ] Optional: start **pool CBZ** or **u18chan CBZ** — Downloads **In progress** shows label; **Cancel** ends job (see [NEXT-SLATE §4](./NEXT-SLATE.md#4-unified-download-manager)).

**Pass:** offline queue visible + clear after retry online.

---

## 3 · #1 Continue reading

**Automatable:** yes.

### 3a — Collection resume

- [ ] `/#/saved` — create collection **Agent continue test**; bookmark 2+ e621 posts into it.
- [ ] Filter sidebar to that collection; open post A fullscreen, close.
- [ ] Open post B fullscreen, close — last continue should be B.
- [ ] `/#/home` — **Continue reading** row includes collection name; click — lands on `/#/saved?collection=…&resume=1` and reopens post B (fullscreen or same post id).
- [ ] Download **sanitized** backup JSON — contains `savedPosts.continueByCollectionId` with that collection id and `postKey` for B.

### 3b — Pool `?post=` vs resume (regression)

- [ ] Open a pool reader `/#/pools/<id>?origin=e621` with multiple pages — note a post id deep in the pool.
- [ ] Navigate with `?post=<that id>` — reader focuses that post (not resume cursor).
- [ ] Open same pool **without** `?post=` — bare URL does **not** auto-jump to last resume unless you use Continue from Home/Saved.

**Pass:** 3a + 3b.

---

## 4 · #5 Tauri tray (desktop only)

**Automatable:** skip in browser.

**Pass:** document SKIP in browser report; optional separate desktop run.

---

## 5 · #2 Artist watchlist v2 (cross-site)

**Automatable:** **expect NOT IMPLEMENTED** until v2 ships.

- [ ] `/#/home` — **Artist watch** — add artist via **Watch**; **Check** on e621 — network shows Booru API calls; inspect **`byMode.e621`** (or blep/floofgens) cursors — not legacy flat fields; snackbar confirms check count.
- [ ] Federated post with FA/Inkbunny artist — tag menu **Watch artist on Home** (e621-family only today).
- [ ] **Verify v2 gap:** Home artist row has **no** FA/Inkbunny/Itaku origin chips on one combined row (document as open work, not a failure).

**Pass:** e621-family watch works; v2 multi-origin explicitly still open.

---

## Report template (paste back to chat)

```markdown
Base URL: …
Build hash: …
Date: …

| Section | Result | Notes |
| --- | --- | --- |
| 1 #3 Video | pass / fail / skip | |
| 2 #4 Downloads | pass / fail / skip | |
| 3 #1 Continue | pass / fail / skip | |
| 4 #5 Tray | skip (desktop) | |
| 5 #2 Artist v2 | pass / n/a | |
```

---

## Grok regression notes (2026-12-14, pre-fix `9201abd`)

| Issue | Symptom | Fix shipped |
| --- | --- | --- |
| PWA SW cache | Old `dc11f0b` bundle until unregister + cache clear | Setup steps above (operational) |
| SFW on hard reload | `rating:safe` in URL flipped SFW on despite saved off | Deploy after `fix(saved):` / posts SFW watcher |
| Saved Murrtube | Global Blacklist stub, no `/api/murrtube` on play | `plainSavedEntryForWorker` + enrich short code |
| Artist Check | No e621 request, null cursors | Read `byMode`; snackbar on Check |
| Feed `.m4s` 404 | `#EXT-X-MAP` init `.m4s` hit `/api/murrtube/*.m4s` | Fixed — rewrite `URI="…"` inside tag lines |
| Artist Check (0d1378a) | No Booru traffic / no snackbar | Fixed — `toRaw()` on Comlink `getPosts` args |

---

## Grok follow-up run (post-deploy)

**When:** after Expedition sync; Tony will paste the **new build hash** in chat.

**Goal:** Re-verify the four fixes from the regression table. Sections **2–4** from the main checklist do not need a full re-run unless something regressed.

### Prep

1. Unregister service worker + hard reload; confirm build hash **≠** `9201abd`.
2. Settings → restore sanitized backup **or** keep current profile (14 saved, `zackary911` watch).
3. Post settings: **SFW only OFF**; **Video mode ON** for section A.

### A — Saved Murrtube (must pass)

| Step | Expected |
| --- | --- |
| `/#/saved` → **Refresh** | Murrtube bookmark shows **title + thumbnail** (not red Global Blacklist). |
| Open card fullscreen → Play | Network: `/api/murrtube/inertia` or `/api/murrtube/media` (not zero murrtube calls). |
| Backup JSON `savedPosts.entries[]` | Row has `videoPageUrl` and/or `videoMurrtubeShortCode`. |

**Fail capture:** screenshot card + first failing network URL + whether Refresh was clicked.

### B — Artist Check (must pass)

| Step | Expected |
| --- | --- |
| `/#/home` (e621 mode OK) | Row `zackary911` visible. |
| Click **Check** | Snackbar: `Artist check (e621): … updated.` |
| Network filter `posts` / e621 | At least one Booru API request while Check runs. |
| DevTools → Application → Local Storage state or exported backup | `artistWatchlist.entries[].byMode.e621.checkedAt` is a **number**; **`lastSeenPostId` / `newestPostId` live under `byMode.e621` only** (root-level fields are legacy / stripped). After seeding, `lastSeenPostId` should equal the newest id from the page. |

**Note:** `+N` chip may stay **0** on first check (seeding cursor is expected). Do not fail on `newer: 0` alone.

### C — SFW hard reload (must pass)

| Step | Expected |
| --- | --- |
| Turn **SFW only OFF** in Post settings. | Shield off. |
| Navigate to `/#/posts?tags=rating:safe` (or any URL that already contains safe rating). | **SFW stays OFF** immediately after load. |
| Remove safe tag, add `rating:safe` via search bar | **Now** SFW turns ON. |

### D — Video feed HLS (diagnostic only)

| Step | Expected |
| --- | --- |
| `/#/posts` in Video mode, play a feed clip | If playback fails, copy **one** failing `.m4s` or `.m3u8` request URL (full query string). |
| | Report whether host is `murrtube.net`, `storage.murrtube.net`, or a third-party CDN. |

**Do not block ship on D** unless A–C pass and D is the only remaining issue.

### Paste-back (minimal)

```markdown
Build hash: …
A Saved Murrtube: pass / fail — …
B Artist Check: pass / fail — …
C SFW reload: pass / fail — …
D Feed HLS: pass / fail / n/a — segment URL if fail
```

---

## Grok verified (2026-12-14)

| Build | A Saved | B Artist | C SFW | D HLS |
| --- | --- | --- | --- | --- |
| `0d1378a` | pass (Refresh + enrich; playback blocked by D) | fail (Comlink proxies) | pass | fail (`EXT-X-MAP` bare `.m4s`) |
| `cbf8b72` | (not re-run; A still valid on `0d1378a`) | **pass** — snackbar + `posts.json` 200; `byMode.e621.checkedAt` set | (not re-run; pass on `0d1378a`) | **pass** — init + segments 200; post plays |
| `3f4077c` | — | **fail** — `artist:zackary911` returned `[]`; fixed in next deploy | — | **pass** — Range 206, fast start |
| `bd8af60` | (prior pass) | **pass** — `zackary911+order:id_desc`, ids **6907117** seeded in `byMode.e621`, row open OK | (prior pass) | (prior pass; smoke skip) |

**Regression arc closed on `bd8af60` for Grok sections A–D.**

---

## Grok follow-up #2 — artist tag query (`ffc0704`+)

**When:** after build **`ffc0704`** or **`bd8af60`** on https://pawdeck.tonypup.box.ca (unregister SW + hard reload).

**Scope:** **B only** (unless something obvious regressed). A/C/D already passed on `cbf8b72` / `3f4077c`; optional 30s D smoke if you have time.

### B — Artist Check (must pass)

1. `/#/home`, site mode **e621**, **SFW only OFF**.
2. Confirm **Artist watch** row **`zackary911`** (add via **Watch** if missing).
3. Click **Check** → snackbar `Artist check (e621): 1 watched artist updated.`
4. **Network:** `GET https://e621.net/posts.json?...` with  
   **`tags=zackary911+order%3Aid_desc`** — must **not** contain `artist%3Azackary911`. Response **200** with **non-empty** `posts` array.
5. Export sanitized backup or inspect state →  
   `artistWatchlist.entries[].byMode.e621.lastSeenPostId` and `newestPostId` are **numbers** (e.g. **6907117**), matching **max `id`** on that page; `newer` may be **0** on first seed; `checkedAt` is a timestamp.

6. Click the **row** (not Check) → lands on `/#/posts?tags=zackary911+order%3Aid_desc` (or space-separated equivalent) with results visible.

### Paste-back

```markdown
Build hash: …
B Artist Check: pass / fail — posts.json tag query; lastSeenPostId / newestPostId values; row-open URL
D HLS smoke (optional): pass / skip — time to first frame if tested
```