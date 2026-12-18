import { expect, type Locator, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { chosenFilters, filterButton, filterChip, filterWindow, pickFilter, showButton } from './filters.js'
import { expectNoPageOverflow } from './helpers.js'
import { expectAlias, openGroup, openTab, phone, pickAlias, test } from './phones.js'

/* Chronicle's ranking, with a made-up group. (Until moving day the first test compared the old page's standings; in git before step 8.) */

const ranked = (page: Page) => page.locator('.ranks').first().locator('.rank')
const fewer = (page: Page) => page.locator('.other .rank')
const view = (page: Page, name: 'Players' | 'Decks') => page.getByRole('group', { name: 'Show' }).getByRole('button', { name })
/** Every row as its texts: "place | name | owner or you | percentage | record", empty parts left out. */
const texts = (rows: ReturnType<Page['locator']>) =>
  rows.evaluateAll(list => list.map(row => [...row.querySelectorAll('i, b, small, .pct, .rec')].map(part => part.textContent!.trim()).filter(Boolean).join(' | ')))

async function inChronicle(page: Page, group: { id: string }[]) {
  await groupWith(page, group)
  await openTab(page, 'Chronicle')
}

test('your own row is framed in blue, without a "you" under the name, and your decks have their owner in blue (Norman, 2026-12-18)', async ({ browser }) => {
  const page = await phone(browser)
  const game = (winner: number): [string[], number] => [['wren:0', 'tobin:3', 'isolde:4'], winner]
  await groupWith(page, records(FRIDAY_PLAYERS, FRIDAY_DECKS, [game(0), game(0), game(1), game(2), game(0)]))
  await openGroup(page)
  await page.getByRole('button', { name: 'Change your alias' }).click()
  await pickAlias(page, 'Wren')
  await expectAlias(page, 'Wren')
  await openTab(page, 'Chronicle')
  await expect(page.locator('.rank.me.player b')).toHaveText('Wren')
  await expect(page.locator('.rank.me.player small')).toHaveCount(0)
  expect(await page.locator('.rank.me.player').evaluate(row => getComputedStyle(row).outlineColor)).toBe('rgb(134, 208, 238)')
  await view(page, 'Decks').click()
  await expect(page.locator('.rank.me small').first()).toHaveText('Wren')
})

test('players: places, the count beside the title, the "?" by the ranking, and those with fewer than 5 games folded in "Other"', async ({ browser }) => {
  const page = await phone(browser)
  // Five games each for Wren, Tobin and Isolde; Fenn plays once.
  const group = records(FRIDAY_PLAYERS, FRIDAY_DECKS, [
    [['wren:0', 'tobin:3', 'isolde:4'], 0], [['wren:0', 'tobin:3', 'isolde:4'], 0], [['wren:0', 'tobin:3', 'isolde:4'], 1],
    [['wren:0', 'tobin:3', 'isolde:4'], 2], [['wren:0', 'tobin:3', 'isolde:4', 'fenn:7'], 0],
  ])
  await inChronicle(page, group)
  // On the title's line, smaller and grey (Norman, 2026-12-18).
  const count = page.locator('.count')
  await expect(count).toHaveText('5 games · 5 nights')
  const [title, beside] = await Promise.all([page.getByRole('heading', { name: 'Chronicle' }).boundingBox(), count.boundingBox()])
  expect(beside!.x).toBeGreaterThan(title!.x + title!.width)
  expect(beside!.y + beside!.height).toBeGreaterThan(title!.y + title!.height / 2)
  expect(beside!.y + beside!.height).toBeLessThanOrEqual(title!.y + title!.height + 1)
  await expect(view(page, 'Players')).toHaveAttribute('aria-pressed', 'true')
  // No heading and no line about luck. A narrow line "Win rate" over the percentages and "Won" over the records, with the "?" that says
  // what the number is at its end, in the line's middle (fb-7).
  await expect(page.getByRole('heading', { name: /Win rate/ })).toHaveCount(0)
  const right = (where: Locator) => where.evaluate(el => Math.round(el.getBoundingClientRect().right))
  const head = page.locator('.rank-head > span')
  await expect(head).toHaveText(['Win rate', 'Won', ''])
  expect([await right(head.nth(0)), await right(head.nth(1))]).toEqual([await right(ranked(page).first().locator('.pct')), await right(ranked(page).first().locator('.rec'))])
  const [line, mark] = [(await page.locator('.rank-head').boundingBox())!, (await page.getByRole('button', { name: 'About the win rate' }).boundingBox())!]
  expect([Math.round(mark.y + mark.height / 2 - line.y - line.height / 2), mark.width, mark.x > line.x + line.width - 36]).toEqual([0, 48, true])
  await expect(page.getByText(/one evening can swap places/)).toHaveCount(0)
  await page.getByRole('button', { name: 'About the win rate' }).click()
  const help = page.getByRole('dialog', { name: 'About the win rate' })
  await expect(help).toContainText('how often a player wins, worked out for a table of 4')
  await expect(help).toContainText('With table sizes chosen, it is the plain win rate over the games at those sizes.')
  await expect(help).toContainText('A dot instead of a place means fewer than 5 games, no place yet.')
  await page.mouse.click(2, 2)
  await expect(help).toBeHidden()
  // Wren won 3 of 4 at tables of 3 and 1 of 1 at a table of 4. The same percentage and games share a place.
  await expect.poll(() => texts(ranked(page))).toEqual(['1 | Wren | 52% | 3 of 5', '2 | Tobin | 15% | 1 of 5', '2 | Isolde | 15% | 1 of 5'])
  // Below 5 games, folded as Atlas's "Other"; opened, the rows, a soft dot centred in the place column (et-44, fb-7), and no line above them.
  const other = page.locator('.other')
  await expect(other.locator('summary')).toHaveText('Other 1')
  await expect(other).not.toHaveAttribute('open')
  await expect(other.locator('.rank')).toBeHidden()
  await other.locator('summary').click()
  await expect(other.getByText(/Fewer than 5 games/)).toHaveCount(0)
  await expect.poll(() => texts(fewer(page))).toEqual(['Fenn | 0 of 1'])
  await expect(other.locator('.rank i')).toHaveText([''])
  const dot = await other.locator('.rank i .dot').boundingBox()
  const place = await ranked(page).first().locator('i').boundingBox()
  expect(dot!.width).toBeGreaterThan(3)
  expect(dot!.width).toBeLessThan(10)
  expect(Math.abs(dot!.x + dot!.width / 2 - (place!.x + place!.width / 2))).toBeLessThan(1.5)
  // The phone is Mira's, who hasn't played: no row is hers.
  await expect(page.locator('.rank.me')).toHaveCount(0)
  await expectNoPageOverflow(page)
})

test('table size chips give the plain win rate there, also over several sizes; the year chips come with a second year, which goes by the evening', async ({ browser }) => {
  const page = await phone(browser)
  const group = records(FRIDAY_PLAYERS, FRIDAY_DECKS, [
    ...Array.from({ length: 5 }, (_, i): [string[], number] => [['wren:0', 'tobin:3', 'isolde:4'], i < 2 ? 0 : 1]),
    [['wren:0', 'tobin:3', 'isolde:4', 'caspian:6'], 0], [['wren:0', 'tobin:3', 'isolde:4', 'caspian:6'], 3],
  ])
  await inChronicle(page, group)
  await filterButton(page).click()
  await expect(filterWindow(page).getByRole('group', { name: 'Year' })).toHaveCount(0)
  // No "All tables" (et-44, C4): nothing chosen is all, and a tap on the chosen chip lets go. Circles under their heading (et-45).
  await expect(filterWindow(page).getByRole('group', { name: 'Table size' }).getByRole('button')).toHaveText(['3', '4'])
  await filterChip(page, 'Table size', 'Table of 3').click()
  await showButton(page).click()
  await expect.poll(() => texts(ranked(page))).toEqual(['1 | Tobin | 60% | 3 of 5', '2 | Wren | 40% | 2 of 5', '3 | Isolde | 0% | 0 of 5'])
  // Both sizes (fb-9): the plain win rate over the 7 games, 3 of 7 for Wren and Tobin, who share the place.
  await pickFilter(page, 'Table size', 'Table of 4')
  await expect(chosenFilters(page).getByRole('button')).toHaveText(['Table of 3', 'Table of 4', ''])
  await expect.poll(async () => (await texts(ranked(page))).sort()).toEqual(['1 | Tobin | 43% | 3 of 7', '1 | Wren | 43% | 3 of 7', '3 | Isolde | 0% | 0 of 7'])
  await pickFilter(page, 'Table size', 'Table of 3')
  await expect(page.getByText('Nobody has 5 games with this choice.')).toBeVisible()
  await filterButton(page).click()
  await filterChip(page, 'Table size', 'Table of 4').click()
  await expect(filterChip(page, 'Table size', 'Table of 4')).toHaveAttribute('aria-pressed', 'false')
  await showButton(page).click()
  await expect(page.getByText('Nobody has 5 games with this choice.')).toHaveCount(0)

  // The last two games move to New Year's: one 20 minutes after midnight, which still belongs to the old year's evening.
  const games = group.filter(record => record.id.startsWith('games/')) as { playedAt: number }[]
  games[5].playedAt = new Date(2027, 0, 1, 0, 20).getTime()
  games[6].playedAt = new Date(2027, 0, 1, 20, 0).getTime()
  const second = await phone(browser)
  await inChronicle(second, group)
  await filterButton(second).click()
  await expect(filterWindow(second).getByRole('group', { name: 'Year' }).getByRole('button')).toHaveText(['2027', '2026'])
  await filterWindow(second).getByRole('button', { name: 'Close' }).click()
  const record = (who: string) => second.locator(`[data-player="players/${who}"] .rec`)
  await pickFilter(second, 'Year', '2026')
  await expect(record('wren')).toHaveText('3 of 6')
  await expect(record('caspian')).toHaveText('0 of 1')
  await pickFilter(second, 'Year', '2027')
  await expect(record('caspian')).toHaveText('1 of 1')
  await expect(record('wren')).toHaveText('0 of 1')
})

test('decks: only their owner’s games, owner beside the name, and a tap opens the deck’s page in Atlas; back returns to the decks', async ({ browser }) => {
  const page = await phone(browser)
  // Tobin plays Wren's Krenko and wins: that counts for him, not for the deck.
  const group = records(FRIDAY_PLAYERS, FRIDAY_DECKS, [
    ...Array.from({ length: 5 }, (_, i): [string[], number] => [['wren:0', 'tobin:3', 'isolde:4'], i < 3 ? 0 : 2]),
    [['tobin:0', 'wren:1', 'isolde:4'], 0],
  ])
  await inChronicle(page, group)
  await view(page, 'Decks').click()
  await expect.poll(() => texts(ranked(page))).toEqual(['1 | Krenko | Wren | 50% | 3 of 5', '2 | Korvold | Isolde | 25% | 2 of 6', '3 | Kess | Tobin | 0% | 0 of 5'])
  await expect(page.locator('.other summary')).toHaveText('Other 1')
  await page.locator('.other summary').click()
  await expect.poll(() => texts(fewer(page))).toEqual(['Atraxa | Wren | 0 of 1'])
  await expectNoPageOverflow(page)
  // The deck rows have small art: one line at the foot says where it comes from. The players' rows have none, nor the line. Offline, the
  // square has the deck's style colours and its letter (et-34).
  await expect(page.locator('.art-credit')).toHaveText('Art from Scryfall. ™ & © Wizards of the Coast')
  await expect(page.locator('.rank', { hasText: 'Krenko' }).locator('.commander-art .letter')).toHaveText('K')
  expect(await page.locator('.rank', { hasText: 'Krenko' }).locator('.commander-art').evaluate(art => getComputedStyle(art).backgroundImage)).toMatch(/^linear-gradient\(/)
  await view(page, 'Players').click()
  await expect(page.locator('.art-credit')).toHaveCount(0)
  await view(page, 'Decks').click()

  await pickFilter(page, 'Table size', 'Table of 3')
  await page.locator('.rank', { hasText: 'Korvold' }).click()
  await expect(page.getByRole('region', { name: 'Deck' }).getByRole('heading', { name: 'Korvold' })).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(view(page, 'Decks')).toHaveAttribute('aria-pressed', 'true')
  await expect(chosenFilters(page).getByRole('button', { name: 'Remove Table of 3' })).toBeVisible()

  // Android's back button does the same.
  await page.locator('.rank', { hasText: 'Krenko' }).click()
  await expect(page.getByRole('region', { name: 'Deck' }).getByRole('heading', { name: 'Krenko' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Chronicle' })).toBeVisible()
  await expect(view(page, 'Decks')).toHaveAttribute('aria-pressed', 'true')
})

test('the pictures line up: in "Other" the place column stays empty, also with a table size chosen; Other stays open', async ({ browser }) => {
  const page = await phone(browser)
  const group = records(FRIDAY_PLAYERS, FRIDAY_DECKS, [
    ...Array.from({ length: 5 }, (_, i): [string[], number] => [['wren:0', 'tobin:3', 'isolde:4'], i < 3 ? 0 : 2]),
    [['tobin:0', 'wren:1', 'isolde:4'], 0], [['wren:0', 'tobin:3', 'isolde:4', 'caspian:6'], 3],
  ])
  await inChronicle(page, group)
  await view(page, 'Decks').click()
  await page.locator('.other summary').click()
  /** Where each row's picture starts, from the row's left edge. */
  const art = (rows: ReturnType<Page['locator']>) =>
    rows.evaluateAll(list => list.map(row => Math.round(row.querySelector('.art')!.getBoundingClientRect().left - row.getBoundingClientRect().left)))
  const all = { ranked: await art(ranked(page)), other: await art(fewer(page)) }
  await pickFilter(page, 'Table size', 'Table of 3')
  await expect.poll(() => texts(ranked(page))).toEqual(['1 | Krenko | Wren | 60% | 3 of 5', '2 | Korvold | Isolde | 33% | 2 of 6', '3 | Kess | Tobin | 0% | 0 of 5'])
  const three = { ranked: await art(ranked(page)), other: await art(fewer(page)) }
  // Every picture stands after the place column, empty in "Other" (Norman, after et-42), with a choice or without.
  expect(new Set([...all.ranked, ...three.ranked, ...all.other, ...three.other]).size).toBe(1)
  const ranked360 = await page.setViewportSize({ width: 360, height: 640 }).then(() => art(ranked(page)))
  expect(new Set([...ranked360, ...(await art(fewer(page)))]).size).toBe(1)
  await expectNoPageOverflow(page)

  // Back from a deck's page "Other" is still open, as the chips are.
  await fewer(page).first().click()
  await expect(page.getByRole('region', { name: 'Deck' })).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.locator('.other')).toHaveAttribute('open')
  await page.locator('.other summary').click()
  await expect(page.locator('.other')).not.toHaveAttribute('open')
})

test('when nobody has a place yet, "Other" opens by itself', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page, FRIDAY)
  await expect(page.getByText('Nobody has 5 games yet.')).toBeVisible()
  await expect(page.locator('.other')).toHaveAttribute('open')
  await expect(page.locator('.other .rank .dot').first()).toBeVisible()
  await view(page, 'Decks').click()
  await expect(page.locator('.other')).toHaveAttribute('open')
  await expect(fewer(page).first()).toBeVisible()
  await page.getByRole('button', { name: 'About the win rate' }).click()
  await expect(page.getByRole('dialog', { name: 'About the win rate' })).toContainText('how often a deck wins')
})

test('a long deck name takes a second line instead of being cut (P11, et-39)', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page, records(FRIDAY_PLAYERS, FRIDAY_DECKS, Array.from({ length: 5 }, (_, i): [string[], number] => [['caspian:6', 'wren:0', 'tobin:3', 'isolde:4'], i < 4 ? 0 : 1])))
  await view(page, 'Decks').click()
  const name = page.locator('.rank', { hasText: 'Thrasios' }).locator('.who b')
  await expect(name).toHaveText('Thrasios + Tymna')
  const { lines, cut } = await name.evaluate(b => ({
    lines: Math.round(b.clientHeight / parseFloat(getComputedStyle(b).lineHeight)),
    cut: b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1,
  }))
  expect(cut).toBe(false)
  expect(lines).toBe(2)
  await expectNoPageOverflow(page)
})

