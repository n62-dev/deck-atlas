/** How long a finger must stay down before it counts as a hold. */
export const HOLD_DELAY = 450
/** How often a hold repeats. */
export const HOLD_INTERVAL = 150

interface Press {
  onTap: () => void
  timeout?: ReturnType<typeof setTimeout>
  interval?: ReturnType<typeof setInterval>
  held: boolean
}

/**
 * Tells taps from holds, separately for every finger (pointer id).
 * Each finger owns its timers, so overlapping taps can never leave a repeat running.
 */
export class PressTracker {
  private presses = new Map<number, Press>()

  /** `onHold` is called again and again while held, unless `repeat` is false: then once. */
  start(pointerId: number, onTap: () => void, onHold?: () => void, repeat = true): void {
    this.cancel(pointerId)
    const press: Press = { onTap, held: false }
    if (onHold) {
      press.timeout = setTimeout(() => {
        press.held = true
        onHold()
        if (repeat) press.interval = setInterval(onHold, HOLD_INTERVAL)
      }, HOLD_DELAY)
    }
    this.presses.set(pointerId, press)
  }

  /** The finger was lifted on the button: a tap, unless it was already a hold. */
  end(pointerId: number): void {
    const press = this.presses.get(pointerId)
    this.cancel(pointerId)
    if (press && !press.held) press.onTap()
  }

  /** The finger slid off, or the browser took over the gesture: nothing (more) happens. */
  cancel(pointerId: number): void {
    const press = this.presses.get(pointerId)
    if (!press) return
    clearTimeout(press.timeout)
    clearInterval(press.interval)
    this.presses.delete(pointerId)
  }

  /** A finger is down on one of the buttons. */
  get pressing(): boolean {
    return this.presses.size > 0
  }

  cancelAll(): void {
    for (const pointerId of [...this.presses.keys()]) this.cancel(pointerId)
  }
}
