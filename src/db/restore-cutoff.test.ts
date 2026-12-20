import { expect, it } from 'vitest'
import { bodyOf, nextList, readList } from '../crypto/list'
import { sent } from '../crypto/made-up-list'
import { freshStart } from './fresh-start'
import { readRecords, takeEditsChecked, takeList } from './members-store'
import { aMembersGroup, at, NOW, RESULT } from './members-test-group'
import { takeSnapshot } from './snapshots'

// Norman, 2026-12-20: a restore from a snapshot sets a cutoff; an edit dated before it that isn't kept doesn't count. The replay's side is in
// src/core/replay-cutoff.test.ts; here it is the database's: what the Fresh start writes, what is stored, what a later list may do.

/** Ada (admin), Ben and Cleo: Ben has a deck; a snapshot of that; then a late edit of Ben's deck that the restore will undo. */
async function setup() {
  const s = await aMembersGroup()
  await s.addCleo()
  await s.take([await s.makePlayer(s.g.ben, 'Ben'), await s.makeDeck(s.g.ben), await s.makePlayer(s.g.ada, 'Ada')])
  expect(await takeSnapshot(s.db, at(10))).toBe(true)
  const [snapshot] = await s.db.snapshots.toArray()
  return { ...s, snapshot }
}
const sign = async (g: Awaited<ReturnType<typeof aMembersGroup>>['g'], body: object) => sent(await g.signAsAdmin(body as never))
const label = async (db: Parameters<typeof readRecords>[0], deck: string) => (await readRecords(db, 'decks')).find(({ id }) => id === deck)?.label

it('a restore from a snapshot sets the cutoff to the admin’s now, and a removal or today’s Fresh start carries it and leaves none where there was none', async () => {
  const { g, db, snapshot, takeNext } = await setup()
  const today = (await freshStart(db, {}, NOW))!
  expect('cutoff' in today.body).toBe(false)
  const removal = (await freshStart(db, { remove: [g.cleo.id] }, NOW))!
  expect('cutoff' in removal.body).toBe(false)

  const restore = (await freshStart(db, { snapshot: snapshot.at }, NOW))!
  expect(restore.body.cutoff).toBe(NOW)
  expect((await takeList(db, await sign(g, restore.body), NOW))!.cutoff).toBe(NOW)

  const [later, removed] = [await freshStart(db, {}, NOW + 5000), await freshStart(db, { remove: [g.cleo.id] }, NOW + 5000)]
  expect([later!.body.cutoff, removed!.body.cutoff]).toEqual([NOW, NOW])
  // It only grows: a second restore a minute later sets the later time.
  expect((await freshStart(db, { snapshot: snapshot.at }, NOW + 60_000))!.body.cutoff).toBe(NOW + 60_000)
  expect((await takeNext({}))!.cutoff).toBe(NOW)
  expect((await db.list.get('current'))!.list.cutoff).toBe(NOW)
})

it('stores an edit made after the cutoff and skips one made before it that isn’t kept, however it arrives', async () => {
  const { g, db, snapshot, change, deck, take } = await setup()
  const lateEdit = await change(g.ben, deck(g.ben), at(30), { label: 'Late' })
  await takeList(db, await sign(g, (await freshStart(db, { snapshot: snapshot.at }, at(100)))!.body), NOW)
  expect((await db.list.get('current'))!.list.cutoff).toBe(at(100))

  const [before, after] = [await change(g.ben, deck(g.ben), at(99), { label: 'Before' }), await change(g.ben, deck(g.ben), at(100), { label: 'After' })]
  expect(await take([lateEdit, before])).toBe(0)
  expect(await db.edits.count()).toBe(3)
  expect(await label(db, deck(g.ben))).toBe('Tide')
  expect(await take([after])).toBe(1)
  expect(await label(db, deck(g.ben))).toBe('After')
  // What the snapshot kept is exempt: the deck's own first edit is dated before the cutoff, is in `kept` and is stored again, without a signature.
  const kept = (await db.list.get('current'))!.list.kept
  expect(kept).toContain((await db.edits.where('record').equals(deck(g.ben)).filter(row => row.create === true).first())!.id)
})

