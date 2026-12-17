# Remaining tasks

Everything still to build, in the order of [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) §7.
The plan has the design details. Tick items here and in the plan as they land.

Done so far: Phase 0, Phase 1, and in Phase 2 the rich-text editor, cloze notes, KaTeX maths and
images, and the phone and tablet layout. Last updated 2026-12-16.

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

- [ ] **Restore from backup**: read a backup file (versions 1–3, including images), validate it,
      confirm before replacing or merging data
- [ ] **CSV import** with a column-mapping screen (front/back/tags, deck, note type)
- [ ] **`.apkg` import** in a Web Worker
  - [ ] Unzip (JSZip), find `collection.anki21` / `collection.anki2`; handle zstd `collection.anki21b`
        or reject it with a clear message
  - [ ] Read `notes`, `cards`, `revlog`, `col` with sql.js
  - [ ] Map Basic and Cloze models; other models → first field front, rest back
  - [ ] Import images through the `media` mapping
  - [ ] Import review history (`revlog`) for the optimiser
- [ ] **Offline app**: service worker, offline fallback page, install prompt
      (manifest and icons already exist)
- [ ] Exit check: a public shared deck imports; the app works with the network off;
      Lighthouse PWA checks pass

## Phase 4: Statistics and optimiser

- [ ] **Stats dashboard** (Recharts)
  - [ ] Reviews per day, stacked by state, plus a calendar heatmap
  - [ ] Forecast of due cards for the next 30 days
  - [ ] True retention (passed reviews of mature cards, interval ≥ 21 days)
  - [ ] Stability, difficulty and retrievability distributions
  - [ ] Answer-button breakdown and average answer time
- [ ] **Card info panel**: review history, current R, S and D
- [ ] **FSRS optimiser**: WASM in a worker, needs about 1,000 reviews, shows old vs new log-loss
- [ ] **"Reschedule all cards"** with the new parameters
- [ ] Exit check: stats match hand-computed values on a fixture; optimised weights beat the defaults

## Phase 5: Accounts and sync (stretch)

- [ ] Supabase Auth (email magic link and OAuth)
- [ ] Postgres tables mirroring the Dexie tables, with row-level security
- [ ] Sync engine: push/pull by `updatedAt`, last-write-wins per record, append-only review logs;
      sync on start, on reconnect, after a session and on demand
- [ ] Sync status indicator and error handling
- [ ] Exit check: offline reviews on device A show up on device B, with no lost or duplicate logs

## Phase 6: Polish

- [ ] Performance tests with a 10k-card deck: queue build < 100 ms, review action < 50 ms
- [ ] Empty states across the app
- [ ] Onboarding tutorial deck
- [ ] Bug fixing round

## Testing gaps (plan §8)

- [ ] Property tests (fast-check) for scheduler invariants: due in the future, stability > 0,
      difficulty within [1, 10]
- [ ] Benchmarks for queue build and stats at 10k and 50k cards
- [ ] Component tests for the deck options form (once it exists)

## Non-functional requirements (plan §9)

- [ ] Content-Security-Policy header in `vercel.json` (allow the inline theme script in `src/lib/theme.ts` by its hash)
- [ ] WCAG 2.1 AA audit: automated checks and a keyboard walk are done (see the accessibility
      pass above); still needs a hands-on pass with a screen reader (VoiceOver, TalkBack)
- [ ] Check on latest Chrome, Edge, Firefox and Safari, including iOS Safari as an installed app
- [ ] First load under 2 s on 4G (measure, then trim the bundle)
- [ ] Lighthouse SEO 100 on every public page (re-check after each marketing change)

## Follow-ups from recent work

- [ ] Clean up stored images that no note uses any more (they stay in the database today)
- [ ] Cloze toolbar button wraps to a second row in half-width fields (cosmetic)
- [ ] Remove or merge `docs/TO-DO.md`: all five of its items are done
- [ ] Deck options: a switch for letting FSRS skip the learning steps (`allowModelOverride`,
      default on). Today Good on a new card can jump straight to ~5 days, but the options page
      shows learning steps without saying they may be skipped. The plan says this is exposed;
      it is not yet.
- [ ] Reference test for the scheduler: an FSRS-7 written from fsrs-rs (`model_v7.rs`), compared
      with the app's scheduler over random review histories, so a ts-fsrs upgrade that changes
      results is caught. The 2026-12-16 audit did this by hand (6,000 reviews matched).
