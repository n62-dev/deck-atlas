import { expect, it } from 'vitest'
import { readStartingFile, STARTING_FORMAT } from '../core/starting-file'
import { nextList } from '../crypto/list'
import { sent } from '../crypto/made-up-list'
import { freshStart } from './fresh-start'
import { MembersDatabase } from './members-database'
import { firstList, readRecords, replayEdits, storedEdits, takeEdits, takeList } from './members-store'
import { aMembersGroup, at, NOW, RESULT } from './members-test-group'
import { startingEdits } from './starting-edits'
import { takeSnapshot } from './snapshots'

const sign = async (g: Awaited<ReturnType<typeof aMembersGroup>>['g'], body: object) => sent(await g.signAsAdmin(body as never))

/** Ada (admin), Ben and Cleo are on the list; Ben made a player, a deck (changed twice) and a game; Cleo and Ada made players and decks. */
async function setup() {
  const s = await aMembersGroup()
  const { g, make, makePlayer, makeDeck, change, addCleo, take, deck, player } = s
  await addCleo()
  const edits = [
    await makePlayer(g.ben, 'Ben'), await makeDeck(g.ben), await change(g.ben, deck(g.ben), at(3), { label: 'Eel' }), await change(g.ben, deck(g.ben), at(4), { label: 'Fox' }),
    await make(g.ben, 'games', 1, at(5), { result: RESULT, playedAt: at(5), note: 'Ben won' }),
    await makePlayer(g.ada, 'Ada'), await makeDeck(g.ada), await makePlayer(g.cleo, 'Cleo'), await makeDeck(g.cleo),
  ]
  expect(await take(edits)).toBe(edits.length)
  return { ...s, edits, player, deck }
}

it('removal is a Fresh start of today: the removed phone\'s player, deck and game stay, its other edits go, and the signatures of what is kept go', async () => {
  const { g, db, deck, edits, take, change } = await setup()
  const before = Object.fromEntries((await readRecords(db)).map(row => [row.id, row]))
  const start = (await freshStart(db, { remove: [g.ben.id] }, NOW))!
  expect(start.changed).toEqual([])
  expect(start.body.removed.map(({ id }) => id)).toEqual([g.ben.id])
  expect(start.body.phones.map(({ id }) => id)).not.toContain(g.ben.id)
  const list = (await takeList(db, await sign(g, start.body), NOW))!
  expect(list.removed).toEqual([{ id: g.ben.id, name: expect.any(String), at: expect.any(Number), keys: g.ben.entry.keys, player: g.ben.entry.player }])

  expect(Object.fromEntries((await readRecords(db)).map(row => [row.id, row]))).toEqual(before)
  expect(await db.edits.count()).toBe(edits.length - 1)
  const rows = await storedEdits(db)
  // The label edit that was overridden is gone (not kept, its signer was removed); what is kept has no signature, but the remaining phones' edits that count are kept too.
  expect(rows.some(edit => edit.fields.label === 'Eel')).toBe(false)
  expect(rows.some(edit => edit.fields.label === 'Fox')).toBe(true)
  expect(rows.every(edit => edit.signature === undefined)).toBe(true)
  // An edit Ben signs later is not stored (no waiting edits, review F1), though his keys are in the list.
  expect(await take([await change(g.ben, deck(g.ben), at(900), { label: 'Late' })])).toBe(0)
  // Sent again by another phone: what the admin kept is taken again, the overridden label edit is not, since only the admin's `kept` would have vouched for it.
  expect(await take(edits)).toBe(edits.length - 1)
  expect(await db.edits.count()).toBe(edits.length - 1)
  expect((await readRecords(db, 'decks')).find(({ id }) => id === deck(g.ben))!.label).toBe('Fox')
})

