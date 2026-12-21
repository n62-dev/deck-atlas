import { expect, it } from 'vitest'
import { readWaiting } from './db/admin-panel'
import { takeEdits } from './db/members-store'
import { adminRemove, adminSettleEdits } from './members-admin'
import { aWorld, at, NOW, type Name } from './members-test-world'

/**
 * Waiting edits over the line (docs/members-design.md section 4, Norman 2026-12-20): what the removed device made that the admin did not have reaches the admin from the phone
 * that held it, is shown as waiting and counted by nobody, and counts everywhere once the admin adds it, or is gone everywhere once the admin drops it. Made-up phones only.
 */

/** Ada (admin), Ben, Cleo, Dan and Xena are listed. Xena made a player, a deck and then a label change; Ada and Ben have the first two, Cleo (away) all three. Ada removes Xena; Cleo comes back. */
async function afterReturn() {
  const w = await aWorld(['cleo', 'dan', 'xena'])
  const [player, deck] = [await w.makePlayer('xena', 'Xena'), await w.makeDeck('xena')]
  const lastNight = await w.change('xena', w.deck('xena'), at(3), { label: 'Last night' })
  await takeEdits(w.phones.ada.db, [player, deck], NOW)
  await takeEdits(w.phones.cleo.db, [player, deck, lastNight], NOW)
  for (const name of ['ada', 'ben', 'xena'] as const) await w.connect(name)
  await w.settle()
  await adminRemove(w.phones.ada.db, w.phones.ada.phone, [w.phones.xena.made.id], w.g.keyA.assert, NOW)
  await w.phones.ada.link!.moveToNewestSecret()
  await w.settle()
  expect(await readWaiting(w.phones.ada.db)).toEqual([])
  await w.connect('cleo')
  await w.settle()
  return { w, lastNight }
}
const labels = async (w: Awaited<ReturnType<typeof aWorld>>, names: Name[]) => Promise.all(names.map(async name => ((await w.records(name))[w.deck('xena')] as { label?: string })?.label))

it('Add them: the waiting edit reaches the admin from the phone that held it, counts for nobody meanwhile, then counts on every phone', async () => {
  const { w } = await afterReturn()
  const all: Name[] = ['ada', 'ben', 'cleo']
  // Everyone has Xena's player and deck (the admin's removal kept them), and her label edit waits at the admin and at Ben, who got it from Cleo.
  expect(await labels(w, all)).toEqual(['Tide', 'Tide', 'Tide'])
  const [row] = await readWaiting(w.phones.ada.db)
  expect(row).toMatchObject({ device: w.phones.xena.made.id, name: 'Xena', ids: [expect.any(String)], kinds: { decks: 1, games: 0, players: 0 } })
  expect((await readWaiting(w.phones.ben.db))[0].ids).toEqual(row.ids)
  // The removed phone was told by the door (Dan is away, so it is open) and is out of the room: it sent nothing the others read.
  expect(w.phones.xena.seen.removed).toBe(1)

  await adminSettleEdits(w.phones.ada.db, w.phones.ada.phone, row.ids, true, w.g.keyA.assert, NOW)
  await w.phones.ada.link!.refresh()
  await w.settle()
  expect(await labels(w, all)).toEqual(['Last night', 'Last night', 'Last night'])
  for (const name of all) expect(await readWaiting(w.phones[name].db), name).toEqual([])
})

it('Drop them: the waiting edit is deleted on every phone that held it, and a phone that sends it again is not believed', async () => {
  const { w, lastNight } = await afterReturn()
  const all: Name[] = ['ada', 'ben', 'cleo']
  const [row] = await readWaiting(w.phones.ada.db)
  await adminSettleEdits(w.phones.ada.db, w.phones.ada.phone, row.ids, false, w.g.keyA.assert, NOW)
  await w.phones.ada.link!.refresh()
  await w.settle()
  expect(await labels(w, all)).toEqual(['Tide', 'Tide', 'Tide'])
  for (const name of all) {
    expect(await readWaiting(w.phones[name].db), name).toEqual([])
    expect((await w.phones[name].db.edits.toArray()).some(edit => edit.fields.label === 'Last night'), name).toBe(false)
  }
  expect(await takeEdits(w.phones.cleo.db, [lastNight], NOW)).toBe(0)
})
