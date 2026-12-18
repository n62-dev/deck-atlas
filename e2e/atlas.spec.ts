import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records, type Mix } from './atlas-group.js'
import { ZOOM_200 } from './fit.js'
import { chosenFilters, clearFilters, filterButton, filterChip, filterWindow, pickFilter, showButton } from './filters.js'
import { drawnOnTop, expectNoPageOverflow } from './helpers.js'
import { openTab, phone, startGroup, test } from './phones.js'

/* Atlas's list of decks, with a made-up group put straight into the phone's database. */

const rows = (page: Page) => page.locator('.found-decks > .decks > .deck')
const names = (page: Page) => page.locator('.deck:visible b')
const unstyled = (page: Page) => page.locator('details.unstyled')
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search decks, players and styles' })
const found = (page: Page) => chosenFilters(page).locator('.count')

test('every deck with owner, style, bracket and record; those without a style folded at the end in "Other"', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await expect(page.getByText('9 decks')).toBeVisible()
  await expect(rows(page)).toHaveCount(7)
  await expect(names(page)).toHaveText(['Atraxa', 'Atraxa', 'Edgar', 'Kess', 'Korvold', 'Krenko', 'Thrasios + Tymna'])
  await expect(unstyled(page)).not.toHaveAttribute('open')
  await expect(unstyled(page).locator('summary')).toHaveText('Other 2')

  const krenko = page.locator('.deck', { hasText: 'Krenko' })
  await expect(krenko).toContainText('Wren · Aggro · B3')
  // Wren won one of two games with it; Tobin's win with it is his own.
  await expect(krenko.locator('.record')).toHaveText('1 of 2')
  await expect(page.locator('.deck', { hasText: 'Korvold' })).toContainText('Isolde · Combo / Midrange · B4')
  await expect(page.locator('.deck', { hasText: 'Thrasios' }).locator('.record')).toHaveText('0 of 1')
  await expect(krenko.locator('.bar i')).toHaveCount(2)

  await unstyled(page).locator('summary').click()
  const lathril = page.locator('.deck', { hasText: 'Lathril' })
  await expect(lathril).toContainText('Wren · No style yet · B2')
  await expect(lathril.locator('.record')).toHaveText('No games')
  await expect(lathril.locator('.bar')).toHaveCount(0)
  await expectNoPageOverflow(page)
})

test('the count stands right of the title on its line, smaller and grey, the total also with a filter and at 200 %', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  const title = page.getByRole('heading', { name: 'Atlas', level: 1 })
  const count = page.locator('.atlas .head .count')
  const beside = async () => {
    const [t, c] = [(await title.boundingBox())!, (await count.boundingBox())!]
    // Right of the title, on its line (the same baseline: the count's bottom within the title's lower part).
    expect(c.x).toBeGreaterThan(t.x + t.width)
    expect(c.y + c.height).toBeLessThanOrEqual(t.y + t.height + 1)
    expect(c.y + c.height).toBeGreaterThan(t.y + t.height / 2)
  }
  await expect(count).toHaveText('9 decks')
  await beside()
  const [titleSize, countSize] = await Promise.all([title, count].map(element => element.evaluate(e => parseFloat(getComputedStyle(e).fontSize))))
  expect(countSize).toBeLessThan(titleSize)
  expect(await count.evaluate(e => getComputedStyle(e).color)).not.toBe(await title.evaluate(e => getComputedStyle(e).color))
  // The total, while "2 of 9" says what was found.
  await pickFilter(page, 'Player', 'Tobin')
  await expect(count).toHaveText('9 decks')
  await page.setViewportSize(ZOOM_200)
  await beside()
  await expectNoPageOverflow(page)
})

