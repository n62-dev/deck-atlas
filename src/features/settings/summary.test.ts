import { expect, it } from 'vitest'
import { summaryOf } from './summary'

const none = { players: 0, decks: 0, games: 0, group: 0 }

it('says what is new and changed', () => {
  expect(summaryOf({ added: { ...none, decks: 1, games: 3 }, changed: { ...none, decks: 2 }, unreadable: 0 }))
    .toBe('New: 3 games, 1 deck. Changed: 2 decks.')
  expect(summaryOf({ added: { players: 5, decks: 20, games: 16, group: 1 }, changed: none, unreadable: 0 }))
    .toBe('New: 16 games, 20 decks, 5 players, the group’s name.')
  expect(summaryOf({ added: none, changed: { ...none, group: 1 }, unreadable: 0 })).toBe('Changed: the group’s name.')
  expect(summaryOf({ added: none, changed: none, unreadable: 0 })).toBe('Nothing new. You already had everything.')
  expect(summaryOf({ added: none, changed: none, unreadable: 1 })).toContain('1 entry couldn’t be read')
})
