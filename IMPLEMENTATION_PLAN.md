# Ebbflow — Implementation Plan

> **Ebbflow**: An FSRS-Based Spaced Repetition Web Application for Optimised Long-Term Retention
>
> Personal project · Plan v2.0 · 7 Dec 2026

---

## 1. Overview

Ebbflow is a web-based flashcard application that schedules reviews using the **Free Spaced Repetition Scheduler (FSRS)**, a modern memory model that predicts when a learner is about to forget an item and schedules the review just before that point.

It is a personal project: a polished, offline-capable web app (decks, cards, review sessions, statistics, import/export), built for my own daily use first and released to others if it proves useful.

### 1.1 Goals

| # | Goal | Measured by |
|---|------|-------------|
| G1 | Users can create decks/cards and review them on an FSRS schedule | Functional tests, demo |
| G2 | The app works offline and installs as a PWA | Lighthouse PWA audit, manual offline test |
| G3 | Users can see meaningful learning statistics | Stats dashboard covers retention, forecast, heatmap |
| G4 | Users can import existing decks (`.apkg`, CSV) | Import of sample decks succeeds |
| G5 | FSRS parameters can be personalised from a user's review history | Optimiser produces parameters with lower log-loss than defaults |

### 1.2 Non-goals (out of scope for v1)

- Full compatibility with every Anki note type, add-on, or template feature.
- Real-time collaborative deck editing.
- Native mobile apps (the PWA covers mobile).
- Using the Anki name, logo, or branding anywhere.

---

## 2. Tech Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Language | **TypeScript** (strict) | Type safety across scheduler, data and UI |
| Build tool | **Vite** | Fast dev server and builds, first-class PWA plugin |
| UI framework | **React 19** | Large ecosystem |
| Routing | **React Router 8** (framework mode, `ssr: false`) | Static build: public pages prerendered to HTML for SEO, the app itself served as a SPA (see §9.1) |
| Styling | **Tailwind CSS** + **shadcn/ui** | Fast, consistent, accessible components |
| State | **Zustand** (UI state) + **Dexie `useLiveQuery`** (data) | Minimal boilerplate; DB is the source of truth |
| Scheduler | **`ts-fsrs`** | Maintained official TypeScript implementation of FSRS |
| Local DB | **IndexedDB via Dexie.js** | Local-first, offline, fast queries with indexes |
| Sync / Auth (Phase 5) | **Docker Compose** (Node.js API + PostgreSQL) | Self-hosted, same-origin sessions and row-level security |
| Rich text | **TipTap** | Formatting, images, extensible |
| Maths | **KaTeX** | Fast LaTeX rendering on cards |
| Charts | **Recharts** | Declarative React charts for stats |
| `.apkg` import | **JSZip** + **sql.js** (SQLite → WASM) | Parse Anki package files in the browser |
| PWA | **vite-plugin-pwa** (Workbox) | Service worker, offline caching, install prompt |
| Unit tests | **Vitest** + **Testing Library** | Native Vite integration |
| Lint / format | **oxlint** + **Prettier** | Consistent code. oxlint is the Vite template default and, unlike typescript-eslint (TS < 6.1 only), works with TypeScript 7 |
| Hosting | **Vercel** or **Netlify** | Free static hosting with preview deploys |

> Verify current major versions when scaffolding. In particular, check the `ts-fsrs` changelog, because the `Card` fields changed between major versions (for example, `learning_steps` was added in v5).
>
> **Scaffolded 7 Dec 2026:** TypeScript 7, Vite 8, React 19.3, Tailwind 4.3, React Router 8, Dexie 4.4, ts-fsrs 6, Vitest 5, Node 24 (`.nvmrc`; React Router 8 and ts-fsrs 6 both need it).
>
> **ts-fsrs 6 (resolved 8 Dec 2026).** ts-fsrs 6 adds FSRS-7 (its default model) and an async `DefaultScheduler` API: camelCase cards (`dueAt`, `lastReviewAt`, `stabilityFast`, `learningStep`, `scheduleStatus`), `{ card, revlog }` results, and a revlog that records the card *before* the answer. §4.2 and §6 now follow it. New decks use FSRS-7; `DeckConfig.fsrsVersion` keeps imported histories without full review logs on FSRS-6.

---

## 3. Architecture

