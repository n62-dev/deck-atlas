import { lineIdentity, userIdOf } from '../crypto/identity'
import { checkCode, commitTo, joiningRoom, keysOfCode, newJoinNonce, pairSuite, readCommit, readNonce, type PairCode, type Welcome } from '../crypto/joining'
import { publicKeysOf, type PhoneKeys, type PublicKeys } from '../crypto/keys'
import { wireKeys, type Rank } from '../crypto/list'
import { Gate } from './gate'
import { MAX_RECEIVE } from './limits'
import { kindOf, note } from './log'
import { message, parse, readRank } from './members-wire'
import { APP_ID, joinReal, type JoinRoom, type Port } from './room-port'

/**
 * The one-time joining room (docs/members-design.md section 4, Norman, 2026-12-20). Each phone scanned the other's code, so both can work out the room and
 * the check code (src/crypto/joining.ts) and nobody else can. In it:
 * 1. the new device sends `hello` with its whole keys, a commitment to a random nonce of its own and whether it got the admin's code as text; the admin's device checks the
 *    keys against the hash it scanned, and that the sender's Trystero user id is the one of those keys, so whoever is on the line holds the key; only that one phone is listened
 *    to from then on;
 * 2. the admin's device sends `intro` with its own keys (checked the same way against the code the new device scanned), a nonce of its own and whether it got the new device's
 *    code as text (for a device the admin refuses, one it removed before, `refused` with the admin's keys comes instead, so that the device can say so; nothing else is sent to it);
 * 3. the new device answers with `reveal`, its nonce; the admin's device checks it against the commitment (a mismatch blocks the sender and ends it: `stopped`). Now both
 *    sides can work out the check code (src/crypto/joining.ts), which depends on both nonces: the new device committed to its nonce before it saw the admin's, so neither can pick
 *    a nonce to make two different pairs of codes agree (review F8);
 * 4. if either side got the other's code as text (a typed or pasted code, or a link: review F9), the two people compare the check codes, and the admin's person says "Matches":
 *    only then does the admin's device send `names`, what the new device shows before it goes on (the group and the admin; nothing of the members' names). If both scanned, nothing is
 *    to be compared and `names` follow at once. (Review F18: a swapped code never learns the group's name.) `refused` goes before the comparison: it tells a man in the middle only
 *    that these keys were removed;
 * 5. the new device's user confirms: `go`, with the rank of the list it holds if it holds one (a listed device that was away comes back this way); the admin's side takes it only after
 *    it sent `names`;
 * 6. the admin's side (its user picks the player, kind and label, and signs with the passkey in src/members-link.ts) sends `welcome`: the lists and the gift.
 * `stopped`: either person said the check codes differ (or went back); the other side is told, so that neither waits for nothing.
 * The room is left once the welcome is sent, or after `expires`.
 */

const SIZES = { hello: 16 * 1024, intro: 16 * 1024, reveal: 1024, names: 16 * 1024, refused: 16 * 1024, stopped: 1024, go: 4 * 1024, welcome: MAX_RECEIVE }
const NAMES = ['hello', 'intro', 'reveal', 'names', 'refused', 'stopped', 'go', 'welcome'] as const
type Name = (typeof NAMES)[number]
const MAX_BAD_HELLOS = 5
export const EXPIRES = 10 * 60_000

/** What the new device shows before it goes on: the group and who is its admin. Plain text, and only that. */
export interface Intro {
  group: string
  groupName: string
  adminName: string
}

function readIntro(body: Record<string, unknown>): Intro | null {
  const { group, groupName, adminName } = body
  const ok = (value: unknown, max: number): value is string => typeof value === 'string' && value.length >= 1 && value.length <= max
  return ok(group, 100) && /^[A-Za-z0-9_-]+$/.test(group) && ok(groupName, 100) && ok(adminName, 100) ? { group, groupName, adminName } : null
}

export interface Candidate {
  /** The phone id: what the new device's code showed. */
  id: string
  keys: PublicKeys
  userId: string
  /** The check code of both codes and both nonces; empty for a refused device, which gets no nonce. */
  check: string
  /** Either side got the other's code as text: the two people compare the check codes before the admin goes on (`introduce`). */
  compare: boolean
}

export interface JoinOptions {
  keys: PhoneKeys
  own: PairCode
  scanned: PairCode
  join?: JoinRoom
  expires?: number
  /** This side got the other's code as text (typed, pasted, or a link), not by scanning it: the check code is compared. */
  byText?: boolean
  /** This side's nonce; made at random if not given (a test gives one). */
  nonce?: string
}

interface Opened {
  actions: Record<Name, Port>
  publicKeys: PublicKeys
  userId: string
  room: ReturnType<JoinRoom>
  gate: Gate
  close: () => Promise<void>
}

