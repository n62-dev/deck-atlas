import { describe, expect, it } from 'vitest'
import madeUp from '../../tests/old-page/made-up-backup.json?raw'
import madeUpStandings from '../../tests/old-page/made-up-standings.json'
import { hasOldPage, oldPageStandings, realBackups } from '../../tests/old-page/old-page.mjs'
import { readOldBackup } from './old-backup'
import { nightOf, standings, type CountedGame, type StandingsRow } from './standings'

type Table = Record<'players' | 'decks' | 'ownDecks', Record<string, StandingsRow>>
interface OldStandings {
  all: Table
  night: Record<string, Table>
  pod: Record<string, Table>
  format: Record<string, Table>
}

/** The same tables the old page gives: for all games, and for each night, pod size and format. */
function newStandings(json: string): OldStandings {
  const backup = readOldBackup(json)
  const games = backup.games.filter(game => game.deletedAt === null)
  const table = (some: CountedGame[]) => {
    const { players, decks, ownDecks } = standings(some, backup.players, backup.decks)
    return { players: Object.fromEntries(players), decks: Object.fromEntries(decks), ownDecks: Object.fromEntries(ownDecks) }
  }
  const each = (key: (game: CountedGame) => string) =>
    Object.fromEntries(games.map(key).map(value => [value, table(games.filter(game => key(game) === value))]))
  return {
    all: table(games),
    night: each(game => nightOf(game.playedAt)),
    pod: each(({ seats }) => (seats.length >= 5 ? '5' : String(seats.length))),
    format: each(game => game.format),
  }
}

/** Equal up to 1e-9, since adding up the same shares in another order gives other last digits. */
function expectSame(actual: unknown, expected: unknown) {
  const rounded = (value: unknown) =>
    JSON.parse(JSON.stringify(value, (_, part) => (typeof part === 'number' ? Math.round(part * 1e9) / 1e9 + 0 : part)))
  expect(rounded(actual)).toEqual(rounded(expected))
}

describe('standings', () => {
  it('match the old page on the made-up backup', () => {
    expectSame(newStandings(madeUp), madeUpStandings)
  })

  it('leave out running and deleted games', () => {
    const { games, players, decks } = readOldBackup(madeUp)
    const leftOut = games.filter(game => !game.finished || game.deletedAt !== null)
    expect(leftOut).toHaveLength(2)
    expect(standings(leftOut, players, decks).players.size).toBe(0)
  })

  it('count merged players and decks as one, also after several merges', () => {
    const seat = (player: string, deck: string | null, label = '') => ({ player, deck, label, borrowed: false, ownerPlayer: null })
    const game = (...seats: CountedGame['seats']): CountedGame =>
      ({ format: 'duel', playedAt: 1, finished: true, deletedAt: null, winners: [0], draw: false, seats })
    const merges = (...ids: string[]) => ids.map((id, index) => ({ id, mergedInto: ids[index + 1] ?? null }))

    const { players, decks, ownDecks } = standings(
      [game(seat('p1', 'd1'), seat('q', null)), game(seat('p2', 'd2'), seat('q', null)), game(seat('p1', null, 'Elves'), seat('p3', null, 'elves'))],
      merges('p1', 'p2', 'p3'),
      merges('d1', 'd2', 'd3'),
    )
    expect(players.get('p3')).toEqual({ played: 4, won: 3, par: 2, score: 1 })
    expect([...players.keys()]).toEqual(['p3', 'q'])
    expect(decks).toEqual(new Map([
      ['d3', { played: 2, won: 2, par: 1, score: 1 }],
      ['unlisted:p3:elves', { played: 2, won: 1, par: 1, score: 0 }],
    ]))
    expect(ownDecks).toEqual(decks)
  })
})

// The old page is in a repo next to this one, so these run on Norman's computer and not in CI.
describe.runIf(hasOldPage)('standings of the old page itself', () => {
  it('are what made-up-standings.json says', () => {
    expectSame(oldPageStandings(JSON.parse(madeUp)), madeUpStandings)
  })

  it.for(realBackups())('match on $name', ({ text }) => {
    expectSame(newStandings(text), oldPageStandings(JSON.parse(text)))
    expect(readOldBackup(text)).toMatchObject({ skipped: [], incomplete: [] })
  })
})
