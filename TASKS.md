# Remaining tasks

The original phases 0–6, UX/UI review (UX-01–UX-09) and frontend tasks (FE-01–FE-12) are
complete. Sync is optional and [self-hosted](server/README.md). The original phase checklist follows
[`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) §7. Physical device checks and the
FSRS-7 trainer remain open.
Last updated 2026-12-19.

## Frontend and design improvements

Checked the production build in Chromium at 320, 390, 768, 1024 and 1440 px in light and
dark mode. Tested the layout at 720 × 450 with a 2× device scale to simulate 200% desktop
zoom. Used a shortened viewport for the phone keyboard. Physical iOS and screen reader
checks are tracked under [Non-functional requirements](#non-functional-requirements-plan-9).
The production build, 319 unit tests and 54 browser tests passed on 2026-12-19.

### 1. Shared styles

- [x] **FE-01 · Improve Thai and mixed-language typography.** Check headings, deck names,
      labels and intervals at 320 px and 200% zoom. Keep Thai marks visible and avoid
      splitting numbers from units.
- [x] **FE-02 · Clarify action hierarchy.** Reuse the tokens in `src/index.css` and shared
      styles in `src/features/app-shell/styles.ts`. Make primary, secondary and destructive
      actions distinct, with visible keyboard focus and readable disabled states in both themes.

### 2. Decks and navigation

- [x] **FE-03 · Put study actions first** (`/app`). At 320 × 568 the tutorial deck’s
      “เริ่มทบทวน” moved from 583 px to 347 px below the top. Both the tutorial start button
      and the installed deck’s review button fit on the first screen.
      Keep create, import and starter decks easy to reach on mobile. Reduce duplicate
      desktop navigation and keep nested deck counts and expand controls visible.

### 3. Review

- [x] **FE-04 · Keep revealed answers clear of the rating bar** (`/app/decks/:id/review`).
      At 320 × 568 the first tutorial answer previously extended 27 px behind the sticky
      controls. Fit the full answer above all four ratings and their intervals. For longer
      cards, let learners scroll the last line clear of the bar.
  - Extended `tests/e2e/ux-review.spec.ts` at 320 × 568 and 390 × 844. Check the answer’s
    bottom edge against the bar’s top edge after reveal, then rate on the first tap.
  - Keep reveal and rating immediate. Verify Space, 1–4, undo, audio replay and focus
    after advancing to the next card.

### 4. Editor, browser and import

- [x] **FE-05 · Bring the first editable field into view** (`/app/decks/:id`). At 390 × 844,
      show the front field and its first line without scrolling. Keep note search, media,
      equations and cloze accessible. Check draft protection and focus with the keyboard open.
- [x] **FE-06 · Keep card selection clear** (`/app/browse`). Show active filters and the
      selected count alongside bulk actions. Keep two full tutorial results visible at
      390 × 844 and verify the selection after filtering or clearing a search.
- [x] **FE-07 · Distinguish import, export and restore** (`/app/import`). Explain what each
      format preserves beside its action. Keep the backup shortcut and verify that cancelling
      a restore leaves the library intact.

### 5. Public pages and statistics

- [x] **FE-08 · Lead with the flashcard example** (`/`). Give the Thai headline, app link
      and interactive demo priority over the ribbon and audience selector. Keep the sample
      clearly labelled, the preview pausable and the FSRS guide reachable on phones.
- [x] **FE-09 · Make study trends easier to read** (`/app/stats`). Compact the filters
      and overview so the daily chart begins within the first 390 × 844 screen. Retain
      exact values in accessible tables and distinguish zero activity from unavailable data.

### 6. Motion and verification

- [x] **FE-10 · Respect reduced motion.** Keep keyboard actions immediate. Check that
      learners can operate the public demo and see every result with reduced motion enabled.
- [x] **FE-11 · Verify the study flow.** Check first visit, returning learner, long cards
      and nested decks at 320, 390, 768, 1024 and 1440 px. Check both app themes, keyboard
      navigation, touch targets, contrast and horizontal overflow. Record device checks below.
- [x] **FE-12 · Run regression checks.** Run `npm run check`, `npm run build` and
      `npm run test:e2e`, including the accessibility and UX suites. Recheck SEO on both
      public routes after marketing changes.

## UX/UI review

Reviewed the local production build in Chromium at 1440 × 900 and with touch emulation
at 390 × 844. Also checked the landing page and empty deck list at 320 × 568.
Keep the Thai labels and the four review buttons with their next intervals visible together.

### P1 — Prevent lost work and blocked actions

- [x] **UX-01 · Protect unsaved cards** (`/app/decks/:id`). Type in the front field, follow
      “สำรับการ์ด” and go back. The draft disappears without warning. Switching notes already
      has a confirmation, but leaving the page bypasses it.
  - Preserve the draft or let the user stay or discard it before leaving. Cover new cards,
    existing notes, in-app links and browser Back. Staying keeps all entered content.
  - Add browser tests for leaving with edits and after saving. A clean editor should never prompt.
- [x] **UX-02 · Make the first answer immediately tappable** (`/app/starter-decks` → review).
      Add “รู้จัก Ebbflow ใน 5 ใบ” on a phone. The success message covers “แสดงคำตอบ”
      and receives the tap at the centre of the button until it disappears.
  - Omit the redundant “เปิดสำรับ” action when review starts automatically or move the message
    clear of the controls. Keep accessible feedback and the shortcut for ordinary starter decks.
  - At 320 and 390 px, test a tap as soon as the first card appears, without dismissing the
    message or waiting for it to expire. Reveal the answer and rate it on the first attempt.

### P2 — Make first steps and frequent actions easier to find

- [x] **UX-03 · Align the demo, feature list, pricing and FAQ** (`/`). The demo calls CSV and
      Anki imports unavailable. Pricing lists them as available, labels sync as planned and
      lists the optimiser and forecast that the feature panel calls “เร็ว ๆ นี้”.
  - Link both import examples to `/app/import`. Distinguish any demo limitations from app
    capabilities and describe the current optimiser and 30-day forecast consistently.
  - Check both local-only and sync-enabled builds. Explain that sync is optional and depends
    on the host. Only offer sign-in methods such as Google when configured.
- [x] **UX-04 · Fit the public navigation on small phones** (`/`, `/how-fsrs-works`).
      “การทำงานของ FSRS” wraps to four lines at 320 px. The header also hides the how-to,
      pricing and FAQ links at phone widths.
  - Keep the logo and “เปิดแอป” on one row. Provide a compact way to reach the guide and
    all three sections from either page. Check touch and keyboard navigation at 320 and
    390 px, including visible focus, accurate anchor positions and no clipping.
- [x] **UX-05 · Give new users a direct tutorial start** (`/app`, `/app/starter-decks`).
      The empty state repeats the header's create and starter actions. It names a tutorial
      users must then find in a grid. “เพิ่มสำรับนี้” starts review only for that deck.
  - Offer one clearly labelled action to add the five tutorial cards and start review from
    the empty state. Explain the same outcome in the grid. A double tap adds only one deck.
  - Keep manual creation, import and the full catalogue easy to find on desktop and mobile.
    Verify the normal deck list returns after the first deck is added.
- [x] **UX-06 · Expose hidden editor tools** (`/app/decks/:id`). At 390 px the toolbar has
      488 px of controls in 290 px of space. Equations, audio and images sit offscreen
      without a visible cue.
  - Make additional tools discoverable with a labelled overflow control or a visible scroll
    cue. Test inserting all three types in both fields by touch and keyboard. Keep focus
    visible, preserve the insertion point and keep the cloze control accessible.
- [x] **UX-07 · Shorten the path to existing notes** (`/app/decks/:id`). On the tutorial
      deck at 390 × 844 the first input starts near the bottom of the screen. Finding a
      saved note requires scrolling past the entire new-card form.
  - Provide direct access to adding a card and finding existing notes from the deck heading.
    Verify each action moves focus to its target, preserves drafts and still supports direct
    edit links from `/app/browse`. Check a populated deck and an empty one.

### P3 — Reduce scrolling on mobile

- [x] **UX-08 · Keep more results visible when selecting cards** (`/app/browse`). At
      390 × 844, filters and bulk actions leave room for just one full tutorial card
      after selecting the first result.
  - Keep search, active filters and the selection count visible. Condense less-used controls
    so at least two full tutorial rows fit after selection at that size. Verify filter changes,
    clearing filters and selecting multiple cards still show the correct action scope.
- [x] **UX-09 · Make backup and restore easy to locate** (`/app/import`). The full backup
      controls follow two import panels and CSV export, below the first phone screen.
  - Add a visible route to “สำรองและกู้คืนข้อมูล” near the top. Explain what a full backup
    preserves compared with CSV. Test a keyboard and touch jump to the section, restoring
    into an empty library and cancelling replacement of an existing library.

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

## Phase 5: Self-hosted accounts and sync

- [x] Docker Compose with a small Node.js API, private PostgreSQL service and persistent storage
- [x] Email magic links, Google OAuth and GitHub OAuth through the API. Local Mailpit login and both provider redirects tested. Live provider sign-in requires deployed credentials.
- [x] Postgres tables mirroring the Dexie tables, with row-level security
- [x] Sync engine with `updatedAt` for conflicts, per-record push stamps, server revisions for paged pulls, and append-only review logs with separate undo markers.
      Sync on start, reconnect, session end and demand.
- [x] Sync status indicator and error handling
- [x] Offline reviews reach a second browser without duplicate logs. Verified with `tests/sync.mjs` and the Compose stack. `tests/unit/sync.test.ts` covers retry, conflicting reviews, undo and deletion.

## Phase 6: Polish

- [x] Performance tests with a 10k-card deck: queue build < 100 ms, review action < 50 ms
      (`tests/e2e/performance.spec.ts`, 10,000 cards with a year of answers, in a real browser
      profile). Measured 2026-12-17: queue 0.8 ms, answer 14 ms (slowest 23 ms); opening the
      deck list 0.25 s, the card browser 0.23 s, a review 0.27 s, statistics 1.5 s. Speed-ups
      found on the way: card browser search text 2.1 s → 0.2 s, deck list reads per deck, stats
      day offsets cached and only the last year of answers kept
- [x] Empty states across the app, including next steps on statistics and CSV export
- [x] Five-card Thai tutorial that opens directly in review from starter decks
- [x] Fixes for stale reviews, FSRS-6 to FSRS-7 transitions and time zone test isolation

## Testing gaps (plan §8)

- [x] Property tests (fast-check) for scheduler invariants: due in the future, stability > 0,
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
- [x] Tutorial and review persistence smoke checks on Chrome 159, Edge 159, Firefox 162 and Playwright WebKit 27.2 on Windows
- [ ] Verify Safari on macOS and iOS, including the installed iOS app
- [x] First load under 2 s on 4G. Measured 2026-12-17 on the live site, empty cache, phone
      screen, time to the largest paint. Chrome's Fast 4G (9 Mb/s, 165 ms): home 0.9 s, /app
      0.8 s (1.1 s and 1.2 s with the CPU slowed 4×). Fixes: no Newsreader font preloads (273 KB
      that nothing above the fold uses) and the app's own scripts preloaded in the /app fallback
      (`app-shell.config.ts`); /app was 1.3 s / 1.8 s before
- [x] First load under 2 s at 1.6 Mb/s and 150 ms. Local production build, Chrome with a cold cache, 390 × 844 viewport, 4× CPU slowdown, three runs on 2026-12-17. Largest contentful paint was 1.38–1.59 s on home and 1.11–1.12 s on /app. The deck list shell and onboarding links render before IndexedDB opens.
- [x] Lighthouse SEO 100 on both public routes, `/` and `/how-fsrs-works` (local build, 2026-12-17). Re-check after marketing changes.

## Follow-ups from recent work

- [x] Play sounds in cards: `[sound:…]` plays (buttons, autoplay in review, R to replay), and
      Anki imports bring the sound files along
- [x] Import both directions of custom two-template Anki notes, including filtered and reordered fields
- [x] Export cards as CSV, on the import page (plain text, or with formatting for Anki)
- [x] Confirmed local cleanup of unused images and sounds on the import page, with an undo grace period
- [x] Keep the cloze control visible in a single-row toolbar at half width
- [x] Remove or merge `docs/TO-DO.md`: all five of its items are done
- [x] Deck options: a switch for letting FSRS skip the learning steps (`allowModelOverride`,
      default on), with a note that Good on a new card may skip them
- [x] Reference test for the scheduler: an FSRS-7 written from fsrs-rs (`model_v7.rs`), compared
      with the app's scheduler over random review histories, so a ts-fsrs upgrade that changes
      results is caught. `tests/unit/scheduler-properties.test.ts` compares memory states over 6,000 seeded FSRS-7 reviews.
- [x] Per-deck autoplay control, audio file insertion and play buttons in the editor
- [ ] The optimiser trains FSRS-6 weights (fsrs-browser 6.6.0); decks on FSRS-7 switch to FSRS-6
      when trained weights are applied. The UI explains this before training. Rechecked npm on 2026-12-17. Revisit when an FSRS-7 browser trainer is available.
