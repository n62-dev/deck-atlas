import { describe, expect, it } from 'vitest'
import { begin, change, undo } from '../core/running'
import {
  clearRunningGame, LAST_TABLE_KEY, loadLastTable, loadRunningGame, RUNNING_GAME_KEY, saveLastTable, saveRunningGame,
} from './running-game'

function fakeStorage(items: Record<string, string> = {}) {
  return {
    items,
    getItem: (key: string) => items[key] ?? null,
    setItem: (key: string, value: string) => { items[key] = value },
    removeItem: (key: string) => { delete items[key] },
  }
}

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
    { kind: 'day-night', to: 'night' },
  ] as const
  entries.forEach((entry, at) => { running = change(running, { ...entry, at }) })
  return running
}

describe('the running game on this phone', () => {
  it('comes back after a reload with everything it had, and can be undone', () => {
    const storage = fakeStorage()
    const before = played()
    expect(saveRunningGame({ running: before, seats: SEATS, planechase: true, startedAt: 5, ending: null }, storage)).toBe(true)

    const reloaded = loadRunningGame(storage)
    expect(reloaded).toEqual({ running: before, seats: SEATS, planechase: true, startedAt: 5, ending: null })
    expect(reloaded!.running.table).toMatchObject({ markers: { monarch: 1 }, sky: 'night' })
    expect(reloaded!.running.table.seats[2]).toMatchObject({ counters: { treasure: 3 }, ascend: true })
    expect(undo(undo(undo(undo(undo(undo(reloaded!.running)))))).table.seats[0].poison).toBe(0)
    expect(undo(reloaded!.running).timeline).toHaveLength(before.timeline.length - 1)
  })

  it('keeps whether turn order balance was on, and takes a game kept before it as one without', () => {
    const storage = fakeStorage()
    let running = begin({ startingLife: 40, commanders: [1, 1, 1, 1], turnOrderBalance: true })
    running = change(running, { kind: 'first', seat: 0, direction: 'clockwise', at: 1 })
    running = change(running, { kind: 'scry', seat: 2, at: 2 })
    saveRunningGame({ running, seats: [...SEATS, SEATS[0]], planechase: false, startedAt: 5, ending: null }, storage)
    const reloaded = loadRunningGame(storage)!
    expect(reloaded.running.setup.turnOrderBalance).toBe(true)
    expect(reloaded.running.table.used.scry).toBe(true)

    const old = { version: 3, setup: { startingLife: 40, commanders: [1, 1] }, seats: SEATS.slice(0, 2), planechase: false, timeline: [], startedAt: 1, ending: null }
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(old) }))!.running.table.balance).toBe(false)
    const odd = { ...old, setup: { ...old.setup, turnOrderBalance: 'yes' } }
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(odd) }))).toBeNull()
  })

  it('keeps the teams of Two-Headed Giant, and refuses sides that do not fit the table', () => {
    const storage = fakeStorage()
    let running = begin({ startingLife: 60, commanders: [1, 1, 1, 1], turnOrderBalance: false, sides: [0, 1, 1, 0] })
    running = change(running, { kind: 'first', seat: 1, direction: 'clockwise', at: 1 })
    running = change(running, { kind: 'life', seat: 0, delta: -5, at: 2 })
    saveRunningGame({ running, seats: [...SEATS, SEATS[0]], planechase: false, startedAt: 5, ending: null }, storage)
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
    saveRunningGame({ running: played(), seats: SEATS, planechase: true, startedAt: 5, ending: null }, storage)
    clearRunningGame(storage)
    expect(loadRunningGame(storage)).toBeNull()
  })

  const ending = { winners: [1], byTable: true, endedAt: 9, turns: 4, move: 'Ten Shocks', moveType: 'combo', note: 'Close one' }
  const ok = { version: 3, setup: { startingLife: 40, commanders: [1, 1] }, seats: SEATS.slice(0, 2), planechase: false, timeline: [], startedAt: 1, ending: null }
  it.each([
    ['text that is not JSON', 'oops'],
    ['another version', { ...ok, version: 1 }],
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
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(ok) }))).toMatchObject({ seats: SEATS.slice(0, 2), planechase: false, startedAt: 1, ending: null })
  })

  it('keeps what the table decided at the end, typed text included', () => {
    const storage = fakeStorage()
    const over = { running: played(), seats: SEATS, planechase: false, startedAt: 5, ending: { ...ending, winners: [0, 2], moveType: null, note: 'Ünïcode, “quotes” and\nlines' } as never }
    saveRunningGame(over, storage)
    expect(loadRunningGame(storage)).toEqual(over)
  })

  it('does not fail when the phone refuses to store', () => {
    const refusing = { setItem: () => { throw new Error('full') } }
    expect(saveRunningGame({ running: played(), seats: SEATS, planechase: true, startedAt: 5, ending: null }, refusing)).toBe(false)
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
