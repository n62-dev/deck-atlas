import { expect, type Page } from '@playwright/test'

/** Whether the table fits: shared by table-fit.spec.ts and amoled.spec.ts. */

/** The font CI has, wider than most phones' own: what fits in it fits on the phones too, and the test finds the same on every computer. */
export async function wideFont(page: Page): Promise<void> {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const wide = document.createElement('style'); wide.textContent = '* { font-family: "DejaVu Sans" !important }'; document.head.append(wide)
  }))
}

/** Phones from small to large; the table must fit on all of them, with every number of players. */
export const SIZES = [{ width: 360, height: 620 }, { width: 360, height: 640 }, { width: 375, height: 667 }, { width: 390, height: 800 }, { width: 412, height: 915 }]

/** The page at another size, once its resize event has passed: the table places what wanders then (Table.svelte), the rest is CSS. */
export async function resize(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.evaluate(() => {
    const resized = new Promise(done => addEventListener('resize', done, { once: true }))
    Object.assign(window, { resized })
  })
  await page.setViewportSize(size)
  await page.evaluate(() => (window as unknown as { resized: Promise<unknown> }).resized)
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
    /** Digits are about .72 of the height of the line that holds them, in the middle of it, along the tile's own up and down. */
    const digits = (element: Element, sideways: boolean): Box => {
      const { x, y, width, height } = text(element)
      return sideways ? { x: x + width * 0.18, y, width: width * 0.64, height } : { x, y: y + height * 0.18, width, height: height * 0.64 }
    }
    const tiles = [...document.querySelectorAll('.table .seat')].map(tile => ({
      tile: box(tile.getBoundingClientRect()),
      things: [
        ...[...tile.querySelectorAll('[data-player-name]')].map(el => ({ what: 'name', box: text(el) })),
        ...[...tile.querySelectorAll('.name i')].map(el => ({ what: 'name pill', box: box(el.getBoundingClientRect()) })),
        ...[...tile.querySelectorAll('[data-life-total]')].map(el => ({ what: 'life', box: digits(el, tile.matches('.left, .right')) })),
        ...[...tile.querySelectorAll('.field')].map(el => ({ what: 'field', box: box(el.getBoundingClientRect()) })),
        ...[...tile.querySelectorAll('.half span')].map(el => ({ what: 'sign', box: box(el.getBoundingClientRect()) })),
        ...[...tile.querySelectorAll('.bonus')].map(el => ({ what: 'bonus', box: box(el.getBoundingClientRect()) })),
        // Who painted the commander art. Its own box, since a cut name's letters run on beyond it.
        ...[...tile.querySelectorAll('.artist')].map(el => ({ what: 'artist', box: box(el.getBoundingClientRect()) })),
      ],
    }))
    const buttons = [...document.querySelectorAll('.table .strip button')].map(el => {
      const rect = el.getBoundingClientRect(), corner = getComputedStyle(el).borderTopLeftRadius
      return { ...box(rect), radius: corner.endsWith('%') ? (rect.width * parseFloat(corner)) / 100 : parseFloat(corner) }
    })
    // With 5 and 6 players the lines of the device run where the names are, so they have to be painted behind them: the device comes
    // before the tiles, neither is lifted out of that order, and the tiles have no background of their own to hide it.
    const device = document.querySelector('.table .slim-device')
    const deviceInFront = device !== null && [...document.querySelectorAll('.table .seat')].some(tile => {
      const style = getComputedStyle(tile)
      return !(device.compareDocumentPosition(tile) & Node.DOCUMENT_POSITION_FOLLOWING) || getComputedStyle(device).zIndex !== 'auto' || style.zIndex !== 'auto' || style.backgroundColor !== 'rgba(0, 0, 0, 0)'
    })
    // Where the big button is, and where it belongs: in the middle across, and along on the line under the first row of tiles, where they meet
    // (with 3 players that line is lower than the middle); with 5 and 6 the bar stands in the middle of the table. The rings behind it go round it.
    const table = document.querySelector('.table')!.getBoundingClientRect()
    const centre = (r: DOMRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })
    const rows = [...document.querySelectorAll('.table .seat')].map(tile => tile.getBoundingClientRect())
    const firstRow = Math.max(...rows.filter(r => r.top < table.top + 1).map(r => r.bottom))
    const below = Math.min(...rows.filter(r => r.top >= firstRow).map(r => r.top))
    const slim = document.querySelector('.table.slim') !== null
    const orb = {
      at: centre(document.querySelector('.table .strip .middle')!.getBoundingClientRect()),
      // None in AMOLED mode.
      rings: [document.querySelector('.table .backdrop, .table .slim-device')!.getBoundingClientRect()].filter(r => r.width > 0).map(centre)[0] ?? null,
      belongs: { x: table.x + table.width / 2, y: slim ? table.y + table.height / 2 : (firstRow + below) / 2 },
    }
    return { tiles, buttons, orb, deviceInFront, width: innerWidth, height: innerHeight }
  })
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
/** How far a box is from a button's shape; below 0 it is under the button. A circle and a bar are both a smaller box with `radius` around it. */
const reach = (b: Button, box: Box) => {
  const r = Math.min(b.radius, b.width / 2, b.height / 2)
  return Math.hypot(Math.max(b.x + r - (box.x + box.width), box.x - (b.x + b.width - r), 0), Math.max(b.y + r - (box.y + box.height), box.y - (b.y + b.height - r), 0)) - r
}