test('a deck is found by player, style and bracket, with the search, the filters or both', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)

  await search(page).fill('aggro wren')
  await expect(names(page)).toHaveText(['Krenko'])
  // A search alone shows no count: the count belongs to the chosen filters (et-45).
  await expect(chosenFilters(page)).toHaveCount(0)

  await search(page).fill('tymna')
  await expect(names(page)).toHaveText(['Thrasios + Tymna'])
  await search(page).fill('')

  await pickFilter(page, 'Player', 'Tobin')
  await expect(names(page)).toHaveText(['Atraxa', 'Kess'])
  await expect(found(page)).toHaveText('2 of 9')
  // At most one player: another chip takes its place, the same one again lets go.
  await filterButton(page).click()
  await filterChip(page, 'Player', 'Isolde').click()
  await expect(filterChip(page, 'Player', 'Tobin')).toHaveAttribute('aria-pressed', 'false')
  await showButton(page).click()
  await expect(names(page)).toHaveText(['Edgar', 'Korvold'])

  // Korvold is combo and midrange in equal parts, so both chips find it.
  await pickFilter(page, 'Style', 'Midrange')
  await expect(names(page)).toHaveText(['Korvold'])
  await pickFilter(page, 'Style', 'Combo')
  await expect(names(page)).toHaveText(['Korvold'])
  await pickFilter(page, 'Player', 'Isolde')
  await expect(names(page)).toHaveText(['Korvold', 'Thrasios + Tymna'])
  await pickFilter(page, 'Bracket', 'Bracket 4')
  await expect(names(page)).toHaveText(['Korvold', 'Thrasios + Tymna'])

  await clearFilters(page)
  await expect(rows(page)).toHaveCount(7)
  await filterButton(page).click()
  await expect(filterChip(page, 'Style', 'Combo')).toHaveAttribute('aria-pressed', 'false')
  await expect(search(page)).toHaveValue('')
})

test('the folded group opens by itself when it holds all that was found; nothing found says only "No decks match"', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await pickFilter(page, 'Player', 'Fenn')
  await expect(rows(page)).toHaveCount(0)
  await expect(unstyled(page)).toHaveAttribute('open')
  await expect(names(page)).toHaveText(['Yuriko'])

  await pickFilter(page, 'Style', 'Aggro')
  await expect(page.locator('.found-decks .none')).toHaveText('No decks match')
  await expect(page.locator('.found-decks .none').getByRole('button')).toHaveCount(0)
  await clearFilters(page)
  await expect(rows(page)).toHaveCount(7)
  await expect(unstyled(page)).not.toHaveAttribute('open')
})

test('without a search the folded group stays folded, also when no deck has a style; a tap opens it', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, records(['Wren', 'Fenn'], [['Wren', 'Krenko, Mob Boss', 'Krenko', null, 3], ['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko', null, null]], []))
  await expect(unstyled(page).locator('summary')).toHaveText('Other 2')
  await expect(unstyled(page)).not.toHaveAttribute('open')
  await expect(names(page)).toHaveCount(0)

  await unstyled(page).locator('summary').click()
  await expect(names(page)).toHaveText(['Krenko', 'Yuriko'])
  // A chip that finds only such decks keeps it open; clearing the chip folds it again.
  await pickFilter(page, 'Player', 'Fenn')
  await expect(names(page)).toHaveText(['Yuriko'])
  await clearFilters(page)
  await expect(unstyled(page)).not.toHaveAttribute('open')
})

test('chips in the filter window pressed with several fingers at once: never more than one of each kind, and the next tap works', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  await filterButton(page).click()
  const finger = async (kind: 'Player' | 'Style', name: string, id: number) => {
    const box = (await filterChip(page, kind, name).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const client = await page.context().newCDPSession(page)
  // touchStart takes every finger that is down, touchEnd the ones being lifted.
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pressed = (kind: 'Player' | 'Style') => filterWindow(page).getByRole('group', { name: kind }).locator('[aria-pressed=true]')

  const fingers = [await finger('Player', 'Wren', 1), await finger('Style', 'Control', 2), await finger('Style', 'Combo', 3)]
  await touch('touchStart', fingers.slice(0, 1))
  await touch('touchStart', fingers.slice(0, 2))
  await touch('touchStart', fingers)
  await touch('touchEnd', fingers.slice(1, 2))
  await touch('touchEnd', fingers.slice(0, 1))
  await touch('touchEnd', fingers.slice(2))
  await page.waitForTimeout(300)
  expect(await pressed('Player').count()).toBeLessThanOrEqual(1)
  expect(await pressed('Style').count()).toBeLessThanOrEqual(1)

  const clear = filterWindow(page).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.isVisible()) await clear.tap()
  await filterChip(page, 'Player', 'Wren').tap()
  await filterChip(page, 'Style', 'Aggro').tap()
  await showButton(page).tap()
  await expect(names(page)).toHaveText(['Krenko'])
})

