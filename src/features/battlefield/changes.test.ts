import { describe, expect, it } from 'vitest'
import { startTable, type SeatState } from '../../core/table'
import type { Entry } from '../../core/timeline'
import { describe as words, outWords, reasonOf } from './changes'

const at = 0
const names = ['Wren', 'Tobin']

describe('changes in words', () => {
  it('says the life of who counted on below 0, and "0 life" for everyone else out by life', () => {
    expect(words({ at, kind: 'knock-out', seat: 0, how: 'life' }, names, undefined, undefined, -4)).toBe('Wren is out, −4 life')
    expect(outWords('life', 0)).toBe('0 life')
    expect(outWords('poison', -4)).toBe('poison')
  })

  it.each<[Entry, string]>([
    [{ at, kind: 'life', seat: 0, delta: -5 }, 'Wren: −5 life'],
    [{ at, kind: 'life', seat: 1, delta: 3 }, 'Tobin: +3 life'],
    [{ at, kind: 'poison', seat: 1, delta: 1 }, 'Tobin: +1 poison'],
    [{ at, kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 4 }, 'Wren: +4 commander damage from Tobin'],
    [{ at, kind: 'commander-tax', seat: 0, commander: 0, delta: 2 }, 'Wren: +2 commander tax'],
    [{ at, kind: 'first', seat: 1, direction: 'counterclockwise' }, 'Tobin starts, counterclockwise'],
    [{ at, kind: 'next-turn' }, 'Turn ended'],
    [{ at, kind: 'knock-out', seat: 0, how: 'life' }, 'Wren is out, 0 life'],
    [{ at, kind: 'back-in', seat: 0 }, 'Wren is back in'],
    [{ at, kind: 'still-in', seat: 1 }, 'Tobin is still in'],
    [{ at, kind: 'counter', seat: 1, counter: 'energy', delta: 2 }, 'Tobin: +2 energy'],
    [{ at, kind: 'marker', marker: 'monarch', seat: 0 }, 'Monarch: Wren'],
    [{ at, kind: 'marker', marker: 'initiative', seat: null }, 'Initiative: nobody'],
    [{ at, kind: 'ascend', seat: 0, on: true }, 'Wren: ascend'],
    [{ at, kind: 'ascend', seat: 0, on: false }, 'Wren: ascend removed'],
    [{ at, kind: 'cant-lose', seat: 0, on: true }, "Wren can't lose"],
    [{ at, kind: 'cant-lose', seat: 0, on: false }, 'Wren can lose again'],
    [{ at, kind: 'day-night', to: 'night' }, 'It becomes night'],
    [{ at, kind: 'day-night', to: null }, 'No day or night'],
  ])('%j', (entry, text) => {
    expect(words(entry, names)).toBe(text)
  })

  it('names no direction when only who starts was picked', () => {
    expect(words({ at: 0, kind: 'first', seat: 1, direction: 'clockwise' }, names, undefined, false)).toBe('Tobin starts')
  })

  it('does not fail for a seat without a name', () => {
    expect(words({ at, kind: 'poison', seat: 5, delta: 1 }, names)).toBe('Player 6: +1 poison')
  })
})

describe('the reason in "Out or still in"', () => {
  const seat = (changes: Partial<SeatState>): SeatState => ({ ...startTable({ startingLife: 40, commanders: [1, 1] }).seats[0], ...changes })

  it('is the limit that is new, not one that was answered with "Still in"', () => {
    expect(reasonOf(seat({ poison: 10 }))).toBe('10 poison')
    expect(reasonOf(seat({ poison: 11, life: 0, answered: ['poison'] }))).toBe('0 life')
    expect(reasonOf(seat({ poison: 11, life: 0, answered: ['life'] }))).toBe('11 poison')
    // Asked again by a tap on "Still in": the most telling one.
    expect(reasonOf(seat({ damage: [[0], [23]], life: -2, answered: ['commander-damage', 'life'] }))).toBe('23 commander damage')
  })

  it('says life below 0 as it is, with a real minus', () => {
    expect(reasonOf(seat({ life: -7 }))).toBe('−7 life')
  })
})