### 3.1 High-level

```
┌──────────────────────────────────────────────────────────────┐
│                        Browser (PWA)                         │
│                                                              │
│  ┌───────────┐   ┌──────────────┐   ┌─────────────────────┐  │
│  │  UI Layer │──▶│ Service Layer│──▶│  Scheduler (FSRS)   │  │
│  │  (React)  │   │ deck/card/   │   │  ts-fsrs wrapper    │  │
│  │           │◀──│ review/stats │   │                     │  │
│  └───────────┘   └──────┬───────┘   └─────────────────────┘  │
│                         │                                    │
│                  ┌──────▼───────┐    ┌──────────────────┐    │
│                  │ Repository   │    │ Service Worker   │    │
│                  │ (Dexie /     │    │ (offline cache)  │    │
│                  │  IndexedDB)  │    └──────────────────┘    │
│                  └──────┬───────┘                            │
└─────────────────────────┼────────────────────────────────────┘
                          │ Phase 5: optional sync
                  ┌───────▼────────┐
                  │  Node.js API   │
                  │ Auth + Postgres│
                  └────────────────┘
```

### 3.2 Design principles

- **Local-first**: every read and write goes to IndexedDB, and sync is a background add-on. The app is fully usable without an account.
- **Scheduler isolation**: the scheduler is a pure module (`schedule(card, rating, now) → {card, log}`) with no DB or UI dependencies. This makes it unit-testable and keeps `ts-fsrs` replaceable behind one interface.
- **Append-only review log**: review logs are never mutated, so they serve as the ground truth for statistics and parameter optimisation.
- **Time is injected**: all scheduling functions take `now` as a parameter, never `new Date()` inside, so tests stay deterministic.

---

## 4. Data Model

### 4.1 Entities

```
Deck 1───* Note 1───* Card 1───* ReviewLog
  │
  └── DeckConfig (FSRS params, daily limits, target retention)
```

A **Note** holds the content (fields). A **Card** is one reviewable direction of a note. A *Basic* note yields one card, a *Basic + Reversed* note yields two, and a *Cloze* note yields one card per cloze number.

### 4.2 TypeScript schema

Implemented in `src/db/types.ts`. Times are epoch milliseconds, so records survive IndexedDB and JSON unchanged; the scheduler converts to and from ts-fsrs's `Date`s. `erasableSyntaxOnly` rules out `enum`, so `CardState` and `Rating` are `as const` objects with matching union types.

```ts
// src/db/types.ts (abridged)
export type ID = string
export const CardState = { New: 0, Learning: 1, Review: 2, Relearning: 3 } as const
export const Rating = { Again: 1, Hard: 2, Good: 3, Easy: 4 } as const
export type FsrsVersion = 'FSRS-6' | 'FSRS-7'
export type Step = `${number}${'m' | 'h' | 'd'}` // '1m', '10m', '1d'

export interface Deck {
  id: ID; name: string /* "Parent::Child" */; description?: string; configId: ID
  createdAt: number; updatedAt: number; deletedAt?: number // soft delete (sync)
}

export interface DeckConfig {
  id: ID; name: string
  newPerDay: number              // 20
  reviewsPerDay: number          // 200
  fsrsVersion: FsrsVersion       // 'FSRS-7'; 'FSRS-6' for imported histories
  desiredRetention: number       // 0.9
  maximumInterval: number        // days, 36500
  learningSteps: Step[]          // ['1m', '10m']
  relearningSteps: Step[]        // ['10m']
  allowModelOverride: boolean    // true: FSRS-7 may skip steps when it predicts longer
  enableFuzz: boolean            // true (deterministic per card id)
  weights: number[] | null       // null = the version's preset
  updatedAt: number
}

export interface Note {
  id: ID; deckId: ID; type: 'basic' | 'basic-reversed' | 'cloze'
  fields: Record<string, string>; tags: string[]
  createdAt: number; updatedAt: number; deletedAt?: number
}

/** FSRS memory state, mirroring ts-fsrs 6. */
export interface CardMemory {
  due: number; lastReview: number | null
  stability: number
  stabilityFast?: number         // FSRS-7 only
  difficulty: number
  state: CardState
  scheduleStatus: 'new' | 'learning' | 'review'
  scheduledDays: number          // fractional under FSRS-7
  learningStep: number
}

export interface Card extends CardMemory {
  id: ID; noteId: ID; deckId: ID; ordinal: number // 0 fwd, 1 rev, n cloze
  reps: number; lapses: number
  suspended: boolean; buriedUntil?: number; flag?: 1 | 2 | 3 | 4
  createdAt: number; updatedAt: number; deletedAt?: number
}

/** Append-only. Like ts-fsrs's revlog, records the card BEFORE the answer. */
export interface ReviewLog {
  id: ID; cardId: ID; noteId: ID /* sibling burying */; deckId: ID
  rating: Rating; reviewedAt: number; durationMs: number
  before: CardMemory
}
```

