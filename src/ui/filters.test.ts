import { describe, expect, it } from 'vitest'
import { chosenOf, clearAll, offered, showLabel, toggle, type FilterKind } from './filters'

/** A kind that keeps its choice, as Atlas's and Chronicle's state does. */
function kind(label: string, keys: string[], chosen: string | null = null): FilterKind {
  const made: FilterKind = { label, values: keys.map(key => ({ key, name: key })), chosen, choose: key => (made.chosen = key) }
  return made
}

describe('the filter window', () => {
  it('chooses one value of a kind, and a second tap lets go of it', () => {
    const player = kind('Player', ['wren', 'tobin'])
    toggle(player, 'wren')
    expect(player.chosen).toBe('wren')
    toggle(player, 'tobin')
    expect(player.chosen).toBe('tobin')
    toggle(player, 'tobin')
    expect(player.chosen).toBe(null)
  })

  it('shows the chosen kinds with their values, and clears them all', () => {
    const kinds = [kind('Player', ['wren'], 'wren'), kind('Style', ['aggro']), kind('Year', ['2026'], 'gone')]
    expect(chosenOf(kinds).map(({ kind, value }) => [kind.label, value.key])).toEqual([['Player', 'wren']])
    clearAll(kinds)
    expect(kinds.map(({ chosen }) => chosen)).toEqual([null, null, null])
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
