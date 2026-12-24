import { expect, type Page } from '@playwright/test'

/**
 * Whether the table fits (table-fit.spec.ts, amoled.spec.ts, zoom.spec.ts, sideways-table.spec.ts), home (home.spec.ts, landscape.spec.ts) and
 * the other screens (zoom.spec.ts).
 */

/** The font CI has, wider than most phones' own: what fits in it fits on the phones too, and the test finds the same on every computer. */
export async function wideFont(page: Page): Promise<void> {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const wide = document.createElement('style'); wide.textContent = '* { font-family: "DejaVu Sans" !important }'; document.head.append(wide)
  }))
}

/** Phones from small to large; the table must fit on all of them, with every number of players. */
export const SIZES = [{ width: 360, height: 620 }, { width: 360, height: 640 }, { width: 375, height: 667 }, { width: 390, height: 800 }, { width: 412, height: 915 }]

/**
 * Norman's phone (412x783) with Chrome's own zoom (Settings > Accessibility), which a friend who needs bigger text uses, as Chrome ignores
 * Android's font size: at 150 % everything is usable, at 200 % the life totals show and every button can be reached (Norman, et-13).
 */
export const ZOOM_150 = { width: 275, height: 522 }
export const ZOOM_200 = { width: 206, height: 392 }

/** The page at another size, once its resize event has passed: the table places what wanders then (Table.svelte), the rest is CSS. */
export async function resize(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.evaluate(() => {
    const resized = new Promise(done => addEventListener('resize', done, { once: true }))
    Object.assign(window, { resized })
  })
  await page.setViewportSize(size)
  await page.evaluate(() => (window as unknown as { resized: Promise<unknown> }).resized)
  // And a frame drawn: what measures itself on a resize (the top bar's title, by a ResizeObserver) settles before the screen is painted,
  // but after the resize event; a slow machine (CI) checked the layout in between.
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
}

interface Box { x: number; y: number; width: number; height: number }
/** A button in the middle: round, or with 5 and 6 players a bar with rounded corners of `radius`. */
interface Button extends Box { radius: number }

