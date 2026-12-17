# Ebbflow

An FSRS-based spaced repetition web app for long-term retention: decks, cards, review
sessions, statistics and import/export, offline-first in the browser.

See [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) for the roadmap and
[`docs/PROJECT_OVERVIEW.md`](./docs/PROJECT_OVERVIEW.md) for a guide to the code as it is now.
Theme colours and fonts live in [`src/index.css`](./src/index.css).

For optional cross-device sync, follow the [Docker Compose setup](server/README.md).
The self-hosted build supports email magic links, Google and GitHub. The static build works offline without an account.

## Stack

React 19 · TypeScript 7 · Vite 8 · React Router 8 (framework mode, static) · Tailwind CSS 4 +
shadcn/ui · Dexie (IndexedDB) · ts-fsrs 6 · Zustand · Vitest + Testing Library · oxlint +
Prettier

## Getting started

Requires Node 24+ (see `.nvmrc`). With fnm: `fnm use` in the project folder.

```sh
npm install
npm run dev
```

## Scripts

| Script             | What it does                                                    |
| ------------------ | --------------------------------------------------------------- |
| `npm run dev`      | Start the dev server                                            |
| `npm run build`    | Typecheck, then build and prerender to `build/client/`          |
| `npm run preview`  | Serve the build exactly as Vercel will (rewrites, headers, 404) |
| `npm run check`    | Format check, lint, typecheck and unit tests                    |
| `npm run lint`     | oxlint (warnings fail the run)                                  |
| `npm run format`   | Format everything with Prettier                                 |
| `npm test`         | Unit and component tests (Vitest, jsdom)                        |
| `npm run test:e2e` | Browser tests (Playwright, Chromium) against the built site     |
| `npm run images`   | Regenerate social preview images and app icons into `public/`   |

## Project layout

```
site.config.ts          canonical URL + list of public (prerendered, indexed) pages
react-router.config.ts  prerendering; writes sitemap.xml, robots.txt and 404.html
vercel.json             hosting: SPA fallback for app deep links, headers, no trailing slashes
scripts/                preview server (mirrors vercel.json), image generator
src/
  root.tsx              the HTML document: fonts, icons, error boundary
  routes.ts             route table
  routes/               thin route modules that render features
  features/             one folder per feature (marketing, app-shell, decks, review, …)
  components/           shared UI (shadcn/ui lives in components/ui)
  lib/                  utilities, site constants, structured data
tests/
  unit/  node/          Vitest tests
```

## SEO

Public pages (`/`, `/how-fsrs-works`) are prerendered to static HTML with full metadata; the app
under `/app` is a client-rendered SPA marked `noindex`. Details and the checklist for adding a
public page are in [`IMPLEMENTATION_PLAN.md` §9.1](./IMPLEMENTATION_PLAN.md).

- **Canonical URL:** set `SITE_URL` (e.g. `https://ebbflow.app`) in Vercel once you have a
  custom domain. Until then Vercel's production domain is used automatically.
- **After deploying:** submit `https://<your-domain>/sitemap.xml` in Google Search Console and
  Bing Webmaster Tools, and check link previews with a social card validator.

## Branching

- `main` is always deployable; every push to it deploys to production.
- Work happens on short-lived branches (`feat/…`, `fix/…`, `chore/…`) merged via pull
  request once CI is green.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/).
