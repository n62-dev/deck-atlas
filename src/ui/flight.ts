import type { Area } from './areas'

/**
 * A portal's orb flies down and becomes the way back, and flies back up on the way home (mockups/device-family.js). Home and the way back
 * are different screens, so the one that is left says where the orb was, and the one that opens lets its own orb fly in from there.
 */

interface Flight {
  to: 'way-back' | 'home'
  area: Area
  from: DOMRect
  at: number
}

let waiting: Flight | null = null

/** The orb of `area` leaves from `from`, towards the way back or home. */
export function takeOff(to: Flight['to'], area: Area, from: Element): void {
  waiting = { to, area, from: from.getBoundingClientRect(), at: performance.now() }
}

/** Where the orb that lands here comes from, once: none if nothing flew here just now. */
export function land(to: Flight['to']): { area: Area; from: DOMRect } | null {
  const flight = waiting
  if (flight?.to !== to) return null
  waiting = null
  return performance.now() - flight.at < 1000 ? flight : null
}

/**
 * Lets `orb` fly from `from` to where it is: along a curve, `lift` px up in the middle, growing or shrinking on the way, its rings turning
 * on. Nothing moves with Reduce motion.
 */
export function flyIn(orb: HTMLElement, from: DOMRect, lift: number): Promise<unknown> {
  if (document.documentElement.hasAttribute('data-reduce-motion')) return Promise.resolve()
  const to = orb.getBoundingClientRect()
  const [dx, dy] = [from.x + from.width / 2 - (to.x + to.width / 2), from.y + from.height / 2 - (to.y + to.height / 2)]
  const s = from.width / to.width
  const at = (t: number, lifted: number) => ({ transform: `translate(${dx * (1 - t)}px, ${dy * (1 - t) - lifted}px) scale(${s + (1 - s) * t})` })
  orb.querySelector('.gear')?.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${dy < 0 ? -240 : 240}deg)` }], { duration: 1120, easing: 'cubic-bezier(.12,.7,.2,1)' })
  return orb.animate([at(0, 0), { ...at(0.5, lift), offset: 0.5 }, at(1, 0)], { duration: 620, easing: 'cubic-bezier(.35,.1,.25,1)' }).finished.catch(() => {})
}
