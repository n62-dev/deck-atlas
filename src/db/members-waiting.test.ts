import { expect, it } from 'vitest'
import { readWaiting } from './admin-panel'
import { freshStart } from './fresh-start'
import { readRecords, storedEdits, takeEditsChecked, takeList } from './members-store'
import { aMembersGroup, at, NOW } from './members-test-group'
import { takeSnapshot } from './snapshots'
import { sent } from '../crypto/made-up-list'
import { nextList, bodyOf } from '../crypto/list'

/**
 * Waiting edits (docs/members-design.md section 4): what a removed device signed that the admin neither kept nor dropped is stored with its signature, counts for nothing,
 * and is passed on, until the admin adds it to `kept` or drops it. Made-up phones only.
 */

const sign = async (g: Awaited<ReturnType<typeof aMembersGroup>>['g'], body: object) => sent(await g.signAsAdmin(body as never))

/** Ada (admin), Ben and Cleo are listed; Ben made a player, a deck and a label change (the deck ends as 'Eel'); then Ada removes Ben. */
async function removedBen() {
  const s = await aMembersGroup()
  const { g, db, makePlayer, makeDeck, change, addCleo, take, deck } = s
  await addCleo()
  await take([await makePlayer(g.ben, 'Ben'), await makeDeck(g.ben), await change(g.ben, deck(g.ben), at(3), { label: 'Eel' }), await makePlayer(g.cleo, 'Cleo')])
  const start = (await freshStart(db, { remove: [g.ben.id] }, NOW))!
  const list = (await takeList(db, await sign(g, start.body), NOW))!
  const late = (time: number, label = 'Last night') => change(g.ben, deck(g.ben), time, { label })
  const labelOf = async () => (await readRecords(db, 'decks')).find(({ id }) => id === deck(g.ben))!.label
  const settle = async (changes: Parameters<typeof nextList>[1]) => takeList(db, await sign(g, nextList(bodyOf((await db.list.get('current'))!.list), changes)), NOW)
  return { ...s, list, late, labelOf, settle }
}

it('stores what the removed device signed and the admin did not have as waiting: with its signature, counted for nothing, one row for the device', async () => {
  const { g, db, late, labelOf, take } = await removedBen()
  // What the admin had counted is not waiting: the superseded label edit went with the removal.
  expect(await readWaiting(db)).toEqual([])
  const lastNight = await late(at(500))
  expect(await take([lastNight])).toBe(1)
  expect(await labelOf()).toBe('Eel')
  const [row] = await readWaiting(db)
  expect(row).toMatchObject({ device: g.ben.id, name: expect.any(String), ids: [expect.any(String)], last: at(500), kinds: { games: 0, decks: 1, players: 0 } })
  // Held with the signature, so that it can be passed on and checked again, and nothing else of it changes.
  const held = (await storedEdits(db)).find(edit => edit.time === at(500))!
  expect(held.signature).toBe(lastNight.signature)
  expect(await take([lastNight])).toBe(1)
  expect((await readWaiting(db))[0].ids).toHaveLength(1)
})

it('checks the signature of a waiting edit as for any edit: a wrong one, another group, another signer or a missing one is refused, and the cap for one signer still applies', async () => {
  const { g, db, late, change, deck } = await removedBen()
  const [one, two, three] = [await late(at(500), 'a'), await late(at(501), 'b'), await late(at(502), 'c')]
  const adminsEdit = await change(g.ada, deck(g.cleo), at(503), { label: 'x' })
  const forged = { ...one, signature: adminsEdit.signature }
  const taken = await takeEditsChecked(db, [forged, { ...two, signature: undefined }, { ...two, group: 'another-group' }, { ...two, suite: 99 }, { ...two, fields: { label: 'changed' } }], NOW)
  expect(taken).toMatchObject({ stored: 0, forged: 2 })
  expect(await readWaiting(db)).toEqual([])
  // The cap is per signer, like for a listed phone: three arrive, two fit.
  const capped = await takeEditsChecked(db, [one, two, three], NOW, 2)
  expect(capped).toMatchObject({ stored: 2, capped: 1, fresh: [expect.any(String), expect.any(String)] })
  // Edits already held always fit again.
  expect((await takeEditsChecked(db, [one, two], NOW, 2)).stored).toBe(2)
})

it('Add them: the edits go into `kept`, count at once, and lose their signature; Drop them: they go for good and can’t come back', async () => {
  for (const keep of [true, false]) {
    const { g, db, late, labelOf, settle, take } = await removedBen()
    const [a, b] = [await late(at(500), 'First'), await late(at(501), 'Second')]
    expect(await take([a, b])).toBe(2)
    const [{ ids }] = await readWaiting(db)
    expect(ids).toHaveLength(2)
    const list = (await settle(keep ? { kept: [...(await db.list.get('current'))!.list.kept, ...ids] } : { dropped: ids }))!
    expect(await readWaiting(db)).toEqual([])
    if (keep) {
      expect(await labelOf()).toBe('Second')
      expect((await storedEdits(db)).filter(edit => edit.signer === g.ben.id && edit.time >= at(500)).every(edit => edit.signature === undefined)).toBe(true)
      expect(list.kept).toEqual(expect.arrayContaining(ids))
      // An edit the admin vouched for is stored without any signature, from any phone.
      expect(await take([{ ...a, signature: undefined }])).toBe(1)
    } else {
      expect(await labelOf()).toBe('Eel')
      expect((await storedEdits(db)).filter(edit => edit.time >= at(500))).toEqual([])
      expect(await take([a, b])).toBe(0)
      expect(await readWaiting(db)).toEqual([])
    }
  }
})

it('a second removal does not touch the first one’s waiting edits, and what it removes that was counted is not waiting', async () => {
  const { g, db, late, settle, take, makeDeck, change, deck } = await removedBen()
  expect(await take([await late(at(500))])).toBe(1)
  expect(await take([await makeDeck(g.cleo), await change(g.cleo, deck(g.cleo), at(6), { label: 'Eel' }), await change(g.cleo, deck(g.cleo), at(7), { label: 'Fox' })])).toBe(3)
  const start = (await freshStart(db, { remove: [g.cleo.id] }, NOW))!
  await takeList(db, await sign(g, start.body), NOW)
  const rows = await readWaiting(db)
  expect(rows.map(row => row.device)).toEqual([g.ben.id])
  expect(rows[0].ids).toHaveLength(1)
  expect(await settle({})).not.toBeNull()
  expect((await readWaiting(db))[0].ids).toHaveLength(1)
})

it('a Fresh start from today’s data leaves waiting edits waiting; one from a snapshot sets the cutoff, which removes them and keeps later ones out', async () => {
  const { g, db, late, take, list } = await removedBen()
  expect(await take([await late(at(500))])).toBe(1)
  expect(await takeSnapshot(db, at(10))).toBe(true)
  const today = (await freshStart(db, {}, NOW))!
  await takeList(db, await sign(g, today.body), NOW)
  expect((await readWaiting(db))[0].ids).toHaveLength(1)
  const [snapshot] = await db.snapshots.toArray()
  const back = (await freshStart(db, { snapshot: snapshot.at }, NOW))!
  expect(await takeList(db, await sign(g, back.body), NOW)).not.toBeNull()
  expect(await readWaiting(db)).toEqual([])
  // Dated before the cutoff, so it can't come back; the list had the same removed device all along.
  expect(await take([await late(at(501))])).toBe(0)
  expect(list.removed.map(({ id }) => id)).toEqual([g.ben.id])
})
