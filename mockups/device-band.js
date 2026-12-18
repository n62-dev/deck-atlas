/*
 * Device band mockup (et-47): the atlas device of src/ui/Device.svelte, drawn in -100 to 100, with five looks for its outer band (the ring
 * between the groove at 80 and the rim at 100). Every look is one path or a few, in the colour of today's ticks. The rings turn once in
 * 80 seconds, anticlockwise, where the clock says (as follow-clock.ts does).
 */

const INNER = 81.5 // just outside the dark groove (r 80, 1.2 wide)
const OUTER = 96.5 // where today's ticks end; the rim is at 100
const BLADE = 83 // the blades start a little further out, clear of the grooves
const TICKS = [20, 75, 122.5, 160, 200, 237.5, 285, 340]

const at = (r, deg) => {
  const a = (deg * Math.PI) / 180
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`
}
const line = points => 'M' + points.map(([r, deg]) => at(r, deg)).join('L')

/** Idea 1: a star with curved, hollow sides (the higher `hollow`, the more they bow in); `points` tips touch the outer circle, the dips between them touch the inner one. */
function star(points, hollow) {
  const out = []
  const step = 360 / points
  for (let deg = 0; deg <= 360; deg += 0.5) {
    const u = Math.abs(((deg / step) % 1) * 2 - 1) // 1 at a tip, 0 in a dip
    out.push([INNER + (OUTER - INNER) * u ** hollow, deg])
  }
  return [line(out) + 'Z']
}

/**
 * Idea 2: blades like a turbine. Each starts on the inner circle, runs along it and sweeps out to the outer one, trailing behind the
 * turn; `reach` is how far round it goes, in parts of the space between two blades, so above 1 the next one starts under its tip.
 */
function blades(count, reach) {
  const step = 360 / count
  const paths = []
  for (let k = 0; k < count; k++) {
    const pts = []
    for (let t = 0; t <= 1.0001; t += 0.02) pts.push([BLADE + (OUTER - BLADE) * t * t, k * step + t * step * reach])
    paths.push(line(pts))
  }
  return paths
}

const today = () => TICKS.map(deg => `M${at(89, deg)}L${at(96, deg)}`)

export const LOOKS = [
  { id: 'V0', name: 'Today', note: '8 thick ticks, 2.2 wide, where no seat light stands.', paths: today(), width: 2.2 },
  { id: 'V1', name: 'Star, 8 points', note: 'Norman\'s first sketch: one line, hollow curved sides, tips on the outer circle, dips on the inner.', paths: star(8, 3), width: 1.1 },
  { id: 'V1b', name: 'Fine star, 16 points', note: 'Mine: the same line with twice the points, a finer crown.', paths: star(16, 2), width: 1 },
  { id: 'V2', name: 'Turbine, 9 blades', note: 'Norman\'s second sketch: 9 strokes from the inner circle out to the outer, each tip over the start of the next.', paths: blades(9, 1.25), width: 1.3, recommended: true },
  { id: 'V2b', name: 'Fine turbine, 14 blades', note: 'Mine: thinner and more of them, overlapping further, nearer a spiral.', paths: blades(14, 1.6), width: 0.9 },
]

const NS = 'http://www.w3.org/2000/svg'
const el = (name, attrs) => {
  const e = document.createElementNS(NS, name)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  return e
}
const arc = (r, from, to) => `M${at(r, from)}A${r} ${r} 0 0 1 ${at(r, to)}`

/** The device as Device.svelte draws it, with `look` in its band; `core` adds Battlefield in the middle. */
export function device(look, core = true) {
  const box = document.createElement('span')
  box.className = 'device'
  box.append(document.createElement('i'))
  const svg = el('svg', { class: 'gear', viewBox: '-100 -100 200 200' })
  svg.append(el('circle', { class: 'groove', r: 80 }))
  for (const start of [0, 120, 240]) {
    svg.append(el('path', { d: arc(71, start + 9, start + 111) }))
    svg.append(el('circle', { class: 'stud', r: 3.4, cy: -71, transform: `rotate(${start})` }))
  }
  svg.append(el('circle', { class: 'detail', r: 77.5 }))
  for (const d of look.paths) svg.append(el('path', { class: 'detail band', d, 'stroke-width': look.width }))
  box.append(svg)
  if (core) {
    const c = document.createElement('b')
    c.className = 'core'
    c.textContent = 'Battlefield'
    box.append(c)
  }
  return box
}

/** Every turning ring where the clock says: a quarter round 20 seconds past the full minute. */
export function followClock(fast) {
  for (const a of document.getAnimations()) {
    a.playbackRate = fast ? 10 : 1
    a.currentTime = ((fast ? 10 : 1) * Date.now()) % 80000
  }
}
