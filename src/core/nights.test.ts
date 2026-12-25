import { describe, expect, it } from 'vitest'
import { nightsOf, type GameFilter } from './nights'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

// The tests run in the group's time zone, Europe/Berlin (vite.config.ts).
const player = (id: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name: id[0].toUpperCase() + id.slice(1), phones: {}, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, commander: id[0].toUpperCase() + id.slice(1), secondCommander: '', label: '', mix: null, deletedAt: null, mergedInto: null, ...rest }) as DeckRecord
/** Seats as "player:deck" at a time of the phone's clock; `winners` are sides, more than one a draw. */
const game = (at: string, seats: string[], winners: number[], sides = seats.map((_, index) => index), rest: Partial<GameRecord> = {}) =>
  ({
    id: `games/${at}`, playedAt: new Date(at).getTime(), deletedAt: null,
    result: {
      type: 'free-for-all', firstSeat: null, direction: null, winners,
      seats: seats.map((seat, index) => ({ player: seat.split(':')[0], deck: seat.split(':')[1], side: sides[index] })),
    },
    ...rest,
  }) as GameRecord

const players = [player('ada'), player('brik'), player('cleo'), player('dora'), player('old-brik', { mergedInto: 'brik' })]
const decks = [deck('regent', 'ada'), deck('tide', 'brik'), deck('moth', 'cleo'), deck('vale', 'dora', { label: 'Vale' }), deck('copy', 'brik', { mergedInto: 'tide' })]
const three = ['ada:regent', 'brik:tide', 'cleo:moth']
const days = (games: GameRecord[]) => nightsOf(games, players, decks).map(night => [night.evening.toDateString(), night.games.map(line => line.id.slice(6))])
const evening = (date: string) => new Date(`${date}T00:00`).toDateString()

