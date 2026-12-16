/**
 * The outline of the slim atlas device: the big button of a table of 5 or 6, an upright bar with rounded corners, and the lines drawn
 * round it. Everything is measured from the bar's middle, x to the right and y down. `w` and `h` are half the bar's width and height.
 */

/** The bar's corners, as a share of half its width. */
const ROUND = 0.7

/** A line round the bar, `out` pixels outside it, with corners of the same share of its own width. */
function outline(w: number, h: number, out: number) {
  const r = (w + out) * ROUND
  return { r, kx: w + out - r, ky: h + out - r }
}

/** That line as an SVG path, clockwise from the middle of its top edge. */
export function outlinePath(w: number, h: number, out: number): string {
  const { r, kx, ky } = outline(w, h, out)
  const corner = (x: number, y: number) => `A${r} ${r} 0 0 1 ${x} ${y}`
  return `M0 ${-ky - r}H${kx}${corner(kx + r, -ky)}V${ky}${corner(kx, ky + r)}H${-kx}${corner(-kx - r, ky)}V${-ky}${corner(-kx, -ky - r)}Z`
}

/** How far round that line its nearest point to (x, y) lies, as a share of the whole way from the top: 0 to 1. (x, y) is outside the bar. */
export function shareNearest(x: number, y: number, w: number, h: number, out: number): number {
  const { r, kx, ky } = outline(w, h, out)
  const [cx, cy] = [Math.max(-kx, Math.min(kx, x)), Math.max(-ky, Math.min(ky, y))]
  const away = Math.hypot(x - cx, y - cy) || 1
  // The four quarters are mirror images of the top right one, so the point is found there, with y up.
  const [px, py] = [Math.abs(cx + (r * (x - cx)) / away), Math.abs(cy + (r * (y - cy)) / away)]
  const quarter = kx + (Math.PI / 2) * r + ky
  const along = px <= kx ? px : py <= ky ? quarter - py : kx + r * Math.atan2(px - kx, py - ky)
  const whole = 4 * quarter
  if (x >= 0) return (y <= 0 ? along : 2 * quarter - along) / whole
  return (y > 0 ? 2 * quarter + along : whole - along) / whole
}

/** From `from` to the share `to` the short way round. `from` counts on over the top, so an arc that follows it never jumps back. */
export function shortWay(from: number, to: number): number {
  const step = (((to - from + 0.5) % 1) + 1) % 1
  return from + step - 0.5
}
