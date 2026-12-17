import { describe, expect, it } from 'vitest'
import { setupOf } from '../core/game-types'
import { readStored } from '../core/merge'
import type { GameRecord } from '../core/records'
import { resume } from '../core/running'
import type { Table } from '../core/table'
import { bonusesLeft } from '../core/turn-order'
import { loadRunningGame, RUNNING_GAME_KEY } from './running-game'

/**
 * Games as the app saved them on 2026-12-16, before games kept their mode and their rules (version 3 of the running game). Frozen: never
 * change this data. Each must replay to the same table after every change of the rules, so a change can't rewrite a game that was played
 * or is running (docs/scaling-review.md, finding 3).
 */

const runningFreeForAll = {"version":3,"setup":{"startingLife":40,"commanders":[1,1,2],"turnOrderBalance":true},"seats":[{"player":"players/p0","deck":"decks/d0"},{"player":"players/p1","deck":"decks/d1"},{"player":"players/p2","deck":"decks/d2"}],"planechase":false,"timeline":[{"kind":"first","seat":0,"direction":"clockwise","at":1000},{"kind":"first","seat":0,"direction":"clockwise","at":2000},{"kind":"life","seat":1,"delta":-3,"at":3000},{"kind":"next-turn","at":4000},{"kind":"next-turn","at":5000},{"kind":"scry","seat":2,"at":6000},{"kind":"commander-damage","seat":0,"from":2,"commander":1,"delta":5,"at":7000},{"kind":"counter","seat":1,"counter":"energy","delta":2,"at":8000}],"startedAt":999,"ending":null}
const runningTwoHeadedGiant = {"version":3,"setup":{"startingLife":60,"commanders":[1,1,1,1],"turnOrderBalance":false,"sides":[0,1,1,0]},"seats":[{"player":"players/p0","deck":"decks/d0"},{"player":"players/p1","deck":"decks/d1"},{"player":"players/p2","deck":"decks/d2"},{"player":"players/p3","deck":"decks/d3"}],"planechase":true,"timeline":[{"kind":"first","seat":1,"direction":"clockwise","at":1000},{"kind":"poison","seat":1,"delta":12,"at":2000},{"kind":"commander-damage","seat":2,"from":0,"commander":0,"delta":15,"at":3000},{"kind":"commander-damage","seat":1,"from":0,"commander":0,"delta":4,"at":4000},{"kind":"next-turn","at":5000},{"kind":"life","seat":0,"delta":-9,"at":6000}],"startedAt":999,"ending":null}
const finishedFreeForAll4 = {"id":"games/g1","result":{"type":"free-for-all","seats":[{"player":"players/p1","deck":"decks/d1","side":0},{"player":"players/p2","deck":"decks/d2","side":1},{"player":"players/p3","deck":"decks/d3","side":2},{"player":"players/p4","deck":"decks/d4","side":3}],"winners":[1],"firstSeat":1,"direction":"clockwise"},"playedAt":500,"note":"","winningMove":"","winningMoveType":null,"endedAt":90000,"turns":2,"startingLife":40,"planechase":false,"turnOrderBalance":true,"timeline":[{"kind":"first","seat":1,"direction":"clockwise","at":1000},{"kind":"first","seat":1,"direction":"clockwise","at":2000},{"kind":"next-turn","at":3000},{"kind":"next-turn","at":4000},{"kind":"scry","seat":3,"at":5000},{"kind":"bonus-mana","seat":0,"at":6000},{"kind":"next-turn","at":7000},{"kind":"next-turn","at":8000},{"kind":"life","seat":2,"delta":-40,"at":9000},{"kind":"knock-out","seat":2,"how":"life","at":10000},{"kind":"knock-out","seat":3,"how":"gave-up","at":11000},{"kind":"knock-out","seat":0,"how":"other","at":12000}],"deletedAt":null}
const finishedFreeForAll5 = {"id":"games/g2","result":{"type":"free-for-all","seats":[{"player":"players/p1","deck":"decks/d1","side":0},{"player":"players/p2","deck":"decks/d2","side":1},{"player":"players/p3","deck":"decks/d3","side":2},{"player":"players/p4","deck":"decks/d4","side":3},{"player":"players/p5","deck":"decks/d5","side":4}],"winners":[4],"firstSeat":4,"direction":"counterclockwise"},"playedAt":600,"note":"","winningMove":"","winningMoveType":null,"endedAt":95000,"turns":1,"startingLife":40,"planechase":false,"turnOrderBalance":true,"timeline":[{"kind":"first","seat":4,"direction":"clockwise","at":1000},{"kind":"first","seat":4,"direction":"counterclockwise","at":2000},{"kind":"bonus-mana","seat":0,"at":3000},{"kind":"next-turn","at":4000},{"kind":"next-turn","at":5000},{"kind":"scry","seat":2,"at":6000},{"kind":"knock-out","seat":0,"how":"gave-up","at":7000},{"kind":"knock-out","seat":1,"how":"gave-up","at":8000},{"kind":"knock-out","seat":2,"how":"gave-up","at":9000},{"kind":"knock-out","seat":3,"how":"gave-up","at":10000}],"deletedAt":null}
const finishedTwoHeadedGiant = {"id":"games/g3","result":{"type":"two-headed-giant","seats":[{"player":"players/p1","deck":"decks/d1","side":0},{"player":"players/p2","deck":"decks/d2","side":1},{"player":"players/p3","deck":"decks/d3","side":1},{"player":"players/p4","deck":"decks/d4","side":0}],"winners":[1],"firstSeat":0,"direction":"clockwise"},"playedAt":700,"note":"","winningMove":"","winningMoveType":null,"endedAt":99000,"turns":1,"startingLife":60,"planechase":false,"turnOrderBalance":false,"timeline":[{"kind":"first","seat":0,"direction":"clockwise","at":1000},{"kind":"poison","seat":3,"delta":15,"at":2000},{"kind":"knock-out","seat":3,"how":"poison","at":3000}],"deletedAt":null}

