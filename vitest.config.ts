import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts: the React Router plugin is for app builds, not unit tests.
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.SITE_URL': JSON.stringify('https://ebbflow.test'),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: [
      'tests/unit/**/*.test.{ts,tsx}',
      'tests/node/**/*.test.ts',
      'src/**/*.test.{ts,tsx}',
    ],
    benchmark: {
      include: ['tests/bench/**/*.bench.ts'],
      // Known, and noted in the benchmark file: the times are for comparing changes.
      suppressExportGetterWarnings: true,
    },
  },
})
