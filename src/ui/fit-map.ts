/**
 * Home while a new game is chosen: the atlas device and its orbs move up and shrink as far as needed to stay clear of the window below, which
 * takes `windowRoom` px of the bottom of home. Otherwise they go back to their place.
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
  const [top, bottom] = [12, home.clientHeight - windowRoom - 10]
  const s = Math.min(1, (bottom - top) / (above + below), side ? (home.clientWidth / 2 - 8) / side : 1)
  map.style.translate = `0 ${top + (bottom - top - (above + below) * s) / 2 + above * s - (map.offsetTop + d / 2)}px`
  map.style.scale = String(s)
}