/** What a tile shows and the buttons in the middle, as boxes on the screen: the letters and digits themselves, not the boxes that hold them. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const box = (r: DOMRect): Box => ({ x: r.x, y: r.y, width: r.width, height: r.height })
    const text = (element: Element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return box(range.getBoundingClientRect())
    }
    const shown = (a: Box, b: Box): Box => {
      const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y)
      return { x, y, width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x), height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y) }
    }
    /** Digits are about .72 of the height of the line that holds them, in the middle of it, along the tile's own up and down. */
    const digits = (element: Element, sideways: boolean): Box => {
      const { x, y, width, height } = text(element)
      return sideways ? { x: x + width * 0.18, y, width: width * 0.64, height } : { x, y: y + height * 0.18, width, height: height * 0.64 }
    }
    const tiles = [...document.querySelectorAll('.table .seat')].map(tile => ({
      tile: box(tile.getBoundingClientRect()),
      things: [
        // A name cut short with "…" shows only what is inside its box.
        ...[...tile.querySelectorAll('[data-player-name]')].map(el => ({ what: 'name', box: shown(text(el), box(el.getBoundingClientRect())) })),
        ...[...tile.querySelectorAll('.name i')].map(el => ({ what: 'name pill', box: box(el.getBoundingClientRect()) })),
        ...[...tile.querySelectorAll('[data-life-total]')].map(el => ({ what: 'life', box: digits(el, tile.matches('.left, .right')) })),
        ...[...tile.querySelectorAll('.field')].map(el => ({ what: 'field', box: box(el.getBoundingClientRect()) })),
        // − and +, and the sum of quick taps in their place: the line they stand on is higher than their glyphs, which take the middle half.
        ...[...tile.querySelectorAll('.half span')].filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => {
          const { x, y, width, height } = box(el.getBoundingClientRect())
          return { what: 'sign', box: tile.matches('.left, .right') ? { x: x + width / 4, y, width: width / 2, height } : { x, y: y + height / 4, width, height: height / 2 } }
        }),
        // Not one that sleeps in AMOLED mode ("Can't lose", "Still in").
        ...[...tile.querySelectorAll('.bonus')].filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => ({ what: 'bonus', box: box(el.getBoundingClientRect()) })),
        // Who painted the commander art. Its own box, since a cut name's letters run on beyond it.
        ...[...tile.querySelectorAll('.artist')].map(el => ({ what: 'artist', box: box(el.getBoundingClientRect()) })),
      ],
    }))
    const buttons = [...document.querySelectorAll('.table .strip button')].map(el => {
      const rect = el.getBoundingClientRect(), corner = getComputedStyle(el).borderTopLeftRadius
      return { ...box(rect), radius: corner.endsWith('%') ? (rect.width * parseFloat(corner)) / 100 : parseFloat(corner) }
    })
    // The words on the big button (et-38): "Turn" and the clock, End turn, the plane; what shows of a name shortened with "…". Not in
    // AMOLED mode, where they wander over a button that is only drawn for a while after a touch.
    const words = [...document.querySelectorAll(document.documentElement.hasAttribute('data-amoled') ? 'none' : '.table .strip .middle .label :is(.turn, .clock, b, .plane)')]
      .filter(el => el.checkVisibility())
      .map(el => ({ what: el.textContent!, box: shown(text(el), box(el.getBoundingClientRect())) }))
    // The bars that join the orbs to the big button and the mark for whose turn it is, as points every 2 px, each with half its stroke. They
    // are drawn from the button's middle; the mark is turned there.
    const lines = [...document.querySelectorAll<SVGGeometryElement>('.table .strip :is(.joins, .turnmark) :is(line, path)')].flatMap(element => {
      const svg = element.ownerSVGElement!
      if (getComputedStyle(svg).display === 'none' || !element.getTotalLength()) return []
      const origin = svg.getBoundingClientRect()
      const turn = ((parseFloat(getComputedStyle(svg).rotate) || 0) * Math.PI) / 180
      const half = parseFloat(getComputedStyle(element).strokeWidth) / 2
      const what = svg.classList.contains('turnmark') ? 'the turn mark' : 'a bar to an orb'
      return Array.from({ length: Math.floor(element.getTotalLength() / 2) + 1 }, (_, i) => {
        const p = element.getPointAtLength(i * 2)
        return { what, x: origin.x + p.x * Math.cos(turn) - p.y * Math.sin(turn), y: origin.y + p.x * Math.sin(turn) + p.y * Math.cos(turn), half }
      })
    })
    // Where the big button is, and where it belongs: in the middle across, and along on the line under the first row of tiles, where they meet
    // (with 3 players that line is lower than the middle); with 5 and 6 the bar stands in the middle of the table. The rings behind it go round it.
    const table = document.querySelector('.table')!.getBoundingClientRect()
    const centre = (r: DOMRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })
    const rows = [...document.querySelectorAll('.table .seat')].map(tile => tile.getBoundingClientRect())
    const firstRow = Math.max(...rows.filter(r => r.top < table.top + 1).map(r => r.bottom))
    const below = Math.min(...rows.filter(r => r.top >= firstRow).map(r => r.top))
    const slim = document.querySelector('.table.slim') !== null
    const joins = document.querySelector('.table .strip .joins')!.getBoundingClientRect()
    const orb = {
      at: centre(document.querySelector('.table .strip .middle')!.getBoundingClientRect()),
      // Where the bars to the small orbs start: an SVG of 1px whose corner is the middle.
      joins: { x: joins.x, y: joins.y },
      belongs: { x: table.x + table.width / 2, y: slim ? table.y + table.height / 2 : (firstRow + below) / 2 },
    }
    return { tiles, buttons, words, lines, orb, width: innerWidth, height: innerHeight }
  })
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
/** How far a box is from a button's shape; below 0 it is under the button. A circle and a bar are both a smaller box with `radius` around it. */
const reach = (b: Button, box: Box) => {
  const r = Math.min(b.radius, b.width / 2, b.height / 2)
  return Math.hypot(Math.max(b.x + r - (box.x + box.width), box.x - (b.x + b.width - r), 0), Math.max(b.y + r - (box.y + box.height), box.y - (b.y + b.height - r), 0)) - r
}