async function open({ keys, own, scanned, join = joinReal, expires = EXPIRES }: JoinOptions, locked: () => string | null): Promise<Opened> {
  const [publicKeys, place] = [await publicKeysOf(keys), await joiningRoom(own, scanned)]
  const identity = await lineIdentity(keys, publicKeys)
  const gate = new Gate(userId => userId !== identity.userId && (locked() === null || locked() === userId), SIZES, undefined)
  const room = join({ appId: APP_ID, password: place.password, identity, maxReceiveBytes: MAX_RECEIVE }, place.name)
  const actions = Object.fromEntries(NAMES.map(name => [name, room.makeAction(name)])) as Record<Name, Port>
  for (const name of NAMES) actions[name].onReceive(from => gate.allow(name, from))
  let closed = false
  const timer = setTimeout(() => void close(), expires)
  const close = async () => {
    clearTimeout(timer)
    if (closed) return
    closed = true
    await room.leave()
  }
  return { actions, publicKeys, userId: identity.userId, room, gate, close }
}

export interface AdminSide {
  /** The new device, once its keys have been checked against its code and its nonce against its commitment. A refused device comes at once, with no check code. */
  candidate: Promise<Candidate>
  /** Sends `names` once, after the two people said the check codes match. Without anything to compare this is done at once. Does nothing for a refused device. */
  introduce: () => Promise<void>
  /** Its user confirmed (`go`); the rank of the list it holds, null if it holds none. */
  went: Promise<{ rank: Rank | null }>
  /** Sends the welcome (after `went`) and leaves the room. */
  welcome: (welcome: Welcome) => Promise<void>
  /** The new device's person stopped (the check codes differ), or it sent a reveal that is not its commitment: nothing will come. */
  stopped: Promise<void>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  close: () => Promise<void>
}

