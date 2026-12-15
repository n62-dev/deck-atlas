import { describe, expect, it } from 'vitest'
import { clearSeat, fresh, fromLast, isEmpty, isReady, lastOf, ordinal, playedAt, resize, reverse, seatDeck, seatPlayer, setFirst, swap, turnPosition, type Setup } from './start'

const who = (setup: Setup) => setup.seats.map(seat => seat.player)

/** Anna, Ben, Cleo and Dov seated in that order, each with a deck. */
function seated(count = 4): Setup {
  let setup = fresh(count)
  ;['a', 'b', 'c', 'd'].slice(0, count).forEach((player, i) => {
    setup = seatDeck(seatPlayer(setup, i, player), i, `deck-${player}`)
  })
  return setup
}

describe('the table before the game', () => {
  it('starts empty, and a game can start only when every seat has a player and a deck', () => {
    let setup = fresh(3)
    expect(isEmpty(setup)).toBe(true)
    expect(isReady(setup)).toBe(false)
    setup = seatPlayer(setup, 0, 'a')
    expect(isEmpty(setup)).toBe(false)
    expect(lastOf(seated(3))).toMatchObject({ startingLife: 40, planechase: false, seats: [{ player: 'a', deck: 'deck-a' }, { player: 'b' }, { player: 'c' }] })
    expect(isReady(seated(3))).toBe(true)
    expect(isReady(seatPlayer(seated(3), 1, 'x'))).toBe(false) // someone new has no deck yet
    expect(lastOf(seatPlayer(seated(3), 1, 'x'))).toBeNull()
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
    expect(setFirst(fresh(), 2).first).toBe(2)
    expect(setFirst(setFirst(fresh(), 2), 2).first).toBeNull()
    expect(reverse(fresh()).direction).toBe('counterclockwise')
    expect(reverse(reverse(fresh())).direction).toBe('clockwise')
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

  it('brings the last table back with its decks, leaving out whoever or whatever is gone', () => {
    const last = lastOf(seated())!
    const back = fromLast({ ...last, startingLife: 30, planechase: true }, ['a', 'b', 'c', 'd'], ['deck-a', 'deck-b', 'deck-c', 'deck-d'])
    expect(back).toMatchObject({ startingLife: 30, planechase: true, first: null })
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

  it('works out the order of play from the first seat and the direction', () => {
    expect([0, 1, 2, 3].map(i => turnPosition(i, 1, 'clockwise', 4))).toEqual([3, 0, 1, 2])
    expect([0, 1, 2, 3].map(i => turnPosition(i, 1, 'counterclockwise', 4))).toEqual([1, 0, 3, 2])
    expect([1, 2, 3, 4].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th'])
  })
})