/** Whether a box lies inside a button's shape, within 1 px. */
const within = (b: Button, box: Box) => {
  const r = Math.min(b.radius, b.width / 2, b.height / 2)
  const [cx, cy] = [b.x + b.width / 2, b.y + b.height / 2]
  return [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]]
    .every(([x, y]) => Math.hypot(Math.max(Math.abs(x - cx) - (b.width / 2 - r), 0), Math.max(Math.abs(y - cy) - (b.height / 2 - r), 0)) <= r + 1)
}

/**
 * Everything is on the screen and inside its tile, nothing lies on something else, and the buttons in the middle cover nothing: neither the
 * big button nor the small orbs round it, nor the bars that join them or the mark for whose turn it is (which also keeps off the orbs). The
 * big button's words stay inside it.
 */
export async function expectFits(page: Page, label: string) {
  expect(await fitProblems(page), label).toEqual([])
}

/** What expectFits finds. */
export async function fitProblems(page: Page): Promise<string[]> {
  const { tiles, buttons, words, lines, orb, width, height } = await measure(page)
  const problems: string[] = []
  for (const { what, box } of words) if (box.width > 0 && !within(buttons[0], box)) problems.push(`"${what}" sticks out of the big button`)
  const off = (a: { x: number; y: number }, b: { x: number; y: number }) => `${Math.round(a.x - b.x)}px across, ${Math.round(a.y - b.y)}px along`
  if (Math.hypot(orb.at.x - orb.belongs.x, orb.at.y - orb.belongs.y) > 1) problems.push(`the big button is off the middle by ${off(orb.at, orb.belongs)}`)
  if (Math.hypot(orb.joins.x - orb.at.x, orb.joins.y - orb.at.y) > 1) problems.push(`the bars to the orbs are off the big button by ${off(orb.joins, orb.at)}`)
  const smallOrbs = buttons.filter(b => b.width === 44 && b.height === 44)
  for (const point of lines) {
    if (point.what === 'the turn mark' && smallOrbs.some(b => Math.hypot(point.x - b.x - 22, point.y - b.y - 22) < 22 + point.half)) problems.push('the turn mark runs onto an orb')
  }
  for (const b of buttons) if (b.x < 0 || b.y < 0 || b.x + b.width > width || b.y + b.height > height) problems.push('a button in the middle is off the screen')
  tiles.forEach(({ tile, things }, i) => {
    for (const { what, box } of things) {
      if (box.width === 0) continue
      if (box.x < tile.x - 1 || box.y < tile.y - 1 || box.x + box.width > tile.x + tile.width + 1 || box.y + box.height > tile.y + tile.height + 1) problems.push(`seat ${i}: ${what} sticks out of its tile`)
      if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) problems.push(`seat ${i}: ${what} is off the screen`)
      buttons.forEach(button => reach(button, box) < -1 && problems.push(`seat ${i}: ${what} is under a button`))
      if (['name', 'life', 'sign', 'field'].includes(what)) {
        const crossing = lines.find(p => Math.hypot(Math.max(box.x - p.x, 0, p.x - box.x - box.width), Math.max(box.y - p.y, 0, p.y - box.y - box.height)) < p.half)
        if (crossing) problems.push(`seat ${i}: ${crossing.what} crosses its ${what}`)
      }
    }
    const named = (what: string) => things.filter(thing => thing.what === what && thing.box.width > 0)
    // − and + keep clear of the life total, the name and the small field (et-33), except sideways, where they stand right beside the life
    // total at the ends of the long tiles (et-14: usable, not designed).
    const signs = width < height ? [['sign', 'life'], ['sign', 'name'], ['sign', 'field']] as const : []
    const pairs = [['name', 'life'], ['name', 'field'], ['life', 'field'], ['pill', 'life'], ['bonus', 'name'], ['bonus', 'life'], ['bonus', 'sign'], ['bonus', 'field'], ['bonus', 'bonus'], ...signs,
      ...(['name', 'name pill', 'life', 'field', 'sign', 'bonus'] as const).map(other => ['artist', other] as const)] as const
    for (const [a, b] of pairs) {
      for (const first of named(a === 'pill' ? 'name pill' : a)) for (const second of named(b)) {
        if (first !== second && overlap(first.box, second.box)) problems.push(`seat ${i}: ${a} and ${b} overlap`)
      }
    }
  })
  return problems
}

