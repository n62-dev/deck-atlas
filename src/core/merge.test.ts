import { expect, it } from 'vitest'
import { merge, type Edit, type Stored } from './merge'

/** A deck with a bracket that was edited then, by its owner or someone else. */
function deck(bracket: number, time: number, byOwner: boolean): Stored<'decks'> {
  const edit: Edit = { time, byOwner }
  return {
    id: 'decks/x', player: 'players/anna', commander: 'Tide', secondCommander: '', label: '', bracket, mix: null, deckUrl: '',
    deletedAt: null, mergedInto: null, edits: { bracket: edit },
  }
}

it.each([
  ['the newest edit', deck(3, 10, false), deck(4, 20, false), 4],
  ['the newest edit of the owner', deck(3, 10, true), deck(4, 20, true), 4],
  ['the owner against a newer edit of someone else', deck(3, 10, true), deck(4, 20, false), 3],
  ['the same one on every phone at the same time', deck(3, 10, false), deck(4, 10, false), 4],
])('picks %s, whichever phone looks', (_, a, b, bracket) => {
  expect(merge(a, b).bracket).toBe(bracket)
  expect(merge(b, a)).toEqual(merge(a, b))
  expect(merge(merge(a, b), b)).toEqual(merge(a, b))
})
