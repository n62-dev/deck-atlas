/**
 * A phone lying sideways (landscape, as on the table): home puts the title beside the device (Home.svelte), and the window for a new game
 * stands right of the way back, beside the device (NewGame.svelte). Their styles repeat this query.
 */
export const SIDEWAYS = '(orientation: landscape) and (max-height: 560px)'
/** Sideways Chronicle and Atlas stand beside the device, 100° from the top (--a1 in Home.svelte's style; standing it is LOWEST). */
export const SIDEWAYS_A1 = 100
/** Half the way back (96 px wide, in the middle of the bottom edge) and 8 px: the window and the device keep this far from the middle. */
const WAY_CLEAR = 56
/** The smallest device on home (the clamp of --d in Home.svelte). */
const SMALLEST = 150

/**
 * How far the orbs round the device reach above, below and to the side of its middle, with their names. Each orb stands at `a` degrees
 * clockwise from the top, `grow` times its size (the chosen type of game is bigger).
 */
function reach(map: HTMLElement, orbs: { orb: HTMLElement; a: number; grow: number }[], beside = false) {
  const d = map.offsetWidth
  const o = parseFloat(getComputedStyle(map).getPropertyValue('--o'))
  const r = d / 2 + o / 2 + 22
  let [above, below, side] = [d / 2 + 20, d / 2 + 20, 0]
  for (const { orb, a, grow } of orbs) {
    const turn = (a * Math.PI) / 180
    const [x, y, half] = [r * Math.sin(turn), -r * Math.cos(turn), (o * grow) / 2]
    const tag = orb.querySelector<HTMLElement>('.tag')!
    const name = tag.offsetHeight + 6 * grow
    // Sideways the names of the two orbs at the sides stand below them (TypeOrbs.svelte): from the inner edge outwards, always clear above and
    // below. The right one has the gap before the window for itself.
    if (beside && orb.classList.contains('beside')) {
      side = Math.max(side, Math.abs(x) + half, a < 0 ? Math.abs(x) - half + tag.offsetWidth : 0)
      continue
    }
    const up = orb.classList.contains('up')
    above = Math.max(above, -y + half + (up ? name : 0))
    below = Math.max(below, y + half + (up ? 0 : name))
    side = Math.max(side, Math.abs(x) + Math.max(half, tag.offsetWidth / 2))
  }
  return { above, below, side }
}

/**
 * Home while a new game is chosen: the atlas device and its orbs move up and shrink as far as needed to stay clear of the window below, which
 * takes `windowRoom` px of the bottom of home. Sideways the window stands on the right, so they move left of the way back instead and keep the
 * whole height. Otherwise they go back to their place, unless even the smallest device leaves no room for the portals and their names (Chrome's
 * zoom, et-17): then the whole group shrinks until it fits between the title and the last game, its names 8 px from the screen's edges.
 */
export function fitMap(map: HTMLElement, home: HTMLElement, choosing: boolean, windowRoom: number): void {
  const d = map.offsetWidth
  const sideways = matchMedia(SIDEWAYS).matches
  if (!choosing) {
    const a1 = parseFloat(getComputedStyle(map).getPropertyValue('--a1'))
    const portals = [...map.querySelectorAll<HTMLElement>('.portal')].map(orb => ({ orb, a: orb.classList.contains('up') ? 0 : a1, grow: 1 }))
    const { above, below, side } = reach(map, portals)
    const middle = map.parentElement!
    const s = Math.min(1, (home.clientWidth - 16) / (2 * side), middle.clientHeight / (above + below))
    if (sideways || d > SMALLEST + 0.5 || s > 0.999) {
      map.style.translate = map.style.scale = ''
      return
    }
    const y = middle.offsetTop + (middle.clientHeight - (above + below) * s) / 2 + above * s - (map.offsetTop + d / 2)
    map.style.translate = `${home.clientWidth / 2 - (map.offsetLeft + d / 2)}px ${y}px`
    map.style.scale = String(s)
    return
  }
  const typeOrbs = [...map.querySelectorAll<HTMLElement>('.typeorb')].map(orb => ({
    orb,
    a: parseFloat(orb.style.getPropertyValue('--a')),
    grow: orb.classList.contains('chosen') ? parseFloat(getComputedStyle(orb).getPropertyValue('--grow')) : 1,
  }))
  const { above, below, side } = reach(map, typeOrbs, sideways)
  // The room across, from home's left edge: the whole width, or sideways up to the way back (which stands in the middle of the screen).
  const right = sideways ? innerWidth / 2 - WAY_CLEAR - home.getBoundingClientRect().left : home.clientWidth
  const [top, bottom] = [12, home.clientHeight - (sideways ? 0 : windowRoom) - 10]
  const s = Math.min(1, (bottom - top) / (above + below), side ? (right / 2 - 8) / side : 1)
  const x = sideways ? right / 2 - (map.offsetLeft + d / 2) : 0
  map.style.translate = `${x}px ${top + (bottom - top - (above + below) * s) / 2 + above * s - (map.offsetTop + d / 2)}px`
  map.style.scale = String(s)
}