Defaults (`DEFAULT_DECK_CONFIG`, `newCardMemory(now)`, learn-ahead and rollover hour) live in `src/scheduler/defaults.ts`.

### 4.3 Dexie schema and indexes

```ts
// src/db/db.ts
import Dexie, { type Table } from 'dexie';

export class EbbflowDB extends Dexie {
  decks!: Table<Deck, ID>;
  deckConfigs!: Table<DeckConfig, ID>;
  notes!: Table<Note, ID>;
  cards!: Table<Card, ID>;
  reviewLogs!: Table<ReviewLog, ID>;
  media!: Table<{ id: ID; name: string; blob: Blob; mime: string }, ID>;

  constructor() {
    super('ebbflow');
    this.version(1).stores({
      decks:       'id, name, updatedAt',
      deckConfigs: 'id',
      notes:       'id, deckId, *tags, updatedAt',
      cards:       'id, noteId, deckId, [deckId+state], [deckId+due], due, state, updatedAt',
      reviewLogs:  'id, cardId, deckId, reviewedAt, [deckId+reviewedAt]',
      media:       'id, name',
    });
  }
}
export const db = new EbbflowDB();
```

Always add schema changes as new `version(n)` blocks with upgrade functions, and never edit an existing version.

---

## 5. Project Structure

```
ebbflow/
├── public/                     # icons, manifest assets
├── site.config.ts              # canonical URL + public routes (prerender, sitemap)
├── react-router.config.ts      # prerender list, sitemap.xml / robots.txt / 404.html
├── scripts/                    # preview server (mirrors vercel.json), image generator
├── src/
│   ├── root.tsx                # <html> document, fonts, error boundary
│   ├── routes.ts               # route table
│   ├── routes/                 # thin route modules → features/*
│   ├── components/             # shared UI (shadcn/ui wrappers)
│   ├── features/
│   │   ├── marketing/          # landing page, FSRS guide, 404 (prerendered)
│   │   ├── app-shell/          # /app layout
│   │   ├── decks/              # deck list, deck tree, deck settings
│   │   ├── editor/             # note editor (TipTap), card preview
│   │   ├── review/             # review session, answer buttons, queue
│   │   ├── browse/             # card browser, search, bulk actions
│   │   ├── stats/              # charts, heatmap, forecast
│   │   ├── import-export/      # apkg, csv, json backup
│   │   └── settings/           # global prefs, optimiser UI
│   ├── scheduler/
│   │   ├── fsrs.ts             # ts-fsrs wrapper
│   │   ├── types.ts            # Scheduler interface
│   │   ├── defaults.ts         # default deck options, new-card state
│   │   └── queue.ts            # daily queue builder
│   ├── db/                     # Dexie schema, repositories, migrations
│   ├── lib/                    # time utils, ids, rendering (cloze, KaTeX)
│   ├── workers/                # web workers (apkg import, optimiser)
├── tests/
│   ├── unit/
│   └── node/
├── docs/                       # design notes, diagrams
├── IMPLEMENTATION_PLAN.md
└── README.md
```

---

## 6. Core Algorithms

### 6.1 Scheduler interface

```ts
// src/scheduler/types.ts
export type ReviewLogDraft = Omit<ReviewLog, 'id' | 'durationMs'>
export interface ScheduleResult { card: Card; log: ReviewLogDraft }
export interface PreviewOutcome extends ScheduleResult { intervalMs: number }

export interface Scheduler {
  readonly version: FsrsVersion
  /** All four outcomes, for the answer-button labels ("1 นาที", "10 นาที", "5 วัน"). */
  preview(card: Card, now: number): Record<Rating, PreviewOutcome>
  review(card: Card, rating: Rating, now: number): ScheduleResult
  /** 0 for cards never reviewed. */
  retrievability(card: Card, now: number): number
}
```

