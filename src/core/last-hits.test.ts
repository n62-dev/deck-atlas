import { describe, expect, it } from 'vitest'
import { lastHits } from './last-hits'
import { change, resume, undo, type Running } from './running'
import type { Entry } from './timeline'

/** Seconds, so that the lines are short. */
const life = (second: number, seat: number, delta: number): Entry => ({ at: second * 1000, kind: 'life', seat, delta })
const turn = (second: number): Entry => ({ at: second * 1000, kind: 'next-turn' })
const out = (second: number, seat = 0, how: 'life' | 'poison' = 'life'): Entry => ({ at: second * 1000, kind: 'knock-out', seat, how })
/** Seat 1 begins; every seat starts at 40. Seat 0 is the one who goes out. */
const begun = (entries: Entry[], players = 3, sides?: number[]): Running =>
  resume({ startingLife: 40, commanders: Array<number>(players).fill(1), ...(sides && { sides }) }, [{ at: 0, kind: 'first', seat: 1, direction: 'clockwise' }, ...entries])
const last = (entries: Entry[], seat = 0, players = 3, sides?: number[]) => lastHits(begun(entries, players, sides), seat)

describe('how the life ran out', () => {
  it('is trampled by one big hit, also in quick taps', () => {
    expect(last([life(5, 0, -12), out(6)])).toBe('trampled')
    expect(last([life(5, 0, -5), life(6, 0, -5), life(7, 0, -1), out(9)])).toBe('trampled')
    expect(last([life(5, 0, -5), life(20, 0, -5), out(21)])).toBeNull()
  })

  it('is burned by three small hits, and not by a bigger one among them', () => {
    expect(last([life(5, 0, -3), life(20, 0, -1), life(40, 0, -2), out(41)])).toBe('burned')
    expect(last([life(5, 0, -3), life(20, 0, -1), out(41)])).toBeNull()
    expect(last([life(5, 0, -3), life(20, 0, -5), life(40, 0, -2), out(41)])).toBeNull()
  })

  it('is drained when someone else gained about as much at any time in the same turn, also after the knock-out', () => {
    expect(last([life(5, 0, -4), life(300, 2, 4), out(301)])).toBe('drained')
    expect(last([life(5, 2, 3), life(300, 0, -4), out(301)])).toBe('drained')
    expect(last([life(5, 0, -4), out(6), life(300, 2, 4), turn(400)])).toBe('drained')
    expect(last([life(5, 0, -4), life(6, 2, 9), out(9)])).toBeNull()
    // Only the last hit counts, and only a gain.
    expect(last([life(5, 0, -4), life(6, 2, 4), life(20, 0, -7), out(21)])).toBeNull()
    expect(last([life(5, 0, -4), life(6, 2, -4), out(9)])).toBeNull()
  })

  it('is devoured by a hit of 10 or more that someone gained', () => {
    expect(last([life(5, 0, -12), life(60, 1, 12), out(61)])).toBe('devoured')
    expect(last([life(5, 0, -10), out(6), life(60, 1, 9)])).toBe('devoured')
    expect(last([life(5, 0, -9), life(60, 1, 10), out(61)])).toBe('drained')
    // The big hit was not the last one.
    expect(last([life(5, 0, -12), life(60, 0, -3), life(70, 1, 3), out(71)])).toBe('drained')
    expect(last([life(5, 0, -12), life(60, 1, 5), out(61)])).toBe('trampled')
  })

  it('is devoured by a big hit on someone with little left, told by what the other gained', () => {
    const low = [life(1, 0, -35), turn(2)]
    expect(last([...low, life(5, 0, -5), life(60, 2, 20), out(61)])).toBe('devoured')
    expect(last([...low, life(5, 0, -5), out(6), life(60, 2, 20)])).toBe('devoured')
    // A small gain, the other's gain a turn later, or life left.
    expect(last([...low, life(5, 0, -5), life(60, 2, 9), out(61)])).toBeNull()
    expect(last([...low, life(5, 0, -5), out(6), turn(7), life(60, 2, 20)])).toBeNull()
    expect(last([...low, life(5, 0, -4), life(60, 2, 20), out(61)])).toBeNull()
  })

  it('goes by the real hits when life counts on below 0 ("Can’t lose", "Still in")', () => {
    const [cantLose, canLose]: Entry[] = [{ at: 0, kind: 'cant-lose', seat: 0, on: true }, { at: 5500, kind: 'cant-lose', seat: 0, on: false }]
    const stillIn: Entry = { at: 1500, kind: 'still-in', seat: 0 }
    const low = [cantLose, life(1, 0, -36), turn(2)]
    // From 4 to −8, then the angel goes.
    expect(last([...low, life(5, 0, -12), canLose, out(6)])).toBe('trampled')
    expect(last([...low, life(5, 0, -12), life(5.2, 2, 12), canLose, out(6)])).toBe('devoured')
    // A hit of 6 below 0 was not cut, so someone else's big gain has nothing to do with it.
    expect(last([...low, life(5, 0, -6), life(5.2, 2, 20), canLose, out(6)])).toBeNull()
    // Out in a later turn, nothing taken in it: the plain line.
    expect(last([life(1, 0, -40), stillIn, life(3, 0, -4), turn(4), turn(5), out(6)])).toBeNull()
    expect(last([life(1, 0, -40), stillIn, turn(4), life(5, 0, -4), life(60, 2, 4), out(61)])).toBe('drained')
  })

  it('doesn’t look past the end of the turn, which a knock-out on one’s own turn ends too', () => {
    expect(last([life(5, 0, -4), out(6), turn(10), life(11, 1, 4)])).toBeNull()
    expect(last([life(3, 2, 4), turn(4), life(5, 0, -4), out(6)])).toBeNull()
    // Two turns on it is seat 0's own; going out passes it to seat 1.
    expect(last([turn(1), turn(2), life(5, 0, -4), life(6, 2, 4), out(7)])).toBe('drained')
    expect(last([turn(1), turn(2), life(5, 0, -4), out(7), life(8, 2, 4)])).toBeNull()
    // Seat 1 goes out on their own turn: what came before belongs to that turn, not to seat 2's.
    expect(last([life(3, 3, 4), life(4, 1, -40), out(5, 1), life(6, 0, -4), out(7)], 0, 4)).toBeNull()
  })

  it('goes back with Undo', () => {
    const drained = change(begun([life(5, 0, -4), out(6)]), life(60, 2, 4))
    expect(lastHits(drained, 0)).toBe('drained')
    expect(lastHits(undo(drained), 0)).toBeNull()
  })

  it('looks only at the turn they went out in, and at their last time out', () => {
    expect(last([life(5, 0, -12), turn(10), life(12, 0, -1), out(13)])).toBeNull()
    expect(last([life(5, 0, -12), out(6), { at: 7000, kind: 'back-in', seat: 0 }, turn(10), life(12, 0, -1), out(13)])).toBeNull()
  })

  it('takes a correction off the hit it belongs to', () => {
    expect(last([life(5, 0, -12), life(6, 0, 4), out(9)])).toBeNull()
  })

  it('counts commander damage as a hit, and a teammate’s life as their own', () => {
    expect(last([{ at: 5000, kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 11 }, out(6)])).toBe('trampled')
    expect(last([life(5, 1, -12), out(6, 0)], 1, 4, [0, 0, 1, 1])).toBe('trampled')
    // Their own team's gain drains nobody.
    expect(last([life(5, 0, -4), life(60, 1, 4), out(61)], 0, 4, [0, 0, 1, 1])).toBeNull()
  })

  it('says nothing for another reason, without a hit, or for someone still in', () => {
    expect(last([life(5, 0, -12), out(6, 0, 'poison')])).toBeNull()
    expect(last([out(6)])).toBeNull()
    expect(last([life(5, 0, -12)])).toBeNull()
  })
})

