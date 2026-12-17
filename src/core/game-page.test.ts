import { describe, expect, it } from 'vitest'
import { gamePage } from './game-page'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'
import type { Entry } from './timeline'

const player = (id: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name: id[0].toUpperCase() + id.slice(1), phones: {}, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, commander: id[0].toUpperCase() + id.slice(1), secondCommander: '', label: '', mix: null, deletedAt: null, mergedInto: null, ...rest }) as DeckRecord
/** Seats as "player:deck"; `winners` are sides, more than one a draw. A timeline makes it a live game. */
const game = (seats: string[], winners: number[], timeline: Entry[] | null = null, sides = seats.map((_, index) => index), rest: Partial<GameRecord> = {}) =>
  ({
    id: 'games/1', playedAt: new Date('2026-12-12T00:20').getTime(), deletedAt: null, timeline, startingLife: timeline && 40, turnOrderBalance: null,
    bonuses: null, commanderDamage: null,
    result: {
      type: 'free-for-all', firstSeat: null, direction: null, winners,
      seats: seats.map((seat, index) => ({ player: seat.split(':')[0], deck: seat.split(':')[1], side: sides[index] })),
    },
    ...rest,
  }) as GameRecord

const players = [player('ada'), player('brik'), player('cleo'), player('dora'), player('old-cleo', { mergedInto: 'cleo' })]
const decks = [deck('regent', 'ada'), deck('tide', 'brik'), deck('moth', 'cleo'), deck('vale', 'dora'), deck('copy', 'cleo', { mergedInto: 'moth' })]
const four = ['ada:regent', 'brik:tide', 'cleo:moth', 'dora:vale']
const page = (played: GameRecord) => gamePage(played.id, players, decks, [played])
const rows = (played: GameRecord) => page(played)!.seats.map(({ name, place, won, out }) => [name, place, won, out && `${out.how} on ${out.turn}`])

let at = 0
const first = (seat: number): Entry => ({ at: at++, kind: 'first', seat, direction: 'clockwise' })
const next = (): Entry => ({ at: at++, kind: 'next-turn' })
const out = (seat: number, how: 'life' | 'poison' | 'gave-up'): Entry => ({ at: at++, kind: 'knock-out', seat, how })

describe('a game’s page', () => {
  it('a live game: by place, with the turn and the way each player went out', () => {
    // Turn 1 goes round; in turn 2 Cleo goes out, in turn 3 Brik and then Dora.
    const timeline = [first(0), next(), next(), next(), next(), out(2, 'life'), next(), next(), next(), out(1, 'poison'), out(3, 'gave-up')]
    expect(rows(game(four, [0], timeline))).toEqual([
      ['Ada', 1, true, null],
      ['Dora', 2, false, 'gave-up on 3'],
      ['Brik', 3, false, 'poison on 3'],
      ['Cleo', 4, false, 'life on 2'],
    ])
    expect(page(game(four, [0], timeline))).toMatchObject({ live: true, draw: false })
  })

  it('whoever was still in when someone won shares the place after the winner', () => {
    expect(rows(game(four, [2], [first(0), out(1, 'life')]))).toEqual([
      ['Cleo', 1, true, null],
      ['Ada', 2, false, null],
      ['Dora', 2, false, null],
      ['Brik', 4, false, 'life on 1'],
    ])
  })

  it('a draw: those who drew share the first place', () => {
    expect(rows(game(four, [1, 3], [first(0), out(0, 'life'), out(2, 'life'), out(1, 'life'), out(3, 'life')]))).toEqual([
      ['Brik', 1, true, 'life on 1'],
      ['Dora', 1, true, 'life on 1'],
      ['Cleo', 3, false, 'life on 1'],
      ['Ada', 4, false, 'life on 1'],
    ])
    expect(page(game(four, [1, 3], [first(0)]))!.draw).toBe(true)
  })

  it('Two-Headed Giant: teammates share their place', () => {
    const made = game(four, [1], [first(0), out(0, 'life')], [0, 0, 1, 1])
    made.result.type = 'two-headed-giant'
    expect(rows(made).map(([name, place, won]) => [name, place, won])).toEqual([['Cleo', 1, true], ['Dora', 1, true], ['Ada', 2, false], ['Brik', 2, false]])
  })

  it('a game from the old page: just players and decks, winners first, no places', () => {
    expect(rows(game(four, [2]))).toEqual([['Cleo', null, true, null], ['Ada', null, false, null], ['Brik', null, false, null], ['Dora', null, false, null]])
    expect(page(game(four, [1, 3]))!.seats.map(seat => seat.name)).toEqual(['Brik', 'Dora', 'Ada', 'Cleo'])
    expect(page(game(four, [2]))).toMatchObject({ live: false, evening: new Date('2026-12-11T00:00') })
  })

  it('names decks, says whose a borrowed deck is, and goes by the player and deck a record was merged into', () => {
    const played = game(['ada:tide', 'old-cleo:copy', 'brik:regent'], [0])
    expect(page(played)!.seats.map(({ player, name, deck, deckName, borrowedFrom }) => [player, name, deck, deckName, borrowedFrom])).toEqual([
      ['ada', 'Ada', 'tide', 'Tide', 'Brik'],
      ['cleo', 'Cleo', 'moth', 'Moth', ''],
      ['brik', 'Brik', 'regent', 'Regent', 'Ada'],
    ])
  })

  it('is null for a game this phone doesn’t have, or one that was deleted', () => {
    expect(gamePage('games/2', players, decks, [game(four, [0])])).toBeNull()
    expect(page(game(four, [0], null, undefined, { deletedAt: 5 }))).toBeNull()
  })
})
