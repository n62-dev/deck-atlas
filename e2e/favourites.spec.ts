import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { expectNoPageOverflow } from './helpers.js'
import { phone, test } from './phones.js'

/* The star on a deck's page: favourites on top of Atlas's list, on this phone only (Norman's pick A of mockups/favourite-decks.html). */

const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const names = (page: Page) => page.locator('.found-decks .deck b').allInnerTexts()
const heads = (page: Page) => page.locator('.found-decks .kit-head').allInnerTexts()

test('a tap on the star puts a deck on top of the list, kept after a restart, and another takes it off', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await expect(page.locator('.found-decks .deck', { hasText: 'Korvold' })).toHaveCount(1) // the list has loaded
  const before = await names(page)
  expect(await heads(page)).toEqual([])
  await page.locator('.deck', { hasText: 'Korvold' }).first().click()
  const star = deckPage(page).getByRole('button', { name: 'Favourite' })
  await expect(star).toHaveAttribute('aria-pressed', 'false')
  await star.click()
  await expect(star).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await page.getByRole('button', { name: /Atlas/ }).first().click()
  await expect.poll(() => heads(page)).toEqual(['Favourites', 'All decks'])
  expect(await names(page)).toEqual(['Korvold', ...before.filter(name => name !== 'Korvold')])
  await expectNoPageOverflow(page)
  // A search keeps the head over what it finds.
  await page.getByRole('searchbox').or(page.getByRole('textbox')).first().fill('korv')
  await expect.poll(() => heads(page)).toEqual(['Favourites'])
  await page.locator('.deck', { hasText: 'Korvold' }).first().click()
  await star.click()
  await deckPage(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect.poll(() => heads(page)).toEqual([])
})