test('an empty group has no decks yet', async ({ browser }) => {
  const page = await phone(browser)
  await startGroup(page, 'Wren')
  await openTab(page, 'Atlas')
  await expect(page.getByRole('heading', { name: 'No decks yet' })).toBeVisible()
  await expect(search(page)).toBeHidden()
})

test('a group of 60 decks: every one listed, the players wrap in the filter window, nothing sticks out', async ({ browser }) => {
  const players = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Odette', 'Fenn', 'Bartholomew-Maximilian the Very Patient']
  const styles: (Mix | null)[] = [[50, 20, 10, 20], [10, 50, 20, 20], [10, 20, 50, 20], [20, 20, 10, 50], [40, 40, 10, 10], null]
  const decks = Array.from({ length: 60 }, (_, index): [string, string, string, Mix | null, number | null] =>
    [players[index % players.length], `Commander ${index + 1}, the Long-Named`, '', styles[index % styles.length], (index % 5) + 1])
  const page = await phone(browser)
  await groupWith(page, records(players, decks, [[['wren:0', 'tobin:1', 'isolde:2'], 1]]))

  await expect(page.getByText('60 decks')).toBeVisible()
  await expect(rows(page)).toHaveCount(50)
  await expect(unstyled(page).locator('summary')).toHaveText('Other 10')
  // The players wrap in the window (et-45), the long name cut with "…" inside it.
  await filterButton(page).click()
  const playerRow = filterWindow(page).getByRole('group', { name: 'Player' })
  await expect(playerRow.getByRole('button')).toHaveCount(7)
  expect(await playerRow.evaluate(row => row.scrollWidth <= row.clientWidth)).toBe(true)
  await filterChip(page, 'Style', 'Aggro').click()
  // Aggro alone, and the ties of aggro and control.
  await expect(showButton(page)).toHaveText('Show 20 decks')
  await filterChip(page, 'Player', 'Wren').click()
  await showButton(page).click()
  await expect(found(page)).toHaveText(/ of 60$/)
  await expectNoPageOverflow(page)
})

const deckPage = (page: Page) => page.getByRole('region', { name: 'Deck', exact: true })
const openDeck = (page: Page, name: string) => page.locator('.deck', { hasText: name }).first().click()
/** The players by name who use the app, and decks with their links, put into the made-up group. */
const withChanges = (records: { id: string }[], usesApp: string[], links: Record<string, string> = {}) =>
  records.map(record => ({
    ...record,
    ...(usesApp.includes(record.id) && { phones: { [`phone of ${record.id}`]: true } }),
    ...(links[record.id] && { deckUrl: links[record.id] }),
  }))

