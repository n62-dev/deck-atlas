import { afterEach, expect, it, vi } from 'vitest'
import page from '../../index.html?raw'
import type { Database } from '../db/database'
import { create, edit } from '../db/edit'
import { everything, inPieces, onSaved, receive } from '../db/receive'
import { aPhone, expectSame, group } from '../db/test-phones'
import { connect, RELAYS, WAIT_FOR_LIST, type Connection } from './connection'
import { pack, unpack } from './file'

/** Stands in for Trystero: phones in one room, and what each sent. A message for an action the receiver doesn't have is dropped, as in Trystero. */
interface Peer {
  id: string
  actions: Map<string, (data: string, context: { peerId: string }) => unknown>
  joined: ((context: { peerId: string }) => unknown)[]
  others: Peer[]
}
const peers: Peer[] = []
const sent: { from: string; to: string; action: string; data: string }[] = []
const pending: unknown[] = []

vi.mock('trystero', () => ({
  joinRoom: () => {
    const me: Peer = { id: crypto.randomUUID(), actions: new Map(), joined: [], others: [] }
    peers.push(me)
    return {
      makeAction: (action: string) => ({
        send: async (data: string, { target }: { target: string }) => {
          sent.push({ from: me.id, to: target, action, data })
          const handler = me.others.find(other => other.id === target)?.actions.get(action)
          if (handler) pending.push(Promise.resolve().then(() => handler(data, { peerId: me.id })))
        },
        onMessage: (handler: Peer['actions'] extends Map<string, infer H> ? H : never) => void me.actions.set(action, handler),
      }),
      onPeerJoin: (handler: Peer['joined'][number]) => void me.joined.push(handler),
      onPeerLeave: () => {},
      getUsers: () => Object.fromEntries(me.others.map(other => [other.id, {}])),
      leave: async () => {},
    }
  },
}))

afterEach(() => {
  peers.length = sent.length = 0
  vi.useRealTimers()
})

/** The phones see each other, as when the second one opens the app. */
function meet(a: Peer, b: Peer) {
  a.others.push(b)
  b.others.push(a)
  for (const [one, other] of [[a, b], [b, a]]) for (const handler of one.joined) pending.push(handler({ peerId: other.id }))
}

/** Waits until nothing was on its way for a while, also what is passed on after it was saved. Packing takes a while too. */
async function settle() {
  for (let quietSince = performance.now(); performance.now() - quietSince < 100; ) {
    if (pending.length) {
      await Promise.all(pending.splice(0))
      quietSince = performance.now()
    } else await new Promise(resolve => setImmediate(resolve))
  }
}

/** A phone of this version on the same Wi-Fi, as `nearby.svelte.ts` connects it. */
async function online(db: Database): Promise<{ peer: Peer; connection: Connection }> {
  const connection = await connect('key', {
    // Small pieces, so that tests go through several.
    everything: () => inPieces(db, 2),
    receive: async records => void (await receive(db, records)),
    onProblem: () => {},
    onPhones: () => {},
  })
  onSaved(db, records => pending.push(connection.send(records)))
  return { peer: peers.at(-1)!, connection }
}

/** The ids of the records that a phone sent to another. */
async function sentBy(from: Peer, to: Peer): Promise<string[]> {
  const messages = sent.filter(message => message.from === from.id && message.to === to.id && message.action === 'records')
  const records = (await Promise.all(messages.map(message => unpack(message.data, 'key')))).flat() as { id: string }[]
  return [...new Set(records.map(record => record.id))].sort()
}

it('may reach exactly the relays it uses', () => {
  const allowed = page.match(/connect-src ([^;]+);/)![1].split(' ')
  expect(allowed.filter(source => source.startsWith('wss:'))).toEqual(RELAYS)
})

it('sends only lists when both phones have the same', async () => {
  const { ben, anna } = await group()
  await create(ben, 'decks', { player: (await ben.players.toArray())[0].id, commander: 'Krenko, Mob Boss' })
  await receive(anna, JSON.parse(JSON.stringify(await everything(ben))))
  const [a, b] = [await online(ben), await online(anna)]
  meet(a.peer, b.peer)
  await settle()
  expect(sent.map(message => message.action)).toEqual(['list', 'list'])
})

it('sends only what the other lacks or has in another version, and it ends up the same on both', async () => {
  const { ben, anna, ids } = await group()
  const guest = await create(ben, 'players', { name: 'Finn' })
  const deck = await create(ben, 'decks', { player: guest, commander: 'Krenko, Mob Boss' })
  await receive(anna, JSON.parse(JSON.stringify(await everything(ben))))
  // Offline: Ben adds a deck, Anna one, and both change the guest's deck.
  const atraxa = await create(ben, 'decks', { player: ids.ben, commander: 'Atraxa' })
  const edgar = await create(anna, 'decks', { player: ids.anna, commander: 'Edgar Markov' })
  await edit(ben, deck, { bracket: 3 })
  await edit(anna, deck, { label: 'Goblins' })

  const [a, b] = [await online(ben), await online(anna)]
  meet(a.peer, b.peer)
  await settle()
  // The guest's deck also once more after it was merged, as the other phone may not have both versions.
  expect(await sentBy(a.peer, b.peer)).toEqual([atraxa, deck].sort())
  expect(await sentBy(b.peer, a.peer)).toEqual([edgar, deck].sort())
  await expectSame(ben, anna)
  expect(await ben.decks.get(deck)).toMatchObject({ bracket: 3, label: 'Goblins' })
})

it('passes on what arrives to the others, but not back', async () => {
  const { ben, anna, gorge, ids } = await group()
  for (const db of [anna, gorge]) await receive(db, JSON.parse(JSON.stringify(await everything(ben))))
  const [a, b, c] = [await online(ben), await online(anna), await online(gorge)]
  // Ben's phone is in reach of Anna's, and Anna's of Gorge's, but not Ben's of Gorge's.
  meet(a.peer, b.peer)
  meet(b.peer, c.peer)
  await settle()
  sent.length = 0

  await create(ben, 'decks', { player: ids.ben, commander: 'Krenko, Mob Boss' })
  await settle()
  expect(sent.map(({ from, to }) => [from, to])).toEqual([[a.peer.id, b.peer.id], [b.peer.id, c.peer.id]])
  await expectSame(ben, anna, gorge)
})

it('gives an older phone, which sends no list, everything that it didn’t send itself', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  const { ben, anna, ids } = await group()
  const krenko = await create(ben, 'decks', { player: ids.ben, commander: 'Krenko, Mob Boss' })
  const a = await online(ben)

  // The app from before lists: on connecting it sends everything, and has no list action.
  const before = aPhone()
  await receive(before, JSON.parse(JSON.stringify(await everything(anna))))
  const old: Peer = { id: 'older phone', actions: new Map(), joined: [], others: [] }
  old.actions.set('records', async data => void (await receive(before, await unpack(data, 'key'))))
  old.joined.push(async () => {
    const message = await pack(await everything(before), 'key')
    sent.push({ from: old.id, to: a.peer.id, action: 'records', data: message })
    await a.peer.actions.get('records')!(message, { peerId: old.id })
  })
  meet(a.peer, old)
  await settle()
  expect(await sentBy(a.peer, old)).toEqual([])

  await vi.advanceTimersByTimeAsync(WAIT_FOR_LIST)
  await settle()
  // Not what it sent itself.
  expect(await sentBy(a.peer, old)).toEqual([krenko])
  await expectSame(ben, before)
})
