import { describe, expect, it } from 'vitest'
import { endedIn, factsOf, isEnding, moveTypeOf, placesOf, wonBy, type Ending } from './ending'
import { begin, change, undo, type Running } from './running'
import type { Change, KnockOutHow } from './timeline'

/** A game of `commanders.length` seats at 40 life; every change is made 10 seconds after the one before, from time 0. */
function play(commanders: number[], ...changes: (Change | [number, Change])[]): Running {
  let running = begin({ startingLife: 40, commanders })
  let at = 0
  for (const next of changes) {
    const [wait, entry] = Array.isArray(next) ? next : [10_000, next]
    at += wait
    running = change(running, { ...entry, at } as never)
  }
  return running
}

const start = [{ kind: 'first', seat: 0, direction: 'clockwise' }, { kind: 'first', seat: 0, direction: 'clockwise' }] as const
const out = (seat: number, how: KnockOutHow = 'life'): Change => ({ kind: 'knock-out', seat, how })

describe('who has won', () => {
  it('is nobody while two or more are in, and the last one left once the others are out', () => {
    const game = play([1, 1, 1, 1], ...start, out(1), out(3))
    expect(wonBy(game)).toBeNull()
    expect(wonBy(change(game, { ...out(2), at: 1 }))).toEqual([0])
  })

  it('waits while the last player is being asked "Out?", and then goes by the answer', () => {
    const asked = play([1, 1, 1], ...start, out(1), { kind: 'life', seat: 2, delta: -40 }, { kind: 'life', seat: 0, delta: -40 })
    expect(wonBy(asked)).toBeNull()
    const waiting = change(asked, { ...out(0), at: 1e6 })
    expect(wonBy(waiting)).toBeNull()
    expect(wonBy(change(waiting, { kind: 'still-in', seat: 2, at: 1e6 }))).toEqual([2])
    expect(wonBy(change(waiting, { ...out(2), at: 1e6 }))).toEqual([0, 1, 2])
  })

  it('is a draw of everyone who went out since the turn was last ended, when nobody is left', () => {
    let game = play([1, 1, 1, 1], ...start, out(1), { kind: 'next-turn' }, { kind: 'life', seat: 2, delta: -40 }, { kind: 'life', seat: 3, delta: -40 }, { kind: 'life', seat: 0, delta: -40 })
    expect(wonBy(game)).toBeNull()
    // Seat 2 is on turn, so going out passes the turn on; that doesn't split the wipe.
    for (const seat of [2, 3, 0]) {
      expect(wonBy(game)).toBeNull()
      game = change(game, { ...out(seat), at: 1e6 })
    }
    expect(wonBy(game)).toEqual([0, 2, 3])
  })

  it('is nobody again after Back to game takes the knock-out back', () => {
    const won = play([1, 1, 1], ...start, out(1), out(2))
    expect(wonBy(won)).toEqual([0])
    expect(wonBy(undo(won))).toBeNull()
  })
})

describe('the turn in which the game ended', () => {
  const turn = { kind: 'next-turn' } as const
  const ended = (game: Running) => endedIn(game, wonBy(game)!)

  it('is the turn of the last knock-out, also when the last player in turn order goes out on their own turn', () => {
    // A duel: the second player goes out on their own turn 2, or in the first player's turn 2.
    expect(ended(play([1, 1], ...start, turn, turn, turn, out(1, 'empty-library')))).toBe(2)
    expect(ended(play([1, 1], ...start, turn, turn, out(1)))).toBe(2)
    // Four players: two give up, then the last in turn order on their own turn 1.
    expect(ended(play([1, 1, 1, 1], ...start, out(1, 'gave-up'), out(2, 'gave-up'), turn, out(3, 'gave-up')))).toBe(1)
  })

  it('is the turn the first of a draw went out in, though going out on one\'s own turn passed it on', () => {
    // Seat 2 is last in turn 1 and wipes the board; the table taps seat 2 first, which passes the turn to seat 0 and turn 2.
    const wipe = play([1, 1, 1], ...start, turn, turn, { kind: 'life', seat: 0, delta: -40 }, { kind: 'life', seat: 1, delta: -40 }, out(2), out(0))
    expect(wipe.table.turn).toBe(2)
    const draw = change(wipe, { ...out(1), at: 1e6 })
    expect(wonBy(draw)).toEqual([0, 1, 2])
    expect(ended(draw)).toBe(1)
  })

  it('is the turn on the table when someone says they won, and 1 before anyone was chosen to go first', () => {
    expect(endedIn(play([1, 1, 1], ...start, turn, turn, turn), [1])).toBe(2)
    expect(endedIn(play([1, 1, 1], out(1), out(2)), [0])).toBe(1)
  })

  it('stops at 999 turns, the most a game can record', () => {
    const long = play([1, 1], ...start, ...Array<Change>(1998).fill(turn))
    expect(long.table.turn).toBe(1000)
    expect(endedIn(long, [0])).toBe(999)
  })
})

