import { expect, test, type Page } from '@playwright/test'
import { expectNoPageOverflow, startGame } from './helpers.js'

const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

async function boxes(page: Page, selector: string) {
  return Promise.all((await page.locator(selector).all()).map(async element => (await element.boundingBox())!))
}

/** Where the digits or letters themselves are, not the box that holds them. */
function textBoxes(page: Page, selector: string) {
  return page.evaluate(selector => [...document.querySelectorAll(selector)].map(element => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const { x, y, width, height } = range.getBoundingClientRect()
    return { x, y, width, height }
  }), selector)
}

for (const count of [3, 4]) {
  test(`${count} players: the table fits a tall phone, and the tiles do not overlap each other`, async ({ page }) => {
    await startGame(page, count)
    await expectNoPageOverflow(page)

    const tiles = await boxes(page, '.seat')
    expect(tiles).toHaveLength(count)
    tiles.forEach((tile, i) => tiles.slice(i + 1).forEach(other => expect(overlap(tile, other)).toBe(false)))

    const viewport = page.viewportSize()!
    for (const tile of tiles) {
      expect(tile.x).toBeGreaterThanOrEqual(0)
      expect(tile.y).toBeGreaterThanOrEqual(0)
      expect(tile.x + tile.width).toBeLessThanOrEqual(viewport.width)
      expect(tile.y + tile.height).toBeLessThanOrEqual(viewport.height)
    }
  })
}

test('short landscape keeps the big button and the menu inside the screen', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 })
  await startGame(page, 4)
  await expectNoPageOverflow(page)

  for (const name of ['Menu', /End turn|Who starts/]) {
    const box = await page.getByRole('toolbar', { name: 'Game controls' }).getByRole('button', { name }).boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(667)
    expect(box!.y + box!.height).toBeLessThanOrEqual(375)
  }
})

test('the big button lies where the tiles meet, over no life total and no name', async ({ page }) => {
  await startGame(page, 4)
  const middle = (await page.getByRole('button', { name: /Who starts/ }).boundingBox())!
  for (const selector of ['[data-life-total]', '[data-player-name]']) {
    for (const box of await textBoxes(page, selector)) expect(overlap(middle, box)).toBe(false)
  }
})

test('the odd player at the short end of a table of 3 has the big button clear of their life total and name', async ({ page }) => {
  await startGame(page, 3)
  const middle = (await page.getByRole('button', { name: /Who starts/ }).boundingBox())!
  for (const selector of ['[data-life-total]', '[data-player-name]']) {
    for (const box of await textBoxes(page, selector)) expect(overlap(middle, box)).toBe(false)
  }
})
