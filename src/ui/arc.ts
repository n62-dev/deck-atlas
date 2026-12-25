/** A piece of a circle of radius `r` round the middle, clockwise from `from` to `to` degrees, 0 at the top, as an SVG path. */
export function arc(r: number, from: number, to: number): string {
  const at = (degrees: number) => [r * Math.sin((degrees * Math.PI) / 180), -r * Math.cos((degrees * Math.PI) / 180)].map(v => v.toFixed(2)).join(' ')
  return `M${at(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)}`
}
