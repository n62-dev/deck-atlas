import type { ListPhone, MemberList } from '../crypto/list'
import { currentList, type DoorRow, type MembersDatabase } from './members-database'

/**
 * The door to the old room (docs/members-design.md section 1, M6c). After a removal the admin's phone and a server (the Pi) also stay in the room of the secret they left,
 * to hand the admin's gift to listed phones that were away; no other device does (round 2). One door at a time: the record of the newest one replaces the one before. It is open for
 * `DOOR_MS`, also when every listed phone has been seen: a removed phone is told there that it was removed, and nobody knows when it comes back (Norman, 2026-12-24). The record is kept on every phone, and stays after the door closes, so that a phone seen later is still counted and the admin's panel
 * can say which phones were not seen ("Away since").
 */

export const DOOR_MS = 30 * 24 * 60 * 60 * 1000

/** This phone has moved on from the room of secret `number`: opens its door, and drops the record of an older one. */
export async function openDoorRecord(db: MembersDatabase, number: number, now: number): Promise<void> {
  await db.transaction('rw', db.doors, async () => {
    await db.doors.clear()
    await db.doors.put({ number, openedAt: now, seen: [] })
  })
}

export async function currentDoor(db: MembersDatabase): Promise<DoorRow | null> {
  return (await db.doors.orderBy('number').last()) ?? null
}

/** Phones (their ids) seen in the room of secret `room`, which counts as the new room only if it is newer than the door's. */
export async function markSeen(db: MembersDatabase, ids: string[], room: number): Promise<void> {
  await db.transaction('rw', db.doors, async () => {
    const door = await currentDoor(db)
    if (!door || door.number >= room || ids.every(id => door.seen.includes(id))) return
    await db.doors.update(door.number, { seen: [...new Set([...door.seen, ...ids])] })
  })
}

/** The phones of the list other than this one that were not seen in the new room. */
const unseen = (door: DoorRow, list: MemberList, ownId: string): ListPhone[] => list.phones.filter(phone => phone.id !== ownId && !door.seen.includes(phone.id))

/** Does this phone hold the door at all: only the admin's phone and a server (the Pi, always on) do. A member's device doesn't (round 2: less load, and a removed device sees fewer addresses). */
export const keepsDoor = (list: MemberList, ownId: string): boolean => list.admin.phone === ownId || list.phones.some(phone => phone.id === ownId && phone.kind === 'server')

/**
 * Is the door's time still running: this phone is still on the list, the 30 days aren't up, and someone may still come to it: a removed phone or an unseen one. Only a removal makes a new
 * secret (`makeNextSecret`), so a passkey change, a handover or a Fresh start opens no door; without a removed phone (a recovery brought it back) the door closes once all were seen.
 */
const inTime = (door: DoorRow, list: MemberList, ownId: string, now: number): boolean =>
  list.phones.some(phone => phone.id === ownId) && now - door.openedAt < DOOR_MS && (list.removed.length > 0 || unseen(door, list, ownId).length > 0)

/** Is the door to be kept open by this phone: it is the admin's or a server, and the door's time is still running? */
export function doorIsOpen(door: DoorRow, list: MemberList, ownId: string, now: number): boolean {
  return keepsDoor(list, ownId) && inTime(door, list, ownId, now)
}

/**
 * For the admin panel (M6b): the phones of the list that were not seen in the new room once the door has closed, with the time the door opened ("Away since").
 * Empty while the door is open, or when everyone was seen.
 */
export async function awayDevices(db: MembersDatabase, ownId: string, now: number): Promise<{ phone: ListPhone; since: number }[]> {
  const [door, list] = [await currentDoor(db), await currentList(db)]
  if (!door || !list || inTime(door, list, ownId, now)) return []
  return unseen(door, list, ownId).map(phone => ({ phone, since: door.openedAt }))
}
