import { describe, expect, it } from 'vitest'
import { against, ordinal, playerPage } from './player-page'
import { percent, resultsOf } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

const player = (id: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name: id[0].toUpperCase() + id.slice(1), phones: {}, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, commander: id, secondCommander: '', label: '', mix: null, deletedAt: null, mergedInto: null, ...rest }) as DeckRecord
/** Seats as "player:deck"; `sides` gives each seat's side, everyone for themselves if left out. `winners` are sides, more than one a draw. */
const game = (seats: string[], winners: number[], sides = seats.map((_, index) => index)) =>
  ({
    id: crypto.randomUUID(), playedAt: 0, deletedAt: null,
    result: {
      type: 'free-for-all', firstSeat: null, direction: null, winners,
      seats: seats.map((seat, index) => ({ player: seat.split(':')[0], deck: seat.split(':')[1], side: sides[index] })),
    },
  }) as GameRecord
const times = (count: number, made: (index: number) => GameRecord) => Array.from({ length: count }, (_, index) => made(index))

const players = [player('ada'), player('brik'), player('cleo'), player('dora'), player('old-brik', { mergedInto: 'brik' })]
const decks = [
  deck('regent', 'ada'), deck('wisp', 'ada'), deck('gone', 'ada', { deletedAt: 5 }), deck('copy', 'ada', { mergedInto: 'regent' }),
  deck('tide', 'brik'), deck('moth', 'cleo'), deck('vale', 'dora'),
]
const versus = (played: GameRecord[], who = 'ada') => against(resultsOf(played, players, decks), who).map(({ id, games, wins, theirs }) => [id, games, wins, theirs])

describe('against', () => {
  it('counts for every opponent the games both played and how many each of them won', () => {
    const played = [
      game(['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale'], [0]),
      game(['ada:regent', 'brik:tide', 'cleo:moth'], [1]),
      game(['ada:regent', 'brik:tide'], [1]),
      // Not Ada's game.
      game(['brik:tide', 'cleo:moth'], [0]),
    ]
    expect(versus(played)).toEqual([['brik', 3, 1, 2], ['cleo', 2, 1, 0], ['dora', 1, 1, 0]])
  })

  it('in Two-Headed Giant the teammate is no opponent, and both opponents count', () => {
    const giant = (winner: number) => game(['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale'], [winner], [0, 0, 1, 1])
    expect(versus([giant(0), giant(1)])).toEqual([['cleo', 2, 1, 1], ['dora', 2, 1, 1]])
    expect(versus([giant(0)], 'brik')).toEqual([['cleo', 1, 1, 0], ['dora', 1, 1, 0]])
  })

  it('leaves draws out, as the ranking does', () => {
    expect(versus([game(['ada:regent', 'brik:tide', 'cleo:moth'], [0, 1, 2])])).toEqual([])
    expect(versus([game(['ada:regent', 'brik:tide', 'cleo:moth'], [0, 1, 2]), game(['ada:regent', 'brik:tide'], [0])])).toEqual([['brik', 1, 1, 0]])
  })

  it('counts a merged player as the one they were merged into, also on their own page', () => {
    const played = [game(['ada:regent', 'old-brik:tide'], [1]), game(['ada:regent', 'brik:tide'], [0])]
    expect(versus(played)).toEqual([['brik', 2, 1, 1]])
    expect(versus(played, 'brik')).toEqual([['ada', 2, 1, 1]])
    // Both records of Brik at one table: he isn't his own opponent, and Ada played him once.
    expect(versus([game(['ada:regent', 'brik:tide', 'old-brik:moth'], [1])])).toEqual([['brik', 1, 0, 1]])
    expect(versus([game(['ada:regent', 'brik:tide', 'old-brik:moth'], [1])], 'brik')).toEqual([['ada', 1, 1, 0]])
  })
})

