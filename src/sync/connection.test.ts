/// <reference types="node" />
// For setImmediate: the moving script used to bring Node's types into the app's check.
import { afterEach, expect, it, vi } from 'vitest'
import page from '../../index.html?raw'
import type { Database } from '../db/database'
import { create, edit } from '../db/edit'
import { everything, inPieces, onSaved, receive } from '../db/receive'
import { aPhone, expectSame, fakeStorage, group } from '../db/test-phones'
import { connect, LIST, PIECE, RECEIVE_LIMIT, RECORDS, RELAYS, WAIT_FOR_LIST, type Connection } from './connection'
import { pack, unpack } from './file'
import { joinGroup, startGroup } from '../db/group'
import { roomName } from './group-key'
import { readLog } from './log'
import { readStored, type Stored } from '../core/merge'
import { MAX_TURNS } from '../core/fields'
import { MAX_SEATS } from '../core/records'

/** Stands in for Trystero: phones in one room, and what each sent. A message for an action the receiver doesn't have is dropped, as in Trystero. */
interface Peer {
  id: string
  actions: Map<string, (data: string, context: { peerId: string }) => unknown>
  joined: ((context: { peerId: string }) => unknown)[]
  others: Peer[]
  onError?: (error: object) => unknown
}
const peers: Peer[] = []
const sent: { from: string; to: string; action: string; data: string }[] = []
const pending: unknown[] = []
const joined: object[] = []

vi.mock('trystero', () => ({
  joinRoom: (config: object) => {
    joined.push(config)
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
      onError: (handler: Peer['onError']) => void (me.onError = handler),
      getUsers: () => Object.fromEntries(me.others.map(other => [other.id, {}])),
      leave: async () => {},
    }
  },
  getRelaySockets: () => ({}),
}))

afterEach(() => {
  peers.length = sent.length = joined.length = 0
  vi.useRealTimers()
  vi.unstubAllGlobals()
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

/** A phone of this version on Wi-Fi, as `nearby.svelte.ts` connects it. */
async function online(db: Database, key = 'key', onProblem = () => {}): Promise<{ peer: Peer; connection: Connection }> {
  const connection = await connect(key, {
    // Small pieces, so that tests go through several.
    everything: () => inPieces(db, 2),
    receive: async records => void (await receive(db, records)),
    onProblem,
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

it('has Trystero drop a message above the largest one, before it is put together', async () => {
  await online(aPhone())
  expect(joined).toEqual([expect.objectContaining({ maxReceiveBytes: RECEIVE_LIMIT })])
  expect(RECEIVE_LIMIT).toBeGreaterThan(RECORDS.packed)
  expect(RECEIVE_LIMIT).toBeGreaterThan(LIST.packed)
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

/** Text that compresses badly, as different characters do. */
const anyText = (length: number) => Array.from({ length }, () => String.fromCharCode(0x4e00 + Math.floor(Math.random() * 20_000))).join('')

/** A game as large as a group could make: all seats, ids as long as allowed, every text full, and 1000 entries (a long game has about 120). */
function largestGame(): Stored {
  const id = (kind: string) => `${kind}/${crypto.randomUUID()}`.padEnd(100, '-')
  const seats = Array.from({ length: MAX_SEATS }, (_, side) => ({ player: id('players'), deck: id('decks'), side }))
  const start = Date.now()
  const timeline = Array.from({ length: 1000 }, (_, index) => ({
    at: start + index * 1000, kind: 'commander-damage', seat: index % MAX_SEATS, from: (index + 1) % MAX_SEATS, commander: index % 2,
    delta: index + 1,
  }))
  const game = {
    result: { type: 'free-for-all', seats, winners: [0], firstSeat: 0, direction: 'counterclockwise' }, playedAt: start, note: anyText(2000),
    winningMove: anyText(200), winningMoveType: 'card-says-win', endedAt: start, turns: MAX_TURNS, startingLife: 9999, planechase: true,
    turnOrderBalance: true, bonuses: Array(MAX_SEATS).fill('scry-2'), commanderDamage: 'player', timeline, deletedAt: start,
  }
  const edits = Object.fromEntries(Object.keys(game).map(name => [name, { time: start, byOwner: true }]))
  return { id: id('games'), ...game, edits } as unknown as Stored
}

it('takes the largest message a group could send, and counts a larger one, or one that unpacks to too much, as unreadable', async () => {
  const db = aPhone()
  const onProblem = vi.fn()
  const { peer } = await online(db, 'key', onProblem)
  const games = Array.from({ length: PIECE }, largestGame)
  for (const game of games) expect(readStored(JSON.parse(JSON.stringify(game)))).not.toBeNull()
  const message = await pack(games, 'key')
  await peer.actions.get('records')!(message, { peerId: 'other' })
  expect(await db.games.count()).toBe(PIECE)
  expect(onProblem).not.toHaveBeenCalled()

  // The same message, too large as it arrives.
  await peer.actions.get('records')!(JSON.stringify({ ...JSON.parse(message), padding: ' '.repeat(RECORDS.packed) }), { peerId: 'other' })
  // A list of a few KiB that unpacks to more than a list may.
  const bomb = await pack([' '.repeat(LIST.unpacked)], 'key')
  expect(bomb.length).toBeLessThan(LIST.packed / 100)
  await peer.actions.get('list')!(bomb, { peerId: 'other' })
  expect(onProblem).toHaveBeenCalledTimes(2)
})

it('logs the join, the lists and the records, and never the key, the room, names, records or addresses (et-18)', async () => {
  vi.stubGlobal('localStorage', fakeStorage())
  const key = 'Zq7xMadeUpGroupKey9'
  const [ben, anna] = [aPhone(), aPhone()]
  await startGroup(ben, key, 'Moonlit Cellar', 'Bartholomew')
  await create(ben, 'players', { name: 'Philippa' })
  const id = await create(ben, 'decks', { player: (await ben.players.toArray())[0].id, commander: 'Krenko, Mob Boss', label: 'Goblin swarm' })
  await joinGroup(anna, key)
  await create(anna, 'players', { name: 'Anastasia' })
  const [a, b] = [await online(ben, key), await online(anna, key)]
  meet(a.peer, b.peer)
  await settle()
  // What Trystero reports carries the room and an address in its message.
  const room = await roomName(key)
  a.peer.onError!({ code: 'peer-connect-failed', peerId: b.peer.id, roomId: room, message: `${room} 192.168.43.1:51234 failed` })
  await a.connection.leave()

  const log = readLog().join('\n')
  expect(log).toMatch(/ join\n/)
  expect(log).toMatch(new RegExp(`list sent ${b.peer.id.slice(0, 4)} \\d+`))
  expect(log).toMatch(/records received \w{4} \d+/)
  expect(log).toMatch(/records sent \w{4} total \d+/)
  expect(log).toContain('error peer-connect-failed')
  const secrets = [key, room, room.slice(0, 8), 'Moonlit', 'Bartholomew', 'Philippa', 'Anastasia', 'Krenko', 'Goblin', id, b.peer.id]
  for (const secret of [...secrets, '192.168', '51234']) expect(log).not.toContain(secret)
  // No IPv4 or IPv6 address, no port after a colon and no `.local` name, the time at the start aside.
  for (const line of readLog()) expect(line.slice(13)).not.toMatch(/\d{1,3}(\.\d{1,3}){3}|[0-9a-f]{0,4}:[0-9a-f]{0,4}:|:\d|\.local\b/i)
})
