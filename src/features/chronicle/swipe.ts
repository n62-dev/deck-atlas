import { swallowClick } from '../../ui/press'

/** A move this long, in px, decides its direction. */
const DECIDE = 10

/** Once the finger has moved DECIDE px: sideways if more across than down, else it scrolls (vertical wins a tie). Undecided before. */
export function directionOf(dx: number, dy: number): 'sideways' | 'scroll' | null {
  if (Math.hypot(dx, dy) < DECIDE) return null
  return Math.abs(dx) > Math.abs(dy) ? 'sideways' : 'scroll'
}

/**
 * Where a swipe lands when the finger lifts after `dx` px in `ms`: the next view (1, finger went left), the one before (-1), or back (0).
 * A quarter of the width, or a quick flick.
 */
export function stepOf(dx: number, width: number, ms: number): -1 | 0 | 1 {
  const far = Math.abs(dx) > width / 4 || (Math.abs(dx) > 30 && ms < 250)
  return !far ? 0 : dx < 0 ? 1 : -1
}

interface Swipe {
  /** What follows the finger. */
  moved: () => HTMLElement | undefined
  /** Whether there is a view that way. */
  can: (step: -1 | 1) => boolean
  go: (step: -1 | 1) => void
}

/**
 * A sideways swipe between views, like a photo gallery (et-48): what `moved` returns follows the finger, then slides out and the next view
 * slides in, or it snaps back. Past the ends it gives way only a little. Fingers only, not a mouse. A mostly vertical move scrolls (the
 * node has `touch-action: pan-y`, so the browser takes it and cancels the swipe); so does one on a row that scrolls sideways itself. A second
 * finger cancels it. With Reduce motion nothing slides, the view only changes. Use as `use:swipe={...}`.
 */
export function swipe(node: HTMLElement, options: Swipe): { update: (next: Swipe) => void; destroy: () => void } {
  let start: { id: number; x: number; y: number; at: number; sideways: boolean | null } | null = null
  let busy = false
  /** How far `moved` stands from its place, in px. */
  let offset = 0
  const still = () => document.documentElement.hasAttribute('data-reduce-motion')
  const slide = (element: HTMLElement, from: number, to: number, duration: number) =>
    element.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration, easing: 'ease-out' }).finished

  /** Lets go: lands on the next view or snaps back. */
  async function end(dx: number, ms: number) {
    const moved = options.moved()
    const step = stepOf(dx, node.clientWidth, ms)
    const shown = offset
    offset = 0
    if (moved) moved.style.transform = ''
    if (!moved || still()) return void (step && options.can(step) && options.go(step))
    busy = true
    if (step && options.can(step)) {
      await slide(moved, shown, -step * node.clientWidth, 120)
      options.go(step)
      await slide(moved, step * node.clientWidth, 0, 180)
    } else if (shown) await slide(moved, shown, 0, 180)
    busy = false
  }

  function pointerdown(event: PointerEvent) {
    // A second finger: the first finger of a touch is the primary one.
    if (!event.isPrimary) {
      if (start?.sideways) void end(0, Infinity)
      start = null
      return
    }
    const target = event.target as Element
    if (busy || event.pointerType === 'mouse' || target.closest('[role="presentation"], [role="dialog"]')) return
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, sideways: null }
  }

  function pointermove(event: PointerEvent) {
    if (event.pointerId !== start?.id || start.sideways === false) return
    const dx = event.clientX - start.x
    if (start.sideways === null) {
      const direction = directionOf(dx, event.clientY - start.y)
      if (!direction) return
      start.sideways = direction === 'sideways'
      if (!start.sideways) return
      // Buttons under the finger (the "?") see it leave and don't press.
      node.setPointerCapture(event.pointerId)
    }
    const moved = options.moved()
    if (!moved || still()) return
    offset = options.can(dx < 0 ? 1 : -1) ? dx : dx / 4
    moved.style.transform = `translateX(${offset}px)`
  }

  function pointerup(event: PointerEvent) {
    if (event.pointerId !== start?.id) return
    const { x, at, sideways } = start
    start = null
    if (!sideways) return
    // The browser's click after the finger lifts opens nothing under it.
    swallowClick()
    void end(event.clientX - x, event.timeStamp - at)
  }

  function pointercancel(event: PointerEvent) {
    if (event.pointerId !== start?.id) return
    if (start.sideways) void end(0, Infinity)
    start = null
  }

  const listeners = { pointerdown, pointermove, pointerup, pointercancel }
  for (const [type, listener] of Object.entries(listeners)) node.addEventListener(type, listener as EventListener)
  return {
    update: next => (options = next),
    destroy: () => {
      for (const [type, listener] of Object.entries(listeners)) node.removeEventListener(type, listener as EventListener)
    },
  }
}
