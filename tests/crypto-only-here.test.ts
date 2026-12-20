import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const src = fileURLToPath(new URL('../src', import.meta.url))

/** Still on their own, until M5 moves them into `src/crypto/`. */
const NOT_YET = ['sync/group-key.ts', 'sync/file.ts']

it('keeps every call of crypto.subtle in src/crypto/', () => {
  const outside = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(file => /\.(ts|svelte)$/.test(file) && !file.endsWith('.test.ts') && !file.startsWith('crypto/') && !NOT_YET.includes(file))
    .filter(file => /\bsubtle\b/.test(readFileSync(join(src, file), 'utf8')))
  expect(outside).toEqual([])
})

it('has no use of crypto.subtle left in the files that are still allowed it, so the list shrinks', () => {
  for (const file of NOT_YET) expect(readFileSync(join(src, file), 'utf8')).toMatch(/\bsubtle\b/)
})
