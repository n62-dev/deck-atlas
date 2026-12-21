import { expect, it } from 'vitest'
import { userIdOf } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { addPhone, bodyOf, nextList } from './crypto/list'
import { signList } from './crypto/list-accept'
import { freshStart } from './db/fresh-start'
import { firstList, takeEdits, takeList } from './db/members-store'
import { putSecret } from './db/members-sync'
import { aWorld, NOW, type Name } from './members-test-world'
import { message } from './sync/members-wire'

type World = Awaited<ReturnType<typeof aWorld>>

const userOf = async (w: World, name: Name) => (await userIdOf(await publicKeysOf(w.phones[name].made.keys)))!

/** Takes `name` off the list on the phones that stay, without a new secret, so that the room stays the same: a phone that doesn't know yet still has the room's password. */
async function removeQuietly(w: World, name: Name, from: Name[]) {
  const start = (await freshStart(w.phones.ada.db, { remove: [w.phones[name].made.id] }, NOW))!
  const signed = await signList(start.body, w.phones.ada.phone.keys, w.g.keyA.assert)
  for (const phone of from) expect(await takeList(w.phones[phone].db, signed, NOW)).not.toBeNull()
}

it('connects and ignores a phone that is not on the list: nothing is sent to it, what it sends is refused before it arrives, and the others still talk', async () => {
  const w = await aWorld(['xena'])
  await removeQuietly(w, 'xena', ['ada', 'ben'])
  await takeEdits(w.phones.xena.db, [await w.makePlayer('xena', 'Xena')], NOW)
  for (const name of ['ada', 'ben', 'xena'] as const) await w.connect(name)
  await w.settle()
  const [ada, ben, xena] = [await userOf(w, 'ada'), await userOf(w, 'ben'), await userOf(w, 'xena')]
  // Xena says hello and sends everything she has; Ada and Ben refuse it all and send her nothing, not even a hello.
  expect(w.world.sent(xena, ada).length).toBeGreaterThan(0)
  expect(w.world.sent(xena, ada).every(line => !line.delivered)).toBe(true)
  expect(w.world.sent(xena, ben).every(line => !line.delivered)).toBe(true)
  expect(w.world.sent(ada, xena)).toEqual([])
  expect(w.world.sent(ben, xena)).toEqual([])
  expect(await w.records('ada')).toEqual({})
  expect(w.phones.ada.seen.online.at(-1)).toEqual([w.phones.ben.made.id])
  // Xena still thinks she is on the list, so she sees the others as online; they don't see her.
  expect(w.phones.xena.seen.online.at(-1)!.sort()).toEqual([w.phones.ada.made.id, w.phones.ben.made.id].sort())
  // Ada and Ben still meet and exchange.
  await takeEdits(w.phones.ben.db, [await w.makePlayer('ben', 'Ben')], NOW)
  await w.phones.ben.link!.share((await w.phones.ben.db.edits.toArray()).map(({ id }) => id))
  await w.settle()
  expect(Object.keys(await w.records('ada'))).toEqual([w.player('ben')])
})

it('hears a phone that was added to the list after it connected, once the list arrives, without it connecting again', async () => {
  const w = await aWorld([])
  await takeEdits(w.phones.ada.db, [await w.makePlayer('ada', 'Ada')], NOW)
  for (const name of ['ada', 'ben'] as const) await w.connect(name)
  await w.settle()
  // The admin adds Cleo (list 2) and tells her connection; Cleo holds that list and the secret, as the joining room leaves her.
  const second = JSON.parse(JSON.stringify(await signList(addPhone(bodyOf((await w.phones.ada.db.list.get('current'))!.list), w.phones.cleo.made.entry), w.phones.ada.phone.keys, w.g.keyA.assert)))
  await takeList(w.phones.ada.db, second, NOW)
  await firstList(w.phones.cleo.db, second, NOW)
  await putSecret(w.phones.cleo.db, w.secret, w.gift)
  await w.phones.ada.link!.refresh()
  await w.connect('cleo')
  await w.settle()
  // Ben has to take list 2 from Ada first, and then hears Cleo, who connected before he knew her.
  expect((await w.phones.ben.db.list.get('current'))!.list.version).toBe(2)
  const [ada, ben, cleo] = ['ada', 'ben', 'cleo'].map(name => w.phones[name as Name].made.id)
  expect(w.phones.ada.seen.online.at(-1)!.sort()).toEqual([ben, cleo].sort())
  expect(w.phones.ben.seen.online.at(-1)!.sort()).toEqual([ada, cleo].sort())
  expect(Object.keys(await w.records('cleo'))).toEqual([w.player('ada')])
  expect(Object.keys(await w.records('ben'))).toEqual([w.player('ada')])
})

