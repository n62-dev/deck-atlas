export interface LayoutRow {
  /** Turned to face the players on the other side of the table. */
  rotate: boolean
  count: number
}

/**
 * Each row's player count must divide evenly into GRID_COLUMNS (6) so every
 * cell in a row gets an equal, integer column-span.
 */
export const GRID_COLUMNS = 6

const LAYOUTS: Record<number, LayoutRow[]> = {
  2: [
    { rotate: true, count: 1 },
    { rotate: false, count: 1 },
  ],
  3: [
    { rotate: true, count: 1 },
    { rotate: false, count: 2 },
  ],
  4: [
    { rotate: true, count: 2 },
    { rotate: false, count: 2 },
  ],
  5: [
    { rotate: true, count: 2 },
    { rotate: false, count: 3 },
  ],
  6: [
    { rotate: true, count: 3 },
    { rotate: false, count: 3 },
  ],
}

export interface Seat {
  rotate: boolean
  columns: number
}

/** Where each player sits, in player order: the rows from top to bottom, each from left to right. */
export function seatsFor(playerCount: number): Seat[] {
  return (LAYOUTS[playerCount] ?? LAYOUTS[4]).flatMap(row =>
    Array.from({ length: row.count }, () => ({ rotate: row.rotate, columns: GRID_COLUMNS / row.count }))
  )
}
