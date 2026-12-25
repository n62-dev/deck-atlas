import { describe, expect, it } from 'vitest'
import { deckRanking, otherGames, percent, pick, rankedOf, ranking, resultsOf, winRate, type Result } from './ranking'
import type { GameType } from './game-types'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

const player = (id: string, rest: Partial<PlayerRecord> = {}) => ({ id, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, deletedAt: null, mergedInto: null, ...rest }) as DeckRecord

/** Seats as "player" or "player:deck". Everyone for themselves unless sides are given. */
function game(seats: string[], winners: number[], rest: Partial<GameRecord> = {}, sides = seats.map((_, index) => index)) {
  const result = {
    type: 'free-for-all', winners, firstSeat: null, direction: null,
    seats: seats.map((seat, index) => {
      const [who, what] = seat.split(':')
      return { player: who, deck: what ?? 'unknown', side: sides[index] }
    }),
  }
  return { id: crypto.randomUUID(), playedAt: new Date('2026-12-18T20:00').getTime(), deletedAt: null, result, ...rest } as GameRecord
}

const byPlayer = (result: Result) => result.player
const byDeck = (result: Result) => result.deck
/** Games and wins of every row. */
const records = (results: Result[], keyOf = byPlayer) =>
  Object.fromEntries(ranking(results, keyOf).map(row => [row.id, [row.games, row.wins]]))

/** Someone's results: so many games with that many sides, and how many of them were won. */
function results(...groups: [sides: number, games: number, wins: number][]): Result[] {
  return groups.flatMap(([sides, games, wins]) => Array.from({ length: games }, (_, index): Result =>
    ({ game: '', playedAt: 0, type: 'free-for-all', mates: 0, sides, side: 0, player: 'ada', deck: 'regent', owner: null, won: index < wins })
  ))
}

describe('win rate at a table of 4', () => {
  // The table in docs/chronicle-design.md: the same strength at other table sizes.
  it.each([
    [2, [25, 35, 43, 50, 56, 62, 67, 75, 82]],
    [3, [14, 21, 27, 33, 39, 45, 50, 60, 69]],
    [5, [8, 12, 16, 20, 24, 29, 33, 43, 53]],
    [6, [6, 10, 13, 17, 20, 24, 29, 38, 47]],
  ])('is worth the same at %i sides as in the table', (sides, expected) => {
    const atFour = [10, 15, 20, 25, 30, 35, 40, 50, 60]
    expect(atFour.map(percent => Math.round(winRate(results([4, 100, percent]), sides) * 100))).toEqual(expected)
  })

  it('is 40% for Ada: 7 of 16, 6 games at tables of three and 10 at tables of four', () => {
    expect(winRate(results([3, 6, 3], [4, 10, 4]))).toBeCloseTo(0.4, 5)
    expect(winRate(results([3, 6, 1], [4, 10, 6]))).toBeCloseTo(0.4, 5)
  })

  it('is wins divided by games when all tables have the chosen size', () => {
    for (const sides of [2, 3, 4, 5, 8]) expect(winRate(results([sides, 16, 7]), sides)).toBeCloseTo(7 / 16, 5)
  })

  it('is 0% without a win and 100% with nothing else', () => {
    expect(winRate(results([3, 4, 0], [4, 4, 0]))).toBe(0)
    expect(winRate(results([3, 4, 4], [4, 4, 4]))).toBe(1)
  })

  it('never falls after a win or rises after a loss', () => {
    for (const before of [results([3, 6, 3], [4, 10, 4]), results([2, 3, 2], [6, 9, 1]), results([4, 5, 0]), results([4, 5, 5])]) {
      for (const sides of [2, 3, 4, 8]) {
        expect(winRate([...before, ...results([sides, 1, 1])])).toBeGreaterThanOrEqual(winRate(before))
        expect(winRate([...before, ...results([sides, 1, 0])])).toBeLessThanOrEqual(winRate(before))
      }
    }
  })
})

