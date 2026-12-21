import { lineIdentity, userIdOf } from '../crypto/identity'
import { checkCode, joiningRoom, keysOfCode, type PairCode, type Welcome } from '../crypto/joining'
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
 * 1. the new device sends `hello` with its whole keys; the admin's device checks them against the hash it scanned, and that the sender's Trystero user id is the
 *    one of those keys, so whoever is on the line holds the key; only that one phone is listened to from then on;
 * 2. the admin's device sends `intro` with its own keys (checked the same way against the code the new device scanned) and what the new device shows before it goes on
 *    (the group and the admin; nothing of the members' names); nothing from the new device but its keys has been asked for;
 *    (for a device the admin refuses, one it removed before, `refused` with the admin's keys comes instead of `intro`, so that the device can say so; nothing else is sent to it)
 * 3. the new device's user confirms: `go`, with the rank of the list it holds if it holds one (a listed device that was away comes back this way);
 * 4. the admin's side (its user picks the player, kind and label, and signs with the passkey in src/members-link.ts) sends `welcome`: the lists and the gift.
 * `stopped`: either person said the check codes differ (or went back); the other side is told, so that neither waits for nothing.
 * The room is left once the welcome is sent, or after `expires`.
 */

const SIZES = { hello: 16 * 1024, intro: 16 * 1024, refused: 16 * 1024, stopped: 1024, go: 4 * 1024, welcome: MAX_RECEIVE }
const NAMES = ['hello', 'intro', 'refused', 'stopped', 'go', 'welcome'] as const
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
  /** To compare out loud when the code was typed, not scanned. */
  check: string
}

export interface JoinOptions {
  keys: PhoneKeys
  own: PairCode
  scanned: PairCode
  join?: JoinRoom
  expires?: number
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
  /** The new device, once its keys have been checked against its code. */
  candidate: Promise<Candidate>
  /** Its user confirmed (`go`); the rank of the list it holds, null if it holds none. */
  went: Promise<{ rank: Rank | null }>
  /** Sends the welcome (after `went`) and leaves the room. */
  welcome: (welcome: Welcome) => Promise<void>
  /** The new device's person stopped (the check codes differ): nothing will come. */
  stopped: Promise<void>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  close: () => Promise<void>
}

export async function joinAsAdmin(options: JoinOptions & { intro: Intro; refuses?: (id: string) => Promise<boolean> }): Promise<AdminSide> {
  let who: { peerId: string; userId: string } | null = null
  const [candidate, resolveCandidate] = deferred<Candidate>()
  const [went, resolveWent] = deferred<{ rank: Rank | null }>()
  const [stopped, resolveStopped] = deferred<void>()
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  const bad = new Map<string, number>()

  actions.hello.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const keys = await keysOfCode(parse(text)?.keys, options.scanned).catch(() => null)
    // The keys have to be the scanned ones, and the phone on the line has to hold the connection key of those keys.
    if (!keys || await userIdOf(keys) !== userId) {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    who = { peerId, userId }
    note('joining', 'candidate')
    resolveCandidate({ id: options.scanned.hash, keys, userId, check: await checkCode(options.own, options.scanned) })
    const refused = await options.refuses?.(options.scanned.hash).catch(() => false)
    const [action, body] = refused ? [actions.refused, {}] : [actions.intro, options.intro]
    await action.send(message({ keys: wireKeys(opened.publicKeys), ...body }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
  })
  actions.stopped.onMessage((_, { userId }) => userId === who?.userId && resolveStopped())
  actions.go.onMessage((text, { userId }) => {
    if (userId !== who?.userId) return
    const message = parse(text)
    const rank = message?.rank === null ? null : readRank(message?.rank)
    if (message && (message.rank === null || rank)) resolveWent({ rank })
  })
  return {
    candidate, went, stopped,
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
  /** The admin's device, once its keys have been checked against the code scanned. */
  intro: Promise<Intro>
  /** The admin's device refused this device (it removed it before): it has to join with new keys. Instead of `intro`. */
  refused: Promise<void>
  /** The admin's person stopped (the check codes differ): nothing will come. */
  stopped: Promise<void>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  /** The user confirmed. `rank`: the list this device holds for the group in the intro, if any. */
  go: (rank: Rank | null) => Promise<void>
  /** The welcome from the admin's device, to be opened with `openWelcome` (or taken list by list by a device that holds one). */
  welcome: Promise<Welcome>
  close: () => Promise<void>
}

/** `scanned` is the admin's code. */
export async function joinAsNew(options: JoinOptions): Promise<NewSide> {
  let who: { peerId: string; userId: string } | null = null
  const [intro, resolveIntro] = deferred<Intro>()
  const [welcome, resolveWelcome] = deferred<Welcome>()
  const [refused, resolveRefused] = deferred<void>()
  const [stopped, resolveStopped] = deferred<void>()
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  const bad = new Map<string, number>()
  const hello = message({ keys: wireKeys(opened.publicKeys) })

  opened.room.onPeerJoin(({ peerId }) => void actions.hello.send(hello, { target: peerId }).catch(error => note('send failed', kindOf(error))))
  actions.intro.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const body = parse(text)
    const keys = await keysOfCode(body?.keys, options.scanned).catch(() => null)
    const read = body && readIntro(body)
    if (!keys || !read || await userIdOf(keys) !== userId) {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    who = { peerId, userId }
    resolveIntro(read)
  })
  actions.stopped.onMessage((_, { userId }) => userId === who?.userId && resolveStopped())
  actions.refused.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const keys = await keysOfCode(parse(text)?.keys, options.scanned).catch(() => null)
    if (!keys || await userIdOf(keys) !== userId) return
    who = { peerId, userId }
    resolveRefused()
  })
  actions.welcome.onMessage((text, { userId }) => {
    const body = parse(text)
    if (userId === who?.userId && body && Array.isArray(body.lists)) resolveWelcome({ lists: body.lists, gift: body.gift })
  })
  return {
    intro, refused, stopped, welcome,
    stop: () => stopping(actions, opened),
    go: async rank => {
      if (!who) throw new RangeError('The admin has not answered yet')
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

