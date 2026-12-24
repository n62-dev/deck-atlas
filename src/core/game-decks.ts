import { deckName } from './deck-names'
import { mergeFinder } from './merged-into'
import type { DeckRecord, GameResult, PlayerRecord } from './records'

/**
 * A finished game's decks, put right afterwards (Norman, 2026-12-24: the wrong deck was picked for a player). The deck is only a name on a seat: the timeline, the
 * places and the winner go by the seat's number, and how many commanders it had comes from the timeline (`setupOf`), so nothing else in the game moves.
 */

/** The result with these decks, seat by seat. */
export const withDecks = (result: GameResult, decks: readonly string[]): GameResult => ({
  ...result,
  seats: result.seats.map((seat, index) => ({ ...seat, deck: decks[index] ?? seat.deck })),
})

/** Are these the same result but for the decks? Both are results that `allows` let through. */
export function onlyDecksDiffer(before: GameResult, after: GameResult): boolean {
  const bare = ({ type, seats, winners, firstSeat, direction }: GameResult) =>
    JSON.stringify([type, seats.map(({ player, side }) => [player, side]), winners, firstSeat, direction])
  return bare(before) === bare(after)
}

/** Is a deck picked for two of the seats? At a table it sits at one. */
export const deckTwice = (decks: readonly string[]): boolean => new Set(decks).size < decks.length

/** The decks someone owns, in a list to pick from. */
export interface DeckOwner {
  id: string
  name: string
  decks: { id: string; name: string }[]
}

/** The decks this player can have, by owner: their own first, then everyone else's (a borrowed deck). All that aren't deleted, and `now` in any case. */
export function ownersFor(player: string, now: string | null, players: PlayerRecord[], decks: DeckRecord[]): DeckOwner[] {
  const personOf = mergeFinder(players)
  const open = decks.filter(deck => deck.id === now || (deck.deletedAt === null && deck.goneAt === null && deck.mergedInto === null))
  return [...new Set(open.map(deck => personOf(deck.player)))]
    .map(id => ({
      id,
      name: players.find(other => other.id === id)?.name ?? '',
      decks: open.filter(deck => personOf(deck.player) === id).map(deck => ({ id: deck.id, name: deckName(deck) })).sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => Number(b.id === player) - Number(a.id === player) || a.name.localeCompare(b.name))
}

/** One seat of the form that changes the decks. */
export interface DeckChoice {
  player: string
  /** The deck it has now, or the one that was merged into. */
  deck: string
  owners: DeckOwner[]
}

/** For each seat, the decks it can have. */
export function deckChoices(result: GameResult, players: PlayerRecord[], decks: DeckRecord[]): DeckChoice[] {
  const [personOf, deckOf] = [mergeFinder(players), mergeFinder(decks)]
  return result.seats.map(seat => {
    const [player, now] = [personOf(seat.player), deckOf(seat.deck)]
    return { player: players.find(other => other.id === player)?.name ?? '', deck: now, owners: ownersFor(player, now, players, decks) }
  })
}
