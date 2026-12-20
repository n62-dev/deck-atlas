import { defineConfig } from 'vitest/config'

// Only for the trials in this folder; `npm test` doesn't run them.
export default defineConfig({
  test: { environment: 'node', include: ['spikes/members/*.test.ts'], setupFiles: ['fake-indexeddb/auto'], testTimeout: 600_000 },
})
