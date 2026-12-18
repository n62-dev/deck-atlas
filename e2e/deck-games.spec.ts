import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith } from './atlas-group.js'
import { chosenFilters } from './filters.js'
import { expectNoPageOverflow } from './helpers.js'
import { phone, test } from './phones.js'

/* A deck's page opens Chronicle (fb-9): Record and "All games" open Games with the deck chosen, a last game its page; back returns. */

const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const gamePage = (page: Page) => page.getByRole('region', { name: 'Game' })
const openDeck = (page: Page, name: string) => page.locator('.deck', { hasText: name }).first().click()
const shownView = (page: Page) => page.getByRole('group', { name: 'Show' }).locator('[aria-pressed=true]')

test('Record and "All games" open Games with the deck chosen; back, on the screen or Android’s, returns to the deck’s page', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openDeck(page, 'Krenko')
  // Krenko's record as a button with a chevron at its end.
  const record = deckPage(page).locator('button.record')
  await expect(record).toHaveText(/1 of 2\s*games/)
  await expect(record.locator('svg')).toHaveCount(1)
  await record.click()

  await expect(deckPage(page)).toHaveCount(0)
  await expect(shownView(page)).toHaveText('Games')
  // A blue chosen chip with the deck's name, and its 3 games of 4: the night without Krenko is hidden.
  await expect(chosenFilters(page).getByRole('button')).toHaveText(['Krenko', ''])
  await expect(chosenFilters(page)).toContainText('3 of 4')
  await expect(page.locator('.night-head')).toHaveCount(3)
  await expectNoPageOverflow(page)

  await page.goBack()
  await expect(deckPage(page).getByRole('heading', { name: 'Krenko' })).toBeVisible()
  await deckPage(page).getByRole('button', { name: 'All games' }).click()
  await expect(chosenFilters(page).getByRole('button')).toHaveText(['Krenko', ''])
  // A game opened from there, then back twice: the list, then the deck.
  await page.locator('.night-head').first().click()
  await page.locator('.night-games .game').first().click()
  await expect(gamePage(page)).toBeVisible()
  await gamePage(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(gamePage(page)).toHaveCount(0)
  await expect(shownView(page)).toHaveText('Games')
  await page.goBack()
  await expect(deckPage(page).getByRole('heading', { name: 'Krenko' })).toBeVisible()
  await page.goBack()
  await expect(deckPage(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Atlas' })).toBeVisible()
})

test('a last game opens its page in Chronicle; its Back returns to the deck’s page; a deck without games has no "Last games"', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openDeck(page, 'Krenko')
  await expect(deckPage(page).getByRole('heading', { name: 'Last games' })).toBeVisible()
  const rows = deckPage(page).locator('.row')
  // Newest first: the evening's day, who won, the table size; then "All games" with how many.
  await expect(rows.locator('.what b')).toHaveText(['Tobin won', 'Isolde won', 'Wren won', 'All games'])
  await expect(rows.locator('.what small')).toHaveText([/^\w{3} \d+ \w{3}$/, /^\w{3} \d+ \w{3}$/, /^\w{3} \d+ \w{3}$/])
  await expect(rows.locator('.size')).toHaveText(['3 players', '3 players', '4 players', '3'])
  await expectNoPageOverflow(page)

  await rows.nth(1).click()
  await expect(gamePage(page)).toBeVisible()
  await expect(gamePage(page)).toContainText('Isolde')
  await gamePage(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(deckPage(page).getByRole('heading', { name: 'Krenko' })).toBeVisible()
  await expect(gamePage(page)).toHaveCount(0)

  await deckPage(page).getByRole('button', { name: 'Back', exact: true }).click()
  await page.locator('details.unstyled summary').click()
  await openDeck(page, 'Lathril')
  await expect(deckPage(page)).toContainText('No games yet.')
  await expect(deckPage(page).locator('.record')).not.toHaveRole('button')
  await expect(deckPage(page).getByRole('heading', { name: 'Last games' })).toHaveCount(0)
})

test('last games and Record pressed with several fingers at once: one screen opens, and back works', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await openDeck(page, 'Krenko')
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const centre = async (target: ReturnType<Page['locator']>, id: number) => {
    const box = (await target.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  await deckPage(page).locator('.row').last().scrollIntoViewIfNeeded()
  const fingers = [await centre(deckPage(page).locator('.row').nth(0), 1), await centre(deckPage(page).locator('.row').nth(2), 2), await centre(deckPage(page).locator('.row').last(), 3)]
  for (let n = 1; n <= fingers.length; n++) await touch('touchStart', fingers.slice(0, n))
  await touch('touchEnd', fingers.slice(1))
  await touch('touchEnd', fingers.slice(0, 1))
  await page.waitForTimeout(300)
  // At most one screen above the deck's page; back finds the deck's page again.
  const opened = (await gamePage(page).count()) + Number(await deckPage(page).count() === 0 && await gamePage(page).count() === 0)
  expect(opened).toBeLessThanOrEqual(1)
  if (await deckPage(page).count() === 0 || await gamePage(page).count() > 0) await page.goBack()
  if (await gamePage(page).count() > 0) await page.goBack()
  await expect(deckPage(page).getByRole('heading', { name: 'Krenko' })).toBeVisible()
  await deckPage(page).locator('.row').first().tap()
  await expect(gamePage(page)).toBeVisible()
})
