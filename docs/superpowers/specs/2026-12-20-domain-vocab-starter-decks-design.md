# Domain Vocabulary Starter Decks — Design Specification

Date: 2026-12-20
Status: Approved and implemented
Project: `ebbflow-app`

## 1. Intent and Why

Ebbflow currently ships 5 built-in starter decks in `/app/starter-decks` (a 5-card tutorial plus 4 sample decks of 8–10 cards each). Because Ebbflow's default daily limit is 20 new cards per day, existing starter decks finish all new cards on day 1 — useful for trying the app, but too short for real spaced-repetition study.

The user wants a set of ready-made vocabulary decks covering high-frequency English words used across real workplace domains (Business, Developer, Marketing, and more), directly available inside Ebbflow so learners can add a domain deck and immediately start studying with FSRS.

Shipping **6 core workplace domains × 50 curated cards each (300 cards total)** hits the sweet spot for FSRS:

- At Ebbflow's default 20 new cards/day, learners see all 50 new cards in 3 days (or 5 days at 10/day) and retain them over the next several weeks.
- 50 cards is large enough to cover 5 real subtopics per domain (10 cards per subtopic) without resorting to obscure filler words.
- Keeping 1 domain = 1 deck preserves a clean `/app` deck list while tags allow filtering in `/app/browse`.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals

1. Add **6 bilingual (Thai + English) workplace vocabulary starter decks**, each containing **50 curated cards** (300 unique vocabulary terms total):
   - Business & Workplace (`vocab-business`)
   - Software Developer (`vocab-developer`)
   - Marketing & Growth (`vocab-marketing`)
   - Product & UX Design (`vocab-product-ux`)
   - Data & Analytics (`vocab-data-analytics`)
   - Finance & Startup (`vocab-finance-startup`)
2. Add a new starter deck category `career` (`คำศัพท์สายงาน` / `Work & Careers`) to `/app/starter-decks`.
3. Provide an inline **Preview cards** (`ดูตัวอย่างคำศัพท์`) toggle on starter deck cards so users can inspect 5 sample cards before installing a deck.
4. Refactor starter deck storage so `/app` (`DeckListPage`) only loads the tiny 5-card tutorial deck and `/app/starter-decks` renders catalog metadata immediately while lazy-loading full note payloads per deck on demand (preview or install).
5. Preserve 100% offline PWA functionality — all lazy-loaded deck chunks must be standard Vite JS chunks so `service-worker.config.ts` precaches them automatically.

### Non-Goals

- No audio pronunciation files, Web Speech TTS, or IPA phonetic transcriptions in this phase.
- No downloadable CSV/APKG export packages or external remote deck catalog API.
- No live-syncing or auto-updating of decks already installed into a user's IndexedDB when built-in templates change later.
- No changes to the content, IDs, or behavior of the 5 existing starter decks (tutorial, JLPT N5, academic English, medical anatomy, algorithms).

### Anti-Goals

- **No main-bundle bloat:** Opening `/app` (`DeckListPage`) must never load the 300 bilingual career vocabulary cards (600 localized note entries).
- **No filler or duplicate vocabulary:** Do not pad decks with rare jargon or repeat terms across the 6 career decks just to reach 50 cards.
- **No literal/awkward Thai translations:** Thai meanings must reflect natural Thai workplace usage (not word-for-word dictionary glosses).
- **No accessibility regressions:** New category pills, badges, and preview disclosures must pass `tests/e2e/a11y.spec.ts` across desktop and 320px/390px phone viewports in both light and dark themes.

## 3. Constraints

- **Offline-first PWA:** `service-worker.config.ts` precaches all `.js` assets emitted into `build/client/assets/`. Dynamic `import()` calls for deck data modules satisfy this automatically; do not fetch JSON from external URLs or uncached public paths.
- **Strict Thai / English i18n parity:** `tests/unit/i18n.test.tsx` verifies that Thai and English starter deck catalogs have identical lengths, matching `id`s, matching note counts, and distinct localized `name`s, and that `getTutorialDeck('en').name === 'Meet Ebbflow in 5 Cards'`.
- **Existing `createDeckWithNotes` & `textToHtml` behavior:** `createDeckWithNotes` runs `textToHtml()` on `front` and `back`, converting each `\n`-delimited line into a `<p>` paragraph. Multi-line card backs (`meaning\n"Example sentence."`) work out of the box with plain text and zero raw HTML.
- **Instant catalog rendering:** `/app/starter-decks` must render deck titles, descriptions, categories, and exact note/card counts (`50 โน้ต · 50 การ์ด`) synchronously on mount without waiting for lazy deck chunks.
- **Existing tests:**
  - `tests/unit/phase1-ui.test.tsx` currently checks that `/app/starter-decks` renders 5 list items and filters to 1 item under `การแพทย์`; update this test for the expanded catalog (11 total decks, 6 under `คำศัพท์สายงาน`).
  - Existing E2E tests (`app.spec.ts`, `i18n.spec.ts`, `a11y.spec.ts`, `ux-review.spec.ts`) install the tutorial, JLPT N5, and medical decks by their existing names and button labels; keep those flows intact.
