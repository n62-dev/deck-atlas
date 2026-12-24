import { expect, it } from 'vitest'
import { addedGame, dayText, tonight, usualTime } from './add-game'
import { allows } from './fields'
import { eveningOf } from './evening'

const now = new Date(2026, 11, 24, 12).getTime()
const seat = (n: number, won = false) => ({ player: `players/p${n}`, deck: `decks/d${n}`, won })
const EMPTY = { player: '', deck: '', won: false }

it('makes a game of what was filled in: lines left empty don’t count, two players are a duel, several winners a draw', () => {
  const game = addedGame({ day: '2026-12-19', time: '19:30', seats: [seat(1), EMPTY, seat(2, true), seat(3)], note: ' Late one ' }, now)!
  expect(game).toMatchObject({ playedAt: new Date(2026, 11, 19, 19, 30).getTime(), note: 'Late one' })
  expect(game.result).toEqual({
    type: 'free-for-all', winners: [1], firstSeat: null, direction: null,
    seats: [{ player: 'players/p1', deck: 'decks/d1', side: 0 }, { player: 'players/p2', deck: 'decks/d2', side: 1 }, { player: 'players/p3', deck: 'decks/d3', side: 2 }],
  })
  expect(allows('games', 'result', game.result)).toBe(true)
  const duel = addedGame({ day: '2026-12-19', time: '20:00', seats: [seat(1, true), seat(2, true)], note: '' }, now)!
  expect([duel.result.type, duel.result.winners]).toEqual(['duel', [0, 1]])
  expect(allows('games', 'result', duel.result)).toBe(true)
})

it('waits until nothing is missing', () => {
  const two = [seat(1, true), seat(2)]
  const of = (change: object) => addedGame({ day: '2026-12-19', time: '20:00', seats: two, note: '', ...change }, now)
  expect(of({})).not.toBeNull()
  for (const change of [
    { day: '' }, { day: '2026-12-25' }, { time: '' }, { seats: [seat(1, true)] }, { seats: [seat(1), seat(2)] },
    { seats: [seat(1, true), { ...seat(2), deck: '' }] }, { seats: [seat(1, true), { ...seat(2), player: 'players/p1' }] },
    { seats: [seat(1, true), { ...seat(2), deck: 'decks/d1' }] },
  ]) expect(of(change), JSON.stringify(change)).toBeNull()
})

it('belongs to the evening before until 6 in the morning, and can’t be still to come', () => {
  const at = (day: string, time: string, when = now) => addedGame({ day, time, seats: [seat(1, true), seat(2)], note: '' }, when)?.playedAt
  const late = at('2026-12-19', '00:30')!
  expect(late).toBe(new Date(2026, 11, 20, 0, 30).getTime())
  expect(dayText(eveningOf(late))).toBe('2026-12-19')
  expect(at('2026-12-19', '06:00')).toBe(new Date(2026, 11, 19, 6).getTime())
  // Tonight, at noon: noon can be saved, a minute later and the coming night can't.
  expect(at('2026-12-24', '12:00')).toBe(now)
  for (const time of ['12:01', '20:00', '00:30']) expect(at('2026-12-24', time), time).toBeUndefined()
  const night = new Date(2026, 11, 25, 1).getTime()
  expect(at('2026-12-24', '00:30', night)).toBe(new Date(2026, 11, 25, 0, 30).getTime())
  expect(at('2026-12-25', '00:30', night)).toBeUndefined()
  expect(tonight(new Date(2026, 11, 25, 1).getTime())).toBe('2026-12-24')
  expect(tonight(now)).toBe('2026-12-24')
})

it('is filled in with 20:00, or with the time it is while that is still to come, which can be saved', () => {
  const morning = new Date(2026, 11, 24, 9, 5, 40).getTime()
  expect(usualTime('2026-12-19', morning)).toBe('20:00')
  expect(usualTime('2026-12-24', morning)).toBe('09:05')
  expect(addedGame({ day: '2026-12-24', time: '09:05', seats: [seat(1, true), seat(2)], note: '' }, morning)).not.toBeNull()
  expect(usualTime('2026-12-24', new Date(2026, 11, 24, 21).getTime())).toBe('20:00')
  expect(usualTime('2026-12-24', new Date(2026, 11, 25, 1).getTime())).toBe('20:00')
})
