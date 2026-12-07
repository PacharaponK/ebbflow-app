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
| Sync / Auth (Phase 5) | **Supabase** (Postgres + Auth) | Free tier, row-level security, simple JS client |
| Rich text | **TipTap** | Formatting, images, extensible |
| Maths | **KaTeX** | Fast LaTeX rendering on cards |
| Charts | **Recharts** | Declarative React charts for stats |
| `.apkg` import | **JSZip** + **sql.js** (SQLite → WASM) | Parse Anki package files in the browser |
| PWA | **vite-plugin-pwa** (Workbox) | Service worker, offline caching, install prompt |
| Unit tests | **Vitest** + **Testing Library** | Native Vite integration |
| E2E tests | **Playwright** | Cross-browser end-to-end flows |
| Lint / format | **oxlint** + **Prettier** | Consistent code. oxlint is the Vite template default and, unlike typescript-eslint (TS < 6.1 only), works with TypeScript 7 |
| Hosting | **Vercel** or **Netlify** | Free static hosting with preview deploys |

> Verify current major versions when scaffolding. In particular, check the `ts-fsrs` changelog, because the `Card` fields changed between major versions (for example, `learning_steps` was added in v5).
>
> **Scaffolded 7 Dec 2026:** TypeScript 7, Vite 8, React 19.3, Tailwind 4.3, React Router 8, Dexie 4.4, ts-fsrs 6, Vitest 5, Playwright 1.65, Node 24 (`.nvmrc`; React Router 8 and ts-fsrs 6 both need it).
>
> **ts-fsrs 6 changes Phase 1.** It introduces FSRS-7 (the new default model) and a new async `DefaultScheduler` API with camelCase card fields (`dueAt`, `lastReviewAt`, `learningStep`, `scheduleStatus`) and `{ card, revlog }` results. Revise §4.2 and §6.2 against it before writing the scheduler wrapper, and decide FSRS-6 vs FSRS-7 per collection (imported histories without full review logs must stay on FSRS-6).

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
                  │   Supabase     │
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

```ts
// src/db/types.ts
export type ID = string; // nanoid / uuid v7

export interface Deck {
  id: ID;
  name: string;            // supports "Parent::Child" hierarchy
  description?: string;
  configId: ID;
  createdAt: number;       // epoch ms
  updatedAt: number;
  deletedAt?: number;      // soft delete (needed for sync)
}

export interface DeckConfig {
  id: ID;
  name: string;
  newPerDay: number;            // default 20
  reviewsPerDay: number;        // default 200
  requestRetention: number;     // default 0.9
  maximumInterval: number;      // days, default 36500
  learningSteps: string[];      // e.g. ["1m", "10m"]
  relearningSteps: string[];    // e.g. ["10m"]
  enableFuzz: boolean;
  fsrsWeights: number[] | null; // null = use library defaults
  updatedAt: number;
}

export type NoteType = 'basic' | 'basic-reversed' | 'cloze';

export interface Note {
  id: ID;
  deckId: ID;
  type: NoteType;
  fields: Record<string, string>; // { Front, Back } or { Text, Extra }
  tags: string[];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export enum CardState { New = 0, Learning = 1, Review = 2, Relearning = 3 }

export interface Card {
  id: ID;
  noteId: ID;
  deckId: ID;               // denormalised for fast queue queries
  ordinal: number;          // 0 = forward, 1 = reverse, n = cloze n
  // ---- FSRS memory state (mirrors ts-fsrs Card) ----
  due: number;              // epoch ms
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: CardState;
  lastReview?: number;
  // ---- app flags ----
  suspended: boolean;
  buriedUntil?: number;
  flag?: 1 | 2 | 3 | 4;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export enum Rating { Again = 1, Hard = 2, Good = 3, Easy = 4 }

export interface ReviewLog {
  id: ID;
  cardId: ID;
  deckId: ID;
  rating: Rating;
  state: CardState;         // state BEFORE the review
  reviewedAt: number;
  elapsedDays: number;
  scheduledDays: number;
  stability: number;        // after review
  difficulty: number;       // after review
  durationMs: number;       // answer time
}
```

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
│   │   └── queue.ts            # daily queue builder
│   ├── db/                     # Dexie schema, repositories, migrations
│   ├── lib/                    # time utils, ids, rendering (cloze, KaTeX)
│   ├── workers/                # web workers (apkg import, optimiser)
├── tests/
│   ├── unit/
│   └── e2e/
├── docs/                       # design notes, diagrams
├── IMPLEMENTATION_PLAN.md
└── README.md
```

---

## 6. Core Algorithms

### 6.1 Scheduler interface

```ts
// src/scheduler/types.ts
export interface ScheduleResult { card: Card; log: Omit<ReviewLog, 'id' | 'durationMs'>; }

