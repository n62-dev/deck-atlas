import { kindOf } from '../core/fields'
import { DEVICE_PASSKEY, type ListPhone } from '../crypto/list'
import type { Database } from './database'
import { freshStart, type FreshStartOptions } from './fresh-start'
import { awayDevices } from './members-doors'
import { currentList, type MembersDatabase } from './members-database'
import { listSnapshots } from './snapshots'

/** What the admin panel shows (docs/members-design.md sections 1, 4 and 5): the devices, the waiting edits, and what a Fresh start would change. Reading only. */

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
}

/** Every listed device, the admin's own first. A label shows only for a player with two or more devices, and always for a server (`readList` requires one). */
export async function readDevices(db: Database, now = Date.now()): Promise<DeviceRow[]> {
  return devicesOf(db, (await db.thisPhone()).id, now)
}

export async function devicesOf(db: MembersDatabase, own: string, now = Date.now()): Promise<DeviceRow[]> {
  const list = await currentList(db)
  if (!list) return []
  const away = new Map((await awayDevices(db, own, now)).map(({ phone, since }) => [phone.id, since]))
  const count = (player: string) => list.phones.filter(phone => phone.kind === 'device' && phone.player === player).length
  const row = (phone: ListPhone): DeviceRow => ({
    id: phone.id, name: phone.name, server: phone.kind === 'server', own: phone.id === own, awaySince: away.get(phone.id) ?? null,
    label: phone.kind === 'server' || count(phone.player) >= 2 ? phone.label : '',
  })
  return [...list.phones].sort((a, b) => Number(b.id === own) - Number(a.id === own) || a.name.localeCompare(b.name)).map(row)
}

/** The edits of one removed device that the admin neither kept nor dropped. */
export interface WaitingEdits {
  /** The removed device's id, and the name the list had for it. */
  device: string
  name: string
  /** The edits' ids: what "Add them" keeps and "Drop them" drops, all or nothing. */
  ids: string[]
  /** The time of the newest one. */
  last: number
  /** What they are, by kind: `games`, `decks`, `players`. */
  kinds: { games: number; decks: number; players: number }
}

/**
 * The edits stored from devices that were removed and are neither in `kept` nor in `dropped`, one row per device (section 4). What the admin had when it removed the device
 * is in `kept` or was history that goes (`takeList`); what is left is what some other phone held and passes on to the admin, signed (the list keeps the removed device's keys).
 * They count for nothing in the meantime (the replay does not know the device any more). "Add them" puts the ids into `kept`, "Drop them" into `dropped` (`adminSettleEdits`);
 * the row stays until one of the two.
 */
export async function readWaiting(db: MembersDatabase): Promise<WaitingEdits[]> {
  const list = await currentList(db)
  if (!list) return []
  const [removed, kept, dropped] = [new Map(list.removed.map(phone => [phone.id, phone])), new Set(list.kept), new Set(list.dropped)]
  const rows = new Map<string, WaitingEdits>()
  for (const edit of await db.edits.toArray()) {
    if (!removed.get(edit.signer) || kept.has(edit.id) || dropped.has(edit.id)) continue
    const row = rows.get(edit.signer) ?? { device: edit.signer, name: removed.get(edit.signer)!.name, ids: [], last: 0, kinds: { games: 0, decks: 0, players: 0 } }
    row.ids.push(edit.id)
    row.last = Math.max(row.last, edit.time)
    const kind = kindOf(edit.record)
    if (kind === 'games' || kind === 'decks' || kind === 'players') row.kinds[kind]++
    rows.set(edit.signer, row)
  }
  return [...rows.values()].sort((a, b) => a.last - b.last)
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
}

/** What a Fresh start from today's data (nothing) or a snapshot would change; null if it can't be made. */
export async function previewFreshStart(db: MembersDatabase, options: Omit<FreshStartOptions, 'remove'> = {}, now = Date.now()): Promise<FreshPreview | null> {
  const start = await freshStart(db, options, now)
  if (!start) return null
  const preview: FreshPreview = { games: 0, decks: 0, players: 0, names: [], missing: start.missing }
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
