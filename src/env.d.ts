/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Canonical site origin, injected at build time from site.config.ts. */
  readonly SITE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
