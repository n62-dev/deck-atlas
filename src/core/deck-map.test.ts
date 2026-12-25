import { describe, expect, it } from 'vitest'
import type { ListedDeck } from './deck-list'
import { deckDots, decksNear, dotName, dotNear, mapPlace, namedDots, placeNames, TAP_REACH, type Box, type Dot } from './deck-map'
import type { ArchetypeMix, DeckRecord } from './records'

const mix = (aggro: number, control: number, combo: number, midrange: number): ArchetypeMix => ({ aggro, control, combo, midrange })
const listed = (id: string, label: string, style: ArchetypeMix | null = null): ListedDeck => ({
  deck: { id, player: 'ada', commander: `${label}, the Commander`, secondCommander: '', label, mix: style } as DeckRecord,
  owner: 'ada',
  ownerName: 'Ada',
  mine: false,
  games: 0,
  other: false,
  wins: 0,
  added: 0,
})
const dot = (x: number, y: number, ...decks: ListedDeck[]): Dot => ({ x, y, decks: decks.length ? decks : [listed(`${x} ${y}`, 'Deck')] })
const SIZE = { width: 300, height: 300 }

describe('where the triangle lies', () => {
  it('is as big as fits with room around it, in the middle', () => {
    const at = mapPlace(356, 400)
    expect(at({ x: 0, y: 0 })).toEqual({ x: 28, y: expect.closeTo(72.1, 1) })
    expect(at({ x: 1, y: 0 }).x).toBe(328)
    // Too low for the width: the height decides, and the triangle sits in the middle.
    const low = mapPlace(800, 300)
    expect(low({ x: 0, y: 0 }).x + low({ x: 1, y: 0 }).x).toBeCloseTo(800)
    expect(low({ x: 0.5, y: Math.sqrt(3) / 2 }).y - low({ x: 0.5, y: 0 }).y).toBeCloseTo(230)
  })
})

describe('the dots', () => {
  const at = mapPlace(300, 300)
  it('leaves out decks without a style and puts decks on exactly the same spot together', () => {
    const decks = [
      listed('a', 'Atraxa', mix(0, 30, 20, 50)),
      listed('k', 'Krenko', mix(60, 0, 0, 40)),
      listed('l', 'Lathril'),
      // Another way to the same spot: midrange pulls like a third on each corner.
      listed('o', 'Other Atraxa', mix(10, 40, 30, 20)),
    ]
    const dots = deckDots(decks, at)
    expect(dots.map(dot => dot.decks.map(({ deck }) => deck.id))).toEqual([['a', 'o'], ['k']])
    expect(dotName(dots[0])).toBe('2 decks')
    expect(dotName(dots[1])).toBe('Krenko')
  })

  it('names a deck by its short name, cut after 18 letters', () => {
    expect(dotName(dot(0, 0, listed('x', 'A short name that is not short')))).toBe('A short name that…')
    expect(dotName(dot(0, 0, listed('x', 'Exactly eighteen 1')))).toBe('Exactly eighteen 1')
  })
})

describe('a tap', () => {
  const [krenko, edgar, atraxa, kess] = [listed('k', 'Krenko'), listed('e', 'Edgar'), listed('a', 'Atraxa'), listed('s', 'Kess')]
  const dots = [dot(100, 100, krenko), dot(130, 100, edgar), dot(200, 200, atraxa, kess)]

  it('picks the dot within 24 pixels, and nothing further away', () => {
    expect(decksNear(dots, 100, 100 + TAP_REACH)).toEqual([krenko])
    expect(decksNear(dots, 100, 100 + TAP_REACH + 1)).toEqual([])
    expect(decksNear(dots, 50, 50)).toEqual([])
  })

  it('offers every deck close to the finger by name, also those on one spot', () => {
    expect(decksNear(dots, 115, 100)).toEqual([edgar, krenko])
    expect(decksNear(dots, 205, 195)).toEqual([atraxa, kess])
  })

  it('points at the nearest dot within reach', () => {
    expect(dotNear(dots, 120, 100)).toBe(dots[1])
    expect(dotNear(dots, 10, 10)).toBeNull()
  })
})

describe('which dots get a name', () => {
  const dots = [dot(10, 10, listed('a', 'A')), dot(20, 20, listed('b', 'B')), dot(30, 30, listed('c', 'C'), listed('d', 'D')), dot(40, 40, listed('e', 'E'))]
  const ids = (named: Dot[]) => named.map(dot => dot.decks[0].deck.id)

  it('on a phone: none until something filters, then the ones found; the chosen deck always, first', () => {
    expect(namedDots(dots, { chosen: null, pointed: null, found: null, every: false })).toEqual([])
    expect(ids(namedDots(dots, { chosen: 'e', pointed: null, found: null, every: false }))).toEqual(['e'])
    expect(ids(namedDots(dots, { chosen: 'e', pointed: null, found: new Set(['b', 'd']), every: false }))).toEqual(['e', 'b', 'c'])
  })

  it('on a computer: every dot, the chosen one first, then the one pointed at, then the ones found', () => {
    expect(ids(namedDots(dots, { chosen: 'c', pointed: 'e', found: new Set(['b']), every: true }))).toEqual(['c', 'e', 'b', 'a'])
  })
})

