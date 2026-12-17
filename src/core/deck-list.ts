import { deckName } from './deck-names'
import { listed, mergeFinder } from './merged-into'
import { plain } from './names'
import { deckRanking, resultsOf } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { mainStyles, type Archetype } from './styles'

/** Atlas's list of decks, and what search and chips find in it. See "Search and filters" in docs/atlas-design.md. */

export interface ListedDeck {
  deck: DeckRecord
  /** The owner's id, also after they were merged into another player. */
  owner: string
  ownerName: string
  /** The games its owner played with it, and how many of them they won: the deck's row in the deck ranking. */
  games: number
  wins: number
}

/** The search field and the two rows of chips, at most one chip of each. */
export interface DeckFilter {
  text: string
  player: string | null
  style: Archetype | null
}

export const NO_FILTER: DeckFilter = { text: '', player: null, style: null }

/** Every deck to show, by name. */
export function listDecks(players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): ListedDeck[] {
  return rowsOf(listed(decks), players, decks, games)
}

/** The decks in "Deleted decks", by name: deleted, but not for good, and not merged into another. */
export function deletedDecks(players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): ListedDeck[] {
  const find = mergeFinder(decks)
  return rowsOf(decks.filter(deck => deck.deletedAt !== null && deck.goneAt === null && find(deck.id) === deck.id), players, decks, games)
}

function rowsOf(shown: DeckRecord[], players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): ListedDeck[] {
  const ownerOf = mergeFinder(players)
  const names = new Map(players.map(player => [player.id, player.name]))
  const records = new Map(deckRanking(resultsOf(games, players, decks)).map(row => [row.id, row]))
  return shown
    .map(deck => {
      const owner = ownerOf(deck.player)
      return { deck, owner, ownerName: names.get(owner) ?? '', games: records.get(deck.id)?.games ?? 0, wins: records.get(deck.id)?.wins ?? 0 }
    })
    .sort((a, b) => deckName(a.deck).localeCompare(deckName(b.deck)))
}

/** The players to offer as chips: those who own a deck in the list, by name. */
export function deckOwners(decks: ListedDeck[]): { id: string; name: string }[] {
  const owners = new Map(decks.map(({ owner, ownerName }) => [owner, ownerName]))
  return [...owners].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}

export const isFiltered = ({ text, player, style }: DeckFilter): boolean => text.trim() !== '' || player !== null || style !== null

/**
 * The decks that match. Every word of the search must be found, in any order, in the short name, either commander, the owner or the main
 * style. A style chip finds the decks whose largest share is that style, both of them on an exact tie.
 */
export function findDecks(decks: ListedDeck[], { text, player, style }: DeckFilter): ListedDeck[] {
  const words = plain(text).split(/\s+/).filter(Boolean)
  return decks.filter(({ deck, owner, ownerName }) => {
    if (player !== null && owner !== player) return false
    const styles = mainStyles(deck.mix)
    if (style !== null && !styles.includes(style)) return false
    // One field per line, so a word can't start in one and end in the next.
    const searched = plain([deckName(deck), deck.commander, deck.secondCommander, ownerName, ...styles].join('\n'))
    return words.every(word => searched.includes(word))
  })
}
