import { describe, expect, it } from 'vitest'
import { lastGame, whenPlayed } from './last-game'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

const player = (id: string, name: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name, phones: { phone: true }, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, commander: string, label = '', rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, commander, secondCommander: '', label, mix: null, deletedAt: null, mergedInto: null, ...rest }) as DeckRecord
/** Seats as "player:deck" with their side; `winners` are sides. */
const game = (playedAt: number, seats: [string, number][], winners: number[], rest: Partial<GameRecord> = {}) =>
  ({
    id: `games/${playedAt}`, playedAt, deletedAt: null,
    result: {
      type: 'free-for-all', firstSeat: null, direction: null, winners,
      seats: seats.map(([seat, side]) => ({ player: seat.split(':')[0], deck: seat.split(':')[1], side })),
    },
    ...rest,
  }) as GameRecord

const players = [player('wren', 'Wren'), player('tobin', 'Tobin'), player('isolde', 'Isolde'), player('old-wren', 'Wren W.', { mergedInto: 'wren' })]
const decks = [
  deck('krenko', 'wren', 'Krenko, Mob Boss', 'Krenko'), deck('kess', 'tobin', 'Kess, Dissident Mage'), deck('edgar', 'isolde', 'Edgar Markov', 'Edgar'),
  deck('old-krenko', 'wren', 'Krenko, Mob Boss', 'Old Krenko', { mergedInto: 'krenko' }),
]
const three: [string, number][] = [['wren:krenko', 0], ['tobin:kess', 1], ['isolde:edgar', 2]]

describe('the last game on the home screen', () => {
  it('is the latest one that isn’t deleted: who won, with which deck', () => {
    const games = [game(300, three, [2], { deletedAt: 400 }), game(200, three, [0]), game(100, three, [1])]
    expect(lastGame(games, players, decks)).toEqual({ id: 'games/200', playedAt: 200, text: 'Wren won with Krenko' })
  })

  it('names a deck by its short name, else its commander, and goes by whom a merged player or deck joined', () => {
    expect(lastGame([game(1, three, [1])], players, decks)?.text).toBe('Tobin won with Kess, Dissident Mage')
    expect(lastGame([game(1, [['old-wren:old-krenko', 0], ['tobin:kess', 1]], [0])], players, decks)?.text).toBe('Wren won with Krenko')
  })

  it('names both of a winning team, and everyone who drew', () => {
    const teams: [string, number][] = [['wren:krenko', 0], ['tobin:kess', 1], ['isolde:edgar', 0], ['wren:krenko', 1]]
    expect(lastGame([game(1, teams, [0])], players, decks)?.text).toBe('Wren and Isolde won with Krenko and Edgar')
    expect(lastGame([game(1, three, [0, 1, 2])], players, decks)?.text).toBe('Draw between Wren, Tobin and Isolde')
  })

  it('is null without games', () => {
    expect(lastGame([], players, decks)).toBeNull()
    expect(lastGame([game(1, three, [0], { deletedAt: 2 })], players, decks)).toBeNull()
  })
})

describe('when it was played', () => {
  // A Wednesday evening.
  const now = new Date(2026, 11, 16, 21, 30)
  it('today, yesterday, then the weekday for a week, then the date, with the year when it isn’t this one', () => {
    expect(whenPlayed(new Date(2026, 11, 16, 0, 5).getTime(), now)).toBe('today')
    expect(whenPlayed(new Date(2026, 11, 15, 23, 50).getTime(), now)).toBe('yesterday')
    expect(whenPlayed(new Date(2026, 11, 11, 20, 0).getTime(), now)).toBe('Friday')
    expect(whenPlayed(new Date(2026, 11, 10, 20, 0).getTime(), now)).toBe('Thursday')
    expect(whenPlayed(new Date(2026, 11, 9, 20, 0).getTime(), now)).toBe('9 December')
    expect(whenPlayed(new Date(2025, 11, 31, 20, 0).getTime(), now)).toBe('31 December 2025')
  })

  it('counts calendar days across a change of the clocks, and a clock behind the game as today', () => {
    // In Europe/Berlin, where the tests run (vite.config.ts), 29 March 2026 has 23 hours and 25 October 25.
    expect(whenPlayed(new Date(2026, 2, 29, 22, 0).getTime(), new Date(2026, 2, 30, 9, 0))).toBe('yesterday')
    expect(whenPlayed(new Date(2026, 9, 25, 22, 0).getTime(), new Date(2026, 9, 26, 9, 0))).toBe('yesterday')
    expect(whenPlayed(new Date(2026, 2, 28, 22, 0).getTime(), new Date(2026, 2, 30, 9, 0))).toBe('Saturday')
    expect(whenPlayed(new Date(2026, 11, 17, 1, 0).getTime(), now)).toBe('today')
  })
})
