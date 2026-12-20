import { expect, it, vi } from 'vitest'
import { bodyOf, nextList } from './crypto/list'
import { makeGift } from './crypto/gift'
import { userIdOf } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { newGroupSecret } from './crypto/secret'
import { freshStart } from './db/fresh-start'
import { takeEdits, takeList } from './db/members-store'
import { newestSecret } from './db/members-sync'
import { signList } from './crypto/list-accept'
import { aWorld, at, NOW } from './members-test-world'
import { message } from './sync/members-wire'

it('sends a phone that is behind a handover the lists in the order it can take them, though the phone that signed them is gone', async () => {
  const w = await aWorld(['cleo'])
  const { ada, ben, cleo } = w.phones
  // Ada hands the role to Ben (list +1, signed by her); Ben signs the next one with a hardware key.
  const first = bodyOf((await ada.db.list.get('current'))!.list)
  const handed = JSON.parse(JSON.stringify(await signList(nextList(first, { admin: { ...first.admin, phone: ben.made.id } }), ada.phone.keys, w.g.keyA.assert)))
  const next = JSON.parse(JSON.stringify(await signList(nextList(bodyOf(handed), { kept: ['x'] }), ben.phone.keys, w.g.keyB.assert)))
  for (const raw of [handed, next]) expect(await takeList(ben.db, raw, NOW)).not.toBeNull()
  // Cleo holds the first list. Ada is not online: only Ben and Cleo.
  await w.connect('ben')
  await w.connect('cleo')
  await w.settle()
  expect((await cleo.db.list.get('current'))!.list.version).toBe(next.version)
  expect((await cleo.db.list.get('current'))!.list.admin.phone).toBe(ben.made.id)
  const user = async (phone: typeof ben) => (await userIdOf(await publicKeysOf(phone.made.keys)))!
  const lists = w.world.sent(await user(ben), await user(cleo), 'lists')
  expect(lists.map(line => JSON.parse(line.text).list.version)).toEqual([handed.version, next.version])
})

it('takes edits that arrive close together in one batch and one replay, not one for each message', async () => {
  const w = await aWorld([])
  await w.connect('ada', { batchWait: 50 })
  const ben = await w.byHand('ben')
  await w.settle()
  const edits = [await w.makePlayer('ben', 'Ben'), await w.makeDeck('ben')]
  for (let round = 0; round < 8; round++) edits.push(await w.change('ben', w.deck('ben'), at(10 + round), { label: `Tide ${round}` }))
  const replays = vi.spyOn(w.phones.ada.db.records, 'clear')
  for (const edit of edits) await ben.send('edits', message({ edits: [edit] }))
  await w.settle()
  expect(replays).toHaveBeenCalledTimes(1)
  expect((await w.records('ada'))[w.deck('ben')]).toMatchObject({ label: 'Tide 7' })
  replays.mockRestore()
})

it('does not take a secret from a gift that is not the admin’s, is for another phone, or is not newer than the one held, and says nothing to the screens', async () => {
  const w = await aWorld([])
  const { ada, ben } = w.phones
  await w.connect('ada')
  const hand = await w.byHand('ben')
  await w.settle()
  const list = bodyOf((await ada.db.list.get('current'))!.list)
  const newer = newGroupSecret(2)
  const forged = await makeGift({ keys: ben.phone.keys, list, secret: newer, to: [ada.made.id, ben.made.id] })
  const old = await makeGift({ keys: ada.phone.keys, list, secret: newGroupSecret(1), to: [ada.made.id] })
  const forBen = await makeGift({ keys: ada.phone.keys, list, secret: newer, to: [ben.made.id] })
  for (const gift of [forged, old, forBen]) await hand.send('gift', message({ gift }))
  await hand.send('gift', message({ gift: 'x' }))
  await w.settle()
  expect((await newestSecret(ada.db))!.secret.number).toBe(1)
  expect(ada.seen.secrets).toEqual([])
  // The one the admin signed for this phone is taken, whoever passes it on.
  const good = await makeGift({ keys: ada.phone.keys, list, secret: newer, to: [ada.made.id] })
  await hand.send('gift', message({ gift: good }))
  await w.settle()
  expect((await newestSecret(ada.db))!.secret.number).toBe(2)
  expect(ada.seen.secrets).toEqual([2])
})

it('leaves the room and tells the screens when its own list no longer holds this phone', async () => {
  const w = await aWorld(['cleo'])
  const { ada, cleo } = w.phones
  await w.connect('ada')
  await w.connect('cleo')
  await w.settle()
  const start = (await freshStart(ada.db, { remove: [cleo.made.id] }, NOW))!
  const removal = JSON.parse(JSON.stringify(await signList(start.body, ada.phone.keys, w.g.keyA.assert)))
  // A phone that is taken off the list learns it by a list (a file, or a phone that hadn't heard it was her): then she leaves.
  expect(await takeList(cleo.db, removal, NOW)).not.toBeNull()
  await cleo.link!.refresh()
  expect(cleo.seen.removed).toBe(1)
  await takeEdits(ada.db, [await w.makePlayer('ada', 'Ada')], NOW)
  await ada.link!.share((await ada.db.edits.toArray()).map(({ id }) => id))
  await w.settle()
  expect(Object.keys(await w.records('cleo'))).toEqual([])
})
