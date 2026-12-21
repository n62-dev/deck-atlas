import type { ListPhone, MemberList } from '../crypto/list'
import { currentList, type DoorRow, type MembersDatabase } from './members-database'

/**
 * The door to the old room (docs/members-design.md section 1, M6c). After a removal a phone also stays in the room of the secret it left, to hand the admin's gift
 * to listed phones that were away. One door at a time: the record of the newest one replaces the one before. It is open until every other phone of the list has
 * been seen in the new room, or `DOOR_MS` after it was opened. The record stays after that, so that a phone seen later is still counted and the admin's panel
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

/** Is the door to be kept open: this phone is still on the list, a phone is still unseen and the time isn't up? */
export function doorIsOpen(door: DoorRow, list: MemberList, ownId: string, now: number): boolean {
  return list.phones.some(phone => phone.id === ownId) && now - door.openedAt < DOOR_MS && unseen(door, list, ownId).length > 0
}

/**
 * For the admin panel (M6b): the phones of the list that were not seen in the new room once the door has closed, with the time the door opened ("Away since").
 * Empty while the door is open, or when everyone was seen.
 */
export async function awayDevices(db: MembersDatabase, ownId: string, now: number): Promise<{ phone: ListPhone; since: number }[]> {
  const [door, list] = [await currentDoor(db), await currentList(db)]
  if (!door || !list || doorIsOpen(door, list, ownId, now)) return []
  return unseen(door, list, ownId).map(phone => ({ phone, since: door.openedAt }))
}
