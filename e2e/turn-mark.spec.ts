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

for (const count of [2, 3, 5, 6]) {
  test(`${count} players: the mark covers the angle the tile takes from the middle, whoever\'s turn it is`, async ({ page }) => {
    await startGame(page, count)
    await page.getByRole('button', { name: 'Who starts?' }).click()
    await page.locator('[data-player-id="0"]').getByRole('button', { name: /starts/ }).click()
    const second = page.locator('.table .name.may-start').first()
    if (await second.count()) await second.click()
    for (let turn = 0; turn < count; turn++) {
      const label = `${count} players, seat ${turn}`
      const corners = await tileAngles(page)
      if (count < 5) {
        // The round button: its arc ends where the outermost corners are seen.
        const [start, end] = await markEnds(page)
        const width = (end - start + 360) % 360
        expect(Math.min(...corners.map(corner => near(corner, start))), label).toBeLessThan(1)
        expect(Math.min(...corners.map(corner => near(corner, end))), label).toBeLessThan(1)
        expect(width, label).toBeGreaterThan(80)
      } else {
        // The slim bar: every point of the mark lies within those angles.
        const outside = await page.evaluate(([low, high]) => {
          const middle = document.querySelector('.table .strip .middle')!.getBoundingClientRect()
          const path = document.querySelector<SVGPathElement>('.table .strip .turnmark path')!
          let count = 0
          for (let l = 0; l <= path.getTotalLength(); l += 2) {
            const p = path.getPointAtLength(l)
            const angle = (((Math.atan2(p.x, -p.y) * 180) / Math.PI) % 360 + 360) % 360
            if (((angle - low + 360) % 360) > ((high - low + 360) % 360) + 1) count++
          }
          return { count, length: path.getTotalLength(), size: middle.width }
        }, spanOf(corners))
        expect(outside.count, label).toBe(0)
        expect(outside.length, label).toBeGreaterThan(outside.size)
      }
      await passTurn(page)
    }
  })
}

/** The smallest arc that holds every one of these angles: from its first to its last, clockwise. */
function spanOf(angles: number[]): [number, number] {
  const sorted = [...angles].sort((a, b) => a - b)
  const gaps = sorted.map((angle, i) => (i === sorted.length - 1 ? sorted[0] + 360 : sorted[i + 1]) - angle)
  const widest = gaps.indexOf(Math.max(...gaps))
  return [sorted[(widest + 1) % sorted.length], sorted[widest]]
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