describe('the winning move', () => {
  it('is guessed only from a knock-out that says for certain how it happened', () => {
    expect(moveTypeOf(play([1, 1, 1], ...start, out(1, 'poison')))).toBe('poison')
    expect(moveTypeOf(play([1, 1, 1], ...start, out(1, 'commander-damage')))).toBe('commander-damage')
    expect(moveTypeOf(play([1, 1, 1], ...start, out(1, 'empty-library')))).toBe('empty-library')
    expect(moveTypeOf(play([1, 1, 1], ...start, out(1, 'gave-up')))).toBe('gave-up')
    expect(moveTypeOf(play([1, 1, 1], ...start, out(1, 'life')))).toBeNull()
    expect(moveTypeOf(play([1, 1, 1], ...start, out(1, 'card-effect')))).toBeNull()
    expect(moveTypeOf(play([1, 1, 1], ...start, out(1, 'card-says-lose')))).toBeNull()
    expect(moveTypeOf(play([1, 1, 1], ...start))).toBeNull()
  })

  it('looks at the last knock-out', () => {
    expect(moveTypeOf(play([1, 1, 1, 1], ...start, out(1, 'poison'), out(2, 'life')))).toBeNull()
  })
})

describe('final places', () => {
  it('put the winner first and the first out last', () => {
    const game = play([1, 1, 1, 1], ...start, out(2), out(1), out(3))
    expect(placesOf(game, [0])).toEqual([
      { seat: 0, place: 1, shared: false, won: true },
      { seat: 3, place: 2, shared: false, won: false },
      { seat: 1, place: 3, shared: false, won: false },
      { seat: 2, place: 4, shared: false, won: false },
    ])
  })

  it('share second place among those still in when someone said they won', () => {
    const game = play([1, 1, 1, 1], ...start, out(2))
    expect(placesOf(game, [1]).map(({ seat, place, shared }) => [seat, place, shared])).toEqual([
      [1, 1, false], [0, 2, true], [3, 2, true], [2, 4, false],
    ])
  })

  it('share first place in a draw, and leave out whoever went out before', () => {
    const game = play([1, 1, 1, 1], ...start, out(2))
    expect(placesOf(game, [0, 1]).map(({ seat, place, shared, won }) => [seat, place, shared, won])).toEqual([
      [0, 1, true, true], [1, 1, true, true], [3, 3, false, false], [2, 4, false, false],
    ])
  })

  it('count someone who came back in as still in', () => {
    const game = play([1, 1, 1], ...start, out(1), { kind: 'back-in', seat: 1 })
    expect(placesOf(game, [0]).map(({ seat, place, shared }) => [seat, place, shared])).toEqual([[0, 1, false], [1, 2, true], [2, 2, true]])
  })
})

describe('facts', () => {
  const minute = 60_000

  it('tell the longest turn, from the one that took a minute or more', () => {
    const game = play([1, 1, 1], ...start, [20_000, { kind: 'next-turn' }], [2 * minute, { kind: 'next-turn' }], [10_000, { kind: 'next-turn' }])
    expect(factsOf(game, game.timeline.at(-1)!.at + 5_000).longestTurn).toEqual({ seat: 1, ms: 2 * minute })
  })

  it('count the last turn up to the end of the game', () => {
    const game = play([1, 1, 1], ...start, [10_000, { kind: 'next-turn' }])
    expect(factsOf(game, 30_000 + 3 * minute).longestTurn).toEqual({ seat: 1, ms: 3 * minute })
    expect(factsOf(game, 30_000 + 59_000).longestTurn).toBeNull()
  })

  it('tell the biggest hit, from 5 up, by life or by commander damage', () => {
    const game = play([1, 1, 1], ...start, { kind: 'life', seat: 1, delta: -4 }, { kind: 'life', seat: 2, delta: -7 }, [3_000_000, { kind: 'commander-damage', seat: 0, from: 1, commander: 0, delta: 9 }])
    expect(factsOf(game, 1e9).biggestHit).toEqual({ seat: 0, amount: 9 })
    expect(factsOf(play([1, 1, 1], ...start, { kind: 'life', seat: 1, delta: -4 }, { kind: 'life', seat: 2, delta: 8 }), 1e9).biggestHit).toBeNull()
  })

  it('tell which commander dealt the most damage in all, partners apart', () => {
    const game = play([1, 2, 1], ...start,
      { kind: 'commander-damage', seat: 0, from: 1, commander: 1, delta: 4 },
      { kind: 'commander-damage', seat: 2, from: 1, commander: 1, delta: 3 },
      { kind: 'commander-damage', seat: 2, from: 0, commander: 0, delta: 6 })
    expect(factsOf(game, 1e9).mostDamage).toEqual({ from: 1, commander: 1, total: 7 })
    expect(factsOf(play([1, 1, 1], ...start), 1e9).mostDamage).toBeNull()
  })
})

