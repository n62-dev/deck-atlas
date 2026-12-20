import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const src = fileURLToPath(new URL('../src', import.meta.url))

const FEATURES = ['features/atlas', 'features/battlefield', 'features/chronicle', 'features/settings']

/** Which folders a folder may import from, besides itself (see "Structure" in PLAN.md). The files directly in `src/` put the app together. */
const MAY_IMPORT: Record<string, string[]> = {
  src: ['core', 'crypto', 'db', 'sync', 'ui', 'members', ...FEATURES],
  // The glue between the database and the line (`src/members-*.ts`): what the screens of Settings call to start, join, add a device and share. It is the one place that
  // hands the database's functions to `sync` and the line's events to the screens.
  members: ['core', 'crypto', 'db', 'sync'],
  core: [],
  crypto: [],
  db: ['core', 'crypto'],
  // sync may use crypto for types and for what it checks on the way (the user ids of the list, the joining codes, the room's name); it never reaches storage: the
  // database's functions are handed to it as handlers (src/members-link.ts puts them together).
  sync: ['core', 'crypto'],
  ui: ['core'],
  'features/atlas': ['core', 'db', 'sync', 'ui'],
  'features/battlefield': ['core', 'db', 'sync', 'ui'],
  'features/chronicle': ['core', 'db', 'sync', 'ui'],
  'features/settings': ['core', 'db', 'sync', 'ui', 'members'],
}

function folderOf(path: string): string {
  const parts = relative(src, path).split('/')
  if (parts.length === 1) return /^members-/.test(parts[0]) ? 'members' : 'src'
  return parts[0] === 'features' ? parts.slice(0, 2).join('/') : parts[0]
}

function problemsIn(file: string, code: string): string[] {
  const folder = folderOf(file)
  const allowed = MAY_IMPORT[folder]
  if (!allowed) return [`${folder} is not a folder from the plan`]

  // Screens and shared parts hand the database to `db`'s functions, and never read or write it themselves.
  const direct = folder === 'ui' || folder.startsWith('features/')
    ? Array.from(code.matchAll(/\bdb\.(\w+)/g), match => `${folder} uses the database directly: db.${match[1]}`)
    : []
  const imports = Array.from(code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/g), match => match[1])
  return [...direct, ...imports.flatMap(target => {
    if (!target.startsWith('.')) {
      if (folder === 'core') return [`core imports the package ${target}`]
      return target === 'dexie' && folder !== 'db' ? [`${folder} imports dexie`] : []
    }
    const path = resolve(dirname(file), target)
    if (relative(src, path).startsWith('..')) return folder === 'core' ? [`core imports ${target}`] : []
    const other = folderOf(path)
    return other === folder || allowed.includes(other) ? [] : [`${folder} imports ${other}`]
  })]
}

describe('folder rules', () => {
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter(file => /\.(ts|svelte)$/.test(file) && !file.endsWith('.test.ts'))

  it.each(files)('%s imports only what its folder may', file => {
    const path = join(src, file)
    expect(problemsIn(path, readFileSync(path, 'utf8'))).toEqual([])
  })

  // "Split a file before it passes about 300 lines" (PLAN.md). Tests may be longer.
  it('has no file over 300 lines', () => {
    const long = files.filter(file => readFileSync(join(src, file), 'utf8').split('\n').length - 1 > 300)
    expect(long).toEqual([])
  })

  it('notices broken rules', () => {
    const check = (file: string, code: string) => problemsIn(join(src, file), code)

    expect(check('core/a.ts', "import { x } from '../db/storage'")).toEqual(['core imports db'])
    expect(check('core/a.ts', "import 'svelte'")).toEqual(['core imports the package svelte'])
    expect(check('features/atlas/A.svelte', "import B from '../battlefield/B.svelte'")).toEqual([
      'features/atlas imports features/battlefield',
    ])
    expect(check('sync/a.ts', "const d = await import('dexie')")).toEqual(['sync imports dexie'])
    expect(check('sync/a.ts', "import { freshStart } from '../db/fresh-start'")).toEqual(['sync imports db'])
    expect(check('sync/a.ts', "import { lock } from '../crypto/secret'")).toEqual([])
    expect(check('crypto/a.ts', "import { x } from '../sync/file'")).toEqual(['crypto imports sync'])
    expect(check('lib/a.ts', '')).toEqual(['lib is not a folder from the plan'])
    expect(check('App.svelte', "import Atlas from './features/atlas/Atlas.svelte'")).toEqual([])
    expect(check('nearby.svelte.ts', "import Dexie from 'dexie'")).toEqual(['src imports dexie'])
    expect(check('features/atlas/A.svelte', 'await db.decks.put(deck)')).toEqual(['features/atlas uses the database directly: db.decks'])
    expect(check('ui/a.ts', 'db.transaction("rw", db.tables, f)')).toEqual(['ui uses the database directly: db.transaction', 'ui uses the database directly: db.tables'])
    expect(check('features/atlas/A.svelte', 'saveDeck(db, deck)')).toEqual([])
    expect(check('features/settings/A.svelte', "import { startNew } from '../../members-start'")).toEqual([])
    expect(check('features/atlas/A.svelte', "import { startNew } from '../../members-start'")).toEqual(['features/atlas imports members'])
    expect(check('members-start.ts', "import { x } from './features/settings/A.svelte'")).toEqual(['members imports features/settings'])
  })
})
