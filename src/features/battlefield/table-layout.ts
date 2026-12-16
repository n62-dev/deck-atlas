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

/**
 * Where each seat lies round the atlas device in the window for a new game, in degrees clockwise from the top: as on the table, but spread
 * evenly (mockups/choose-game.js). Seats run clockwise from the top left.
 */
export const AROUND: Record<number, number[]> = {
  2: [0, 180],
  3: [300, 60, 180],
  4: [315, 45, 135, 225],
  5: [315, 45, 110, 180, 250],
  6: [320, 40, 90, 140, 220, 270],
}

/** A light for every seat round the device. With teams the left column, the first team, is the other colour. */
export function seatLights(count: number, teams: boolean): { angle: number; other: boolean }[] {
  const sides = teamSides(count)
  return AROUND[count].map((angle, i) => ({ angle, other: teams && sides[i] === 0 }))
}

/** Two-Headed Giant: teammates sit on the same long side, so the left column is one team (side 0) and the right column the other (side 1). */
export const teamSides = (count: number): number[] => placesFor(count).map(place => (place.side === 'left' ? 0 : 1))
