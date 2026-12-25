import { expect, test, type Page } from '@playwright/test'
import { gameOn, layoutProblems, resize, SIZES, unreachable, wideFont, ZOOM_150, ZOOM_200 } from './fit.js'
import { chooseGame, openStart, pick, pickByHand, seatEveryone, startGame } from './helpers.js'

/* The ping orb (Norman, 2026-12-25): a tap takes 1 life from every opponent of whoever's turn it is; held, a window asks how much, and Drain gives it back. */

test.use({ serviceWorkers: 'block' })

const orb = (page: Page) => page.getByRole('button', { name: 'Ping', exact: true }).and(page.locator('.torb'))
const lives = (page: Page) => page.locator('[data-life-total]')
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Ping' })
const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' })
async function hold(page: Page) {
  await orb(page).hover()
  await page.mouse.down()
  await expect(dialog(page)).toBeVisible()
  await page.mouse.up()
}
async function undo(page: Page, words: string) {
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(menu(page).getByRole('button', { name: /^Undo/ })).toContainText(words)
  await menu(page).getByRole('button', { name: /^Undo/ }).click()
  await menu(page).getByRole('button', { name: 'Close' }).click()
}

for (const count of [2, 4, 6]) {
  test(`${count} players: a tap pings every opponent at once, three are one change, and End turn moves it to the next player`, async ({ page }) => {
    await startGame(page, count)
    await gameOn(page, 0, 'clockwise', false)
    const others = (life: string) => Array.from({ length: count }, (_, i) => (i === 0 ? '40' : life))
    await orb(page).click()
    await expect(lives(page)).toHaveText(others('39'))
    await expect(dialog(page)).toHaveCount(0)
    await expect(page.locator('.delta')).toHaveCount(count - 1)
    await orb(page).click()
    await orb(page).click()
    await expect(lives(page)).toHaveText(others('37'))
    await page.reload()
    await expect(lives(page)).toHaveText(others('37'))
    await undo(page, '−3 life')
    await expect(lives(page)).toHaveText(others('40'))
    await page.getByRole('button', { name: 'End turn 1' }).click()
    await orb(page).click()
    await expect(lives(page)).toHaveText(Array.from({ length: count }, (_, i) => (i === 1 ? '40' : '39')))
  })
}

test('held: the amount, then Ping or Drain; one Undo takes all of it back; closed, nothing happens', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false)
  await hold(page)
  await expect(lives(page)).toHaveText(['40', '40', '40', '40'])
  const buttons = dialog(page).locator('.pill')
  await dialog(page).getByRole('button', { name: 'Less' }).click()
  await expect(buttons).toHaveText(['Ping', 'Drain, gain 1', 'Drain, gain 3'])
  for (let i = 0; i < 2; i++) await dialog(page).getByRole('button', { name: 'More' }).click()
  await expect(buttons).toHaveText(['Ping', 'Drain, gain 3', 'Drain, gain 9'])
  await page.goBack()
  await expect(dialog(page)).toBeHidden()
  await expect(lives(page)).toHaveText(['40', '40', '40', '40'])

  await hold(page)
  await dialog(page).getByRole('button', { name: 'More' }).click()
  await dialog(page).getByRole('button', { name: 'Drain, gain 6' }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(lives(page)).toHaveText(['46', '38', '38', '38'])
  await undo(page, 'Player 2, Player 3, Player 4: −2 life. Player 1: +6 life')
  await expect(lives(page)).toHaveText(['40', '40', '40', '40'])
  await hold(page)
  await dialog(page).getByRole('button', { name: 'More' }).click()
  await dialog(page).getByRole('button', { name: 'Ping', exact: true }).click()
  await expect(lives(page)).toHaveText(['40', '38', '38', '38'])
})

test('Two-Headed Giant: the other team loses it for both players; before anyone starts the orb does nothing', async ({ page }) => {
  await pickByHand(page)
  await openStart(page, 4)
  await chooseGame(page, { type: 'Two-Headed Giant' })
  await seatEveryone(page, 4)
  await page.getByRole('button', { name: 'Start game' }).click()
  await orb(page).click()
  await pick(page, 0)
  await expect(lives(page)).toHaveText(['60', '60', '60', '60'])
  await orb(page).click()
  await expect(lives(page)).toHaveText(['60', '58', '58', '60'])
})

test('burn-in protection: the first tap only brings the orb back, the second pings', async ({ page }) => {
  await startGame(page, 4)
  await gameOn(page, 0, 'clockwise', false)
  await page.evaluate(() => {
    const key = 'deck-atlas-preferences'
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), oled: true }))
  })
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-amoled')
  await expect(page.locator('.strip')).not.toHaveClass(/awake/)
  await orb(page).click()
  await expect(page.locator('.strip')).toHaveClass(/awake/)
  await expect(lives(page)).toHaveText(['40', '40', '40', '40'])
  await orb(page).click()
  await expect(lives(page)).toHaveText(['40', '39', '39', '39'])
})

for (const first of [0, 1]) {
  test(`the window fits at every size, facing ${first === 0 ? 'a long side' : 'an end'}`, async ({ page }) => {
    await wideFont(page)
    await startGame(page, first === 0 ? 6 : 2)
    await gameOn(page, first, 'clockwise', false)
    await hold(page)
    // Three figures, the widest it gets.
    await dialog(page).getByRole('button', { name: 'More' }).hover()
    await page.mouse.down()
    await expect(dialog(page).locator('[data-panel-value]')).toHaveText(/^\d{3}$/, { timeout: 15_000 })
    await page.mouse.up()
    for (const size of [...SIZES, ZOOM_150, ZOOM_200, { width: 800, height: 360 }]) {
      await resize(page, size)
      // Zoomed in or sideways it scrolls, and what lies beyond its end counts as cut.
      if (SIZES.includes(size)) expect(await layoutProblems(page, '.pw'), `${size.width} × ${size.height}`).toEqual([])
      expect(await unreachable(page, '.pw'), `${size.width} × ${size.height}`).toEqual([])
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ping-${first}-${size.width}x${size.height}.png` })
    }
  })
}
