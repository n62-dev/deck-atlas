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
    expect(saveRunningGame({ running: before, seats: SEATS, planechase: true }, storage)).toBe(true)

    const reloaded = loadRunningGame(storage)
    expect(reloaded).toEqual({ running: before, seats: SEATS, planechase: true })
    expect(reloaded!.running.table).toMatchObject({ markers: { monarch: 1 }, sky: 'night' })
    expect(reloaded!.running.table.seats[2]).toMatchObject({ counters: { treasure: 3 }, ascend: true })
    expect(undo(undo(undo(undo(undo(undo(reloaded!.running)))))).table.seats[0].poison).toBe(0)
    expect(undo(reloaded!.running).timeline).toHaveLength(before.timeline.length - 1)
  })

  it('is gone once cleared, and when there never was one', () => {
    const storage = fakeStorage()
    expect(loadRunningGame(storage)).toBeNull()
    saveRunningGame({ running: played(), seats: SEATS, planechase: true }, storage)
    clearRunningGame(storage)
    expect(loadRunningGame(storage)).toBeNull()
  })

  const ok = { version: 2, setup: { startingLife: 40, commanders: [1, 1] }, seats: SEATS.slice(0, 2), planechase: false, timeline: [] }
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
  ])('is not taken from %s', (_, saved) => {
    const text = typeof saved === 'string' ? saved : JSON.stringify(saved)
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: text }))).toBeNull()
  })

  it('takes a game that is right', () => {
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: JSON.stringify(ok) }))).toMatchObject({ seats: SEATS.slice(0, 2), planechase: false })
  })

  it('does not fail when the phone refuses to store', () => {
    const refusing = { setItem: () => { throw new Error('full') } }
    expect(saveRunningGame({ running: played(), seats: SEATS, planechase: true }, refusing)).toBe(false)
  })
})

describe('the last table', () => {
  const table = { seats: SEATS, startingLife: 30, planechase: true }

  it('comes back as it was saved', () => {
    const storage = fakeStorage()
    expect(loadLastTable(storage)).toBeNull()
    expect(saveLastTable(table, storage)).toBe(true)
    expect(loadLastTable(storage)).toEqual(table)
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
