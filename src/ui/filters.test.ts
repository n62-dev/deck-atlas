import { describe, expect, it } from 'vitest'
import { chosenOf, clearAll, isOn, letGo, offered, showLabel, toggle, type FilterKind } from './filters'

/** A kind that keeps its choice, as Atlas's and Chronicle's state does. */
function kind(label: string, keys: string[], chosen: string[] = [], rest: Partial<FilterKind> = {}): FilterKind {
  const made: FilterKind = { label, values: keys.map(key => ({ key, name: key })), chosen, choose: keys => (made.chosen = keys), ...rest }
  return made
}

describe('the filter window', () => {
  it('chooses one value of a kind, and a second tap lets go of it', () => {
    const player = kind('Player', ['wren', 'tobin'])
    toggle(player, 'wren')
    expect(player.chosen).toEqual(['wren'])
    toggle(player, 'tobin')
    expect(player.chosen).toEqual(['tobin'])
    toggle(player, 'tobin')
    expect(player.chosen).toEqual([])
  })

  it('chooses several values of a kind that allows it, each let go of on its own (fb-9)', () => {
    const size = kind('Table size', ['3', '4', '5'], [], { many: true })
    toggle(size, '3')
    toggle(size, '4')
    expect(size.chosen).toEqual(['3', '4'])
    expect(chosenOf([size]).map(({ value }) => value.key)).toEqual(['3', '4'])
    toggle(size, '3')
    expect(size.chosen).toEqual(['4'])
    toggle(size, '5')
    letGo(size, '4')
    expect(size.chosen).toEqual(['5'])
  })

  it('sorts in one order, the default shown as chosen in the window and not on the page (fb-9)', () => {
    const sort = kind('Sort', ['name', 'newest', 'played'], [], { sort: 'name' })
    expect(['name', 'newest'].map(key => isOn(sort, key))).toEqual([true, false])
    expect(chosenOf([sort])).toEqual([])
    toggle(sort, 'newest')
    expect(sort.chosen).toEqual(['newest'])
    expect(['name', 'newest'].map(key => isOn(sort, key))).toEqual([false, true])
    expect(chosenOf([sort]).map(({ value }) => value.key)).toEqual(['newest'])
    toggle(sort, 'played')
    expect(sort.chosen).toEqual(['played'])
    // The default, or a second tap, goes back to the default order; so does the undo arrow.
    toggle(sort, 'name')
    expect(sort.chosen).toEqual([])
    toggle(sort, 'played')
    toggle(sort, 'played')
    expect(sort.chosen).toEqual([])
    toggle(sort, 'newest')
    clearAll([sort])
    expect(sort.chosen).toEqual([])
  })

  it('shows the chosen kinds with their values, and clears them all', () => {
    const kinds = [kind('Player', ['wren'], ['wren']), kind('Style', ['aggro']), kind('Year', ['2026'], ['gone'])]
    expect(chosenOf(kinds).map(({ kind, value }) => [kind.label, value.key])).toEqual([['Player', 'wren']])
    clearAll(kinds)
    expect(kinds.map(({ chosen }) => chosen)).toEqual([[], [], []])
  })

  it('offers only kinds with values', () => {
    expect(offered([kind('Player', ['wren']), kind('Bracket', [])]).map(({ label }) => label)).toEqual(['Player'])
  })

  it('says on its main button what it finds', () => {
    expect(showLabel(3, ['deck', 'decks'])).toBe('Show 3 decks')
    expect(showLabel(1, ['player', 'players'])).toBe('Show 1 player')
    expect(showLabel(0, ['deck', 'decks'])).toBe('No decks match')
  })
})
