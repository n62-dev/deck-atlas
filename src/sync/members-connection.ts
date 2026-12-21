import { lineIdentity, listedUsers } from '../crypto/identity'
import { phoneId, publicKeysOf, type PhoneKeys } from '../crypto/keys'
import { bodyOf, compareRank, rankOf, type MemberList, type Rank } from '../crypto/list'
import type { StoredEdit } from '../crypto/edit'
import { batcher } from './batch'
import { Gate } from './gate'
import { MAX_RECEIVE, PIECE, RATES, SIZES, type Rates } from './limits'
import { kindOf, note, short } from './log'
import { olderOf, PROTOCOL } from './protocol'
import { ACTIONS, message, readEditsMessage, readGiftMessage, readHave, readHello, readListMessage, type Hello, type Name } from './members-wire'
import { APP_ID, joinReal, type JoinRoom, type Port } from './room-port'

/**
 * The group's room (docs/members-design.md section 4): Trystero with the phone's own key as its identity, and only phones on the list heard. A phone that
 * isn't on the list is connected and ignored: nothing is sent to it and its messages are refused before they are put together (`Gate`). The talk, per phone:
 * 1. `hello` with the rank of its list, the number of its newest secret and the protocol version (`protocol.ts`), once for each state of ours (and once more when the first of theirs
 *    arrives, since ours may have been dropped while they were not yet on our list). A hello of another version ends it with that phone: nothing is sent to it or read from it.
 * 2. Ours ranks higher than theirs: the lists it can take, in order (`GroupStore.listsAbove`), then, if their secret is older, the gift. They answer with a
 *    new `hello` once they hold the list.
 * 3. The same list: `have` (the ids of the edits held) both ways, and each sends the other what is missing, `PIECE` edits to a message.
 * 4. Later, an edit this phone makes (`share`) or takes in (passed on) goes to the phones that hold the same list and don't have it.
 * Everything a message holds is checked again by the store (`takeList`, `takeEdits`, `takeGift`): the connection decides who is heard and what is sent when, not what is true.
 */

export interface EditsTaken {
  stored: number
  forged: number
  /** The ids that are stored now, and those that were new here. */
  ids: string[]
  fresh: string[]
}

/** What the connection needs from storage; src/members-link.ts makes it from the database (sync doesn't touch it). */
export interface GroupStore {
  list: () => Promise<MemberList | null>
  /** Lists ranking above `rank`, in the order they can be taken, the newest last. */
  listsAbove: (rank: Rank | null) => Promise<MemberList[]>
  takeList: (raw: unknown) => Promise<MemberList | null>
  /** Asked of a list that was not taken: does its signature not fit (a sender passing on forgeries)? */
  forgedList: (raw: unknown) => Promise<boolean>
  editIds: () => Promise<string[]>
  editsById: (ids: string[]) => Promise<StoredEdit[]>
  takeEdits: (raws: unknown[]) => Promise<EditsTaken>
  /** The number of the newest secret held, 0 if none. */
  secretNumber: () => Promise<number>
  /** The admin's gift for the newest secret, to pass on. */
  gift: () => Promise<unknown | null>
  /** Opens a gift for this phone and keeps the secret; the number of the secret it brought, or null. */
  takeGift: (raw: unknown) => Promise<number | null>
}

export interface GroupEvents {
  /** A message that can't be read, most likely from a newer version. */
  onProblem: () => void
  /** Lists or edits were taken in: the screens read again. */
  onChanged: () => void
  /** The phones on the list that are connected now (their ids), not this one. */
  onOnline: (phones: string[]) => void
  /** This phone isn't on the list any more. The connection has left the room. */
  onRemoved: () => void
  /** A gift brought this secret: the room of the old one is no use, join the new one (`roomOf`). */
  onSecret: (number: number) => void
}

export interface GroupOptions {
  keys: PhoneKeys
  /** `roomOf(suite, secret, group)`. */
  room: { name: string; password: string }
  store: GroupStore
  events: GroupEvents
  join?: JoinRoom
  /** The protocol version this phone speaks (`PROTOCOL`); a test gives another. */
  protocol?: number
  /** How long edits that arrive close together wait to be taken in one batch. */
  batchWait?: number
  limits?: { sizes?: Record<string, number>; rates?: Rates; clock?: () => number }
}

export interface GroupConnection {
  /** Gives edits this phone made, or took in, to the phones that hold the same list and lack them. */
  share: (ids: string[]) => Promise<void>
  /** After this phone changed its own list or secret (the admin signed one): tells everybody and sends what the others need. */
  refresh: () => Promise<void>
  /** Waits until nothing is on its way. */
  idle: () => Promise<void>
  online: () => string[]
  leave: () => Promise<void>
}

