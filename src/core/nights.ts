import { deckName } from './deck-names'
import { eveningOf } from './evening'
import { mergeFinder } from './merged-into'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

/** The list of games, one line per night. See "List of games" in docs/chronicle-design.md and mockups/chronicle.js (Games). */

/** One game in a night's list: who won with which deck, against whom, and the table size. */
export interface GameLine {
  id: string
  /** The winning side's seats, two in Two-Headed Giant; empty in a draw. Names, as are all the others here. */
  winners: { player: string; deck: string }[]
  /** In a draw, who drew; empty otherwise. */
  drew: string[]
  /** Everyone else at the table. */
  others: string[]
  seats: number
  /** Teammates shared a side, as in Two-Headed Giant. */
  teams: boolean
}

export interface Night {
  /** The day the night began, as `eveningOf` says. */
  evening: Date
  /** In the order they were played. */
  games: GameLine[]
  /** Wins that night per player, most first; each teammate on a winning side has a win. */
  wins: { name: string; wins: number }[]
  draws: number
}

/**
 * The filter of Games (fb-9): a game shows if it matches every kind chosen, any of the chosen table sizes. A player or deck is the one
 * merges lead to; a table size counts sides, as in the ranking (2 in Two-Headed Giant); a year is that of the evening.
 */
export interface GameFilter {
  player?: string
  deck?: string
  sides?: number[]
  year?: number
}

/**
 * The games that aren't deleted and match `filter`, by night, newest night first; a night without such games isn't there. A night runs until 6 in the morning by the phone's clock (`eveningOf`), so
 * a game at 00:20 belongs to the evening before. Merged players and decks go by the one they joined, deleted ones still count.
 */
export function nightsOf(games: GameRecord[], players: PlayerRecord[], decks: DeckRecord[], filter: GameFilter = {}): Night[] {
  const [personOf, deckOf] = [mergeFinder(players), mergeFinder(decks)]
  const names = new Map(players.map(player => [player.id, player.name]))
  const nameOf = (id: string) => names.get(personOf(id)) ?? ''
  const deckNames = new Map(decks.map(deck => [deck.id, deckName(deck)]))

  const byNight = new Map<number, GameRecord[]>()
  const { player, deck, sides, year } = filter
  const matches = ({ playedAt, result: { seats } }: GameRecord) =>
    (player === undefined || seats.some(seat => personOf(seat.player) === player)) &&
    (deck === undefined || seats.some(seat => deckOf(seat.deck) === deck)) &&
    (!sides?.length || sides.includes(new Set(seats.map(seat => seat.side)).size)) &&
    (year === undefined || eveningOf(playedAt).getFullYear() === year)
  const kept = games.filter(game => game.deletedAt === null && matches(game)).sort((a, b) => a.playedAt - b.playedAt || a.id.localeCompare(b.id))
  for (const game of kept) {
    const night = eveningOf(game.playedAt).getTime()
    byNight.set(night, [...(byNight.get(night) ?? []), game])
  }

  return [...byNight]
    .sort(([a], [b]) => b - a)
    .map(([night, games]) => {
      const wins = new Map<string, number>()
      let draws = 0
      for (const { result: { seats, winners } } of games) {
        if (winners.length > 1) draws++
        // Once per game, also for someone who sat there twice as two records merged later.
        else for (const player of new Set(seats.filter(seat => seat.side === winners[0]).map(seat => personOf(seat.player)))) wins.set(player, (wins.get(player) ?? 0) + 1)
      }
      return {
        evening: new Date(night),
        games: games.map(({ id, result: { seats, winners } }) => {
          const won = winners.length === 1 ? seats.filter(seat => seat.side === winners[0]) : []
          const drew = winners.length > 1 ? seats.filter(seat => winners.includes(seat.side)) : []
          return {
            id,
            winners: won.map(seat => ({ player: nameOf(seat.player), deck: deckNames.get(deckOf(seat.deck)) ?? '' })),
            drew: drew.map(seat => nameOf(seat.player)),
            others: seats.filter(seat => !won.includes(seat) && !drew.includes(seat)).map(seat => nameOf(seat.player)),
            seats: seats.length,
            teams: new Set(seats.map(seat => seat.side)).size < seats.length,
          }
        }),
        wins: [...wins]
          .map(([player, count]) => ({ name: nameOf(player), wins: count }))
          .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name)),
        draws,
      }
    })
}
