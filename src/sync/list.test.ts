import { expect, it } from 'vitest'
import type { Stored } from '../core/merge'
import { fingerprint, fingerprintOfSent, listOf, readList } from './list'

const edit = { time: 1000, byOwner: false }
const deck = {
  id: 'decks/a', player: 'players/a', commander: 'Krenko, Mob Boss', secondCommander: '', label: '', bracket: 3, mix: null, deckUrl: '', description: '',
  deletedAt: null, mergedInto: null,
  edits: { player: edit, commander: edit, bracket: edit },
} as unknown as Stored

it('tells versions of a record apart by edit time, owner and value', () => {
  const print = fingerprint(deck)
  expect(fingerprint(JSON.parse(JSON.stringify(deck)))).toBe(print)
  expect(fingerprint({ ...deck, edits: { ...deck.edits, bracket: { time: 1001, byOwner: false } } })).not.toBe(print)
  expect(fingerprint({ ...deck, edits: { ...deck.edits, bracket: { time: 1000, byOwner: true } } })).not.toBe(print)
  // Two phones that edited the same field in the same millisecond.
  expect(fingerprint({ ...deck, bracket: 4 } as Stored)).not.toBe(print)
})

it('counts only fields with an edit, so a field one version doesn’t know changes nothing', () => {
  expect(fingerprint({ ...deck, label: 'Goblins' } as Stored)).toBe(fingerprint(deck))
  expect(fingerprintOfSent({ ...deck, newField: 1 })).toBe(fingerprint(deck))
  expect(fingerprintOfSent({ ...deck, edits: { ...deck.edits, newField: edit } })).toBe(fingerprint(deck))
})

it('leaves out the timeline, which never changes after Done', () => {
  const game = { id: 'games/a', timeline: [], playedAt: 5, edits: { timeline: edit, playedAt: edit } } as unknown as Stored
  expect(fingerprint({ ...game, timeline: [{ at: 1, kind: 'next-turn' }] } as Stored)).toBe(fingerprint(game))
})

it('reads only lists, and only records', () => {
  expect(readList(JSON.parse(JSON.stringify(listOf([deck]))))).toEqual([['decks/a', fingerprint(deck)]])
  for (const wrong of [[['decks/a']], [['decks/a', 1]], ['decks/a'], [null]]) expect(readList(wrong)).toBeNull()
  for (const wrong of [null, 'decks/a', { id: 'lists/a', edits: {} }, { id: 'decks/a' }]) expect(fingerprintOfSent(wrong)).toBeNull()
})
