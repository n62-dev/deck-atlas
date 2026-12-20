import { describe, expect, it } from 'vitest'
import { candidates, mergePair, mergeProblem, pairKey, playedTogether, possibleTwins, toMention, type MergeData } from './merging'
import { ranking, resultsOf } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

const player = (id: string, name: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id: `players/${id}`, name, createdAt: 0, phones: {}, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, commander: string, rest: Partial<DeckRecord> = {}) =>
  ({ id: `decks/${id}`, player: `players/${owner}`, commander, secondCommander: '', label: '', bracket: null, mix: null, deckUrl: '', description: '',
    deletedAt: null, goneAt: null, mergedInto: null, ...rest }) as DeckRecord
/** Seats as "player:deck", the first one wins. */
const game = (playedAt: number, ...seats: string[]) =>
  ({
    id: `games/${crypto.randomUUID()}`, playedAt, deletedAt: null,
    result: {
      type: 'free-for-all', firstSeat: null, direction: null, winners: [0],
      seats: seats.map((seat, side) => ({ player: `players/${seat.split(':')[0]}`, deck: `decks/${seat.split(':')[1]}`, side })),
    },
  }) as GameRecord

// Wren's phone. Tobin uses the app on his own; "tobin" was added on Isolde's phone at a night without Wi-Fi; Fenn and Fen are guests.
const uses = { phones: { 'tobins-phone': true } }
const players = [
  player('wren', 'Wren', { phones: { 'wrens-phone': true } }), player('tobin', 'Tobin', uses), player('tobin2', 'tobin'),
  player('isolde', 'Isolde', { phones: { 'isoldes-phone': true } }), player('fenn', 'Fenn'), player('fen', 'Fen'),
]
const decks = [
  deck('atraxa', 'tobin', 'Atraxa, Praetors’ Voice'), deck('atraxa2', 'tobin2', 'Atraxa, Praetors\' Voice'),
  deck('krenko', 'fenn', 'Krenko, Mob Boss'), deck('krenko2', 'fenn', 'krenko, mob boss'), deck('goblins', 'wren', 'Krenko, Mob Boss'),
  deck('meren', 'isolde', 'Meren of Clan Nel Toth'),
]
const games = [
  game(1, 'tobin:atraxa', 'wren:goblins', 'fenn:krenko'),
  game(2, 'tobin:atraxa', 'isolde:meren'),
  game(3, 'tobin2:atraxa2', 'isolde:meren', 'fen:krenko2'),
  game(4, 'wren:goblins', 'fen:krenko2'),
]
const data = (rest: Partial<MergeData> = {}): MergeData => ({ me: 'players/wren', players, decks, games, ...rest })

describe('who may merge', () => {
  it('lets anyone merge a guest into someone who uses the app, never the other way, and picks the one that uses the app to stay', () => {
    const pair = mergePair('players/tobin2', 'players/tobin', data())
    expect(pair.sides.map(side => [side.name, side.games, side.decks, side.usesApp, side.mayGo])).toEqual([
      ['tobin', 1, 1, false, true],
      ['Tobin', 2, 1, true, false],
    ])
    expect(pair.stays).toBe('players/tobin')
    expect(mergeProblem('players/tobin2', 'players/tobin', data())).toBeNull()
    expect(mergeProblem('players/tobin', 'players/tobin2', data())).toBe('Only its owner can merge it away.')
    // Not even Tobin himself: a player who uses the app is never merged away (members version), a guest is merged into him.
    expect(mergeProblem('players/tobin', 'players/tobin2', data({ me: 'players/tobin' }))).toBe('A player who uses the app can’t be merged away.')
  })

  it('lets only the owner who uses the app merge two of their own decks, and says who can', () => {
    const tobins = [...players.slice(0, 2), player('tobin2', 'tobin', { mergedInto: 'players/tobin' }), ...players.slice(3)]
    const pair = mergePair('decks/atraxa', 'decks/atraxa2', data({ players: tobins }))
    expect(pair.sides.map(side => [side.owner, side.mayGo])).toEqual([['Tobin', false], ['Tobin', false]])
    expect(pair.stays).toBeNull()
    expect(pair.only).toBe('Tobin')
    expect(mergeProblem('decks/atraxa2', 'decks/atraxa', data({ players: tobins }))).toBe('Only its owner can merge it away.')
    expect(mergePair('decks/atraxa', 'decks/atraxa2', data({ players: tobins, me: 'players/tobin' })).stays).toBe('decks/atraxa')
  })

  it('between two guests keeps the one with more games', () => {
    expect(mergePair('players/fen', 'players/fenn', data()).stays).toBe('players/fen')
    expect(mergePair('players/fenn', 'players/fen', data()).stays).toBe('players/fen')
  })
})

