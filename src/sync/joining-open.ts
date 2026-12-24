import { lineIdentity } from '../crypto/identity'
import { joiningRoom, type PairCode } from '../crypto/joining'
import { publicKeysOf, type PhoneKeys, type PublicKeys } from '../crypto/keys'
import { Gate } from './gate'
import { MAX_RECEIVE } from './limits'
import { kindOf, note } from './log'
import { message } from './members-wire'
import { olderOf, PROTOCOL, readProtocol } from './protocol'
import { APP_ID, joinReal, type Incoming, type JoinRoom, type PeerContext, type Port, type RoomPort } from './room-port'

/** What both sides of the one-time joining room (`joining-room.ts`) use: the room itself with its gate and actions, its limits, and the small helpers. */

export const SIZES = { hello: 16 * 1024, intro: 16 * 1024, reveal: 1024, names: 16 * 1024, refused: 16 * 1024, stopped: 1024, go: 4 * 1024, welcome: MAX_RECEIVE, got: 1024 }
export const NAMES = ['hello', 'intro', 'reveal', 'names', 'refused', 'stopped', 'go', 'welcome', 'got'] as const
export type Name = (typeof NAMES)[number]
export const MAX_BAD_HELLOS = 5
export const EXPIRES = 10 * 60_000
/** The admin's side waits this long at most, after the welcome was sent, for the new device to leave. */
export const STAY = 20_000
/** The new device waits this long at most, after its `go`, for the welcome: the admin's person picks the player and signs in that time, with a passkey or a security key over NFC. */
export const WELCOME_WAIT = 3 * 60_000
/** The admin's side waits this long at most, before it sends the welcome, for a new device that dropped out of the room for a moment to come back. */
export const REJOIN_WAIT = 45_000
/** The new device enters the room again this often while the admin's device is missing: long enough for an attempt to connect to succeed or fail. */
export const LOOK_AGAIN = 12_000
/** The new device waits this long at most, after its `got`, for the admin's device to leave (which it does once it has it). */
export const GOT_WAIT = 5000
/** The admin's side sends the welcome at most this often in one Add, each time the new device dropped out and came back. */
export const WELCOME_TRIES = 5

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
  /** The admin's side: how long it stays after the welcome (`STAY`). */
  stay?: number
  /** The new device's side: how long it waits for the welcome after its `go` (`WELCOME_WAIT`). */
  welcomeWait?: number
  /** The admin's side: how long it waits for a new device that dropped out before the welcome to come back (`REJOIN_WAIT`). */
  rejoinWait?: number
  /** The new device's side: how often it enters the room again while the admin's device is missing (`LOOK_AGAIN`). */
  lookAgain?: number
  /** The new device's side: called with true when the admin's device is missing, and with false when it is back. */
  onMissing?: (missing: boolean) => void
  /** The new device's side: it says `got` once it has taken the welcome in, and the admin's side counts on nothing less. Left out, it is a device of a build before that (23 Dec 2026). */
  confirms?: boolean
  /** The protocol version this side speaks (`PROTOCOL`); a test gives another. */
  protocol?: number
}

export interface Opened {
  actions: Record<Name, Port>
  /** A message of this action starts arriving from a peer the gate lets through (before it is put together; a bulk one takes a while). */
  onStart: (name: Name, handler: (from: Incoming) => unknown) => void
  publicKeys: PublicKeys
  userId: string
  room: Joined
  gate: Gate
  /** Settles when the room's time (`expires`) is up: the room is left then, and nothing more will come through it. */
  expired: Promise<void>
  /** The room is left, or being left (`close` was called, or its time was up): nothing can be sent through it any more. */
  isClosed: () => boolean
  /** Leaves the room and enters it again, to be found anew. Not while the phone is offline. */
  enterAgain: () => void
  close: () => Promise<void>
}

/** The room as the two sides use it: it can be left and entered again (`open`), so only handlers are registered here, not on a Trystero room. */
export interface Joined {
  onPeerJoin: RoomPort['onPeerJoin']
  onPeerLeave: RoomPort['onPeerLeave']
}

