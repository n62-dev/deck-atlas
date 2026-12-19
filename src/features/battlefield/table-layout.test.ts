import { describe, expect, it } from 'vitest'
import { PLAYER_COUNTS } from '../../core/game-types'
import { arrowSpot, columnEnd, FACING, gridArea, miniArea, placesFor, rowsFor, slimDevice, teamSides, underStrip } from './table-layout'

const text = (count: number) => placesFor(count).map(({ side, row }) => `${side}${row}`)

describe('table layout', () => {
  it('seats run clockwise from the top left, with the odd one at the short end', () => {
    expect(text(2)).toEqual(['top1', 'bottom2']) // a duel: one at the top, facing down, and one at the bottom
    expect(text(3)).toEqual(['left1', 'right1', 'bottom2'])
    expect(text(4)).toEqual(['left1', 'right1', 'right2', 'left2'])
    expect(text(5)).toEqual(['left1', 'right1', 'right2', 'bottom3', 'left2'])
    expect(text(6)).toEqual(['left1', 'right1', 'right2', 'right3', 'left3', 'left2'])
  })

  it('has a layout for every number of players the modes take', () => {
    for (const count of PLAYER_COUNTS) {
      expect(placesFor(count), `${count} players`).toHaveLength(count)
      expect(rowsFor(count)).not.toBe('')
    }
  })

  it('gives every seat its own place in the grid', () => {
    for (const count of PLAYER_COUNTS) {
      const areas = placesFor(count).map(gridArea)
      expect(new Set(areas).size).toBe(count)
    }
    expect(placesFor(3).map(gridArea)).toEqual(['1 / 1', '1 / 2', '2 / 1 / auto / span 2'])
    expect(placesFor(2).map(gridArea)).toEqual(['1 / 1 / auto / span 2', '2 / 1 / auto / span 2'])
    expect(rowsFor(2)).toBe('1fr 1fr')
    expect(rowsFor(4)).toBe('1fr 1fr')
    expect(rowsFor(3)).toBe('1fr .6fr')
    expect(rowsFor(5)).toBe('1fr 1fr 1fr')
    expect(rowsFor(6)).toBe('1fr 1fr 1fr')
  })

  it('says which edge of a tile the strip covers, also for the second row, and none for rows further down', () => {
    expect(placesFor(4).map((_, i) => underStrip(placesFor(4), i))).toEqual(['right', 'left', 'right', 'left'])
    expect(placesFor(3).map((_, i) => underStrip(placesFor(3), i))).toEqual(['right', 'left', 'top'])
    expect(placesFor(2).map((_, i) => underStrip(placesFor(2), i))).toEqual(['top', 'top'])
  })

  it('puts every seat in the small field of every seat, each place once', () => {
    for (const count of PLAYER_COUNTS) {
      const places = placesFor(count)
      for (let seat = 0; seat < count; seat++) {
        const areas = places.map((_, other) => miniArea(places, seat, other))
        expect(new Set(areas).size).toBe(count)
      }
    }
  })

  it('shows the other player of a duel across the table', () => {
    const places = placesFor(2)
    expect([miniArea(places, 0, 0), miniArea(places, 0, 1)]).toEqual(['2 / 1', '1 / 1'])
    expect([miniArea(places, 1, 1), miniArea(places, 1, 0)]).toEqual(['2 / 1', '1 / 1'])
  })

  it('shows the seat opposite as a player sees it, turned to their view', () => {
    const places = placesFor(4)
    // Seat 0 sits at the left, row 1: itself on the near side, its left neighbour (seat 3) in the same column.
    expect(miniArea(places, 0, 0)).toBe('2 / 1')
    expect(miniArea(places, 0, 3)).toBe('2 / 2')
    expect(miniArea(places, 0, 1)).toBe('1 / 1')
  })
})

describe('Two-Headed Giant', () => {
  it('seats a team on each long side', () => {
    expect(teamSides(4)).toEqual([0, 1, 1, 0])
  })
})

