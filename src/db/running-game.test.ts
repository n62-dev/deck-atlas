import { describe, expect, it } from 'vitest'
import { setupFor } from '../core/game-types'
import { begin, change, undo } from '../core/running'
import { planeswalk, roll, startDeck } from '../core/planar-deck'
import {
  clearRunningGame, LAST_TABLE_KEY, loadLastTable, loadRunningGame, RUNNING_GAME_KEY, saveLastTable, saveRunningGame, watchRunningGame,
} from './running-game'
import { fakeStorage } from './test-phones'

const SEATS = ['a', 'b', 'c'].map(id => ({ player: `players/${id}`, deck: `decks/${id}` }))

function played() {
  let running = begin({ startingLife: 40, commanders: [1, 2, 1] })
  const entries = [
    { kind: 'first', seat: 1, direction: 'clockwise' },
    { kind: 'life', seat: 0, delta: -7 },
    { kind: 'commander-damage', seat: 2, from: 1, commander: 1, delta: 6 },
    { kind: 'next-turn' },
    { kind: 'poison', seat: 0, delta: 10 },
    { kind: 'still-in', seat: 0 },
    { kind: 'counter', seat: 2, counter: 'treasure', delta: 3 },
    { kind: 'marker', marker: 'monarch', seat: 1 },
    { kind: 'ascend', seat: 2, on: true },
    { kind: 'cant-lose', seat: 1, on: true },
    { kind: 'life', seat: 1, delta: -47 },
    { kind: 'day-night', to: 'night' },
  ] as const
  entries.forEach((entry, at) => { running = change(running, { ...entry, at }) })
  return running
}

