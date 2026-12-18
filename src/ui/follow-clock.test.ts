import { afterEach, describe, expect, it, vi } from 'vitest'
import { followClock } from './follow-clock'

/** An animation as the element gives it: its timing, and where it stands. */
const animation = (duration: number, iterations: number) => ({ currentTime: 5, effect: { getComputedTiming: () => ({ duration, iterations }) } })

function fakeDocument() {
  const listeners = new Set<() => void>()
  const doc = {
    visibilityState: 'visible',
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  vi.stubGlobal('document', doc)
  return { doc, wake: () => listeners.forEach(listener => listener()), listeners }
}

afterEach(() => vi.unstubAllGlobals())

describe('followClock', () => {
  it('sets each ring that turns for ever where the clock says, and leaves a flight alone', () => {
    fakeDocument()
    const gear = animation(80_000, Infinity)
    const orbit = animation(600_000, Infinity)
    const flight = animation(400, 1)
    const element = { getAnimations: () => [gear, orbit, flight] } as unknown as Element
    followClock(element, () => 1_000_000 * 60_000 + 20_000)
    expect(gear.currentTime).toBe(20_000) // a quarter of 80 seconds
    expect(orbit.currentTime).toBe(20_000)
    expect(flight.currentTime).toBe(5)
  })

  it('sets them again when the phone wakes, until the element is gone', () => {
    const { doc, wake, listeners } = fakeDocument()
    const gear = animation(80_000, Infinity)
    let time = 10_000
    const stop = followClock({ getAnimations: () => [gear] } as unknown as Element, () => time)
    time = 100_000
    doc.visibilityState = 'hidden'
    wake()
    expect(gear.currentTime).toBe(10_000)
    doc.visibilityState = 'visible'
    wake()
    expect(gear.currentTime).toBe(20_000)
    stop()
    expect(listeners.size).toBe(0)
  })
})
