import { fileURLToPath, URL } from 'node:url'
import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { resolveSiteUrl } from './site.config.ts'

/**
 * Training FSRS needs a page isolated from other sites, as vercel.json makes /app. React
 * Router serves the dev pages itself, past Vite's `server.headers`, so every response gets
 * the headers here.
 */
const isolationHeaders: Plugin = {
  name: 'ebbflow:isolation-headers',
  configureServer(server) {
    server.middlewares.use((_request, response, next) => {
      response.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
      response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
      next()
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [isolationHeaders, tailwindcss(), reactRouter()],
  // The Anki import worker loads sql.js and the scheduler as ES modules.
  worker: { format: 'es' },
  // fsrs-browser finds its WebAssembly and starts its helper threads by URLs relative to
  // its own files, which pre-bundling would move.
  optimizeDeps: { exclude: ['fsrs-browser'] },
  define: {
    'import.meta.env.SITE_URL': JSON.stringify(resolveSiteUrl()),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