describe('never two who played together (stats-10)', () => {
  it('refuses two players or two decks from the same game, also a deleted one, and says when', () => {
    expect(playedTogether('players', 'players/tobin', 'players/isolde', data())).toBe(2)
    expect(playedTogether('decks', 'decks/goblins', 'decks/krenko', data())).toBe(1)
    expect(mergePair('players/tobin', 'players/isolde', data()).stays).toBeNull()
    expect(mergeProblem('players/fen', 'players/wren', data())).toBe('They played in the same game, so they are two.')
    const deleted = [...games, { ...game(5, 'fenn:krenko', 'fen:krenko2'), deletedAt: 6 }]
    expect(mergeProblem('players/fen', 'players/fenn', data({ games: deleted }))).toBe('They played in the same game, so they are two.')
  })

  it('counts a player once in a game where two of their records sat, merged later', () => {
    const merged = players.map(other => (other.id === 'players/fen' ? { ...other, mergedInto: 'players/fenn' } : other))
    const both = [game(1, 'fenn:krenko', 'fen:krenko2', 'wren:goblins')]
    const rows = ranking(resultsOf(both, merged, decks), result => result.player)
    expect(rows.map(row => [row.id, row.games, row.wins])).toEqual([['players/fenn', 1, 1], ['players/wren', 1, 0]])
  })
})

describe('candidates', () => {
  it('offers every other player, the same name first, with who played together and who can’t be merged here', () => {
    const list = candidates('players/tobin2', data()).others
    expect(list.map(({ side, likely, together, locked }) => [side.name, likely, together, locked])).toEqual([
      ['Tobin', true, null, false],
      ['Fen', false, 3, false],
      ['Fenn', false, null, false],
      ['Isolde', false, 3, false],
      ['Wren', false, null, false],
    ])
    // On Tobin's page, Isolde can be neither merged away nor into him on Wren's phone; Tobin's phone can, as Tobin may go (R2-9, et-38).
    const isolde = candidates('players/tobin', data()).others.find(({ side }) => side.name === 'Isolde')
    expect([isolde?.locked, isolde?.only]).toEqual([true, 'Tobin'])
    expect(candidates('players/tobin2', data()).others.every(({ only }) => only === '')).toBe(true)
  })

  it('offers for a deck only decks with the same commander, the same owner first', () => {
    expect(candidates('decks/krenko2', data()).others.map(({ side, likely, together }) => [side.id, likely, together])).toEqual([
      ['decks/krenko', true, null],
      ['decks/goblins', false, 4],
    ])
    expect(mergeProblem('decks/krenko2', 'decks/meren', data())).toBe('Only decks with the same commander.')
  })

  it('leaves out merged and deleted ones, and the one it was merged into', () => {
    const merged = players.map(other => (other.id === 'players/tobin2' ? { ...other, mergedInto: 'players/tobin' } : other))
    expect(candidates('players/tobin2', data({ players: merged })).others.map(({ side }) => side.name)).toEqual(['Fen', 'Fenn', 'Isolde', 'Wren'])
    expect(mergeProblem('players/tobin2', 'players/tobin', data({ players: merged }))).toBe('One of them was merged or deleted already.')
  })
})

describe('possible twins', () => {
  it('finds two players with exactly the same name and two decks with the same owner and commander, never played together', () => {
    expect(possibleTwins(data())).toEqual([['players/tobin', 'players/tobin2'], ['decks/krenko', 'decks/krenko2']])
  })

  it('finds a deck pair once its owners were merged, and none for two who played together', () => {
    const merged = players.map(other => (other.id === 'players/tobin2' ? { ...other, mergedInto: 'players/tobin' } : other))
    expect(possibleTwins(data({ players: merged }))).toEqual([['decks/atraxa', 'decks/atraxa2'], ['decks/krenko', 'decks/krenko2']])
    const together = [...games, game(5, 'tobin:atraxa', 'tobin2:atraxa2'), game(6, 'fenn:krenko', 'fen:krenko2')]
    expect(possibleTwins(data({ games: together }))).toEqual([])
  })

  it('remembers a pair the same whichever way round, and mentions the first one of a kind not mentioned yet', () => {
    expect(pairKey('players/b', 'players/a')).toBe(pairKey('players/a', 'players/b'))
    const pairs = possibleTwins(data())
    expect(toMention(pairs, 'players', [])).toEqual(['players/tobin', 'players/tobin2'])
    expect(toMention(pairs, 'players', [pairKey('players/tobin2', 'players/tobin')])).toBeNull()
    expect(toMention(pairs, 'decks', [])).toEqual(['decks/krenko', 'decks/krenko2'])
  })
})
