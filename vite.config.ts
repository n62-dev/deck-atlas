import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { offline } from './offline/vite-plugin.ts'

// https://vite.dev/config/
export default defineConfig({
  // Relative paths, so the app works at any address, also in a subfolder.
  base: './',
  plugins: [svelte(), tailwindcss(), offline()],
  test: {
    environment: 'node',
    // Node has no IndexedDB. Loaded first, because Dexie looks for it when it is imported.
    setupFiles: ['fake-indexeddb/auto'],
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tools/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/{core,db}/*.ts', 'src/features/battlefield/scryfall.ts'],
      reporter: ['text', 'html'],
      thresholds: {
        statements: 75,
        branches: 60,
        functions: 85,
        lines: 85,
      },
    },
  },
})