test('a deck’s page: commanders, owner and bracket, style, record, and its last games', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, withChanges(FRIDAY, [], { 'decks/0': 'https://moxfield.com/decks/example' }))
  await openDeck(page, 'Krenko')

  await expect(deckPage(page).getByRole('heading', { name: 'Krenko' })).toBeVisible()
  // Over the list's sticky head, which once covered Back and the picture.
  expect(await drawnOnTop(deckPage(page).getByRole('button', { name: 'Back', exact: true }))).toBe(true)
  await expect(deckPage(page)).toContainText('Krenko, Mob Boss')
  // The deck list is a link that ends the owner line (et-40).
  await expect(deckPage(page).locator('.owner')).toHaveText('Wren’s deck · Bracket 3 · Deck list ↗')
  await expect(deckPage(page).locator('.owner').getByRole('link', { name: 'Deck list ↗' })).toHaveAttribute('href', 'https://moxfield.com/decks/example')
  // Wren doesn't use the app, so everyone may change the deck: the pen at the end of the name's line, 10 px into the page's padding.
  const pen = deckPage(page).getByRole('button', { name: 'Change the deck' })
  await expect(pen).toBeEnabled()
  const [name, penBox] = [(await deckPage(page).getByRole('heading', { name: 'Krenko' }).boundingBox())!, (await pen.boundingBox())!]
  expect(Math.abs(penBox.x + penBox.width - (page.viewportSize()!.width - 8))).toBeLessThan(1)
  expect(Math.abs(penBox.y + penBox.height / 2 - (name.y + name.height / 2))).toBeLessThan(4)
  await expect(deckPage(page).locator('.legend li')).toHaveText(['Aggro 60', 'Control 0', 'Combo 0', 'Midrange 40'])
  await expect(deckPage(page).locator('.record')).toHaveText(/1 of 2\s*games/)
  // Its last games, whoever played it, newest first (fb-9): Tobin's win with Wren's deck is there, though it counts for him.
  await expect(deckPage(page).locator('.row .what b')).toHaveText(['Tobin won', 'Isolde won', 'Wren won', 'All games'])
  await expectNoPageOverflow(page)

  await deckPage(page).getByRole('button', { name: 'Back' }).click()
  await openDeck(page, 'Thrasios')
  await expect(deckPage(page)).toContainText('Thrasios, Triton Hero + Tymna the Weaver')
  await expect(deckPage(page).getByRole('link')).toHaveCount(0)
  await expect(deckPage(page).locator('.owner')).toHaveText('Caspian’s deck · Bracket 4')
  await expect(deckPage(page).locator('.row .what b')).toHaveText(['Wren won', 'All games'])

  await deckPage(page).getByRole('button', { name: 'Back' }).click()
  await unstyled(page).locator('summary').click()
  await openDeck(page, 'Lathril')
  await expect(deckPage(page)).toContainText('No style yet.')
  await expect(deckPage(page)).toContainText('No games yet.')
  await expect(deckPage(page).getByRole('heading', { name: 'Last games' })).toHaveCount(0)
})

test('"Change the deck" only for its owner, or for everyone if the owner doesn’t use the app', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, withChanges(FRIDAY, ['players/tobin']))
  await openDeck(page, 'Kess')
  await expect(deckPage(page)).toContainText('Tobin’s deck · Bracket 4')
  await expect(deckPage(page).getByRole('button', { name: 'Change the deck' })).toHaveCount(0)
  await deckPage(page).getByRole('button', { name: 'Back' }).click()
  await openDeck(page, 'Edgar')
  await expect(deckPage(page).getByRole('button', { name: 'Change the deck' })).toBeVisible()
})

test('a percentage from 5 games on, before that the wins of the games', async ({ browser }) => {
  // Fenn plays his own deck in four of the games, and Isolde's in the fifth.
  const games = Array.from({ length: 5 }, (_, index): [string[], number] => [['wren:0', 'tobin:1', 'isolde:2', index < 4 ? 'fenn:3' : 'fenn:2'], index < 2 ? 0 : 1])
  const page = await phone(browser)
  await groupWith(page, records(['Wren', 'Tobin', 'Isolde', 'Fenn'], [
    ['Wren', 'Krenko, Mob Boss', '', [60, 0, 0, 40], 3],
    ['Tobin', 'Kess, Dissident Mage', '', [0, 60, 30, 10], 4],
    ['Isolde', 'Edgar Markov', '', null, null],
    ['Fenn', 'Yuriko, the Tiger’s Shadow', '', null, null],
  ], games))
  await openDeck(page, 'Krenko')
  await expect(deckPage(page).locator('.big')).toHaveText('40%')
  await expect(deckPage(page).locator('.record')).toContainText('2 of 5 games')
  await deckPage(page).getByRole('button', { name: 'Back' }).click()
  await unstyled(page).locator('summary').click()
  await openDeck(page, 'Yuriko')
  await expect(deckPage(page).locator('.big')).toHaveText('0 of 4')
})

