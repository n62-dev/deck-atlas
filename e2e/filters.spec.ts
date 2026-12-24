import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records, type Mix } from './atlas-group.js'
import { ZOOM_200 } from './fit.js'
import { chosenFilters, filterButton, filterChip, filterWindow, pickFilter, showButton } from './filters.js'
import { expectNoPageOverflow } from './helpers.js'
import { openTab, phone, test } from './phones.js'

/* The filter window (et-45, design A of mockups/filters.html): one for Atlas and Chronicle, with the chosen filters on the page. */

const names = (page: Page) => page.locator('.found-decks .deck:visible b')
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search decks, players and styles' })
const removeChip = (page: Page, name: string) => chosenFilters(page).getByRole('button', { name: `Remove ${name}`, exact: true })
const clearOnPage = (page: Page) => chosenFilters(page).getByRole('button', { name: 'Clear', exact: true })

/** Twelve players with a deck each, the last of them Wren's. */
const TWELVE = ['Ada', 'Bram', 'Caspian', 'Cora', 'Dex', 'Elio', 'Faye', 'Fenn', 'Isolde', 'Sorrel', 'Tobin', 'Wren']
const twelve = () =>
  records(TWELVE, TWELVE.map((owner, i): [string, string, string, Mix | null, number | null] => [owner, `Commander ${i + 1}`, '', [50, 20, 10, 20], (i % 5) + 1]), [])

test('Atlas: every kind in the window, the count on its main button, a second tap lets go, Clear at its top', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await expect(search(page)).toHaveAttribute('placeholder', 'Search')
  // With nothing chosen the page shows no chips and no count.
  await expect(chosenFilters(page)).toHaveCount(0)

  await filterButton(page).click()
  await expect(filterButton(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(filterWindow(page).getByRole('heading')).toHaveText(['Filter', 'Player', 'Style', 'Bracket', 'Sort'])
  // The players who own a deck, by name; the brackets the decks have, as circles.
  await expect(filterWindow(page).getByRole('group', { name: 'Player' }).getByRole('button')).toHaveText(['Caspian', 'Fenn', 'Isolde', 'Tobin', 'Wren'])
  await expect(filterWindow(page).getByRole('group', { name: 'Bracket' }).getByRole('button')).toHaveText(['2', '3', '4'])
  const circle = (await filterChip(page, 'Bracket', 'Bracket 4').boundingBox())!
  expect(Math.abs(circle.width - circle.height)).toBeLessThan(1)
  await expect(showButton(page)).toHaveText('Show 9 decks')
  await expect(filterWindow(page).getByRole('button', { name: 'Clear' })).toHaveCount(0)

  await filterChip(page, 'Player', 'Tobin').click()
  await expect(showButton(page)).toHaveText('Show 2 decks')
  await filterChip(page, 'Bracket', 'Bracket 4').click()
  await expect(showButton(page)).toHaveText('Show 1 deck')
  // A second tap on the chosen chip lets go of it; another chip of the kind takes its place.
  await filterChip(page, 'Bracket', 'Bracket 4').click()
  await expect(filterChip(page, 'Bracket', 'Bracket 4')).toHaveAttribute('aria-pressed', 'false')
  await expect(showButton(page)).toHaveText('Show 2 decks')
  await filterChip(page, 'Player', 'Isolde').click()
  await expect(filterChip(page, 'Player', 'Tobin')).toHaveAttribute('aria-pressed', 'false')
  // Nothing found: the main button says so and can't be tapped.
  await filterChip(page, 'Style', 'Control').click()
  await expect(showButton(page)).toHaveText('No decks match')
  await expect(showButton(page)).toBeDisabled()
  await filterWindow(page).getByRole('button', { name: 'Clear', exact: true }).click()
  // Only the default order is left chosen.
  await expect(filterWindow(page).locator('[aria-pressed=true]')).toHaveText(['Name'])
  await expect(showButton(page)).toHaveText('Show 9 decks')
  await filterWindow(page).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(filterWindow(page)).toBeHidden()
  await expect(names(page)).toHaveCount(7)
})

test('Atlas: the chosen filters on the page, removed one by one or all with the undo arrow; the search’s × clears only the text', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await pickFilter(page, 'Player', 'Wren')
  await pickFilter(page, 'Bracket', 'Bracket 3')
  await expect(filterWindow(page)).toBeHidden()
  await expect(chosenFilters(page)).toContainText('1 of 9')
  await expect(chosenFilters(page).getByRole('button')).toHaveText(['Wren', 'Bracket 3', ''])
  await expect(names(page)).toHaveText(['Krenko'])

  await removeChip(page, 'Bracket 3').click()
  await expect(chosenFilters(page)).toContainText('3 of 9')
  await expect(names(page)).toHaveText(['Atraxa', 'Krenko'])

  await search(page).fill('atraxa')
  await expect(names(page)).toHaveText(['Atraxa'])
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await expect(search(page)).toHaveValue('')
  await expect(removeChip(page, 'Wren')).toBeVisible()

  await pickFilter(page, 'Style', 'Aggro')
  await expect(chosenFilters(page)).toContainText('1 of 9')
  await search(page).fill('zz')
  await expect(page.locator('.found-decks .none')).toHaveText('No decks match')
  await clearOnPage(page).click()
  await expect(chosenFilters(page)).toHaveCount(0)
  // The undo arrow lets go of the filters, not of the search.
  await expect(search(page)).toHaveValue('zz')
})

