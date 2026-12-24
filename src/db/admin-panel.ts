import { kindOf } from '../core/fields'
import { DEVICE_PASSKEY, type ListPhone, type RemovedPhone } from '../crypto/list'
import type { Database } from './database'
import { freshStart, type FreshStartOptions } from './fresh-start'
import { awayDevices } from './members-doors'
import { currentList, type MembersDatabase } from './members-database'
import { listSnapshots } from './snapshots'
import { withoutGroup } from './without-group'

/** What the admin panel shows (docs/members-design.md sections 1, 4 and 5): the devices and what a Fresh start would change. Reading only. */

export interface DeviceRow {
  id: string
  /** The device's name as the admin typed it, and its label if its player has two or more devices (or it is a server). */
  name: string
  label: string
  server: boolean
  /** This device; the admin's own can't be removed. */
  own: boolean
  /** When the door to the old room closed on it still away; null if it is not away. */
  awaySince: number | null
  /** It was added here but never said that it got the group. */
  noGroup: boolean
}

/** Every listed device, the admin's own first. A label shows only for a player with two or more devices, and always for a server (`readList` requires one). */
export async function readDevices(db: Database, now = Date.now()): Promise<DeviceRow[]> {
  return devicesOf(db, (await db.thisPhone())?.id ?? '', now)
}

export async function devicesOf(db: MembersDatabase, own: string, now = Date.now()): Promise<DeviceRow[]> {
  const list = await currentList(db)
  if (!list) return []
  const away = new Map((await awayDevices(db, own, now)).map(({ phone, since }) => [phone.id, since]))
  const without = withoutGroup(list.group)
  const count = (player: string) => list.phones.filter(phone => phone.kind === 'device' && phone.player === player).length
  const row = (phone: ListPhone): DeviceRow => ({
    id: phone.id, name: phone.name, server: phone.kind === 'server', own: phone.id === own, awaySince: away.get(phone.id) ?? null, noGroup: without.includes(phone.id),
    label: phone.kind === 'server' || count(phone.player) >= 2 ? phone.label : '',
  })
  return [...list.phones].sort((a, b) => Number(b.id === own) - Number(a.id === own) || a.name.localeCompare(b.name)).map(row)
}

/** The devices taken off the list, newest first: the signed list names them and says when. */
export async function readRemoved(db: MembersDatabase): Promise<RemovedPhone[]> {
  return [...((await currentList(db))?.removed ?? [])].sort((a, b) => b.at - a.at)
}

export interface FreshPreview {
  /** What would be taken back or changed, by kind. */
  games: number
  decks: number
  players: number
  /** One line for each record that would change, for the fold. */
  names: string[]
  /** From a snapshot: how many of its edits this phone no longer holds, so that they can't come back. */
  missing: number
  /** How many devices stay on the list without a player in the data afterwards (`FreshStart.lost`). */
  lost: number
}

/** What a Fresh start from today's data (nothing) or a snapshot would change; null if it can't be made. */
export async function previewFreshStart(db: MembersDatabase, options: Omit<FreshStartOptions, 'remove'> = {}, now = Date.now()): Promise<FreshPreview | null> {
  const start = await freshStart(db, options, now)
  if (!start) return null
  const preview: FreshPreview = { games: 0, decks: 0, players: 0, names: [], missing: start.missing, lost: start.lost }
  for (const id of start.changed) {
    const kind = kindOf(id)
    const record = (await db.records.get(id)) as { name?: string; commander?: string; playedAt?: number } | undefined
    if (kind === 'games') preview.games++
    else if (kind === 'decks') preview.decks++
    else if (kind === 'players') preview.players++
    else continue
    preview.names.push(kind === 'games' ? `Game ${record?.playedAt ? new Date(record.playedAt).toDateString() : id}` : `${kind === 'decks' ? 'Deck' : 'Player'} ${record?.commander ?? record?.name ?? id}`)
  }
  return preview
}

/** The weekly snapshots, newest first. */
export async function readSnapshots(db: MembersDatabase): Promise<number[]> {
  return (await listSnapshots(db)).map(({ at }) => at)
}

/** The admin's passkeys on the list, by name; `device` is the device's own ("Passkey on this device"), the others are security keys. */
export async function readPasskeys(db: MembersDatabase): Promise<{ key: string; name: string; device: boolean }[]> {
  return ((await currentList(db))?.admin.passkeys ?? []).map(({ key, name }) => ({ key, name, device: name === DEVICE_PASSKEY }))
}
