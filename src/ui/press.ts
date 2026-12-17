/** How long a finger stays down before it counts as a hold, and how often a hold that repeats does it again, in ms. */
export interface HoldTiming {
  delay: number
  interval: number
}

/** A hold that opens something (the table's numbers, day and night), and the deck style's − and +: about six steps a second. */
export const QUICK_HOLD: HoldTiming = { delay: 450, interval: 150 }

/**
 * Holding − or + on the table, for life and in the player window's correction: 5 a step. Slow enough that people at the table can react and
 * let go in time (Norman, 2026-12-16; it was 150 ms, far too fast). Tune it here.
 */
export const COUNT_HOLD: HoldTiming = { delay: 500, interval: 600 }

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

  private timing: HoldTiming

  constructor(timing: HoldTiming = QUICK_HOLD) {
    this.timing = timing
  }

  /** `onHold` is called again and again while held, unless `repeat` is false: then once. */
  start(pointerId: number, onTap: () => void, onHold?: () => void, repeat = true): void {
    this.cancel(pointerId)
    const press: Press = { onTap, held: false }
    if (onHold) {
      press.timeout = setTimeout(() => {
        press.held = true
        onHold()
        if (repeat) press.interval = setInterval(onHold, this.timing.interval)
      }, this.timing.delay)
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

/**
 * After a tap a phone's browser sends a click, aimed at what lies under the finger by then. A button that acts as the finger lifts, and
 * brings up something else there, calls this first: that click then opens nothing (a portal flying home past the finger, a seat of the
 * start screen). The next finger down ends it, in case no click comes, as when another finger was down. Keys' clicks go through.
 */
export function swallowClick(): void {
  const swallow = (click: MouseEvent) => {
    if (click.detail === 0) return
    click.stopPropagation()
    click.preventDefault()
    done()
  }
  const done = () => {
    removeEventListener('click', swallow, true)
    removeEventListener('pointerdown', done, true)
  }
  addEventListener('click', swallow, true)
  addEventListener('pointerdown', done, true)
}