test('Atlas: twelve players wrap in the window, which scrolls at 200 % with its title and main button in sight', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, twelve())
  await filterButton(page).click()
  const players = filterWindow(page).getByRole('group', { name: 'Player' })
  await expect(players.getByRole('button')).toHaveCount(12)
  // Wrapped, not scrolling sideways; the window inside the screen.
  expect(await players.evaluate(row => row.scrollWidth <= row.clientWidth)).toBe(true)
  const size = page.viewportSize()!
  const box = (await filterWindow(page).boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(size.width)
  expect(box.y).toBeGreaterThanOrEqual(0)
  await filterWindow(page).getByRole('button', { name: 'Close' }).click()

  await page.setViewportSize(ZOOM_200)
  await expect(filterButton(page)).toBeInViewport()
  await filterButton(page).click()
  const kinds = filterWindow(page).locator('.kinds')
  expect(await kinds.evaluate(area => area.scrollHeight > area.clientHeight)).toBe(true)
  await filterChip(page, 'Player', 'Wren').click()
  await expect(filterWindow(page).getByRole('heading', { name: 'Filter' })).toBeInViewport()
  await expect(showButton(page)).toBeInViewport()
  await expect(showButton(page)).toHaveText('Show 1 deck')
  const shown = (await filterWindow(page).boundingBox())!
  expect(shown.y + shown.height).toBeLessThanOrEqual(ZOOM_200.height)
  await showButton(page).click()
  await expect(removeChip(page, 'Wren')).toBeVisible()
  await expectNoPageOverflow(page)
})

test('Atlas: back closes the window and keeps what was chosen; the next back leaves Atlas; Escape and a tap beside close it too', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await filterButton(page).click()
  await page.keyboard.press('Escape')
  await expect(filterWindow(page)).toBeHidden()
  await filterButton(page).click()
  await page.mouse.click(10, 10)
  await expect(filterWindow(page)).toBeHidden()

  await filterButton(page).click()
  await filterChip(page, 'Player', 'Tobin').click()
  await page.goBack()
  await expect(filterWindow(page)).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Atlas', level: 1 })).toBeVisible()
  await expect(removeChip(page, 'Tobin')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.atlas .list')).toBeHidden()
})

test('Atlas: title, search and the chosen filters stay at the top while a long list scrolls (S1)', async ({ browser }) => {
  const page = await phone(browser)
  const decks = Array.from({ length: 40 }, (_, i): [string, string, string, Mix | null, number | null] => [TWELVE[i % 12], `Commander ${i + 10}`, '', [50, 20, 10, 20], 3])
  await groupWith(page, records(TWELVE, decks, []))
  await pickFilter(page, 'Style', 'Aggro')
  await page.locator('.list').evaluate(list => (list.scrollTop = 600))
  await expect(search(page)).toBeInViewport()
  await expect(removeChip(page, 'Aggro')).toBeInViewport()
  await expect(page.getByRole('heading', { name: 'Atlas', level: 1 })).toBeInViewport()
  // The list scrolls under the top, which hides it.
  const top = (await page.locator('.atlas .top').boundingBox())!
  const covered = await page.evaluate(y => document.elementFromPoint(100, y)?.closest('.top') !== null, top.y + top.height - 2)
  expect(covered).toBe(true)
})

test('the window’s buttons pressed with several fingers at once: at most one acts, and the next tap works', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await filterButton(page).click()
  await filterChip(page, 'Player', 'Tobin').click()
  const finger = async (target: ReturnType<Page['locator']>, id: number) => {
    const box = (await target.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const fingers = [
    await finger(filterWindow(page).getByRole('button', { name: 'Clear', exact: true }), 1),
    await finger(showButton(page), 2),
    await finger(filterChip(page, 'Player', 'Wren'), 3),
    await finger(filterWindow(page).getByRole('button', { name: 'Close', exact: true }), 4),
  ]
  for (let n = 1; n <= fingers.length; n++) await touch('touchStart', fingers.slice(0, n))
  await touch('touchEnd', fingers.slice(1, 2))
  await touch('touchEnd', fingers.slice(3))
  await touch('touchEnd', fingers.slice(0, 1))
  await touch('touchEnd', fingers.slice(2, 3))
  await page.waitForTimeout(300)
  const closed = !(await filterWindow(page).isVisible())
  if (closed) await filterButton(page).tap()
  const tobinLetGo = (await filterChip(page, 'Player', 'Tobin').getAttribute('aria-pressed')) === 'false'
  expect(Number(closed) + Number(tobinLetGo)).toBeLessThanOrEqual(1)
  // Besides the default order (Name), which is always chosen while no other is.
  expect(await filterWindow(page).locator('[aria-pressed=true]').count()).toBeLessThanOrEqual(2)

  // The next taps work.
  const clear = filterWindow(page).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.isVisible()) await clear.tap()
  await filterChip(page, 'Player', 'Wren').tap()
  await filterChip(page, 'Style', 'Aggro').tap()
  await showButton(page).tap()
  await expect(filterWindow(page)).toBeHidden()
  await expect(names(page)).toHaveText(['Krenko'])
})

