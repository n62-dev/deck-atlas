import { lineIdentity, type LineIdentity } from '../crypto/identity'
import { publicKeysOf, type PhoneKeys } from '../crypto/keys'
import { Gate } from './gate'
import { MAX_RECEIVE, SIZES, type Rates } from './limits'
import { kindOf, note } from './log'
import { ACTIONS, message, readHello, type Name } from './members-wire'
import { olderOf, PROTOCOL } from './protocol'
import { APP_ID, joinReal, type JoinRoom, type Port } from './room-port'

/**
 * The door to the old room (docs/members-design.md section 1, M6c): the admin's phone and a server (the Pi) that have moved to the room of a newer secret also stay in the room of the one before
 * (no other device does; `keepsDoor` in `db/members-doors.ts`), to hand a phone of the list that was away the admin's gift of the newest secret. It sends nothing else and takes nothing: of what arrives, only a `hello` of
 * a listed phone is read, through the same `Gate` and its limits, and only to see that the phone is behind. Everything else is refused before it is put together.
 * A phone that isn't on the list (a stranger) is connected and ignored. The gift is sealed for each phone, so only those on the list it was made for can open it; this
 * sends it to those of the new list only.
 * A hello of another protocol version (`protocol.ts`) is not answered and is noted in the connection log, as `protocol mismatch`.
 * One more thing goes to a phone that the list removed, which stayed away and never learned it (Norman, 2026-12-21): the signed lists it needs to take the newest one, once
 * for each connection, as soon as it is there (`removed`: its user id is that of a removed phone's kept keys, which the handshake proves). Nothing else: no gift, no
 * edits, and nothing is read from it (the gate refuses all it sends). The removed phone takes them as any phone takes lists, and then shows its removed screen.
 */

export interface DoorOptions {
  keys: PhoneKeys
  /** The room of the old secret. */
  room: { name: string; password: string }
  /** The phones of the new list, by user id (`listedUsers`). */
  listed: Map<string, string>
  /** The number of the newest secret this phone holds, and the admin's gift for it. */
  secretNumber: () => Promise<number>
  gift: () => Promise<unknown | null>
  /** The user ids of the phones the newest list removed (`removedUsers`). */
  removed: Set<string>
  /** The signed lists a phone that is behind needs to take the newest one, in order, the newest last (`listsAbove` with no rank): the handover lists, then the current one. */
  lists: () => Promise<unknown[]>
  /** Asked before each gift: false once the door is to close (the time is up, everyone has been seen). */
  isOpen: () => Promise<boolean>
  join?: JoinRoom
  /** The protocol version this phone speaks (`PROTOCOL`); a test gives another. */
  protocol?: number
  limits?: { rates?: Rates; clock?: () => number }
}

export interface Door {
  /** Waits until nothing is on its way. */
  idle: () => Promise<void>
  leave: () => Promise<void>
}

export async function openDoor({ keys, room, listed, removed, lists, secretNumber, gift, isOpen, join = joinReal, protocol = PROTOCOL, limits = {} }: DoorOptions): Promise<Door> {
  const identity: LineIdentity = await lineIdentity(keys, await publicKeysOf(keys))
  const gate = new Gate(userId => userId !== identity.userId && listed.has(userId), SIZES, limits.rates, limits.clock)
  const port = join({ appId: APP_ID, password: room.password, identity, maxReceiveBytes: MAX_RECEIVE }, room.name)
  const actions = Object.fromEntries(ACTIONS.map(name => [name, port.makeAction(name)])) as Record<Name, Port>
  const given = new Set<string>()
  const pending = new Set<Promise<unknown>>()
  let left = false

  for (const name of ACTIONS) actions[name].onReceive(from => name === 'hello' && !left && gate.allow('hello', from))
  actions.hello.onMessage((text, { peerId }) => {
    const hello = readHello(text)
    if (!hello || given.has(peerId)) return
    // A phone of another protocol version is given nothing.
    if (olderOf(hello.protocol, protocol)) return void note('protocol', `mismatch ${hello.protocol} ${protocol}`)
    given.add(peerId)
    const work = (async () => {
      if (hello.secret >= (await secretNumber()) || !(await isOpen())) return
      const raw = await gift()
      if (raw && !left) await actions.gift.send(message({ gift: raw }), { target: peerId })
    })().catch(error => note('door failed', kindOf(error)))
    pending.add(work)
    void work.finally(() => pending.delete(work))
  })
  const told = new Set<string>()
  port.onPeerJoin(({ peerId, userId }) => {
    if (left || told.has(peerId) || userId === identity.userId || !removed.has(userId)) return
    told.add(peerId)
    const work = (async () => {
      for (const list of await lists()) if (!left) await actions.lists.send(message({ list }), { target: peerId })
    })().catch(error => note('door failed', kindOf(error)))
    pending.add(work)
    void work.finally(() => pending.delete(work))
  })
  port.onPeerLeave(({ peerId }) => {
    given.delete(peerId)
    told.delete(peerId)
  })
  port.onError(error => note('error', `${error.code}`))

  return {
    idle: async () => void (await Promise.allSettled([...pending])),
    leave: async () => {
      left = true
      await port.leave()
    },
  }
}
