import { deckName } from './deck-names'
import { eveningOf } from './evening'
import { mergeFinder } from './merged-into'
import { deckRanking, pick, rankedOf, ranking, resultsOf, type Filter, type Result, type Row } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

/** Chronicle's first screen: the ranking of players or of decks, and its chips. See "Ranking" in docs/chronicle-design.md. */

export type RankingView = 'players' | 'decks'

/** The group's games, read once; `standings` makes a ranking of them for every choice of view and chips. */
export interface Games {
  /** The games that aren't deleted, draws too, and the evenings they were played on. */
  count: number
  nights: number
  /** For the chips: the table sizes that count in the ranking, and those of all games, draws too, smallest first; and the years of their evenings, newest first. */
  sizes: number[]
  tables: number[]
  years: number[]
  /** Of all games; the ranking counts `rankedOf` them. */
  results: Result[]
  /** Whose phone it is, also after they were merged into another player. */
  me: string | null
  names: Map<string, string>
  decks: Map<string, DeckRecord>
}

/** One row of the ranking. */
export interface Standing extends Row {
  name: string
  /** A deck's owner by name; empty for a player. */
  owner: string
  /** Your own row, or a deck of yours. */
  mine: boolean
  /** The deck of a row in the deck ranking, for its art; null for a player. */
  deck: DeckRecord | null
  /** On a player's page: without games that count, but played in others, so "No games" would be wrong. */
  other?: boolean
}

export function gamesOf(me: string | null, players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): Games {
  const results = resultsOf(games, players, decks)
  const kept = games.filter(game => game.deletedAt === null)
  const unique = (values: number[]) => [...new Set(values)]
  return {
    count: kept.length,
    nights: unique(kept.map(game => eveningOf(game.playedAt).getTime())).length,
    sizes: unique(rankedOf(results).map(result => result.sides)).sort((a, b) => a - b),
    tables: unique(kept.map(game => game.result.seats.length)).sort((a, b) => a - b),
    years: unique(results.map(result => eveningOf(result.playedAt).getFullYear())).sort((a, b) => b - a),
    results,
    me: me === null ? null : mergeFinder(players)(me),
    names: new Map(players.map(player => [player.id, player.name])),
    decks: new Map(decks.map(deck => [deck.id, deck])),
  }
}

/** The ranking's order (fb-9): by win rate, as the places go, or the most games first. */
export type RankingSort = 'rate' | 'games'

/**
 * The ranking for one view and choice of chips: the rows with a place, best first, and below the line those with fewer than 5 games. With
 * table sizes chosen, the win rate is the plain one over the games at those sizes (one size or several, fb-9); otherwise at a table of 4. A
 * deck counts only its owner's games with it. Sorted by games, the rows with a place keep their places but come most games first, as the
 * others always do.
 */
export function standings(games: Games, view: RankingView, filter: Filter, sort: RankingSort = 'rate'): { ranked: Standing[]; few: Standing[] } {
  const chosen = pick(rankedOf(games.results), filter)
  const table = filter.sides?.length === 1 ? filter.sides[0] : filter.sides?.length ? null : 4
  const nameOf = (id: string) => games.names.get(id) ?? ''
  const rows: Standing[] =
    view === 'players'
      ? ranking(chosen, result => result.player, table).map(row => ({ ...row, name: nameOf(row.id), owner: '', mine: row.id === games.me, deck: null }))
      : deckRanking(chosen, table).map(row => {
          const owner = chosen.find(result => result.deck === row.id)!.owner!
          const deck = games.decks.get(row.id) ?? null
          return { ...row, name: deck ? deckName(deck) : '', owner: nameOf(owner), mine: owner === games.me, deck }
        })
  const ranked = rows.filter(row => row.place !== null)
  if (sort === 'games') ranked.sort((a, b) => b.games - a.games || a.place! - b.place!)
  return { ranked, few: rows.filter(row => row.place === null) }
}