/** Something on home, with what it is. */
export interface HomeBox extends Box { what: string }

/** What home shows, as boxes on the screen; for words the letters themselves. */
export function homeBoxes(page: Page): Promise<HomeBox[]> {
  return page.evaluate(() => {
    const box = (what: string, r: DOMRect) => ({ what, x: r.x, y: r.y, width: r.width, height: r.height })
    const text = (what: string, element: Element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return box(what, range.getBoundingClientRect())
    }
    const home = document.querySelector('.home')!
    return [
      text('the title', home.querySelector('h1')!),
      text('the group', home.querySelector('header p')!),
      box('the device', home.querySelector('.device')!.getBoundingClientRect()),
      ...[...home.querySelectorAll('.portal')].flatMap(portal => [
        box(`the orb of ${portal.getAttribute('aria-label')}`, portal.querySelector('.orb')!.getBoundingClientRect()),
        text(`the name of ${portal.getAttribute('aria-label')}`, portal.querySelector('.tag')!),
      ]),
      box('the last game', home.querySelector('.last')!.getBoundingClientRect()),
    ]
  })
}

export const inside = (a: Box, size: { width: number; height: number }) => a.x >= 0 && a.y >= 0 && a.x + a.width <= size.width && a.y + a.height <= size.height

/** Everything on the screen, and nothing on something else. */
export function expectApart(boxes: HomeBox[], size: { width: number; height: number }, label: string) {
  const problems: string[] = []
  for (const a of boxes) if (!inside(a, size)) problems.push(`${a.what} is cut off`)
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => overlap(a, b) && problems.push(`${a.what} and ${b.what} overlap`)))
  expect(problems, label).toEqual([])
}

/** Turn order balance as Norman's table has it (src/core/game-types.ts), by place in the turn order. */
const BALANCE: Record<number, (string | null)[]> = {
  3: ['malus', 'scry-1', 'mana'],
  4: ['malus', null, 'scry-2', 'mana'],
  5: ['malus', null, 'scry-1', 'scry-2', 'mana'],
  6: ['malus', null, null, 'scry-1', 'scry-2', 'mana'],
}

/** The game on the table with `first` going first and the turns going `direction`, as after a reload; then the entries in `more`. */
export async function gameOn(page: Page, first: number, direction: 'clockwise' | 'counterclockwise', balance: boolean, more: object[] = []): Promise<void> {
  const count = await page.locator('.table .seat').count()
  await page.evaluate(([first, direction, bonuses, more]) => {
    const key = Object.keys(localStorage).find(name => name.endsWith('-running-game'))!
    const game = JSON.parse(localStorage.getItem(key)!)
    game.setup.bonuses = bonuses ?? undefined
    game.timeline = [{ at: 1, kind: 'first', seat: first, direction: 'clockwise' }, { at: 2, kind: 'first', seat: first, direction }, ...more.map((entry, i) => ({ at: 10_000 * (i + 1), ...entry }))]
    localStorage.setItem(key, JSON.stringify(game))
  }, [first, direction, balance ? BALANCE[count] : null, more] as const)
  await page.reload()
  await expect(page.locator(`[data-player-id="${first}"]`)).toHaveClass(/turn/)
  // Every bonus but the malus is a button; scry 2 is wider than scry 1. (`.state`: "Can't lose" and "Still in" in the same corner.)
  await expect(page.locator('.table .bonus:not(.state)')).toHaveCount(balance ? BALANCE[count].filter(bonus => bonus && bonus !== 'malus').length : 0)
}

