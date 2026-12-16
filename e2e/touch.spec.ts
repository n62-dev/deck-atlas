import { expect, test } from '@playwright/test'
import { startGame } from './helpers.js'

/*
 * A finger that stays down longer than a moment is a hold, which counts in fives (src/ui/press.ts). So that a slow computer doesn't turn the
 * taps here into holds, the page's clock stands still while fingers are down, and only goes on where a test moves it.
 */
const START = new Date('2026-12-18T20:00:00')
const STILL = new Date('2026-12-18T21:00:00')

test('several fingers at once count once each, and a hold stops when lifted', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await page.clock.install({ time: START })
  await startGame(page, 4)
  await page.clock.pauseAt(STILL)
  const life = (id: number) => page.locator(`[data-player-id="${id}"] [data-life-total]`)
  const finger = async (name: string, id: number) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 3, id }
  }
  const one = await finger("Decrease Player 1's life", 1)
  const two = await finger("Decrease Player 2's life", 2)
  const three = await finger("Increase Player 2's life", 3)
  const client = await page.context().newCDPSession(page)
  // touchStart takes every finger that is down, touchEnd the ones being lifted.
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: (typeof one)[]) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints })

  // Two fingers on one player and one on the other, lifted in a different order.
  await touch('touchStart', [one])
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [two])
  await expect(life(1)).toHaveText('39')
  await expect(life(0)).toHaveText('40')
  await touch('touchEnd', [one])
  await touch('touchEnd', [three])
  await expect(life(0)).toHaveText('39')
  await expect(life(1)).toHaveText('40')

  // A hold counts 5 a step, slowly (COUNT_HOLD in src/ui/press.ts: the first step after 0.5 s, then one every 0.6 s), while other fingers
  // tap elsewhere and re-render the table.
  await touch('touchStart', [one])
  await touch('touchStart', [one, three])
  await touch('touchEnd', [three])
  await expect(life(1)).toHaveText('41')
  await page.clock.runFor(450)
  await expect(life(0)).toHaveText('39')
  await page.clock.runFor(100)
  await expect(life(0)).toHaveText('34')
  await touch('touchStart', [one, two])
  await touch('touchStart', [one, two, three])
  await touch('touchEnd', [two])
  await touch('touchEnd', [three])
  await expect(life(1)).toHaveText('41')
  await page.clock.runFor(500)
  await expect(life(0)).toHaveText('34')
  await page.clock.runFor(100)
  await expect(life(0)).toHaveText('29')
  await touch('touchEnd', [one])
  await page.clock.runFor(1_500)
  await expect(life(0)).toHaveText('29')
})

// With 5 and 6 players the big button is a long bar over the inner edges of the tiles, with the menu button above it.
for (const count of [5, 6]) {
  test(`${count} players: End turn and the menu with other fingers down, and the tiles still count next to the bar`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
    await page.clock.install({ time: START })
    await startGame(page, count)
    const tile = (id: number) => page.locator(`[data-player-id="${id}"]`)
    const life = (id: number) => tile(id).locator('[data-life-total]')
    await tile(0).locator('.name').click()
    await expect(tile(0)).toHaveClass(/turn/)
    await page.clock.pauseAt(STILL)

    const bar = (await page.getByRole('button', { name: /^End turn/ }).boundingBox())!
    expect(bar.height).toBeGreaterThan(bar.width * 3)
    const minus = (await page.getByRole('button', { name: "Decrease Player 3's life" }).boundingBox())!
    const menu = (await page.getByRole('button', { name: 'Menu' }).boundingBox())!
    const middle = (box: { x: number; y: number; width: number; height: number }, id: number) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2, id })
    const life3 = middle(minus, 1)
    // Both ends of the bar belong to it, far from its text.
    const top = { x: bar.x + bar.width / 2, y: bar.y + bar.height * 0.07, id: 2 }
    const bottom = { x: bar.x + bar.width / 2, y: bar.y + bar.height * 0.93, id: 3 }
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: (typeof life3)[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints })

    // A finger stays on a player's minus while two others end a turn each, at either end of the bar.
    await touch('touchStart', [life3])
    await touch('touchStart', [life3, top])
    await touch('touchEnd', [top])
    await expect(tile(1)).toHaveClass(/turn/)
    await touch('touchStart', [life3, bottom])
    await touch('touchEnd', [bottom])
    await expect(tile(2)).toHaveClass(/turn/)
    await touch('touchEnd', [life3])
    await expect(life(2)).toHaveText('39')

    // Two fingers on the bar; the one that slides off onto a tile ends nothing.
    await touch('touchStart', [top])
    await touch('touchStart', [top, bottom])
    await touch('touchMove', [top, { ...bottom, x: bar.x + bar.width + 70 }])
    await touch('touchEnd', [{ ...bottom, x: bar.x + bar.width + 70 }])
    await touch('touchEnd', [top])
    await expect(tile(3)).toHaveClass(/turn/)
    await page.clock.runFor(300)
    await expect(tile(3)).toHaveClass(/turn/)

    // Just beside the bar, under the lines of the device, the tile still takes the tap.
    const beside = { x: bar.x + bar.width + 5, y: bar.y + bar.height * 0.3, id: 4 }
    const owner = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.seat')?.getAttribute('data-player-id') ?? null, beside)
    expect(owner).toBe('2')
    const before = Number(await life(2).textContent())
    await touch('touchStart', [beside])
    await touch('touchEnd', [beside])
    await expect.poll(async () => Math.abs(Number(await life(2).textContent()) - before)).toBe(1)

    // The menu opens while another finger is still down, and no turn is ended with it.
    const held = middle(minus, 5)
    const open = middle(menu, 6)
    await touch('touchStart', [held])
    await touch('touchStart', [held, open])
    await touch('touchEnd', [open])
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    await expect(tile(3)).toHaveClass(/turn/)
    await touch('touchEnd', [held])
  })
}
