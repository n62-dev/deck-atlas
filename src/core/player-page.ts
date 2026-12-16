import { deckName } from './deck-names'
import { mergeFinder } from './merged-into'
import { deckRanking, ranking, resultsOf, type Result, type Row } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import type { Standing } from './standings'

/**
 * What a player's page shows: the total with the place, a row per table size, their own decks, the decks they borrowed, and Against. See
 * "Views" in docs/chronicle-design.md. A page always counts all games; the ranking's chips don't apply.
 */

/** Someone the player played against. */
export interface Opponent {
  id: string
  /** The games both played on different sides. Draws are left out, as in the ranking. */
  games: number
  /** How many of them the player won, and how many the opponent. */
  wins: number
  theirs: number
}

export interface PlayerPage {
  /** The player, or the one they were merged into. */
  player: PlayerRecord
  /** All their games: their row in the ranking of players, with the place there. null without games. */
  total: Row | null
  /**
   * A row per table size they played, smallest first, with the plain win rate there. As in the ranking, `place` is null below 5 games
   * and the rate isn't shown; otherwise it is only not null.
   */
  sizes: Standing[]
  /** Their decks with the games they played with them, also those without games, most games first. A deleted deck only with games. */
  own: Standing[]
  /** Others' decks they played, with the owner's name; most games first. */
  borrowed: Standing[]
  against: (Opponent & { name: string })[]
}

/**
 * Against: for every opponent the games both played and how many each of them won, most games first. A teammate in Two-Headed Giant
 * is no opponent, and neither is the player, should two merged records of them have sat at one table.
 */
export function against(results: Result[], player: string): Opponent[] {
  const games = new Map<string, Result[]>()
  for (const result of results) games.set(result.game, [...(games.get(result.game) ?? []), result])

  const opponents = new Map<string, Opponent>()
  for (const seats of games.values()) {
    const own = seats.filter(seat => seat.player === player)
    if (!own.length) continue
    const sides = new Set(own.map(seat => seat.side))
    // One count per opponent and game, also for someone who sat there twice as two records merged later.
    const others = new Map<string, boolean>()
    for (const seat of seats) if (!sides.has(seat.side) && seat.player !== player) others.set(seat.player, others.get(seat.player) || seat.won)
    for (const [id, won] of others) {
      const opponent = opponents.get(id) ?? { id, games: 0, wins: 0, theirs: 0 }
      opponent.games++
      if (own.some(seat => seat.won)) opponent.wins++
      if (won) opponent.theirs++
      opponents.set(id, opponent)
    }
  }
  return [...opponents.values()].sort((a, b) => b.games - a.games)
}

/** The page of the player with this id; null if this phone doesn't have them. */
export function playerPage(id: string, players: PlayerRecord[], decks: DeckRecord[], games: GameRecord[]): PlayerPage | null {
  const personOf = mergeFinder(players)
  const player = players.find(other => other.id === personOf(id))
  if (!player) return null
  const deckOf = mergeFinder(decks)
  const names = new Map(players.map(other => [other.id, other.name]))
  const nameOf = (id: string) => names.get(id) ?? ''
  const results = resultsOf(games, players, decks)
  const mine = results.filter(result => result.player === player.id)

  const row = (counted: Row, name: string, deck: DeckRecord | null = null, owner = ''): Standing => ({ ...counted, name, owner, mine: false, deck })
  const byGames = (a: Standing, b: Standing) => b.games - a.games || b.wins - a.wins || a.name.localeCompare(b.name)
  const ownRows = new Map(deckRanking(mine).map(counted => [counted.id, counted]))

  return {
    player,
    total: ranking(results, result => result.player).find(counted => counted.id === player.id) ?? null,
    sizes: [...new Set(mine.map(result => result.sides))]
      .sort((a, b) => a - b)
      .map(sides => row(ranking(mine.filter(result => result.sides === sides), () => String(sides), sides)[0], `Table of ${sides}`)),
    own: decks
      .filter(deck => deckOf(deck.id) === deck.id && personOf(deck.player) === player.id && (deck.deletedAt === null || ownRows.has(deck.id)))
      .map(deck => row(ownRows.get(deck.id) ?? { id: deck.id, games: 0, wins: 0, rate: 0, place: null }, deckName(deck), deck))
      .sort(byGames),
    borrowed: ranking(mine.filter(result => result.owner !== player.id), result => result.deck)
      .flatMap(counted => {
        const deck = decks.find(deck => deck.id === counted.id)
        return deck ? [row(counted, deckName(deck), deck, nameOf(personOf(deck.player)))] : []
      })
      .sort(byGames),
    against: against(results, player.id)
      .map(opponent => ({ ...opponent, name: nameOf(opponent.id) }))
      .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)),
  }
}

/** A place as it is said: 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function ordinal(place: number): string {
  const teen = place % 100 > 10 && place % 100 < 14
  return `${place}${(!teen && ['th', 'st', 'nd', 'rd'][place % 10]) || 'th'}`
}
