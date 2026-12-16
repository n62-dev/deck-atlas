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
