import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { offline } from './offline/vite-plugin.ts'

// https://vite.dev/config/
export default defineConfig({
  // Relative paths, so the app works at any address, also in a subfolder.
  base: './',
  plugins: [svelte(), tailwindcss(), offline()],
  // The commit, for the connection log (src/sync/log.ts). GitHub sets GITHUB_SHA when it builds.
  define: { __BUILD__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'local') },
  test: {
    environment: 'node',
    // The group's time zone, also in CI (UTC), so that days with a change of the clocks are tested.
    env: { TZ: 'Europe/Berlin' },
    // Node has no IndexedDB. Loaded first, because Dexie looks for it when it is imported.
    setupFiles: ['fake-indexeddb/auto'],
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tools/**/*.test.ts'],
  },
})