test('an empty group has no games yet, and a button to start one', async ({ browser }) => {
  const page = await phone(browser)
  await inChronicle(page, [])
  await expect(page.getByRole('heading', { name: 'No games yet' })).toBeVisible()
  await expect(page.getByText('Games show up here once they’re finished at the table.')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Show' })).toHaveCount(0)
  // As Atlas's "Add the first deck": the app's blue (et-34). It opens the start table.
  const start = page.getByRole('button', { name: 'Start a game' })
  expect(await start.evaluate(button => getComputedStyle(button).backgroundColor)).toBe('rgb(134, 208, 238)')
  await start.click()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
})

test('switch, filter button, chips and deck rows pressed with several fingers at once: one choice each, at most one deck page, and the next taps work', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real multi-touch needs the Chromium debugging protocol')
  const page = await phone(browser)
  await inChronicle(page, FRIDAY)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (target: ReturnType<Page['locator']>, id: number) => {
    const box = (await target.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  const press = async (fingers: { x: number; y: number; id: number }[]) => {
    for (let down = 1; down <= fingers.length; down++) await touch('touchStart', fingers.slice(0, down))
    for (const lifted of fingers) await touch('touchEnd', [lifted])
    await page.waitForTimeout(300)
  }

  // The switch and the filter button: at most one acts.
  await press([await finger(view(page, 'Decks'), 1), await finger(filterButton(page), 2)])
  await expect(page.getByRole('group', { name: 'Show' }).locator('[aria-pressed=true]')).toHaveCount(1)
  const switched = (await view(page, 'Decks').getAttribute('aria-pressed')) === 'true'
  expect(Number(switched) + Number(await filterWindow(page).isVisible())).toBeLessThanOrEqual(1)
  if (!(await filterWindow(page).isVisible())) await filterButton(page).tap()
  // Nothing chosen is every table size (et-44), so at most one.
  await press([await finger(filterChip(page, 'Table size', 'Table of 3'), 1), await finger(filterChip(page, 'Table size', 'Table of 4'), 2)])
  expect(await filterWindow(page).getByRole('group', { name: 'Table size' }).locator('[aria-pressed=true]').count()).toBeLessThanOrEqual(1)
  const clear = filterWindow(page).getByRole('button', { name: 'Clear', exact: true })
  if (await clear.isVisible()) await clear.tap()
  await filterWindow(page).getByRole('button', { name: 'Close' }).tap()

  // "Other" and the "?" with another finger: at most one panel, and "Other" still opens and closes with a tap.
  const other = page.locator('.other')
  await press([await finger(other.locator('summary'), 1), await finger(page.getByRole('button', { name: 'About the win rate' }), 2)])
  if (await page.getByRole('dialog').count()) await page.mouse.click(2, 2)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const open = await other.evaluate(details => (details as HTMLDetailsElement).open)
  await other.locator('summary').click()
  expect(await other.evaluate(details => (details as HTMLDetailsElement).open)).toBe(!open)
  if (open) await other.locator('summary').click()

  await view(page, 'Decks').click()
  await press([await finger(page.locator('.rank', { hasText: 'Krenko' }), 1), await finger(page.locator('.rank', { hasText: 'Kess' }), 2)])
  expect(await page.getByRole('region', { name: 'Deck' }).count()).toBeLessThanOrEqual(1)
  if (await page.getByRole('region', { name: 'Deck' }).count()) await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.locator('.rank', { hasText: 'Edgar' }).click()
  await expect(page.getByRole('region', { name: 'Deck' }).getByRole('heading', { name: 'Edgar' })).toBeVisible()
})

const FRIDAY_PLAYERS = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Fenn']
const FRIDAY_DECKS: Parameters<typeof records>[1] = [
  ['Wren', 'Krenko, Mob Boss', 'Krenko', [60, 0, 0, 40], 3],
  ['Wren', 'Atraxa, Praetors’ Voice', 'Atraxa', [0, 30, 20, 50], 4],
  ['Tobin', 'Atraxa, Praetors’ Voice', 'Atraxa', [10, 20, 20, 50], 3],
  ['Tobin', 'Kess, Dissident Mage', 'Kess', [0, 60, 30, 10], 4],
  ['Isolde', 'Korvold, Fae-Cursed King', 'Korvold', [5, 15, 40, 40], 4],
  ['Isolde', 'Edgar Markov', 'Edgar', [70, 0, 0, 30], 3],
  ['Caspian', 'Thrasios, Triton Hero', 'Thrasios + Tymna', [0, 20, 70, 10], 4, 'Tymna the Weaver'],
  ['Fenn', 'Yuriko, the Tiger’s Shadow', 'Yuriko', null, null],
]
