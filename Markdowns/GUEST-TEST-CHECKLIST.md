# PawDeck — guest manual test checklist

User-operated tests for **guest functionality only**: no API keys, cookies, passwords, or site sign-in. Use a fresh browser profile or incognito and leave **Settings → Account** empty.

**Suggested target:** [pawdeck.tonypup.box.ca](https://pawdeck.tonypup.box.ca)

**Out of scope (requires login somewhere):** Federated/Inkbunny/FA/Itaku/SoFurry/Tailspace **Following**, remote **favorite** toggles, **posting** comments on remote gallery sites, Account **Sign in**, blacklist **push** to signed-in children, Scent Marks **admin** pin/delete.

---

## Setup

- [ ] Open PawDeck in a fresh session; confirm landing loads without errors
- [ ] Confirm app-bar build hash / title area looks sane (self-host vs Live)
- [ ] Hard-refresh once; no stuck loading spinners on landing

## Landing & info

- [ ] Site-mode chips visible; switching a chip updates mode context
- [ ] **Browse posts** opens Posts for the selected mode
- [ ] **Scent Marks** opens `#/scent-marks`
- [ ] **Info** dialog: About, Changelog, and TOS tabs open and scroll
- [ ] Tag Wiki snippet loads; **Another page** fetches a different tag
- [ ] Clicking wiki tag opens e621 search in-app
- [ ] Settings gear opens Settings (overlay on desktop, full page on narrow viewport)
- [ ] Latest updates / Show more modal works
- [ ] Footer links and age/AGPL copy present

## Global navigation & shell

- [ ] Sidebar opens/closes on mobile; closes after navigating a link
- [ ] Site switcher changes mode (e621, Federated, News, u18chan, etc.)
- [ ] **Home** (`#/home`) shows shortcuts appropriate to current mode
- [ ] Browser back/forward between hash routes works
- [ ] Header history menu lists recent in-app destinations
- [ ] **SFW only** shield toggles on and affects rating-safe browsing where supported
- [ ] With **SFW only** on, Video mode is not offered / active Video demotes

## Settings (guest-safe)

- [ ] Settings search finds rows (try “hotkey”, “blacklist”, “layout”)
- [ ] **Appearance**: theme, light/dark/system, density, route transitions apply
- [ ] **Post settings**: list vs grid, compact cards, infinite scroll, toolbar ⋮ vs icons
- [ ] **Blacklist**: add a line; feed hides or blurs per display mode (do not use push to signed-in children)
- [ ] **History**: browsing records searches/opens (local profile only)
- [ ] **Backup**: download sanitized JSON; preview restore dialog (cancel restore unless intentional)
- [ ] **Info** shows commit; Debug toggle does not break the app
- [ ] Account left empty; no verified logins shown

## e621

- [ ] Default Posts feed loads with thumbnails
- [ ] Search bar query returns expected results
- [ ] Open post detail: tags, description, notes (if any), score/favs display
- [ ] Fullscreen viewer opens; swipe/prev-next; `o` opens source site tab
- [ ] Comments rail shows existing comments (read-only as guest)
- [ ] Favorite heart does not toggle without account (login prompt or noop — expected)
- [ ] Random, score, and media filters in ⋮ toolbar affect results
- [ ] **Go to top** appears after scrolling the feed
- [ ] **Layout** menu: grid, full-width, compact, infinite scroll vs paging
- [ ] Save search from sidebar; reopen saved search runs same query
- [ ] **Saved posts** (`#/saved`): bookmark a post, find it in list, remove bookmark
- [ ] Named **collections** on Saved: create, assign bookmark, filter by collection

## blep

- [ ] Switch to blep mode; Posts load (https://blep.art/)
- [ ] Search and open a post; pools and favorites behave like e621-family

## Floofgens

- [ ] Switch to Floofgens mode; Posts load (https://floofgens.net/)
- [ ] Search and open a post; flat-tag posts categorize in feeds
- [ ] Pools browse and open a pool reader with `?origin=floofgens` when applicable

## Federated (Search only — not Following)

- [ ] Enter Federated from landing; multi-select site chips; selection persists after leaving and returning
- [ ] **Search** feed merges enabled children by date
- [ ] Origin badges on cards; click alternate-origin chip opens correct child post
- [ ] Duplicate collapse: one card with other origins as chips when appropriate
- [ ] Disable one child in chips; feed still loads others; snackbar if a child fails
- [ ] Do **not** use sidebar **Following**; if opened by mistake, expect empty/error messaging, not a hang
- [ ] **Defaults** / **Auth only** presets change enabled children without adding credentials

## Per-site guest browse (no Account credentials)

- [ ] **FurAffinity**: search and open submission; guest browse works or Cloudflare block shows clear message (not raw 403)
- [ ] **Weasyl**: Federated or Weasyl mode shows SFW-only guest results; no fav toggle
- [ ] **Furbooru**: search/browse without API key (SFW/public limits acceptable; no crash)
- [ ] **Inkbunny**: search and open submission; multi-file gallery dialog works
- [ ] **Itaku** / **SoFurry** / **Tailspace** posts: browse/search without token; follow actions fail gracefully without login
- [ ] **Tailspace** comics list opens; comic reader Gallery/Scroll navigation works
- [ ] Fluffle reverse-image on a still (≤4 MiB) returns results or clear error

## Pools & comics

- [ ] e621 **Pools** name search returns rows; covers load or show placeholder state
- [ ] Watch a pool (local watch); **Watched** section shows entry
- [ ] Open pool reader: chunk pagination, arrow keys, fullscreen cross-chunk navigation
- [ ] **Save chunk** / browser download for pages (download-only OK without Local write)
- [ ] Federated **Pools** merged name browse with origin badges
- [ ] Open pool with explicit `?origin=` so ID does not collide
- [ ] Tailspace comic from Federated Pools (Tailspace comics toggle on) opens reader; back returns to Pools

## News

- [ ] News mode feed loads day-grouped articles
- [ ] Source filter chips (Flayrah, Dogpatch, etc.) narrow results
- [ ] Open article in-app reader; images enlarge; text size / column width controls work
- [ ] Mark read / saved; article appears in saved state
- [ ] `author:` / `tag:` / `source:` filters narrow feed
- [ ] **Load older** on a paged source advances archive
- [ ] Optional: add custom `https` RSS URL (stored locally); chip appears and merges on page 1
- [ ] Offline or blocked source: other sources still show; last-good cache message if applicable

## Video (optional hub)

- [ ] Turn **SFW only** off; enable **Video mode** in Post settings
- [ ] Video hub appears in site picker
- [ ] Murrtube and/or Badpups cards load; open detail/overview
- [ ] Site filter chips and date merge behave
- [ ] Layout → Autoplay video (Video-only) respects mute/autoplay settings
- [ ] Playback uses proxy URLs; no login prompt

## u18chan

- [ ] Pick an index catalog (not Gore unless intentionally enabled in settings)
- [ ] Catalog cards load; magazine/grid size slider works
- [ ] Open thread: OP + replies; **Thread / Gallery / Scroll** modes
- [ ] Watch thread (eye); **Watched** sidebar list and +N after new replies (may need revisit)
- [ ] **Saved** thread bookmark from card or header
- [ ] Download single image and **Download CBZ** from reader
- [ ] Guest reply compose: name/tripcode/password fields present; submit shows success or site error (no PawDeck login)

## Local library (no remote login)

- [ ] Switch to **Local**; grant folder access (Chromium) or use Tauri browse roots
- [ ] Grid lists images/video/audio; fuzzy search finds a known file
- [ ] `folder:` tag limits to one subfolder
- [ ] Heart favorite on a Local post; filter `type:favorited`
- [ ] Playback position resumes on reopen (sidecar behavior)
- [ ] **Remux** on one unplayable file (or cancel bulk remux dialog)
- [ ] **Fluffle tag** on untagged still (≤4 MiB) writes or updates `.me621-tags.json` when permitted

## Discovery tools (public data only)

Use a **known public username** on e621-family sites; leave username blank only where the tool does not require own favorites.

- [ ] **Post Suggester**: run for public user; ranked results load
- [ ] **Favorite Analyzer**: sample public favorites; tag ranks and export/copy
- [ ] **Artist Radar** / **Similar Artists** / **Pool-Series Suggester**: run with public username
- [ ] **History Insights**: shows tags from local browse history
- [ ] **Saved-search Wake-up**: saved gallery search shows newer-hit badge behavior
- [ ] **Cross-post Finder**: still image search returns Fluffle/heuristic chips
- [ ] **Taste Pack**: export JSON; optional import preview (cancel if unsure)
- [ ] **Activity heatmap**: calendar renders from public-favorites sample
- [ ] Tools unavailable in Tailspace/News/u18chan show redirect or blocked state, not a blank page

## Scent Marks (public guestbook)

- [ ] Trail lists existing marks; pinned marks sort first
- [ ] Submit a short mark; it appears or shows **Blocked: …** for blocklist terms
- [ ] Do **not** use admin unlock; guest cannot pin/delete others’ marks

## Media, accessibility, PWA

- [ ] Feed GIF animate / video autoplay settings respected; off-screen video unloads
- [ ] Fullscreen slideshow timing pauses with `prefers-reduced-motion` (if testable)
- [ ] Story/PDF preview opens for a suitable post type when encountered
- [ ] Queue toolbar on music-capable mode plays through audio posts in fullscreen
- [ ] Install or add to home screen if desired; standalone display and safe-area padding on mobile
- [ ] PWA update banner appears after a deploy (optional; timing-dependent)

## Resilience

- [ ] Toggle offline in devtools: Local and News cache still usable; remote modes disabled or messaged clearly
- [ ] Failed download enters offline queue message; reconnect retries (optional)
- [ ] No credentials in sanitized backup JSON (spot-check downloaded file)