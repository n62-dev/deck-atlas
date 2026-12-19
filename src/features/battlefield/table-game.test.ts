import { describe, expect, it } from 'vitest'
import { setupFor } from '../../core/game-types'
import { begin } from '../../core/running'
import { TableGame } from './table-game.svelte'

function game(players = 3): TableGame {
  const table = new TableGame()
  table.startedAt = Date.now()
  table.current = begin(setupFor('free-for-all', { startingLife: 40, commanders: Array(players).fill(1), balance: false, commanderDamage: 'player' }))
  table.names = ['Anna', 'Ben', 'Cleo', 'Dov'].slice(0, players)
  return table
}

describe('Back to game', () => {
  it('keeps the typed move, its type and the description for the next ending', () => {
    const table = game()
    table.endGame([0])
    table.describeEnding({ move: 'Library of Leng', moveType: 'combo', note: 'Close game' })
    table.backToGame()
    expect(table.ending).toBeNull()

    table.endGame([1])
    expect(table.ending).toMatchObject({ winners: [1], move: 'Library of Leng', moveType: 'combo', note: 'Close game' })
  })

  it("lets go of a type the table chose by itself, as the game may end another way next time", () => {
    const table = game()
    table.knockOut(1, 'other')
    table.knockOut(2, 'commander-damage')
    expect(table.ending).toMatchObject({ byTable: true, moveType: 'commander-damage' })
    table.describeEnding({ move: 'Voltron' })
    table.backToGame()

    table.knockOut(2, 'poison')
    expect(table.ending).toMatchObject({ move: 'Voltron', moveType: 'poison' })
  })
})

describe('picked on the table (Settings: Roll turn order off)', () => {
  it('Roll turn direction on: a tap on a name picks the first player and the direction is rolled with it', () => {
    const table = game(4)
    expect(table.picking).toBe('first')
    table.pickFirst(2, true)
    expect(table.picking).toBeNull()
    expect(table.current!.table).toMatchObject({ first: 2, active: 2, turn: 1 })
    expect(table.current!.table.direction).not.toBeNull()
    expect(table.announcement).toMatch(/^Cleo starts, then (Dov|Ben)\.$/)
  })

  it('Roll turn direction off: then the second is picked, one of the two beside the first', () => {
    const table = game(4)
    table.pickFirst(2, false)
    expect(table.picking).toBe('second')
    table.pickSecond(0) // not beside Cleo
    expect(table.picking).toBe('second')
    table.pickSecond(1)
    expect(table.picking).toBeNull()
    expect(table.current!.table).toMatchObject({ first: 2, active: 2, direction: 'counterclockwise' })
    expect(table.announcement).toBe('Ben is second.')
  })

  it('End turn does nothing until both are known: it no longer goes clockwise by itself', () => {
    const table = game(4)
    table.endTurn()
    table.pickFirst(1, false)
    table.endTurn()
    expect(table.current!.timeline.map(entry => entry.kind)).toEqual(['first'])
    table.pickSecond(0)
    table.endTurn()
    expect(table.current!.table).toMatchObject({ active: 0, direction: 'counterclockwise' })
  })

  it('a second pick of the first player does nothing', () => {
    const table = game(4)
    table.pickFirst(1, false)
    table.pickFirst(3, false)
    expect(table.current!.table.first).toBe(1)
  })
})