it('stops reading from a listed phone for 10 minutes, also after it connects again, after one forged signature, and still hears the others', async () => {
  const w = await aWorld(['cleo'])
  for (const name of ['ada', 'cleo'] as const) await w.connect(name)
  const ben = await w.byHand('ben')
  await w.settle()
  const [adaUser, benUser] = [await userOf(w, 'ada'), ben.user]
  const forged = { ...(await w.makePlayer('ben', 'Ben')), fields: { name: 'Not Ben' } }
  await ben.send('edits', message({ edits: [await w.makePlayer('ben', 'Ben'), forged] }))
  await w.settle()
  expect(Object.keys(await w.records('ada'))).toEqual([w.player('ben')])
  // Everything after it is refused, though it is still on the list.
  await ben.send('hello', message({ rank: null, secret: 1 }))
  await ben.send('edits', message({ edits: [await w.makeDeck('ben')] }))
  await w.settle()
  const lines = w.world.sent(benUser, adaUser)
  expect(lines.slice(-2).every(line => !line.delivered)).toBe(true)
  expect(Object.keys(await w.records('ada'))).toEqual([w.player('ben')])
  // Not lifted when it connects again: the block is the phone's, for 10 minutes.
  const again = await w.byHand('ben')
  await w.settle()
  await again.send('edits', message({ edits: [await w.makeDeck('ben')] }))
  await w.settle()
  expect(w.world.sent(benUser, adaUser).at(-1)!.delivered).toBe(false)
  // Ada sends it nothing more either, and Cleo is untouched by it.
  const toBen = w.world.sent(adaUser, benUser).length
  await takeEdits(w.phones.cleo.db, [await w.makePlayer('cleo', 'Cleo')], NOW)
  await w.phones.cleo.link!.share((await w.phones.cleo.db.edits.toArray()).map(({ id }) => id))
  await w.settle()
  expect(w.world.sent(adaUser, benUser)).toHaveLength(toBen)
  expect(Object.keys(await w.records('ada')).sort()).toEqual([w.player('ben'), w.player('cleo')].sort())
})

