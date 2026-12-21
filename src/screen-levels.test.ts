import { expect, it } from 'vitest'
import type { SettingsPage } from './features/settings/Settings.svelte'
import { screenLevels, type Shown } from './screen-levels'

const pageBelow = (page: SettingsPage): SettingsPage => (page === 'game-types' || page === 'planechase' ? 'battlefield' : page === 'admin' ? 'group' : null)
const home: Shown = {
  game: { running: false, ending: null },
  tabs: false,
  startTable: true,
  committing: false,
  choosing: null,
  area: null,
  chronicle: { pages: [], deckOpen: false },
  openDeck: null,
  editingDeck: false,
  stylingDeck: false,
  settingsPage: null,
  pageBelow,
}
const levels = (change: Partial<Shown>) => screenLevels({ ...home, ...change })

it('counts home as 0 and an area as 1', () => {
  expect(levels({})).toBe(0)
  expect(levels({ area: 'chronicle' })).toBe(1)
  expect(levels({ area: 'settings' })).toBe(1)
})

it('counts the window for a new game, then the start table above it, also while it opens', () => {
  expect(levels({ choosing: 'home' })).toBe(1)
  expect(levels({ choosing: 'home', committing: true })).toBe(2)
  expect(levels({ area: 'battlefield' })).toBe(2)
  expect(levels({ area: 'battlefield', startTable: false })).toBe(1)
  expect(levels({ area: null, choosing: 'table' })).toBe(3)
})

it('takes Battlefield as home with the tab bar, and a running game as home with its end screen above', () => {
  expect(levels({ tabs: true, area: 'battlefield' })).toBe(0)
  expect(levels({ tabs: true, choosing: 'table' })).toBe(1)
  expect(levels({ area: 'battlefield', game: { running: true, ending: null } })).toBe(0)
  expect(levels({ area: 'battlefield', game: { running: true, ending: {} } })).toBe(1)
})

it('counts a deck\'s page, its form and its style, also above Chronicle\'s pages', () => {
  expect(levels({ area: 'atlas', openDeck: 'decks/1', editingDeck: true, stylingDeck: true })).toBe(4)
  expect(levels({ area: 'atlas', editingDeck: true })).toBe(2)
  expect(levels({ area: 'chronicle', chronicle: { pages: [{}, {}], deckOpen: false } })).toBe(3)
  expect(levels({ area: 'atlas', openDeck: 'decks/1', chronicle: { pages: [{}, {}], deckOpen: true } })).toBe(4)
  // Chronicle opened from a deck's page (fb-9): one above it, Games or the game's page it opened with, and its pages above that.
  expect(levels({ area: 'chronicle', chronicle: { pages: [], deckOpen: false, fromDeck: { pages: [], deckOpen: false, base: 0 } } })).toBe(3)
  expect(levels({ area: 'chronicle', chronicle: { pages: [{}, {}], deckOpen: false, fromDeck: { pages: [], deckOpen: false, base: 1 } } })).toBe(4)
  expect(levels({ area: 'chronicle', chronicle: { pages: [{}], deckOpen: false, fromDeck: { pages: [{}, {}], deckOpen: true, base: 1 } } })).toBe(5)
})

it('counts Settings\' pages one level each', () => {
  expect(levels({ area: 'settings', settingsPage: 'display' })).toBe(2)
  expect(levels({ area: 'settings', settingsPage: 'group' })).toBe(2)
  expect(levels({ area: 'settings', settingsPage: 'game-types' })).toBe(3)
  expect(levels({ area: 'settings', settingsPage: 'admin' })).toBe(3)
})
