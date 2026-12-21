import { lineIdentity } from '../crypto/identity'
import { joiningRoom, type PairCode } from '../crypto/joining'
import { publicKeysOf, type PhoneKeys, type PublicKeys } from '../crypto/keys'
import { Gate } from './gate'
import { MAX_RECEIVE } from './limits'
import { kindOf, note } from './log'
import { message } from './members-wire'
import { APP_ID, joinReal, type JoinRoom, type Port } from './room-port'

/** What both sides of the one-time joining room (`joining-room.ts`) use: the room itself with its gate and actions, its limits, and the small helpers. */

export const SIZES = { hello: 16 * 1024, intro: 16 * 1024, reveal: 1024, names: 16 * 1024, refused: 16 * 1024, stopped: 1024, go: 4 * 1024, welcome: MAX_RECEIVE }
export const NAMES = ['hello', 'intro', 'reveal', 'names', 'refused', 'stopped', 'go', 'welcome'] as const
export type Name = (typeof NAMES)[number]
export const MAX_BAD_HELLOS = 5
export const EXPIRES = 10 * 60_000
/** The admin's side waits this long at most, after the welcome was sent, for the new device to leave. */
export const STAY = 20_000
/** The new device waits this long at most, after its `go`, for the welcome: the admin's person picks the player and signs in that time, with a passkey or a security key over NFC. */
export const WELCOME_WAIT = 3 * 60_000
/** The admin's side waits this long at most, before it sends the welcome, for a new device that dropped out of the room for a moment to come back. */
export const REJOIN_WAIT = 30_000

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
}

export interface Opened {
  actions: Record<Name, Port>
  publicKeys: PublicKeys
  userId: string
  room: ReturnType<JoinRoom>
  gate: Gate
  /** Settles when the room's time (`expires`) is up: the room is left then, and nothing more will come through it. */
  expired: Promise<void>
  close: () => Promise<void>
}

export async function open({ keys, own, scanned, join = joinReal, expires = EXPIRES }: JoinOptions, locked: () => string | null): Promise<Opened> {
  const [publicKeys, place] = [await publicKeysOf(keys), await joiningRoom(own, scanned)]
  const identity = await lineIdentity(keys, publicKeys)
  const gate = new Gate(userId => userId !== identity.userId && (locked() === null || locked() === userId), SIZES, undefined)
  const room = join({ appId: APP_ID, password: place.password, identity, maxReceiveBytes: MAX_RECEIVE }, place.name)
  room.onPeerLeave(() => note('joining', 'peer left'))
  const actions = Object.fromEntries(NAMES.map(name => [name, room.makeAction(name)])) as Record<Name, Port>
  for (const name of NAMES) actions[name].onReceive(from => gate.allow(name, from))
  let closed = false
  const [expired, resolveExpired] = deferred<void>()
  const timer = setTimeout(() => (resolveExpired(), void close()), expires)
  const close = async () => {
    clearTimeout(timer)
    if (closed) return
    closed = true
    await room.leave()
    note('joining', 'room left')
  }
  return { actions, publicKeys, userId: identity.userId, room, gate, expired, close }
}

/** Tells whoever is in the room that this side stopped (nothing is sent if nobody is), then leaves. */
export async function stopping(actions: Record<Name, Port>, opened: Opened): Promise<void> {
  await actions.stopped.send(message({})).catch(error => note('send failed', kindOf(error)))
  await opened.close()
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
