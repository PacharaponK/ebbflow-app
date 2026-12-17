# Remaining tasks

Everything still to build, in the order of [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) §7.
The plan has the design details. Tick items here and in the plan as they land.

Done so far: Phases 0–4. Phase 5 (sync) is a stretch goal; Phase 6 and the gaps below remain.
Last updated 2026-12-17.

## Phase 2: Content and usability

- [x] **Card browser** (`/app/browse`, `src/features/browse/`)
  - [x] Search by text, tag, deck and state, plus `is:due`
  - [x] Sort by created, due, interval, difficulty, lapses, reviews
  - [x] Select many cards; bulk suspend/unsuspend, move to deck, delete (with undo), add/remove tag
  - [x] Open a card's note in the editor from the list (`/app/decks/:id?edit=<noteId>`)
- [x] **Deck hierarchy**: `Parent::Child` names (`src/lib/deck-tree.ts`), a foldable nested deck
      list, parent counts that include children, reviewing a parent includes its children (each
      card scheduled with its own deck's settings; the parent's daily limits apply), parent picker
      on the create page, renaming/deleting a parent carries its children
- [x] **Deck options page** (`/app/decks/:id/options`): new cards per day, max reviews per day,
      desired retention, maximum interval, learning and relearning steps; a deck gets its own copy
      of the settings on first save
- [x] **Dark mode**: dark theme tokens, a toggle, follow the system setting by default
- [x] **Responsive / mobile layout**: sidebar, deck page, editor and review screen at phone width;
      rating buttons easy to tap
- [x] **Accessibility pass**: focus order, visible focus, ARIA labels on icon buttons,
      colour contrast (WCAG 2.1 AA), full keyboard use — `tests/e2e/a11y.spec.ts` runs axe on
      every page (computer and phone, light and dark) and fails on any finding or sideways scroll
- [x] Exit check: comfortable on a phone; cloze cards and maths render correctly

## Phase 3: Import/export and offline

- [x] **Restore from backup**: read a backup file (versions 1–3, including images), validate it,
      confirm before replacing or merging data — import page, merge or replace with undo
- [x] **CSV import** with a column-mapping screen (front/back/tags, deck, note type)
- [x] **`.apkg` import** in a Web Worker
  - [x] Unzip (fflate), find `collection.anki21` / `collection.anki2`; read zstd `collection.anki21b`
  - [x] Read `notes`, `cards`, `revlog`, `col` (or the newer note type tables) with sql.js
  - [x] Map Basic, reversed and Cloze models; other models follow their first card template
        (fields on its front → front, fields its answer adds → back)
  - [x] Import images through the `media` mapping (only images notes show)
  - [x] Import review history (`revlog`) for the optimiser
- [x] **Offline app**: service worker, offline fallback page, install prompt
- [x] Exit check: public shared decks from GitHub import (B1 Goethe 2,871 notes, TOPIK I with
      411 images, Dota 2 with nested decks); the app works with the network off
      (`tests/e2e/offline.spec.ts`); Chrome reports the app installable. Lighthouse dropped its
      PWA category in v12, so Chrome's installability check stands in for it

## Phase 4: Statistics and optimiser

- [x] **Stats dashboard** (Recharts), `/app/stats`
  - [x] Reviews per day, stacked by state, plus a calendar heatmap
  - [x] Forecast of due cards for the next 30 days
  - [x] True retention (passed reviews of mature cards, interval ≥ 21 days)
  - [x] Stability, difficulty and retrievability distributions
  - [x] Answer-button breakdown and average answer time
- [x] **Card info panel**: review history, current R, S and D (card browser, and I in review)
- [x] **FSRS optimiser**: fsrs-browser (WebAssembly on several threads) in a worker, needs
      1,000 reviews, shows the current and new prediction score before applying
- [x] **"Reschedule all cards"** with the new parameters, with a preview and undo
- [x] Exit check: stats match hand-computed values (`tests/unit/stats.test.ts`); trained weights
      beat the defaults on a simulated learner (`tests/e2e/optimizer.spec.ts`)

## Phase 5: Accounts and sync (stretch)

- [ ] Supabase Auth (email magic link and OAuth)
- [ ] Postgres tables mirroring the Dexie tables, with row-level security
- [ ] Sync engine: push/pull by `updatedAt`, last-write-wins per record, append-only review logs;
      sync on start, on reconnect, after a session and on demand