`now` is epoch ms and always passed in. Inputs are never mutated.

### 6.2 FSRS wrapper

`src/scheduler/fsrs.ts`. `createScheduler(config)` is async because ts-fsrs 6's `DefaultScheduler()` is; `getScheduler(config)` caches one scheduler per distinct configuration, so the review screen awaits it once.

```ts
const engine = await DefaultScheduler({
  version: cfg.fsrsVersion,
  desiredRetention: cfg.desiredRetention,
  maximumInterval: cfg.maximumInterval,
  learningSteps: cfg.learningSteps,
  relearningSteps: cfg.relearningSteps,
  allowModelOverride: cfg.allowModelOverride,
  enableFuzz: cfg.enableFuzz,
  ...(cfg.weights ? { weights: cfg.weights } : {}),
})
// review:          engine.review({ card: toFsrs(card), grade, now: new Date(now) }) → { card, revlog }
// preview:         engine.preview({ card, now }) → iterable of { grade, card, revlog }
// retrievability:  engine.model.forgettingCurve(card, engine.chrono.difference(lastReview, now))
```

- `toFsrs` / `memoryFrom` convert between Ebbflow's cards (epoch ms, `id`) and ts-fsrs's (`Date`s, `cardId`, required). App fields (`suspended`, `flag`, …) pass through untouched.
- ts-fsrs's types differ per model version and do not narrow on a runtime `version`, so the wrapper describes the few members it uses in one local `FsrsEngine` interface. The unit tests pin that contract.
- **Behaviour worth knowing:** with FSRS-7 and `allowModelOverride: true` (the library default, kept), Good on a new card can skip the learning steps and graduate straight to a multi-day interval. Turning it off gives Anki-style steps (Good → 10 min). Exposed in deck options.
- FSRS-7 caps recall at 0.99999, and its `scheduledDays` are fractional.

### 6.3 Daily queue builder

```
buildQueue(deckIds, now, config):
  dayStart  = start of "learning day" (configurable rollover, default 4 AM local)
  learning  = cards where state ∈ {Learning, Relearning} AND due ≤ now + learnAhead(20m)
  reviews   = cards where state = Review AND due ≤ endOfDay
              ORDER BY due ASC (or by lowest retrievability)
              LIMIT reviewsPerDay − reviewsDoneToday
  newCards  = cards where state = New AND not suspended
              ORDER BY createdAt / ordinal
              LIMIT newPerDay − newDoneToday
  exclude suspended, buried (buriedUntil > now)
  interleave: learning first (time-critical), then mix reviews and new cards
```

- **Implemented** as the pure `buildQueue({ cards, todayLogs, limits, now })` in `src/scheduler/queue.ts`, returning `{ cards, counts, nextLearningDue }`. The deck list uses `counts`; the review screen rebuilds the queue after every answer so learning cards that fall due mid-session join it, and uses `nextLearningDue` for "come back in 8 minutes".
- **Sibling burying** is derived, not written: new and review cards are skipped when another card of their note was answered today (from `todayLogs`, via `ReviewLog.noteId`) or is already queued. No `buriedUntil` writes are needed; `buriedUntil` stays for manual burying.
- **"Today's counts"** are derived from `reviewLogs` with `reviewedAt ≥ dayStart`: new = distinct cards answered while New, reviews = answers given while in Review.
- **Learning day** helpers (`learningDayStart`, `nextLearningDayStart`) are in `src/lib/time.ts`, with `formatInterval` for the Thai button labels.
- **Undo**: keep the last N `(cardBefore, logId)` pairs in memory. Undo restores the card and deletes the log in a single Dexie transaction.

### 6.4 Review transaction

Each answer runs as **one atomic Dexie transaction**:

```ts
await db.transaction('rw', db.cards, db.reviewLogs, async () => {
  const { card, log } = scheduler.review(current, rating, now); // now: epoch ms
  await db.cards.put({ ...card, updatedAt: now });
  await db.reviewLogs.add({ ...log, id: newId(), durationMs });
});
```

### 6.5 Card rendering

