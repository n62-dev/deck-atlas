import { afterEach, describe, expect, it, vi } from 'vitest'
import madeUp from '../../tests/old-page/made-up-backup.json?raw'
import { realBackups } from '../../tests/old-page/old-page.mjs'
import { readOldBackup } from '../core/old-backup'
import { edit } from './edit'
import { importOldBackup } from './import-old'
import { at, exchange, expectOn, fileOf, phone, phones, send, shown } from './test-phones'

afterEach(() => vi.useRealTimers())

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)

// The real backups are only on Norman's computer, so CI runs this with the made-up one alone.
describe.each([{ name: 'the made-up backup', text: madeUp }, ...realBackups()])('importing $name', ({ text }) => {
  const backup = readOldBackup(text)
  const expected = { players: backup.players.toSorted(byId), decks: backup.decks.toSorted(byId) }

  it('puts every player and deck into the database as it was read', async () => {
    const db = await phone()
    const result = await importOldBackup(db, text)
    expect(result.added).toHaveLength(expected.players.length + expected.decks.length)
    expect(result).toMatchObject({ changed: [], deleted: [], conflicts: [], skipped: backup.skipped, incomplete: backup.incomplete })
    expect(await shown(db)).toEqual(expected)
  })

  it('changes nothing the second time', async () => {
    const db = await phone()
    await importOldBackup(db, text)
    const before = await fileOf(db)
    expect(await importOldBackup(db, text)).toMatchObject({ added: [], changed: [], deleted: [], conflicts: [] })
    expect(await fileOf(db)).toEqual(before)
    expect(await shown(db)).toEqual(expected)
  })

  it('gives the same on two devices, also after they share', async () => {
    const [a, b] = await phones(2)
    for (const db of [a, b]) {
      await importOldBackup(db, text)
      expect(await shown(db)).toEqual(expected)
    }
    await exchange(a, b)
    for (const db of [a, b]) {
      expect(await shown(db)).toEqual(expected)
      expect(await importOldBackup(db, text)).toMatchObject({ added: [], changed: [], conflicts: [] })
    }
    expect((await fileOf(a)).sort(byId)).toEqual((await fileOf(b)).sort(byId))
  })
})

it('refuses a backup from the future, which other phones wouldn’t accept', async () => {
  const db = await phone()
  at('20:00', '2026-10-30')
  await expect(importOldBackup(db, madeUp)).rejects.toThrow('future')
  expect(await db.changes.count()).toBe(0)
})

// Examples 15 and 16 from docs/data-and-sync.md.

it('15: importing the old backup again leaves an edit alone, and nothing is there twice', async () => {
  const [a, b] = await phones(2)
  const deck = 'old/decks//ada--engine'
  await importOldBackup(a, madeUp)
  await send(a, b)
  await edit(b, deck, { bracket: 5 })
  const before = await fileOf(b)
  expect(await importOldBackup(b, madeUp)).toMatchObject({ added: [], changed: [] })
  expect(await fileOf(b)).toEqual(before)

  await exchange(a, b)
  await expectOn([a, b], deck, { bracket: 5, conflicts: [] })
  for (const db of [a, b]) expect(await db.decks.count()).toBe(9)
})

it('16: two backups: the values from the newer one, whoever imports it', async () => {
  const backupFrom = (exported: string, bracket: number) => {
    const backup = JSON.parse(madeUp)
    backup.players.ada.decks.engine.bracket = bracket
    return JSON.stringify({ ...backup, exported })
  }
  const deck = 'old/decks//ada--engine'
  const older = backupFrom('2026-12-01T10:00:00Z', 1)
  const newer = backupFrom('2026-12-15T10:00:00Z', 4)
  at('20:00')

  const [a, b] = await phones(2)
  await importOldBackup(a, older)
  await importOldBackup(b, newer)
  await exchange(a, b)
  await expectOn([a, b], deck, { bracket: 4, conflicts: [] })

  const c = await phone()
  await importOldBackup(c, newer)
  expect(await importOldBackup(c, older)).toMatchObject({ added: [], changed: [] })
  await expectOn([c], deck, { bracket: 4, conflicts: [] })
})

it('importing a backup newer than the edits doesn’t beat them or settle their conflict', async () => {
  const [a, b] = await phones(2)
  at('20:00', '2026-12-10')
  const deck = 'old/decks//ada--engine'
  await importOldBackup(a, madeUp)
  await send(a, b)
  await edit(a, deck, { bracket: 2 })
  at('21:00', '2026-12-10')
  await edit(b, deck, { bracket: 4 })
  await exchange(a, b)
  at('20:00')
  await importOldBackup(a, JSON.stringify({ ...JSON.parse(madeUp), exported: '2026-12-15T10:00:00Z' }))
  await exchange(a, b)
  await expectOn([a, b], deck, { bracket: 4, conflicts: [['bracket', 4, 2]] })
})
