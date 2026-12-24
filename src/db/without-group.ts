/**
 * The listed devices that never said they got the group (a joining that broke off after the admin's Add): the admin panel marks them. Known on the admin's phone that added them
 * only, in `localStorage` for each group. A device goes off it when it says so, is seen online in the group's room, or is taken off the list; leaving the group forgets them all.
 */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const key = (group: string) => `deck-atlas-without-group-${group}`

/** Their ids. Tests of the joining run without a storage: none then. */
export function withoutGroup(group: string, storage: Store | undefined = globalThis.localStorage): string[] {
  try {
    const ids: unknown = JSON.parse(storage?.getItem(key(group)) ?? '[]')
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

function keep(group: string, ids: string[], storage: Store | undefined): void {
  try {
    if (ids.length > 0) storage?.setItem(key(group), JSON.stringify(ids))
    else storage?.removeItem(key(group))
  } catch {
    // Without storage the device is not marked, as before.
  }
}

/** This device is about to be on the list, and has not said yet that it got the group. */
export const markWithoutGroup = (group: string, id: string, storage: Store | undefined = globalThis.localStorage): void =>
  keep(group, [...new Set([...withoutGroup(group, storage), id])], storage)

/** These devices got the group, or are off the list. */
export function clearWithoutGroup(group: string, ids: string[], storage: Store | undefined = globalThis.localStorage): void {
  const held = withoutGroup(group, storage)
  if (held.some(id => ids.includes(id))) keep(group, held.filter(id => !ids.includes(id)), storage)
}

export const forgetWithoutGroup = (group: string, storage: Store): void => storage.removeItem(key(group))
