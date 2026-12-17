import { afterEach, expect, it, vi } from 'vitest'
import { fakeStorage } from '../db/test-phones'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('keeps the newest lines, each with the time to the millisecond', async () => {
  vi.stubGlobal('localStorage', fakeStorage())
  const { KEEP, note, readLog } = await import('./log')
  for (let i = 0; i < KEEP + 20; i++) note('phones', i)
  const lines = readLog()
  expect(lines).toHaveLength(KEEP)
  expect(lines[0]).toMatch(/^\d\d:\d\d:\d\d\.\d{3} phones 20$/)
  expect(lines.at(-1)).toMatch(/ phones 519$/)
})

it('is still there after a reload, and Clear empties it', async () => {
  const storage = fakeStorage()
  vi.stubGlobal('localStorage', storage)
  ;(await import('./log')).note('join')
  vi.resetModules()
  const reloaded = await import('./log')
  expect(reloaded.readLog()).toEqual([expect.stringMatching(/ join$/)])
  reloaded.clearLog()
  expect(reloaded.readLog()).toEqual([])
})

it('names an error by its kind, never by its message', async () => {
  const { kindOf } = await import('./log')
  expect(kindOf({ code: 'relay-failed', message: 'room 3f2a' })).toBe('relay-failed')
  expect(kindOf(Object.assign(new Error('to 192.168.43.1'), { kind: 'disconnected' }))).toBe('disconnected')
  expect(kindOf(new TypeError('room 3f2a'))).toBe('TypeError')
  expect(kindOf(undefined)).toBe('unknown')
})