- [ ] Sync status indicator and error handling
- [ ] Exit check: offline reviews on device A show up on device B, with no lost or duplicate logs

## Phase 6: Polish

- [x] Performance tests with a 10k-card deck: queue build < 100 ms, review action < 50 ms
      (`tests/e2e/performance.spec.ts`, 10,000 cards with a year of answers, in a real browser
      profile). Measured 2026-12-17: queue 0.8 ms, answer 14 ms (slowest 23 ms); opening the
      deck list 0.25 s, the card browser 0.23 s, a review 0.27 s, statistics 1.5 s. Speed-ups
      found on the way: card browser search text 2.1 s → 0.2 s, deck list reads per deck, stats
      day offsets cached and only the last year of answers kept
- [ ] Empty states across the app
- [ ] Onboarding tutorial deck
- [ ] Bug fixing round

## Testing gaps (plan §8)

- [ ] Property tests (fast-check) for scheduler invariants: due in the future, stability > 0,
      difficulty within [1, 10]
- [x] Benchmarks for queue build and stats at 10k and 50k cards (`npm run bench`,
      `tests/bench/large-collection.bench.ts`)
- [x] Component tests for the deck options form (`tests/unit/deck-options.test.tsx`)

## Non-functional requirements (plan §9)

- [x] Content security policy: a `<meta>` policy on every page with its inline scripts' hashes,
      added at build (`csp.config.ts`); `frame-ancestors` as a header. Every e2e test fails on a
      violation (`tests/e2e/fixtures.ts`)
- [ ] WCAG 2.1 AA audit: automated checks and a keyboard walk are done (see the accessibility
      pass above); still needs a hands-on pass with a screen reader (VoiceOver, TalkBack)
- [ ] Check on latest Chrome, Edge, Firefox and Safari, including iOS Safari as an installed app
- [x] First load under 2 s on 4G. Measured 2026-12-17 on the live site, empty cache, phone
      screen, time to the largest paint. Chrome's Fast 4G (9 Mb/s, 165 ms): home 0.9 s, /app
      0.8 s (1.1 s and 1.2 s with the CPU slowed 4×). Fixes: no Newsreader font preloads (273 KB
      that nothing above the fold uses) and the app's own scripts preloaded in the /app fallback
      (`app-shell.config.ts`); /app was 1.3 s / 1.8 s before
- [ ] First load under 2 s on Lighthouse's slower mobile network too (1.6 Mb/s, 150 ms): home
      2.0 s, /app 2.1 s (2.4 s with the CPU slowed 4×; it was 2.8 s / 3.1 s). What is left is
      download size (284 KB for /app: React, the router, Dexie, two fonts)
- [ ] Lighthouse SEO 100 on every public page (re-check after each marketing change)

## Follow-ups from recent work

- [x] Play sounds in cards: `[sound:…]` plays (buttons, autoplay in review, R to replay), and
      Anki imports bring the sound files along
- [ ] Anki note types with their own reverse template import only the first card of each note
- [x] Export cards as CSV, on the import page (plain text, or with formatting for Anki)
- [ ] Clean up stored images and sounds that no note uses any more (they stay in the database today)
- [ ] Cloze toolbar button wraps to a second row in half-width fields (cosmetic)
- [ ] Remove or merge `docs/TO-DO.md`: all five of its items are done
- [x] Deck options: a switch for letting FSRS skip the learning steps (`allowModelOverride`,
      default on), with a note that Good on a new card may skip them
- [ ] Reference test for the scheduler: an FSRS-7 written from fsrs-rs (`model_v7.rs`), compared
      with the app's scheduler over random review histories, so a ts-fsrs upgrade that changes
      results is caught. The 2026-12-16 audit did this by hand (6,000 reviews matched).
- [ ] Sounds: a deck option to stop them playing by themselves (Anki has one); the editor shows
      `[sound:…]` as text and cannot add a sound yet
- [ ] The optimiser trains FSRS-6 weights (fsrs-browser 6.6.0); decks on FSRS-7 switch to FSRS-6
      when trained weights are applied. Revisit when an FSRS-7 trainer is available
