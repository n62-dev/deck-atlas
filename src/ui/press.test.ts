import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HOLD_DELAY, HOLD_INTERVAL, PressTracker } from './press'

describe('PressTracker', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('counts overlapping taps once each and leaves nothing running', () => {
    const tracker = new PressTracker()
    const tap = vi.fn()
    const hold = vi.fn()
    tracker.start(1, tap, hold)
    tracker.start(2, tap, hold)
    tracker.end(2)
    tracker.end(1)
    vi.advanceTimersByTime(10_000)
    expect(tap).toHaveBeenCalledTimes(2)
    expect(hold).not.toHaveBeenCalled()
  })

  it('repeats while held, stops on release and does not add a tap', () => {
    const tracker = new PressTracker()
    const tap = vi.fn()
    const hold = vi.fn()
    tracker.start(1, tap, hold)
    vi.advanceTimersByTime(HOLD_DELAY + HOLD_INTERVAL * 2)
    tracker.end(1)
    vi.advanceTimersByTime(10_000)
    expect(hold).toHaveBeenCalledTimes(3)
    expect(tap).not.toHaveBeenCalled()
  })

  it('holds only once when it should not repeat, and still adds no tap', () => {
    const tracker = new PressTracker()
    const tap = vi.fn()
    const hold = vi.fn()
    tracker.start(1, tap, hold, false)
    vi.advanceTimersByTime(HOLD_DELAY + HOLD_INTERVAL * 5)
    tracker.end(1)
    expect(hold).toHaveBeenCalledTimes(1)
    expect(tap).not.toHaveBeenCalled()
  })

  it('does nothing after sliding off or when everything is cancelled', () => {
    const tracker = new PressTracker()
    const tap = vi.fn()
    const hold = vi.fn()
    tracker.start(1, tap, hold)
    tracker.cancel(1)
    tracker.end(1)
    tracker.start(2, tap, hold)
    tracker.cancelAll()
    vi.advanceTimersByTime(10_000)
    expect(tap).not.toHaveBeenCalled()
    expect(hold).not.toHaveBeenCalled()
  })

  it('is only a tap, however long, when there is no hold', () => {
    const tracker = new PressTracker()
    const tap = vi.fn()
    tracker.start(1, tap)
    vi.advanceTimersByTime(10_000)
    expect(tap).not.toHaveBeenCalled()
    tracker.end(1)
    expect(tap).toHaveBeenCalledTimes(1)
  })

  it('knows whether a finger is down', () => {
    const tracker = new PressTracker()
    tracker.start(1, vi.fn(), vi.fn())
    tracker.start(2, vi.fn())
    expect(tracker.pressing).toBe(true)
    tracker.end(1)
    expect(tracker.pressing).toBe(true)
    tracker.cancel(2)
    expect(tracker.pressing).toBe(false)
  })
})
