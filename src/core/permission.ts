import { mergeFinder } from './merged-into'
import type { DeckRecord, PlayerRecord } from './records'

/** Who may change a player or a deck. See "Who may change what" in docs/data-and-sync.md. */

/** Whose record it is: a deck belongs to its player, and a player to themselves. */
export function isOwner(record: PlayerRecord | DeckRecord, me: string | null, players: PlayerRecord[]): boolean {
  return me !== null && ownerOf(record, players) === mergeFinder(players)(me)
}

/** The owner. If they don't use the app, everyone. */
export function mayEdit(record: PlayerRecord | DeckRecord, me: string | null, players: PlayerRecord[]): boolean {
  const owner = players.find(player => player.id === ownerOf(record, players))
  return isOwner(record, me, players) || !owner?.usesApp
}

function ownerOf(record: PlayerRecord | DeckRecord, players: PlayerRecord[]): string {
  return mergeFinder(players)('player' in record ? record.player : record.id)
}