export async function open({ keys, own, scanned, join = joinReal, expires = EXPIRES }: JoinOptions, locked: () => string | null): Promise<Opened> {
  const [publicKeys, place] = [await publicKeysOf(keys), await joiningRoom(own, scanned)]
  const identity = await lineIdentity(keys, publicKeys)
  const gate = new Gate(userId => userId !== identity.userId && (locked() === null || locked() === userId), SIZES, undefined)
  // The handlers of both sides are kept here and put on each room that is entered: the same name, password and identity again (`rejoin`).
  const [joins, leaves] = [new Array<(peer: PeerContext) => unknown>(), new Array<(peer: PeerContext) => unknown>()]
  const messages = Object.fromEntries(NAMES.map(name => [name, new Array<(text: string, from: PeerContext) => unknown>()])) as Record<Name, ((text: string, from: PeerContext) => unknown)[]>
  const starts = Object.fromEntries(NAMES.map(name => [name, new Array<(from: Incoming) => unknown>()])) as Record<Name, ((from: Incoming) => unknown)[]>
  let ports = {} as Record<Name, Port>
  const enter = () => {
    note('joining', 'room opened')
    const room = join({ appId: APP_ID, password: place.password, identity, maxReceiveBytes: MAX_RECEIVE }, place.name)
    room.onPeerJoin(peer => joins.forEach(handler => handler(peer)))
    room.onPeerLeave(peer => (note('joining', 'peer left'), leaves.forEach(handler => handler(peer))))
    ports = Object.fromEntries(NAMES.map(name => [name, room.makeAction(name)])) as Record<Name, Port>
    for (const name of NAMES) {
      ports[name].onReceive(from => {
        const allowed = gate.allow(name, from)
        if (allowed) starts[name].forEach(handler => handler(from))
        return allowed
      })
      ports[name].onMessage((text, from) => messages[name].forEach(handler => handler(text, from)))
    }
    return room
  }
  let current = enter()
  const portOf = (name: Name): Port => ({
    send: (data, options) => ports[name].send(data, options),
    onMessage: handler => void messages[name].push(handler),
    onReceive: () => {},
  })
  const actions = Object.fromEntries(NAMES.map(name => [name, portOf(name)])) as Record<Name, Port>
  const room: Joined = { onPeerJoin: handler => void joins.push(handler), onPeerLeave: handler => void leaves.push(handler) }
  let closed = false
  const [expired, resolveExpired] = deferred<void>()
  const timer = setTimeout(() => (resolveExpired(), void close()), expires)
  // Trystero announces itself in a room quickly at first and then only once a minute, and a phone that was hidden may have missed the quick ones: while nobody was found
  // (`locked()` is null), coming back to the front leaves the room and enters it again, so that the quick announcements start again.
  let queue: Promise<unknown> | null = null
  const rejoin = (needed: () => boolean) => {
    queue = (queue ?? Promise.resolve()).then(async () => {
      if (closed || !needed()) return
      await current.leave()
      if (closed) return
      current = enter()
      note('joining', 'rejoined')
    }).catch(error => note('send failed', kindOf(error)))
  }
  const shown = () => globalThis.document?.visibilityState === 'visible' && rejoin(() => locked() === null)
  globalThis.document?.addEventListener('visibilitychange', shown)
  const close = async () => {
    clearTimeout(timer)
    if (closed) return
    closed = true
    globalThis.document?.removeEventListener('visibilitychange', shown)
    if (queue) await queue
    await current.leave()
    note('joining', 'room left')
  }
  return { actions, onStart: (name, handler) => void starts[name].push(handler), publicKeys, userId: identity.userId, room, gate, expired, isClosed: () => closed, enterAgain: () => rejoin(() => globalThis.navigator?.onLine !== false), close }
}

/** Tells whoever is in the room that this side stopped (nothing is sent if nobody is), then leaves. */
export async function stopping(actions: Record<Name, Port>, opened: Opened): Promise<void> {
  await actions.stopped.send(message({})).catch(error => note('send failed', kindOf(error)))
  await opened.close()
}

/**
 * What the other side's `hello` (or `intro`) says about its protocol version: `'bad'` if it is no version at all (counted like a bad message), `'same'`, or which device is the
 * older one (`olderOf`); the difference is noted in the connection log. Used by both sides, for a first message and for one that comes again.
 */
export function versionOf(body: Record<string, unknown> | null, ours: number = PROTOCOL): 'bad' | 'same' | 'this' | 'other' {
  const theirs = readProtocol(body?.protocol)
  if (theirs === null) return 'bad'
  const older = olderOf(theirs, ours)
  if (older) note('protocol', `mismatch ${theirs} ${ours}`)
  return older ?? 'same'
}

export function deferred<T>(): [Promise<T>, (value: T) => void] {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return [promise, resolve]
}

/** What the new device shows before it goes on: the group and who is its admin. Plain text, and only that. */
export interface Intro {
  group: string
  groupName: string
  adminName: string
}

export function readIntro(body: Record<string, unknown>): Intro | null {
  const { group, groupName, adminName } = body
  const ok = (value: unknown, max: number): value is string => typeof value === 'string' && value.length >= 1 && value.length <= max
  return ok(group, 100) && /^[A-Za-z0-9_-]+$/.test(group) && ok(groupName, 100) && ok(adminName, 100) ? { group, groupName, adminName } : null
}
