import { FACING, type Side } from './table-layout'

/**
 * AMOLED mode: what stays lit on the table wanders slowly, so that no pixel is lit in the same place for hours (mockups/table-looks.js).
 * The life total, the name and the small field of every tile, the gravestone and the words on the big button move; the halves to tap for
 * life, the big button and the menu stay where fingers expect them. With AMOLED mode off everything stays in its place.
 */

/** Pixels a second; up and down is slower by the golden ratio, so the path doesn't repeat soon. */
export const PACE = 0.5
const GOLDEN = 1.618
/** How often it moves: 1 pixel every 2 seconds. */
export const STEP_SECONDS = 2

/** Back and forth over `room` pixels at a steady speed; a sine or a circle would linger at the ends. */
export function sway(distance: number, room: number): number {
  if (room <= 0) return 0
  const at = distance % (2 * room)
  return at < room ? at : 2 * room - at
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** How far each element was moved, in the coordinates of its tile's face. */
const moved = new WeakMap<Element, [number, number]>()

/** An element's box where it would be without being moved, in the coordinates of its tile's face, which is turned towards the player. */
function within(f: DOMRect, turn: number, element: Element): Box {
  const r = element.getBoundingClientRect()
  const [x, y] = [r.left - f.left, r.top - f.top]
  const [dx, dy] = moved.get(element) ?? [0, 0]
  const turned =
    turn === 90 ? { x: y, y: f.width - x - r.width, w: r.height, h: r.width }
    : turn === -90 ? { x: f.height - y - r.height, y: x, w: r.height, h: r.width }
    : turn === 180 ? { x: f.width - x - r.width, y: f.height - y - r.height, w: r.width, h: r.height }
    : { x, y, w: r.width, h: r.height }
  return { ...turned, x: turned.x - dx, y: turned.y - dy }
}

function moveTo(element: Element | null, x = 0, y = 0) {
  if (!(element instanceof HTMLElement)) return
  element.style.translate = x || y ? `${x}px ${y}px` : ''
  moved.set(element, [x, y])
}

/**
 * Places everything that wanders for the moment `seconds`; with `amoled` false, puts it all back in its place. It measures everything
 * first and moves it afterwards, and moving needs no new layout, so the browser lays the table out at most once.
 */
export function place(table: HTMLElement, seconds: number, amoled: boolean): void {
  // The "+1" goes back to its own place once it no longer is the sum of quick taps.
  table.querySelectorAll<HTMLElement>(`.half span${amoled ? ':not(.delta)' : ''}[style]`).forEach(span => span.removeAttribute('style'))
  if (!amoled) {
    table.querySelectorAll('.name, .field, [data-life-total] > span, .stone, .middle .label').forEach(element => moveTo(element))
    return
  }
  const changes: (() => void)[] = []
  const move = (element: Element | null, x = 0, y = 0) => changes.push(() => moveTo(element, x, y))
  const middle = table.querySelector<HTMLElement>('.middle')
  const slim = table.classList.contains('slim')
  // The round big button bulges into a corner of the tiles beside it; the slim one runs along their top edge, which their layout keeps clear.
  const radius = !slim && middle ? middle.offsetWidth / 2 : 0
  // The small orbs on the line beside that corner reach further along the top edge (--reach, set by Table.svelte), where the name goes.
  const reach = parseFloat(getComputedStyle(table).getPropertyValue('--reach')) || 0

  table.querySelectorAll<HTMLElement>('.seat').forEach((seat, i) => {
    const face = seat.querySelector<HTMLElement>('.face')!
    const [turn, f] = [FACING[(['left', 'right', 'top', 'bottom'] as Side[]).find(side => seat.classList.contains(side)) ?? 'bottom'], face.getBoundingClientRect()]
    const box = (element: Element) => within(f, turn, element)
    const [W, x, y] = [face.offsetWidth, (seconds + i * 397) * PACE, ((seconds + i * 211) * PACE) / GOLDEN]
    const corner = (side: 'left' | 'right', edge: number) => (seat.classList.contains(`strip-${side}`) ? edge + 4 : 10)
    // Scry, mana and the counters stand at the sides, and so do the small orbs that reach onto the tile; what lies in the same band as
    // them keeps to the room between.
    const H = face.offsetHeight
    const orbs = [...table.querySelectorAll('.strip .torb')].map(box).filter(b => b.x < W && b.x + b.w > 0 && b.y < H && b.y + b.h > 0)
    const aside = [...[...seat.querySelectorAll('.bonus, .marks > span')].map(box), ...orbs]
    const taken = (side: 'left' | 'right', band: Box, edge = radius) =>
      Math.max(
        corner(side, edge),
        ...aside
          .filter(b => b.y < band.y + band.h && band.y < b.y + b.h && (b.x + b.w / 2 < W / 2) === (side === 'left'))
          .map(b => (side === 'left' ? b.x + b.w : W - b.x) + 6)
      )
    /** How far to move `b` along the tile, between the limits on either side. */
    const along = (b: Box, distance: number, left: number, right: number) => {
      const room = W - right - left - b.w
      return room > 0 ? left + sway(distance, room) - b.x : 0
    }

    const name = seat.querySelector('.name')
    const named = name ? box(name) : null
    if (name && named) move(name, along(named, x, taken('left', named, Math.max(radius, reach)), taken('right', named, Math.max(radius, reach))))
    const field = seat.querySelector('.field')
    if (field) {
      const b = box(field)
      // Beside the counters it only sways a little; alone it travels along the bottom edge.
      move(field, seat.querySelector('.marks > span') ? sway(x, 6) - 3 : along(b, x, 8, 8))
    }

    const life = seat.querySelector('[data-life-total]')
    const digits = life?.firstElementChild
    if (life && digits) {
      const [room, b] = [box(life), box(digits)]
      const dx = along(b, x * 1.13, taken('left', room), taken('right', room))
      // Up and down between the name, which the big button may push down into the room, or an orb above it, and the bottom of the room.
      const over = orbs.filter(o => o.x < b.x + dx + b.w && b.x + dx < o.x + o.w).map(o => o.y + o.h + 2)
      const top = Math.max(room.y, named ? named.y + named.h : 0, ...over)
      const dy = room.y + room.h - top > b.h ? top + sway(y, room.y + room.h - top - b.h) - b.y : 0
      move(digits, dx, dy)
      // The sum of quick taps stands beside the number, on the side with more room. It may lie over the other half, so it catches no taps.
      const at = { ...b, x: b.x + dx, y: b.y + dy }
      for (const span of seat.querySelectorAll<HTMLElement>('.half span.delta')) {
        const half = box(span.parentElement!)
        const left = at.x + at.w / 2 < W / 2 ? at.x + at.w + 12 : at.x - 12 - span.offsetWidth
        changes.push(() => Object.assign(span.style, { left: `${left - half.x}px`, right: 'auto', top: `${at.y + at.h / 2 - half.y}px` }))
      }
    }
    move(seat.querySelector('.stone'), sway(x, 16) - 8, sway(y, 8) - 4)
  })

  // The words on the big button wander inside it; the button itself stays where fingers expect it.
  const label = middle?.querySelector<HTMLElement>('.label')
  if (middle && label) {
    const sideways = middle.classList.contains('sideways')
    const [w, h] = sideways ? [label.offsetHeight, label.offsetWidth] : [label.offsetWidth, label.offsetHeight]
    const [roomX, roomY] = [Math.min(36, middle.offsetWidth - w), Math.min(36, middle.offsetHeight - h)].map(room => Math.max(0, room))
    move(label, sway(seconds * PACE, roomX) - roomX / 2, sway((seconds * PACE) / GOLDEN, roomY) - roomY / 2)
  }
  changes.forEach(change => change())
}
