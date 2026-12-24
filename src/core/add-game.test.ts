import { expect, it } from 'vitest'
import { addedGame, tonight } from './add-game'
import { allows } from './fields'

const now = new Date(2026, 11, 24, 12).getTime()
const seat = (n: number, won = false) => ({ player: `players/p${n}`, deck: `decks/d${n}`, won })
const EMPTY = { player: '', deck: '', won: false }

it('makes a game of what was filled in: lines left empty don’t count, two players are a duel, several winners a draw', () => {
  const game = addedGame({ day: '2026-12-19', seats: [seat(1), EMPTY, seat(2, true), seat(3)], note: ' Late one ' }, now)!
  expect(game).toMatchObject({ playedAt: new Date(2026, 11, 19, 20).getTime(), note: 'Late one' })
  expect(game.result).toEqual({
    type: 'free-for-all', winners: [1], firstSeat: null, direction: null,
    seats: [{ player: 'players/p1', deck: 'decks/d1', side: 0 }, { player: 'players/p2', deck: 'decks/d2', side: 1 }, { player: 'players/p3', deck: 'decks/d3', side: 2 }],
  })
  expect(allows('games', 'result', game.result)).toBe(true)
  const duel = addedGame({ day: '2026-12-19', seats: [seat(1, true), seat(2, true)], note: '' }, now)!
  expect([duel.result.type, duel.result.winners]).toEqual(['duel', [0, 1]])
  expect(allows('games', 'result', duel.result)).toBe(true)
})

it('waits until nothing is missing', () => {
  const two = [seat(1, true), seat(2)]
  const of = (change: object) => addedGame({ day: '2026-12-19', seats: two, note: '', ...change }, now)
  expect(of({})).not.toBeNull()
  for (const change of [
    { day: '' }, { day: '2026-12-25' }, { seats: [seat(1, true)] }, { seats: [seat(1), seat(2)] },
    { seats: [seat(1, true), { ...seat(2), deck: '' }] }, { seats: [seat(1, true), { ...seat(2), player: 'players/p1' }] },
    { seats: [seat(1, true), { ...seat(2), deck: 'decks/d1' }] },
  ]) expect(of(change), JSON.stringify(change)).toBeNull()
})

it('is never later than now, and belongs to the evening before until 6 in the morning', () => {
  expect(addedGame({ day: '2026-12-24', seats: [seat(1, true), seat(2)], note: '' }, now)!.playedAt).toBe(now)
  expect(tonight(new Date(2026, 11, 25, 1).getTime())).toBe('2026-12-24')
  expect(tonight(now)).toBe('2026-12-24')
})