- **Basic**: the front shows `Front`. The back shows `Front`, then `<hr>`, then `Back`.
- **Cloze**: parse `{{c1::answer::hint}}`. The active cloze renders as `[...]` (or `[hint]`) on the front and is highlighted on the back. Inactive clozes are shown in full.
- **Sanitise** all HTML with **DOMPurify** before rendering, because imported decks contain untrusted HTML.
- **KaTeX** for `\( … \)` and `\[ … \]`.
- **Media**: `<img src="name.png">` resolves to a blob URL from the `media` table.

### 6.6 Parameter optimisation (personalised FSRS)

Run the optimiser **in the browser**: compile `fsrs-rs` (or use an existing WASM build) and run it in a Web Worker. It works fully offline, review history never leaves the device, and no server is needed.

Require a minimum number of reviews (around 1,000) before allowing optimisation, and show the old and new log-loss to the user before applying the new weights.

As built: `fsrs-browser` (fsrs-rs compiled to WebAssembly, using several threads) trains FSRS-6 weights in a worker. Threads need shared memory, so the app pages are served cross-origin isolated (COOP/COEP headers in `vercel.json`). Both sets of weights are scored by replaying the history through the app's own scheduler, and the result is shown as a prediction score, exp(−log loss), where higher is better.

---

## 7. Feature Breakdown and Phases

Each phase ends with a usable build.

### Phase 0 — Setup

- [x] Scaffold: `npm create vite@latest ebbflow -- --template react-ts`
- [x] Add Tailwind, shadcn/ui, React Router, Dexie, ts-fsrs, Vitest, oxlint/Prettier (theme tokens in `src/index.css`, taken from the original design mock-up, since removed)
- [x] Set up the Git repo, branch strategy, CI (GitHub Actions: lint, test, build) — pushed to GitHub, CI green
- [x] SEO foundation: prerendered landing page and FSRS guide, per-page metadata, JSON-LD, sitemap, robots, social images, real 404s (§9.1)
- [x] Deploy an empty shell to Vercel/Netlify (continuous deployment from `main`) — deployed

**Exit criteria:** CI is green and the deployed "Hello Ebbflow" app is reachable.

### Phase 1 — MVP: Decks, Cards, Review

- [x] Dexie schema plus repository functions (CRUD for decks, notes, cards) (`src/db/db.ts`, `src/db/repositories.ts`)
- [x] Deck list page with due counts (new / learning / review)
- [x] Note editor (plain textarea first) for Basic and Basic + Reversed
- [x] FSRS scheduler wrapper plus unit tests (`src/scheduler/fsrs.ts`)
- [x] Queue builder plus unit tests (with a fixed `now`) (`src/scheduler/queue.ts`)
- [x] Review screen: show front → reveal → 4 rating buttons labelled with the next interval
- [x] Keyboard shortcuts: `Space` = reveal / Good, `1–4` = ratings, `Ctrl+Z` = undo
- [x] Atomic review transaction, plus undo
- [x] "Congratulations, you're done for today" screen

**Exit criteria:** create a deck, add 20 cards, review them, and see correct next-due dates persist across reloads.

### Phase 2 — Content and Usability

- [x] TipTap rich-text editor (bold, italic, lists, code, images). Fields are HTML (DB v2 migrates v1 plain text), sanitised with DOMPurify (`src/lib/html.ts`)
- [x] Cloze note type with a live preview (`src/lib/cloze.ts`; ordinal `n` = `c<n>`; editor button and `Mod+Shift+C`)
- [x] KaTeX rendering (`src/lib/math.ts`, loaded on demand; editor button and `Mod+Shift+M`; clozes inside formulas)
- [x] Media storage (paste or drag images into IndexedDB) — `src/lib/media.ts`: content-hash names, JPEG/PNG over 1600 px scaled down, only stored names allowed in `src`, images included in JSON backups (v3)
- [x] Card browser: search (text, tag, deck, state, `is:due`), sort, bulk suspend/move/delete/tag — `/app/browse`, `src/features/browse/`; move, tag and delete act on whole notes
- [x] Deck hierarchy (`Parent::Child`) and deck options page (limits, retention, steps) — `src/lib/deck-tree.ts`; options at `/app/decks/:id/options`. Reviewing a parent uses the parent's daily limits; each card keeps its own deck's scheduling settings
- [x] Dark mode
- [x] Responsive/mobile layout (phones and tablets; keyboard hints hidden on touch screens)
- [x] Accessibility pass (focus order, ARIA labels, contrast)