describe('a duel', () => {
  it('turns the top player to face down', () => {
    expect(placesFor(2).map(place => FACING[place.side])).toEqual([180, 0])
  })
})

describe('the long sides', () => {
  // A quarter turn clockwise (90) puts the foot of the text at the left edge, where that player sits; the right column turns the other way.
  it('turn each tile towards the edge its player sits at', () => {
    expect(placesFor(4).map(place => FACING[place.side])).toEqual([90, -90, -90, 90])
    expect(placesFor(5).map(place => FACING[place.side])).toEqual([90, -90, -90, 0, 90])
  })
})

describe('the slim device', () => {
  const each = <T>(count: number, rule: (places: ReturnType<typeof placesFor>, index: number) => T) => placesFor(count).map((_, i) => rule(placesFor(count), i))

  it('is for 5 and 6 players only', () => {
    expect([2, 3, 4, 5, 6].map(slimDevice)).toEqual([false, false, false, true, true])
  })

  it('runs along the top edge of every tile on the long sides', () => {
    expect(each(5, underStrip)).toEqual(['top', 'top', 'top', null, 'top'])
    expect(each(6, underStrip)).toEqual(['top', 'top', 'top', 'top', 'top', 'top'])
  })

  it('touches only one corner of the tiles where the column begins or ends', () => {
    expect(each(5, columnEnd)).toEqual(['right', 'left', null, null, null])
    expect(each(6, columnEnd)).toEqual(['right', 'left', null, 'right', 'left', null])
    expect(each(4, columnEnd)).toEqual([null, null, null, null])
  })
})

describe('the arrow from the first to the second player', () => {
  // Four tiles of 200 x 400 with a gap of 10, the big button where they meet.
  const tile = (column: number, row: number) => ({ x: column * 210, y: row * 410, width: 200, height: 400 })
  const middle = { x: 205, y: 405 }

  it('lies on the line between the two tiles, near its outer end, and points at the second', () => {
    // Across the gap between the columns, in the top row: near the top, pointing right.
    expect(arrowSpot(tile(0, 0), tile(1, 0), middle)).toEqual({ x: 205, y: 44, turn: 0 })
    // Between the two tiles of the right column, near the outer edge, pointing down.
    const down = arrowSpot(tile(1, 0), tile(1, 1), middle)
    expect(down).toMatchObject({ x: 366, y: 405 })
    expect(down.turn).toBeCloseTo(Math.PI / 2)
    // The other way round, pointing up.
    expect(arrowSpot(tile(0, 1), tile(0, 0), middle)).toMatchObject({ x: 44, y: 405, turn: -Math.PI / 2 })
    // A line too short for the arrow: its middle.
    expect(arrowSpot({ x: 0, y: 0, width: 40, height: 100 }, { x: 0, y: 110, width: 40, height: 100 }, middle)).toMatchObject({ x: 20, y: 105 })
  })

  it('keeps clear of what is drawn there: further in, past a scry and a name, or 74 px in where nothing is free', () => {
    const scry = { x: 150, y: 4, width: 44, height: 90 }
    const name = { x: 160, y: 135, width: 40, height: 60 }
    expect(arrowSpot(tile(0, 0), tile(1, 0), middle, [scry]).y).toBe(120)
    expect(arrowSpot(tile(0, 0), tile(1, 0), middle, [scry, name]).y).toBe(220)
    expect(arrowSpot(tile(0, 0), tile(1, 0), middle, [{ x: 0, y: 0, width: 410, height: 400 }]).y).toBe(74)
    // Names that leave only the outer corners free (Chrome's zoom at 150 %, OT2-1): closer to the end, still on the line.
    expect(arrowSpot(tile(1, 0), tile(1, 1), middle, [{ x: 230, y: 300, width: 115, height: 220 }])).toMatchObject({ x: 370, y: 405 })
  })
})