describe('the running game on this phone', () => {
  it('comes back after a reload with everything it had, and can be undone', () => {
    const storage = fakeStorage()
    const before = played()
    expect(saveRunningGame({ type: 'free-for-all', running: before, seats: SEATS, planechase: true, planes: null, schemes: null, startedAt: 5, ending: null }, storage)).toBe(true)

    const reloaded = loadRunningGame(storage)
    expect(reloaded).toEqual({ type: 'free-for-all', running: before, seats: SEATS, planechase: true, planes: null, schemes: null, startedAt: 5, ending: null })
    expect(reloaded!.running.table).toMatchObject({ markers: { monarch: 1 }, sky: 'night' })
    expect(reloaded!.running.table.seats[2]).toMatchObject({ counters: { treasure: 3 }, ascend: true })
    expect(reloaded!.running.table.seats[1]).toMatchObject({ cantLose: true, life: -7 })
    let earlier = reloaded!.running
    for (let back = 0; back < 8; back++) earlier = undo(earlier)
    expect(earlier.table.seats[0].poison).toBe(0)
    expect(undo(reloaded!.running).timeline).toHaveLength(before.timeline.length - 1)
  })

  it('keeps its mode and the rules it started with, whatever the list of modes says later', () => {
    const storage = fakeStorage()
    let running = begin(setupFor('free-for-all', { startingLife: 40, commanders: [1, 1, 1, 1], balance: true, commanderDamage: 'player' }))
    running = change(running, { kind: 'first', seat: 0, direction: 'clockwise', at: 1 })
    running = change(running, { kind: 'scry', seat: 2, at: 2 })
    saveRunningGame({ type: 'free-for-all', running, seats: [...SEATS, SEATS[0]], planechase: false, planes: null, schemes: null, startedAt: 5, ending: null }, storage)
    const reloaded = loadRunningGame(storage)!
    expect(reloaded.type).toBe('free-for-all')
    expect(reloaded.running.setup).toEqual({ startingLife: 40, commanders: [1, 1, 1, 1], poisonLimit: 10, commanderDamage: 'player', bonuses: ['malus', null, 'scry-2', 'mana'] })
    expect(reloaded.running.table.seats[2].used).toEqual(['scry'])
  })

  it('upgrades a game kept by version 3: its mode from its seats, turn order balance as the rule it started with', () => {
    const old = { version: 3, setup: { startingLife: 40, commanders: [1, 1] }, seats: SEATS.slice(0, 2), planechase: false, timeline: [], startedAt: 1, ending: null }
    const duel = loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(old) }))!
    expect(duel.type).toBe('duel')
    expect(duel.running.setup).toEqual({ startingLife: 40, commanders: [1, 1], poisonLimit: 10, commanderDamage: 'player' })
    const odd = { ...old, setup: { ...old.setup, turnOrderBalance: 'yes' } }
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(odd) }))).toBeNull()
  })

  it('keeps the teams of Two-Headed Giant, and refuses sides that do not fit the table', () => {
    const storage = fakeStorage()
    let running = begin(setupFor('two-headed-giant', { startingLife: 60, commanders: [1, 1, 1, 1], sides: [0, 1, 1, 0], balance: false, commanderDamage: 'team' }))
    running = change(running, { kind: 'first', seat: 1, direction: 'clockwise', at: 1 })
    running = change(running, { kind: 'life', seat: 0, delta: -5, at: 2 })
    saveRunningGame({ type: 'two-headed-giant', running, seats: [...SEATS, SEATS[0]], planechase: false, planes: null, schemes: null, startedAt: 5, ending: null }, storage)
    const reloaded = loadRunningGame(storage)!
    expect(reloaded.running.setup.sides).toEqual([0, 1, 1, 0])
    expect(reloaded.running.table.seats.map(seat => seat.life)).toEqual([55, 60, 60, 55])
    const four = { version: 3, setup: { startingLife: 60, commanders: [1, 1, 1, 1] }, seats: [...SEATS, SEATS[0]], planechase: false, timeline: [], startedAt: 1, ending: null }
    for (const sides of [[0, 1], [0, 1, 1, 'x'], 'teams']) {
      expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify({ ...four, setup: { ...four.setup, sides } }) }))).toBeNull()
    }
  })

  it('is gone once cleared, and when there never was one', () => {
    const storage = fakeStorage()
    expect(loadRunningGame(storage)).toBeNull()
    saveRunningGame({ type: 'free-for-all', running: played(), seats: SEATS, planechase: true, planes: null, schemes: null, startedAt: 5, ending: null }, storage)
    clearRunningGame(storage)
    expect(loadRunningGame(storage)).toBeNull()
  })

  const ending = { winners: [1], byTable: true, endedAt: 9, turns: 4, move: 'Ten Shocks', moveType: 'combo', note: 'Close one' }
  const ok = { version: 4, type: 'duel', setup: { startingLife: 40, commanders: [1, 1] }, seats: SEATS.slice(0, 2), planechase: false, timeline: [], startedAt: 1, ending: null }
  it.each([
    ['text that is not JSON', 'oops'],
    ['another version', { ...ok, version: 1 }],
    ['a newer version', { ...ok, version: 5 }],
    ['a mode that does not take this many', { ...ok, type: 'star' }],
    ['a mode this version does not know', { ...ok, type: 'brawl' }],
    ['no mode', { ...ok, type: undefined }],
    ['a number of players the mode does not take', { ...ok, type: 'two-headed-giant' }],
    ['a bonus this version does not know', { ...ok, setup: { ...ok.setup, bonuses: ['malus', 'scry-9'] } }],
    ['bonuses for another number of seats', { ...ok, setup: { ...ok.setup, bonuses: ['malus', null, 'mana'] } }],
    ['a poison limit that is not one', { ...ok, setup: { ...ok.setup, poisonLimit: 0 } }],
    ['commander damage that is not a way to count it', { ...ok, setup: { ...ok.setup, commanderDamage: 'all' } }],
    ['one player', { ...ok, setup: { startingLife: 40, commanders: [1] }, seats: SEATS.slice(0, 1) }],
    ['three commanders', { ...ok, setup: { startingLife: 40, commanders: [1, 3] } }],
    ['no starting life', { ...ok, setup: { commanders: [1, 1] } }],
    ['seats that do not match the setup', { ...ok, seats: SEATS }],
    ['a seat without a deck', { ...ok, seats: [SEATS[0], { player: 'players/b' }] }],
    ['a deck that is not a deck', { ...ok, seats: [SEATS[0], { player: 'players/b', deck: 'players/b' }] }],
    ['no word on Planechase', { ...ok, planechase: undefined }],
    ['an entry that is not one', { ...ok, timeline: [{ kind: 'life' }] }],
    ['no start time', { ...ok, startedAt: undefined }],
    ['winners that are not seated', { ...ok, ending: { ...ending, winners: [2] } }],
    ['an ending without a note', { ...ok, ending: { ...ending, note: undefined } }],
  ])('is not taken from %s', (_, saved) => {
    const text = typeof saved === 'string' ? saved : JSON.stringify(saved)
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: text }))).toBeNull()
  })

  it('takes a game that is right', () => {
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(ok) }))).toMatchObject({ type: 'duel', seats: SEATS.slice(0, 2), planechase: false, planes: null, schemes: null, startedAt: 1, ending: null })
  })

  // For each limit the last value taken and the first refused, so a limit can't move either way unnoticed.
  const life = (delta: number) => ({ ...ok, timeline: [{ kind: 'life', at: 0, seat: 0, delta }] })
  it.each([
    ['starting life', { ...ok, setup: { ...ok.setup, startingLife: 9999 } }, { ...ok, setup: { ...ok.setup, startingLife: 10000 } }],
    ['the poison limit', { ...ok, setup: { ...ok.setup, poisonLimit: 99 } }, { ...ok, setup: { ...ok.setup, poisonLimit: 100 } }],
    ['sides', { ...ok, setup: { ...ok.setup, sides: [0, 7] } }, { ...ok, setup: { ...ok.setup, sides: [0, 8] } }],
    ['an entry', life(-9999), life(-10000)],
    ['the turns at the end', { ...ok, ending: { ...ending, turns: 999 } }, { ...ok, ending: { ...ending, turns: 1000 } }],
    ['the winning move', { ...ok, ending: { ...ending, move: 'x'.repeat(200) } }, { ...ok, ending: { ...ending, move: 'x'.repeat(201) } }],
    ['the note', { ...ok, ending: { ...ending, note: 'x'.repeat(2000) } }, { ...ok, ending: { ...ending, note: 'x'.repeat(2001) } }],
  ])('takes %s up to its limit, and not beyond', (_, last, beyond) => {
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(last) }))).not.toBeNull()
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(beyond) }))).toBeNull()
  })

  it('keeps what the table decided at the end, typed text included', () => {
    const storage = fakeStorage()
    const over = { type: 'free-for-all' as const, running: played(), seats: SEATS, planechase: false, planes: null, schemes: null, startedAt: 5, ending: { ...ending, winners: [0, 2], moveType: null, note: 'Ünïcode, “quotes” and\nlines' } as never }
    saveRunningGame(over, storage)
    expect(loadRunningGame(storage)).toEqual(over)
  })

  it('keeps the planar deck with Planechase, and a game kept before there were decks still loads, without one', () => {
    const storage = fakeStorage()
    const cards = { a: { name: 'Alpha Plane', type: 'Plane — Somewhere' }, b: { name: 'Beta Plane', type: 'Plane — Elsewhere' } }
    const planes = planeswalk(roll(startDeck(['a', 'b'], cards), '1:0'), cards)
    saveRunningGame({ type: 'free-for-all', running: played(), seats: SEATS, planechase: true, planes, schemes: null, startedAt: 5, ending: null }, storage)
    expect(loadRunningGame(storage)!.planes).toEqual(planes)

    const { planes: _, ...old } = JSON.parse(storage.getItem(RUNNING_GAME_KEY)!)
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(old) }))).toMatchObject({ planechase: true, planes: null })
    const broken = { ...old, planes: { order: 'a' } }
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(broken) }))).toMatchObject({ planechase: true, planes: null })
  })

  it('does not fail when the phone refuses to store', () => {
    const refusing = { setItem: () => { throw new Error('full') } }
    expect(saveRunningGame({ type: 'free-for-all', running: played(), seats: SEATS, planechase: true, planes: null, schemes: null, startedAt: 5, ending: null }, refusing)).toBe(false)
  })
})

