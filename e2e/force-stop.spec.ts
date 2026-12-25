import { expect, test, type Page } from '@playwright/test'
import { discardGame, startGame } from './helpers.js'

/* A browser stopped by force loses what it hadn't written to the disk of `localStorage` yet; the running game's second copy brings it back (src/db/table-copy.ts). Here the old
   text is put back by hand, as the disk would have it. */
test.use({ serviceWorkers: 'block' })

const life = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"] [data-life-total]`)
const minus = (page: Page) => page.getByRole('button', { name: 'Decrease Player 1\'s life' })
const kept = (page: Page) => page.evaluate(() => {
  const key = Object.keys(localStorage).find(name => name.endsWith('-running-game'))!
  return { key, text: localStorage.getItem(key)! }
})
const putBack = (page: Page, { key, text }: { key: string; text: string }) => page.evaluate(([key, text]) => localStorage.setItem(key, text), [key, text])

test('the latest changes at the table come back, and the game goes on from there', async ({ page }) => {
  await startGame(page, 3)
  await minus(page).click()
  await expect(life(page, 0)).toHaveText('39')
  const early = await kept(page)
  for (let tap = 0; tap < 4; tap++) await minus(page).click()
  await expect(life(page, 0)).toHaveText('35')
  await page.waitForTimeout(300)
  await putBack(page, early)
  await page.reload()
  await expect(life(page, 0)).toHaveText('35')
  await minus(page).click()
  await page.reload()
  await expect(life(page, 0)).toHaveText('34')
})

test('a discarded game stays gone', async ({ page }) => {
  await startGame(page, 3)
  await minus(page).click()
  await expect(life(page, 0)).toHaveText('39')
  const running = await kept(page)
  await discardGame(page)
  await page.waitForTimeout(300)
  await putBack(page, running)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  await expect(life(page, 0)).toHaveCount(0)
})
