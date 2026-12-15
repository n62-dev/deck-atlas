import { afterEach, describe, expect, it, vi } from 'vitest'
import madeUp from '../../tests/old-page/made-up-backup.json?raw'
import { realBackups } from '../../tests/old-page/old-page.mjs'
import { readOldBackup } from '../core/old-backup'
import { importOldBackup } from './import-old'
import { at, exchange, fileOf, phone, phones, shown } from './test-phones'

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
