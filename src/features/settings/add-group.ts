import { db } from '../../db/database'
import { joinGroup, startGroup } from '../../db/group'
import { addGroup, chooseGroup, listGroups, placeFor, type PhoneGroup } from '../../db/groups'
import { keepData } from '../../db/keep-data'
import { groupId, newKey } from '../../sync/group-key'
import { showNext, startAnew } from './next-start'

/**
 * Joining, starting and switching groups from Settings (et-28, docs/groups-design.md). Each returns true when the open group's page is what
 * follows, here; otherwise the app starts anew with the other group open.
 */

/**
 * A group's key, scanned or typed: a group this phone has opens, and its page says "You're already in …"; a new one is joined at once, in
 * the open database on a phone in no group, else in one of its own.
 */
export async function useKey(key: string): Promise<boolean> {
  const place = await placeFor(db, key, await groupId(key))
  if ('have' in place) {
    if (!place.have.open) return switchTo(place.have.database, { page: 'group', already: true })
    showNext({ already: true })
    return true
  }
  await addGroup(db, place.database, into => joinGroup(into, key))
  void keepData()
  return place.here || switchTo(place.database, { page: 'group' })
}

/**
 * New groups are paused until the security update (Norman, 2026-12-20): groups started now would have to move. Only builds made with
 * VITE_NEW_GROUPS=on, as the e2e tests' are, still start them.
 */
export const NEW_GROUPS = import.meta.env.VITE_NEW_GROUPS === 'on'

/** Starts a new group, with its name and your own; its page then says "… is ready". */
export async function startNew(groupName: string, myName: string): Promise<boolean> {
  if (!NEW_GROUPS) throw new Error('New groups are paused')
  const key = await newKey()
  const place = await placeFor(db, key, await groupId(key))
  if ('have' in place) throw new Error('A new key that a group has already')
  await addGroup(db, place.database, into => startGroup(into, key, groupName, myName))
  void keepData()
  if (!place.here) return switchTo(place.database, { page: 'group', started: true })
  showNext({ started: true })
  return true
}

/** Opens another group: the app starts anew with it, on Settings' first page unless told otherwise. Never during a game. */
export function switchTo(database: string, shown: Parameters<typeof startAnew>[0] = { page: 'settings' }): false {
  chooseGroup(database)
  startAnew(shown)
  return false
}

/** The group on this phone that a file or link with this group id belongs to, or null. */
export async function groupWithId(id: string): Promise<PhoneGroup | null> {
  for (const group of await listGroups(db)) if ((await groupId(group.key)) === id) return group
  return null
}
