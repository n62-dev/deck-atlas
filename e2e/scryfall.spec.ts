import { expect, test, type Page } from '@playwright/test'
import { mockScryfall, openStart } from './helpers.js'

test.use({ serviceWorkers: 'block' })

/** Seat 1 is Player 1's; open the form for a deck that isn't in the Atlas yet. */
async function openNewDeck(page: Page) {
  await page.locator('[data-seat="0"]').click()
  await page.getByRole('dialog', { name: 'Who sits here?' }).getByRole('button', { name: 'Player 1', exact: true }).click()
  await page.getByRole('button', { name: /^Not in the Atlas yet/ }).click()
  await expect(page.getByRole('dialog', { name: /new deck/ })).toBeVisible()
}

test('commander and Background searches use deterministic Scryfall responses, and the new deck takes both', async ({ page }) => {
  await mockScryfall(page)
  await openStart(page, 3)
  await openNewDeck(page)

  const commander = page.getByRole('textbox', { name: 'Commander', exact: true })
  await commander.fill('wilson')
  await page.getByRole('button', { name: /Wilson, Refined Grizzly/ }).click()
  await expect(commander).toHaveValue('Wilson, Refined Grizzly')

  await page.getByRole('button', { name: /Has two commanders/ }).click()
  const background = page.getByRole('textbox', { name: 'Second commander' })
  await background.fill('agent')
  await page.getByRole('button', { name: 'Agent of the Shadow Thieves' }).click()
  await expect(background).toHaveValue('Agent of the Shadow Thieves')

  await page.getByRole('button', { name: 'Add deck' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('[data-seat="0"]')).toContainText('Wilson + Agent of the Shadow Thieves')
})

test('Scryfall failures are visible, and a typed name still makes a deck', async ({ page }) => {
  await page.route('https://api.scryfall.com/**', route =>
    route.fulfill({ status: 429, contentType: 'application/json', body: '{}' })
  )
  await openStart(page, 3)
  await openNewDeck(page)

  await page.getByRole('textbox', { name: 'Commander', exact: true }).fill('Atraxa, Praetors’ Voice')
  await expect(page.getByRole('alert').filter({ hasText: 'Scryfall is unavailable' })).toBeVisible()
  await page.getByRole('button', { name: 'Add deck' }).click()
  await expect(page.locator('[data-seat="0"]')).toContainText('Atraxa')
})
