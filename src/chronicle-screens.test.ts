import { expect, it } from 'vitest'
import { ChronicleScreens } from './chronicle-screens.svelte'

const screens = () => {
  const shown: [string, string?][] = []
  return { chronicle: new ChronicleScreens((area, deck) => shown.push(deck ? [area, deck] : [area])), shown }
}

it('a deck from Chronicle opens in Atlas and goes back to Chronicle when it closes, once', () => {
  const { chronicle, shown } = screens()
  chronicle.openDeck('decks/1')
  expect(shown).toEqual([['atlas', 'decks/1']])
  chronicle.deckClosed()
  chronicle.deckClosed()
  expect(shown).toEqual([['atlas', 'decks/1'], ['chronicle']])
})

it('a deck page opened in Atlas itself, or left another way, goes nowhere when it closes', () => {
  const { chronicle, shown } = screens()
  chronicle.deckClosed()
  chronicle.openDeck('decks/1')
  chronicle.leave()
  chronicle.deckClosed()
  expect(shown).toEqual([['atlas', 'decks/1']])
})

it('back closes the newest page, and says so; leaving closes them all, also those under a deck’s page in Atlas', () => {
  const { chronicle, shown } = screens()
  chronicle.pages = [{ player: 'players/ada' }, { player: 'players/brik' }]
  expect(chronicle.back()).toBe(true)
  expect(chronicle.pages).toEqual([{ player: 'players/ada' }])
  // A deck's page from Ada's page: back from it finds her page.
  chronicle.openDeck('decks/1')
  chronicle.deckClosed()
  expect(shown.at(-1)).toEqual(['chronicle'])
  expect(chronicle.pages).toEqual([{ player: 'players/ada' }])
  expect(chronicle.back()).toBe(true)
  expect(chronicle.back()).toBe(false)

  chronicle.pages = [{ player: 'players/ada' }]
  chronicle.openDeck('decks/1')
  chronicle.leave()
  expect(chronicle.pages).toEqual([])
})

it('a deck’s page opens Games or a game’s page in Chronicle; back returns to the deck’s page, with what was below it (fb-9)', () => {
  const { chronicle, shown } = screens()
  chronicle.openFromDeck('decks/1')
  expect(shown).toEqual([['chronicle']])
  chronicle.pages = [{ game: 'games/1' }]
  expect(chronicle.back()).toBe(true)
  expect(chronicle.pages).toEqual([])
  expect(chronicle.back()).toBe(true)
  expect(shown.at(-1)).toEqual(['atlas', 'decks/1'])
  expect(chronicle.fromDeck).toBe(null)

  // From Ada's page to a deck, from there to a game: back finds the game, then the deck, then her page.
  chronicle.pages = [{ player: 'players/ada' }]
  chronicle.openDeck('decks/2')
  chronicle.openFromDeck('decks/2', 'games/2')
  expect(chronicle.pages).toEqual([{ game: 'games/2' }])
  chronicle.pages = [...chronicle.pages, { player: 'players/brik' }]
  expect(chronicle.back()).toBe(true)
  expect(chronicle.back()).toBe(true)
  expect(shown.at(-1)).toEqual(['atlas', 'decks/2'])
  expect(chronicle.deckOpen).toBe(true)
  chronicle.deckClosed()
  expect(shown.at(-1)).toEqual(['chronicle'])
  expect(chronicle.pages).toEqual([{ player: 'players/ada' }])

  chronicle.openFromDeck('decks/1')
  chronicle.leave()
  expect([chronicle.fromDeck, chronicle.pages, chronicle.deckOpen]).toEqual([null, [], false])
})
