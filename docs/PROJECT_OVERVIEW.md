# Ebbflow: project overview

A guide to the project as it stands, written from the code (not only from `IMPLEMENTATION_PLAN.md`).
Checked against `main` on 2026-12-15 (first written at `4c4df07`, updated with the fixes in §7). Anything not checked is marked
**(unverified)**.

## 1. What Ebbflow is

- **Purpose:** a spaced-repetition flashcard web app. You make decks of cards, and the app
  decides when to show each card again so you review it just before you'd forget it.
- **Data stays in the browser (local-first).** There is no server and no account. Everything
  is stored in the browser's IndexedDB through **Dexie** (`src/db/db.ts`). A backup can be
  downloaded as a file from the deck list. Clearing site data deletes the cards. The app asks
  the browser for persistent storage when you create or install a deck
  (`requestPersistentStorage` in `src/lib/backup.ts`).
- **FSRS scheduling.** Card intervals come from **ts-fsrs** (`src/scheduler/fsrs.ts`). New
  decks use the default options in `src/scheduler/defaults.ts`: **FSRS-7**, 90% target
  retention, 20 new and 200 review cards a day, learning steps `1m 10m`, relearning step `10m`,
  and a new learning day at 04:00.
- **Thai UI.** Every page is in Thai (`<html lang="th">`), with the Anuphan font for Thai text.

## 2. Tech stack

