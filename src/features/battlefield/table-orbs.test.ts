import { describe, expect, it } from 'vitest'
import { joins, MARK, orbSlots, orbTurns, roundMark, shortWay, slimMark, spanOf } from './table-orbs'

/** The points of a path of straight lines, of one piece. */
const pointsOf = (path: string) => path.slice(1).split('L').map(point => point.split(' ').map(Number))

describe('the orbs round the big button', () => {
  const out = 120 / 2 + 8 + 22

  it('stand on the lines between the tiles: a cross with 4 players, up and sideways with 3, in a row with 2', () => {
    expect(orbSlots(4, 120, 0)).toEqual([[0, -out], [-out, 0], [out, 0], [0, out]])
    expect(orbSlots(3, 120, 0)).toEqual([[0, -out], [-out, 0], [out, 0], [0, -out - 50]])
    expect(orbSlots(2, 120, 0)).toEqual([[-out - 50, 0], [-out, 0], [out, 0], [out + 50, 0]])
    // A duel's row that doesn't fit the table stands two and two beside the button.
    expect(orbSlots(2, 120, 0, 2 * (out + 72))).toEqual([[-out - 50, 0], [-out, 0], [out, 0], [out + 50, 0]])
    expect(orbSlots(2, 120, 0, 2 * (out + 71))).toEqual([[-out, -25], [-out, 25], [out, -25], [out, 25]])
  })

  it('stand at both ends of the slim bar, on the lines between the rows', () => {
    const x = 60 / 2 + 8 + 22
    for (const count of [5, 6]) expect(orbSlots(count, 60, 300)).toEqual([[-x, -141.5], [x, -141.5], [-x, 141.5], [x, 141.5]])
  })

  it('are joined to the middle of the round button, and to the middle line of the slim bar', () => {
    expect(joins([[0, -90], [90, 0]], 0)).toEqual([[0, 0, 0, -90], [0, 0, 90, 0]])
    expect(joins([[-60, -141.5], [60, 141.5]], 300)).toEqual([[0, -141.5, -60, -141.5], [0, 141.5, 60, 141.5]])
    expect(joins([[0, -200]], 300)).toEqual([[0, -150, 0, -200]])
  })

  it('turn the other way from their neighbours', () => {
    expect(orbTurns(4)).toEqual([false, true, true, false])
    expect(orbTurns(3)).toEqual([false, true, true, true])
  })
})

