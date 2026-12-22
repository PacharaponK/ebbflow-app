import { index, layout, route, type RouteConfig } from '@react-router/dev/routes'

export default [
  // Public, prerendered, indexable pages (keep in sync with publicRoutes in site.config.ts).
  layout('routes/marketing-layout.tsx', [
    index('routes/home.tsx'),
    route('how-fsrs-works', 'routes/how-fsrs-works.tsx'),
    route('en', 'routes/en-home.tsx'),
    route('en/how-fsrs-works', 'routes/en-how-fsrs-works.tsx'),
    route('*', 'routes/not-found.tsx'),
  ]),
  // The app itself: prerendered deck navigation, SPA fallback for deep links, noindex.
  route('app', 'routes/app-layout.tsx', [
    index('routes/app-home.tsx'),
    route('browse', 'routes/app-browse.tsx'),
    route('starter-decks', 'routes/app-starter-decks.tsx'),
    route('import', 'routes/app-import.tsx'),
    route('stats', 'routes/app-stats.tsx'),
    route('practice', 'routes/app-practice.tsx'),
    route('exam', 'routes/app-exam.tsx'),
    route('decks/new', 'routes/app-deck-new.tsx'),
    route('decks/:deckId', 'routes/app-deck.tsx'),
    route('decks/:deckId/options', 'routes/app-deck-options.tsx'),
    route('decks/:deckId/review', 'routes/app-review.tsx'),
  ]),
] satisfies RouteConfig
