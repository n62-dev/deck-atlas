import { describe, expect, it } from 'vitest'
import { deckPage } from './deck-page'
import { percent } from './ranking'
import type { DeckRecord, GameRecord, PlayerRecord } from './records'

const player = (id: string, name: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name, phones: { phone: true }, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, commander: id, secondCommander: '', label: '', mix: null, deletedAt: null, goneAt: null, mergedInto: null, ...rest }) as DeckRecord
/** Seats as "player:deck", everyone for themselves; the winner by seat. */
const game = (seats: string[], winner: number, rest: Partial<GameRecord> = {}) =>
  ({
    id: crypto.randomUUID(), playedAt: 0, deletedAt: null,
    result: {
      type: 'free-for-all', firstSeat: null, direction: null, winners: [winner],
      seats: seats.map((seat, side) => ({ player: seat.split(':')[0], deck: seat.split(':')[1], side })),
    },
    ...rest,
  }) as GameRecord
/** So many games of four with these seats, the first `wins` of them won by seat 0, the rest by seat 1. */
const games = (count: number, wins: number, seats: string[]) => Array.from({ length: count }, (_, index) => game(seats, index < wins ? 0 : 1))

const players = [
  player('ada', 'Ada'), player('brik', 'Brik'), player('cleo', 'Cleo'), player('dora', 'Dora', { phones: {} }),
  player('old-brik', 'Brik', { mergedInto: 'brik' }),
]
const decks = [
  deck('regent', 'ada'), deck('tide', 'brik'), deck('pair', 'cleo'), deck('gull', 'dora'),
  deck('copy', 'ada', { mergedInto: 'regent' }), deck('gone', 'ada', { deletedAt: 5 }), deck('stray', 'old-brik'),
  deck('for-good', 'ada', { deletedAt: 5, goneAt: 6 }), deck('guest-gone', 'dora', { deletedAt: 5 }),
]
const page = (id: string, me: string | null, played: GameRecord[] = []) => deckPage(id, me, players, decks, played)

