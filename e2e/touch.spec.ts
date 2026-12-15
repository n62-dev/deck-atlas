import { expect, test } from '@playwright/test'
import { startGame } from './helpers.js'

test('several fingers at once count once each, and a hold stops when lifted', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  await startGame(page, 4)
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

  // A hold counts in fives, while a tap elsewhere re-renders the table.
  await touch('touchStart', [one])
  await touch('touchStart', [one, three])
  await touch('touchEnd', [three])
  await expect(life(1)).toHaveText('41')
  await expect.poll(async () => Number(await life(0).textContent())).toBeLessThanOrEqual(29)
  await touch('touchEnd', [one])
  const afterHold = await life(0).textContent()
  expect((39 - Number(afterHold)) % 5).toBe(0)
  await page.waitForTimeout(800)
  await expect(life(0)).toHaveText(afterHold!)
})
