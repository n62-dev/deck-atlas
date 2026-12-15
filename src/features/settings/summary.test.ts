import { expect, it } from 'vitest'
import { summaryOf } from './summary'

const none = { players: 0, decks: 0, games: 0 }

it('says what is new and changed', () => {
  expect(summaryOf({ added: { players: 0, decks: 1, games: 3 }, changed: { ...none, decks: 2 }, unreadable: 0 }))
    .toBe('New: 3 games, 1 deck. Changed: 2 decks.')
  expect(summaryOf({ added: none, changed: none, unreadable: 0 })).toBe('Nothing new. You already had everything.')
  expect(summaryOf({ added: none, changed: none, unreadable: 1 })).toContain('1 entry couldn’t be read')
})
