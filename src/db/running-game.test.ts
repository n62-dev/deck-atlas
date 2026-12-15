import { describe, expect, it } from 'vitest'
import { begin, change, undo } from '../core/running'
import { clearRunningGame, loadRunningGame, RUNNING_GAME_KEY, saveRunningGame } from './running-game'

function fakeStorage(items: Record<string, string> = {}) {
  return {
    items,
    getItem: (key: string) => items[key] ?? null,
    setItem: (key: string, value: string) => { items[key] = value },
    removeItem: (key: string) => { delete items[key] },
  }
}

const NAMES = ['Wren', 'Tobin', 'Odette']

function played() {
  let running = begin({ startingLife: 40, commanders: [1, 2, 1] })
  const entries = [
    { kind: 'first', seat: 1, direction: 'clockwise' },
    { kind: 'life', seat: 0, delta: -7 },
    { kind: 'commander-damage', seat: 2, from: 1, commander: 1, delta: 6 },
    { kind: 'next-turn' },
    { kind: 'poison', seat: 0, delta: 10 },
    { kind: 'still-in', seat: 0 },
  ] as const
  entries.forEach((entry, at) => { running = change(running, { ...entry, at }) })
  return running
}

describe('the running game on this phone', () => {
  it('comes back after a reload with everything it had, and can be undone', () => {
    const storage = fakeStorage()
    const before = played()
    expect(saveRunningGame({ running: before, names: NAMES }, storage)).toBe(true)

    const reloaded = loadRunningGame(storage)
    expect(reloaded).toEqual({ running: before, names: NAMES })
    expect(undo(undo(reloaded!.running)).table.seats[0].poison).toBe(0)
    expect(undo(reloaded!.running).timeline).toHaveLength(before.timeline.length - 1)
  })

  it('is gone once cleared, and when there never was one', () => {
    const storage = fakeStorage()
    expect(loadRunningGame(storage)).toBeNull()
    saveRunningGame({ running: played(), names: NAMES }, storage)
    clearRunningGame(storage)
    expect(loadRunningGame(storage)).toBeNull()
  })

  it.each([
    ['text that is not JSON', 'oops'],
    ['another version', JSON.stringify({ version: 2, setup: { startingLife: 40, commanders: [1, 1] }, timeline: [] })],
    ['one player', JSON.stringify({ version: 1, setup: { startingLife: 40, commanders: [1] }, timeline: [] })],
    ['three commanders', JSON.stringify({ version: 1, setup: { startingLife: 40, commanders: [1, 3] }, timeline: [] })],
    ['no starting life', JSON.stringify({ version: 1, setup: { commanders: [1, 1] }, timeline: [] })],
    ['names that do not match the seats', JSON.stringify({ version: 1, setup: { startingLife: 40, commanders: [1, 1] }, names: ['A'], timeline: [] })],
    ['an entry that is not one', JSON.stringify({ version: 1, setup: { startingLife: 40, commanders: [1, 1] }, names: ['A', 'B'], timeline: [{ kind: 'life' }] })],
  ])('is not taken from %s', (_, text) => {
    expect(loadRunningGame(fakeStorage({ [RUNNING_GAME_KEY]: text }))).toBeNull()
  })

  it('does not fail when the phone refuses to store', () => {
    const refusing = { setItem: () => { throw new Error('full') } }
    expect(saveRunningGame({ running: played(), names: NAMES }, refusing)).toBe(false)
  })
})
