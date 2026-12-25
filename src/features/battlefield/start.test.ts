import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES } from '../../core/preferences'
import type { LastTable } from '../../db/running-game'
import { chooseLife, cleared, drawFirst, fairIndex, firstAtStart, firstsFor, clearSeat, fresh, freshFrom, fromLast, isEmpty, isReady, playedAt, resize, retype, reverse, seatDeck, seatPlayer, setFirst, swap, type Setup } from './start'

const who = (setup: Setup) => setup.seats.map(seat => seat.player)

/** Anna, Ben, Cleo and Dov seated in that order, each with a deck. */
function seated(count = 4): Setup {
  let setup = fresh(count)
  ;['a', 'b', 'c', 'd'].slice(0, count).forEach((player, i) => {
    setup = seatDeck(seatPlayer(setup, i, player), i, `deck-${player}`)
  })
  return setup
}

/** The last table as `RunningGame` keeps it after a game of the four above. */
const lastFour: LastTable = {
  seats: ['a', 'b', 'c', 'd'].map(player => ({ player, deck: `deck-${player}` })),
  type: 'free-for-all',
  startingLife: 40,
  planechase: false,
}

describe('the table before the game', () => {
  it('starts empty, and a game can start only when every seat has a player and a deck', () => {
    let setup = fresh(3)
    expect(isEmpty(setup)).toBe(true)
    expect(isReady(setup)).toBe(false)
    setup = seatPlayer(setup, 0, 'a')
    expect(isEmpty(setup)).toBe(false)
    expect(isReady(seated(3))).toBe(true)
    expect(isReady(seatPlayer(seated(3), 1, 'x'))).toBe(false) // someone new has no deck yet
  })

  it('Clear table empties the seats and keeps the type, the number of players, the life and Planechase', () => {
    const duel = { ...setFirst(chooseLife(retype(seated(4), 'duel'), 25), 1), planechase: true }
    const empty = cleared(duel)
    expect(isEmpty(empty)).toBe(true)
    expect(empty).toMatchObject({ type: 'duel', startingLife: 25, ownLife: true, planechase: true, first: null })
    expect(empty.seats).toEqual([{ player: null, deck: null, again: false }, { player: null, deck: null, again: false }])
    expect(cleared(seated(6)).seats).toHaveLength(6)
  })

  it('swaps when someone who is already seated is chosen, and the first player goes with their seat', () => {
    const start = setFirst(seated(), 0)
    const swapped = seatPlayer(start, 2, 'a')
    expect(who(swapped)).toEqual(['c', 'b', 'a', 'd'])
    expect(swapped.first).toBe(2)
    expect(swapped.seats[2].deck).toBe('deck-a')
    expect(seatPlayer(start, 0, 'a')).toBe(start)
    expect(swap(start, 1, 3).first).toBe(0)
  })

  it('takes the deck from the seat when the player changes, and says when a deck is already in use', () => {
    const changed = seatPlayer(seated(), 1, 'x')
    expect(changed.seats[1]).toEqual({ player: 'x', deck: null, again: false })
    expect(playedAt(seated(), 0, 'deck-c')).toBe(2)
    expect(playedAt(seated(), 2, 'deck-c')).toBeNull()
  })

  it('empties a seat, and the first player with it', () => {
    const cleared = clearSeat(setFirst(seated(), 1), 1)
    expect(cleared.seats[1]).toEqual({ player: null, deck: null, again: false })
    expect(cleared.first).toBeNull()
    expect(clearSeat(setFirst(seated(), 0), 1).first).toBe(0)
  })

  it('chooses the first player on a seat, and the same seat again takes it back', () => {
    expect(setFirst(fresh(), 2)).toMatchObject({ first: 2, direction: null })
    expect(setFirst(setFirst(fresh(), 2, 'clockwise'), 2)).toMatchObject({ first: null, direction: null })
    // The arrow turns a known direction round; before one is known there is nothing to turn.
    expect(reverse(fresh())).toEqual(fresh())
    expect(reverse(setFirst(fresh(), 2, 'clockwise')).direction).toBe('counterclockwise')
    expect(reverse(reverse(setFirst(fresh(), 2, 'clockwise'))).direction).toBe('clockwise')
  })

  it('changes the number of players: everyone keeps their place, and those who lose theirs take a free seat', () => {
    // Four seats: left1, right1, right2, left2. Three: left1, right1, bottom2. Cleo moves to the short end.
    const three = resize(seated(4), 3)
    expect(who(three)).toEqual(['a', 'b', 'c'])
    expect(resize(setFirst(seated(4), 2), 3).first).toBe(2)
    expect(resize(setFirst(seated(4), 3), 3).first).toBeNull() // Dov has no seat left

    const back = resize(three, 4)
    expect(who(back)).toEqual(['a', 'b', 'c', null])
    expect(back.seats[2].deck).toBe('deck-c')

    const partly = seatPlayer(fresh(4), 2, 'c')
    expect(who(resize(partly, 3))).toEqual(['c', null, null])
    expect(who(resize(seatPlayer(fresh(3), 2, 'c'), 4))).toEqual(['c', null, null, null])
  })

  it('seats 2, 5 and 6 players, each keeping their place, and two players are a duel', () => {
    // Five seats: left1, right1, right2, bottom3, left2. Six: left1, right1, right2, right3, left3, left2.
    const five = resize(seated(4), 5)
    expect(who(five)).toEqual(['a', 'b', 'c', null, 'd'])
    expect(five.type).toBe('free-for-all')
    expect(who(resize(five, 6))).toEqual(['a', 'b', 'c', null, null, 'd'])
    expect(who(resize(resize(five, 6), 4))).toEqual(['a', 'b', 'c', 'd'])

    const duel = resize(seated(4), 2)
    expect(duel.type).toBe('duel')
    expect(who(duel)).toEqual(['a', 'b'])
    expect(resize(duel, 4).type).toBe('free-for-all')
    expect(resize(duel, 2)).toEqual(duel)
  })

  it('changes the type of game: a duel is two players, and the life follows unless it was chosen', () => {
    expect(retype(seated(4), 'duel')).toMatchObject({ type: 'duel', startingLife: 40 })
    expect(who(retype(seated(4), 'duel'))).toEqual(['a', 'b'])
    expect(retype(retype(seated(2), 'free-for-all'), 'free-for-all').seats).toHaveLength(4)
    expect(retype(chooseLife(seated(4), 30), 'duel').startingLife).toBe(30)
    expect(resize(chooseLife(seated(4), 30), 2).startingLife).toBe(30)
  })

  it('keeps a life chosen by hand when the type changes and back, also one that is another type\'s usual life', () => {
    const own = chooseLife(seated(4), 60)
    expect(retype(retype(own, 'two-headed-giant'), 'free-for-all').startingLife).toBe(60)
    const usual = chooseLife(retype(seated(4), 'duel'), 40)
    expect(retype(usual, 'two-headed-giant').startingLife).toBe(60)
    const last = fromLast({ ...lastFour, startingLife: 60 }, ['a', 'b', 'c', 'd'], ['deck-a', 'deck-b', 'deck-c', 'deck-d'])
    expect(retype(retype(last, 'two-headed-giant'), 'free-for-all').startingLife).toBe(60)
  })

  it('makes Two-Headed Giant four players with 60 life, and keeps it at four', () => {
    const giants = retype(seated(4), 'two-headed-giant')
    expect(giants).toMatchObject({ type: 'two-headed-giant', startingLife: 60 })
    expect(giants.seats).toHaveLength(4)
    expect(retype(seated(6), 'two-headed-giant').seats).toHaveLength(4)
    expect(retype(seated(2), 'two-headed-giant').seats).toHaveLength(4)
    for (const count of [2, 3, 5, 6]) expect(resize(giants, count)).toBe(giants)
    expect(retype(giants, 'free-for-all')).toMatchObject({ type: 'free-for-all', startingLife: 40 })
    expect(retype(giants, 'duel')).toMatchObject({ type: 'duel', startingLife: 40 })
    expect(retype(chooseLife(seated(4), 30), 'two-headed-giant').startingLife).toBe(30)
    expect(freshFrom({ ...DEFAULT_PREFERENCES, gameType: 'two-headed-giant' })).toMatchObject({ type: 'two-headed-giant', startingLife: 60 })
  })

  it('opens an empty table as Settings asks for', () => {
    expect(freshFrom(DEFAULT_PREFERENCES)).toMatchObject({ type: 'free-for-all', startingLife: 40, seats: expect.arrayContaining([]) })
    expect(freshFrom(DEFAULT_PREFERENCES).seats).toHaveLength(4)
    expect(freshFrom({ ...DEFAULT_PREFERENCES, players: 6 }).seats).toHaveLength(6)
    const duel = freshFrom({ ...DEFAULT_PREFERENCES, gameType: 'duel', players: 6, lives: { duel: 25 } })
    expect(duel).toMatchObject({ type: 'duel', startingLife: 25 })
    expect(duel.seats).toHaveLength(2)
  })

  it('gives a mode the life Settings keeps for it, also when the type of game changes', () => {
    const prefs = { ...DEFAULT_PREFERENCES, lives: { 'two-headed-giant': 30 } }
    const giants = retype(seated(4), 'two-headed-giant', prefs)
    expect(giants.startingLife).toBe(30)
    expect(retype(giants, 'free-for-all', prefs).startingLife).toBe(40)
    expect(freshFrom({ ...prefs, gameType: 'two-headed-giant' }).startingLife).toBe(30)
  })

  it('brings the last table back with its decks, leaving out whoever or whatever is gone', () => {
    const last = lastFour
    const back = fromLast({ ...last, startingLife: 30, planechase: true }, ['a', 'b', 'c', 'd'], ['deck-a', 'deck-b', 'deck-c', 'deck-d'])
    expect(back).toMatchObject({ type: 'free-for-all', startingLife: 30, planechase: true, first: null })
    expect(back.seats.every(seat => seat.again)).toBe(true)
    expect(isReady(back)).toBe(true)

    const partly = fromLast(last, ['a', 'c', 'd'], ['deck-a', 'deck-b', 'deck-c'])
    expect(partly.seats).toEqual([
      { player: 'a', deck: 'deck-a', again: true },
      { player: null, deck: null, again: false },
      { player: 'c', deck: 'deck-c', again: true },
      { player: 'd', deck: null, again: false },
    ])
  })
})