describe('where names go', () => {
  const name = (dot: Dot, width = 60) => ({ dot, width })
  const covers = (a: Box, b: Box) => !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y)

  it('right of the dot when there is room', () => {
    const krenko = dot(100, 100)
    expect(placeNames([krenko], [name(krenko)], SIZE, 15).placed.get(krenko)).toEqual({ x: 108.5, y: 92.5, width: 60, height: 15 })
  })

  it('left, above or below when the right is taken by a dot or the edge', () => {
    const [a, right] = [dot(100, 100), dot(130, 100)]
    expect(placeNames([a, right], [name(a)], SIZE, 15).placed.get(a)!.x).toBe(100 - 8.5 - 60)
    const edge = dot(260, 100)
    expect(placeNames([edge], [name(edge)], SIZE, 15).placed.get(edge)!.x).toBe(260 - 8.5 - 60)
    const [middle, left, rightOf] = [dot(150, 100), dot(110, 100), dot(190, 100)]
    const above = placeNames([middle, left, rightOf], [name(middle)], SIZE, 15).placed.get(middle)!
    expect(above.y + above.height).toBe(100 - 8.5)
  })

  it('never over another name or a dot, and the first name gets its place first', () => {
    const dots = Array.from({ length: 30 }, (_, index) => dot(40 + (index % 6) * 40, 40 + Math.floor(index / 6) * 30))
    const { placed } = placeNames(dots, dots.map(dot => name(dot, 50)), SIZE, 15)
    const boxes = [...placed]
    expect(boxes.length).toBeGreaterThan(5)
    expect(boxes.length).toBeLessThan(30)
    for (const [own, box] of boxes) {
      expect(boxes.filter(([other, b]) => other !== own && covers(b, box))).toEqual([])
      for (const other of dots.filter(other => other !== own)) {
        expect(covers(box, { x: other.x - 9, y: other.y - 9, width: 18, height: 18 })).toBe(false)
      }
    }
  })

  it('gives a place that two names want to the one that comes first', () => {
    // Between a and b is room for one name; the other dots take every other place.
    const [a, b] = [dot(100, 100), dot(250, 100)]
    const dots = [a, b, dot(60, 100), dot(100, 80), dot(100, 120), dot(250, 80), dot(250, 120)]
    expect([...placeNames(dots, [name(a, 70), name(b, 70)], SIZE, 15).placed.keys()]).toEqual([a])
    expect([...placeNames(dots, [name(b, 70), name(a, 70)], SIZE, 15).placed.keys()]).toEqual([b])
  })

  it('with a filter on, a found deck’s name may cover faded dots, never a found dot or another name', () => {
    const [found, fadedRight, fadedLeft] = [dot(100, 100), dot(130, 100), dot(70, 100)]
    const faded = (dot: Dot) => dot === fadedRight || dot === fadedLeft
    // Right of it, over the faded dot.
    expect(placeNames([found, fadedRight, fadedLeft], [name(found)], SIZE, 15, faded).placed.get(found)!.x).toBe(108.5)
    // A found dot on the right sends it left, over the other faded dot.
    const other = dot(130, 100)
    const both = placeNames([found, other, fadedLeft], [name(found), name(other)], SIZE, 15, dot => dot === fadedLeft).placed
    expect(both.get(found)!.x).toBe(100 - 8.5 - 60)
    expect(covers(both.get(found)!, { x: 130 - 9, y: 100 - 9, width: 18, height: 18 })).toBe(false)
    expect(covers(both.get(other)!, both.get(found)!)).toBe(false)
    // A faded deck's own name (on a computer) still covers no dot.
    expect(placeNames([fadedRight, found], [name(fadedRight)], SIZE, 15, faded).placed.get(fadedRight)!.x).toBe(130 + 8.5)
    const [a, b] = [dot(200, 100), dot(230, 100)]
    expect(placeNames([a, b], [name(a)], SIZE, 15, () => true).placed.get(a)!.x).toBe(200 - 8.5 - 60)
    // Other labels avoid faded dots too.
    expect(placeNames([fadedRight], [], SIZE, 15, faded).free({ x: 125, y: 95, width: 10, height: 10 })).toBe(false)
  })

  it('leaves out a name that fits nowhere, and stays inside the box', () => {
    const corner = dot(5, 5)
    expect(placeNames([corner], [name(corner, 400)], SIZE, 15).placed.size).toBe(0)
  })

  it('tells whether another label would cover nothing', () => {
    const krenko = dot(100, 100)
    const { free } = placeNames([krenko], [name(krenko)], SIZE, 15)
    expect(free({ x: 120, y: 95, width: 20, height: 10 })).toBe(false)
    expect(free({ x: 95, y: 95, width: 10, height: 10 })).toBe(false)
    expect(free({ x: 100, y: 200, width: 40, height: 15 })).toBe(true)
  })
})
