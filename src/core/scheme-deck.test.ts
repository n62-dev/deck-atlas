import { describe, expect, it } from 'vitest'
import { abandon, isSchemeDeck, schemesIn, setInMotion, startSchemes, takeBack, withSchemeCounters } from './scheme-deck'
import { schemeCounter, schemeText } from './schemes'

// Made-up cards: the deck needs only which ones are ongoing.
const cards = { a: { type: 'Scheme' }, b: { type: 'Ongoing Scheme' }, c: { type: 'Scheme' }, d: { type: 'Ongoing Scheme' } }
/** A random that keeps the order. */
const keep = () => 0.999
const deck = () => startSchemes(['a', 'b', 'c', 'd'], keep)

describe('the scheme deck', () => {
  it('turns up one after the other: a scheme goes to the bottom, an ongoing one stays face up', () => {
    const one = setInMotion(deck(), '1:0', cards)
    expect(one).toMatchObject({ order: ['b', 'c', 'd', 'a'], latest: 'a', ongoing: [], turn: '1:0' })
    const two = setInMotion(one, '2:0', cards)
    expect(two).toMatchObject({ order: ['c', 'd', 'a'], latest: 'b', ongoing: [{ id: 'b', counters: 0 }], turn: '2:0' })
    // Several can be ongoing.
    expect(setInMotion(setInMotion(two, '3:0', cards), '3:0', cards).ongoing.map(({ id }) => id)).toEqual(['b', 'd'])
  })

  it('puts an abandoned scheme at the bottom, and only one that is there', () => {
    const two = setInMotion(setInMotion(deck(), '1:0', cards), '2:0', cards)
    expect(abandon(two, 'b')).toMatchObject({ order: ['c', 'd', 'a', 'b'], ongoing: [] })
    expect(abandon(two, 'c')).toBe(two)
  })

  it('takes back the latest scheme or Abandon, one step', () => {
    const one = setInMotion(deck(), '1:0', cards)
    const two = setInMotion(one, '2:0', cards)
    expect(takeBack(two)).toEqual({ ...one, before: null })
    expect(takeBack(takeBack(two))).toEqual(takeBack(two))
    expect(takeBack(abandon(two, 'b')).ongoing).toEqual([{ id: 'b', counters: 0 }])
  })

  it('keeps counters on an ongoing scheme, never below 0', () => {
    const two = setInMotion(setInMotion(deck(), '1:0', cards), '2:0', cards)
    expect(withSchemeCounters(two, 'b', 3).ongoing).toEqual([{ id: 'b', counters: 3 }])
    expect(withSchemeCounters(two, 'b', -1).ongoing).toEqual([{ id: 'b', counters: 0 }])
  })

  it('never loses a card, and does nothing without any', () => {
    let now = deck()
    for (let i = 0; i < 9; i++) now = i % 4 === 3 ? abandon(now, now.ongoing[0].id) : setInMotion(now, `${i}`, cards)
    expect(schemesIn(now).sort()).toEqual(['a', 'b', 'c', 'd'])
    const empty = startSchemes([])
    expect(setInMotion(empty, '1:0', cards)).toBe(empty)
  })

  it('is read back after a reload, and nothing else is', () => {
    const two = setInMotion(setInMotion(deck(), '1:0', cards), '2:0', cards)
    expect(isSchemeDeck(JSON.parse(JSON.stringify(two)))).toBe(true)
    for (const broken of [null, {}, { ...two, order: [3] }, { ...two, ongoing: [{ id: 'b', counters: -1 }] }, { ...two, before: { order: 5 } }]) expect(isSchemeDeck(broken)).toBe(false)
  })
})

describe('a scheme’s text', () => {
  it('comes without the reminder every ongoing scheme begins with, and names its counters', () => {
    const text = '(An ongoing scheme remains face up until it’s abandoned.)\nAt the beginning of your end step, put a doom counter on this scheme.'
    expect(schemeText({ text })).toBe('At the beginning of your end step, put a doom counter on this scheme.')
    expect(schemeCounter({ text })).toBe('doom')
    expect(schemeCounter({ text: 'Put a +1/+1 counter on target creature.' })).toBeNull()
  })
})
