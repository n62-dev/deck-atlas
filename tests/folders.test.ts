import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const src = fileURLToPath(new URL('../src', import.meta.url))

/** Which folders a folder may import from, besides itself (see "Structure" in PLAN.md). */
const MAY_IMPORT: Record<string, string[]> = {
  core: [],
  db: ['core'],
  sync: ['core'],
  ui: ['core'],
  'features/atlas': ['core', 'db', 'sync', 'ui'],
  'features/battlefield': ['core', 'db', 'sync', 'ui'],
  'features/chronicle': ['core', 'db', 'sync', 'ui'],
  'features/settings': ['core', 'db', 'sync', 'ui'],
}

function folderOf(path: string): string {
  const parts = relative(src, path).split('/')
  return parts[0] === 'features' ? parts.slice(0, 2).join('/') : parts[0]
}

function problemsIn(file: string, code: string): string[] {
  const folder = folderOf(file)
  const allowed = MAY_IMPORT[folder]
  if (!allowed) return [`${folder} is not a folder from the plan`]

  const imports = Array.from(code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g), match => match[1])
  return imports.flatMap(target => {
    if (!target.startsWith('.')) {
      if (folder === 'core') return [`core imports the package ${target}`]
      return target === 'dexie' && folder !== 'db' ? [`${folder} imports dexie`] : []
    }
    const path = resolve(dirname(file), target)
    if (relative(src, path).startsWith('..')) return folder === 'core' ? [`core imports ${target}`] : []
    const other = folderOf(path)
    return other === folder || allowed.includes(other) ? [] : [`${folder} imports ${other}`]
  })
}

describe('folder rules', () => {
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(file => file.includes('/') && /\.(ts|svelte)$/.test(file) && !file.endsWith('.test.ts'))

  it.each(files)('%s imports only what its folder may', file => {
    const path = join(src, file)
    expect(problemsIn(path, readFileSync(path, 'utf8'))).toEqual([])
  })

  it('notices broken rules', () => {
    const check = (file: string, code: string) => problemsIn(join(src, file), code)

    expect(check('core/a.ts', "import { x } from '../db/storage'")).toEqual(['core imports db'])
    expect(check('core/a.ts', "import 'svelte'")).toEqual(['core imports the package svelte'])
    expect(check('features/atlas/A.svelte', "import B from '../battlefield/B.svelte'")).toEqual([
      'features/atlas imports features/battlefield',
    ])
    expect(check('sync/a.ts', "const d = await import('dexie')")).toEqual(['sync imports dexie'])
    expect(check('lib/a.ts', '')).toEqual(['lib is not a folder from the plan'])
  })
})
