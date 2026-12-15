import { expect, test } from '@playwright/test'
import { expectNoPageOverflow, openSetup } from './helpers.js'

test('the four tabs open their screens and the setup is kept', async ({ page }) => {
  await openSetup(page)
  const tabs = page.getByRole('navigation', { name: 'Main' })
  await expect(tabs.getByRole('button')).toHaveText(['Atlas', 'Battlefield', 'Chronicle', 'Settings'])
  await page.getByRole('textbox', { name: 'Player 1 name' }).fill('Alice')

  for (const name of ['Atlas', 'Chronicle', 'Settings']) {
    await tabs.getByRole('button', { name }).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Set up your game' })).toBeHidden()
    await expectNoPageOverflow(page)
  }
  await expect(page.getByText('Copyright (c) 2026 slicedearth')).toBeVisible()

  await tabs.getByRole('button', { name: 'Battlefield' }).click()
  await expect(page.getByRole('textbox', { name: 'Player 1 name' })).toHaveValue('Alice')
})

test('the tab bar hides during a game', async ({ page }) => {
  await openSetup(page)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden()
})
