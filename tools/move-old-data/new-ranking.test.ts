import { expect, it } from 'vitest'
import { ranking, resultsOf, type Result } from '../../src/core/ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from '../../src/core/records'
import { readOldBackup, type OldBackup } from './old-backup'
import type { OldGame } from './old-game'
import { standings, teamCount, unlistedDeck, type StandingsRow } from './old-standings'
import madeUp from './made-up-backup.json?raw'
import { realBackups } from './old-page.mjs'

/* The app's ranking against the old page's standings: the same games and wins, for players and for decks in their owner's hands. */

/** The games in the app's form, as far as the ranking needs it. The sides of a team game follow from who won. */
function newForm(game: OldGame): GameRecord {
  const inTeams = teamCount(game.format, game.seats.length) !== null
  const sideOf = (index: number) => (inTeams ? (game.winners.includes(index) ? 0 : 1) : index)
  const seats = game.seats.map((seat, index) =>
    ({ player: seat.player, deck: seat.deck ?? unlistedDeck(seat)?.key ?? null, side: sideOf(index) })
  )
  const winners = [...new Set(game.winners.map(sideOf))]
  return { id: game.id, playedAt: game.playedAt, deletedAt: null, result: { seats, winners } } as GameRecord
}

function compare({ games, players, decks }: OldBackup) {
  const counted = games.filter(game => game.finished && game.deletedAt === null)
    .map(game => ({ old: game, new: newForm(game) }))
    .filter(game => !game.old.draw && game.new.result.winners.length === 1)
  const unlisted = counted.flatMap(game => game.old.seats).filter(seat => !seat.deck).map(unlistedDeck)
    .flatMap(deck => (deck ? [{ id: deck.key, player: deck.owner }] : []))
  const unmerged = (records: { id: string }[]) => records.map(record => ({ ...record, mergedInto: null }))

  const results = resultsOf(
    counted.map(game => game.new), unmerged(players) as PlayerRecord[], unmerged([...decks, ...unlisted]) as DeckRecord[],
  )
  const now = (some: Result[], keyOf: (result: Result) => string | null) =>
    Object.fromEntries(ranking(some, keyOf).map(({ id, games, wins }) => [id, [games, wins]]))
  const before = (rows: Map<string, StandingsRow>) => Object.fromEntries([...rows].map(([id, row]) => [id, [row.played, row.won]]))
  const old = standings(counted.map(game => game.old))
  return {
    count: counted.length,
    players: [now(results, result => result.player), before(old.players)],
    ownDecks: [now(results.filter(result => result.owner === result.player), result => result.deck), before(old.ownDecks)],
  }
}

/**
 * The one difference. Ada played Storm once and then gave it to Dora. The old page still counts that as the owner's game;
 * in the app old games show the new owner (docs/atlas-design.md), so it is a borrowed deck.
 */
const GIVEN_AWAY = { 'old/decks/u_owner/dora--storm': [2, 2] }

it.for([
  { name: 'the made-up backup', text: madeUp, different: GIVEN_AWAY },
  ...realBackups().map(backup => ({ ...backup, different: {} })),
])('games and wins are the same on $name', ({ text, different }) => {
  const { count, players, ownDecks } = compare(readOldBackup(text))
  expect(count).toBeGreaterThan(0)
  expect(players[0]).toEqual(players[1])
  expect(ownDecks[0]).toEqual({ ...ownDecks[1], ...different })
})