**Exit criteria:** the app works comfortably on mobile, and cloze cards and maths render correctly.

### Phase 3 — Import/Export and PWA

- [x] CSV import (column mapping UI) — import page, `src/lib/import/csv.ts`
- [x] `.apkg` import in a Web Worker (`src/lib/import/apkg.ts`, `apkg.worker.ts`):
  1. Unzip with fflate → find `collection.anki21` / `collection.anki2` (newer exports may use `collection.anki21b`, which is zstd-compressed, so handle or reject it with a clear message)
  2. Open with sql.js → read the `notes`, `cards`, `revlog` and `col` (models, decks) tables
  3. Map Basic/Cloze models. Other models follow their first card template (front fields → front, fields the answer adds → back), falling back to "first field → front, rest → back"
  4. Import media via the `media` JSON mapping
  5. **Import `revlog`**, which gives real review history for the optimiser
- [x] JSON full backup / restore — `src/lib/backup.ts`, `src/lib/import/backup-file.ts`, on the import page
- [x] PWA: manifest, icons, service worker (`scripts/sw.js`, built by `service-worker.config.ts`), offline fallback (`public/offline.html`), install prompt (`src/lib/pwa.ts`)
- [x] Request persistent storage (`navigator.storage.persist()`) so the browser does not evict data — on creating or installing a deck

**Exit criteria:** a public shared deck imports successfully, the app works with the network disabled, and Lighthouse PWA checks pass. — Met 2026-12-17 (see TASKS.md; Chrome's installability check replaces Lighthouse's removed PWA category).

### Phase 4 — Statistics and Optimiser

- [x] Stats dashboard (Recharts) — `/app/stats`, `src/lib/stats.ts`, `src/features/stats/`:
  - Reviews per day (stacked by state), plus a GitHub-style calendar heatmap
  - **Forecast**: due cards for the next 30 days
  - **True retention**: percentage of passed reviews of mature cards (interval ≥ 21d)
  - Distribution of stability, difficulty and current retrievability
  - Answer-button breakdown and average answer time
- [x] Per-card info panel: review history, current R, S and D — `src/features/cards/CardInfoDialog.tsx`, from the card browser and review (I key)
- [x] FSRS parameter optimiser (in-browser WASM, see §6.6) — fsrs-browser in `src/scheduler/optimizer/`, on the deck options page
- [x] "Reschedule all cards with new parameters" action — with a preview and undo

**Exit criteria:** stats match hand-computed values on a fixture dataset, and the optimiser yields weights with lower log-loss than the defaults. — Met 2026-12-17: `tests/unit/stats.test.ts` checks hand-computed values; `tests/unit/optimizer.test.ts` and `tests/e2e/optimizer.spec.ts` train on a simulated learner and beat the defaults (log loss about 6–8% lower).

### Phase 5 — Self-hosted accounts and sync

- [x] Docker Compose with a small Node.js API, private PostgreSQL service and persistent storage
- [x] Email magic links, Google OAuth and GitHub OAuth through the API
- [x] Postgres tables mirroring Dexie entities, with row-level security based on the API session
- [x] Sync engine:
  - Mutable records use `updatedAt`. Decks, notes and cards use `deletedAt` for soft deletion.
  - **Push**: send changes since the last acknowledged timestamp for each ID, including old imported logs
  - **Pull**: fetch pages by server revision and commit each page with its cursor in IndexedDB
  - **Conflict resolution**: last-write-wins per record. Review logs are append-only and never conflict, so a card's state can be recomputed by replaying its logs if needed
  - Trigger sync on app start, on `online`, after each session, and manually
- [x] Sync status indicator plus error handling

**Exit criteria:** reviews done offline on device A appear on device B after both sync, with no duplicate or lost logs. Verified with the Compose stack and isolated Chromium profiles in `tests/sync.mjs`.

### Phase 6 — Polish

- [x] Performance tests (10k-card deck: queue build < 100 ms, review action < 50 ms) — Met 2026-12-17 (queue 0.8 ms, answer 14 ms; see TASKS.md)
- [x] Bug fixing, empty states, onboarding tutorial deck

