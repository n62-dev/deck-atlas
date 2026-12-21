import { signEdit, type StoredEdit } from './crypto/edit'
import { makeGift, type SecretGift } from './crypto/gift'
import { lineIdentity, userIdOf } from './crypto/identity'
import { publicKeysOf } from './crypto/keys'
import { addPhone, bodyOf, type MemberList } from './crypto/list'
import { DAY, makeUpGroup, makeUpPhone, sent, type MadeUpPhone } from './crypto/made-up-list'
import { newGroupSecret, roomOf } from './crypto/secret'
import { MembersDatabase } from './db/members-database'
import { firstList, readRecords } from './db/members-store'
import { putSecret } from './db/members-sync'
import { linkGroup, memberPhone, type Link, type MemberPhone } from './members-link'
import { FakeWorld } from './sync/fake-room'
import { MAX_RECEIVE } from './sync/limits'
import { APP_ID } from './sync/room-port'

/** For tests only: made-up phones of one group in one fake world, each with a database of its own and, once linked, its connection. Nothing here is anybody's. */

export const NOW = DAY + 1_000_000
export const at = (seconds: number) => DAY + 10_000 + seconds * 1000
export const GAME = { type: 'free-for-all', seats: [0, 1].map(side => ({ player: 'players/a', deck: 'decks/a', side })), winners: [0], firstSeat: null, direction: null }

export type Name = 'ada' | 'ben' | 'cleo' | 'dan' | 'xena'

export interface TestPhone {
  made: MadeUpPhone
  phone: MemberPhone
  db: MembersDatabase
  /** What its screens were told. */
  seen: { changed: number; problems: number; secrets: number[]; removed: number; online: string[][] }
  link?: Link
}

/**
 * Ada is the admin; Ben and everyone in `listed` is on the first list and holds secret 1 with its gift. The rest (Cleo, Dan, Xena as not listed) have empty databases.
 * `servers` (not Ada or Ben): these phones are servers (the Pi: kind `server`, label "Pi", no player) instead of devices.
 */
export async function aWorld(listed: Name[] = [], servers: Exclude<Name, 'ada' | 'ben'>[] = []) {
  const g = await makeUpGroup()
  const kindOf = (name: Name) => (servers.includes(name as never) ? { kind: 'server' as const } : {})
  const dan = await makeUpPhone('Dan', DAY + 3000, 1, kindOf('dan'))
  const xena = await makeUpPhone('Xena', DAY + 4000, 1, kindOf('xena'))
  const cleo = servers.includes('cleo') ? await makeUpPhone('Cleo', DAY + 2000, 1, kindOf('cleo')) : g.cleo
  const madeBy: Record<Name, MadeUpPhone> = { ada: g.ada, ben: g.ben, cleo, dan, xena }
  let body = g.body
  for (const name of listed) body = addPhone(body, madeBy[name].entry)
  const first = sent(await g.signAsAdmin(body)) as MemberList
  const secret = newGroupSecret(1)
  const gift = sent(await makeGift({ keys: g.ada.keys, list: bodyOf(first), secret, to: first.phones.map(({ id }) => id), forRecovery: true })) as SecretGift
  const world = new FakeWorld()

  const phones = {} as Record<Name, TestPhone>
  for (const name of ['ada', 'ben', 'cleo', 'dan', 'xena'] as Name[]) {
    const made = madeBy[name]
    const db = new MembersDatabase(crypto.randomUUID())
    if (first.phones.some(({ id }) => id === made.id)) {
      await firstList(db, first, NOW)
      await putSecret(db, secret, gift)
    }
    phones[name] = { made, phone: await memberPhone(made.keys), db, seen: { changed: 0, problems: 0, secrets: [], removed: 0, online: [] } }
  }

  /** Joins the group's room as this phone, as the app does, with the fake relay. */
  async function connect(name: Name, options: Partial<Parameters<typeof linkGroup>[2]> = {}) {
    const one = phones[name]
    one.link = await linkGroup(one.db, one.phone, {
      join: world.join, batchWait: 5, now: () => NOW,
      events: {
        onChanged: () => void one.seen.changed++, onProblem: () => void one.seen.problems++, onRemoved: () => void one.seen.removed++,
        onSecret: number => void one.seen.secrets.push(number), onOnline: online => void one.seen.online.push(online),
      },
      ...options,
    })
    return one.link
  }

  /** Waits until nothing is on its way anywhere: the fake relay and every connected phone. */
  async function settle() {
    for (let round = 0; round < 4; round++) {
      await world.settle()
      for (const one of Object.values(phones)) await one.link?.idle()
    }
    await world.settle()
  }

  const signed = async (name: Name, record: string, time: number, fields: Record<string, unknown>, create = false) =>
    sent(await signEdit(phones[name].made.keys, { group: first.group, record, time, fields, ...(create && { create: true as const }) })) as StoredEdit
  const player = (name: Name) => `players/${phones[name].made.id}.1`
  const deck = (name: Name, n = 1) => `decks/${phones[name].made.id}.${n}`
  /** A signed edit that makes this phone's player. */
  const makePlayer = (name: Name, text: string, time = at(1)) => signed(name, player(name), time, { name: text }, true)
  const makeDeck = (name: Name, time = at(2), fields: Record<string, unknown> = {}) =>
    signed(name, deck(name), time, { player: player(name), commander: 'Made-up Commander', label: 'Tide', ...fields }, true)
  const change = (name: Name, record: string, time: number, fields: Record<string, unknown>) => signed(name, record, time, fields)

  /** A phone that talks in the group's room by hand, as one turned against the group or made up would: its own identity, and whatever text it likes. */
  async function byHand(name: Name) {
    const { keys } = phones[name].made
    const room = await roomOf(1, secret, first.group)
    const port = world.join({ appId: APP_ID, password: room.password, identity: await lineIdentity(keys, await publicKeysOf(keys)), maxReceiveBytes: MAX_RECEIVE }, room.name)
    const peers: string[] = []
    port.onPeerJoin(({ peerId }) => void peers.push(peerId))
    const actions = Object.fromEntries(['hello', 'lists', 'edits', 'have', 'gift'].map(action => [action, port.makeAction(action)]))
    return { port, user: (await userIdOf(await publicKeysOf(keys)))!, send: (action: string, text: string) => Promise.all(peers.map(peerId => actions[action].send(text, { target: peerId }))) }
  }

  const records = async (name: Name) => Object.fromEntries((await readRecords(phones[name].db)).map(row => [row.id, row]))
  return { g, first, secret, gift, world, phones, connect, settle, signed, player, deck, makePlayer, makeDeck, change, records, byHand }
}
