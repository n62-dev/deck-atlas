import { describe, expect, it } from 'vitest'
import { allows } from './fields'
import { isEntry, recorded, type Entry } from './timeline'

const at = 1_700_000_000_000
const ENTRIES: unknown[] = [
  { at, kind: 'life', seat: 0, delta: -3 },
  { at, kind: 'poison', seat: 1, delta: 1 },
  { at, kind: 'commander-damage', seat: 1, from: 0, commander: 1, delta: 4 },
  { at, kind: 'commander-tax', seat: 2, commander: 0, delta: 2 },
  { at, kind: 'first', seat: 3, direction: 'counterclockwise' },
  { at, kind: 'next-turn' },
  { at, kind: 'knock-out', seat: 0, how: 'commander-damage' },
  { at, kind: 'scry', seat: 2 },
  { at, kind: 'bonus-mana', seat: 3 },
  { at, kind: 'knock-out', seat: 1, how: 'card-says-lose' },
  { at, kind: 'back-in', seat: 0 },
  { at, kind: 'still-in', seat: 0 },
  { at, kind: 'counter', seat: 1, counter: 'experience', delta: 2 },
  { at, kind: 'marker', marker: 'monarch', seat: 2 },
  { at, kind: 'marker', marker: 'initiative', seat: null },
  { at, kind: 'ascend', seat: 0, on: true },
  { at, kind: 'cant-lose', seat: 3, on: true },
  { at, kind: 'day-night', to: 'night' },
  { at, kind: 'day-night', to: null },
]

describe('timeline entries', () => {
  it.each(ENTRIES)('accept %j', entry => {
    expect(isEntry(entry)).toBe(true)
  })

  it.each([
    ['nothing', null],
    ['a list', []],
    ['no kind', { at, seat: 0 }],
    ['an unknown kind', { at, kind: 'monarch', seat: 0 }],
    ['a counter that is not one', { at, kind: 'counter', seat: 0, counter: 'mana', delta: 1 }],
    ['a marker that is not one', { at, kind: 'marker', marker: 'crown', seat: 0 }],
    ['a marker for a seat that does not exist', { at, kind: 'marker', marker: 'monarch', seat: 8 }],
    ['ascend that is not on or off', { at, kind: 'ascend', seat: 0, on: 'yes' }],
    ['"Can’t lose" that is not on or off', { at, kind: 'cant-lose', seat: 0, on: 1 }],
    ['a time of day that is not one', { at, kind: 'day-night', to: 'dusk' }],
    ['a kind from the prototype', { at, kind: 'constructor' }],
    ['no time', { kind: 'next-turn' }],
    ['a time that is not a whole number', { at: 1.5, kind: 'next-turn' }],
    ['a seat that does not exist', { at, kind: 'life', seat: 8, delta: 1 }],
    ['a seat that is not a number', { at, kind: 'life', seat: '0', delta: 1 }],
    ['a delta that is not a whole number', { at, kind: 'life', seat: 0, delta: 0.5 }],
    ['a delta that is too big', { at, kind: 'life', seat: 0, delta: 10000 }],
    ['a third commander', { at, kind: 'commander-tax', seat: 0, commander: 2, delta: 2 }],
    ['a missing field', { at, kind: 'commander-damage', seat: 0, commander: 0, delta: 1 }],
    ['an extra field', { at, kind: 'next-turn', seat: 0 }],
    ['a field of another kind', { at, kind: 'life', seat: 0, delta: 1, how: 'life' }],
    ['a direction that is not one', { at, kind: 'first', seat: 0, direction: 'left' }],
    ['a reason that is not one', { at, kind: 'knock-out', seat: 0, how: 'boredom' }],
  ])('refuse %s', (_, entry) => {
    expect(isEntry(entry)).toBe(false)
  })

  it('keep everything but the aids for a finished game', () => {
    const kept = recorded(ENTRIES as Entry[])
    expect(kept.map(entry => entry.kind)).toEqual(
      ['life', 'poison', 'commander-damage', 'commander-tax', 'first', 'next-turn', 'knock-out', 'scry', 'bonus-mana', 'knock-out', 'back-in'])
  })

  it('are all a received game may have in its timeline', () => {
    expect(allows('games', 'timeline', ENTRIES)).toBe(true)
    expect(allows('games', 'timeline', null)).toBe(true)
    expect(allows('games', 'timeline', [{ kind: 'life' }])).toBe(false)
  })
})
