import { describe, expect, it } from 'vitest'
import type { Ending } from '../core/ending'
import { gamePage } from '../core/game-page'
import { setupFor } from '../core/game-types'
import { resultsOf } from '../core/ranking'
import { begin, change } from '../core/running'
import type { Change } from '../core/timeline'
import { edit } from './edit'
import { saveGame } from './finish-game'
import { addDeck, addPlayer } from './seating'
import { aPhoneInNoGroup, aStartedPhone, send } from './test-phones'

/** Ben's phone, with three players who each have a deck, and a game in which Gorge (seat 2) won while Anna was still in. */
async function aTable() {
  const phone = await aStartedPhone()
  const ben = (await phone.getOwn())!.me!
  const [anna, gorge] = [await addPlayer(phone, 'Anna'), await addPlayer(phone, 'Gorge')]
  const seats = await Promise.all([ben, anna, gorge].map(async player => ({ player, deck: await addDeck(phone, player, `Commander of ${player}`, '') })))

  let running = begin({ startingLife: 40, commanders: [1, 1, 1] })
  const entries: Change[] = [
    { kind: 'first', seat: 1, direction: 'clockwise' }, { kind: 'first', seat: 1, direction: 'counterclockwise' },
    { kind: 'life', seat: 0, delta: -12 }, { kind: 'counter', seat: 0, counter: 'treasure', delta: 2 }, { kind: 'marker', marker: 'monarch', seat: 2 },
    { kind: 'still-in', seat: 0 }, { kind: 'knock-out', seat: 0, how: 'gave-up' },
  ]
  entries.forEach((entry, at) => { running = change(running, { ...entry, at: 1000 + at } as never) })
  const ending: Ending = { winners: [2], byTable: false, endedAt: 9000, turns: 6, move: '  Ten Shocks  ', moveType: 'combo', note: '' }
  return { phone, seats, running, ending, ids: { ben, anna, gorge } }
}