/** What matters of a table, seat by seat: life, poison, out, what of turn order balance is used and still there. */
const summary = (table: Table) => ({
  turn: table.turn,
  active: table.active,
  seats: table.seats.map((seat, i) => [seat.life, seat.poison, seat.out?.how ?? null, seat.used, bonusesLeft(table, i)]),
})
const stored = (key: string, value: unknown) => ({ getItem: (asked: string) => (asked === key ? JSON.stringify(value) : null) })

describe('running games kept by version 3', () => {
  it('a Free-for-all with turn order balance keeps the old rule: the 3rd player\'s scry stays done', () => {
    const saved = loadRunningGame(stored(RUNNING_GAME_KEY, runningFreeForAll))!
    expect(saved.type).toBe('free-for-all')
    expect(saved.running.timeline).toEqual(runningFreeForAll.timeline)
    expect(summary(saved.running.table)).toEqual({
      turn: 1,
      active: 2,
      seats: [[35, 0, null, [], []], [37, 0, null, [], []], [40, 0, null, ['scry'], []]],
    })
    expect(saved.running.table.seats[1].counters.energy).toBe(2)
  })

  it('Two-Headed Giant keeps its teams, poison 15 and commander damage per player', () => {
    const saved = loadRunningGame(stored(RUNNING_GAME_KEY, runningTwoHeadedGiant))!
    expect(saved).toMatchObject({ type: 'two-headed-giant', planechase: true })
    expect(saved.running.timeline).toEqual(runningTwoHeadedGiant.timeline)
    expect(summary(saved.running.table)).toEqual({
      turn: 1,
      active: 0,
      seats: [[51, 0, null, [], []], [41, 12, null, [], []], [41, 12, null, [], []], [51, 0, null, [], []]],
    })
    expect(saved.running.table.seats.map(seat => seat.damage[0][0])).toEqual([0, 4, 15, 0])
    expect(saved.running.table.seats.map(seat => seat.poisonLimit)).toEqual([15, 15, 15, 15])
  })
})

describe('finished games saved before 2026-12-16', () => {
  const replay = (game: unknown) => {
    const record = readStored({ ...(game as object), edits: {} }) as unknown as GameRecord
    expect(record).not.toBeNull()
    return resume(setupOf(record), record.timeline!)
  }

  it('a Free-for-all of 4 with turn order balance: the 3rd scried, the last used the mana', () => {
    const { timeline, table } = replay(finishedFreeForAll4)
    expect(timeline).toEqual(finishedFreeForAll4.timeline)
    expect(summary(table)).toEqual({
      turn: 2,
      active: 1,
      seats: [[40, 0, 'other', ['bonus-mana'], []], [40, 0, null, [], []], [0, 0, 'life', [], []], [40, 0, 'gave-up', ['scry'], []]],
    })
  })

  it('a Free-for-all of 5, counterclockwise: the old rule had no second scry', () => {
    const { timeline, table } = replay(finishedFreeForAll5)
    expect(timeline).toEqual(finishedFreeForAll5.timeline)
    expect(table.balance).toEqual([null, null, 'scry-1', null, 'mana'])
    expect(summary(table).seats.map(seat => seat[3])).toEqual([['bonus-mana'], [], ['scry'], [], []])
  })

  it('Two-Headed Giant goes out together at 15 poison', () => {
    const { timeline, table } = replay(finishedTwoHeadedGiant)
    expect(timeline).toEqual(finishedTwoHeadedGiant.timeline)
    expect(table.seats.map(seat => seat.out?.how ?? null)).toEqual(['poison', null, null, 'poison'])
  })
})
