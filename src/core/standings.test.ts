import { expect, it } from 'vitest'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import { gamesOf, standings } from './standings'

const player = (id: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name: id[0].toUpperCase() + id.slice(1), deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string) => ({ id, player: owner, commander: `${id}, the Made Up`, label: '', deletedAt: null, mergedInto: null }) as DeckRecord

/** Seats as "player:deck", each on its own side; `winners` are sides, more than one a draw. */
const game = (seats: string[], winners: number[], playedAt = '2026-12-11T20:00', deletedAt: number | null = null) =>
  ({
    id: crypto.randomUUID(), playedAt: new Date(playedAt).getTime(), deletedAt,
    result: { type: 'free-for-all', winners, firstSeat: null, direction: null, seats: seats.map((seat, side) => ({ player: seat.split(':')[0], deck: seat.split(':')[1], side })) },
  }) as GameRecord

const players = ['ada', 'brik', 'cleo', 'dora'].map(id => player(id))
const decks = [deck('regent', 'ada'), deck('tide', 'brik'), deck('moth', 'cleo'), deck('vale', 'dora')]
const four = ['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale']
const three = ['ada:regent', 'brik:tide', 'cleo:moth']

const rows = (list: ReturnType<typeof standings>['ranked']) => list.map(({ place, name, owner, mine, wins, games }) => [place, name, owner, mine, `${wins} of ${games}`])

it('ranks players with five games, and puts the others below the line with only their record', () => {
  const games = gamesOf('brik', players, decks, [...Array.from({ length: 5 }, (_, i) => game(three, [i < 3 ? 0 : 1])), game(four, [3])])
  const { ranked, few } = standings(games, 'players', {})
  expect(rows(ranked)).toEqual([[1, 'Ada', '', false, '3 of 6'], [2, 'Brik', '', true, '2 of 6'], [3, 'Cleo', '', false, '0 of 6']])
  expect(rows(few)).toEqual([[null, 'Dora', '', false, '1 of 1']])
})

it('ranks decks by their owner’s games only, with the owner’s name, and marks your own', () => {
  const borrowed = ['brik:regent', 'ada:tide', 'cleo:moth', 'dora:vale']
  // The borrowed game first, so that its player isn't taken for the owner.
  const games = gamesOf('ada', players, decks, [game(borrowed, [0]), ...Array.from({ length: 5 }, () => game(four, [0]))])
  const { ranked } = standings(games, 'decks', {})
  expect(rows(ranked)).toEqual([
    [1, 'regent', 'Ada', true, '5 of 5'], [2, 'tide', 'Brik', false, '0 of 5'], [3, 'moth', 'Cleo', false, '0 of 6'],
    [3, 'vale', 'Dora', false, '0 of 6'],
  ].map(([place, name, ...rest]) => [place, `${name}, the Made Up`, ...rest]))
  expect(ranked[0].deck?.id).toBe('regent')
})

it('gives the plain win rate at a chosen table size', () => {
  const games = gamesOf(null, players, decks, [
    ...Array.from({ length: 5 }, (_, i) => game(three, [i < 2 ? 0 : 1])), ...Array.from({ length: 5 }, () => game(four, [0])),
  ])
  const ada = (...sides: number[]) => standings(games, 'players', { sides }).ranked.find(row => row.id === 'ada')!
  expect([ada(3).games, ada(3).wins, ada(3).rate]).toEqual([5, 2, 0.4])
  expect(ada().games).toBe(10)
  // Several sizes (fb-9): the plain win rate over the games at any of them, 7 of 10, not the rate worked out for a table of 4.
  expect([ada(3, 4).games, ada(3, 4).wins, ada(3, 4).rate]).toEqual([10, 7, 0.7])
  expect(ada().rate).not.toBe(0.7)
})

it('sorts the rows with a place by games, keeping their places, and leaves "Other" as it is', () => {
  const games = gamesOf(null, players, decks, [
    ...Array.from({ length: 5 }, () => game(three, [0])), ...Array.from({ length: 3 }, () => game(['brik:tide', 'dora:vale'], [1])),
  ])
  const byRate = standings(games, 'players', {})
  const byGames = standings(games, 'players', {}, 'games')
  expect(byRate.ranked.map(row => [row.place, row.id])).toEqual([[1, 'ada'], [2, 'cleo'], [3, 'brik']])
  expect(byGames.ranked.map(row => [row.place, row.id])).toEqual([[3, 'brik'], [1, 'ada'], [2, 'cleo']])
  expect(byGames.few).toEqual(byRate.few)
})

it('offers the table sizes and years that occurred, a year being that of the evening', () => {
  const games = gamesOf(null, players, decks, [
    game(four, [0], '2026-12-31T21:00'), game(three, [0], '2027-01-01T00:20'), game(['ada:regent', 'brik:tide'], [0], '2027-02-05T20:00'),
    game(four, [0, 1], '2028-02-05T20:00'), game(four, [0], '2029-02-05T20:00', 1),
  ])
  expect(games.sizes).toEqual([2, 3, 4])
  // The draw and the deleted game count for no year.
  expect(games.years).toEqual([2027, 2026])
  expect(standings(games, 'players', { year: 2026 }).few.find(row => row.id === 'ada')!.games).toBe(2)
})

it('counts games and nights without deleted ones, draws included', () => {
  const games = gamesOf(null, players, decks, [
    game(four, [0], '2026-12-11T20:00'), game(four, [0, 1], '2026-12-12T01:00'), game(four, [0], '2026-12-12T20:00'),
    game(four, [0], '2026-12-13T20:00', 1),
  ])
  expect([games.count, games.nights]).toEqual([3, 2])
})

it('knows you, and your decks, after you were merged into another player', () => {
  const merged = [...players, player('ada2', { mergedInto: 'ada' })]
  const games = gamesOf('ada2', merged, decks, Array.from({ length: 5 }, () => game(four, [0])))
  expect(standings(games, 'players', {}).ranked.filter(row => row.mine).map(row => row.id)).toEqual(['ada'])
  expect(standings(games, 'decks', {}).ranked.filter(row => row.mine).map(row => row.id)).toEqual(['regent'])
})

it('gives "Other" (fewer than 5 games) its rows without a place, most games first, for decks as for players', () => {
  const games = gamesOf('dora', players, decks, [
    ...Array.from({ length: 5 }, (_, i) => game(three, [i % 3])), game(four, [3]), game(four, [3]), game(['ada:regent', 'dora:vale'], [1]),
  ])
  const { ranked, few } = standings(games, 'decks', {})
  expect(ranked.map(row => row.name).sort()).toEqual(['moth, the Made Up', 'regent, the Made Up', 'tide, the Made Up'])
  expect(rows(few)).toEqual([[null, 'vale, the Made Up', 'Dora', true, '3 of 3']])
  // With a table size chosen, those below 5 games there move to "Other".
  const atFour = standings(games, 'players', { sides: [4] })
  expect(atFour.ranked).toEqual([])
  expect(rows(atFour.few)).toEqual([
    [null, 'Dora', '', true, '2 of 2'], [null, 'Ada', '', false, '0 of 2'], [null, 'Brik', '', false, '0 of 2'], [null, 'Cleo', '', false, '0 of 2'],
  ])
})
