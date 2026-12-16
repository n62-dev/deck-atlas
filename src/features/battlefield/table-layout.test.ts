import { describe, expect, it } from 'vitest'
import { PLAYER_COUNTS } from '../../core/game-types'
import { AROUND, columnEnd, FACING, gridArea, miniArea, placesFor, rowsFor, seatLights, slimDevice, teamSides, underStrip } from './table-layout'

const text = (count: number) => placesFor(count).map(({ side, row }) => `${side}${row}`)

describe('table layout', () => {
  it('seats run clockwise from the top left, with the odd one at the short end', () => {
    expect(text(2)).toEqual(['top1', 'bottom2']) // a duel: one at the top, facing down, and one at the bottom
    expect(text(3)).toEqual(['left1', 'right1', 'bottom2'])
    expect(text(4)).toEqual(['left1', 'right1', 'right2', 'left2'])
    expect(text(5)).toEqual(['left1', 'right1', 'right2', 'bottom3', 'left2'])
    expect(text(6)).toEqual(['left1', 'right1', 'right2', 'right3', 'left3', 'left2'])
  })

  it('has a layout and lights round the device for every number of players the modes take', () => {
    for (const count of PLAYER_COUNTS) {
      expect(placesFor(count), `${count} players`).toHaveLength(count)
      expect(rowsFor(count)).not.toBe('')
      expect(AROUND[count], `${count} players`).toHaveLength(count)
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

  it('puts the light of every seat round the device on its side of the table, top and bottom included', () => {
    const sideOf = (angle: number) => (angle === 0 ? 'top' : angle === 180 ? 'bottom' : angle < 180 ? 'right' : 'left')
    for (const count of PLAYER_COUNTS) {
      const lights = seatLights(count, false)
      expect(lights.map(light => sideOf(light.angle))).toEqual(placesFor(count).map(place => place.side))
      expect(new Set(lights.map(light => light.angle)).size).toBe(count)
    }
    expect(seatLights(4, true).map(light => light.other)).toEqual([true, false, false, true]) // the left column is one team
    expect(seatLights(4, false).some(light => light.other)).toBe(false)
  })
})
