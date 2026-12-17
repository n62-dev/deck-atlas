/**
 * The app's one curve for motion (E3, Norman 2026-12-17, mockups/easing-where.html): a raised cosine that runs a little past the end, at
 * 80 % of the time, and settles back on half a cosine. How far past is the overshoot, one of four steps; which motion takes which is the
 * rule in docs/battlefield-design.md ("Easing: E3 with a settle per motion (et-22)"). Styles use `var(--settle-2)` to `var(--settle-8)`,
 * set on <html> at the start; script animations call `settle`. Browsers without `linear()` (before Chrome 113, Safari 17.2) get the
 * plain raised cosine instead, as an invalid curve in a custom property would leave no transition at all.
 */

/** The steps, in percent past the end: never less than 2, never more than 8 (Norman). */
export const STEPS = [2, 4, 6, 8] as const
export type Overshoot = (typeof STEPS)[number]

/** The plain raised cosine, (1 − cos πt) / 2, where `linear()` is missing. */
export const FALLBACK = 'cubic-bezier(0.37, 0, 0.63, 1)'

/** Where the curve is at `t` (0 to 1): up to 1 + overshoot at 0.8 on a raised cosine, then back to 1 on half a cosine. */
export function settleAt(t: number, overshoot: number): number {
  const past = overshoot / 100
  if (t <= 0.8) return ((1 + past) * (1 - Math.cos((Math.PI * t) / 0.8))) / 2
  return 1 + (past * (1 + Math.cos((Math.PI * (t - 0.8)) / 0.2))) / 2
}

/** The curve as CSS `linear()`, a point every 5 % of the time: at most about 0.3 % off the exact curve. */
export function linearCurve(overshoot: number): string {
  const points = Array.from({ length: 21 }, (_, i) => `${+settleAt(i / 20, overshoot).toFixed(4)} ${i * 5}%`)
  return `linear(${points.join(', ')})`
}

const hasLinear = () => typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', 'linear(0, 1)')

/** The curve with `overshoot` for an animation started in script (element.animate). */
export const settle = (overshoot: Overshoot): string => (hasLinear() ? linearCurve(overshoot) : FALLBACK)

/** Sets --settle-2 to --settle-8 on `root`, for the styles. */
export function setSettles(root: HTMLElement): void {
  for (const step of STEPS) root.style.setProperty(`--settle-${step}`, settle(step))
}
