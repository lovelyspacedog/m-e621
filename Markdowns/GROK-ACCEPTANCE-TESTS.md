# PawDeck — Grok manual acceptance (post–browser QA fix)

**Purpose:** Verify deploy **`b95d28a`** (or newer; **C** needs ≥ `b95d28a`; **A** needs ≥ `2fe3101`) from [BROWSER-BUGS-CHECKLIST.md](./BROWSER-BUGS-CHECKLIST.md).  
**Target:** `https://pawdeck.tonypup.box.ca`  
**Profile:** Signed-in recommended for Suggester; Wake-up only needs gallery saved searches on the active profile.

**Agent rules:**
- Mark each test **PASS** / **FAIL** / **SKIP** with one-line evidence.
- Prefer `aria-label`, visible button text, and URL hash query over CSS classes.
- On FAIL: screenshot + console error (if any) + full hash URL.
- Do **not** fail Tailspace test #5 if site mode was not Tailspace before navigation.

---

## Prep (once)

| Step | Expected |
| --- | --- |
| Unregister service worker → hard reload | Landing shows **B95D28A** or newer for full A–F |
| If build &lt; `b95d28a` when testing **C** | **STOP** — stale bundle; unregister SW + hard reload |
| Optional: import `pawdeck-config.json` | Account shows verified logins (for test **D** only) |

---

## A · Saved-search Wake-up — no Comlink clone error

**Fix:** #1 · **Route:** `/#/tools/saved-wake`

| # | Action | PASS if |
| --- | --- | --- |
| A1 | Site mode **e621** (or **Federated**). Ensure ≥1 **gallery** saved search in sidebar (not News). Open Wake-up tool. | Page lists saved searches |
| A2 | Click **Check all** (or Check on each row). | Each row ends with status like `caught up`, `baseline set`, or `N newer…` — **not** `postMessage` / `could not be cloned` |
| A3 | DevTools console during A2 | No `Failed to execute 'postMessage' on 'MessagePort'` |

**FAIL capture:** row status text + console stack + screenshot.

---

## B · Landing — no duplicate `applogo` view-transition

**Fix:** #2 · **Route:** `/#/`

| # | Action | PASS if |
| --- | --- | --- |
| B1 | Open `/#/` · hard reload (Ctrl+Shift+R) | Landing renders |
| B2 | Console on first paint after reload | **No** warning containing `duplicate view-transition-name: applogo` |

**Note:** Other console noise is OK unless it blocks the app.

---

## C · Command palette — keep `settings` + `fed=1` on partial navigate

**Fix:** #3

| # | Action | PASS if |
| --- | --- | --- |
| C1 | Switch to **Federated** · `/#/posts` with any search. Sidebar **Copy Federated link** — note URL has `fed=1` and `sites=…` | — |
| C2 | App bar **Downloads** → **Change destination…** | Settings overlay opens; hash URL includes `settings=posts` (or `posts` section) **and** still has `fed=1` |
| C3 | `Ctrl+K` / `Meta+K` → pick a **Saved search:** … (not “Browse posts”) | Navigates to posts with new `tags=`; URL **still** has `fed=1` **and** `settings=posts` (or equivalent settings query) |
| C4 | Close settings overlay (Esc or back) | App usable; `fed=1` may remain — OK |

**FAIL capture:** full URL after C3.

---

## D · Federated Post Suggester — no silent infinite spinner

**Fix:** #4 · **Needs:** signed-in Federated children (e621 API key minimum).

| # | Action | PASS if |
| --- | --- | --- |
| D1 | **Federated** mode · `/#/suggester` · run with **own** favorites (blank username if e621-shaped). | — |
| D2 | Wait up to **90s** on result route | **Either:** ranked suggestion feed / sidebar tags appear **OR** red error text (including timeout message about favorites / Federated child) **OR** snackbar about skipped children |
| D3 | | **Not** PASS if only spinner/progress with **no** error and **no** posts after 90s |

**SKIP reason example:** no API keys / “Sign in” gate before run starts.

---

## E · Tailspace — Suggester blocked

**Fix:** #5 (regression guard; no new code in `27bf6f6`)

| # | Action | PASS if |
| --- | --- | --- |
| E1 | Site switcher → **Tailspace** · confirm `/#/tailspace/posts` (or comics) | Mode is Tailspace |
| E2 | `Ctrl+K` → search `suggester` | **Post Suggester** **not** in results (tools hidden) |
| E3 | Navigate URL bar to `/#/suggester` | Redirects to **`/#/tailspace/posts`** (or catalog), **not** Suggester form |