test('back returns to the list with its search, chips and scroll place; Android’s back button too', async ({ browser }) => {
  const players = ['Wren', 'Tobin', 'Isolde']
  const decks = Array.from({ length: 40 }, (_, index): [string, string, string, Mix | null, number | null] =>
    [players[index % 3], `Commander ${index + 10}`, '', [50, 20, 10, 20], 3])
  const page = await phone(browser)
  await groupWith(page, records(players, decks, []))
  await pickFilter(page, 'Player', 'Tobin')
  await search(page).fill('commander')
  const list = page.locator('.list')
  const scrolled = () => list.evaluate(element => element.scrollTop)
  await list.evaluate(element => (element.scrollTop = 400))
  await rows(page).nth(8).click()
  await expect(deckPage(page)).toBeVisible()
  // Read once the deck is open: before its click Playwright may scroll the row up from under the way back (WebKit does, by 22 px).
  const first = await scrolled()
  expect(first).toBeGreaterThanOrEqual(400)

  await deckPage(page).getByRole('button', { name: 'Back' }).click()
  await expect(deckPage(page)).toBeHidden()
  expect(await scrolled()).toBe(first)
  await expect(chosenFilters(page).getByRole('button', { name: 'Remove Tobin' })).toBeVisible()
  await expect(search(page)).toHaveValue('commander')

  await rows(page).nth(9).click()
  await expect(deckPage(page)).toBeVisible()
  const place = await scrolled()
  expect(place).toBeGreaterThan(300)
  await page.goBack()
  await expect(deckPage(page)).toBeHidden()
  expect(await scrolled()).toBe(place)
  await expect(found(page)).toHaveText('13 of 40')
  // The next press leaves Atlas for home.
  await page.goBack()
  await expect(list).toBeHidden()
})

test('rows and Back pressed with several fingers at once: never more than one deck page, and the next taps work', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await groupWith(page, FRIDAY)
  const center = async (name: string, id: number) => {
    const box = (await page.locator('.deck', { hasText: name }).first().boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })

  const fingers = [await center('Edgar', 1), await center('Kess', 2)]
  await touch('touchStart', fingers.slice(0, 1))
  await touch('touchStart', fingers)
  await touch('touchEnd', fingers.slice(1))
  await touch('touchEnd', fingers.slice(0, 1))
  await page.waitForTimeout(300)
  // Two fingers down are no tap, so the browser may open none.
  expect(await deckPage(page).count()).toBeLessThanOrEqual(1)

  // A finger rests on the page while another presses Back: nothing sticks, and the next taps work.
  if (!(await deckPage(page).count())) await page.locator('.deck', { hasText: 'Edgar' }).tap()
  const back = (await deckPage(page).getByRole('button', { name: 'Back' }).boundingBox())!
  const resting = { x: 200, y: 400, id: 3 }
  const both = [resting, { x: back.x + back.width / 2, y: back.y + back.height / 2, id: 4 }]
  await touch('touchStart', [resting])
  await touch('touchStart', both)
  await touch('touchEnd', both.slice(1))
  await touch('touchEnd', [resting])
  await page.waitForTimeout(300)
  if (await deckPage(page).count()) await deckPage(page).getByRole('button', { name: 'Back' }).tap()
  await expect(deckPage(page)).toHaveCount(0)
  await page.locator('.deck', { hasText: 'Korvold' }).tap()
  await expect(deckPage(page).getByRole('heading', { name: 'Korvold' })).toBeVisible()
})

test('a deck page with long names fits a phone and a computer', async ({ browser }) => {
  const page = await phone(browser)
  await groupWith(page, records(['Bartholomew-Maximilian the Very Patient', 'Wren'], [
    ['Bartholomew-Maximilian the Very Patient', 'Thrasios, Triton Hero of the Very Long Name', 'A short name that is not short at all', [25, 25, 25, 25], 5, 'Tymna the Weaver, Also Long'],
    ['Wren', 'Krenko, Mob Boss', '', null, null],
  ], [[['wren:0', 'bartholomew-maximilian the very patient:1'], 0]]))
  await openDeck(page, 'A short name')
  await expect(deckPage(page).locator('.row .what b')).toHaveText(['Wren won', 'All games'])
  const fits = () => deckPage(page).evaluate(element => element.scrollWidth <= element.clientWidth)
  expect(await fits()).toBe(true)
  await expectNoPageOverflow(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  expect(await fits()).toBe(true)
  await expectNoPageOverflow(page)
})
