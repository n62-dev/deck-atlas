import { expect, test } from '@playwright/test'
import { expectNoPageOverflow, openStart, seat, startGame } from './helpers.js'

test('the four tabs open their screens and the start screen is kept', async ({ page }) => {
  await openStart(page, 4)
  const tabs = page.getByRole('navigation', { name: 'Main' })
  await expect(tabs.getByRole('button')).toHaveText(['Atlas', 'Battlefield', 'Chronicle', 'Settings'])
  await seat(page, 0, 'Player 3', 'Deck 3')

  for (const name of ['Atlas', 'Chronicle', 'Settings']) {
    await tabs.getByRole('button', { name }).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start game' })).toBeHidden()
    await expectNoPageOverflow(page)
  }
  await page.getByText('Licence', { exact: true }).click()
  await expect(page.getByText('Copyright (c) 2026 slicedearth')).toBeVisible()

  await tabs.getByRole('button', { name: 'Battlefield' }).click()
  await expect(page.locator('[data-seat="0"]')).toContainText('Player 3')
})

test('the tab bar hides during a game', async ({ page }) => {
  await startGame(page, 3)
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden()
})