---

## F · Saved — collection updates URL

**Fix:** #6 · **Route:** `/#/saved`

| # | Action | PASS if |
| --- | --- | --- |
| F1 | Create collection **Grok accept** if needed; bookmark ≥1 e621 post into it | Collection appears in sidebar |
| F2 | Click collection name in sidebar (not “All saved”) | Hash URL includes `collection=<uuid>` |
| F3 | Click **All saved** | `collection` query removed from URL |
| F4 | (Optional) `/#/home` → **Continue reading** for a collection with progress | Lands `/#/saved?collection=…&resume=1` and reopens last post |

---

## Optional diagnostic · e621 favorites (environment)

**Not a regression gate for `27bf6f6`.** Run only if Tony asks.

| Step | Expected if healthy browser |
| --- | --- |
| e621 mode · signed in · `/#/analyzer` · Analyze own favorites | Sample size &gt; 0 or clear “sign in” if no key |
| Network: `posts.json` for favs | Includes login/api_key query params for `favs:me` |

---

## Paste-back report

```markdown
Build hash:
Date:
Profile: guest | signed-in

| Test | Result | Notes |
| --- | --- | --- |
| Prep | | |
| A Wake-up | PASS / FAIL / SKIP | |
| B applogo VT | PASS / FAIL | |
| C palette query | PASS / FAIL / SKIP | URL after C3: |
| D Federated Suggester | PASS / FAIL / SKIP | seconds waited; outcome |
| E Tailspace guard | PASS / FAIL | final URL E3: |
| F Saved collection URL | PASS / FAIL | |

Failures (screenshots / URLs):

Ship recommendation: PASS all of A–F → **ACCEPT** browser QA arc; any FAIL → note which fix regressed.
```

---

## First run results (`27bf6f6`, 2026-12-16)

| Test | Result | Note |
| --- | --- | --- |
| A Wake-up | **FAIL** | `postMessage` clone on Check all (retest after SW unregister) |
| B applogo | **PASS** | |
| C palette query | **FAIL** | `fed=1` / `sites` dropped on C2 (Change destination) and C3 (palette); `settings` kept |
| D Suggester | **PASS** | ~22s |
| E Tailspace | **PASS** | |
| F Saved URL | **PASS** | |

**Follow-up ship:** deep `plainWorkerArgs` for Wake-up `getPosts`; `mergeRouteQueryPreserving` on all `useRouterQueryHelpers` replaces + settings overlay write.

**Run 2 (`2fe3101`):** A pass; C fail (settings not in URL; palette dead with `fed=1`). **Round 3** fixes `mergeLocationQuery` + skip redundant `applyFederatedShare` — retest **C** only unless full regression wanted.

**Run 3 (`687b2a0` / `ace842c`):** C fail unchanged (no `settings=posts`; palette no-op with overlay open).

**Run 4 (`750e35c`):** C still fail (explicit route target; cancelled navigation diagnosed).

---

## Run 5 — **ACCEPT** (`b95d28a`, 2026-12-16, signed-in)

| Test | Result | Notes |
| --- | --- | --- |
| Prep | pass | SW unregister + hard reload → **B95D28A** |
| A Wake-up | **PASS** | e621 Hot + Popular Today caught up; Federated “Grok accept fed” ~3s; no console errors |
| B applogo VT | **PASS** | No duplicate `applogo` warning |
| C palette query | **PASS** | C2 `settings=posts` + fed/tags kept; C3 overlay wolf→fox+`rating:safe`; control with overlay closed; C4 Esc clears `settings` |
| D Federated Suggester | **PASS** | ~15s to result route with scored feed |
| E Tailspace guard | **PASS** | `/#/tailspace/posts`; palette omits Suggester |
| F Saved collection URL | **PASS** | `?collection=` deep link + sidebar → All saved |

**Ship recommendation:** **ACCEPT** — A–F pass on `b95d28a`. Console noise only external (e621 static CORS, FA 503, Weasyl 403, Furbooru 400).

Screenshots: `pawdeck-acceptance-shots/run5-*.png` (A, B, C2, C3, D, E, F).

---

## Changelog

| Date | Change |
| --- | --- |
| 2026-12-16 | Acceptance sheet for Grok; targets commit `27bf6f6` browser QA fix ship. |
| 2026-12-16 | Grok run: A/C fail, B/D/E/F pass; follow-up fixes documented above. |
| 2026-12-16 | **Run 5 ACCEPT** on `b95d28a` — full A–F pass (signed-in profile). |