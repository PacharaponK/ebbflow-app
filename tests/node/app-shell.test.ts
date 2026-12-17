import {
  APP_SHELL_ROUTES,
  parseRouteManifest,
  routeScripts,
  withModulePreloads,
} from '../../app-shell.config.ts'

const MANIFEST =
  'window.__reactRouterManifest={"entry":{"module":"/assets/entry.js"},"routes":{' +
  '"root":{"module":"/assets/root.js","imports":["/assets/react.js"]},' +
  '"routes/app-layout":{"module":"/assets/layout.js","imports":["/assets/react.js","/assets/icons.js"]},' +
  '"routes/app-home":{"module":"/assets/home.js","imports":["/assets/icons.js","/assets/dexie.js"]}' +
  '},"version":"x"};'

const PAGE =
  '<html><head><link rel="stylesheet" href="/assets/root.css"/>' +
  '<link rel="modulepreload" href="/assets/entry.js"/><link rel="modulepreload" href="/assets/react.js"/>' +
  '<script type="module">import "/assets/entry.js"</script></head><body></body></html>'

describe('app shell preloads', () => {
  it('reads the route manifest React Router writes', () => {
    expect(parseRouteManifest(MANIFEST).routes['routes/app-home']?.module).toBe(
      '/assets/home.js',
    )
  })

  it('lists each script the app shell routes need once', () => {
    expect(routeScripts(parseRouteManifest(MANIFEST), APP_SHELL_ROUTES)).toEqual([
      '/assets/layout.js',
      '/assets/react.js',
      '/assets/icons.js',
      '/assets/home.js',
      '/assets/dexie.js',
    ])
  })

  it('fails the build when a route is missing, instead of silently preloading nothing', () => {
    expect(() => routeScripts(parseRouteManifest(MANIFEST), ['routes/app-gone'])).toThrow(
      /no routes\/app-gone/,
    )
  })

  it('adds only the scripts the page does not preload yet, after the ones it does', () => {
    const page = withModulePreloads(PAGE, ['/assets/react.js', '/assets/home.js'])
    expect(page).toContain(
      '<link rel="modulepreload" href="/assets/react.js"/>' +
        '<link rel="modulepreload" href="/assets/home.js"/>' +
        '<script type="module">',
    )
    expect(page.match(/react\.js"/g)).toHaveLength(1)
  })

  it('refuses a page with no modulepreload links to follow', () => {
    expect(() => withModulePreloads('<html><head></head></html>', ['/a.js'])).toThrow(
      /no modulepreload links/,
    )
  })
})