it('Norman, 2026-12-20: the admin deletes the removed friend\'s deck for good, a member can\'t, and neither can the admin delete a member\'s', async () => {
  const { g, db, deck, change, take } = await setup()
  const start = (await freshStart(db, { remove: [g.ben.id] }, NOW))!
  await takeList(db, await sign(g, start.body), NOW)
  const decks = async () => Object.fromEntries((await readRecords(db, 'decks')).map(row => [row.id, row]))

  // Cleo's edit is signed by a listed phone, so it is stored; the replay does not count it. Ben's is not stored: he is not listed.
  expect(await take([await change(g.cleo, deck(g.ben), at(950), { goneAt: at(950) }), await change(g.ben, deck(g.ben), at(951), { goneAt: at(951) })])).toBe(1)
  expect((await decks())[deck(g.ben)].goneAt).toBeNull()
  expect(await take([await change(g.cleo, deck(g.ben), at(952), { deletedAt: at(952) })])).toBe(1)
  expect((await decks())[deck(g.ben)]).toMatchObject({ goneAt: null, deletedAt: at(952) })
  // The admin may not delete for good the deck of a member who has a phone: stored, and not counted.
  expect(await take([await change(g.ada, deck(g.cleo), at(953), { goneAt: at(953) })])).toBe(1)
  expect((await decks())[deck(g.cleo)].goneAt).toBeNull()
  expect(await take([await change(g.ada, deck(g.ben), at(954), { goneAt: at(954) })])).toBe(1)
  expect((await decks())[deck(g.ben)].goneAt).toBe(at(954))
})

it('a Fresh start from a snapshot undoes what came after, shows what would change, and says what the phone no longer holds', async () => {
  const { g, db, deck, change, take } = await setup()
  expect(await takeSnapshot(db, at(10))).toBe(true)
  const [snapshot] = await db.snapshots.toArray()
  const labelEdit = await change(g.ben, deck(g.ben), at(20), { label: 'Bad data' })
  await take([labelEdit, await change(g.ada, deck(g.ada), at(21), { label: 'Ada was here' })])
  expect((await readRecords(db, 'decks')).find(({ id }) => id === deck(g.ben))!.label).toBe('Bad data')

  const start = (await freshStart(db, { snapshot: snapshot.at }, NOW))!
  expect(start.missing).toBe(0)
  expect(start.changed.sort()).toEqual([deck(g.ada), deck(g.ben)].sort())
  // The two later edits, and Ben's older 'Eel', which the snapshot doesn't name either (every held edit that is not kept and whose signer stays is dropped).
  expect(start.body.dropped).toHaveLength(3)
  expect(start.body.kept.sort()).toEqual([...snapshot.ids].sort())
  expect((await readRecords(db, 'decks')).find(({ id }) => id === deck(g.ben))!.label).toBe('Bad data')
  await takeList(db, await sign(g, start.body), NOW)
  const decks = await readRecords(db, 'decks')
  expect(decks.find(({ id }) => id === deck(g.ben))!.label).toBe('Fox')
  expect(decks.find(({ id }) => id === deck(g.ada))!.label).toBe('Tide')
  // The undone edits are gone and can't come back from any phone.
  expect(await db.edits.count()).toBe(snapshot.ids.length)
  expect(await take([labelEdit])).toBe(0)
})

it('a snapshot from before a removal restores only what is still held, and says how much is missing', async () => {
  const { g, db } = await setup()
  await takeSnapshot(db, at(10))
  const [snapshot] = await db.snapshots.toArray()
  const removal = (await freshStart(db, { remove: [g.ben.id] }, NOW))!
  await takeList(db, await sign(g, removal.body), NOW)
  const start = (await freshStart(db, { snapshot: snapshot.at }, NOW))!
  // Snapshots hold only the edits that counted, so a removal that keeps what counts loses nothing that the snapshot names...
  expect(start.missing).toBe(0)
  expect(start.body.kept.sort()).toEqual([...snapshot.ids].sort())
  // ...but a snapshot that names an edit that is gone says so.
  await db.snapshots.put({ at: at(5), ids: [...snapshot.ids, 'gone-edit-1', 'gone-edit-2'] })
  expect((await freshStart(db, { snapshot: at(5) }, NOW))!.missing).toBe(2)
  expect(await freshStart(db, { snapshot: 12345 }, NOW)).toBeNull()
})

