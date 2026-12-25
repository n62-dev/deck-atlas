import { eveningOf } from './evening'
import { isRanked, MODES, type GameType } from './game-types'
import { mergeFinder } from './merged-into'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { isDrawn } from './winning'

/** Counts games. Every view is "choose results, then count"; see "Ranking" in docs/chronicle-design.md. */

/** One seat of one game. */
export interface Result {
  game: string
  playedAt: number
  type: GameType
  /** How many others sat on this seat's side. */
  mates: number
  /** How many sides played: 4 in a four-player game, 2 in Two-Headed Giant. */
  sides: number
  side: number
  player: string
  deck: string
  /** Whose deck it is. A borrowed one belongs to someone other than the player. */
  owner: string | null
  won: boolean
}

export interface Filter {
  /** The table sizes chosen, any of them (fb-9); none or empty for all. */
  sides?: number[]
  year?: number
}

export interface Row {
  id: string
  games: number
  wins: number
  /** Win rate at the table size the ranking is for, from 0 to 1. */
  rate: number
  /** null: too few games for a place. Then the rate isn't shown either. */
  place: number | null
}

const ENOUGH_GAMES = 5

/** A rate as the whole percentage shown, which places compare too. A half goes up: 0.575 * 100 is 57.49999… in floating point, so whole numbers first. */
export const percent = (rate: number): number => Math.round(Math.round(rate * 1e6) / 1e4)

/**
 * The only place that knows which games count: not deleted ones or draws. Merged players and decks count as the one they were merged
 * into, deleted ones still count. Two records of one player that sat in the same game, merged later, count once there: the first seat
 * (stats-10; the app doesn't merge such a pair, but two phones or an old file might).
 */
export function resultsOf(games: GameRecord[], players: PlayerRecord[], decks: DeckRecord[]): Result[] {
  const personOf = mergeFinder(players)
  const deckOf = mergeFinder(decks)
  const owners = new Map(decks.map(deck => [deck.id, personOf(deck.player)]))

  return games
    .filter(game => game.deletedAt === null && !isDrawn(game.result))
    .flatMap(({ id, playedAt, result: { type, seats, winners } }) => {
      const sides = new Set(seats.map(seat => seat.side)).size
      const people = seats.map(seat => personOf(seat.player))
      return seats.filter((_, i) => people.indexOf(people[i]) === i).map(seat => {
        const deck = deckOf(seat.deck)
        return {
          game: id,
          playedAt,
          type,
          mates: seats.filter(other => other.side === seat.side).length - 1,
          sides,
          side: seat.side,
          player: personOf(seat.player),
          deck,
          owner: owners.get(deck) ?? null,
          won: winners.includes(seat.side),
        }
      })
    })
}

/** The results the ranking and every record count: only Free-for-all (Norman, 2026-12-25). The rest stands in `otherGames`. */
export const rankedOf = (results: Result[]): Result[] => results.filter(result => isRanked(result.type))

/** "Other games" on a player's or a deck's page: games and wins per mode that isn't ranked. */
export interface OtherGames {
  name: string
  games: number
  wins: number
}

/** A line for each mode played that isn't ranked, in the order of the modes; one alone against the rest and the rest get a line each. */
export function otherGames(results: Result[]): OtherGames[] {
  const lines = (Object.keys(MODES) as GameType[]).filter(type => !isRanked(type)).flatMap(type => {
    const own = results.filter(result => result.type === type)
    if (MODES[type].teams !== 'one-against-rest') return [{ name: MODES[type].label, own }]
    const name = MODES[type].label.toLowerCase()
    return [{ name: `As ${name}`, own: own.filter(result => !result.mates) }, { name: `Against the ${name}`, own: own.filter(result => result.mates) }]
  })
  return lines.filter(({ own }) => own.length).map(({ name, own }) => ({ name, games: own.length, wins: own.filter(result => result.won).length }))
}

/** The only place that filters. A game counts for the year of its evening, so one after midnight on New Year's Day for the old year. */
export function pick(results: Result[], { sides, year }: Filter): Result[] {
  return results.filter(result =>
    (!sides?.length || sides.includes(result.sides)) &&
    (year === undefined || eveningOf(result.playedAt).getFullYear() === year)
  )
}

/**
 * The win rate that these results stand for at a table with this many sides; with null the plain one, wins of games. Someone `s` times as strong as an average
 * opponent beats `n - 1` of them with a chance of `s / (s + n - 1)`. This finds the rate whose chances, added up over all
 * games, give the number of wins.
 */
export function winRate(results: Result[], table: number | null = 4): number {
  const wins = results.filter(result => result.won).length
  if (wins === 0) return 0
  if (wins === results.length) return 1
  if (table === null) return Math.round((wins / results.length) * 1e6) / 1e6

  let low = 0
  let high = 1
  for (let step = 0; step < 30; step++) {
    const rate = (low + high) / 2
    const strength = (rate / (1 - rate)) * (table - 1)
    const expected = results.reduce((sum, { sides }) => sum + strength / (strength + sides - 1), 0)
    if (expected < wins) low = rate
    else high = rate
  }
  // Without the digits that are only noise, so 1 of 8 and 2 of 16 are the same and round to the same percentage.
  return Math.round(high * 1e6) / 1e6
}

/**
 * One row for each key, best first, then those with too few games. Best is the higher percentage as shown, and at the same percentage
 * fewer games. Only the same percentage and the same games share a place, and the next one is skipped: 1, 1, 3.
 */
export function ranking(results: Result[], keyOf: (result: Result) => string, table: number | null = 4): Row[] {
  const groups = new Map<string, Result[]>()
  for (const result of results) {
    const key = keyOf(result)
    const group = groups.get(key)
    if (group) group.push(result)
    else groups.set(key, [result])
  }
  const rows = [...groups].map(([id, own]): Row =>
    ({ id, games: own.length, wins: own.filter(result => result.won).length, rate: winRate(own, table), place: null })
  )
  const ranked = rows.filter(row => row.games >= ENOUGH_GAMES).sort((a, b) => percent(b.rate) - percent(a.rate) || a.games - b.games)
  const others = rows.filter(row => row.games < ENOUGH_GAMES).sort((a, b) => b.games - a.games || b.wins - a.wins)
  const tied = (a: Row, b: Row) => percent(a.rate) === percent(b.rate) && a.games === b.games
  return [
    ...ranked.map(row => ({ ...row, place: 1 + ranked.findIndex(other => tied(other, row)) })),
    ...others,
  ]
}

/** Decks in their owners' hands: games others played with a deck count for them, not for the deck. Also every deck's own record. */
export function deckRanking(results: Result[], table: number | null = 4): Row[] {
  return ranking(results.filter(result => result.owner === result.player), result => result.deck, table)
}