describe('the mark for whose turn it is', () => {
  // A table of 4 at 412 x 915: tiles of 198.5 x 450 with half the gap of 5 px round them, seen from the middle of the big button, where
  // they meet; the middle may be a little off.
  const [w, h, g] = [201, 452.5, 0.4]
  const topLeft = { x: -g - w, y: -g - h, width: w, height: h }
  const topRight = { x: g, y: -g - h, width: w, height: h }
  const bottomLeft = { x: -g - w, y: g, width: w, height: h }

  it('covers the angles the tile takes from the middle: a quarter with 4 players', () => {
    const [from, to] = spanOf([topRight])
    expect(from).toBeCloseTo(0, 0)
    expect(to).toBeCloseTo(90, 0)
    const [left, up] = spanOf([topLeft])
    expect(left).toBeCloseTo(-90, 0)
    expect(up).toBeCloseTo(0, 0)
  })

  it('a half for a tile across the whole table (2 and 3 players), and for both teammates of Two-Headed Giant', () => {
    const [from, to] = spanOf([{ x: -g - w, y: g, width: 2 * w + 2 * g, height: 300 }])
    expect(from).toBeCloseTo(90, 0)
    expect(to).toBeCloseTo(270, 0)
    const [left, right] = spanOf([topLeft, bottomLeft])
    expect(left).toBeCloseTo(-180, 0)
    expect(right).toBeCloseTo(0, 0)
  })

  it('is an arc of that many degrees on the ring round the round button, round the top', () => {
    const r = 60 + MARK / 2
    const path = roundMark(120, 90)
    expect(path).toContain(`A${r} ${r}`)
    expect(path.startsWith(`M${(-r * Math.sin(Math.PI / 4)).toFixed(2)} ${(-r * Math.cos(Math.PI / 4)).toFixed(2)}`)).toBe(true)
  })

  // The slim bar's tables as measured in the app (Pixel 5, 393 x 727; and 360 x 640): the table 5 px inside the screen, three rows of the
  // same height and two columns with gaps of 5 px, the bar 52.8 (47.0) wide over the middle row and 11 px past it; the tiles in turn order
  // with half the gap round them, seen from the bar's middle, which is the table's.
  for (const [width, height, bar] of [[383, 717, 52.8], [350, 630, 47.04]]) {
    const row = (height - 10) / 3
    const [x, y, gap] = [width / 2 + 2.5, height / 2 + 2.5, row / 2 + 2.5]
    const box = (left: number, top: number, right: number, bottom: number) => ({ x: left, y: top, width: right - left, height: bottom - top })
    const [topLeft, topRight, besideRight] = [box(-x, -y, 0, -gap), box(0, -y, x, -gap), box(0, -gap, x, gap)]
    const [bottomRight, bottomLeft, besideLeft, bottom] = [box(0, gap, x, y), box(-x, gap, 0, y), box(-x, -gap, 0, gap), box(-x, gap, x, y)]
    const layouts = { 5: [topLeft, topRight, besideRight, bottom, besideLeft], 6: [topLeft, topRight, besideRight, bottomRight, bottomLeft, besideLeft] }
    const [a, b] = [bar / 2 + MARK / 2, (row + 22) / 2 + MARK / 2]
    const pieces = (tiles: typeof topLeft[], ...turn: number[]) =>
      slimMark(bar, row + 22, tiles, tiles.map((_, i) => turn.includes(i))).split('M').slice(1).map(piece => pointsOf(`M${piece}`))
    const length = (points: number[][]) => points.slice(1).reduce((sum, [px, py], i) => sum + Math.hypot(px - points[i][0], py - points[i][1]), 0)
    const onGapLine = ([px, py]: number[]) => Math.abs(px) < 0.06 || Math.abs(Math.abs(py) - gap) < 0.06

    for (const [count, tiles] of Object.entries(layouts)) {
      it(`on the slim bar of ${count} players at ${width + 10} wide, runs from gap line to gap line, and the seats' pieces cover the ring once`, () => {
        const all = tiles.map((tile, seat) => {
          const mine = pieces(tiles, seat)
          expect(mine, `seat ${seat}`).toHaveLength(1)
          const [piece] = mine
          // On the ring, against its own tile, and both ends on a gap line.
          for (const [px, py] of piece) {
            expect(Math.abs(px) <= a + 0.06 && Math.abs(py) <= b + 0.06).toBe(true)
            expect(px >= tile.x - 0.06 && px <= tile.x + tile.width + 0.06 && py >= tile.y - 0.06 && py <= tile.y + tile.height + 0.06, `seat ${seat}`).toBe(true)
          }
          expect(onGapLine(piece[0]) && onGapLine(piece.at(-1)!), `seat ${seat}`).toBe(true)
          return piece
        })
        // Each piece ends where the next one round the ring starts, and together they are as long as the whole ring: no overlap, no hole.
        for (const piece of all) expect(all.some(next => Math.hypot(next[0][0] - piece.at(-1)![0], next[0][1] - piece.at(-1)![1]) < 0.01)).toBe(true)
        const whole = pointsOf(slimMark(bar, row + 22, tiles, tiles.map(() => true)).replace('Z', ''))
        expect(Math.abs(all.reduce((sum, piece) => sum + length(piece), 0) - length([...whole, whole[0]]))).toBeLessThan(0.5)
      })
    }

    it(`on the slim bar at ${width + 10} wide: a side to a seat beside it, half the end and the corner to a corner seat, the whole end to the wide one`, () => {
      // The gap lines between the rows cross the ring where it rounds off towards the bar's ends: a seat beside the bar gets its straight
      // side and a little of each corner, a corner seat the rest of its corner and half the end.
      const near = (point: number[], px: number, py: number) => Math.hypot(point[0] - px, point[1] - py) < 0.1
      const side = Math.sqrt((bar * 0.35 + MARK / 2) ** 2 - (gap - b + bar * 0.35 + MARK / 2) ** 2) + a - bar * 0.35 - MARK / 2
      const [beside] = pieces(layouts[6], 5)
      expect(near(beside[0], -side, gap) && near(beside.at(-1)!, -side, -gap)).toBe(true)
      expect(beside.some(([px, py]) => Math.abs(px + a) < 0.1 && Math.abs(py) < 1)).toBe(true)
      const [corner] = pieces(layouts[6], 0)
      expect(near(corner[0], -side, -gap) && near(corner.at(-1)!, 0, -b)).toBe(true)
      const [end] = pieces(layouts[5], 3)
      expect(near(end[0], side, gap) && near(end.at(-1)!, -side, gap)).toBe(true)
      expect(end.some(([px, py]) => Math.abs(px) < 1 && Math.abs(py - b) < 0.1)).toBe(true)
      // Teammates: one piece where their tiles meet, two where they don't.
      const [team] = pieces(layouts[6], 0, 5)
      expect(near(team[0], -side, gap) && near(team.at(-1)!, 0, -b)).toBe(true)
      expect(pieces(layouts[6], 0, 3)).toHaveLength(2)
    })
  }
})

describe('the short way round', () => {
  it('goes over the top in either direction', () => {
    expect(shortWay(0.9, 0.1)).toBeCloseTo(1.1)
    expect(shortWay(0.1, 0.9)).toBeCloseTo(-0.1)
  })

  it('keeps counting after several rounds', () => {
    expect(shortWay(2.75, 0)).toBeCloseTo(3)
    expect(shortWay(-1.25, 0.5)).toBeCloseTo(-1.5)
  })
})