describe('a deck’s page', () => {
  it('shows only a record of wins and games until its owner played it 5 times', () => {
    const record = page('regent', 'ada', games(4, 2, ['ada:regent', 'brik:tide', 'cleo:pair', 'dora:gull']))!.record
    expect(record).toMatchObject({ games: 4, wins: 2, place: null })
  })

  it('shows the win rate at a table of 4 from 5 games on', () => {
    const record = page('regent', 'ada', games(5, 2, ['ada:regent', 'brik:tide', 'cleo:pair', 'dora:gull']))!.record!
    expect(record).toMatchObject({ games: 5, wins: 2 })
    expect(record.place).not.toBeNull()
    expect(percent(record.rate)).toBe(40)
  })

  it('has its owner’s other games in lines of their own, not in the record (Norman, 2026-12-25)', () => {
    const duel = (seats: string[], winner: number) => {
      const made = game(seats, winner)
      return { ...made, result: { ...made.result, type: 'duel' as const } }
    }
    const played = [duel(['ada:regent', 'brik:tide'], 0), duel(['cleo:regent', 'brik:tide'], 0)]
    expect(page('regent', 'ada', played)).toMatchObject({ record: null, others: [{ name: 'Duel', games: 1, wins: 1 }], games: 2 })
    expect(page('regent', 'ada', [...played, game(['ada:regent', 'brik:tide', 'cleo:pair'], 1)])!.record).toMatchObject({ games: 1, wins: 0 })
  })

  it('has no record when its owner never played it, and nobody else either', () => {
    expect(page('regent', 'ada')).toMatchObject({ record: null, lastGames: [], games: 0 })
  })

  it('lists its last 5 games, whoever played it, draws too, newest first, and counts them all (fb-9)', () => {
    const at = (day: number) => ({ playedAt: new Date(2026, 11, day, 20).getTime() })
    const played = [
      ...[1, 2, 3, 4].map(day => game(['ada:regent', 'brik:tide', 'cleo:pair'], 0, at(day))),
      game(['brik:regent', 'cleo:pair', 'ada:tide'], 1, at(5)),
      { ...game(['cleo:copy', 'ada:tide'], 0, at(6)), result: { ...game(['cleo:copy', 'ada:tide'], 0).result, winners: [0, 1] } } as GameRecord,
      game(['cleo:regent', 'ada:tide'], 0, { ...at(7), deletedAt: 9 }),
      game(['brik:tide', 'cleo:pair'], 0, at(8)),
    ]
    const { record, lastGames, games: count } = page('regent', 'ada', played)!
    expect(record).toMatchObject({ games: 4, wins: 4 })
    expect(count).toBe(6)
    expect(lastGames.map(({ evening, winners, drew, seats }) => [evening.getDate(), winners.map(winner => winner.player), drew, seats])).toEqual([
      [6, [], ['Cleo', 'Ada'], 2], [5, ['Cleo'], [], 3], [4, ['Ada'], [], 3], [3, ['Ada'], [], 3], [2, ['Ada'], [], 3],
    ])
  })

  it('counts a player merged into another as that one, also as the owner', () => {
    const { ownerName, record, games } = page('stray', null, [
      game(['old-brik:stray', 'ada:regent'], 0),
      game(['brik:stray', 'ada:regent'], 1),
      game(['ada:stray', 'brik:tide'], 0),
    ])!
    expect(ownerName).toBe('Brik')
    expect(record).toMatchObject({ games: 2, wins: 1 })
    expect(games).toBe(3)
  })

  it('of a merged deck is the page of the deck it was merged into, with the games of both', () => {
    const shown = page('copy', 'ada', [game(['ada:copy', 'brik:tide'], 0), game(['ada:regent', 'brik:tide'], 1)])!
    expect(shown.deck.id).toBe('regent')
    expect(shown.record).toMatchObject({ games: 2, wins: 1 })
  })

  it('of a deleted deck still has its games, and can’t be changed', () => {
    const shown = page('gone', 'ada', [game(['ada:gone', 'brik:tide'], 0)])!
    expect(shown.deck.deletedAt).toBe(5)
    expect(shown.record).toMatchObject({ games: 1, wins: 1 })
    expect(shown.mayChange).toBe(false)
  })

  it('offers Restore on a deleted deck to whoever may change it, "Delete for good" only to its owner, until it is deleted for good', () => {
    expect(page('gone', 'ada')).toMatchObject({ mayRestore: true, mayDeleteForGood: true })
    // Ada uses the app, so only she may; Dora doesn't, so everyone may restore, but nobody delete it for good (et-49).
    expect(page('gone', 'brik')).toMatchObject({ mayRestore: false, mayDeleteForGood: false })
    expect(page('gone', null)).toMatchObject({ mayRestore: false, mayDeleteForGood: false })
    expect(page('guest-gone', 'brik')).toMatchObject({ mayRestore: true, mayDeleteForGood: false })
    expect(page('guest-gone', null)).toMatchObject({ mayRestore: true, mayDeleteForGood: false })
    expect(page('regent', 'ada')).toMatchObject({ mayRestore: false, mayDeleteForGood: false })
    const forGood = page('for-good', 'ada', [game(['ada:for-good', 'brik:tide'], 0)])!
    expect(forGood).toMatchObject({ mayRestore: false, mayDeleteForGood: false, mayChange: false, record: { games: 1, wins: 1 } })
  })

  it('offers "Delete for good" also to the admin, for a deck whose owner has no device', () => {
    const asAdmin = (id: string, me: string | null) => deckPage(id, me, players, decks, [], true)!
    expect(asAdmin('guest-gone', 'brik')).toMatchObject({ mayDeleteForGood: true })
    // Ada has a device: hers alone, the admin's too is no owner.
    expect(asAdmin('gone', 'brik')).toMatchObject({ mayDeleteForGood: false })
    expect(asAdmin('regent', 'brik')).toMatchObject({ mayDeleteForGood: false })
  })

  it('leaves out deleted games and draws', () => {
    const played = [
      game(['ada:regent', 'brik:tide'], 0, { deletedAt: 9 }),
      { ...game(['ada:regent', 'brik:tide'], 0), result: { ...game(['ada:regent', 'brik:tide'], 0).result, winners: [0, 1] } },
    ]
    expect(page('regent', 'ada', played)!.record).toBeNull()
  })

  it('offers "Change the deck" to its owner, and to everyone if the owner doesn’t use the app', () => {
    expect(page('regent', 'ada')!.mayChange).toBe(true)
    expect(page('regent', 'brik')!.mayChange).toBe(false)
    expect(page('regent', null)!.mayChange).toBe(false)
    expect(page('gull', 'brik')!.mayChange).toBe(true)
    // Brik's old player was merged into him, so the deck is his.
    expect(page('stray', 'brik')!.mayChange).toBe(true)
  })

  it('is missing for a deck this phone doesn’t have', () => {
    expect(page('elsewhere', 'ada')).toBeNull()
  })
})
