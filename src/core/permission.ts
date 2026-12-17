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
  return phonesOf(player, players).length > 0
}

/** The phones that belong to this player or to one merged with them: each phone's answer (`Own.answer`). */
export function phonesOf(player: string, players: PlayerRecord[]): string[] {
  const find = mergeFinder(players)
  // Players stored before `phones` existed have none.
  return players
    .filter(other => find(other.id) === find(player))
    .flatMap(other => Object.entries(other.phones ?? {}).filter(([, standing]) => standing).map(([answer]) => answer))
}

/** The player it belongs to, after merges. */
export function ownerOf(record: PlayerRecord | DeckRecord, players: PlayerRecord[]): string {
  return mergeFinder(players)('player' in record ? record.player : record.id)
}