---

## 8. Testing Strategy

| Level | Tool | What |
|-------|------|------|
| Unit | Vitest | FSRS scheduler wrapper, queue builder, cloze parser, apkg mapper, stats calculations, sync merge logic |
| Component | Testing Library | Review screen flow, editor, deck options form |
| Integration | Vitest + `fake-indexeddb` | Repositories and transactions against a real Dexie instance |
| Property-based | fast-check | Scheduler invariants: `due` is always in the future after a review, stability > 0, difficulty within [1, 10] |
| Performance | Custom bench | Queue build and stats with 10k / 50k cards |

---

## 9. Non-Functional Requirements

- **Performance**: first load < 2 s on 4G, and the review action responds in < 50 ms.
- **Offline**: all core features (review, edit, stats) work without a network connection.
- **Privacy**: data stays on the device by default, and sync is opt-in.
- **Security**: sanitise all card HTML with DOMPurify, use a CSP header, and enforce PostgreSQL row-level security. (CSP done: a per-page `<meta>` policy with inline-script hashes, added at build by `csp.config.ts`, plus `frame-ancestors` as a header.)
- **Accessibility**: WCAG 2.1 AA, full keyboard operation.
- **Browser support**: latest Chrome, Edge, Firefox and Safari (including iOS Safari PWA).
- **SEO**: Lighthouse SEO 100 on every public page (see §9.1).

### 9.1 SEO architecture

- **Public pages** (`/`, `/how-fsrs-works`) are prerendered at build time, so crawlers and link previews get full HTML. They are listed once, in `site.config.ts` `publicRoutes`, which drives prerendering and `sitemap.xml`.
- **The app** (`/app/*`) is client-rendered from `__spa-fallback.html` and kept out of search results with `<meta name="robots" content="noindex">` plus an `X-Robots-Tag: noindex` header. `robots.txt` deliberately does not `Disallow` it, because crawlers must be able to read the noindex.
- **Metadata**: every page renders `<Seo>` (title, description, canonical, Open Graph, Twitter card, robots, JSON-LD). React 19 hoists these tags into `<head>`.
- **Canonical origin**: `SITE_URL` env var, else Vercel's `VERCEL_PROJECT_PRODUCTION_URL`, else localhost (with a build warning).
- **Unknown URLs** return `404.html` with a real 404 status (no soft 404s); `/path/` redirects to `/path`.
- **Adding a public page**: add the route in `src/routes.ts`, add it to `publicRoutes`, render `<Seo path=…>`, and optionally a social image in `scripts/generate-images.mjs`.

---

## 10. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| `.apkg` format variations (anki21b, custom models) | High | Medium | Support the common formats, fail gracefully, document limitations |
| Sync conflicts / data loss | Medium | High | Append-only logs, soft deletes, JSON backups, extensive tests |
| IndexedDB eviction on Safari | Medium | High | `storage.persist()`, export reminders, optional cloud sync |
| ts-fsrs API changes | Low | Medium | Pin the version and isolate it behind the `Scheduler` interface |
| Scope creep | High | High | MoSCoW priorities (below), with phase exit criteria as gates |

### MoSCoW priorities

- **Must**: decks, Basic/Reversed notes, FSRS review, queue, undo, offline storage, basic stats, CSV import
- **Should**: cloze, rich text, KaTeX, `.apkg` import, PWA install, optimiser, card browser
- **Could**: self-hosted sync, images/audio, calendar heatmap, onboarding deck
- **Won't (v1)**: shared/collaborative decks, add-on system, native apps

---

## 11. Immediate Next Steps

1. Confirm the stack (React + TS + Dexie + ts-fsrs).
2. Scaffold the project (Phase 0) and push it to GitHub.
3. Implement and unit-test `src/scheduler/fsrs.ts` and `queue.ts`, which form the core of the app.
4. Build the minimal review screen, which gives you the first demoable milestone.

---

### References (starting points)

- open-spaced-repetition / **ts-fsrs** and **fsrs-rs** (GitHub)
- Ye, J. et al. — *A Stochastic Shortest Path Algorithm for Optimizing Spaced Repetition Scheduling* (KDD 2022)
- Dexie.js, sql.js, Workbox / vite-plugin-pwa documentation
