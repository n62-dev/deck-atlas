import { describe, expect, it } from 'vitest'
import { setupFor } from '../../core/game-types'
import { begin } from '../../core/running'
import { TableGame } from './table-game.svelte'

function game(): TableGame {
  const table = new TableGame()
  table.startedAt = Date.now()
  table.current = begin(setupFor('free-for-all', { startingLife: 40, commanders: [1, 1, 1], balance: false, commanderDamage: 'player' }))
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
