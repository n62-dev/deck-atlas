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
}

export interface Opened {
  actions: Record<Name, Port>
  publicKeys: PublicKeys
  userId: string
  room: ReturnType<JoinRoom>
  gate: Gate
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
  const timer = setTimeout(() => void close(), expires)
  const close = async () => {
    clearTimeout(timer)
    if (closed) return
    closed = true
    await room.leave()
    note('joining', 'room left')
  }
  return { actions, publicKeys, userId: identity.userId, room, gate, close }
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