test('Chronicle: table size as circles under its heading, the year with a second year, the chosen ones on the page; Games its own', async ({ browser }) => {
  const page = await phone(browser)
  const group = FRIDAY.map(record =>
    record.id === 'games/3' ? { ...record, playedAt: Date.UTC(2025, 10, 1) } : record)
  await groupWith(page, group)
  await openTab(page, 'Chronicle')
  await expect(chosenFilters(page)).toHaveCount(0)
  await filterButton(page).click()
  await expect(filterWindow(page).getByRole('heading')).toHaveText(['Filter', 'Table size', 'Year', 'Sort'])
  await expect(filterWindow(page).getByRole('group', { name: 'Table size' }).getByRole('button')).toHaveText(['3', '4'])
  await expect(filterWindow(page).getByRole('group', { name: 'Year' }).getByRole('button')).toHaveText(['2026', '2025'])
  await expect(showButton(page)).toHaveText('Show 5 players')
  await filterChip(page, 'Table size', 'Table of 3').click()
  await expect(showButton(page)).toHaveText('Show 3 players')
  // A second tap lets go, as everywhere.
  await filterChip(page, 'Table size', 'Table of 3').click()
  await expect(filterChip(page, 'Table size', 'Table of 3')).toHaveAttribute('aria-pressed', 'false')
  await filterChip(page, 'Table size', 'Table of 3').click()
  await filterChip(page, 'Year', '2026').click()
  await showButton(page).click()
  await expect(chosenFilters(page).getByRole('button')).toHaveText(['Table of 3', '2026', ''])
  await expect(chosenFilters(page)).toContainText('3 of 5')

  // Decks count decks; the filters stay.
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Decks' }).click()
  await expect(removeChip(page, 'Table of 3')).toBeVisible()
  await filterButton(page).click()
  await expect(showButton(page)).toHaveText(/^Show \d+ decks?$/)
  await page.goBack()
  await expect(filterWindow(page)).toBeHidden()
  await removeChip(page, '2026').click()
  await expect(chosenFilters(page).getByRole('button')).toHaveText(['Table of 3', ''])
  await clearOnPage(page).click()
  await expect(chosenFilters(page)).toHaveCount(0)

  // Games has its own filters (fb-9).
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
  await filterButton(page).click()
  await expect(filterWindow(page).getByRole('heading')).toHaveText(['Filter', 'Player', 'Deck', 'Table size', 'Year'])
  await filterWindow(page).getByRole('button', { name: 'Close', exact: true }).click()
  await expectNoPageOverflow(page)
})

test('Atlas: Newest first puts the deck added last on top, and a change to an older one leaves the order', async ({ browser }) => {
  const page = await phone(browser)
  await page.route('https://api.scryfall.com/**', route => route.abort('internetdisconnected'))
  await groupWith(page, FRIDAY)
  const form = page.getByRole('region', { name: /^(New deck|Change the deck)$/ })
  for (const commander of ['Aragorn', 'Zur']) {
    await page.getByRole('button', { name: '+ Deck' }).click()
    await form.getByRole('textbox', { name: 'Commander', exact: true }).fill(commander)
    await form.getByRole('button', { name: 'Add the deck' }).click()
    await expect(form).toBeHidden()
  }
  await pickFilter(page, 'Sort', 'Newest first')
  await expect(chosenFilters(page)).toContainText('Newest first')
  // Decks without a style stand in their fold; those from the starting file by name, after the added ones.
  const unstyled = page.locator('details.unstyled')
  await unstyled.locator('summary').click()
  await expect(unstyled.locator('.deck b')).toHaveText(['Zur', 'Aragorn', 'Lathril', 'Yuriko'])
  await unstyled.locator('.deck', { hasText: 'Aragorn' }).click()
  await page.getByRole('button', { name: 'Change the deck' }).click()
  await form.getByRole('group', { name: 'Bracket' }).getByRole('button', { name: '2', exact: true }).click()
  await form.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('region', { name: 'Deck', exact: true }).getByRole('button', { name: 'Back', exact: true }).click()
  if (!(await unstyled.evaluate(fold => (fold as HTMLDetailsElement).open))) await unstyled.locator('summary').click()
  await expect(unstyled.locator('.deck b')).toHaveText(['Zur', 'Aragorn', 'Lathril', 'Yuriko'])
})