| Area              | Library (installed version)                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Language          | TypeScript 7.0                                                                                                                   |
| UI                | React 19.3                                                                                                                       |
| Routing and build | React Router 8.5 (framework mode, `ssr: false`) on Vite 8.4                                                                      |
| Styling           | Tailwind CSS 4.3, shadcn/ui (only `button.tsx` so far), radix-ui, lucide-react icons                                             |
| Fonts             | Fontsource: Anuphan (Thai), Bricolage Grotesque, Inter, Newsreader, JetBrains Mono                                               |
| Local database    | Dexie 4.4 + dexie-react-hooks (`useLiveQuery`)                                                                                   |
| Scheduling        | ts-fsrs 6.0                                                                                                                      |
| Rich text         | TipTap 3.35 (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extensions`)                                                       |
| HTML sanitising   | DOMPurify 3.5                                                                                                                    |
| App state         | Zustand 5.1 (used only for the toast store, `src/lib/toast.ts`)                                                                  |
| Tests             | Vitest 5.1, Testing Library, jsdom, fake-indexeddb; Playwright 1.66 (Chromium) for e2e                                           |
| Lint and format   | oxlint (warnings fail), Prettier with the Tailwind plugin                                                                        |
| CI                | GitHub Actions, `.github/workflows/ci.yml`: check job (format, lint, typecheck, unit tests, build), then an e2e job (Playwright) |
| Hosting           | Vercel, static files from `build/client` (`vercel.json`)                                                                         |

> **Every push to `main` deploys to production on Vercel.** CI runs on the same push, but the
> Vercel deploy does not wait for it (Vercel's default; the project settings were not checked, so
> **(unverified)**).

## 3. How the app is split

There are two halves, set up in `react-router.config.ts`, `src/routes.ts` and `vercel.json`.

- **Marketing pages: prerendered.** At build time they become real HTML files with full
  metadata, so search engines and link previews can read them. `site.config.ts` lists them
  (`publicRoutes`), and the build writes `sitemap.xml`, `robots.txt` and a `404.html` that
  is served with a real 404 status.
- **The app (`/app/*`): a single-page app (SPA).** Vercel rewrites every `/app` URL to
  `__spa-fallback.html`, and the page builds itself in the browser. It is kept out of search
  results with `noindex` (meta tag and `X-Robots-Tag` header).

### Every route

| URL                         | Route module                | Page                                                     |
| --------------------------- | --------------------------- | -------------------------------------------------------- |
| `/`                         | `routes/home.tsx`           | Landing page (prerendered)                               |
| `/how-fsrs-works`           | `routes/how-fsrs-works.tsx` | FSRS guide (prerendered)                                 |
| any unknown URL             | `routes/not-found.tsx`      | 404 page (prerendered as `/404.html`)                    |
| `/app`                      | `routes/app-home.tsx`       | Deck list, due counts, starter decks, backup button      |
| `/app/decks/new`            | `routes/app-deck-new.tsx`   | Create a deck                                            |
| `/app/decks/:deckId`        | `routes/app-deck.tsx`       | One deck: add, edit and delete notes                     |
| `/app/decks/:deckId/review` | `routes/app-review.tsx`     | Review session (the sidebar starts hidden: "focus mode") |

The marketing routes share `routes/marketing-layout.tsx`. The app routes share
`routes/app-layout.tsx` (sidebar and skip link). Route modules are thin: they render
components from `src/features/`.

## 4. Data model

```
Deck 1───* Note 1───* Card 1───* ReviewLog
  │
  └── DeckConfig (scheduler options, daily limits)
```

Types are in `src/db/types.ts`, tables in `src/db/db.ts`, and all reads and writes go
through `src/db/repositories.ts`. Times are stored as epoch milliseconds.

- **Deck:** a name and an optional description. Names like `Parent::Child` are meant for nested
  decks, but nesting isn't built yet.
- **DeckConfig:** the scheduler options and daily limits. Today every deck uses one shared config
  with id `default`. There is no page to edit it yet.
- **Note vs Card:** a **note** holds the content (its `fields`). A **card** is one thing you
  review, with its own FSRS memory state (due date, stability, difficulty, state). One note
  can make several cards:
  - **Basic:** 1 card (`ordinal 0`: front → back).
  - **Basic + Reversed:** 2 cards (`ordinal 0`, plus `ordinal 1`: back → front). Switching a
    note back to Basic soft-deletes the reverse card.
  - **Cloze:** one card per cloze number, `ordinal n` for `{{cn::…}}` (fields `Text` and
    `Extra`). Parsing and rendering are in `src/lib/cloze.ts`. Editing the text adds and
    soft-deletes cards to match the numbers, so restoring a number restores its card and
    history. Cloze and Basic notes can't be converted into each other.
- **Fields are HTML since DB version 2.** The editor saves HTML. Every field is cleaned with
  DOMPurify when it's saved (`requireField` in `repositories.ts`) and again when it's shown
  (`src/components/RichContent.tsx`). Starter decks are written as plain text and converted
  with `textToHtml` when they're installed.
- **ReviewLog: append-only, with one exception for undo.** Each answer adds a log that
  records the card _as it was before_ the answer (`before`). `recordReview` saves the card and
  the log in one transaction. Undo (`Ctrl+Z`, up to 20 steps per session) calls `undoReview`,
  which puts the old card back and **deletes** that log. Logs are never edited otherwise.
- **Soft delete:** decks, notes and cards get a `deletedAt` time instead of being removed,
  which leaves room for sync later. Deleting a deck marks its notes and cards with the same
  time, so the "เลิกทำ" (undo) button in the toast can restore all of them (`restoreDeck`).
  Lists filter out anything with `deletedAt`.
- **Rules for database versions:** never change an existing `version(n)` block in `db.ts`. Add
  a new `version(n+1)` with an `upgrade()` function.
  - **v1:** the original tables: `decks`, `deckConfigs`, `notes`, `cards`, `reviewLogs`, `media`.
  - **v2:** no index changes. It converts every note's plain-text fields to HTML, one paragraph
    per line.
  - **Images** live in the `media` table, keyed by a name made from a hash of their content
    (`src/lib/media.ts`). Fields keep `<img src="name.png">`, as Anki does; cards and the
    editor swap in blob URLs. The sanitiser removes any `src` that isn't a plain stored name
    (no web links, no `data:`). Unused images are not cleaned up yet.
- **Backup format:** `version: 3` adds `media` (the images the notes use, as base64).
  `version: 2` has HTML fields and no images; `version: 1` has plain-text fields. Restoring a
  backup isn't built yet.

## 5. Key files

| Path                                             | What it does                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| `site.config.ts`                                 | Canonical site URL and the list of prerendered public pages                     |
| `react-router.config.ts`                         | Prerendering; writes `sitemap.xml`, `robots.txt`, `404.html`                    |
| `vercel.json`                                    | Vercel build, `/app` rewrites, security and cache headers, `noindex` for `/app` |
| `scripts/serve.mjs`                              | Local preview server that mirrors `vercel.json` (port 4173)                     |
| `scripts/generate-images.mjs`                    | Makes the social preview images and app icons in `public/`                      |
| `src/root.tsx`                                   | The HTML document: fonts, icons, manifest link, error boundary, global toasts   |
| `src/routes.ts`                                  | Route table                                                                     |
| `src/db/db.ts`                                   | Dexie database, table indexes, version upgrades                                 |
| `src/db/types.ts`                                | Deck, DeckConfig, Note, Card, ReviewLog types                                   |
| `src/db/repositories.ts`                         | Every read and write: create, update, soft delete, restore, review, undo        |
| `src/scheduler/fsrs.ts`                          | Wrapper around ts-fsrs: preview the 4 ratings, review, retrievability           |
| `src/scheduler/queue.ts`                         | Builds today's queue: limits, due learning cards first, one card per note a day |
| `src/scheduler/defaults.ts`                      | Default deck options, new-card state, learn-ahead (20 min), 04:00 day rollover  |
| `src/features/decks/`                            | Deck list, create-deck page, due counts, starter decks page (12 decks)          |
| `src/features/browse/`                           | Card browser: search syntax, filters, sorting and bulk actions                  |
| `src/features/editor/`                           | Deck page, note editor, TipTap `RichTextEditor`                                 |
| `src/features/review/`                           | Review screen and `use-review-session.ts` (queue, ratings, undo stack)          |
| `src/features/app-shell/`                        | App sidebar layout and shared button and panel classes (`styles.ts`)            |
| `src/features/marketing/`                        | Landing page, FSRS guide, FAQ, demo card, forgetting-curve chart                |
| `src/components/RichContent.tsx`                 | Shows a note field's HTML, sanitised. The only place field HTML enters the page |
| `src/components/Seo.tsx`                         | Per-page title, meta tags and structured data (JSON-LD)                         |
| `src/lib/html.ts`                                | `sanitizeHtml`, `textToHtml`, `htmlToText`, `isBlankHtml`                       |
| `src/lib/backup.ts`                              | Build and download a backup file, ask for persistent storage                    |
| `src/lib/toast.ts`, `src/components/Toaster.tsx` | Toast messages (Zustand store) with an optional action button                   |
| `src/lib/time.ts`                                | Learning-day boundaries and interval labels                                     |
| `src/index.css`                                  | Theme colours, fonts, `.rich-content` styles for card HTML                      |
| `tests/setup.ts`                                 | Test setup: jest-dom, fake IndexedDB, layout stand-ins for TipTap               |
| `tests/unit/`, `tests/node/`                     | 11 test files, 86 tests (Vitest)                                                |
| `tests/e2e/`, `playwright.config.ts`             | 12 browser tests: navigation, SEO output, and create → add → review in the app  |
| `IMPLEMENTATION_PLAN.md`                         | The roadmap and phase checklists                                                |
| `TASKS.md`                                       | Checklist of everything still to build, by phase                                |
| `docs/TO-DO.md`                                  | The user's own short UI to-do list (all 5 items are done in the code)           |
| `docs/WORK_REPORT.th.md`                         | Earlier work report in Thai, up to Phase 0 (dated 2026-12-07)                   |

## 6. Progress by phase

✅ done · 🟡 partly built · ❌ not started. Each item was checked against the code, not only the
plan's checkboxes.

### Phase 0: Setup ✅

- ✅ Scaffold, Tailwind, shadcn/ui, React Router, Dexie, ts-fsrs, Vitest, oxlint, Prettier.
- ✅ Git repo, CI on GitHub Actions.
- ✅ SEO foundation: prerendered pages, metadata, JSON-LD, sitemap, robots, social images,
  real 404s.
- ✅ Deployed to Vercel from `main`.
- Note: Playwright end-to-end tests were set up at first, removed in `92d2bb9`, and restored on
  2026-12-15 with a new test of the app's core loop. CI runs them after the check job.

### Phase 1: MVP (decks, cards, review) ✅

- ✅ Dexie schema and repository functions.
- ✅ Deck list with new, learning and review counts.
- ✅ Note editor for Basic and Basic + Reversed (rich text since `e0feaa8`).
- ✅ FSRS wrapper and queue builder, with unit tests.
- ✅ Review screen: show the front, reveal, 4 rating buttons labelled with the next interval.
- ✅ Shortcuts: `Space` reveals (then means Good), `1`–`4` rate, `Ctrl+Z` undoes.
- ✅ Each review is saved in one transaction, with undo.
- ✅ "Done for today" screen.
- Extras beyond the plan: create-deck page, 4 starter decks, deck delete with undo, toasts,
  review focus mode.

### Phase 2: Content and usability 🟡 (in progress)

- ✅ TipTap rich-text editor, including images.
- ✅ Cloze note type with live preview: "ซ่อนคำ" button and `Ctrl/⌘+Shift+C` in the editor,
  one preview per card, blank `[...]` or `[hint]` on the front, highlighted answer on the back.
- ✅ KaTeX maths: `\( … \)` and `\[ … \]` in any field, drawn on cards and in the editor
  previews. "แทรกสมการ" button and `Ctrl/⌘+Shift+M` wrap the selection. Clozes work inside
  formulas. Maths in code is left as typed.
- ✅ Media storage: paste, drag or pick images ("แทรกรูปภาพ" button). JPEG and PNG over 1600 px
  are scaled down; files over 20 MB (or 5 MB after scaling) are refused.
- ✅ Card browser at `/app/browse`: search (`tag:`, `deck:`, `is:due` …), deck and state filters, sort, bulk pause/move/tag/delete with undo, and links into the note editor.
- ❌ Nested decks and deck options page: only the `Parent::Child` naming idea in `types.ts`.
- ❌ Dark mode: the site is set to light only (`<meta name="color-scheme" content="light">`).
  🟡 Mobile layout: pages use responsive Tailwind classes, but how they look on a phone is
  **(unverified)**.
- 🟡 Accessibility: skip link, ARIA labels, a keyboard-friendly toolbar, and colours tuned for
  WCAG AA contrast (`6e91e24`). No full review has been done.

### Phase 3: Import/export and PWA 🟡

- ❌ CSV import.
- ❌ `.apkg` (Anki) import.
- 🟡 JSON backup/restore: **backup (download) works**, restore is not built.
- 🟡 PWA: `public/manifest.webmanifest` and icons exist and are linked. There's **no service
  worker**, so no offline use, and no install prompt.
- ✅ Persistent storage request (`navigator.storage.persist()`), called when creating or
  installing a deck. Now ticked in the plan, and the plan notes the partly built backup and
  PWA items too.

### Phase 4: Statistics and optimiser ❌

- ❌ Stats dashboard (Recharts isn't installed).
- ❌ Per-card info panel.
- ❌ FSRS parameter optimiser.
- ❌ "Reschedule all cards" action.

### Phase 5: Accounts and sync ❌ (stretch goal)

- ❌ Supabase auth, Postgres tables, sync engine, sync status. Soft delete and `updatedAt` on
  every record are already there to make sync possible later.

### Phase 6: Polish 🟡

- ❌ Performance tests (10k-card deck).
- 🟡 Empty states exist on the deck list, deck page and review screen. Starter decks partly
  cover onboarding. There's no tutorial deck.

## 7. Recent changes

### `e0feaa8`: rich-text editor (feat(editor))

- The note editor uses **TipTap**: bold, italic, underline, strikethrough, inline code, bullet
  and numbered lists, quotes and code blocks. `Ctrl+Enter` saves. The toolbar is one Tab stop;
  the arrow keys move between its buttons.
- Fields are stored as **HTML**. **DB v2** converts existing plain-text notes once, when the
  new version first opens.
- All field HTML is cleaned with **DOMPurify** when it's saved and when it's shown.
- The review screen shows the formatting; the deck page lists notes as plain text.
- Backups are now `version: 2`.
- New: `src/lib/html.ts`, `src/components/RichContent.tsx`,
  `src/features/editor/RichTextEditor.tsx`, `tests/unit/rich-text.test.tsx`,
  `tests/unit/rich-text.ts`.

### `4c4df07`: removed technical jargon (copy)

- Deleted "พื้นที่ทำงานแบบ Local-first · เก็บในเบราว์เซอร์นี้" from the deck list.
- Replaced IndexedDB, JSON, PWA, local-first/offline-first and "FSRS parameters" wording in the
  app and marketing pages with plain Thai (for example "สำรองข้อมูล JSON" → "สำรองข้อมูล").
- Kept FSRS (the product's selling point), CSV and .apkg, and the FAQ warning that clearing
  browser data deletes cards (reworded).

### 2026-12-15: follow-up fixes

- **FSRS-7 in the marketing copy:** landing page, hero, demo card and CTA now say FSRS-7, matching
  the code. The guide explains that its examples use FSRS-6.
- **Plan checklist:** persistent storage ticked; backup and PWA items say what's built.
- **Browser tests restored:** Playwright is back in CI (job "End-to-end (Playwright)"), with the
  original navigation and SEO tests and a new test of the app's core loop: create a deck, write
  a card with bold text and a list, save, reload, review, reload. This was the first time the
  rich-text editor was checked in a real browser.
- **Broken links fixed:** README, plan and `BrandMark.tsx` no longer point to the deleted design
  files. The README links to this overview.

## 8. Things to know

- **A push to `main` is a live release.** Vercel deploys every push. Run `npm run check`
  first, then confirm that CI and the Vercel status both pass.
- **DB v2 note migration.** The first time a browser opens a build with v2, it converts all of
  that browser's notes to HTML. It can't be undone in place, so keep the rule: always add a new
  version, never edit an old one.
- **"Coming soon" labels on the website.** Features that don't exist yet are labelled
  (`planned: true`, "เร็ว ๆ นี้", "แผนพัฒนา") on the landing page, the demo card and the menu.
  Remove the label when a feature ships, as was done for cloze and LaTeX.
- **KaTeX loads on demand.** `src/lib/math.ts` imports KaTeX and its stylesheet only when a
  field contains maths, so other pages stay light. Its output is not passed through DOMPurify
  (that would strip its styling); safety comes from KaTeX escaping and the `trust` rule, which
  allows only `\htmlData{cloze=blank|answer}`.
- **FSRS-6 vs FSRS-7.** New decks use **FSRS-7** (`DEFAULT_DECK_CONFIG.fsrsVersion`). FSRS-6 is
  meant for imported review histories. The marketing pages said FSRS-6 until 2026-12-15; they
  now say FSRS-7. The FSRS guide's worked examples still use FSRS-6 default weights on purpose,
  and the guide now says so. The "DSR" chart label stays FSRS-6 because it's drawn with that
  curve.
- **Testing TipTap in jsdom.** jsdom has no layout, so typing key by key into the editor can
  drop letters. Tests fill the editor with `fillRichText()` in `tests/unit/rich-text.ts`
  (select all, then paste). `tests/setup.ts` adds empty `getClientRects`,
  `getBoundingClientRect` and `elementFromPoint` so ProseMirror doesn't crash.
- **Running browser tests on devbox.** Chromium needs system libraries and fonts that devbox
  doesn't have. Instead of `sudo apt install`, they were downloaded with `apt download` and
  unpacked (no root) into `~/.local/share/chromium-deps`. Load them first:
  `source ~/.local/share/chromium-deps/env.sh && npm run test:e2e`. CI doesn't need this: it
  runs `npx playwright install --with-deps chromium`.
- **The original design files are gone.** `docs/DESIGN.md` and `docs/redesign.html` were deleted
  in `92d2bb9`. The links to them were fixed on 2026-12-15; theme colours and fonts now live
  only in `src/index.css`. The old files are still in git history (`git show 9bc9829:docs/redesign.html`).
- **Node on devbox.** Node 24.24.0 is installed in `~/.local/lib/nodejs` and symlinked into
  `~/.local/bin`. The project needs Node 24 or newer (`.nvmrc`).
- **`/home/devbox/context.md`** is devbox's shared log for AI agents (Claude Code and
  Antigravity): what was installed, changed and decided, newest first. Read it before starting
  work on the machine.

## 9. Commands

| Command                     | What it does                                                                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci` (or `npm install`) | Install dependencies (`npm ci` uses the lockfile exactly, like CI and Vercel)                                                             |
| `npm run dev`               | Dev server with hot reload (port **(unverified)**, Vite usually uses 5173)                                                                |
| `npm run check`             | Format check, lint, typecheck and all tests: what CI runs, minus the build                                                                |
| `npm run build`             | Typecheck, then build and prerender into `build/client/`                                                                                  |
| `npm run preview`           | Serve `build/client` like Vercel does, at http://localhost:4173                                                                           |
| `npm test`                  | Unit tests only (Vitest)                                                                                                                  |
| `npm run test:e2e`          | Browser tests (Playwright): builds, serves on port 4173, runs `tests/e2e/`. On devbox, `source ~/.local/share/chromium-deps/env.sh` first |
| `npm run format`            | Format everything with Prettier                                                                                                           |

## 10. My notes / to expand

<!-- Your notes go here. -->
