import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { begin, change } from '../core/running'
import { clearRunningGame, keyOf, loadRunningGame, RUNNING_GAME_KEY, savedAt, saveRunningGame, type SavedGame } from './running-game'
import { endRunningGame, forgetCopy, keepRunningGame, takeNewerCopy } from './table-copy'
import { fakeStorage } from './test-phones'

const SEATS = ['a', 'b', 'c'].map(id => ({ player: `players/${id}`, deck: `decks/${id}` }))
/** A game with this many life changes. */
function game(changes: number): SavedGame {
  let running = begin({ startingLife: 40, commanders: [1, 1, 1] })
  for (let at = 1; at <= changes; at++) running = change(running, { kind: 'life', seat: 0, delta: -1, at })
  return { type: 'free-for-all', running, seats: SEATS, planechase: false, planes: null, schemes: null, startedAt: 5, ending: null }
}
const key = keyOf(RUNNING_GAME_KEY)
const life = () => loadRunningGame()?.running.table.seats[0].life

beforeEach(() => void vi.stubGlobal('localStorage', fakeStorage()))
afterEach(async () => {
  await forgetCopy()
  vi.unstubAllGlobals()
})

it('brings back the changes that localStorage lost', async () => {
  await keepRunningGame(game(1))
  const early = localStorage.getItem(key)!
  await keepRunningGame(game(4))
  expect(await takeNewerCopy()).toBe(false)
  localStorage.setItem(key, early)
  expect(life()).toBe(39)
  expect(await takeNewerCopy()).toBe(true)
  expect(life()).toBe(36)
})

it('brings back a game that localStorage never got to the disk', async () => {
  await keepRunningGame(game(2))
  localStorage.removeItem(key)
  expect(await takeNewerCopy()).toBe(true)
  expect(life()).toBe(38)
})

it('lets a finished game go that localStorage still has, and then a new one is kept as ever', async () => {
  await keepRunningGame(game(2))
  const over = localStorage.getItem(key)!
  await endRunningGame()
  expect(await takeNewerCopy()).toBe(false)
  localStorage.setItem(key, over)
  expect(await takeNewerCopy()).toBe(true)
  expect(localStorage.getItem(key)).toBeNull()
  await keepRunningGame(game(3))
  expect(await takeNewerCopy()).toBe(false)
  expect(life()).toBe(37)
})

it('the same game again writes nothing, so two windows don’t answer each other for ever', async () => {
  await keepRunningGame(game(2))
  const at = savedAt()
  await keepRunningGame(game(2))
  expect(savedAt()).toBe(at)
})

it('of two changes the later one counts, also after the clock was set back', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 })
  await keepRunningGame(game(1))
  const early = localStorage.getItem(key)!
  vi.setSystemTime(1000)
  await keepRunningGame(game(5))
  vi.useRealTimers()
  localStorage.setItem(key, early)
  expect(await takeNewerCopy()).toBe(true)
  expect(life()).toBe(35)
})

it('leaves a game without a time, kept by an older version, as it is', async () => {
  await keepRunningGame(game(4))
  const { at: _, ...old } = JSON.parse((saveRunningGame(game(1)), localStorage.getItem(key)!)) as Record<string, unknown>
  localStorage.setItem(key, JSON.stringify(old))
  expect(await takeNewerCopy()).toBe(false)
  expect(life()).toBe(39)
})

it('without a copy, or once the group is left, nothing changes', async () => {
  expect(await takeNewerCopy()).toBe(false)
  await keepRunningGame(game(1))
  clearRunningGame()
  await forgetCopy()
  expect(await takeNewerCopy()).toBe(false)
  expect(life()).toBeUndefined()
})