/** Everything is on the screen and inside its tile, nothing lies on something else, and the buttons in the middle cover nothing. */
export async function expectFits(page: Page, label: string) {
  const { tiles, buttons, orb, deviceInFront, width, height } = await measure(page)
  const problems: string[] = deviceInFront ? ['the device is not behind the names'] : []
  const off = (a: { x: number; y: number }, b: { x: number; y: number }) => `${Math.round(a.x - b.x)}px across, ${Math.round(a.y - b.y)}px along`
  if (Math.hypot(orb.at.x - orb.belongs.x, orb.at.y - orb.belongs.y) > 1) problems.push(`the big button is off the middle by ${off(orb.at, orb.belongs)}`)
  if (orb.rings && Math.hypot(orb.rings.x - orb.at.x, orb.rings.y - orb.at.y) > 1) problems.push(`the rings are off the big button by ${off(orb.rings, orb.at)}`)
  for (const b of buttons) if (b.x < 0 || b.y < 0 || b.x + b.width > width || b.y + b.height > height) problems.push('a button in the middle is off the screen')
  tiles.forEach(({ tile, things }, i) => {
    for (const { what, box } of things) {
      if (box.width === 0) continue
      if (box.x < tile.x - 1 || box.y < tile.y - 1 || box.x + box.width > tile.x + tile.width + 1 || box.y + box.height > tile.y + tile.height + 1) problems.push(`seat ${i}: ${what} sticks out of its tile`)
      if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) problems.push(`seat ${i}: ${what} is off the screen`)
      buttons.forEach(button => reach(button, box) < -1 && problems.push(`seat ${i}: ${what} is under a button`))
    }
    const named = (what: string) => things.filter(thing => thing.what === what && thing.box.width > 0)
    const pairs = [['name', 'life'], ['name', 'field'], ['life', 'field'], ['pill', 'life'], ['bonus', 'name'], ['bonus', 'life'], ['bonus', 'sign'], ['bonus', 'field'],
      ...(['name', 'name pill', 'life', 'field', 'sign', 'bonus'] as const).map(other => ['artist', other] as const)] as const
    for (const [a, b] of pairs) {
      for (const first of named(a === 'pill' ? 'name pill' : a)) for (const second of named(b)) {
        if (overlap(first.box, second.box)) problems.push(`seat ${i}: ${a} and ${b} overlap`)
      }
    }
  })
  expect(problems, label).toEqual([])
}
