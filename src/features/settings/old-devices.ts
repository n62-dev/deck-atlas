import { dayOf } from '../../ui/when'

export interface OldDevice {
  id: string
  label: string
  added: number
  /** It never said that it got the group (`db/without-group.ts`). */
  noGroup: boolean
}

/**
 * The buttons that take a player's old devices off the list, by device id, each with a text of its own: by its label, else that it didn't get the group, else the day it was added.
 * Two that would read the same are numbered, the oldest first. Short, since a chip is one line; the player is the one picked above.
 */
export function removeTexts(who: string, devices: OldDevice[]): Map<string, string> {
  const text = ({ label, noGroup, added }: OldDevice) => (label ? `Remove ${who}’s ${label}` : noGroup ? 'Remove: didn’t get the group' : `Remove: added ${dayOf(new Date(added))}`)
  const sorted = [...devices].sort((a, b) => a.added - b.added)
  return new Map(sorted.map(one => {
    const same = sorted.filter(other => text(other) === text(one))
    return [one.id, same.length > 1 ? `${text(one)} (${same.indexOf(one) + 1})` : text(one)]
  }))
}
