import { deckName } from './deck-names'
import { listed, mergeFinder } from './merged-into'
import { plain } from './names'
import { deckRanking, rankedOf, resultsOf } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { mainStyles, type Archetype } from './styles'

/** Atlas's list of decks, and what the search and the filters find in it. See "Search and filters" in docs/atlas-design.md. */

export interface ListedDeck {
  deck: DeckRecord
  /** The owner's id, also after they were merged into another player. */
  owner: string
  ownerName: string
  /** Whether its owner is whoever this phone belongs to (as Chronicle's own rows): a blue ring round its picture. */
  mine: boolean
  /** The games its owner played with it, and how many of them they won: the deck's row in the deck ranking. */
  games: number
  wins: number
  /** Its owner played it only in games the ranking doesn't count, so "No games" would be wrong. */
  other: boolean
  /** When it was added; 0 for one from before the move, whose day isn't known. For "Newest". */
  added: number
}

/** The search field and the filter window's kinds (et-45), at most one of each, and the order (fb-9). */
export interface DeckFilter {
  text: string
  player: string | null
  style: Archetype | null
  bracket: number | null
  sort: DeckSort
}

/** By name, the newest first, or the most played first (the owner's games, as the row's record). */
export type DeckSort = 'name' | 'newest' | 'played'

export const NO_FILTER: DeckFilter = { text: '', player: null, style: null, bracket: null, sort: 'name' }

/** When each deck was added, by id (`readAdded` in src/db/deck-list.ts); one that isn't in it is from before the move. */
export type Added = ReadonlyMap<string, number>

/** Every deck to show, by name; `me` is this phone's player, null without one. */
export function listDecks(players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[], me: string | null = null, added: Added = new Map()): ListedDeck[] {
  return rowsOf(listed(decks), players, decks, games, me, added)
}

/** The decks in "Deleted decks", by name: deleted, but not for good, and not merged into another. */
export function deletedDecks(players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[], me: string | null = null, added: Added = new Map()): ListedDeck[] {
  const find = mergeFinder(decks)
  return rowsOf(decks.filter(deck => deck.deletedAt !== null && deck.goneAt === null && find(deck.id) === deck.id), players, decks, games, me, added)
}

function rowsOf(shown: DeckRecord[], players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[], me: string | null, added: Added): ListedDeck[] {
  const ownerOf = mergeFinder(players)
  const mine = me === null ? null : ownerOf(me)
  const names = new Map(players.map(player => [player.id, player.name]))
  const results = resultsOf(games, players, decks)
  const records = new Map(deckRanking(rankedOf(results)).map(row => [row.id, row]))
  const played = new Set(results.filter(result => result.owner === result.player).map(result => result.deck))
  return shown
    .map(deck => {
      const owner = ownerOf(deck.player)
      return { deck, owner, ownerName: names.get(owner) ?? '', mine: owner === mine, games: records.get(deck.id)?.games ?? 0,
        wins: records.get(deck.id)?.wins ?? 0, other: !records.has(deck.id) && played.has(deck.id), added: added.get(deck.id) ?? 0 }
    })
    .sort((a, b) => deckName(a.deck).localeCompare(deckName(b.deck)))
}

/** The players to offer in the filter window: those who own a deck in the list, by name. */
export function deckOwners(decks: ListedDeck[]): { id: string; name: string }[] {
  const owners = new Map(decks.map(({ owner, ownerName }) => [owner, ownerName]))
  return [...owners].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}

/** The brackets to offer: those of a deck in the list, lowest first. */
export const deckBrackets = (decks: ListedDeck[]): number[] =>
  [...new Set(decks.flatMap(({ deck }) => (deck.bracket ? [deck.bracket] : [])))].sort((a, b) => a - b)

/** The filter as it applies: a player or bracket no longer in the list (its last deck deleted) counts as not chosen. */
export const activeFilter = (decks: ListedDeck[], filter: DeckFilter): DeckFilter => ({
  ...filter,
  player: decks.some(({ owner }) => owner === filter.player) ? filter.player : null,
  bracket: decks.some(({ deck }) => deck.bracket === filter.bracket) ? filter.bracket : null,
})

export const isFiltered = ({ text, player, style, bracket }: DeckFilter): boolean =>
  text.trim() !== '' || player !== null || style !== null || bracket !== null

/**
 * The decks that match, in the chosen order (by name on a tie). Every word of the search must be found, in any order, in the short name, either commander, the owner or the main
 * style. A style chip finds the decks whose largest share is that style, both of them on an exact tie.
 */
export function findDecks(decks: ListedDeck[], { text, player, style, bracket, sort }: DeckFilter): ListedDeck[] {
  const words = plain(text).split(/\s+/).filter(Boolean)
  return sortDecks(decks, sort).filter(({ deck, owner, ownerName }) => {
    if (player !== null && owner !== player) return false
    if (bracket !== null && deck.bracket !== bracket) return false
    const styles = mainStyles(deck.mix)
    if (style !== null && !styles.includes(style)) return false
    // One field per line, so a word can't start in one and end in the next.
    const searched = plain([deckName(deck), deck.commander, deck.secondCommander, ownerName, ...styles].join('\n'))
    return words.every(word => searched.includes(word))
  })
}

/** The decks in this order; they come by name, which a sort keeps on a tie. */
export function sortDecks(decks: ListedDeck[], sort: DeckSort): ListedDeck[] {
  if (sort === 'newest') return [...decks].sort((a, b) => b.added - a.added)
  if (sort === 'played') return [...decks].sort((a, b) => b.games - a.games)
  return decks
}
