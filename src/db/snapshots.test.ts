import { expect, it } from 'vitest'
import { MembersDatabase } from './members-database'
import { aMembersGroup, at } from './members-test-group'
import { KEEP_SNAPSHOTS, listSnapshots, SNAPSHOT_EVERY, takeSnapshot } from './snapshots'

it('takes a snapshot of the edits that counted, once a week, and not without a list', async () => {
  const { g, db, makePlayer, makeDeck, change, take, deck } = await aMembersGroup()
  expect(await takeSnapshot(new MembersDatabase(crypto.randomUUID()), 1)).toBe(false)
  await take([await makePlayer(g.ben, 'Ben'), await makeDeck(g.ben), await change(g.ben, deck(g.ben), at(3), { label: 'Eel' }), await change(g.ben, deck(g.ben), at(4), { label: 'Fox' })])
  const start = at(100)
  expect(await takeSnapshot(db, start)).toBe(true)
  expect(await takeSnapshot(db, start + SNAPSHOT_EVERY - 1)).toBe(false)
  expect(await takeSnapshot(db, start - 1)).toBe(false)
  expect(await takeSnapshot(db, start + SNAPSHOT_EVERY)).toBe(true)
  const [snapshot] = await db.snapshots.toArray()
  // The player, the deck's first edit and the last label: the overridden 'Eel' edit isn't in it.
  expect(snapshot.ids).toHaveLength(3)
  expect(snapshot.ids).toEqual([...snapshot.ids].sort())
  expect((await listSnapshots(db)).map(({ at }) => at)).toEqual([start + SNAPSHOT_EVERY, start])
})

it('keeps the newest 26, about six months', async () => {
  const { db } = await aMembersGroup()
  for (let week = 0; week < KEEP_SNAPSHOTS + 4; week++) expect(await takeSnapshot(db, at(0) + week * SNAPSHOT_EVERY)).toBe(true)
  const all = await listSnapshots(db)
  expect(all).toHaveLength(KEEP_SNAPSHOTS)
  expect(all[0].at).toBe(at(0) + (KEEP_SNAPSHOTS + 3) * SNAPSHOT_EVERY)
  expect(all[KEEP_SNAPSHOTS - 1].at).toBe(at(0) + 4 * SNAPSHOT_EVERY)
})

it('is not held back for years by a snapshot taken with a clock set far ahead', async () => {
  const { db } = await aMembersGroup()
  const year = 365 * 24 * 60 * 60 * 1000
  expect(await takeSnapshot(db, at(0) + year)).toBe(true)
  expect(await takeSnapshot(db, at(0))).toBe(true)
  expect((await listSnapshots(db)).map(({ at }) => at)).toEqual([at(0)])
})
