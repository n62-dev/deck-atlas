import { expect, it } from 'vitest'
import { merge, readStored, type Edit, type Stored } from './merge'

/** A deck with a bracket that was edited then, by its owner or someone else. */
function deck(bracket: number, time: number, byOwner: boolean, since?: number): Stored<'decks'> {
  const edit: Edit = { time, byOwner, ...(since !== undefined && { since }) }
  return {
    id: 'decks/x', player: 'players/anna', commander: 'Tide', secondCommander: '', label: '', bracket, mix: null, deckUrl: '', description: '',
    deletedAt: null, goneAt: null, mergedInto: null, edits: { bracket: edit },
  }
}

it.each([
  ['the newest edit', deck(3, 10, false), deck(4, 20, false), 4],
  ['the newest edit of the owner', deck(3, 10, true), deck(4, 20, true), 4],
  ['the owner against a newer edit of someone else', deck(3, 10, true), deck(4, 20, false), 3],
  ['the same one on every phone at the same time', deck(3, 10, false), deck(4, 10, false), 4],
  ['an edit under a new owner against an older owner’s', deck(3, 30, true), deck(4, 20, false, 20), 4],
  ['the later of two new owners', deck(3, 40, true, 25), deck(4, 30, false, 30), 4],
])('picks %s, whichever phone looks', (_, a, b, bracket) => {
  expect(merge(a, b).bracket).toBe(bracket)
  expect(merge(b, a)).toEqual(merge(a, b))
  expect(merge(merge(a, b), b)).toEqual(merge(a, b))
})

it('keeps a deck deleted for good whole against any version that isn’t, however new or whoever made it', () => {
  const gone: Stored<'decks'> = {
    ...deck(3, 10, false), deletedAt: 10, goneAt: 11,
    edits: { bracket: { time: 10, byOwner: false }, deletedAt: { time: 10, byOwner: false }, goneAt: { time: 11, byOwner: false } },
  }
  // Restored by the owner later, under a new owner even, and the bracket changed.
  const restored: Stored<'decks'> = {
    ...deck(5, 50, true, 40), edits: { bracket: { time: 50, byOwner: true, since: 40 }, deletedAt: { time: 50, byOwner: true, since: 40 } },
  }
  expect(merge(gone, restored)).toBe(gone)
  expect(merge(restored, gone)).toBe(gone)
  // Two versions deleted for good merge field by field as always.
  const later = { ...gone, bracket: 4, edits: { ...gone.edits, bracket: { time: 20, byOwner: false } } }
  expect(merge(gone, later)).toEqual(later)
  expect(merge(later, gone)).toBe(later)
})

/** A player with these answers to "Who are you?", the last one edited then. */
function player(phones: Record<string, boolean>, time: number): Stored<'players'> {
  return { id: 'players/anna', name: 'Anna', createdAt: 0, phones, deletedAt: null, mergedInto: null, edits: { phones: { time, byOwner: true } } }
}

it('joins the answers to “Who are you?” by phone, whichever is newer, and an answer taken back stays taken back', () => {
  const [a, b] = [player({ one: false, two: true }, 20), player({ one: true, three: true }, 10)]
  const joined = merge(a, b)
  expect(joined.phones).toEqual({ one: false, three: true, two: true })
  expect(Object.keys(joined.phones)).toEqual(['one', 'three', 'two'])
  expect(merge(b, a)).toEqual(joined)
  expect(merge(joined, b)).toBe(joined)
  expect(merge(a, player({ one: false }, 5))).toBe(a)
})

it('reads when a deck got its owner, and refuses what isn’t a time', () => {
  expect(readStored(deck(3, 20, false, 20))?.edits.bracket).toEqual({ time: 20, byOwner: false, since: 20 })
  expect(readStored(deck(3, 20, false))?.edits.bracket).toEqual({ time: 20, byOwner: false })
  expect(readStored(deck(3, 20, false, -1))).toBeNull()
  expect(readStored(player({ one: 'yes' } as never, 20))).toBeNull()
})
