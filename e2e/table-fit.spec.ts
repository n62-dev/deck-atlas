import { expect, test, type Page } from '@playwright/test'
import { knockOut, startGame } from './helpers.js'

test.use({ serviceWorkers: 'block' })
// The font CI has, wider than most phones' own: what fits in it fits on the phones too, and the test finds the same on every computer.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const wide = document.createElement('style'); wide.textContent = '* { font-family: "DejaVu Sans" !important }'; document.head.append(wide)
  }))
})

/** Phones from small to large; the table must fit on all of them, with every number of players. */
const SIZES = [{ width: 360, height: 620 }, { width: 360, height: 640 }, { width: 375, height: 667 }, { width: 390, height: 800 }, { width: 412, height: 915 }]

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
    return { tiles, buttons, deviceInFront, width: innerWidth, height: innerHeight }
  })
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
/** How far a box is from a button's shape; below 0 it is under the button. A circle and a bar are both a smaller box with `radius` around it. */
const reach = (b: Button, box: Box) => {
  const r = Math.min(b.radius, b.width / 2, b.height / 2)
  return Math.hypot(Math.max(b.x + r - (box.x + box.width), box.x - (b.x + b.width - r), 0), Math.max(b.y + r - (box.y + box.height), box.y - (b.y + b.height - r), 0)) - r
}

