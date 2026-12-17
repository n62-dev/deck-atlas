/**
 * A phone lying sideways (landscape, as on the table): home puts the title beside the device (Home.svelte), and the window for a new game
 * stands right of the way back, beside the device (NewGame.svelte). Their styles repeat this query.
 */
const SIDEWAYS = '(orientation: landscape) and (max-height: 560px)'
/** Half the way back (96 px wide, in the middle of the bottom edge) and 8 px: the window and the device keep this far from the middle. */
const WAY_CLEAR = 56

/**
 * Home while a new game is chosen: the atlas device and its orbs move up and shrink as far as needed to stay clear of the window below, which
 * takes `windowRoom` px of the bottom of home. Sideways the window stands on the right, so they move left of the way back instead and keep the
 * whole height. Otherwise they go back to their place.
 */
export function fitMap(map: HTMLElement, home: HTMLElement, choosing: boolean, windowRoom: number): void {
  if (!choosing) {
    map.style.translate = map.style.scale = ''
    return
  }
  const d = map.offsetWidth
  const o = parseFloat(getComputedStyle(map).getPropertyValue('--o'))
  const r = d / 2 + o / 2 + 22
  // How far the orbs reach above, below and to the side of the device's middle, with their names; the chosen one grown.
  let [above, below, side] = [d / 2 + 20, d / 2 + 20, 0]
  for (const orb of map.querySelectorAll<HTMLElement>('.typeorb')) {
    const a = (parseFloat(orb.style.getPropertyValue('--a')) * Math.PI) / 180
    const grow = orb.classList.contains('chosen') ? 1.32 : 1
    const [x, y, half] = [r * Math.sin(a), -r * Math.cos(a), (o * grow) / 2]
    const tag = orb.querySelector<HTMLElement>('.tag')!
    const name = tag.offsetHeight + 6 * grow
    const up = orb.classList.contains('up')
    above = Math.max(above, -y + half + (up ? name : 0))
    below = Math.max(below, y + half + (up ? 0 : name))
    side = Math.max(side, Math.abs(x) + Math.max(half, tag.offsetWidth / 2))
  }
  const sideways = matchMedia(SIDEWAYS).matches
  // The room across, from home's left edge: the whole width, or sideways up to the way back (which stands in the middle of the screen).
  const right = sideways ? innerWidth / 2 - WAY_CLEAR - home.getBoundingClientRect().left : home.clientWidth
  const [top, bottom] = [12, home.clientHeight - (sideways ? 0 : windowRoom) - 10]
  const s = Math.min(1, (bottom - top) / (above + below), side ? (right / 2 - 8) / side : 1)
  const x = sideways ? right / 2 - (map.offsetLeft + d / 2) : 0
  map.style.translate = `${x}px ${top + (bottom - top - (above + below) * s) / 2 + above * s - (map.offsetTop + d / 2)}px`
  map.style.scale = String(s)
}