it('blocks a listed phone for 10 minutes, over reconnects, that sends a message over the limit of its action, too many edits at once or too many messages in a minute, and not one that is only unreadable', async () => {
  const w = await aWorld(['cleo', 'dan', 'xena'])
  let now = 0
  await w.connect('ada', { limits: { rates: { messages: 8, bytes: 10 ** 9, edits: 10 ** 6 }, clock: () => now } })
  const adaUser = await userOf(w, 'ada')
  /** What `user` sent Ada since log line `from`, whether it got through. */
  const delivered = (user: string, from: number, action?: string) => w.world.sent(user, adaUser, action).filter(line => w.world.log.indexOf(line) >= from).map(line => line.delivered)
  const hello = message({ rank: null, secret: 1 })

  const big = await w.byHand('ben')
  await w.settle()
  const bigAt = w.world.log.length
  await big.send('hello', message({ rank: null, secret: 1, filler: 'x'.repeat(20_000) }))
  await big.send('hello', hello)
  await w.settle()
  expect(delivered(big.user, bigAt)).toEqual([false, false])
  // It connects again (a new peer id) and is still blocked; ten minutes after the block it is let in again.
  const again = await w.byHand('ben')
  await w.settle()
  const againAt = w.world.log.length
  await again.send('hello', hello)
  await w.settle()
  expect(delivered(again.user, againAt)).toEqual([false])
  now = 10 * 60_000
  await again.send('hello', hello)
  await w.settle()
  expect(delivered(again.user, againAt)).toEqual([false, true])

  const edits = await w.makePlayer('cleo', 'Cleo')
  const many = await w.byHand('cleo')
  await w.settle()
  const manyAt = w.world.log.length
  await many.send('edits', message({ edits: Array(201).fill(edits) }))
  await many.send('hello', hello)
  await w.settle()
  expect(delivered(many.user, manyAt, 'hello')).toEqual([false])
  expect(delivered(many.user, manyAt, 'edits')).toEqual([true])
  expect(Object.keys(await w.records('ada'))).toEqual([])

  const flood = await w.byHand('dan')
  await w.settle()
  const floodAt = w.world.log.length
  for (let round = 0; round < 12; round++) await flood.send('hello', hello)
  await w.settle()
  expect(delivered(flood.user, floodAt, 'hello').filter(Boolean)).toHaveLength(8)

  // Unreadable is not hostile (it may be a newer version): the screens are told, and the next message is read.
  const newer = await w.byHand('xena')
  await w.settle()
  const newerAt = w.world.log.length
  await newer.send('hello', 'not json')
  await newer.send('hello', hello)
  await w.settle()
  expect(w.phones.ada.seen.problems).toBe(1)
  expect(delivered(newer.user, newerAt)).toEqual([true, true])
})

it('F17: a list with a wrong signature blocks the sender like a forged edit; a stale list does not', async () => {
  const w = await aWorld(['cleo'])
  for (const name of ['ada', 'cleo'] as const) await w.connect(name)
  const ben = await w.byHand('ben')
  await w.settle()
  const [adaUser, benUser] = [await userOf(w, 'ada'), ben.user]
  const current = (await w.phones.ada.db.list.get('current'))!.list
  // Ben sends the list Ada already holds (stale): ignored, no harm; and a hello still gets through.
  await ben.send('lists', message({ list: current }))
  await ben.send('hello', message({ rank: null, secret: 1 }))
  await w.settle()
  expect(w.world.sent(benUser, adaUser).slice(-2).every(line => line.delivered)).toBe(true)
  // A higher list signed with Ben's own phone key: a forgery. Nothing more is read from him.
  const forged = await w.g.signAsAdmin(nextList(bodyOf(current), {}), w.g.keyA, w.g.ben.keys)
  await ben.send('lists', message({ list: forged }))
  await w.settle()
  await ben.send('hello', message({ rank: null, secret: 1 }))
  await ben.send('edits', message({ edits: [await w.makePlayer('ben', 'Ben')] }))
  await w.settle()
  expect(w.world.sent(benUser, adaUser).slice(-2).every(line => !line.delivered)).toBe(true)
  expect((await w.phones.ada.db.list.get('current'))!.list.version).toBe(current.version)
  expect(await w.records('ada')).toEqual({})
})

it('F10: edits a phone already holds still count against the minute’s edit allowance, so repeating them blocks the sender', async () => {
  const w = await aWorld(['cleo'])
  await w.connect('ada', { limits: { rates: { messages: 100, bytes: 10 ** 9, edits: 250 }, clock: () => 0 } })
  const ben = await w.byHand('ben')
  await w.settle()
  const [adaUser, benUser] = [await userOf(w, 'ada'), ben.user]
  const same = await w.makePlayer('ben', 'Ben')
  const batch = message({ edits: Array(100).fill(same) })
  await ben.send('edits', batch)
  await ben.send('edits', batch)
  await w.settle()
  expect(Object.keys(await w.records('ada'))).toEqual([w.player('ben')])
  await ben.send('edits', batch)
  await ben.send('hello', message({ rank: null, secret: 1 }))
  await w.settle()
  expect(w.world.sent(benUser, adaUser).slice(-1).every(line => !line.delivered)).toBe(true)
})
