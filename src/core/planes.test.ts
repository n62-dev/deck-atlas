import { describe, expect, it } from 'vitest'
import { counterOf, deckCards, isPhenomenon, partsOf, piecesOf, type PlaneCard } from './planes'

// Made-up cards in the shape of the real ones.
const card = (name: string, set: PlaneCard['set'], text = '', type = 'Plane — Somewhere'): PlaneCard =>
  ({ id: `${set}-${name}`, name, type, text, artist: 'Someone', image: 'https://cards.scryfall.io/normal/front/x.jpg', set })

describe('plane cards', () => {
  it('builds a deck from the sets switched on: each name once, the Anthology first, the left-out cards not at all', () => {
    const cards = [card('Shared Plane', 'moc'), card('Shared Plane', 'opca'), card('Only Machine', 'moc'), card('Only Doctor', 'who'),
      card('Spatial Merging', 'opca', '', 'Phenomenon'), card('Interplanar Tunnel', 'opca', '', 'Phenomenon')]
    expect(deckCards(cards, ['opca']).map(c => c.id)).toEqual(['opca-Shared Plane'])
    expect(deckCards(cards, ['opca', 'moc']).map(c => c.id)).toEqual(['opca-Shared Plane', 'moc-Only Machine'])
    expect(deckCards(cards, ['moc']).map(c => c.id)).toEqual(['moc-Shared Plane', 'moc-Only Machine'])
    expect(deckCards(cards, ['who', 'opca', 'moc'])).toHaveLength(3)
    expect(deckCards(cards, [])).toEqual([])
  })

  it('tells phenomena from planes', () => {
    expect(isPhenomenon({ type: 'Phenomenon' })).toBe(true)
    expect(isPhenomenon({ type: 'Plane — Dominaria' })).toBe(false)
  })

  it('marks the chaos ability, what happens on arriving or encountering, and on leaving', () => {
    const text = 'When you planeswalk to Test Realm, draw a card.\nAll creatures get +1/+1.\nWhen you planeswalk away from Test Realm, discard.\nWhenever chaos ensues, gain 1 life.'
    expect(partsOf({ name: 'Test Realm', text }).map(p => p.part)).toEqual(['arrive', null, 'leave', 'chaos'])
    expect(partsOf({ name: 'Odd Event', text: 'When you encounter Odd Event, each player draws a card.' })[0].part).toBe('arrive')
  })

  it('finds the counter a plane puts on itself', () => {
    expect(counterOf({ name: 'Test Realm', text: 'At the beginning of your upkeep, put a scroll counter on Test Realm.' })).toBe('scroll')
    expect(counterOf({ name: 'Test Realm', text: 'Put a +1/+1 counter on target creature.' })).toBeNull()
  })

  it('splits text into words and symbols', () => {
    expect(piecesOf('You may add {W}{U}, then {CHAOS}.')).toEqual([
      { text: 'You may add ', symbol: false }, { text: 'W', symbol: true }, { text: 'U', symbol: true }, { text: ', then ', symbol: false },
      { text: 'CHAOS', symbol: true }, { text: '.', symbol: false },
    ])
  })
})