describe('saving a finished game', () => {
  it('stores what the table knows, without the aids and with the text trimmed', async () => {
    const { phone, seats, running, ending } = await aTable()
    const id = await saveGame(phone, { type: 'free-for-all', running, seats, planechase: true, startedAt: 500, ending })

    const game = (await phone.games.get(id))!
    expect(game).toMatchObject({
      result: { type: 'free-for-all', seats: seats.map((seat, side) => ({ ...seat, side })), winners: [2], firstSeat: 1, direction: 'counterclockwise' },
      playedAt: 500, endedAt: 9000, turns: 6, startingLife: 40, planechase: true, turnOrderBalance: false, bonuses: null, commanderDamage: 'player',
      winningMove: 'Ten Shocks', winningMoveType: 'combo', note: '', deletedAt: null,
    })
    // "Still in", the treasure and the monarch only helped at the table.
    expect(game.timeline!.map(entry => entry.kind)).toEqual(['first', 'first', 'life', 'knock-out'])
  })

  it('saves a game once, also when it is back at the table after Done; another game of the same players is another', async () => {
    const { phone, seats, running, ending } = await aTable()
    const finished = { type: 'free-for-all', running, seats, planechase: false, startedAt: 500, ending } as const
    const id = await saveGame(phone, finished)
    expect(await saveGame(phone, { ...finished, ending: { ...ending, winners: [1], endedAt: 9500 } })).toBe(id)
    expect((await phone.games.toArray()).map(game => game.result.winners)).toEqual([[2]])
    expect(await saveGame(phone, { ...finished, startedAt: 501 })).not.toBe(id)
    // One that was deleted meanwhile doesn't count.
    await edit<'games'>(phone, id, { deletedAt: 9900 })
    expect(await saveGame(phone, finished)).not.toBe(id)
    expect(await phone.games.count()).toBe(3)
  })

  it('holds nothing an older version refuses, with "Can’t lose" on and life below 0 (one entry it doesn’t know, and it refuses the whole game)', async () => {
    const { phone, seats } = await aTable()
    let running = begin({ startingLife: 40, commanders: [1, 1, 1] })
    const entries: Change[] = [
      { kind: 'first', seat: 0, direction: 'clockwise' }, { kind: 'cant-lose', seat: 0, on: true }, { kind: 'life', seat: 0, delta: -47 }, { kind: 'life', seat: 1, delta: -40 },
      { kind: 'still-in', seat: 1 }, { kind: 'life', seat: 1, delta: -4 }, { kind: 'next-turn' }, { kind: 'knock-out', seat: 1, how: 'life' }, { kind: 'cant-lose', seat: 0, on: false },
      { kind: 'still-in', seat: 0 }, { kind: 'knock-out', seat: 2, how: 'gave-up' },
    ]
    entries.forEach((entry, at) => { running = change(running, { ...entry, at: 1000 + at } as never) })
    expect(running.timeline).toHaveLength(entries.length)
    expect(running.table.seats.map(seat => seat.life)).toEqual([-7, -4, 40])
    const id = await saveGame(phone, { type: 'free-for-all', running, seats, planechase: false, startedAt: 1, ending: { winners: [0], byTable: true, endedAt: 2, turns: 1, move: '', moveType: null, note: '' } })
    const game = (await phone.games.get(id))!
    // The kinds and ways out that the version before "Can't lose" reads (live until 2026-12-24), and its limits for a change.
    const KINDS = ['life', 'poison', 'commander-damage', 'commander-tax', 'first', 'next-turn', 'knock-out', 'scry', 'bonus-mana', 'back-in']
    const HOWS = ['life', 'commander-damage', 'poison', 'empty-library', 'gave-up', 'card-effect', 'other']
    for (const entry of game.timeline!) {
      expect(KINDS).toContain(entry.kind)
      if ('delta' in entry) expect(Math.abs(entry.delta)).toBeLessThanOrEqual(9999)
      if (entry.kind === 'knock-out') expect(HOWS).toContain(entry.how)
    }
    expect(gamePage(id, [], [], [game])!.seats.map(({ player, place, won, out }) => [player, place, won, out?.how ?? null])).toEqual([
      [seats[0].player, 1, true, null], [seats[2].player, 2, false, 'gave-up'], [seats[1].player, 3, false, 'life'],
    ])
  })

  it('keeps what turn order balance gave, the scry and the bonus mana, and says the rule was on', async () => {
    const { phone, seats } = await aTable()
    let running = begin(setupFor('free-for-all', { startingLife: 40, commanders: [1, 1, 1, 1], balance: true, commanderDamage: 'player' }))
    const entries: Change[] = [{ kind: 'first', seat: 0, direction: 'clockwise' }, { kind: 'scry', seat: 2 }, { kind: 'bonus-mana', seat: 3 }, { kind: 'life', seat: 1, delta: -1 }]
    entries.forEach((entry, at) => { running = change(running, { ...entry, at: 1000 + at } as never) })
    expect(running.timeline).toHaveLength(4)
    const four = [...seats, seats[0]]
    const id = await saveGame(phone, { type: 'free-for-all', running, seats: four, planechase: false, startedAt: 1, ending: { winners: [0], byTable: false, endedAt: 2, turns: 1, move: '', moveType: null, note: '' } })
    const game = (await phone.games.get(id))!
    expect(game).toMatchObject({ turnOrderBalance: true, bonuses: ['malus', null, 'scry-2', 'mana'] })
    expect(game.timeline!.map(entry => entry.kind)).toEqual(['first', 'scry', 'bonus-mana', 'life'])
  })

  it('counts for the winner in the ranking, and a draw for nobody', async () => {
    const { phone, seats, running, ending, ids } = await aTable()
    const won = await saveGame(phone, { type: 'free-for-all', running, seats, planechase: false, startedAt: 500, ending })
    await saveGame(phone, { type: 'free-for-all', running, seats, planechase: false, startedAt: 600, ending: { ...ending, winners: [1, 2] } })

    const results = resultsOf(await phone.games.toArray(), await phone.players.toArray(), await phone.decks.toArray())
    expect(results.filter(result => result.won).map(result => [result.game, result.player])).toEqual([[won, ids.gorge]])
  })

  it('refuses a game without a winner', async () => {
    const { phone, seats, running, ending } = await aTable()
    await expect(saveGame(phone, { type: 'free-for-all', running, seats, planechase: false, startedAt: 500, ending: { ...ending, winners: [] } })).rejects.toThrow('without a winner')
    expect(await phone.games.count()).toBe(0)
  })

  it('is shared with the group, and afterwards only the winning move and the description can change', async () => {
    const { phone, seats, running, ending } = await aTable()
    const other = await aPhoneInNoGroup()
    const id = await saveGame(phone, { type: 'free-for-all', running, seats, planechase: false, startedAt: 500, ending })
    await send(phone, other)
    expect(await other.games.get(id)).toMatchObject({ winningMove: 'Ten Shocks', result: { winners: [2] } })

    await edit<'games'>(phone, id, { winningMove: 'Eleven Shocks', note: 'Close one' })
    expect(await phone.games.get(id)).toMatchObject({ winningMove: 'Eleven Shocks', note: 'Close one' })
    await expect(edit(phone, id, { turns: 3 } as never)).rejects.toThrow('final')
  })

  it('is a Duel with two players', async () => {
    const { phone, seats } = await aTable()
    const running = begin({ startingLife: 20, commanders: [1, 1] })
    const id = await saveGame(phone, { type: 'duel', running, seats: seats.slice(0, 2), planechase: false, startedAt: 1, ending: { winners: [0], byTable: true, endedAt: 2, turns: 1, move: '', moveType: null, note: '' } })
    expect((await phone.games.get(id))!.result.type).toBe('duel')
  })

  it('saves Two-Headed Giant with the teammates on the same side, the winning side, and how commander damage counted', async () => {
    const { phone, seats } = await aTable()
    const four = [...seats, seats[0]]
    let running = begin(setupFor('two-headed-giant', { startingLife: 60, commanders: [1, 1, 1, 1], sides: [0, 1, 1, 0], balance: true, commanderDamage: 'team' }))
    const entries: Change[] = [{ kind: 'first', seat: 1, direction: 'clockwise' }, { kind: 'life', seat: 2, delta: -60 }]
    entries.forEach((entry, at) => { running = change(running, { ...entry, at: 1000 + at } as never) })
    const id = await saveGame(phone, { type: 'two-headed-giant', running, seats: four, planechase: false, startedAt: 1, ending: { winners: [0, 3], byTable: false, endedAt: 2, turns: 2, move: '', moveType: null, note: '' } })
    const game = (await phone.games.get(id))!
    expect(game.result).toMatchObject({ type: 'two-headed-giant', winners: [0], firstSeat: 1 })
    expect(game.result.seats.map(seat => seat.side)).toEqual([0, 1, 1, 0])
    expect(game).toMatchObject({ startingLife: 60, commanderDamage: 'team', turnOrderBalance: false, bonuses: null })
  })

  it('refuses a game that is not right, and then stores nothing', async () => {
    const { phone, seats, running, ending } = await aTable()
    await expect(saveGame(phone, { type: 'free-for-all', running, seats: [seats[0], { ...seats[1], deck: 'players/oops' }, seats[2]], planechase: false, startedAt: 1, ending })).rejects.toThrow()
    expect(await phone.games.count()).toBe(0)
  })
})
