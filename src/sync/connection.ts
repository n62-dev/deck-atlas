import { joinRoom } from 'trystero'
import type { Stored } from '../core/merge'
import { MiB, pack, unpack, type Limit } from './file'
import { roomName } from './group-key'
import { fingerprint, fingerprintOfSent, listOf, readList } from './list'
import { kindOf, loggedPeerConnection, note, short } from './log'

/** The connection to the group's other phones on Wi-Fi, the same or another. See "Over Wi-Fi" in docs/data-and-sync.md. */

/**
 * Public Nostr relays through which the phones find each other. They see IP addresses, but no group data. index.html has
 * to allow each of them. Phones only meet on a relay they share, so replace them one at a time.
 */
export const RELAYS = [
  'wss://relay.primal.net',
  'wss://relay.snort.social',
  'wss://relay.ditto.pub',
  'wss://relay.mostro.network',
  'wss://bucket.coracle.social',
  'wss://relay.guggero.org',
]

/**
 * Tells a phone its address as others see it. Browsers hide the address in the Wi-Fi from web apps, and without another one
 * two phones can't connect. It sees the IP address, but no group data.
 */
export const STUN = 'stun:stun.cloudflare.com:3478'

/** Records per message. Years of games at once would make a running game stutter. */
export const PIECE = 50

/**
 * How long a phone waits for the other's list before it takes it for an older version, which sends no list and expects everything. A
 * slow phone with years of games needs a few seconds for its list.
 */
export const WAIT_FOR_LIST = 15_000

/**
 * The most a message may be, packed and unpacked; more counts as unreadable. Over 10 times the largest message of records a group could
 * make, and over 10 times a list of 50 years of games: see "Size limits" in docs/data-and-sync.md. These keep the app from unpacking more.
 */
export const RECORDS: Limit = { packed: 16 * MiB, unpacked: 64 * MiB }
export const LIST: Limit = { packed: 4 * MiB, unpacked: 16 * MiB }

/**
 * The most Trystero takes in for one message before it drops it, so that a message above the limit is never put together in memory. One
 * limit for the room, as Trystero has none per action here: the largest packed message, and a MiB for what Trystero adds around it.
 */
export const RECEIVE_LIMIT = RECORDS.packed + MiB

export interface Handlers {
  /** All records on this phone, a few at a time, so that reading them doesn't hold up a running game. */
  everything: () => AsyncIterable<Stored[]>
  receive: (records: unknown[]) => Promise<void>
  /** Something arrived that can't be read, most likely from a newer version. */
  onProblem: () => void
  /** How many phones are connected now. */
  onPhones: (count: number) => void
}

export interface Connection {
  /** Gives records to every connected phone that doesn't have them yet. The others get them when they connect. */
  send: (records: Stored[]) => Promise<void>
  leave: () => Promise<void>
}

/** Sending fails when the other phone is gone. It gets what it lacks when it comes back. */
const isGone = (error: unknown) => note('send failed', kindOf(error))

export async function connect(key: string, { everything, receive, onProblem, onPhones }: Handlers): Promise<Connection> {
  const room = joinRoom(
    {
      appId: 'atlas.n62.dev',
      password: key,
      // All tabs of a phone are the same user.
      identity: 'local',
      rtcConfig: { iceServers: [{ urls: STUN }] },
      relayConfig: { urls: RELAYS, warnOnRelayFailure: false },
      rtcPolyfill: loggedPeerConnection(),
      maxReceiveBytes: RECEIVE_LIMIT,
    },
    await roomName(key)
  )
  note('join')
  room.onError(error => note('error', `${error.code} ${'peerId' in error && error.peerId ? short(error.peerId) : ''}`))
  // Both packed like a file: compressed, and an older app notices that it has to be updated. An app from before 2026-12-16 has no `list`
  // action: Trystero drops what comes for it.
  const messages = room.makeAction<string>('records')
  const lists = room.makeAction<string>('list')

  /** For each connected phone, what it has: its list, then what it sent and was sent. Only for this connection. */
  const has = new Map<string, Map<string, string>>()
  const heardFrom = new Set<string>()
  const peer = (peerId: string) => has.get(peerId) ?? has.set(peerId, new Map()).get(peerId)!

  /** Sends a phone what it doesn't have in this version, `PIECE` records per message, and says how many. */
  async function sendTo(peerId: string, pieces: AsyncIterable<Stored[]> | Stored[][]): Promise<number> {
    const known = peer(peerId)
    let missing: Stored[] = []
    let total = 0
    const sendMissing = async () => {
      await messages.send(await pack(missing, key), { target: peerId })
      note('records sent', `${short(peerId)} ${missing.length}`)
      total += missing.length
      missing = []
    }
    for await (const piece of pieces) {
      for (const record of piece) {
        const print = fingerprint(record)
        if (known.get(record.id) === print) continue
        known.set(record.id, print)
        missing.push(record)
        if (missing.length === PIECE) await sendMissing()
      }
    }
    if (missing.length) await sendMissing()
    return total
  }

  /** Sends a phone that has just connected what it lacks of everything. */
  const catchUp = (peerId: string) =>
    sendTo(peerId, everything()).then(total => note('records sent', `${short(peerId)} total ${total}`), isGone)

  messages.onMessage(async (text, { peerId }) => {
    const records = await unpack(text, key, RECORDS).catch(() => null)
    note('records received', `${short(peerId)} ${records ? records.length : 'unreadable'}`)
    if (!records) return onProblem()
    // So it isn't sent back.
    for (const record of records) {
      const print = fingerprintOfSent(record)
      if (print) peer(peerId).set((record as Stored).id, print)
    }
    await receive(records)
  })
  lists.onMessage(async (text, { peerId }) => {
    const list = await unpack(text, key, LIST).then(readList).catch(() => null)
    note('list received', `${short(peerId)} ${list ? list.length : 'unreadable'}`)
    if (!list) return onProblem()
    heardFrom.add(peerId)
    const known = peer(peerId)
    for (const [id, print] of list) known.set(id, print)
    await catchUp(peerId)
  })
  // Users, not peers: every tab is a peer, also this phone's own other tabs.
  const count = () => {
    const phones = Object.keys(room.getUsers()).length
    note('phones', phones)
    onPhones(phones)
  }
  room.onPeerJoin(async ({ peerId }) => {
    note('phone joined', short(peerId))
    count()
    peer(peerId)
    const list = []
    for await (const piece of everything()) list.push(...listOf(piece))
    await lists.send(await pack(list, key), { target: peerId }).then(() => note('list sent', `${short(peerId)} ${list.length}`), isGone)
    setTimeout(async () => {
      if (!has.has(peerId) || heardFrom.has(peerId)) return
      note('no list in time', short(peerId))
      await catchUp(peerId)
    }, WAIT_FOR_LIST)
  })
  room.onPeerLeave(({ peerId }) => {
    note('phone left', short(peerId))
    has.delete(peerId)
    heardFrom.delete(peerId)
    count()
  })

  return {
    send: async records => {
      await Promise.all([...has.keys()].map(peerId => sendTo(peerId, [records]).catch(isGone)))
    },
    leave: () => {
      note('leave')
      return room.leave()
    },
  }
}
