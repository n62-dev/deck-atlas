import { expect, test, type Page } from '@playwright/test'
import { discardGame, expectNoPageOverflow, openStart, seat, startGame } from './helpers.js'
import { openSettingsTopic, openTopic } from './phones.js'

/* Settings, Display: the bar with 4 tabs instead of the atlas device, per phone. */

test.use({ serviceWorkers: 'block' })

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Main' })
const wayBack = (page: Page) => page.getByRole('button', { name: /^Back to the atlas/ })
const homeScreen = (page: Page) => page.getByRole('group', { name: 'Home navigation' })

async function useTabBar(page: Page) {
  await openSettingsTopic(page, 'Display')
  await expect(homeScreen(page).getByRole('button', { name: 'Atlas' })).toHaveAttribute('aria-pressed', 'true')
  await homeScreen(page).getByRole('button', { name: 'Bar with 4 tabs' }).click()
  await expect(tabs(page)).toBeVisible()
  await expect(wayBack(page)).toBeHidden()
}

test('with the tab bar the four tabs open their screens, the start screen is kept, and it stays after a reload', async ({ page }) => {
  await openStart(page, 4)
  await seat(page, 0, 'Player 3', 'Deck 3')
  await useTabBar(page)
  await expect(tabs(page).getByRole('button')).toHaveText(['Atlas', 'Battlefield', 'Chronicle', 'Settings'])

  for (const name of ['Atlas', 'Chronicle', 'Settings']) {
    await tabs(page).getByRole('button', { name }).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start game' })).toBeHidden()
    await expectNoPageOverflow(page)
  }
  await openTopic(page, 'About')
  await page.getByText('Licence', { exact: true }).click()
  await expect(page.getByText('Copyright (c) 2026 slicedearth')).toBeVisible()

  await tabs(page).getByRole('button', { name: 'Battlefield' }).click()
  await expect(page.locator('[data-seat="0"]')).toContainText('Player 3')

  // The window for a new game still opens from the start screen, without the tab bar; the way back, its Back, returns to the table.
  await page.getByRole('button', { name: /^Type of game/ }).click()
  await expect(page.getByRole('dialog', { name: 'New game' })).toBeVisible()
  await expect(tabs(page)).toBeHidden()
  await page.getByRole('button', { name: /^Back to the start screen/ }).click()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  await expect(tabs(page)).toBeVisible()

  // Kept on this phone: the app opens on Battlefield with the bar.
  await page.reload()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  await expect(tabs(page).locator('[aria-current="page"]')).toHaveText('Battlefield')

  // And back to the atlas.
  await tabs(page).getByRole('button', { name: 'Settings' }).click()
  await openTopic(page, 'Display')
  await homeScreen(page).getByRole('button', { name: 'Atlas' }).click()
  await expect(tabs(page)).toBeHidden()
  await expect(wayBack(page)).toBeVisible()
})

test('the device at the bottom edge and the tab bar hide during a game', async ({ page }) => {
  await startGame(page, 3)
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(wayBack(page)).toBeHidden()
  await expect(tabs(page)).toBeHidden()

  await discardGame(page)
  await useTabBar(page)
  await tabs(page).getByRole('button', { name: 'Battlefield' }).click()
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(tabs(page)).toBeHidden()
})