describe('a drain of the whole table', () => {
  /** Seat 0 was brought down to `left` the turn before. */
  const low = (left: number) => [life(1, 0, left - 40), turn(2)]

  it('gains one player what all the others lost together', () => {
    const each = [...low(2), life(5, 0, -2), life(10, 1, -2), life(15, 2, -2)]
    expect(last([...each, life(60, 3, 6), out(61)], 0, 4)).toBe('drained')
    expect(last([...each, out(16), life(60, 3, 6)], 0, 4)).toBe('drained')
    // Not exactly that much, or not everyone lost the same.
    expect(last([...each, life(60, 3, 8), out(61)], 0, 4)).toBeNull()
    expect(last([...low(2), life(5, 0, -2), life(10, 1, -2), life(60, 3, 6), out(61)], 0, 4)).toBeNull()
    expect(last([...low(2), life(5, 0, -2), life(10, 1, -2), life(15, 2, -4), life(60, 3, 8), out(61)], 0, 4)).toBeNull()
    // The gain comes a turn later.
    expect(last([...each, out(16), turn(20), life(60, 3, 6)], 0, 4)).toBeNull()
  })

  it('takes no more than is left of someone who goes to 0, and the gain may count either', () => {
    const each = [...low(1), life(5, 0, -5), life(10, 1, -5), life(15, 2, -5)]
    expect(last([...each, life(60, 3, 15), out(61)], 0, 4)).toBe('drained')
    expect(last([...each, life(60, 3, 11), out(61)], 0, 4)).toBe('drained')
    expect(last([...each, life(60, 3, 9), out(61)], 0, 4)).toBeNull()
  })

  it('takes someone below 0 at their word: nothing was cut there', () => {
    const angel: Entry = { at: 500, kind: 'cant-lose', seat: 1, on: true }
    const each = (tobin: number) => [angel, life(1, 0, -37), life(1, 1, -38), turn(2), life(5, 0, -5), life(10, 1, tobin), life(15, 2, -5)]
    expect(last([...each(-5), life(60, 3, 15), out(61)], 0, 4)).toBe('drained')
    expect(last([...each(-3), life(60, 3, 9), out(61)], 0, 4)).toBeNull()
  })

  it('doesn’t ask it of those who were out before, or went out in that turn by something else', () => {
    expect(last([life(1, 1, -40), out(2, 1), ...low(2).map(entry => ({ ...entry, at: entry.at + 2000 })), life(5, 0, -2), life(15, 2, -2), life(60, 3, 4), out(61)], 0, 4)).toBe('drained')
    expect(last([...low(2), life(3, 1, -40), out(4, 1), life(5, 0, -2), life(15, 2, -2), life(60, 3, 4), out(61)], 0, 4)).toBe('drained')
  })

  it('is devoured when each lost 10 or more', () => {
    expect(last([...low(3), life(5, 0, -10), life(10, 1, -10), life(15, 2, -10), life(60, 3, 30), out(61)], 0, 4)).toBe('devoured')
  })
})