it('keeps the cutoff through the lists that follow, and refuses a list that lowers or drops it', async () => {
  const { g, db, snapshot, takeNext } = await setup()
  const first = (await db.list.get('current'))!.list
  await takeList(db, await sign(g, (await freshStart(db, { snapshot: snapshot.at }, at(100)))!.body), NOW)
  const current = bodyOf((await db.list.get('current'))!.list)
  expect(current.cutoff).toBe(at(100))
  expect((await takeNext({ phones: current.phones.filter(({ id }) => id !== g.cleo.id) }))!.cutoff).toBe(at(100))

  const body = bodyOf((await db.list.get('current'))!.list)
  expect(await takeList(db, await sign(g, nextList(body, { cutoff: at(50) })), NOW)).toBeNull()
  const { cutoff: _, ...without } = nextList(body, {})
  expect(await takeList(db, await sign(g, without), NOW)).toBeNull()
  expect((await takeList(db, await sign(g, nextList(body, { cutoff: at(200) })), NOW))!.cutoff).toBe(at(200))
  expect(first.cutoff).toBeUndefined()
})

it('a list without a cutoff has no `cutoff` key and the same hash as before the field existed, and a cutoff that is not a whole number is refused', async () => {
  const { g, first } = await aMembersGroup()
  expect('cutoff' in first).toBe(false)
  expect(JSON.stringify(first)).not.toContain('cutoff')
  const signed = sent(await g.signAsAdmin(nextList(bodyOf(first), { cutoff: 5 }))) as Record<string, unknown>
  expect((await readList(signed))!.cutoff).toBe(5)
  for (const bad of [-1, 'soon', 1.5, null, Infinity, 2 ** 60]) expect(await readList({ ...signed, cutoff: bad })).toBeNull()
})

it('the cap: a listed phone gets only so many signed edits in, the rest is counted as capped, edits already held and vouched ones always get in', async () => {
  const { g, db, make, makeDeck } = await setup()
  const games = await Promise.all([1, 2, 3, 4, 5].map(n => make(g.ben, 'games', n, at(40 + n), { result: RESULT, playedAt: at(40 + n), note: `n${n}` })))
  expect(await db.edits.where('signer').equals(g.ben.id).count()).toBe(2)
  const result = await takeEditsChecked(db, games, NOW, 4)
  // Ben holds two already, so room for two more.
  expect(result).toMatchObject({ stored: 2, capped: 3 })
  expect(await db.edits.where('signer').equals(g.ben.id).count()).toBe(4)
  // The same again: nothing new; stored ones count as stored, the rest as capped. Another phone has its own room.
  expect(await takeEditsChecked(db, games, NOW, 4)).toMatchObject({ stored: 2, capped: 3 })
  expect(await takeEditsChecked(db, [await makeDeck(g.ada)], NOW, 4)).toMatchObject({ stored: 1, capped: 0 })
})

it('counts a wrong signature from a listed phone as forged, and an unknown signer or a made-up edit as nothing', async () => {
  const { g, db, makePlayer, makeDeck } = await setup()
  const good = await makeDeck(g.cleo)
  const forged = { ...(await makePlayer(g.cleo, 'Cleo')), fields: { name: 'Not Cleo' } }
  const result = await takeEditsChecked(db, [good, forged, { ...good, fields: { ...good.fields, label: 'x' } }, null, 3, {}], NOW)
  expect(result).toMatchObject({ stored: 1, forged: 2, capped: 0 })
  const unknown = await takeEditsChecked(db, [{ ...good, signer: 'not-listed' }], NOW)
  expect(unknown).toMatchObject({ stored: 0, forged: 0 })
})
