import { ranking, resultsOf } from '../../src/core/ranking'
import type { Moved } from './move'
import { standings, type Count } from './old-standings'

/**
 * Where the app's ranking and the old page's standings have other games or wins, in words: all games of each player, and the owner's games of
 * each deck. Draws and games without a winner are left out, since the app doesn't count them.
 */
export function differences({ players, decks, games, oldGames, newPlayers, newDecks }: Moved): string[] {
  const old = standings(oldGames.filter(game => !game.draw && game.winners.length > 0))
  const results = resultsOf(games, players, decks)
  const own = results.filter(result => result.owner === result.player)

  const compare = (before: Map<string, Count>, ids: Moved['newPlayers'], rows: ReturnType<typeof ranking>) =>
    [...ids].flatMap(([oldId, { id }]) => {
      const [games, wins] = before.get(oldId as string) ?? [0, 0]
      const now = rows.find(row => row.id === id) ?? { games: 0, wins: 0 }
      return now.games === games && now.wins === wins ? [] : [`${oldId}: ${wins} of ${games} on the old page, ${now.wins} of ${now.games} in the app`]
    })
  return [
    ...compare(old.players, newPlayers, ranking(results, result => result.player)),
    ...compare(old.ownDecks, newDecks, ranking(own, result => result.deck)),
  ]
}