- **Repository hygiene:** Must pass `npm run check` (`format:check`, `lint`, `typecheck`, `test`) and `npm run build`. Do not touch unrelated modified files in the working tree.

## 4. Approaches Considered

### Approach 1 (Selected): One flat 50-card deck per domain (subtopics via tags) + modular lazy-loaded deck files + inline preview

- Each domain is 1 deck of 50 `basic` cards, organized internally into 5 progressive subtopics (10 cards each) via tags.
- Starter deck metadata lives in a small catalog module; the 5-card tutorial lives in its own tiny module for `DeckListPage`; each domain deck's notes live in a dedicated lazy-loaded module.
- `/app/starter-decks` adds a `คำศัพท์สายงาน` / `Work & Careers` filter and a `ดูตัวอย่างคำศัพท์` / `Preview cards` toggle showing 5 sample cards.
- **Trade-offs:** Keeps `/app` clean (1 row per installed domain), matches existing `installStarterDeck` and `alreadyAdded` behavior cleanly, keeps `/app` fast, and scales easily to future domains. Learners study all 50 cards in one deck queue (ordered from foundational to deeper subtopics, or shuffled with Ebbflow's shuffle mode) rather than having isolated subdecks per subtopic.

### Approach 2 (Rejected): Nested parent deck + 5 child subdecks per domain (`Domain::Subtopic`, 10 cards each)

- Uses Ebbflow's existing `::` deck hierarchy so installing 1 domain creates 1 parent deck and 5 child subdecks (10 cards each).
- **Trade-offs:** Lets learners immediately focus on a single 10-card subtopic without filtering by tag, but quickly crowds `/app` (3 domains = 18 deck rows) and requires multi-deck atomic installation plus complex `alreadyAdded` state tracking.

### Decision

The user chose **Approach 1** for a cleaner deck list, natural FSRS pacing (50 cards = 3 days of new cards at default 20/day), and straightforward extensibility.

## 5. Decided Design Details

### 5.1 Catalog & Categories

Update `StarterDeckCategoryId` order to:

1. `all` — `ทั้งหมด` / `All`
2. `start` — `เริ่มต้น` / `Getting started`
3. `career` — `คำศัพท์สายงาน` / `Work & Careers`
4. `languages` — `ภาษา` / `Languages`
5. `medicine` — `การแพทย์` / `Medicine`
6. `cs` — `วิทยาการคอมพิวเตอร์` / `Computer Science`

### 5.2 The 6 Domain Decks (50 Cards Each = 300 Unique Terms)

| ID                      | Thai Name                    | English Name                      | Domain Tag   | 5 Subtopic Tags (10 cards each, ordered core → deeper)              |
| ----------------------- | ---------------------------- | --------------------------------- | ------------ | ------------------------------------------------------------------- |
| `vocab-business`        | `คำศัพท์ Business และการทำงาน` | `Business & Workplace Vocabulary` | `business`   | `meeting`, `communication`, `project`, `negotiation`, `strategy`    |
| `vocab-developer`       | `คำศัพท์ Software Developer`   | `Software Developer Vocabulary`   | `developer`  | `code-review`, `architecture`, `debugging`, `devops`, `engineering` |
| `vocab-marketing`       | `คำศัพท์ Marketing & Growth`   | `Marketing & Growth Vocabulary`   | `marketing`  | `funnel`, `metrics`, `content`, `campaigns`, `branding`             |
| `vocab-product-ux`      | `คำศัพท์ Product & UX Design`  | `Product & UX Design Vocabulary`  | `product-ux` | `discovery`, `ux-ui`, `roadmap`, `delivery`, `usability`            |
| `vocab-data-analytics`  | `คำศัพท์ Data & Analytics`     | `Data & Analytics Vocabulary`     | `data`       | `metrics`, `experimentation`, `statistics`, `pipeline`, `modeling`  |
| `vocab-finance-startup` | `คำศัพท์ Finance & Startup`    | `Finance & Startup Vocabulary`    | `finance`    | `revenue`, `costs`, `metrics`, `fundraising`, `business-model`      |

### 5.3 Card Format & Content Standards

- **Note type:** `basic` (one-way: English term → meaning + example sentence). Note count = 50, card count = 50 per deck.
- **Front (identical in `th` and `en`):** `<Term> (<part of speech>)`
  - Standard parts of speech: `(n.)`, `(v.)`, `(adj.)`, `(adv.)`, `(phr.)`, `(abbr.)`.
  - Example: `Stakeholder (n.)`, `Refactor (v.)`, `Idempotent (adj.)`, `Touch base (phr.)`, `SLA (abbr.)`.
- **Back (2 lines separated by `\n`):**
  - **Thai locale (`th`):**
    - Line 1: Natural Thai workplace meaning (for abbreviations, include the English expansion before the Thai meaning, e.g. `Service Level Agreement — ข้อตกลงระดับการให้บริการ เช่น เวลาตอบสนองหรือความพร้อมใช้งาน`).
    - Line 2: One realistic workplace English example sentence enclosed in double quotes `"..."`.
  - **English locale (`en`):**
    - Line 1: Concise, clear workplace definition in English (for abbreviations, include the expansion first).
    - Line 2: The same (or equivalent) realistic workplace English example sentence enclosed in double quotes `"..."`.
- **Tags:** Exactly 2 lowercase kebab-case tags per note: `[domainTag, subtopicTag]`, e.g. `['business', 'strategy']`.
- **Ordering:** Cards inside each deck are ordered by subtopic (10 cards per subtopic, foundational first → specialist later) so sequential study ramps smoothly.
- **Global uniqueness across all 6 career decks:** All 300 normalized vocabulary terms (stripped of part-of-speech suffix, case-insensitive) must be distinct across the 6 career decks — zero duplicates within a deck or across the 6 career decks.

### 5.4 Data Architecture & Lazy Loading

1. **Split tutorial deck:** Move the 5-card tutorial definition (`getTutorialDeck`) into a lightweight module so `DeckListPage.tsx` does not pull in any other starter deck payloads.
2. **Lightweight catalog metadata:** Represent starter deck cards in the catalog as `StarterDeckMeta` (`id`, `name`, `category`, `badgeClass`, `description`, `noteCount`, `cardCount`, `subtopics` or previewable flag) for both `th` and `en`.
3. **Per-deck dynamic imports:** Store note payloads in separate modules under `src/features/decks/starter-decks/` (one module per new career deck + one module for the 4 existing non-tutorial decks). Expose an async loader `loadStarterDeckNotes(id: string, locale: Locale): Promise<readonly CreateDeckNoteInput[]>` (with simple in-memory caching) and `installStarterDeckById(meta, locale)` (preserving `installStarterDeck(template)` compatibility).
4. **Build verification:** Confirm after building that `/app` (`DeckListPage`) chunks do not embed the 300 career cards, while `build/client/sw.js` precaches all dynamically imported deck chunks.

### 5.5 Starter Decks Page UX (`/app/starter-decks`)

- Keep the existing page header, category filter pills, 2-column responsive grid, `มีในสำรับแล้ว` / `Already added` badge, and install button flow unchanged.
- Add a **`ดูตัวอย่างคำศัพท์` / `Preview cards`** toggle button inside each starter deck card (for non-tutorial decks, or all decks consistently — consistent across all non-tutorial decks or all decks; see Builder's call).
- When expanded:
  - Lazily calls `loadStarterDeckNotes(deck.id, locale)` (showing a brief loading indicator if not yet cached, and an inline error message if loading fails).
  - Displays the **first 5 notes** in a clean compact list (Front in bold + first line of Back as the meaning summary) plus a subtle caption (`ตัวอย่าง 5 จาก 50 คำ` / `Showing 5 of 50 cards`).
  - Uses proper button semantics (`aria-expanded`, `aria-controls`) and collapses cleanly on second click.
  - Note: If the user switches app language (`th` ↔ `en`) while a preview is open, the preview refreshes to show the active locale's notes.

## 6. What's Left to the Builder

- Exact badge color classes for the `career` category (must meet WCAG AA contrast in both light and dark modes, matching the visual weight of existing category badges).
- Whether the `Preview cards` toggle appears on the 5-card `tutorial` deck or only on vocabulary/study decks (either is acceptable; omitting it on `tutorial` or showing it consistently is fine as long as keyboard/a11y behavior is clean).
- Exact selection of the 300 terms (50 per domain, 10 per subtopic) adhering strictly to the card format, Thai quality, and 300-term uniqueness rules in Section 5.3.
- Exact internal TypeScript file names, helper signatures, and module caching structure under `src/features/decks/starter-decks/`.
- Exact unit and E2E test structure covering:
  - Data integrity (exact count = 50 per career deck, 10 per subtopic, zero duplicates within or across the 6 career decks, valid 2-line back with quoted example sentence, TH/EN parity).
  - UI behavior (filtering by `คำศัพท์สายงาน` / `Work & Careers`, expanding/collapsing preview, switching locale while preview is open, installing a career deck into IndexedDB and confirming 50 notes / 50 cards).
  - Existing suite compatibility (`npm run check`, `npm run build`, and Playwright E2E including `a11y`, `i18n`, and `app`).