describe('a player’s page', () => {
  const page = (id: string, played: GameRecord[]) => playerPage(id, players, decks, played)!

  it('has the total with the place in the ranking of all games, and a row per table size, with only the record below 5 games', () => {
    const played = [
      // Ada: 3 of 5 at tables of three, 1 of 2 at a table of four; Brik 2 of 7, Cleo 1 of 7.
      ...times(5, index => game(['ada:regent', 'brik:tide', 'cleo:moth'], [index < 3 ? 0 : index === 3 ? 1 : 2])),
      game(['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale'], [0]),
      game(['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale'], [1]),
    ]
    const { player, total, sizes } = page('ada', played)
    expect(player.id).toBe('ada')
    expect(total).toMatchObject({ games: 7, wins: 4, place: 1 })
    expect(sizes.map(({ name, games, wins, place }) => [name, `${wins} of ${games}`, place !== null])).toEqual([
      ['Table of 3', '3 of 5', true], ['Table of 4', '1 of 2', false],
    ])
    // The plain win rate at that size.
    expect(percent(sizes[0].rate)).toBe(60)
    expect(page('brik', played).total).toMatchObject({ games: 7, wins: 2, place: 2 })
    expect(page('dora', played).total).toMatchObject({ games: 2, wins: 0, place: null })
  })

  it('has no total, sizes or opponents without games, and still their own decks', () => {
    expect(page('cleo', [])).toMatchObject({ total: null, sizes: [], borrowed: [], against: [] })
    expect(page('cleo', []).own.map(({ name, games }) => [name, games])).toEqual([['moth', 0]])
  })

  it('lists their own decks by games, also without games, and a deleted one only with games; merged decks count as one', () => {
    const played = [
      game(['ada:regent', 'brik:tide'], [0]), game(['ada:copy', 'brik:tide'], [1]), game(['ada:gone', 'brik:tide'], [0]),
    ]
    const own = (games: GameRecord[]) => page('ada', games).own.map(({ name, wins, games }) => `${name} ${wins} of ${games}`)
    expect(own(played)).toEqual(['regent 1 of 2', 'gone 1 of 1', 'wisp 0 of 0'])
    expect(own([])).toEqual(['regent 0 of 0', 'wisp 0 of 0'])
  })

  it('lists the decks they borrowed with the owner, and a game with one counts for the player, not for the owner’s deck', () => {
    const played = [game(['brik:regent', 'ada:tide'], [0]), game(['brik:regent', 'cleo:moth'], [1]), game(['brik:moth', 'ada:regent'], [0])]
    const { borrowed, own } = page('brik', played)
    expect(borrowed.map(({ name, owner, wins, games }) => `${name} ${owner} ${wins} of ${games}`)).toEqual(['regent Ada 1 of 2', 'moth Cleo 1 of 1'])
    expect(own.map(({ name, games }) => [name, games])).toEqual([['tide', 0]])
    expect(page('ada', played).own.find(row => row.name === 'regent')).toMatchObject({ games: 1, wins: 0 })
  })

  it('is the page of the one a merged player was merged into, and none for a player this phone doesn’t have', () => {
    const played = [game(['old-brik:tide', 'ada:regent'], [0])]
    expect(page('old-brik', played)).toMatchObject({ player: { id: 'brik' }, total: { games: 1, wins: 1 } })
    expect(page('old-brik', played).against.map(({ name, games }) => [name, games])).toEqual([['Ada', 1]])
    expect(playerPage('nobody', players, decks, [])).toBeNull()
  })

  it('lists opponents by games, then by name', () => {
    const played = [game(['ada:regent', 'dora:vale', 'cleo:moth'], [0]), game(['ada:regent', 'dora:vale'], [1])]
    expect(page('ada', played).against.map(({ name, games, wins, theirs }) => [name, games, wins, theirs])).toEqual([['Dora', 2, 1, 1], ['Cleo', 1, 1, 0]])
    expect(page('dora', [game(['dora:vale', 'cleo:moth', 'brik:tide', 'ada:regent'], [0])]).against.map(({ name }) => name)).toEqual(['Ada', 'Brik', 'Cleo'])
  })
})

it('says places as they are said', () => {
  expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 101, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '10th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th'])
})

describe('games the ranking doesn’t count (Norman, 2026-12-25)', () => {
  const duel = (seats: string[], winner: number) => {
    const made = game(seats, [winner])
    return { ...made, result: { ...made.result, type: 'duel' as const } }
  }
  const page = (played: GameRecord[]) => playerPage('ada', players, decks, played)!

  it('stand in lines of their own, apart from the total, the table sizes and Against', () => {
    const shown = page([duel(['ada:regent', 'brik:tide'], 0), duel(['ada:regent', 'brik:tide'], 1), game(['ada:regent', 'cleo:moth', 'dora:vale'], [1])])
    expect(shown.total).toMatchObject({ games: 1, wins: 0 })
    expect(shown.sizes.map(row => row.name)).toEqual(['Table of 3'])
    expect(shown.others).toEqual([{ name: 'Duel', games: 2, wins: 1 }])
    expect(shown.against.map(({ id }) => id)).toEqual(['cleo', 'dora'])
  })

  it('leave no total, but every deck played still has its row, marked, also a deleted and a borrowed one', () => {
    const shown = page([duel(['ada:gone', 'brik:tide'], 0), duel(['ada:tide', 'brik:tide'], 0)])
    expect(shown.total).toBeNull()
    expect(shown.own.map(({ id, games, other }) => [id, games, other])).toEqual([['gone', 0, true], ['regent', 0, undefined], ['wisp', 0, undefined]])
    expect(shown.borrowed.map(({ id, games, other, owner }) => [id, games, other, owner])).toEqual([['tide', 0, true, 'Brik']])
  })
})