describe('an ending kept on the phone', () => {
  const ending: Ending = { winners: [1], byTable: true, endedAt: 5, turns: 7, move: 'Ten Shocks', moveType: 'combo', note: '' }

  it('is accepted when it makes sense for the seats', () => {
    expect(isEnding(ending, 3)).toBe(true)
    expect(isEnding({ ...ending, winners: [0, 2], moveType: null }, 3)).toBe(true)
  })

  it('is refused otherwise', () => {
    expect(isEnding({ ...ending, winners: [3] }, 3)).toBe(false)
    expect(isEnding({ ...ending, winners: [] }, 3)).toBe(false)
    expect(isEnding({ ...ending, winners: [2, 1] }, 3)).toBe(false)
    expect(isEnding({ ...ending, turns: 0 }, 3)).toBe(false)
    expect(isEnding({ ...ending, moveType: 'cheating' }, 3)).toBe(false)
    expect(isEnding({ ...ending, move: 'x'.repeat(201) }, 3)).toBe(false)
    expect(isEnding({ ...ending, extra: 1 }, 3)).toBe(false)
    expect(isEnding(null, 3)).toBe(false)
  })
})

describe('Two-Headed Giant', () => {
  /** Anna and Dov (seats 0 and 3) against Ben and Cleo (seats 1 and 2). */
  function giants(...changes: (Change | [number, Change])[]): Running {
    let running = begin({ startingLife: 60, commanders: [1, 1, 1, 1], sides: [0, 1, 1, 0] })
    let at = 0
    for (const next of changes) {
      const [wait, entry] = Array.isArray(next) ? next : [10_000, next]
      at += wait
      running = change(running, { ...entry, at } as never)
    }
    return running
  }

  it('is won by the team that is left, without asking, and drawn by both when both go out in one turn', () => {
    expect(wonBy(giants(...start))).toBeNull()
    expect(wonBy(giants(...start, out(1)))).toEqual([0, 3])
    expect(wonBy(giants(...start, out(2)))).toEqual([0, 3])
    expect(wonBy(giants(...start, { kind: 'poison', seat: 1, delta: 15 }))).toBeNull() // asked "Out?"
    expect(wonBy(giants(...start, out(1), { kind: 'back-in', seat: 2 }))).toBeNull()
    // Both teams out since the turn was last ended: a draw of all four.
    expect(wonBy(giants(...start, { kind: 'life', seat: 1, delta: -60 }, { kind: 'still-in', seat: 1 }, { kind: 'life', seat: 0, delta: -60 }, { kind: 'still-in', seat: 0 }, out(0), out(1)))).toEqual([0, 1, 2, 3])
  })

  it('ends in the turn the last team went out, also on its own turn', () => {
    const turn = { kind: 'next-turn' } as const
    // Seat 0 starts with Dov; Ben and Cleo go out on their own turn 2.
    const own = giants(...start, turn, turn, turn, out(2))
    expect(own.table.turn).toBe(2)
    expect(endedIn(own, wonBy(own)!)).toBe(2)
    const theirs = giants(...start, turn, turn, out(1))
    expect(endedIn(theirs, wonBy(theirs)!)).toBe(2)
  })

  it('gives a team one place for both players, and shares second place with the team that was still in', () => {
    const won = giants(...start, out(1))
    expect(placesOf(won, [0, 3]).map(({ seat, place, shared, won }) => [seat, place, shared, won])).toEqual([
      [0, 1, false, true], [3, 1, false, true], [1, 2, false, false], [2, 2, false, false],
    ])
    expect(placesOf(giants(...start), [0, 3]).map(({ seat, place, shared }) => [seat, place, shared])).toEqual([[0, 1, false], [3, 1, false], [1, 2, false], [2, 2, false]])
    expect(placesOf(giants(...start), [0, 1, 2, 3]).map(({ place, shared }) => [place, shared])).toEqual([[1, true], [1, true], [1, true], [1, true]])
  })
})
