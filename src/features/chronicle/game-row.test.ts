import { describe, expect, it } from 'vitest'
import type { TableSeat } from '../../core/nights'
import { countOf, lengthOf, sidesOf } from './game-row'

const seat = (name: string, side: number): TableSeat => ({ name, deck: undefined, side, won: false, drew: false })

describe('a game’s row', () => {
  it('groups the seats by side, in the order the sides first sat', () => {
    const names = (table: TableSeat[]) => sidesOf(table).map(side => side.map(one => one.name))
    expect(names([seat('Wren', 0), seat('Isolde', 1), seat('Tobin', 0), seat('Caspian', 1)])).toEqual([['Wren', 'Tobin'], ['Isolde', 'Caspian']])
    expect(names([seat('Wren', 0), seat('Tobin', 1), seat('Fenn', 2)])).toEqual([['Wren'], ['Tobin'], ['Fenn']])
    // The archenemy stands before the team, wherever they sat.
    expect(names([seat('Wren', 1), seat('Tobin', 0), seat('Fenn', 1), seat('Isolde', 1)])).toEqual([['Tobin'], ['Wren', 'Fenn', 'Isolde']])
  })

  it('says how long a game took and how many', () => {
    expect([lengthOf(40), lengthOf(60), lengthOf(74)]).toEqual(['40 min', '1 h 00', '1 h 14'])
    expect([countOf(1, 'game'), countOf(4, 'player')]).toEqual(['1 game', '4 players'])
  })
})