interface Peer {
  userId: string
  /** Its hello named another protocol version: nothing is sent to it, and nothing but its hello is read. */
  outdated: boolean
  hello: Hello | null
  sentHello: string | null
  listsFor: string | null
  giftFor: number | null
  haveFor: string | null
  known: Set<string>
  inbox: Promise<unknown>
  outbox: Promise<unknown>
}

export async function connectGroup({ keys, room, store, events, join = joinReal, protocol = PROTOCOL, batchWait = 100, limits = {} }: GroupOptions): Promise<GroupConnection> {
  const publicKeys = await publicKeysOf(keys)
  const ownId = await phoneId(publicKeys)
  const identity = await lineIdentity(keys, publicKeys)
  const peers = new Map<string, Peer>()
  const pending = new Set<Promise<unknown>>()
  let [list, listed, rank, secret, left] = [null as MemberList | null, new Map<string, string>(), null as Rank | null, 0, false]

  const gate = new Gate(userId => userId !== identity.userId && listed.has(userId), limits.sizes ?? SIZES, limits.rates ?? RATES, limits.clock)
  const track = (promise: Promise<unknown>) => {
    pending.add(promise)
    void promise.finally(() => pending.delete(promise))
  }
  const newPeer = (userId: string): Peer => ({
    userId, outdated: false, hello: null, sentHello: null, listsFor: null, giftFor: null, haveFor: null, known: new Set(), inbox: Promise.resolve(), outbox: Promise.resolve(),
  })
  const stateKey = () => `${rank?.hash ?? ''}.${secret}`
  const listedPeer = (peer: Peer | undefined): peer is Peer => peer !== undefined && listed.has(peer.userId) && !gate.isBlocked(peer.userId)
  const heard = (peer: Peer | undefined, peerId: string): peer is Peer => listedPeer(peer) && !peer.outdated
  const online = () => [...peers].filter(([peerId, peer]) => heard(peer, peerId)).map(([, peer]) => listed.get(peer.userId)!)

  async function reload() {
    list = await store.list()
    listed = list ? await listedUsers(list) : new Map()
    rank = list ? await rankOf(bodyOf(list)) : null
    secret = await store.secretNumber()
  }
  await reload()

  const port = (join({ appId: APP_ID, password: room.password, identity, maxReceiveBytes: MAX_RECEIVE }, room.name))
  const actions = Object.fromEntries(ACTIONS.map(name => [name, port.makeAction(name)])) as Record<Name, Port>

  function send(peerId: string, name: Name, body: Record<string, unknown>) {
    const peer = peers.get(peerId)
    if (!peer || left) return
    peer.outbox = peer.outbox.then(() => actions[name].send(message(body), { target: peerId })).catch(error => note('send failed', kindOf(error)))
    track(peer.outbox)
  }

  function ensureHello(peerId: string) {
    const peer = peers.get(peerId)
    if (!heard(peer, peerId) || peer.sentHello === stateKey()) return
    peer.sentHello = stateKey()
    send(peerId, 'hello', { rank, secret, protocol })
  }

  async function sendEdits(peerId: string, ids: string[]) {
    const peer = peers.get(peerId)
    for (let at = 0; peer && at < ids.length; at += PIECE) {
      const piece = ids.slice(at, at + PIECE)
      const edits = await store.editsById(piece)
      for (const id of piece) peer.known.add(id)
      if (edits.length > 0) send(peerId, 'edits', { edits })
    }
  }

  /** What this phone owes the other, from what each has said: lists first, then the gift, then the edits. Each only once for a state. */
  async function reconcile(peerId: string) {
    const peer = peers.get(peerId)
    if (!heard(peer, peerId) || !peer.hello || !rank || left) return
    const behind = peer.hello.rank === null || compareRank(rank, peer.hello.rank) > 0
    if (behind && peer.listsFor !== rank.hash) {
      peer.listsFor = rank.hash
      for (const next of await store.listsAbove(peer.hello.rank)) send(peerId, 'lists', { list: next })
    }
    if (secret > peer.hello.secret && peer.giftFor !== secret) {
      peer.giftFor = secret
      const gift = await store.gift()
      if (gift) send(peerId, 'gift', { gift })
    }
    if (peer.hello.rank && compareRank(rank, peer.hello.rank) === 0 && peer.haveFor !== rank.hash) {
      peer.haveFor = rank.hash
      send(peerId, 'have', { rank, ids: await store.editIds() })
    }
  }

  async function afterStateChange() {
    await reload()
    if (list && !list.phones.some(phone => phone.id === ownId)) {
      events.onRemoved()
      await leave()
      return
    }
    for (const peerId of peers.keys()) {
      ensureHello(peerId)
      await reconcile(peerId)
    }
    events.onOnline(online())
  }

  /** Edits to the phones that hold the same list (so they can check them) and lack them, but not back to the one they came from. */
  async function passOn(ids: string[], except: string | null) {
    for (const [peerId, peer] of peers) {
      if (peerId === except || !heard(peer, peerId) || !rank || peer.haveFor !== rank.hash || peer.hello?.rank?.hash !== rank.hash) continue
      const missing = ids.filter(id => !peer.known.has(id))
      if (missing.length > 0) await sendEdits(peerId, missing)
    }
  }

  /** Who a sender id was, for a batch that is taken after the phone left. */
  const senders = new Map<string, string>()
  const batch = batcher<unknown>(async (sender, items) => {
    const taken = await store.takeEdits(items)
    const peer = peers.get(sender)
    // One forged signature from a phone on the list: nothing more is read from it for 10 minutes, also if it left meanwhile and comes back (A10, R1).
    const owner = peer?.userId ?? senders.get(sender)
    if (!peer) senders.delete(sender)
    if (taken.forged > 0 && owner) gate.block(owner)
    for (const id of taken.ids) peer?.known.add(id)
    if (taken.fresh.length > 0) events.onChanged()
    await passOn(taken.fresh, sender)
  }, batchWait)

  const handlers: Record<Name, (peerId: string, peer: Peer, text: string) => Promise<void>> = {
    async hello(peerId, peer, text) {
      const hello = readHello(text)
      if (!hello) return events.onProblem()
      const older = olderOf(hello.protocol, protocol)
      peer.outdated = older !== null
      if (older) {
        note('protocol', `mismatch ${hello.protocol} ${protocol}`) // Not online for the screens; if it is the newer one, this phone is the one to update.
        if (older === 'this') events.onProblem()
        return events.onOnline(online())
      }
      // Ours may have been dropped while they were not yet on our list: answer the first hello with ours again.
      if (!peer.hello) peer.sentHello = null
      peer.hello = hello
      ensureHello(peerId)
      await reconcile(peerId)
    },
    async lists(_, peer, text) {
      const raw = readListMessage(text)
      if (raw === null) return events.onProblem()
      if (await store.takeList(raw)) {
        await afterStateChange()
        events.onChanged()
      } else if (await store.forgedList(raw)) gate.block(peer.userId)
    },
    async have(peerId, peer, text) {
      const have = readHave(text)
      if (!have) return events.onProblem()
      if (!rank || have.rank.hash !== rank.hash) return
      for (const id of have.ids) peer.known.add(id)
      await sendEdits(peerId, (await store.editIds()).filter(id => !peer.known.has(id)))
    },
    async edits(peerId, peer, text) {
      const read = readEditsMessage(text)
      if (!read) return events.onProblem()
      if ('tooMany' in read || !gate.charge(peer.userId, read.edits.length)) return gate.block(peer.userId)
      senders.set(peerId, peer.userId)
      batch.add(peerId, read.edits)
    },
    async gift(_, __, text) {
      const raw = readGiftMessage(text)
      if (raw === null) return events.onProblem()
      const number = await store.takeGift(raw)
      if (number !== null) events.onSecret(number)
    },
  }

  for (const name of ACTIONS) {
    actions[name].onReceive(from => gate.allow(name, from))
    actions[name].onMessage((text, { peerId, userId }) => {
      const peer = peers.get(peerId)
      if (left || !listedPeer(peer) || peer.userId !== userId || (peer.outdated && name !== 'hello')) return
      peer.inbox = peer.inbox.then(() => handlers[name](peerId, peer, text)).catch(error => note('error', kindOf(error)))
      track(peer.inbox)
    })
  }

  port.onError(error => note('error', `${error.code} ${error.peerId ? short(error.peerId) : ''}`))
  port.onPeerJoin(({ peerId, userId }) => {
    peers.set(peerId, newPeer(userId))
    note('phone joined', `${short(peerId)} ${listed.has(userId) ? 'listed' : 'ignored'}`)
    ensureHello(peerId)
    events.onOnline(online())
  })
  port.onPeerLeave(({ peerId }) => {
    peers.delete(peerId)
    events.onOnline(online())
  })

  async function idle() {
    for (;;) {
      await batch.idle()
      if (pending.size === 0) return
      await Promise.allSettled([...pending])
    }
  }

  async function leave() {
    left = true
    await port.leave()
  }

  return { share: ids => passOn(ids, null), refresh: afterStateChange, idle, online, leave }
}
