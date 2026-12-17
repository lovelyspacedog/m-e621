/** Curated PawDeck release notes derived from the fork commit history (Tony Pup). */

export interface ChangelogSection {
  /** ISO date for sorting / stable keys */
  date: string;
  /** Short section heading */
  title: string;
  items: string[];
}

/**
 * Newest first. Sourced from all Tony Pup commits since the Sep 2026 fork
 * push (e621/e6ai profiles through Unified, Local, and the multi-site stack).
 * Upstream Material e621 history lives on GitHub / the About page.
 */
export const changelogSections: ChangelogSection[] = [
  {
    date: "2026-12-16",
    title: "Browser QA fixes (round 4)",
    items: [
      "Federated Posts: Settings overlay and command-palette navigations pass the active route name/path when updating query params",
      "All Posts query updates share one navigation queue so Settings `settings=` is not cancelled by concurrent tag/page replaces",
    ],
  },
  {
    date: "2026-12-16",
    title: "Browser QA fixes (round 3)",
    items: [
      "Federated share links (`fed=1`): opening Settings or a saved search from the command palette keeps `tags` and adds `settings` without resetting the feed",
      "Navigating on a fed URL no longer re-triggers Federated setup when site toggles and layout already match (palette tag changes work again)",
    ],
  },
  {
    date: "2026-12-16",
    title: "Browser QA fixes (round 2)",
    items: [
      "Saved-search Wake-up: worker fetch uses deep plain args and per-profile auth (fixes remaining Comlink clone errors on Check)",
      "Posts query updates and opening Settings keep Federated share params (`fed`, `sites`, layout flags) when the URL already had them",
    ],
  },
  {
    date: "2026-12-16",
    title: "Browser QA fixes",
    items: [
      "Saved-search Wake-up Check no longer fails with a worker clone error when refreshing +N on gallery saved searches",
      "Landing reload avoids duplicate view-transition warnings for the hero logo",
      "Command palette keeps the settings overlay and Federated share-link query params when opening a saved search from the current page",
      "Federated Post Suggester stops with a clear timeout message instead of spinning indefinitely; unified favorite fetch uses worker-safe plain data",
      "Saved posts: picking a collection in the sidebar updates the URL with ?collection= for sharing and resume",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 4 — Local duplicate bytes & dHash",
    items: [
      "Local sidecar health → Review dupes: SHA-256 scan for byte-identical stills (renamed copies) and dHash scan for visually similar clusters (≤80 images/folder; Hamming ≤8)",
      "Settings import integration test proves a JSON restore replaces stale in-tab profile fields",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 6 — Desktop API key sign-in",
    items: [
      "Linux desktop app and Vite dev: Account → e621 / blep / Floofgens / Furbooru capture API credentials from a site window; Inkbunny reads your username after web login then asks once for the API password (not stored)",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 6 — materialIdb persistence",
    items: [
      "Replaced localForage with a slim IndexedDB helper (`materialIdb.ts`) keeping the legacy `material-e621` database so existing settings and caches keep working",
      "Settings, Save Locally metadata, offline Saved posts, News cache, and Local sidecar keys all use the same KV layer",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 6 — SWF / Ruffle consistency",
    items: [
      "Flash/SWF posts use one detector for feed badges, standard fullscreen (outside zoom-pan), and Inkbunny submission viewer",
      "Fullscreen proxies SWF URLs like video for same-origin Ruffle fetch under COEP",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 6 — Encrypted host snapshot",
    items: [
      "Backup → Host sync: optional encrypt with a passphrase (PBKDF2 + AES-GCM envelope in settings_sync.json); Pull decrypts before import preview",
      "serve.py accepts and returns encrypted envelopes without storing plaintext on the host",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 6 — Playwright Federated smoke",
    items: [
      "e2e/federated-smoke.spec.ts: seeded IDB → Home hydrate → fed=1 Posts URL shows Federated sidebar; unified mode sidebar smoke (chromium)",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 4–5 — Local folders, downloads, dupes",
    items: [
      "Local smart folders: named tag rules in settings and the Local Posts sidebar (synced in settings backup)",
      "Downloads: Save Locally path presets, token hints, and destination summary in the app-bar Download manager",
      "Local sidecar health: duplicate still counts (exact same size + basename per browse folder)",
      "Local sidecar health: Review dupes dialog lists duplicate groups and copies filenames for cleanup",
      "Posts sidebar tags: federated pages send tag sets to the worker (no full-post JSON clone); top-N slicing runs in the worker",
      "Command palette: switch site mode and jump to Local smart folders",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 5 — Federated share links",
    items: [
      "Federated Posts: Copy Federated link in the sidebar copies a URL with tags, enabled child sites, Search vs Following, and feed layout flags (`fed=1` query params on the hash route)",
      "Opening a share link switches to Federated and applies the encoded toggles; cookies and API keys stay on the recipient device",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 5 — Command palette",
    items: [
      "Keyboard command palette (`mod+k`, rebindable in Shortcuts): search navigation, discovery tools, settings index rows, saved searches, and saved collections",
      "Settings targets open the desktop overlay (or mobile route) with the right section and anchor",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 4 — Local sidecar health",
    items: [
      "Local mode: Sidecar health scan at `/tools/local-health` (missing `.me621-tags.json`, orphan favorites/tags, remux candidates, untagged stills)",
      "Sidebar link on Local; remux row opens Posts with `folder:` + `type:unplayable`",
      "Saved posts: IDB offline cache (post JSON + thumbs) fills gaps when offline or fetch fails",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 3 — Weasyl Following",
    items: [
      "Weasyl `following:me` uses the authenticated inbox API (`/api/messages/submissions`) and joins Federated Following merges",
      "Weasyl `favs:me` shows favorited hearts on listed posts; favorites proxy prefers `/users/{login}/favorites` with gallery fallback",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 3 — FurAffinity journal watch",
    items: [
      "FurAffinity browse: `following:journals`, `watch:journals`, or `journals:watch` loads the logged-in /msg/journals/ watchstream (proxy action `journalwatch`)",
      "Home on FurAffinity adds a Journal watch shortcut beside Following",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 2 — Federated Following on Home",
    items: [
      "Home in Federated mode lists Following-capable sites with per-origin +N; Check reuses the merged Following fetch and tracks each child separately",
      "Saved-search Wake-up supports optional wake rules: minimum score, rating allowlist, and minimum taste score from favorite tags (sidebar +N uses the same filters)",
      "Post Suggester and Federated feed cards show Why this post chips (matched favorite tags or cross-post sibling)",
      "Pool / Series Suggester in Federated hydrates watched pools (Inkbunny via getPool), Tailspace comics, and fans those seeds out across e621-family and Furbooru list APIs",
      "Taste Diff can compare tag profiles between two Saved collections (defaults to refs vs read-later names when present)",
      "Blacklist Coach shows Federated push preview chips per signed-in child (remapped line + sample collateral, or drop)",
      "Shared reader theme in settings (`reader`, config 71): font, column width, and Default/Sepia/OLED presets sync across News, SoFurry stories, document fullscreen, Tailspace/u18chan scroll, and Inkbunny gallery reader",
      "Inkbunny multi-file submissions: Open as reader at `/inkbunny/gallery/:id` with Gallery/Scroll (Inkbunny or Federated mode)",
    ],
  },
  {
    date: "2026-12-16",
    title: "Tier 1 polish",
    items: [
      "Home Artist watch also covers FurAffinity, Inkbunny, and Itaku (per-origin cursors, FA/IB/Itaku chips on Home, Watch from post artist menus on those sites)",
      "Home Artist watch Check refreshes e621, blep, and Floofgens together; rows show per-site +N chips when more than one host has new posts",
      "Tray wake digest totals artist +N across every e621-family cursor, not only the active site",
      "Tauri: optional periodic tray wake checks (Post settings → Downloads); tray notifications click through to Home; skipped when reduced motion is on",
      "Post settings → Downloads documents the app-bar download manager and tray wake interval",
      "Unit tests for Video-mode Saved route access and murrtube rows in sanitized settings export",
      "Pool and Tailspace comic continue positions live in settings (`readerContinue`) with localStorage mirror; upgrade imports existing browser resume keys",
      "Tray Check refreshes watched pool, comic, and u18chan thread +N totals for the wake summary",
      "Download manager session rows persist in settings (`downloadHistory`, up to 20 completed or failed entries)",
      "Cross-post Finder can Watch artist on Home; Fluffle platform author names become per-site search aliases",
      "Artist watch Check dedupes the same file md5 across e621, blep, and Floofgens so +N is not inflated",
      "Playwright e2e seeds settings and checks Home Continue reading through Saved resume",
      "Host sync sanitized snapshot tests cover murrtube and badpups bookmarks plus collection continue",
      "Offline Save Locally queue unit tests cover offline hold and online flush",
    ],
  },
  {
    date: "2026-12-16",
    title: "blep site icon",
    items: [
      "blep.art site mode and Federated chips use a tongue emoticon instead of a heart so they are not confused with post favorites",
    ],
  },
  {
    date: "2026-12-15",
    title: "Upstream folds and feed video",
    items: [
      "Tag search combobox matches upstream fixes (suggestions show sooner; home tags add/remove reliably)",
      "e621 and e926 favorites call the site API directly, with same-origin /api fallback when the browser blocks CORS",
      "e621 post lists request mode=extended; post and history limits clamp to whole numbers in settings",
      "Feed cards load e621 CDN thumbs directly again; removed COOP/COEP on the SPA shell so Chromium is not blocked by ORB (Expedition cannot proxy static CDN)",
      "Feed preview images fall back through sample, preview, and file URLs when one fails",
      "Layout → Video in feed cards skips full video bytes on list cards; autoplay in feed respects that toggle",
    ],
  },
  {
    date: "2026-12-14",
    title: "blep and Floofgens replace e6ai",
    items: [
      "Removed defunct e6ai mode; added blep.art and floofgens.net as full e621-family site modes (browse, pools, Federated, accounts)",
      "Saved settings migrate e6ai profiles and e6ai:* bookmarks to Floofgens; Federated defaults include e621, blep, and Floofgens",
      "Media and favorites proxies allow blep and Floofgens CDN hosts",
      "Domain migration answers settings export on request only (no second-by-second broadcast to the new host)",
      "Profile sync keeps blep and Floofgens base URLs when legacy misc.e621 still points at e621.net",
      "Federated duplicate detection no longer treats e926.net sources as Floofgens posts",
      "Home Artist watch keeps separate +N cursors per e621-family host (e621, blep, Floofgens); Check and open follow your active site",
      "Artist tag menus on posts and feed cards can Watch or Unwatch for the Home Artist watch list (Federated e621-family posts included)",
      "App bar Downloads shows pool and u18chan CBZ jobs with progress and Cancel while zipping",
      "Regression tests for collection continue in settings backup JSON and pool ?post= vs resume focus",
      "Tauri desktop: system tray (Show, Check for updates, Quit) runs saved-search wake refresh and opens Home with a summary",
      "Saved Murrtube and Badpups bookmarks reload with title, thumb, and short code so playback can re-fetch HLS after refresh",
      "Home Artist watch Check reports errors in a snackbar and stores cursors under byMode for the active e621-family host",
      "Hard reload no longer turns SFW only on from URL safe tags alone; adding rating:safe while browsing still trips SFW",
      "Murrtube HLS init segments (#EXT-X-MAP URI) proxy correctly; Home Artist watch Check uses worker-safe plain args",
      "Artist watch Check seeds post ids into byMode cursors; Murrtube media proxy forwards HTTP Range for faster HLS start",
      "Home Artist watch Check and open search the artist tag name on e621-family sites (not artist: prefix)",
    ],
  },
  {
    date: "2026-12-13",
    title: "Guest-test fixes",
    items: [
      "Favorite Analyzer and discovery tools categorize e621 flat tag lists again (artist, species, and other buckets)",
      "Pool fullscreen advances across chunk boundaries; Federated duplicate-origin chips open the alternate site post",
      "Murrtube HLS segments use absolute proxy URLs; Badpups pagination uses ?page= links",
      "Saved-search Wake-up lists new saved searches and avoids worker clone errors; header shows recent search history",
      "Landing tag wiki and Scent Trail loading are more resilient under quick refresh",
    ],
  },
  {
    date: "2026-11-30",
    title: "Continue reading",
    items: [
      "Saved collections remember the last post you opened in that collection",
      "Home shows a Continue reading row (up to three collections) with a shortcut that reopens the collection and resumes fullscreen on that post",
      "Continue positions sync with sanitized backup and host settings sync",
      "Home Continue reading also lists recent pool and Tailspace comic progress (browser localStorage); picking a Saved collection in the sidebar resumes the last post when one was saved",
      "Tailspace comic reader remembers your page and reopens it when you return without a page link",
      "Video mode (Murrtube / Badpups): bookmark clips into Saved and collections; Saved stays in the nav while Video is active",
      "App bar Downloads lists queued Save Locally jobs (retry or remove) and the Local bulk remux job (cancel)",
      "Home Artist watch tracks e621 artists and shows +N after Check when newer posts exist",
    ],
  },
  {
    date: "2026-11-20",
    title: "e621 feed fix",
    items: [
      "e621 and e6ai post feeds load again after upstream posts.json started returning a bare post array instead of { posts }",
      "e621 posts.json rows are adapted into PawDeck’s post model again (score under stats, media under files, flat tag lists)",
      "e6ai defaults to https://e926.net/ for API calls; saved profiles still on e6ai.net migrate on load so fetches do not fail when that host is unreachable",
      "e6ai/e621 posts only send API credentials when the search needs login (invalid saved keys no longer break public browse); verify surfaces SessionLoader::AuthenticationFailure with e926 key guidance",
    ],
  },
  {
    date: "2026-11-16",
    title: "Tailspace, CBZ downloads, and proxy fixes",
    items: [
      "Tailspace Posts loads again after Tailspace moved browse posts to the Remix browse-posts.data feed (replacing the retired JSON paginated API)",
      "Tailspace comic readers decode multi-line turbo-stream `.data` responses (deferred P-lines) instead of failing JSON parse",
      "Download CBZ (ZIP comic archive) on Tailspace comics, u18chan thread dumps, pool readers (chunk or all), and Inkbunny multi-file galleries",
    ],
  },
  {
    date: "2026-10-29",
    title: "Canonical host and build hygiene",
    items: [
      "Live canonical URL and build-time metadata use pawdeck.tonypup.box.ca (VPS M_E621_DOMAIN)",
      "Type-check passes again for feed-seen cursors and unified Saved posts fetch",
    ],
  },
  {
    date: "2026-10-19",
    title: "Catalog grid sizing",
    items: [
      "Post settings and dedicated-mode headers add a slider for catalog and magazine thumbnail grid size (u18chan, Tailspace, News magazine, pools, comic pickers)",
      "u18chan: bookmark threads to Saved, download images or the full dump from the thread reader",
    ],
  },
  {
    date: "2026-10-11",
    title: "Safer sessions and steadier feeds",
    items: [
      "Home and the Posts sidebar show +N when the default browse or Following has posts newer than the last ones you scrolled past",
      "Hide-mode blacklist keeps loading when a whole page is filtered out",
      "Inkbunny multi-file fullscreen shortcuts move through pages before the next submission",
      "Reloading while u18chan is open stays on u18chan",
      "Turning SFW only off restores Inkbunny mature ratings for the signed-in session",
      "Federated and Video scroll-up, and Save search, no longer repeat or skip a page",
      "A page of posts you already have keeps scrolling instead of sticking",
      "Saved-search delete removes the row you clicked after a reorder, and dragging a search keeps its News source",
      "Saving several posts locally no longer overwrites one file with another, and offline-queued saves are not counted as saved",
      "Watching a thread from the u18chan catalog records the current reply count so +N badges can show new replies",
      "FurAffinity login cookies are no longer placed in image addresses",
      "Weasyl API keys are sent as a header, and comment fetches do not follow a redirect off Weasyl",
      "Moving from an older PawDeck address imports favorite tags, watched threads, and saved news, and does not apply that library twice",
    ],
  },
  {
    date: "2026-10-07",
    title: "Desktop sign-in",
    items: [
      "On Linux, local dev and the desktop app can sign in to FurAffinity, SoFurry, Tailspace, Weasyl (comment cookies), and Itaku from a site window instead of pasting cookies or tokens. The public website still uses paste and password fields.",
      "When FurAffinity's Cloudflare browser check blocks posts, the error says to try again later instead of showing a raw HTTP 403",
    ],
  },
  {
    date: "2026-09-26",
    title: "Roomier Posts toolbar",
    items: [
      "Posts toolbar actions default to a ⋮ menu so the Tags field keeps more horizontal space (Post settings → Always collapse toolbar actions to show icons inline instead)",
      "When toolbar actions are expanded on wide screens, they are icon-only with labels on hover",
      "Turning SFW only off removes the injected safe rating tags from the search (e.g. rating:safe)",
      "Landing shows the short commit hash as small uppercase monospace text to the right of the PawDeck title instead of in the top bar",
      "Favorite Analyzer results load again instead of spinning forever on a blank page",
    ],
  },
  {
    date: "2026-09-25",
    title: "More site comments",
    items: [
      "SoFurry artwork posts support view/post comments in the shared comments rail (stories and music stay excluded)",
      "Weasyl comments: read via page scrape; posting needs optional session cookies alongside the API key",
      "FurAffinity journals open the comments rail and can post replies (same proxy path as submissions)",
    ],
  },
  {
    date: "2026-09-25",
    title: "u18chan Watched threads",
    items: [
      "u18chan sidebar gains Watched: local thread watches with +N when replies arrive since last open",
      "Watch / Unwatch from catalog cards and the thread header; opening a watched thread clears its badge",
    ],
  },
  {
    date: "2026-09-25",
    title: "u18chan Indices mode",
    items: [
      "New dedicated-chrome u18chan site mode: sidebar Indices catalogs (Cub omitted), thread reader with native reply/new-thread compose",
      "Thread / Gallery / Scroll on threads: Gallery and Scroll read the leading OP-name image dump (comics boards default to Gallery when the dump has multiple pages)",
      "Settings stores optional guest posting name / deletion password; Include u18chan Gore Index is off by default",
      "Vite and serve.py scrape proxies for catalogs, threads, media, and multipart posts — never fall through to e621 getPosts",
    ],
  },
  {
    date: "2026-09-25",
    title: "Video cards and Overview",
    items: [
      "Video cards show uploader/artist (Murrtube) and category/general tags; Murrtube tags load as detail pages enrich in the background",
      "Compact Video cards put uploader · title on the site chip so artist stays visible without hovering chrome",
      "Overview for Video posts favors title, duration, views/likes, uploader, and format — hides fake MD5/dimensions/size",
    ],
  },
  {
    date: "2026-09-25",
    title: "Video mode hub",
    items: [
      "Post settings renames XTRA to Video mode: one Video site merges Murrtube and Badpups with per-site toggles (sidebar and landing chips)",
      "Legacy Murrtube/Badpups site picks migrate into Video; SFW only or turning Video off still demotes to e621",
      "Video Layout gains its own Autoplay video switch (independent of Media → Autoplay video in feed)",
      "Video cards show the clip title on the site chip after the icon (truncated when long)",
    ],
  },
  {
    date: "2026-09-25",
    title: "XTRA video sites",
    items: [
      "Post settings gains XTRA mode: when enabled (and SFW only is off), Murrtube and Badpups join the site list for browse and HLS/MP4 playback",
      "XTRA sites stay out of Federated; turning on SFW only or turning XTRA off demotes you back to e621",
      "Murrtube browse no longer fails with a proxy 502 after the age gate (session cookies now survive the unlock redirect)",
      "Murrtube and Badpups video cards size to the thumbnail aspect ratio so landscape clips are not padded with large top/bottom bars",
    ],
  },
  {
    date: "2026-09-25",
    title: "SFW exclude-safe fix",
    items: [
      "Typing -rating:safe (exclude safe) no longer turns on SFW only or rewrites the tag to rating:safe",
    ],
  },
  {
    date: "2026-09-25",
    title: "Home overview",
    items: [
      "Sidebar Home opens /home: mode shortcuts, saved-search wake hits, watched pools/comics, Saved/collections, and discovery teasers for the current site profile",
      "Browse posts stays a sidebar link (Posts / Tailspace / News); Artist Dashboard remains under Tools on e621 and e6ai",
    ],
  },
  {
    date: "2026-09-23",
    title: "Feature ideas: badges through host sync",
    items: [
      "Saved searches show a +N badge in the sidebar when there are posts newer than your last open (same Wake-up cursors as Tools → Saved-search Wake-up)",
      "Sidebar quietly refreshes stale wake checks in the background; opening a saved search clears its badge",
      "Blacklist Settings can push the active profile’s lines to every signed-in Federated child, remapping metatags the same way Federated search does",
      "Music-capable modes gain a Queue toolbar action that plays audio hits in fullscreen and skips non-audio until you close it",
      "Saved posts can be grouped into named collections (sidebar on /saved; a post can sit in more than one)",
      "Local mode Fluffle tag writes tags for untagged stills on the current page into .me621-tags.json (e621/e6ai when exact; else artist names)",
      "Federated feed collapses cross-site duplicates by md5 / source URL / size+dims+artist, keeping the highest-score card and showing other origins as chips",
      "Backup and Restore can push/pull a sanitized settings snapshot on the host (serve.py → ~/.config/m-e621/settings_sync.json) for Saved, collections, and tips across browsers",
    ],
  },
  {
    date: "2026-09-22",
    title: "Custom News feeds and landing polish",
    items: [
      "Local mode can add multiple browse folders into one library; use folder:Name to limit the grid, and Open in Local after a save still replaces the list with that save folder",
      "Local posts show a favorite heart again so library favorites feed Post Suggester and Favorite Analyzer",
      "News can add up to eight custom https RSS/Atom feeds (browser-local chips; server fetches public URLs and article pages for the in-app reader)",
      "Federated search page jumps and reloads keep the correct merge; a temporary child failure no longer drops that site for the rest of the scroll",
      "Pool / Series Suggester searches each origin with that site’s URL and account; custom News article links stay in News mode",
      "Proxy hardening: custom News blocks shared/CGNAT addresses and pins DNS to the checked IP on connect, SoFurry follows redirects with per-hop host checks, and Scent Marks rate limits use the TCP peer",
      "Federated discovery samples and Local Tauri writes refuse wrong-origin URLs and symlink escapes; News HTML strips javascript: / style / unknown attributes",
      "FurAffinity scrape posts stay on furaffinity.net hosts; getPool no longer falls through to e621 under Local or Federated",
      "Production worker debug no longer dumps API keys; domain migration stops logging full settings to the console",
      "Landing hero again shows the static “Browse nine imageboards…” line under PawDeck; random splash text and the duplicate tagline panel below the hero are removed",
      "Landing Tag Wiki snippets skip artist-tag wiki pages so definitions stay about tags, not creators",
      "Sidebar Site block includes the SFW only switch; light dividers separate saved searches, nav links, and on-page tags",
    ],
  },
  {
    date: "2026-09-21",
    title: "Docs cleanup, discovery tools, and News polish",
    items: [
      "Public product name is PawDeck (intended Live: pawdeck.tonypup.box.ca); host paths and GitHub stay m-e621 — until the Expedition cutover, the running instance may still be at pawfeed.tonypup.box.ca",
      "In-app changelog abridged into fewer plain-language bullets; outdated planning Markdowns removed from the docs folder; TOS summaries refreshed against current official pages",
      "Sidebar Tools group: Post Suggester, Favorite Analyzer, discovery tools, and (on e621/e6ai) Artist Dashboard — nav stays uncrowded",
      "Discovery tools: Artist Radar, Taste Diff, History Insights, Blacklist Coach, Saved-search Wake-up, Cross-post Finder, Similar Artists, Pool/Series Suggester, Taste Pack, and Activity heatmap",
      "Posts search shows a floating Go to top after you scroll (bottom-right, clear of the sidebar and mobile safe areas)",
      "News prefers full article bodies over short RSS excerpts; saved filters remember source/section/view; Flayrah section chips only when filtering to Flayrah; SFW only stays hidden in News",
      "News reader polish: day-grouped feed, j/k focus, text size and column width, click-to-enlarge images, author/tag/source filters, more outlets (InFurNation, Furry Writers’ Guild), same-story “also on…”, watched authors, and optional new-since-last-visit highlight",
      "News All-sources merge uses a short per-outlet RSS timeout so a dead source (for example InFurNation) fails within about five seconds instead of holding the whole feed",
      "Landing splash pool includes gags clarifying this is not pawdeck.store or youtube.com/@paw_deck",
    ],
  },
  {
    date: "2026-09-20",
    title: "News mode and clearer tips",
    items: [
      "Flayrah site mode became News: one merged feed from Flayrah, Dogpatch Press, and later outlets, with source chips and routes under /news (old /flayrah links still redirect)",
      "One-time tips are bottom-right toasts (Don’t show again + OK), including clearer first-visit help for Post Suggester and Favorite Analyzer",
      "SFW only turns on when you type rating:safe / rating:s on supported sites; Federated Suggester/Analyzer sample every enabled child and warn if some sites fail",
      "Phone tip toasts use a full-width bottom bar with safe-area padding",
    ],
  },
  {
    date: "2026-09-18",
    title: "Mobile, Federated Pools, and landing",
    items: [
      "Mobile drawer closes after navigation, matches the phone breakpoint, and is narrower with a close button; fullscreen uses safe-area padding",
      "Compact cards on touch: first tap expands controls, second opens the post; Settings is full-page on phone and an overlay on desktop",
      "Federated Pools sidebar Sites in Pools toggles which children (and Tailspace comics) appear; pool cover thumbnails load more reliably",
      "Global SFW only (toolbar / sidebar / Post settings) forces safe rating and hides non-safe posts in list feeds",
      "Baxter logo refresh (longer ears, clearer tail, PawFeed wordmark); landing Info dialog (About / Changelog / TOS) plus Settings gear on the hero",
      "Landing no longer reopens on Federated after a prior Federated session; hero splash under PawFeed types once and stays until you ask for another",
    ],
  },
  {
    date: "2026-09-17",
    title: "PawFeed brand, Federated Pools, and hardening",
    items: [
      "Public product name is PawFeed (Live: pawfeed.tonypup.box.ca); host paths and GitHub stay m-e621",
      "Site mode Unified renamed to Federated in the UI; Landing chips multi-select which children join Search",
      "Federated Pools merges e621/e6ai (plus Furbooru / Inkbunny / optional Tailspace comics) with origin badges and watched +N badges",
      "Many one-time tips (Appearance → Reset tooltips): Federated, Local, Layout, pools, fullscreen, Saved posts, blacklist, Fluffle, remux, Suggester, Analyzer, and more",
      "Safer Settings backup/restore, searchable settings hub, media-download and Fluffle redirect hardening",
    ],
  },
  {
    date: "2026-09-13",
    title: "Earlier September: sites, Local, and federation",
    items: [
      "Added or expanded site modes for SoFurry, Itaku, Weasyl, FurAffinity, Furbooru, Inkbunny, and Tailspace (posts + comics)",
      "Local library: browse a folder, fuzzy tags, favorites, remux, and portable sidecars (browser or Tauri)",
      "Federated (then called Unified) date-merge feed with child-site toggles, shared Score / Favs / Random, and landing mode chips",
      "Fluffle reverse-image search; story / PDF / RTF / DOCX fullscreen; music on remote modes; pools readers with watch",
      "Mode-independent Saved posts; fullscreen comments rail; offline keeps Local available",
      "Scent Marks guestbook on the landing page; public rebrand and self-host sync lock for overlapping deploys",
    ],
  },
];

export const changelogIntro =
  "PawDeck is a personal multi-site fork of Material e621. Highlights below cover the fork’s shipped work; older upstream commits are on GitHub.";