describe('the running game changed in another window', () => {
  it('is told for the running game and for storage cleared, and no more once the watch is stopped', () => {
    const target = new EventTarget()
    let told = 0
    const stop = watchRunningGame(() => told++, target)
    const changed = (key: string | null) => target.dispatchEvent(Object.assign(new Event('storage'), { key }))
    changed(RUNNING_GAME_KEY)
    changed(null)
    changed(LAST_TABLE_KEY)
    changed('deck-atlas-preferences')
    expect(told).toBe(2)
    stop()
    changed(RUNNING_GAME_KEY)
    expect(told).toBe(2)
  })
})

describe('the last table', () => {
  const table = { seats: SEATS, type: 'free-for-all' as const, startingLife: 30, planechase: true }

  it('comes back as it was saved', () => {
    const storage = fakeStorage()
    expect(loadLastTable(storage)).toBeNull()
    expect(saveLastTable(table, storage)).toBe(true)
    expect(loadLastTable(storage)).toEqual(table)
  })

  it('takes a table kept before there were types as a duel with two seats, and a free-for-all with more', () => {
    const { type: _, ...old } = table
    const kept = (seats: typeof SEATS) => loadLastTable(fakeStorage({ [LAST_TABLE_KEY]: JSON.stringify({ version: 1, ...old, seats }) }))
    expect(kept(SEATS.slice(0, 2))?.type).toBe('duel')
    expect(kept(SEATS)?.type).toBe('free-for-all')
  })

  it.each([
    ['text that is not JSON', 'oops'],
    ['one seat', { version: 1, ...table, seats: SEATS.slice(0, 1) }],
    ['seven seats', { version: 1, ...table, seats: [...SEATS, ...SEATS, ...SEATS] }],
    ['a seat with no deck', { version: 1, ...table, seats: [SEATS[0], SEATS[1], { player: 'players/c' }] }],
    ['no starting life', { version: 1, ...table, startingLife: 0 }],
    ['another version', { version: 2, ...table }],
  ])('is not taken from %s', (_, saved) => {
    const text = typeof saved === 'string' ? saved : JSON.stringify(saved)
    expect(loadLastTable(fakeStorage({ [LAST_TABLE_KEY]: text }))).toBeNull()
  })
})