describe('the draw for who goes first', () => {
  it('gives every seat and both directions the same chance over many rolls', () => {
    for (const count of [2, 3, 4, 5, 6]) {
      const rolls = 30000
      const seats = Array(count).fill(0)
      let clockwise = 0
      for (let i = 0; i < rolls; i++) {
        const { seat, direction } = drawFirst(Array.from({ length: count }, (_, seat) => seat))
        seats[seat]++
        if (direction === 'clockwise') clockwise++
      }
      // Within 1.5 % of a fair share, five standard deviations at 30,000 rolls; a rigged seat would be off by far more.
      for (const n of seats) expect(Math.abs(n / rolls - 1 / count)).toBeLessThan(0.015)
      expect(Math.abs(clockwise / rolls - 0.5)).toBeLessThan(0.015)
    }
  }, 30_000)

  it('in Emperor is between the two emperors, and somebody moved off their seat goes first no more', () => {
    const table = retype(seated(6), 'emperor')
    expect(firstsFor(table)).toEqual([2, 5])
    for (const word of [0, 1, 2, 3]) expect([2, 5]).toContain(firstAtStart(table, { rollTurnOrder: true, rollTurnDirection: true }, true, () => word)!.seat)
    const drawn = { ...table, first: 2, direction: null }
    expect(swap(drawn, 2, 3).first).toBeNull()
    expect(swap(drawn, 2, 5).first).toBe(5)
    expect(swap(drawn, 0, 1).first).toBe(2)
    expect(retype({ ...seated(6), first: 0, direction: 'clockwise' }, 'emperor')).toMatchObject({ first: null, direction: null })
  })

  describe('as the game starts (Settings: Roll turn order, Roll turn direction)', () => {
    // A fixed source: seat 1 of 4 (1 % 4), then clockwise (0 % 2).
    const source = () => { const words = [1, 0]; return () => words.shift()! }
    const both = { rollTurnOrder: true, rollTurnDirection: true }

    it('both on: rolls who goes first and the direction, unless "first?" drew them already', () => {
      expect(firstAtStart(seated(), both, false, source())).toEqual({ seat: 1, direction: 'clockwise' })
      const drawn = setFirst(seated(), 3, 'counterclockwise')
      expect(firstAtStart(drawn, both, false, source())).toEqual({ seat: 3, direction: 'counterclockwise' })
    })

    it('order on, direction off: rolls who goes first; the table asks who is second', () => {
      expect(firstAtStart(seated(), { ...both, rollTurnDirection: false }, false, source())).toEqual({ seat: 1, direction: null })
    })

    it('order off: the table asks who goes first (and rolls the direction then, or asks who is second)', () => {
      expect(firstAtStart(seated(), { ...both, rollTurnOrder: false }, false, source())).toBeNull()
      expect(firstAtStart(seated(), { rollTurnOrder: false, rollTurnDirection: false }, false, source())).toBeNull()
    })

    it('a first player set on a seat keeps the direction rolled with it, or leaves it to the table', () => {
      const none = { rollTurnOrder: false, rollTurnDirection: false }
      expect(firstAtStart(setFirst(seated(), 2), none, false, source())).toEqual({ seat: 2, direction: null })
      expect(firstAtStart(setFirst(seated(), 2), { ...none, rollTurnDirection: true }, false, source())).toEqual({ seat: 2, direction: 'counterclockwise' })
    })

    it('a duel and teams have no direction to choose', () => {
      const none = { rollTurnOrder: true, rollTurnDirection: false }
      expect(firstAtStart(seated(), none, true, source())).toEqual({ seat: 1, direction: 'clockwise' })
      expect(firstAtStart(seated(2), none, false, source())).toEqual({ seat: 1, direction: 'clockwise' })
    })
  })

  it('throws away the words that would favour low seats', () => {
    const words = [2 ** 32 - 1, 7]
    expect(fairIndex(3, () => words.shift()!)).toBe(1)
  })
})
