import { expect, it } from 'vitest'
import backup from './made-up-backup.json'
import oldPage from './made-up-standings.json'
import { standings, type OldGame } from './old-standings'

it('counts games and wins as the old page did', () => {
  const games = backup.games.filter(game => game.status === 'done' && !('deletedAt' in game)) as OldGame[]
  const { players, ownDecks } = standings(games)
  expect({ players: Object.fromEntries(players), ownDecks: Object.fromEntries(ownDecks) }).toEqual(oldPage)
})
