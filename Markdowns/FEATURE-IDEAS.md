# Feature ideas — PawDeck

Suggestions from 2026-10-21. Checkboxes track whether each idea has been built.

**Status:** `[ ]` open · `[~]` deferred · `[x]` done

These sit on pieces that already exist: Federated merge, Local sidecars, Saved / collections, Home +N, discovery tools, Video hub, host settings sync, and the Tauri desktop build. Another site adapter is a lower priority than these.

**Prioritized implementation guide:** [NEXT-SLATE.md](./NEXT-SLATE.md) (five “felt improvement per diff” items with code anchors and acceptance checks).

**Expanded tiered checklist (2026-12-16 review):** [FEATURE-RECOMMENDATIONS.md](./FEATURE-RECOMMENDATIONS.md).

---

## Daily use

- [~] **Collection playlists / Continue reading.** Collections already group Saved. Remember last-opened position per collection (and per pool/comic), and show a Home row for pick-up-where-you-left-off. *(v1 shipped 2026-11-30: collection last post + Home row; pool/comic resume on Home still open.)*
- [ ] **Federated Following on Home.** Surface a merged “who posted since last visit” strip with origin chips so Home is the morning check instead of opening each site.
- [ ] **Smart Saved search groups.** Named groups exist; add rules such as wake only if score ≥ N / rating matches, or auto-star tags from a Taste Pack, to cut noise on big +N badges.
- [x] **Offline Saved cache.** IDB LRU cache of saved post snapshots + thumbs; Saved reload uses cache when offline (2026-12-16).
- [~] **Unified download manager.** One panel for Save Locally queue, remux jobs, u18chan dump downloads, and failed retries — with pause/cancel and destination folder. *(v1 2026-11-30: app-bar Downloads menu for offline queue + bulk remux cancel; CBZ dumps still separate.)*

## Discovery / taste

- [ ] **“Why this post?” chips.** On Suggester / Federated cards, show a tiny reason: matched artist, tag co-occurrence, or Cross-post sibling.
- [~] **Cross-site artist watchlist.** Persist artists across origins (e621 ↔ FA ↔ IB ↔ Itaku via Cross-post / Fluffle hints) with +N on Home — beyond Artist Radar’s one-shot sample. *(v1 2026-11-30: e621 artist watch on Home with Check / +N.)*
- [ ] **Blacklist Coach → Federated push preview.** Coach suggests lines; blacklist push remaps into children. Combine: show collateral per child mode before applying.
- [ ] **Taste Diff vs collections.** Diff “refs” vs “read later” (or Local favs vs e621 favs) so collections become taste axes, not only folders.
- [ ] **Pool Series Suggester → Federated.** Extend ranking to include Tailspace comics / Inkbunny watches already tracked, not only e621-family / Furbooru seeds.

## Site parity

- [~] **Video Saved + collections.** Video mode skips Saved/favs today. Bookmark clips into the same Saved tree. *(v1 2026-11-30: bookmark murrtube/badpups, Saved in Video mode, snapshot + enrich on reload.)*
- [~] **Inkbunny favorite toggle.** No public add-favorite API; heart stays hidden (read `favorite` on load only).
- [x] **Weasyl Following.** `following:me` inbox API + Federated Following merge (2026-12-16).
- [x] **FA journals lane.** `following:journals` journal watchstream + Home shortcut on FurAffinity (2026-12-16).
- [ ] **Multi-file submissions as mini-pools.** Optional “Open as reader” for Inkbunny multi-file dumps using shared pool/comic chrome (same pattern as u18chan Gallery).

## Local library

- [ ] **Local collections / smart folders.** Mirror Saved collections with tag/path rules (`folder:`, rating, duration, `type:audio`).
- [ ] **Duplicate / similar stills in Local.** Perceptual-hash or Fluffle-assisted “same file twice” cleanup before remux.
- [x] **Sidecar sync health.** `/tools/local-health` per-folder audit + remux filter link (2026-12-16).

## Desktop / host

- [ ] **Tauri tray + wake digest.** Periodic saved-search / watched-pool / artist-watch check with a quiet notification.
- [ ] **Linux sign-in for more sites.** Extend the existing site-window flow where paste-cookies still hurts (public web stays on paste).
- [ ] **Encrypted host snapshot passphrase.** Optional local passphrase before writing the personal snapshot under `~/.config/m-e621/`.

## UX glue

- [ ] **Keyboard command palette.** Jump to mode, saved search, collection, tool, or settings key.
- [ ] **Shareable Federated deep links.** Encode child set + tags + layout in the hash (auth stays local).
- [ ] **Shared reading themes.** Font / width / sepia / OLED presets shared across SoFurry stories, News, Tailspace, and u18chan scroll readers.
