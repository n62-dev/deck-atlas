import { describe, expect, it } from 'vitest'
import { back, costOf, currentOf, faceOf, isPlanarDeck, planeswalk, roll, startDeck, turnKey, withCounters, type PlanarDeck } from './planar-deck'

// Made-up cards: what the deck needs is the name and whether it is a phenomenon.
const cards = {
  a: { name: 'Alpha Plane', type: 'Plane — Somewhere' },
  b: { name: 'Beta Plane', type: 'Plane — Elsewhere' },
  c: { name: 'Gamma Plane', type: 'Plane — Nowhere' },
  p: { name: 'Odd Event', type: 'Phenomenon' },
  x: { name: 'Chaotic Aether', type: 'Phenomenon' },
}
/** A random that keeps the order (Fisher-Yates with j = i). */
const keep = () => 0.999
/** Die faces: 0 chaos, 1 planeswalk, 2 to 5 blank. */
const face = (side: number) => () => (side + 0.5) / 6

describe('the planar deck', () => {
  it('starts with a plane on top: phenomena go to the bottom (CR 901.5)', () => {
    const deck = startDeck(['p', 'x', 'a', 'b'], cards, keep)
    expect(deck.order).toEqual(['a', 'b', 'p', 'x'])
    expect(currentOf(deck)).toBe('a')
    expect(deck.seen).toBe(1)
  })

  it('without cards it is empty and the die still rolls', () => {
    const deck = startDeck([], cards)
    expect(currentOf(deck)).toBeNull()
    expect(planeswalk(deck, cards)).toBe(deck)
    expect(faceOf(roll(deck, '1:0', face(0)), '1:0')).toBe('chaos')
  })

  it('shuffles', () => {
    const orders = new Set(Array.from({ length: 20 }, () => startDeck(['a', 'b', 'c'], cards).order.join()))
    expect(orders.size).toBeGreaterThan(1)
  })

  it('planeswalking puts the plane at the bottom and turns up the next', () => {
    const deck = planeswalk(startDeck(['a', 'b', 'c'], cards, keep), cards)
    expect(deck.order).toEqual(['b', 'c', 'a'])
    expect(deck.seen).toBe(2)
    expect(deck.shuffled).toBe(false)
  })

  it('a phenomenon is left like a plane: to the next card', () => {
    let deck = planeswalk(startDeck(['a', 'p', 'b'], cards, keep), cards)
    expect(currentOf(deck)).toBe('p')
    deck = planeswalk(deck, cards)
    expect(currentOf(deck)).toBe('b')
  })

  it('is shuffled again once every card was turned up, and not with the card just left first', () => {
    let deck = startDeck(['a', 'b', 'c'], cards, keep)
    deck = planeswalk(deck, cards)
    deck = planeswalk(deck, cards)
    expect(deck.seen).toBe(3)
    // The shuffle would keep the order a, b, c with c just left: c goes to the bottom.
    deck = planeswalk(deck, cards, keep)
    expect(deck.shuffled).toBe(true)
    expect(deck.seen).toBe(1)
    expect(currentOf(deck)).not.toBe('c')
    expect([...deck.order].sort()).toEqual(['a', 'b', 'c'])
    // Said once: the next roll or planeswalk forgets it.
    expect(roll(deck, '1:0', face(3)).shuffled).toBe(false)
  })

  it('counts the cost of rolling again in a turn, and starts again from free in the next turn (CR 901.9)', () => {
    const turn = turnKey(2, 1)
    let deck = startDeck(['a', 'b'], cards, keep)
    expect(costOf(deck, turn)).toBe(0)
    deck = roll(deck, turn, face(3))
    expect(faceOf(deck, turn)).toBe('blank')
    expect(costOf(deck, turn)).toBe(1)
    deck = roll(deck, turn, face(0))
    expect(faceOf(deck, turn)).toBe('chaos')
    expect(costOf(deck, turn)).toBe(2)
    const next = turnKey(2, 2)
    expect(costOf(deck, next)).toBe(0)
    expect(faceOf(deck, next)).toBeNull()
    deck = roll(deck, next, face(1))
    expect(faceOf(deck, next)).toBe('planeswalk')
    expect(costOf(deck, next)).toBe(1)
    // End turn taken back: that turn's count is gone, as it was counted over.
    expect(costOf(deck, turn)).toBe(0)
  })

  it('rolls the faces 1 in 6 chaos, 1 in 6 planeswalk, 4 in 6 blank', () => {
    const faces = [0, 1, 2, 3, 4, 5].map(side => roll(startDeck([], cards), 't', face(side)).face)
    expect(faces).toEqual(['chaos', 'planeswalk', 'blank', 'blank', 'blank', 'blank'])
  })

  it('Chaotic Aether: blank rolls are chaos until a player planeswalks away from a plane', () => {
    let deck = planeswalk(startDeck(['a', 'x', 'b', 'c'], cards, keep), cards)
    expect(deck.aether).toBe(true)
    // Leaving the phenomenon itself keeps it.
    deck = planeswalk(deck, cards)
    expect(currentOf(deck)).toBe('b')
    expect(roll(deck, 't', face(4)).face).toBe('chaos')
    expect(roll(deck, 't', face(1)).face).toBe('planeswalk')
    // Leaving a plane ends it.
    deck = planeswalk(deck, cards)
    expect(deck.aether).toBe(false)
    expect(roll(deck, 't', face(4)).face).toBe('blank')
  })

  it('"Back to …" takes back the latest planeswalk, keeping the rolls of this turn, until the next roll', () => {
    let deck = roll(startDeck(['a', 'b', 'c'], cards, keep), 't', face(1))
    deck = withCounters(deck, 3)
    deck = planeswalk(deck, cards)
    expect(deck.counters).toBe(0)
    expect(deck.face).toBeNull()
    const undone = back(deck)
    expect(currentOf(undone)).toBe('a')
    expect(undone.counters).toBe(3)
    expect(costOf(undone, 't')).toBe(1)
    expect(undone.before).toBeNull()
    expect(back(roll(deck, 't', face(3))).order).toEqual(deck.order)
  })

  it('counts counters on the current plane, never below 0', () => {
    const deck = startDeck(['a'], cards)
    expect(withCounters(deck, 4).counters).toBe(4)
    expect(withCounters(deck, -2).counters).toBe(0)
  })

  it('reads back only a deck as it keeps it', () => {
    let deck: PlanarDeck = planeswalk(roll(startDeck(['a', 'b'], cards), 't'), cards)
    deck = JSON.parse(JSON.stringify(deck))
    expect(isPlanarDeck(deck)).toBe(true)
    expect(isPlanarDeck(null)).toBe(false)
    expect(isPlanarDeck({ ...deck, order: [1, 2] })).toBe(false)
    expect(isPlanarDeck({ ...deck, face: 'wild' })).toBe(false)
    expect(isPlanarDeck({ ...deck, rolls: -1 })).toBe(false)
    expect(isPlanarDeck({ ...deck, before: { ...deck.before, seen: 'two' } })).toBe(false)
  })
})
