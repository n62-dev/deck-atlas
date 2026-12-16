// The slim atlas device, only for tables of 5 and 6 players, where the round one crowds the corners of the tiles. A rounded rectangle that runs
// along the vertical line between the left and the right tiles, with the other buttons in the same column. Drawn like the round one (device.js):
// flat lines, blue for what matters. Its corners are SLIM_ROUND of half its width everywhere, also for the big button (slim-device.css).
const SLIM_ROUND = .7
/** A rounded rectangle drawn clockwise from the middle of its top edge; `w` and `h` are half its width and height, `w` the smaller. */
const slimPath = (w, h) => {
  const r = w * SLIM_ROUND, kx = w - r, ky = h - r, corner = (x, y) => `A${r} ${r} 0 0 1 ${x} ${y}`
  return `M0 ${-h}H${kx}${corner(w, -ky)}V${ky}${corner(kx, h)}H${-kx}${corner(-w, ky)}V${-ky}${corner(-kx, -h)}Z`
}
/** Where a ray from the middle, `angle` radians clockwise from straight up, meets that rectangle: how far out (`d`), and how far round the
 *  outline from the top, as a share of the whole way (`along`, 0 to 1). The four quarters are mirror images of the top right one. */
function slimHit(angle, w, h) {
  const r = Math.min(w, h) * SLIM_ROUND, kx = w - r, ky = h - r, quarter = Math.PI / 2, whole = 4 * quarter
  const a = (angle % whole + whole) % whole, q = Math.floor(a / quarter)
  const phi = [a, 2 * quarter - a, a - 2 * quarter, whole - a][q], dx = Math.sin(phi), dy = Math.cos(phi)       // in the top right quarter, y pointing up
  let t = Math.min(w / dx, h / dy), x = t * dx, y = t * dy, along
  if (x > kx && y > ky) {                                                          // in the rounded corner, whose middle is (kx, ky)
    const dot = dx * kx + dy * ky
    t = dot + Math.sqrt(dot * dot - kx * kx - ky * ky + r * r); x = t * dx; y = t * dy
    along = kx + r * Math.atan2(x - kx, y - ky)
  } else along = y >= h - 1e-9 ? x : kx + quarter * r + (ky - y)                   // on the top edge, or on the right edge
  const quarterLength = kx + quarter * r + ky
  return { d: Math.hypot(x, y), along: [along, 2 * quarterLength - along, 2 * quarterLength + along, 4 * quarterLength - along][q] / (4 * quarterLength) }
}
/** How far out along that ray a round button of radius `away` (plus its margin) stands clear of the rectangle. */
function slimRim(angle, w, h, away) {
  const r = Math.min(w, h) * SLIM_ROUND, kx = w - r, ky = h - r, dx = Math.abs(Math.sin(angle)), dy = Math.abs(Math.cos(angle))
  let t = slimHit(angle, w, h).d
  while (Math.hypot(Math.max(t * dx - kx, 0), Math.max(t * dy - ky, 0)) - r < away) t++
  return t
}
/** How far the column pushes a name in from the tile's edge (slim-device.css); the numbers there and in place() have to agree. */
const slimPush = () => $('#middle').offsetWidth / 2 - 11
const SLIM_TOUCH = 6                       // how far the big button reaches into the first and last tile along the line
const slimDeviceHtml = () => `<span class="device"><i></i><svg class="gear" aria-hidden="true"><path class="groove"/><path class="arcs" pathLength="400"/><path class="knobs" pathLength="400"/></svg></span>`
const slimMarkHtml = () => `<svg class="turnmark slim"><path class="arc" pathLength="360"/><path class="dot" pathLength="360"/></svg>`
/** Where on the outline of that rectangle (as the angle of a ray from its middle) the point nearest to (x, y) lies, which is outside it. */
function slimNearest(x, y, w, h) {
  const r = Math.min(w, h) * SLIM_ROUND, kx = w - r, ky = h - r, cx = Math.max(-kx, Math.min(kx, x)), cy = Math.max(-ky, Math.min(ky, y))
  const away = Math.hypot(x - cx, y - cy) || 1, px = cx + r * (x - cx) / away, py = cy + r * (y - cy) / away
  return Math.atan2(px, -py)
}
/** The big button stands in the middle of the table and is as long as it takes to just touch the tile in every row on both sides; the backdrop
 *  and the arc are drawn round it in pixels, whatever the screen. Called after every change; it only draws again when the button's size changed. */
function slimDraw() {
  const table = $('#table').getBoundingClientRect(), centre = table.y + table.height / 2
  // How far it reaches up and down from the middle: to the farthest tile that lies wholly above or below it. With 5 players the one at the bottom
  // counts too, so the button runs from the first row down to it, and its middle is below the table's.
  let up = 0, down = 0
  for (const tile of document.querySelectorAll('#table .seat')) {
    const r = tile.getBoundingClientRect()
    if (r.bottom < centre) up = Math.max(up, centre - r.bottom); else if (r.top > centre) down = Math.max(down, r.top - centre)
  }
  $('#table').style.setProperty('--long', `${up + down + 2 * SLIM_TOUCH}px`); $('#table').style.setProperty('--shift', `${(down - up) / 2}px`)
  const middle = $('#middle'), w = middle.offsetWidth / 2, h = middle.offsetHeight / 2, backdrop = $('#strip .backdrop'), mark = $('.turnmark', backdrop)
  backdrop.style.top = `${middle.offsetTop + h}px`                                  // round the big button, which with 5 players is not in the middle of the strip
  if (backdrop.dataset.size === `${w} ${h}`) return
  backdrop.dataset.size = `${w} ${h}`
  const [bx, by] = [w + 30, h + 30], set = (svg, shapes) => { for (const [name, d] of Object.entries(shapes)) $(`.${name}`, svg).setAttribute('d', d); svg.setAttribute('viewBox', `${-bx} ${-by} ${2 * bx} ${2 * by}`) }
  backdrop.style.width = `${2 * bx}px`; backdrop.style.height = `${2 * by}px`
  set($('.gear', backdrop), { groove: slimPath(w + 14, h + 14), arcs: slimPath(w + 8, h + 8), knobs: slimPath(w + 8, h + 8) })
  set(mark, { arc: slimPath(w + 22, h + 22), dot: slimPath(w + 22, h + 22) }); mark.dataset.w = w + 22; mark.dataset.h = h + 22
}
