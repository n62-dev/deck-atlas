import { mergeFinder } from './merged-into'
import { isOwner, mayEdit } from './permission'
import { deckRanking, playedByOthers, resultsOf, type Row } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

/** What a deck's page shows. See "Deck page" in docs/atlas-design.md. */

export interface DeckPage {
  /** The deck itself, or the one it was merged into. A deleted deck still has its page and its games. */
  deck: DeckRecord
  /** Its description, or that of a deck merged into it (`descriptionOf`). */
  description: string
  ownerName: string
  /** The games its owner played with it: the deck's row in the deck ranking. null without such games. */
  record: Row | null
  /** Who else played it, with their name. */
  others: (Row & { name: string })[]
  /** Whether "Change the deck" is offered: to whoever may change it, while it isn't deleted. */
  mayChange: boolean
  /** Whether Restore is offered: to the same people, while it is deleted, but not for good. */
  mayRestore: boolean
  /** Whether "Delete for good" is offered beside Restore: only to its owner (et-49). */
  mayDeleteForGood: boolean
}

/** The page of the deck with this id; null if this phone doesn't have it. */
export function deckPage(id: string, me: string | null, players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): DeckPage | null {
  const deck = decks.find(deck => deck.id === mergeFinder(decks)(id))
  if (!deck) return null
  const names = new Map(players.map(player => [player.id, player.name]))
  const results = resultsOf(games, players, decks).filter(result => result.deck === deck.id)
  return {
    deck,
    description: descriptionOf(deck, decks),
    ownerName: names.get(mergeFinder(players)(deck.player)) ?? '',
    record: deckRanking(results)[0] ?? null,
    others: playedByOthers(results, deck.id).map(row => ({ ...row, name: names.get(row.id) ?? '' })),
    mayChange: deck.deletedAt === null && mayEdit(deck, me, players),
    mayRestore: deck.deletedAt !== null && deck.goneAt === null && mayEdit(deck, me, players),
    mayDeleteForGood: deck.deletedAt !== null && deck.goneAt === null && isOwner(deck, me, players),
  }
}

/**
 * A deck's description; after a merge (et-40) the kept deck's own, or, while it has none, that of a deck merged into it (the first by id
 * that has one). Nothing is copied: the merge edits only the deck that goes, and the kept deck's form saves the description as its own.
 */
export function descriptionOf(deck: DeckRecord, decks: DeckRecord[]): string {
  if (deck.description) return deck.description
  const find = mergeFinder(decks)
  const merged = decks.filter(other => other.id !== deck.id && other.description && find(other.id) === deck.id)
  return merged.sort((a, b) => (a.id < b.id ? -1 : 1))[0]?.description ?? ''
}