describe('ranking', () => {
  const many = (count: number, ...parts: Parameters<typeof game>) => Array.from({ length: count }, () => game(...parts))

  it('gives a place from 5 games on, and the same place for the same percentage', () => {
    const table = ['ada', 'brik', 'cleo', 'dora']
    const games = [...many(2, table, [0]), ...many(2, table, [1]), ...many(1, table, [2]), ...many(4, ['esra', 'fynn'], [0])]
    expect(ranking(resultsOf(games, [], []), byPlayer).map(row => [row.id, row.place, row.rate])).toEqual([
      ['ada', 1, 0.4], ['brik', 1, 0.4], ['cleo', 3, 0.2], ['dora', 4, 0], ['esra', null, 1], ['fynn', null, 0],
    ])
  })

  /** Rows in order, as "who place", from records at tables of four: [who, games, wins]. */
  const places = (...records: [who: string, games: number, wins: number][]) =>
    ranking(records.flatMap(([who, games, wins]) => results([4, games, wins]).map(result => ({ ...result, player: who }))), byPlayer)
      .map(row => `${row.id} ${row.place}`)

  it('puts the higher percentage as shown first', () => {
    expect(places(['ada', 5, 2], ['brik', 6, 3], ['cleo', 5, 1], ['dora', 5, 0])).toEqual(['brik 1', 'ada 2', 'cleo 3', 'dora 4'])
  })

  it('puts fewer games first at the same percentage as shown, also when the other is a little higher behind the shown one', () => {
    // 21 of 52 is 40.4%, shown as 40%, like 2 of 5.
    expect(places(['ada', 52, 21], ['brik', 5, 2], ['cleo', 10, 4])).toEqual(['brik 1', 'cleo 2', 'ada 3'])
  })

  it('gives 1 of 8 and 2 of 16 their own places, though their percentage lies between two whole ones and is the same', () => {
    expect(places(['brik', 16, 2], ['ada', 8, 1])).toEqual(['ada 1', 'brik 2'])
  })

  it('shares a place only at the same percentage and the same games, and skips the next ones', () => {
    expect(places(['ada', 5, 2], ['brik', 10, 4], ['cleo', 5, 2], ['dora', 5, 1], ['esra', 5, 2], ['fynn', 6, 0], ['gwen', 6, 0]))
      .toEqual(['ada 1', 'cleo 1', 'esra 1', 'brik 4', 'dora 5', 'fynn 6', 'gwen 6'])
  })

  it('gives no place below 5 games, also with the same record as someone above', () => {
    expect(places(['ada', 5, 2], ['brik', 4, 2], ['cleo', 2, 1])).toEqual(['ada 1', 'brik null', 'cleo null'])
  })

  it('counts a borrowed deck for the player and not for the deck', () => {
    const decks = [deck('tide', 'brik'), deck('regent', 'ada')]
    const own = [game(['ada:regent', 'brik:tide', 'cleo'], [1])]
    const borrowed = [...own, game(['ada:tide', 'brik', 'cleo'], [0])]
    const deckRecords = (games: GameRecord[]) =>
      Object.fromEntries(deckRanking(resultsOf(games, [], decks)).map(row => [row.id, [row.games, row.wins]]))

    expect(records(resultsOf(borrowed, [], decks))).toEqual({ ada: [2, 1], brik: [2, 1], cleo: [2, 0] })
    expect(deckRecords(borrowed)).toEqual({ regent: [1, 0], tide: [1, 1] })
    expect(deckRecords(borrowed)).toEqual(deckRecords(own))
    const byOthers = resultsOf(borrowed, [], decks).filter(result => result.deck === 'tide' && result.owner !== result.player)
    expect(records(byOthers)).toEqual({ ada: [1, 1] })
  })

  it('moves nobody who won neither before nor after a correction', () => {
    const table = ['ada', 'brik', 'cleo', 'dora']
    const games = [...many(3, table, [0]), ...many(2, table, [2]), ...many(1, ['cleo', 'dora', 'ada'], [0])]
    const rates = (some: GameRecord[]) => new Map(ranking(resultsOf(some, [], []), byPlayer).map(row => [row.id, row.rate]))
    const before = rates([...games, game(table, [0])])
    const after = rates([...games, game(table, [1])])
    for (const who of ['cleo', 'dora']) expect(after.get(who)).toBe(before.get(who))
    expect(after.get('ada')).toBeLessThan(before.get('ada')!)
    expect(after.get('brik')).toBeGreaterThan(before.get('brik')!)
  })

  it('filters by table size and year', () => {
    const inYear = (year: number) => ({ playedAt: new Date(`${year}-06-01T20:00`).getTime() })
    const games = [
      game(['ada', 'brik', 'cleo'], [0], inYear(2026)), game(['ada', 'brik', 'cleo'], [1], inYear(2027)),
      game(['ada', 'brik', 'cleo', 'dora'], [0], inYear(2027)),
    ]
    const all = resultsOf(games, [], [])
    expect(records(pick(all, {}))).toMatchObject({ ada: [3, 2] })
    expect(records(pick(all, { sides: [3] }))).toEqual({ ada: [2, 1], brik: [2, 1], cleo: [2, 0] })
    expect(records(pick(all, { year: 2027 }))).toMatchObject({ ada: [2, 1] })
    expect(records(pick(all, { sides: [3], year: 2027 }))).toEqual({ ada: [1, 0], brik: [1, 1], cleo: [1, 0] })
  })

  it('counts a game after midnight on New Year’s Day for the old year', () => {
    const night = resultsOf([game(['ada', 'brik'], [0], { playedAt: new Date('2027-01-01T00:20').getTime() })], [], [])
    expect(records(pick(night, { year: 2026 }))).toEqual({ ada: [1, 1], brik: [1, 0] })
    expect(pick(night, { year: 2027 })).toEqual([])
  })
})