it('refuses to remove the admin\'s phone, and makes a Fresh start of today\'s data without removing anyone', async () => {
  const { g, db } = await setup()
  expect(await freshStart(db, { remove: [g.ada.id] }, NOW)).toBeNull()
  expect(await freshStart(new MembersDatabase(crypto.randomUUID()), {}, NOW)).toBeNull()
  const start = (await freshStart(db, {}, NOW))!
  expect(start.body.removed).toEqual([])
  expect(start.body.version).toBe(3)
  expect(start.body.kept).toHaveLength((await replayEdits(db)).length - 1)
  // The kept set is what counts: Ben's overridden 'Eel' edit is left out of it, and every signature is dropped by the new list.
  await takeList(db, await sign(g, start.body), NOW)
  expect((await storedEdits(db)).filter(edit => edit.signature === undefined)).toHaveLength(start.body.kept.length)
})

it('starts a group from a starting file: one edit by "the start" for each record, vouched for by the first list, the same records on every phone', async () => {
  const { g } = await aMembersGroup()
  const file = readStartingFile({
    format: STARTING_FORMAT, suite: 1,
    records: [
      { id: 'players/old-ada', time: NOW - 50, fields: { name: 'Ada' } },
      { id: 'players/old-ben', time: NOW - 40, fields: { name: 'Ben', mergedInto: 'players/old-ada' } },
      { id: 'decks/old-1', time: NOW - 30, fields: { player: 'players/old-ben', commander: 'Made-up Commander', deletedAt: NOW - 20 } },
      { id: 'games/old-1', time: NOW - 10, fields: { result: { ...RESULT, seats: [0, 1].map(side => ({ player: 'players/old-ada', deck: 'decks/old-1', side })) }, playedAt: NOW - 11 } },
      { id: 'group/this', time: NOW - 5, fields: { name: 'Table' } },
    ],
  }, NOW)!
  expect(file).not.toBeNull()
  const made = (await startingEdits(file, g.body.group))!
  expect(made.kept).toHaveLength(5)
  expect(made.edits.every(edit => edit.signature === undefined && edit.signer === 'start')).toBe(true)
  expect(await startingEdits({ ...file, suite: 99 }, g.body.group)).toBeNull()

  const list = await sign(g, nextList({ ...g.body, version: 0 }, { kept: made.kept }))
  const [a, b] = [new MembersDatabase(crypto.randomUUID()), new MembersDatabase(crypto.randomUUID())]
  for (const db of [a, b]) {
    expect(await firstList(db, list, NOW)).not.toBeNull()
    expect(await takeEdits(db, sent(made.edits) as never[], NOW)).toBe(5)
  }
  const records = (await readRecords(a)).map(({ id, kind, ...rest }) => ({ id, kind, ...rest }))
  expect(records).toHaveLength(5)
  expect(records.find(({ id }) => id === 'decks/old-1')).toMatchObject({ player: 'players/old-ben', deletedAt: NOW - 20, goneAt: null })
  expect(records.find(({ id }) => id === 'players/old-ben')).toMatchObject({ mergedInto: 'players/old-ada' })
  expect(await readRecords(b)).toEqual(await readRecords(a))
  expect(await storedEdits(a)).toEqual(await storedEdits(b))
  // The same edits sent again, or an edit by "the start" that the list doesn't name, change nothing.
  expect(await takeEdits(a, [{ ...made.edits[0], record: 'players/extra', fields: { name: 'x' } }], NOW)).toBe(0)
  expect(await a.edits.count()).toBe(5)
})