describe('nights', () => {
  it('run until 6 in the morning: after midnight and at 05:59 it is the evening before, at 06:00 the next day', () => {
    const played = ['2026-12-11T20:00', '2026-12-12T00:00', '2026-12-12T05:59', '2026-12-12T06:00'].map(at => game(at, three, [0]))
    expect(days(played)).toEqual([
      [evening('2026-12-12'), ['2026-12-12T06:00']],
      [evening('2026-12-11'), ['2026-12-11T20:00', '2026-12-12T00:00', '2026-12-12T05:59']],
    ])
  })

  it('go by the clock on the nights the clocks change', () => {
    // In Berlin the clocks go forward at 2:00 on 28 March 2027 and back at 3:00 on 31 October 2027: 6 hours back would miss.
    const played = ['2027-03-27T21:00', '2027-03-28T03:30', '2027-03-28T05:59', '2027-03-28T06:00', '2027-10-31T02:30', '2027-10-31T05:30', '2027-10-31T06:00']
      .map(at => game(at, three, [0]))
    expect(days(played)).toEqual([
      [evening('2027-10-31'), ['2027-10-31T06:00']],
      [evening('2027-10-30'), ['2027-10-31T02:30', '2027-10-31T05:30']],
      [evening('2027-03-28'), ['2027-03-28T06:00']],
      [evening('2027-03-27'), ['2027-03-27T21:00', '2027-03-28T03:30', '2027-03-28T05:59']],
    ])
  })

  it('give each game its winners with their decks, or who drew, the others and the table size, in the order they were played', () => {
    const [night] = nightsOf([
      game('2026-12-11T21:45', ['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale'], [1], [0, 0, 1, 1]),
      game('2026-12-11T20:00', three, [2]),
      game('2026-12-11T23:00', ['ada:regent', 'dora:vale'], [0, 1]),
      game('2026-12-11T23:30', three, [1, 2]),
    ], players, decks)
    expect(night.games.map(({ winners, drew, others, seats, teams }) => ({ winners, drew, others, seats, teams }))).toEqual([
      { winners: [{ player: 'Cleo', deck: 'Moth' }], drew: [], others: ['Ada', 'Brik'], seats: 3, teams: null },
      { winners: [{ player: 'Cleo', deck: 'Moth' }, { player: 'Dora', deck: 'Vale' }], drew: [], others: ['Ada', 'Brik'], seats: 4, teams: '2 vs 2' },
      { winners: [], drew: ['Ada', 'Dora'], others: [], seats: 2, teams: null },
      // Only who drew; Ada went out before.
      { winners: [], drew: ['Brik', 'Cleo'], others: ['Ada'], seats: 3, teams: null },
    ])
  })

  it('count the wins per player, most first, each teammate a whole win, and the draws apart', () => {
    const [night] = nightsOf([
      game('2026-12-11T20:00', three, [0]),
      game('2026-12-11T20:40', three, [1]),
      game('2026-12-11T21:20', three, [1]),
      game('2026-12-11T21:45', ['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale'], [0], [0, 1, 1, 0]),
      game('2026-12-11T23:00', three, [0, 2]),
    ], players, decks)
    expect(night.wins).toEqual([{ name: 'Ada', wins: 2 }, { name: 'Brik', wins: 2 }, { name: 'Dora', wins: 1 }])
    expect(night.draws).toBe(1)
  })

  it('leave deleted games out, and name merged players and decks by the one they joined', () => {
    const nights = nightsOf([
      game('2026-12-11T20:00', ['old-brik:copy', 'cleo:moth'], [0]),
      game('2026-12-11T21:00', three, [0], undefined, { deletedAt: 5 }),
      game('2026-12-18T21:00', three, [0], undefined, { deletedAt: 5 }),
    ], players, decks)
    expect(nights).toHaveLength(1)
    expect(nights[0].games.map(line => line.winners)).toEqual([[{ player: 'Brik', deck: 'Tide' }]])
    expect(nights[0].wins).toEqual([{ name: 'Brik', wins: 1 }])
  })

  it('count a player who sat at one table twice, as two records merged later, once', () => {
    const [night] = nightsOf([game('2026-12-11T20:00', ['brik:tide', 'old-brik:copy', 'cleo:moth'], [0], [0, 0, 1])], players, decks)
    expect(night.wins).toEqual([{ name: 'Brik', wins: 1 }])
  })

  it('show only the games that match every kind chosen, any of the chosen table sizes, and leave out a night without any (fb-9)', () => {
    const four = [...three, 'dora:vale']
    const played = [
      game('2026-12-11T20:00', three, [0]), game('2026-12-11T21:00', four, [3]), game('2026-12-12T20:00', ['old-brik:copy', 'dora:vale'], [0]),
      game('2027-01-08T20:00', four, [1]),
    ]
    const ids = (filter: GameFilter) => nightsOf(played, players, decks, filter).map(night => night.games.map(line => line.id.slice(6)))
    expect(ids({ player: 'dora', tables: [2, 3] })).toEqual([['2026-12-12T20:00']])
    // A merged deck and player count as the one they joined.
    expect(ids({ deck: 'tide', year: 2026 })).toEqual([['2026-12-12T20:00'], ['2026-12-11T20:00', '2026-12-11T21:00']])
    expect(ids({ tables: [3, 4] })).toEqual([['2027-01-08T20:00'], ['2026-12-11T20:00', '2026-12-11T21:00']])
    expect(ids({ player: 'ada', tables: [2] })).toEqual([])
    // Two teams of two are four players.
    expect(nightsOf([game('2026-12-11T20:00', four, [0], [0, 0, 1, 1])], players, decks, { tables: [4] })).toHaveLength(1)
    expect(nightsOf([game('2026-12-11T20:00', four, [0], [0, 0, 1, 1])], players, decks, { tables: [2] })).toEqual([])
    // The night's wins count only the games shown.
    expect(nightsOf(played, players, decks, { tables: [4] }).at(-1)!.wins).toEqual([{ name: 'Dora', wins: 1 }])
  })

  it('give each game everyone at the table with their deck, the type, and turns and minutes only where the game kept them', () => {
    const [night] = nightsOf([
      game('2026-12-11T20:00', ['ada:regent', 'old-brik:copy', 'cleo:moth', 'dora:vale'], [1], [0, 1, 0, 1], { turns: 9, endedAt: new Date('2026-12-11T21:14').getTime() }),
      game('2026-12-11T21:30', three, [0, 2], undefined, { turns: null, endedAt: null }),
    ], players, decks)
    const [teams, draw] = night.games
    expect(teams.table.map(({ name, deck, side, won, drew }) => [name, deck?.id, side, won, drew])).toEqual([
      ['Ada', 'regent', 0, false, false], ['Brik', 'tide', 1, true, false], ['Cleo', 'moth', 0, false, false], ['Dora', 'vale', 1, true, false],
    ])
    expect([teams.turns, teams.minutes]).toEqual([9, 74])
    expect(draw.table.map(seat => seat.drew)).toEqual([true, false, true])
    expect([draw.turns, draw.minutes]).toEqual([null, null])
    expect(night.players).toBe(4)
  })
})
