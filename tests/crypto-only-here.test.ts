import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const src = fileURLToPath(new URL('../src', import.meta.url))

it('keeps every call of crypto.subtle in src/crypto/', () => {
  const outside = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(file => /\.(ts|svelte)$/.test(file) && !file.endsWith('.test.ts') && !file.startsWith('crypto/'))
    .filter(file => /\bsubtle\b/.test(readFileSync(join(src, file), 'utf8')))
  expect(outside).toEqual([])
})
