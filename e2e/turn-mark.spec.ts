import { expect, test, type Page } from '@playwright/test'
import { passTurn, startGame } from './helpers.js'

test.use({ serviceWorkers: 'block' })

/*
 * Norman's phone test (et-33): the mark for whose turn it is covers the angle that player's tile takes, seen from the middle of the big button
 * (a quarter with 4 players, half with a tile across the table); and day or night shows as a big sun or moon behind End turn.
 */

/** Where the mark runs, in degrees clockwise from the top seen from the middle of the big button: its two ends, from the first. */
function markEnds(page: Page) {
  return page.evaluate(() => {
    const path = document.querySelector<SVGPathElement>('.table .strip .turnmark path')!
    const turn = parseFloat(getComputedStyle(path.ownerSVGElement!).rotate) || 0
    const at = (length: number) => {
      const p = path.getPointAtLength(length)
      return (((Math.atan2(p.x, -p.y) * 180) / Math.PI + turn) % 360 + 360) % 360
    }
    return [at(0), at(path.getTotalLength())]
  })
}

/** The angles from the middle of the big button to the corners of the tile whose turn it is, half the gap of 5 px round it included. */
function tileAngles(page: Page) {
  return page.evaluate(() => {
    const middle = document.querySelector('.table .strip .middle')!.getBoundingClientRect()
    const [mx, my] = [middle.x + middle.width / 2, middle.y + middle.height / 2]
    const tile = document.querySelector('.table .seat.turn')!.getBoundingClientRect()
    return [[tile.left - 2.5, tile.top - 2.5], [tile.right + 2.5, tile.top - 2.5], [tile.left - 2.5, tile.bottom + 2.5], [tile.right + 2.5, tile.bottom + 2.5]]
      .filter(([x, y]) => Math.hypot(x - mx, y - my) > 3)
      .map(([x, y]) => (((Math.atan2(x - mx, -(y - my)) * 180) / Math.PI) % 360 + 360) % 360)
  })
}

const near = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)

test('4 players: the mark is a quarter of the ring, from line to line, facing whoever\'s turn it is', async ({ page }) => {
  await startGame(page, 4)
  await page.getByRole('button', { name: 'Who starts?' }).click()
  await page.locator('[data-player-id="0"]').getByRole('button', { name: /starts/ }).click()
  await page.locator('[data-player-id="1"]').getByRole('button', { name: /second/ }).click()
  // Clockwise from the top left: up-left, up-right, down-right, down-left.
  for (const [from, to] of [[270, 0], [0, 90], [90, 180], [180, 270]]) {
    const [start, end] = await markEnds(page)
    expect(near(start, from), `from ${from}°`).toBeLessThan(1)
    expect(near(end, to), `to ${to}°`).toBeLessThan(1)
    await passTurn(page)
  }
})

for (const count of [2, 3]) {
  test(`${count} players: the mark covers the angle the tile takes from the middle, whoever\'s turn it is`, async ({ page }) => {
    await startGame(page, count)
    await page.getByRole('button', { name: 'Who starts?' }).click()
    await page.locator('[data-player-id="0"]').getByRole('button', { name: /starts/ }).click()
    const second = page.locator('.table .name.may-start').first()
    if (await second.count()) await second.click()
    for (let turn = 0; turn < count; turn++) {
      const label = `${count} players, seat ${turn}`
      const corners = await tileAngles(page)
      // The round button: its arc ends where the outermost corners are seen.
      const [start, end] = await markEnds(page)
      const width = (end - start + 360) % 360
      expect(Math.min(...corners.map(corner => near(corner, start))), label).toBeLessThan(1)
      expect(Math.min(...corners.map(corner => near(corner, end))), label).toBeLessThan(1)
      expect(width, label).toBeGreaterThan(80)
      await passTurn(page)
    }
  })
}

for (const count of [5, 6]) {
  test(`${count} players: the slim bar's mark runs from gap line to gap line, and the seats' pieces meet round the ring`, async ({ page }) => {
    await startGame(page, count)
    await page.getByRole('button', { name: 'Who starts?' }).click()
    await page.locator('[data-player-id="0"]').getByRole('button', { name: /starts/ }).click()
    const second = page.locator('.table .name.may-start').first()
    if (await second.count()) await second.click()
    const pieces: { start: number[]; end: number[] }[] = []
    for (let turn = 0; turn < count; turn++) {
      const label = `${count} players, seat ${turn}`
      // The mark's points every 2 px and its ends, from the bar's middle, and the tile with half the gap of 5 px round it.
      const mark = await page.evaluate(() => {
        const middle = document.querySelector('.table .strip .middle')!.getBoundingClientRect()
        const [mx, my] = [middle.x + middle.width / 2, middle.y + middle.height / 2]
        const tile = document.querySelector('.table .seat.turn')!.getBoundingClientRect()
        const path = document.querySelector<SVGPathElement>('.table .strip .turnmark path')!
        const length = path.getTotalLength()
        const at = (l: number) => { const p = path.getPointAtLength(l); return [p.x, p.y] }
        const points = Array.from({ length: Math.floor(length / 2) + 1 }, (_, i) => at(i * 2))
        return { points, start: at(0), end: at(length), length, size: middle.width,
          box: [tile.left - 2.5 - mx, tile.top - 2.5 - my, tile.right + 2.5 - mx, tile.bottom + 2.5 - my] }
      })
      const [left, top, right, bottom] = mark.box
      const inside = ([x, y]: number[]) => x >= left - 0.5 && x <= right + 0.5 && y >= top - 0.5 && y <= bottom + 0.5
      const onEdge = ([x, y]: number[]) => inside([x, y]) && Math.min(Math.abs(x - left), Math.abs(x - right), Math.abs(y - top), Math.abs(y - bottom)) < 0.5
      expect(mark.points.filter(point => !inside(point)), label).toEqual([])
      expect(onEdge(mark.start) && onEdge(mark.end), label).toBe(true)
      expect(mark.length, label).toBeGreaterThan(mark.size / 2)
      pieces.push(mark)
      await passTurn(page)
    }
    // Every piece ends where another begins: round the table they cover the ring, with no hole between seats.
    for (const piece of pieces) expect(pieces.some(next => Math.hypot(next.start[0] - piece.end[0], next.start[1] - piece.end[1]) < 0.5)).toBe(true)
  })
}

test('day or night: a big sun or moon behind End turn, faint; none without it', async ({ page }) => {
  await startGame(page, 4)
  const middle = page.getByRole('button', { name: /^(Who starts\?|End turn)/ })
  await expect(middle.locator('.sky')).toHaveCount(0)
  const window = async (from: string) => {
    await page.locator('[data-player-id="0"]').getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: from, exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  }
  await window('Day/night')
  const sky = middle.locator('svg.sky')
  await expect(sky).toHaveClass(/lucide-sun/)
  await expect(sky).toHaveCSS('opacity', '0.2')
  const [button, picture] = [(await middle.boundingBox())!, (await sky.boundingBox())!]
  expect(picture.width / button.width).toBeGreaterThan(0.8)
  await window('Day')
  await expect(sky).toHaveClass(/lucide-moon/)
})
