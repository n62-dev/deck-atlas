/**
 * Where the seats are on the screen. The phone lies on the table and tiles face the long sides: the left column is turned a quarter
 * one way, the right column the other way. With an odd number the last player sits at the short end, upright. Seats run clockwise from
 * the top left, which is also the order of the turns. A duel is the exception: one player at the top, turned to face down, and one at the
 * bottom, because two tiles side by side would be too narrow for their numbers.
 */

export type Side = 'left' | 'right' | 'bottom' | 'top'

export interface Place {
  side: Side
  /** From 1, from the top. */
  row: number
}

export function placesFor(count: number): Place[] {
  if (count === 2) return [{ side: 'top', row: 1 }, { side: 'bottom', row: 2 }]
  const perSide = Math.floor(count / 2)
  return [
    { side: 'left', row: 1 },
    ...Array.from({ length: perSide }, (_, i): Place => ({ side: 'right', row: i + 1 })),
    ...(count % 2 === 1 ? [{ side: 'bottom' as const, row: perSide + 1 }] : []),
    ...Array.from({ length: perSide - 1 }, (_, i): Place => ({ side: 'left', row: perSide - i })),
  ]
}

/** Rows of the table, from the top. With 3 players the one at the short end gets less height; with 5 the small field is three rows deep, so they get the same as the others. */
export function rowsFor(count: number): string {
  if (count === 2) return '1fr 1fr'
  const perSide = Math.floor(count / 2)
  return [...Array<string>(perSide).fill('1fr'), ...(count === 3 ? ['.6fr'] : count % 2 === 1 ? ['1fr'] : [])].join(' ')
}

export function gridArea({ side, row }: Place): string {
  return side === 'bottom' || side === 'top' ? `${row} / 1 / auto / span 2` : `${row} / ${side === 'left' ? 1 : 2}`
}

/** Degrees that turn a tile's face towards the player who sits there. */
export const FACING: Record<Side, number> = { left: 90, right: -90, bottom: 0, top: 180 }

/**
 * With 5 and 6 players the round big button would crowd the corners of the tiles. There it is a slim bar that stands upright on the
 * line between the left and the right tiles, along the middle row, with the menu button above it.
 */
export const slimDevice = (count: number): boolean => count >= 5

/**
 * The edge of a tile that lies under the strip in the middle, seen from its player; what stands there moves inwards.
 * With 2 players the strip lies between the tiles, with 3 and 4 where the first two rows meet, and with 5 and 6 along every tile of the long sides.
 */
export function underStrip(places: Place[], index: number): 'top' | 'left' | 'right' | null {
  const { side, row } = places[index]
  if (slimDevice(places.length)) return side === 'bottom' ? null : 'top'
  if (places.length === 2 || (side === 'bottom' && row === 2)) return 'top'
  if (row > 2 || side === 'bottom') return null
  return (side === 'left') === (row === 1) ? 'right' : 'left'
}

/**
 * The top corner of a tile, seen from its player, where the column of the slim device begins or ends; scry and mana take the other one.
 * None where the bar runs along the whole edge, and none without the slim device.
 */
export function columnEnd(places: Place[], index: number): 'left' | 'right' | null {
  const { side, row } = places[index]
  if (!slimDevice(places.length) || side === 'bottom' || row === 2) return null
  return (side === 'left') === (row === 1) ? 'right' : 'left'
}

/** Where seat `other` lies in the small field of seat `seat`, as a grid area, turned to match what that player sees on the table. */
export function miniArea(places: Place[], seat: number, other: number): string {
  if (places.length === 2) return `${seat === other ? 2 : 1} / 1`
  const view = places[seat].side
  const { side, row } = places[other]
  const depth = Math.floor(places.length / 2) + (places.length % 2)
  if (view === 'bottom') return side === 'bottom' ? `${row} / 1 / auto / span 2` : `${row} / ${side === 'left' ? 1 : 2}`
  const column = view === 'left' ? row : depth + 1 - row
  return side === 'bottom' ? `1 / ${column} / span 2 / auto` : `${side === view ? 2 : 1} / ${column}`
}

/** Two-Headed Giant: teammates sit on the same long side, so the left column is one team (side 0) and the right column the other (side 1). */
export const teamSides = (count: number): number[] => placesFor(count).map(place => (place.side === 'left' ? 0 : 1))

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Where the arrow from the first to the second player lies on the game table (until the first turn ends), and its angle in radians: on the
 * line where their two tiles meet, as on the start screen, but not over what is drawn on the tiles (`clear`: names, scry and mana, the big
 * button and its orbs). It takes the first free place from the end of the line away from `middle` (the big button) inwards, 44 px in or
 * more, else 30 to 42 px in; with none, 74 px in from that end (at most half the line).
 */
export function arrowSpot(one: Rect, two: Rect, middle: { x: number; y: number }, clear: Rect[] = []): { x: number; y: number; turn: number } {
  const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })
  const [a, b] = [centre(one), centre(two)]
  const turn = Math.atan2(b.y - a.y, b.x - a.x)
  const xs = [Math.max(one.x, two.x), Math.min(one.x + one.width, two.x + two.width)]
  // One above the other: the line between them runs across; else up and down (a short line: just the middle between their centres).
  const across = xs[1] > xs[0]
  const [low, high] = across ? xs : [Math.max(one.y, two.y), Math.min(one.y + one.height, two.y + two.height)]
  const gap = across
    ? (a.y < b.y ? one.y + one.height + two.y : two.y + two.height + one.y) / 2
    : (a.x < b.x ? one.x + one.width + two.x : two.x + two.width + one.x) / 2
  if (high <= low) return { x: gap, y: (a.y + b.y) / 2, turn }
  const from = across ? middle.x : middle.y
  const far = Math.abs(low - from) > Math.abs(high - from) ? low : high
  const inward = far === low ? 1 : -1
  const spot = (along: number) => (across ? { x: along, y: gap, turn } : { x: gap, y: along, turn })
  // The arrow is 46 px round; 2 px more keep it off what it passes. 44 px in from the ends it is clear of the tiles' round corners.
  const free = (along: number) => {
    const { x, y } = spot(along)
    return clear.every(r => x + 25 <= r.x || x - 25 >= r.x + r.width || y + 25 <= r.y || y - 25 >= r.y + r.height)
  }
  for (let inset = 44; inset <= high - low - 44; inset += 2) if (free(far + inward * inset)) return spot(far + inward * inset)
  // Tiles nearly filled by their names (Chrome's zoom at 150 %, OT2-1): closer to the outer end, over the tiles' empty corners, still on the line.
  for (let inset = 42; inset >= 30 && inset <= high - low - 30; inset -= 2) if (free(far + inward * inset)) return spot(far + inward * inset)
  return spot(far + inward * Math.min(74, (high - low) / 2))
}