export async function joinAsAdmin(options: JoinOptions & { intro: Intro; refuses?: (id: string) => Promise<boolean> }): Promise<AdminSide> {
  let who: { peerId: string; userId: string } | null = null
  /** What `hello` said, kept until the reveal. */
  let pending: { keys: PublicKeys; commit: string; compare: boolean } | null = null
  let namesSent = false
  let isRefused = false
  const [candidate, resolveCandidate] = deferred<Candidate>()
  const [went, resolveWent] = deferred<{ rank: Rank | null }>()
  const [stopped, resolveStopped] = deferred<void>()
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  const bad = new Map<string, number>()
  const [nonce, suite] = [options.nonce ?? newJoinNonce(), pairSuite(options.own, options.scanned)]

  const introduce = async () => {
    await candidate
    if (namesSent || isRefused || !who) return
    namesSent = true
    await actions.names.send(message({ ...options.intro }), { target: who.peerId }).catch(error => note('send failed', kindOf(error)))
  }

  actions.hello.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const body = parse(text)
    const keys = await keysOfCode(body?.keys, options.scanned).catch(() => null)
    const commit = readCommit(body?.commit)
    // The keys have to be the scanned ones, and the phone on the line has to hold the connection key of those keys.
    if (!keys || !commit || await userIdOf(keys) !== userId) {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    if (who) return
    who = { peerId, userId }
    note('joining', 'candidate')
    const refused = await options.refuses?.(options.scanned.hash).catch(() => false)
    if (refused) {
      isRefused = true
      resolveCandidate({ id: options.scanned.hash, keys, userId, check: '', compare: false })
      await actions.refused.send(message({ keys: wireKeys(opened.publicKeys) }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
      return
    }
    pending = { keys, commit, compare: options.byText === true || body?.text === true }
    await actions.intro.send(message({ keys: wireKeys(opened.publicKeys), nonce, text: options.byText === true }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
  })
  actions.reveal.onMessage(async (text, { userId }) => {
    const waiting = pending
    if (userId !== who?.userId || !waiting) return
    pending = null
    const revealed = readNonce(parse(text)?.nonce)
    if (!revealed || await commitTo(suite, revealed) !== waiting.commit) {
      // Not the nonce it committed to: it changed its mind after it saw ours. That ends here, and the sender is not listened to again.
      note('joining', 'bad reveal')
      gate.block(userId)
      resolveStopped()
      return
    }
    resolveCandidate({ id: options.scanned.hash, keys: waiting.keys, userId, check: await checkCode(options.own, options.scanned, { admin: nonce, device: revealed }), compare: waiting.compare })
    // Nothing to compare when both scanned: the names go at once.
    if (!waiting.compare) await introduce()
  })
  actions.stopped.onMessage((_, { userId }) => userId === who?.userId && resolveStopped())
  actions.go.onMessage((text, { userId }) => {
    if (userId !== who?.userId || !namesSent) return
    const message = parse(text)
    const rank = message?.rank === null ? null : readRank(message?.rank)
    if (message && (message.rank === null || rank)) resolveWent({ rank })
  })
  return {
    candidate, went, stopped, introduce,
    stop: () => stopping(actions, opened),
    welcome: async welcome => {
      if (!who) throw new RangeError('Nobody has joined this room')
      await went
      await actions.welcome.send(message({ ...welcome }), { target: who.peerId })
      await opened.close()
    },
    close: opened.close,
  }
}

export interface NewSide {
  /** The check code of both codes and both nonces, once the admin's keys and nonce are in (the admin's `intro` message). */
  check: Promise<string>
  /** Either side got the other's code as text: the two people compare the check codes, and the admin's person says "Matches" before `intro` comes. */
  compare: Promise<boolean>
  /** The group and the admin, once the admin's person has said the codes match (at once when both scanned). */
  intro: Promise<Intro>
  /** The admin's device refused this device (it removed it before): it has to join with new keys. Instead of `intro`. */
  refused: Promise<void>
  /** The admin's person stopped (the check codes differ): nothing will come. */
  stopped: Promise<void>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  /** The user confirmed (after `intro`). `rank`: the list this device holds for the group in the intro, if any. */
  go: (rank: Rank | null) => Promise<void>
  /** The welcome from the admin's device, to be opened with `openWelcome` (or taken list by list by a device that holds one). */
  welcome: Promise<Welcome>
  close: () => Promise<void>
}

/** `scanned` is the admin's code. */
export async function joinAsNew(options: JoinOptions): Promise<NewSide> {
  let who: { peerId: string; userId: string } | null = null
  let named = false
  const [check, resolveCheck] = deferred<string>()
  const [compare, resolveCompare] = deferred<boolean>()
  const [intro, resolveIntro] = deferred<Intro>()
  const [welcome, resolveWelcome] = deferred<Welcome>()
  const [refused, resolveRefused] = deferred<void>()
  const [stopped, resolveStopped] = deferred<void>()
  // The commitment is worked out before the room is joined: a peer that is there already is announced at once, and the hello is sent then.
  const nonce = options.nonce ?? newJoinNonce()
  const commit = await commitTo(pairSuite(options.own, options.scanned), nonce)
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  const bad = new Map<string, number>()
  const hello = message({ keys: wireKeys(opened.publicKeys), commit, text: options.byText === true })

  opened.room.onPeerJoin(({ peerId }) => void actions.hello.send(hello, { target: peerId }).catch(error => note('send failed', kindOf(error))))
  actions.intro.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const body = parse(text)
    const keys = await keysOfCode(body?.keys, options.scanned).catch(() => null)
    const adminNonce = readNonce(body?.nonce)
    const textFlag = body?.text
    if (!keys || !adminNonce || (textFlag !== undefined && typeof textFlag !== 'boolean') || await userIdOf(keys) !== userId) {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    if (who) return
    who = { peerId, userId }
    await actions.reveal.send(message({ nonce }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
    resolveCompare(options.byText === true || textFlag === true)
    resolveCheck(await checkCode(options.own, options.scanned, { admin: adminNonce, device: nonce }))
  })
  actions.names.onMessage((text, { userId }) => {
    const body = parse(text)
    const read = body && readIntro(body)
    if (userId === who?.userId && !named && read) {
      named = true
      resolveIntro(read)
    }
  })
  actions.stopped.onMessage((_, { userId }) => userId === who?.userId && resolveStopped())
  actions.refused.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const keys = await keysOfCode(parse(text)?.keys, options.scanned).catch(() => null)
    if (!keys || await userIdOf(keys) !== userId) return
    if (who) return
    who = { peerId, userId }
    resolveRefused()
  })
  actions.welcome.onMessage((text, { userId }) => {
    const body = parse(text)
    if (userId === who?.userId && named && body && Array.isArray(body.lists)) resolveWelcome({ lists: body.lists, gift: body.gift })
  })
  return {
    check, compare, intro, refused, stopped, welcome,
    stop: () => stopping(actions, opened),
    go: async rank => {
      if (!who || !named) throw new RangeError('The admin has not answered yet')
      await actions.go.send(message({ rank }), { target: who.peerId })
    },
    close: opened.close,
  }
}

/** Tells whoever is in the room that this side stopped (nothing is sent if nobody is), then leaves. */
async function stopping(actions: Record<Name, Port>, opened: Opened): Promise<void> {
  await actions.stopped.send(message({})).catch(error => note('send failed', kindOf(error)))
  await opened.close()
}

function deferred<T>(): [Promise<T>, (value: T) => void] {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return [promise, resolve]
}

