import { deckName } from './deck-names'
import { eveningOf } from './evening'
import { MODES } from './game-types'
import { mergeFinder } from './merged-into'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { isDrawn } from './winning'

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
  /** Teammates shared a side: "2 vs 2", "1 vs 3"; null in a game without teams. */
  teams: string | null
  /** Everyone at the table as they sat, with the deck they played (the one it was merged into); `side` is shared by teammates. */
  table: TableSeat[]
  /** The game's type, "Two-Headed Giant". */
  type: string
  playedAt: number
  /** Only what the game stored: turns, and minutes from start to end; null in a game that didn't keep them. */
  turns: number | null
  minutes: number | null
}

export interface TableSeat {
  name: string
  deck: DeckRecord | undefined
  side: number
  won: boolean
  drew: boolean
}

export interface Night {
  /** The day the night began, as `eveningOf` says. */
  evening: Date
  /** In the order they were played. */
  games: GameLine[]
  /** Wins that night per player, most first; each teammate on a winning side has a win. */
  wins: { name: string; wins: number }[]
  draws: number
  /** How many people played that night. */
  players: number
}

/**
 * The filter of Games (fb-9): a game shows if it matches every kind chosen, any of the chosen table sizes. A player or deck is the one
 * merges lead to; a table size counts players, so 4 in Two-Headed Giant (Norman, 2026-12-25); a year is that of the evening.
 */
export interface GameFilter {
  player?: string
  deck?: string
  tables?: number[]
  year?: number
}

/** "2 vs 2", or "1 vs 3", the smaller side first; null if everyone had a side of their own. */
function teamsOf(sides: number[]): string | null {
  const sizes = [...new Set(sides)].map(side => sides.filter(other => other === side).length)
  return sizes.length < sides.length ? sizes.sort((a, b) => a - b).join(' vs ') : null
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
  const deckRecords = new Map(decks.map(deck => [deck.id, deck]))

  const byNight = new Map<number, GameRecord[]>()
  const { player, deck, tables, year } = filter
  const matches = ({ playedAt, result: { seats } }: GameRecord) =>
    (player === undefined || seats.some(seat => personOf(seat.player) === player)) &&
    (deck === undefined || seats.some(seat => deckOf(seat.deck) === deck)) &&
    (!tables?.length || tables.includes(seats.length)) &&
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
      for (const { result } of games) {
        const { seats, winners } = result
        if (isDrawn(result)) draws++
        // Once per game, also for someone who sat there twice as two records merged later.
        else for (const player of new Set(seats.filter(seat => winners.includes(seat.side)).map(seat => personOf(seat.player)))) wins.set(player, (wins.get(player) ?? 0) + 1)
      }
      return {
        evening: new Date(night),
        games: games.map(({ id, result, playedAt, endedAt, turns }) => {
          const { type, seats, winners } = result
          const best = seats.filter(seat => winners.includes(seat.side))
          const drawn = isDrawn(result)
          const [won, drew] = [drawn ? [] : best, drawn ? best : []]
          return {
            id,
            winners: won.map(seat => ({ player: nameOf(seat.player), deck: deckNames.get(deckOf(seat.deck)) ?? '' })),
            drew: drew.map(seat => nameOf(seat.player)),
            others: seats.filter(seat => !won.includes(seat) && !drew.includes(seat)).map(seat => nameOf(seat.player)),
            seats: seats.length,
            teams: teamsOf(seats.map(seat => seat.side)),
            table: seats.map(seat => ({
              name: nameOf(seat.player),
              deck: deckRecords.get(deckOf(seat.deck)),
              side: seat.side,
              won: won.includes(seat),
              drew: drew.includes(seat),
            })),
            type: MODES[type]?.label ?? '',
            playedAt,
            turns: turns ?? null,
            minutes: endedAt && endedAt > playedAt ? Math.round((endedAt - playedAt) / 60000) : null,
          }
        }),
        wins: [...wins]
          .map(([player, count]) => ({ name: nameOf(player), wins: count }))
          .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name)),
        draws,
        players: new Set(games.flatMap(game => game.result.seats.map(seat => personOf(seat.player)))).size,
      }
    })
}