export interface Scheduler {
  /** Preview all four outcomes, used to label the answer buttons ("10m", "1d", "3d", "8d"). */
  preview(card: Card, now: Date): Record<Rating, ScheduleResult>;
  /** Apply one rating. */
  review(card: Card, rating: Rating, now: Date): ScheduleResult;
  /** Probability of recall right now, used for stats. */
  retrievability(card: Card, now: Date): number;
}
```

### 6.2 FSRS wrapper (sketch)

```ts
// src/scheduler/fsrs.ts
import { fsrs, generatorParameters, type Card as FCard, Rating as FRating } from 'ts-fsrs';

export function createFsrsScheduler(cfg: DeckConfig): Scheduler {
  const f = fsrs(generatorParameters({
    request_retention: cfg.requestRetention,
    maximum_interval: cfg.maximumInterval,
    enable_fuzz: cfg.enableFuzz,
    ...(cfg.fsrsWeights ? { w: cfg.fsrsWeights } : {}),
    // learning_steps / relearning_steps if supported by installed version
  }));

  return {
    preview(card, now) {
      const r = f.repeat(toFsrs(card), now);
      return mapRatings(r, card);
    },
    review(card, rating, now) {
      const { card: next, log } = f.next(toFsrs(card), now, rating as unknown as FRating);
      return { card: fromFsrs(card, next), log: toLog(card, log) };
    },
    retrievability(card, now) {
      return f.get_retrievability(toFsrs(card), now, false) as number;
    },
  };
}
```

`toFsrs` and `fromFsrs` convert between Ebbflow's `Card` (epoch-ms numbers, camelCase) and ts-fsrs's `Card` (Dates, snake_case).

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

- **Sibling burying**: after reviewing one card of a note, bury its siblings until the next day.
- **"Today's counts"** are derived from `reviewLogs` with `reviewedAt ≥ dayStart`.
- **Undo**: keep the last N `(cardBefore, logId)` pairs in memory. Undo restores the card and deletes the log in a single Dexie transaction.

### 6.4 Review transaction

Each answer runs as **one atomic Dexie transaction**:

```ts
await db.transaction('rw', db.cards, db.reviewLogs, async () => {
  const { card, log } = scheduler.review(current, rating, now);
  await db.cards.put({ ...card, updatedAt: now.getTime() });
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

---

## 7. Feature Breakdown and Phases

Each phase ends with a usable build.

### Phase 0 — Setup

- [x] Scaffold: `npm create vite@latest ebbflow -- --template react-ts`
- [x] Add Tailwind, shadcn/ui, React Router, Dexie, ts-fsrs, Vitest, Playwright, oxlint/Prettier (theme tokens from `docs/redesign.html`)
- [ ] Set up the Git repo, branch strategy, CI (GitHub Actions: lint, test, build) — local repo, branch strategy (README) and `.github/workflows/ci.yml` done; push to GitHub pending
- [x] SEO foundation: prerendered landing page and FSRS guide, per-page metadata, JSON-LD, sitemap, robots, social images, real 404s (§9.1)
- [ ] Deploy an empty shell to Vercel/Netlify (continuous deployment from `main`) — `vercel.json` added; import the repo on Vercel once pushed

**Exit criteria:** CI is green and the deployed "Hello Ebbflow" app is reachable.

### Phase 1 — MVP: Decks, Cards, Review

- [ ] Dexie schema plus repository functions (CRUD for decks, notes, cards)
- [ ] Deck list page with due counts (new / learning / review)
- [ ] Note editor (plain textarea first) for Basic and Basic + Reversed
- [ ] FSRS scheduler wrapper plus unit tests
- [ ] Queue builder plus unit tests (with a fixed `now`)
- [ ] Review screen: show front → reveal → 4 rating buttons labelled with the next interval
- [ ] Keyboard shortcuts: `Space` = reveal / Good, `1–4` = ratings, `Ctrl+Z` = undo
- [ ] Atomic review transaction, plus undo
- [ ] "Congratulations, you're done for today" screen

**Exit criteria:** create a deck, add 20 cards, review them, and see correct next-due dates persist across reloads.

### Phase 2 — Content and Usability

- [ ] TipTap rich-text editor (bold, italic, lists, code, images)
- [ ] Cloze note type with a live preview
- [ ] KaTeX rendering
- [ ] Media storage (paste or drag images into IndexedDB)
- [ ] Card browser: search (text, tag, deck, state, `is:due`), sort, bulk suspend/move/delete/tag
- [ ] Deck hierarchy (`Parent::Child`) and deck options page (limits, retention, steps)
- [ ] Dark mode and responsive/mobile layout
- [ ] Accessibility pass (focus order, ARIA labels, contrast)

**Exit criteria:** the app works comfortably on mobile, and cloze cards and maths render correctly.

### Phase 3 — Import/Export and PWA

- [ ] CSV import (column mapping UI)
- [ ] `.apkg` import in a Web Worker:
  1. Unzip with JSZip → find `collection.anki21` / `collection.anki2` (newer exports may use `collection.anki21b`, which is zstd-compressed, so handle or reject it with a clear message)
  2. Open with sql.js → read the `notes`, `cards`, `revlog` and `col` (models, decks) tables
  3. Map Basic/Cloze models. Other models fall back to "first field → front, rest → back"
  4. Import media via the `media` JSON mapping
  5. **Import `revlog`**, which gives real review history for the optimiser
- [ ] JSON full backup / restore
- [ ] PWA: manifest, icons, service worker, offline fallback, install prompt
- [ ] Request persistent storage (`navigator.storage.persist()`) so the browser does not evict data

**Exit criteria:** a public shared deck imports successfully, the app works with the network disabled, and Lighthouse PWA checks pass.

### Phase 4 — Statistics and Optimiser

- [ ] Stats dashboard (Recharts):
  - Reviews per day (stacked by state), plus a GitHub-style calendar heatmap
  - **Forecast**: due cards for the next 30 days
  - **True retention**: percentage of passed reviews of mature cards (interval ≥ 21d)
  - Distribution of stability, difficulty and current retrievability
  - Answer-button breakdown and average answer time
- [ ] Per-card info panel: review history, current R, S and D
- [ ] FSRS parameter optimiser (in-browser WASM, see §6.6)
- [ ] "Reschedule all cards with new parameters" action

**Exit criteria:** stats match hand-computed values on a fixture dataset, and the optimiser yields weights with lower log-loss than the defaults.

### Phase 5 — Accounts and Sync (stretch)

- [ ] Supabase Auth (email magic link plus OAuth)
- [ ] Postgres tables mirroring Dexie entities, with row-level security (`user_id = auth.uid()`)
- [ ] Sync engine:
  - Each record has `updatedAt` and optional `deletedAt`
  - **Push**: send local rows with `updatedAt > lastSyncAt`
  - **Pull**: fetch remote rows with `updated_at > lastSyncAt`
  - **Conflict resolution**: last-write-wins per record. Review logs are append-only and never conflict, so a card's state can be recomputed by replaying its logs if needed
  - Trigger sync on app start, on `online`, after each session, and manually
- [ ] Sync status indicator plus error handling

**Exit criteria:** reviews done offline on device A appear on device B after both sync, with no duplicate or lost logs.

### Phase 6 — Polish

- [ ] Performance tests (10k-card deck: queue build < 100 ms, review action < 50 ms)
- [ ] Bug fixing, empty states, onboarding tutorial deck

---

## 8. Testing Strategy

| Level | Tool | What |
|-------|------|------|
| Unit | Vitest | FSRS scheduler wrapper, queue builder, cloze parser, apkg mapper, stats calculations, sync merge logic |
| Component | Testing Library | Review screen flow, editor, deck options form |
| Integration | Vitest + `fake-indexeddb` | Repositories and transactions against a real Dexie instance |
| E2E | Playwright | Create deck → add cards → review → reload → verify; import apkg; offline mode |
| Property-based | fast-check | Scheduler invariants: `due` is always in the future after a review, stability > 0, difficulty within [1, 10] |
| Performance | Custom bench | Queue build and stats with 10k / 50k cards |

---

## 9. Non-Functional Requirements

- **Performance**: first load < 2 s on 4G, and the review action responds in < 50 ms.
- **Offline**: all core features (review, edit, stats) work without a network connection.
- **Privacy**: data stays on the device by default, and sync is opt-in.
- **Security**: sanitise all card HTML with DOMPurify, use a CSP header, and enforce Supabase RLS.
- **Accessibility**: WCAG 2.1 AA, full keyboard operation.
- **Browser support**: latest Chrome, Edge, Firefox and Safari (including iOS Safari PWA).
- **SEO**: Lighthouse SEO 100 on every public page (see §9.1).

### 9.1 SEO architecture

- **Public pages** (`/`, `/how-fsrs-works`) are prerendered at build time, so crawlers and link previews get full HTML. They are listed once, in `site.config.ts` `publicRoutes`, which drives prerendering and `sitemap.xml`.
- **The app** (`/app/*`) is client-rendered from `__spa-fallback.html` and kept out of search results with `<meta name="robots" content="noindex">` plus an `X-Robots-Tag: noindex` header. `robots.txt` deliberately does not `Disallow` it, because crawlers must be able to read the noindex.
- **Metadata**: every page renders `<Seo>` (title, description, canonical, Open Graph, Twitter card, robots, JSON-LD). React 19 hoists these tags into `<head>`.
- **Canonical origin**: `SITE_URL` env var, else Vercel's `VERCEL_PROJECT_PRODUCTION_URL`, else localhost (with a build warning).
- **Unknown URLs** return `404.html` with a real 404 status (no soft 404s); `/path/` redirects to `/path`.
- **Adding a public page**: add the route in `src/routes.ts`, add it to `publicRoutes`, render `<Seo path=…>`, and optionally a social image in `scripts/generate-images.mjs`. The E2E suite checks metadata on every page in its list.

---

## 10. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| `.apkg` format variations (anki21b, custom models) | High | Medium | Support the common formats, fail gracefully, document limitations |
| Sync conflicts / data loss | Medium | High | Append-only logs, soft deletes, JSON backups, extensive tests; sync is a stretch goal |
| IndexedDB eviction on Safari | Medium | High | `storage.persist()`, export reminders, optional cloud sync |
| ts-fsrs API changes | Low | Medium | Pin the version and isolate it behind the `Scheduler` interface |
| Scope creep | High | High | MoSCoW priorities (below), with phase exit criteria as gates |

### MoSCoW priorities

- **Must**: decks, Basic/Reversed notes, FSRS review, queue, undo, offline storage, basic stats, CSV import
- **Should**: cloze, rich text, KaTeX, `.apkg` import, PWA install, optimiser, card browser
- **Could**: cloud sync, images/audio, calendar heatmap, onboarding deck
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