describe('special cases', () => {
  it('counts two sides in Two-Headed Giant, with a whole win for both winners', () => {
    const all = resultsOf([game(['ada', 'brik', 'cleo', 'dora'], [1], {}, [0, 0, 1, 1])], [], [])
    expect(all.map(result => result.sides)).toEqual([2, 2, 2, 2])
    expect(records(all)).toEqual({ ada: [1, 0], brik: [1, 0], cleo: [1, 1], dora: [1, 1] })
  })

  it('ranks only Free-for-all; the others get a line per mode, Archenemy two (Norman, 2026-12-25)', () => {
    const typed = (type: GameType, seats: string[], winners: number[], sides?: number[]) => {
      const made = game(seats, winners, {}, sides)
      return { ...made, result: { ...made.result, type } }
    }
    const four = ['ada', 'brik', 'cleo', 'dora']
    const all = resultsOf([
      game(four, [0]), typed('duel', ['ada', 'brik'], [0]), typed('duel', ['ada', 'brik'], [1]), typed('two-headed-giant', four, [1], [0, 0, 1, 1]),
      typed('archenemy', four, [0], [0, 1, 1, 1]), typed('archenemy', four, [1], [1, 0, 1, 1]), typed('archenemy', four, [0], [1, 0, 1, 1]),
      typed('duel', ['ada', 'brik'], [0, 1]),
    ], [], [])
    expect(records(rankedOf(all))).toEqual({ ada: [1, 1], brik: [1, 0], cleo: [1, 0], dora: [1, 0] })
    expect(otherGames(all.filter(result => result.player === 'ada'))).toEqual([
      { name: 'Duel', games: 2, wins: 1 }, { name: 'Two-Headed Giant', games: 1, wins: 0 },
      { name: 'As archenemy', games: 1, wins: 1 }, { name: 'Against the archenemy', games: 2, wins: 1 },
    ])
    expect(otherGames(rankedOf(all))).toEqual([])
  })

  it('leaves out draws and deleted games', () => {
    const table = ['ada', 'brik', 'cleo']
    expect(resultsOf([game(table, [0, 1]), game(table, [0], { deletedAt: 1 })], [], [])).toEqual([])
  })

  it('counts a game whose deck this phone doesn’t know', () => {
    const all = resultsOf([game(['ada:unknown', 'brik', 'cleo'], [0])], [], [])
    expect(all[0]).toMatchObject({ sides: 3, deck: 'unknown', owner: null })
    expect(records(all)).toEqual({ ada: [1, 1], brik: [1, 0], cleo: [1, 0] })
  })

  it('counts merged players and decks as the one they were merged into, also as the owner of a deck', () => {
    const players = [player('ada2', { mergedInto: 'ada' }), player('ada')]
    const decks = [deck('regent2', 'ada2', { mergedInto: 'regent' }), deck('regent', 'ada2')]
    const all = resultsOf([game(['ada:regent2', 'brik'], [0]), game(['ada2:regent', 'brik'], [1])], players, decks)
    expect(records(all)).toEqual({ ada: [2, 1], brik: [2, 1] })
    expect(records(all.filter(result => result.owner === 'ada'), byDeck)).toEqual({ regent: [2, 1] })
  })

  it('still counts deleted players and decks', () => {
    const all = resultsOf([game(['ada:regent', 'brik'], [0])], [player('ada', { deletedAt: 1 })], [deck('regent', 'ada', { deletedAt: 1 })])
    expect(records(all)).toEqual({ ada: [1, 1], brik: [1, 0] })
    expect(all[0]).toMatchObject({ deck: 'regent', owner: 'ada' })
  })
})

describe('percent', () => {
  it('rounds a half up, also where floating point falls just below it', () => {
    expect([1 / 8, 23 / 40, 29 / 200, 57 / 200, 7 / 40].map(percent)).toEqual([13, 58, 15, 29, 18])
    expect([0, 1 / 3, 0.574999, 1].map(percent)).toEqual([0, 33, 57, 100])
  })
})
