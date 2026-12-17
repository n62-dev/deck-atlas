import { mergeFinder } from './merged-into'
import type { DeckRecord, PlayerRecord } from './records'

/** Who may change a player or a deck. See "Who may change what" in docs/data-and-sync.md. */

/** Whose record it is: a deck belongs to its player, and a player to themselves. */
export function isOwner(record: PlayerRecord | DeckRecord, me: string | null, players: PlayerRecord[]): boolean {
  return me !== null && ownerOf(record, players) === mergeFinder(players)(me)
}

/** The owner. If they don't use the app, everyone. */
export function mayEdit(record: PlayerRecord | DeckRecord, me: string | null, players: PlayerRecord[]): boolean {
  return isOwner(record, me, players) || !usesApp(ownerOf(record, players), players)
}

/** A phone belongs to this player, or to one that was merged into them, whichever way round the two were merged. */
export function usesApp(player: string, players: PlayerRecord[]): boolean {
  const find = mergeFinder(players)
  // Players stored before `phones` existed have none.
  return players.some(other => find(other.id) === find(player) && Object.values(other.phones ?? {}).includes(true))
}

/** The player it belongs to, after merges. */
export function ownerOf(record: PlayerRecord | DeckRecord, players: PlayerRecord[]): string {
  return mergeFinder(players)('player' in record ? record.player : record.id)
}