/** The buttons in `scope` that can't be pressed: off the screen or under something else, even once scrolled to. */
export function unreachable(page: Page, scope: string): Promise<string[]> {
  return page.evaluate(scope => {
    const problems: string[] = []
    for (const button of document.querySelectorAll<HTMLElement>(`${scope} button`)) {
      if (!button.checkVisibility()) continue
      button.scrollIntoView({ block: 'center', inline: 'center' })
      const r = button.getBoundingClientRect()
      const name = button.getAttribute('aria-label') || button.textContent!.trim().replace(/\s+/g, ' ')
      if (r.width < 1 || r.height < 1) problems.push(`${name} has no size`)
      else if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) problems.push(`${name} is off the screen`)
      else if (!button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) problems.push(`${name} is under something else`)
    }
    return problems
  }, scope)
}

/**
 * What is cut or lies on something else in `scope`, a screen other than the table (et-17): words or controls off the screen's sides, words
 * cut short with "…", a field too narrow for its hint, a box whose content runs out of it or scrolls sideways, and words or controls on
 * each other, but for what scrolls under a part that stays (`position: sticky`). Words inside a control count as the control. Only the rows
 * of chips (`.chips`) scroll sideways, by design.
 */
export function layoutProblems(page: Page, scope: string): Promise<string[]> {
  return page.evaluate(scope => {
    const root = document.querySelector(scope)!
    const problems: string[] = []
    const chips = (element: Element) => element.closest('.chips') !== null
    const named = (element: Element) => (element.getAttribute('aria-label') || element.textContent!.trim().replace(/\s+/g, ' ') || element.tagName).slice(0, 40)
    const items: { what: string; element: Element; box: DOMRect }[] = []
    for (const control of root.querySelectorAll('button, input, textarea, a, summary')) {
      const box = control.getBoundingClientRect()
      if (control.checkVisibility() && box.width > 0) items.push({ what: named(control), element: control, box })
    }
    const words = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      const element = node.parentElement!
      if (!node.textContent!.trim() || !element.checkVisibility() || element.closest('button, a, summary')) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const box of range.getClientRects()) if (box.width > 0) items.push({ what: `"${node.textContent!.trim().slice(0, 40)}"`, element, box })
    }
    for (const { what, element, box } of items) {
      if (!chips(element) && (box.left < -1 || box.right > innerWidth + 1)) problems.push(`${what} runs off the screen`)
    }
    for (const element of [root, ...root.querySelectorAll('*')]) {
      if (!element.checkVisibility() || chips(element) || element instanceof SVGElement) continue
      const style = getComputedStyle(element)
      const over = element.scrollWidth > element.clientWidth + 1
      if (over && style.textOverflow === 'ellipsis') problems.push(`${named(element)} is cut short`)
      // A field's own text scrolls in it.
      else if (over && style.overflowX !== 'visible' && !(element instanceof HTMLInputElement)) problems.push(`${named(element)} runs out of its box sideways`)
      if (element instanceof HTMLInputElement && element.placeholder && !element.value) {
        const measure = document.createElement('canvas').getContext('2d')!
        measure.font = style.font
        const room = element.getBoundingClientRect().width - ['borderLeftWidth', 'borderRightWidth', 'paddingLeft', 'paddingRight'].reduce((sum, side) => sum + parseFloat(style[side as 'paddingLeft']), 0)
        if (measure.measureText(element.placeholder).width > room + 1) problems.push(`the hint "${element.placeholder}" is cut`)
      }
    }
    const overlap = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
    // What stays at the top or the bottom while a page scrolls (et-40: Back and the title, the main button) lies over what scrolls under it.
    const stuck = (element: Element) => {
      for (let at: Element | null = element; at && at !== root.parentElement; at = at.parentElement) if (getComputedStyle(at).position === 'sticky') return at
      return null
    }
    items.forEach((a, i) => items.slice(i + 1).forEach(b => {
      // A drawing (the triangle) places its own words, some turned, whose boxes are bigger than they are.
      const drawn = a.element.closest('svg') !== null && a.element.closest('svg') === b.element.closest('svg')
      const under = stuck(a.element) !== stuck(b.element)
      if (!drawn && !under && !a.element.contains(b.element) && !b.element.contains(a.element) && overlap(a.box, b.box)) problems.push(`${a.what} and ${b.what} overlap`)
    }))
    return [...new Set(problems)]
  }, scope)
}