/** Everything is on the screen and inside its tile, nothing lies on something else, and the buttons in the middle cover nothing. */
async function expectFits(page: Page, label: string) {
  const { tiles, buttons, deviceInFront, width, height } = await measure(page)
  const problems: string[] = deviceInFront ? ['the device is not behind the names'] : []
  for (const b of buttons) if (b.x < 0 || b.y < 0 || b.x + b.width > width || b.y + b.height > height) problems.push('a button in the middle is off the screen')
  tiles.forEach(({ tile, things }, i) => {
    for (const { what, box } of things) {
      if (box.width === 0) continue
      if (box.x < tile.x - 1 || box.y < tile.y - 1 || box.x + box.width > tile.x + tile.width + 1 || box.y + box.height > tile.y + tile.height + 1) problems.push(`seat ${i}: ${what} sticks out of its tile`)
      if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) problems.push(`seat ${i}: ${what} is off the screen`)
      buttons.forEach(button => reach(button, box) < -1 && problems.push(`seat ${i}: ${what} is under a button`))
    }
    const named = (what: string) => things.filter(thing => thing.what === what && thing.box.width > 0)
    for (const [a, b] of [['name', 'life'], ['name', 'field'], ['life', 'field'], ['pill', 'life'], ['bonus', 'name'], ['bonus', 'life'], ['bonus', 'sign'], ['bonus', 'field']] as const) {
      for (const first of named(a === 'pill' ? 'name pill' : a)) for (const second of named(b)) {
        if (overlap(first.box, second.box)) problems.push(`seat ${i}: ${a} and ${b} overlap`)
      }
    }
  })
  expect(problems, label).toEqual([])
}

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} players: nothing is cut off or covered, from a small phone to a big one`, async ({ page }) => {
    await startGame(page, count)
    for (const size of SIZES) {
      await page.setViewportSize(size)
      await page.waitForTimeout(150)
      await expectFits(page, `${count} players at ${size.width}x${size.height}, nobody chosen yet`)
    }
    // Once somebody starts, "starts" goes away from the names.
    await page.locator('[data-player-id="0"] .name').click()
    for (const size of SIZES) {
      await page.setViewportSize(size)
      await page.waitForTimeout(150)
      await expectFits(page, `${count} players at ${size.width}x${size.height}, game on`)
    }
  })
}

test('Two-Headed Giant: the teams, the teammate cells and 60 life fit from a small phone to a big one', async ({ page }) => {
  await startGame(page, 4)
  await page.evaluate(() => {
    const key = 'deck-atlas-running-game'
    const game = JSON.parse(localStorage.getItem(key)!)
    game.setup.sides = [0, 1, 1, 0]
    game.setup.startingLife = 60
    game.timeline = [{ at: 1, kind: 'first', seat: 0, direction: 'clockwise' }]
    localStorage.setItem(key, JSON.stringify(game))
  })
  await page.reload()
  await expect(page.locator('[data-player-id="3"]')).toHaveClass(/turn/)
  for (const size of SIZES) {
    await page.setViewportSize(size)
    await page.waitForTimeout(150)
    await expectFits(page, `Two-Headed Giant at ${size.width}x${size.height}`)
  }
})

/** The game on the table with `first` going first and the turns going `direction`, as after a reload. */
async function gameOn(page: Page, first: number, direction: 'clockwise' | 'counterclockwise', balance: boolean) {
  await page.evaluate(([first, direction, balance]) => {
    const key = 'deck-atlas-running-game'
    const game = JSON.parse(localStorage.getItem(key)!)
    game.setup.turnOrderBalance = balance
    game.timeline = [{ at: 1, kind: 'first', seat: first, direction: 'clockwise' }, { at: 2, kind: 'first', seat: first, direction }]
    localStorage.setItem(key, JSON.stringify(game))
  }, [first, direction, balance] as const)
  await page.reload()
  await expect(page.locator(`[data-player-id="${first}"]`)).toHaveClass(/turn/)
  await expect(page.locator('.table .bonus')).toHaveCount(balance ? (await page.locator('.table .seat').count() === 3 ? 1 : 2) : 0)
}

// Without turn order balance only 5 and 6 players go through every first player: there the arc stands somewhere else for each.
for (const { count, balance } of [3, 4, 5, 6].flatMap(count => (count < 5 ? [true] : [true, false]).map(balance => ({ count, balance })))) {
  test(`${count} players ${balance ? 'with' : 'without'} turn order balance: everything fits, whoever goes first and whichever way`, async ({ page }) => {
    test.slow()
    await startGame(page, count)
    for (const direction of ['clockwise', 'counterclockwise'] as const) {
      for (let first = 0; first < count; first++) {
        await gameOn(page, first, direction, balance)
        for (const size of SIZES) {
          await page.setViewportSize(size)
          await page.waitForTimeout(100)
          await expectFits(page, `${count} players at ${size.width}x${size.height}, seat ${first} first, ${direction}`)
        }
      }
    }
  })
}

for (const count of [2, 5, 6]) {
  test(`${count} players: gravestones, the player window and the menu fit on a small phone`, async ({ page }) => {
    await page.setViewportSize(SIZES[0])
    await startGame(page, count)

    // The window and the menu turn to every side, and stay on the screen.
    const inside = async (selector: string, label: string) => {
      const box = (await page.locator(selector).boundingBox())!
      expect(box.x, label).toBeGreaterThanOrEqual(0)
      expect(box.y, label).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, label).toBeLessThanOrEqual(SIZES[0].width)
      expect(box.y + box.height, label).toBeLessThanOrEqual(SIZES[0].height)
    }
    for (const seat of [0, count - 1]) {
      await page.locator(`[data-player-id="${seat}"]`).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
      await inside('.pw', `the window of seat ${seat}`)
      await page.getByRole('button', { name: 'Close' }).click()
    }
    await page.getByRole('button', { name: 'Menu' }).click()
    for (let turn = 0; turn < count; turn++) {
      await inside('.menu-box', `the menu, turned ${turn} times`)
      await page.getByRole('button', { name: 'Turn to another side' }).click()
    }
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Close' }).click()

    // Everyone but two are out: every gravestone fits its tile and lies under no button.
    for (let seat = 1; seat < count - 1; seat++) await knockOut(page, seat, 'Card effect')
    const found = await page.evaluate(() => {
      const problems: string[] = []
      const buttons = [...document.querySelectorAll('.table .strip button')].map(el => {
        const rect = el.getBoundingClientRect(), corner = getComputedStyle(el).borderTopLeftRadius
        return { rect, radius: Math.min(corner.endsWith('%') ? (rect.width * parseFloat(corner)) / 100 : parseFloat(corner), rect.width / 2, rect.height / 2) }
      })
      for (const gone of document.querySelectorAll('.table .gone')) {
        const tile = gone.closest('.seat')!.getBoundingClientRect()
        for (const part of gone.querySelectorAll('.stone, .stone *, .epitaph > *')) {
          const r = part.getBoundingClientRect()
          if (r.left < tile.left - 1 || r.right > tile.right + 1 || r.top < tile.top - 1 || r.bottom > tile.bottom + 1) problems.push(`${part.className || part.tagName} sticks out`)
          // The stone's own box has rounded corners, so only what stands on it counts.
          if (part.matches('.stone')) continue
          // A line of text that wraps leaves its box wider than the text, so for text the lines themselves count (a wider font showed this on CI).
          const seen = part.matches('strong, p') ? (() => { const range = document.createRange(); range.selectNodeContents(part); return range.getBoundingClientRect() })() : r
          for (const { rect: b, radius } of buttons) {
            const depth = radius - Math.hypot(Math.max(b.left + radius - seen.right, seen.left - (b.right - radius), 0), Math.max(b.top + radius - seen.bottom, seen.top - (b.bottom - radius), 0))
            if (depth > 3) problems.push(`${part.className || part.tagName} is under a button by ${Math.round(depth)}px`)
          }
        }
      }
      return problems
    })
    expect(found).toEqual([])
  })
}
